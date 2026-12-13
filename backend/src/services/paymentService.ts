import type Stripe from 'stripe';
import { Booking } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { getStripeClient } from '../lib/stripe';
import { ConflictError, ForbiddenError, NotFoundError, ServiceUnavailableError, ValidationError } from '../utils/errors';
import { hasEventStarted, requirePositiveInteger } from '../utils/validation';
import * as bookingService from './bookingService';

interface CheckoutSessionInput {
  tickets?: unknown;
  seatIds?: unknown;
}

function frontendUrl(path: string): string {
  const base = process.env.FRONTEND_URL ?? 'http://localhost:5173';
  return `${base.replace(/\/$/, '')}${path}`;
}

function requireSeatIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0 || !value.every((v) => typeof v === 'string')) {
    throw new ValidationError('seatIds must be a non-empty array of seat ids');
  }
  return value;
}

/** Starts a Stripe-hosted Checkout session for one event's tickets or
    seats. Deliberately does NOT reserve seats or create a booking yet -
    that only happens once Stripe confirms the payment (see
    finalizeCheckoutSession), via the success-page confirm call or the
    webhook, whichever arrives first. Everything needed to create the
    booking afterward travels in the session's metadata, since Checkout
    Sessions are the only thing both paths have in common. */
export async function createCheckoutSession(
  userId: string,
  eventId: string,
  input: CheckoutSessionInput,
): Promise<{ url: string }> {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) {
    throw new NotFoundError('Event not found');
  }
  if (hasEventStarted(event.dateTime)) {
    throw new ValidationError('This event has already started and can no longer be booked');
  }

  let quantity: number;
  let unitAmount: number;
  let seatIds: string[] | undefined;

  if (input.seatIds !== undefined) {
    seatIds = requireSeatIds(input.seatIds);
    const seats = await prisma.seat.findMany({ where: { id: { in: seatIds }, eventId } });
    if (seats.length !== seatIds.length) {
      throw new NotFoundError('One or more seats were not found for this event');
    }
    if (seats.some((seat) => seat.status !== 'AVAILABLE')) {
      throw new ConflictError('One or more selected seats are no longer available');
    }
    quantity = 1;
    unitAmount = Math.round(seats.reduce((sum, seat) => sum + seat.price, 0) * 100);
  } else {
    const tickets = requirePositiveInteger(input.tickets, 'tickets');
    if (tickets > event.seatsAvailable) {
      throw new ValidationError(`Only ${event.seatsAvailable} seat(s) available`);
    }
    quantity = tickets;
    unitAmount = Math.round(event.price * 100);
  }

  const stripe = getStripeClient();
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    line_items: [
      {
        price_data: {
          currency: 'inr',
          product_data: { name: event.name },
          unit_amount: unitAmount,
        },
        quantity,
      },
    ],
    success_url: frontendUrl('/checkout/success?session_id={CHECKOUT_SESSION_ID}'),
    cancel_url: frontendUrl('/checkout/cancel'),
    metadata: {
      userId,
      eventId,
      ...(seatIds ? { seatIds: JSON.stringify(seatIds) } : { tickets: String(quantity) }),
    },
  });

  if (!session.url) {
    throw new ServiceUnavailableError('Stripe did not return a checkout URL');
  }
  return { url: session.url };
}

async function refundSession(session: Stripe.Checkout.Session): Promise<void> {
  const paymentIntentId =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id;
  if (!paymentIntentId) return;

  try {
    await getStripeClient().refunds.create({ payment_intent: paymentIntentId });
  } catch (refundError) {
    console.error('[payments] Payment succeeded but seats sold out, and the automatic refund also failed:', refundError);
  }
}

/** The single place a paid Checkout Session turns into a real booking -
    called from both the checkout-success page's confirm request and the
    Stripe webhook, whichever gets there first. Idempotent via
    paymentReference (the session id), so whichever path runs second just
    returns the booking the first one already created. If the seats sold
    out between payment and this call, the customer is refunded
    automatically instead of being left charged with no booking. */
async function finalizeCheckoutSession(session: Stripe.Checkout.Session, requestingUserId?: string): Promise<Booking> {
  if (session.payment_status !== 'paid') {
    throw new ValidationError('This payment has not completed yet');
  }

  const { userId, eventId, seatIds: seatIdsJson, tickets: ticketsRaw } = session.metadata ?? {};
  if (!userId || !eventId) {
    throw new ValidationError('This checkout session is missing its booking details');
  }
  if (requestingUserId && requestingUserId !== userId) {
    throw new ForbiddenError('This checkout session does not belong to you');
  }

  const existing = await prisma.booking.findFirst({ where: { paymentReference: session.id } });
  if (existing) return existing;

  try {
    if (seatIdsJson) {
      const seatIds = JSON.parse(seatIdsJson) as string[];
      return await bookingService.createSeatBooking(userId, eventId, seatIds, 'card', session.id);
    }
    return await bookingService.createBooking(userId, eventId, Number(ticketsRaw), 'card', session.id);
  } catch (err) {
    if (err instanceof ValidationError || err instanceof ConflictError) {
      await refundSession(session);
      throw new ConflictError('Those seats sold out while your payment was processing - you have been refunded.');
    }
    throw err;
  }
}

/** Called from the frontend's /checkout/success page right after Stripe
    redirects back - works without any webhook forwarding set up, which is
    what makes this usable in local dev with zero extra configuration. */
export async function confirmCheckoutSession(userId: string, sessionId: string): Promise<Booking> {
  if (!sessionId) {
    throw new ValidationError('A checkout session id is required');
  }
  const session = await getStripeClient().checkout.sessions.retrieve(sessionId);
  return finalizeCheckoutSession(session, userId);
}

/** The production-grade path: Stripe calls this directly, so it works even
    if the customer closes the tab before the success page's confirm call
    fires. Signature-verified against the raw request body. */
export async function handleCheckoutWebhook(rawBody: Buffer, signature: string | string[] | undefined): Promise<void> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new ServiceUnavailableError('Stripe webhook secret is not configured');
  }
  if (!signature || Array.isArray(signature)) {
    throw new ValidationError('Missing Stripe-Signature header');
  }

  const stripe = getStripeClient();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch {
    throw new ValidationError('Invalid webhook signature');
  }

  if (event.type === 'checkout.session.completed') {
    await finalizeCheckoutSession(event.data.object as Stripe.Checkout.Session);
  }
}
