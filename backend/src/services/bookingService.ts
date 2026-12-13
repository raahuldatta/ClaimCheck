import { Booking, BookingStatus, SeatStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors';
import { hasEventStarted, requirePositiveInteger } from '../utils/validation';
import { sendTicketEmail } from '../lib/ticketMail';

export async function createBooking(
  userId: string,
  eventId: string,
  ticketsInput: unknown,
  paymentMethod?: string,
  paymentReference?: string,
): Promise<Booking> {
  const tickets = requirePositiveInteger(ticketsInput, 'tickets');

  const booking = await prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new NotFoundError('Event not found');
    }

    if (hasEventStarted(event.dateTime)) {
      throw new ValidationError('This event has already started and can no longer be booked');
    }

    if (tickets > event.seatsAvailable) {
      throw new ValidationError(`Only ${event.seatsAvailable} seat(s) available`);
    }

    // Re-checks seatsAvailable >= tickets atomically at write time (not just
    // at the read above), so two concurrent bookings racing for the last
    // seat can't both pass: whichever transaction commits first wins, and
    // the loser's updateMany matches zero rows.
    const { count } = await tx.event.updateMany({
      where: { id: eventId, seatsAvailable: { gte: tickets } },
      data: { seatsAvailable: { decrement: tickets } },
    });
    if (count === 0) {
      throw new ValidationError(`Only ${event.seatsAvailable} seat(s) available`);
    }

    return tx.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice: event.price * tickets,
        status: BookingStatus.CONFIRMED,
        paymentMethod: paymentMethod ?? null,
        paymentReference: paymentReference ?? null,
      },
    });
  });
  await sendTicketEmailSafely(booking.id);
  return booking;
}

async function sendTicketEmailSafely(bookingId: string): Promise<void> {
  try {
    await sendTicketEmail(bookingId);
  } catch (error) {
    console.error('[booking] Ticket booked, but email delivery failed:', error);
  }
}

function requireSeatIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0 || !value.every((v) => typeof v === 'string')) {
    throw new ValidationError('seatIds must be a non-empty array of seat ids');
  }
  return value;
}

/** Books specific seats (movie/sports events only) rather than an anonymous
    ticket count. Mirrors createBooking's concurrency approach - an
    updateMany whose matched-row count proves every requested seat was
    still AVAILABLE at write time, not just at the read above - but for a
    *set* of rows instead of one counter, so "two people grabbed the same
    seat" fails the same way "two people grabbed the last ticket" does:
    whoever's update commits first wins, the other gets a clear conflict
    instead of a silently double-booked seat. */
export async function createSeatBooking(
  userId: string,
  eventId: string,
  seatIdsInput: unknown,
  paymentMethod?: string,
  paymentReference?: string,
): Promise<Booking> {
  const seatIds = requireSeatIds(seatIdsInput);

  const booking = await prisma.$transaction(async (tx) => {
    const event = await tx.event.findUnique({ where: { id: eventId } });
    if (!event) {
      throw new NotFoundError('Event not found');
    }

    if (hasEventStarted(event.dateTime)) {
      throw new ValidationError('This event has already started and can no longer be booked');
    }

    const seats = await tx.seat.findMany({ where: { id: { in: seatIds }, eventId } });
    if (seats.length !== seatIds.length) {
      throw new NotFoundError('One or more seats were not found for this event');
    }

    const totalPrice = seats.reduce((sum, seat) => sum + seat.price, 0);

    const booking = await tx.booking.create({
      data: {
        userId,
        eventId,
        tickets: seats.length,
        totalPrice,
        status: BookingStatus.CONFIRMED,
        paymentMethod: paymentMethod ?? null,
        paymentReference: paymentReference ?? null,
      },
    });

    const { count: seatsClaimed } = await tx.seat.updateMany({
      where: { id: { in: seatIds }, eventId, status: SeatStatus.AVAILABLE },
      data: { status: SeatStatus.BOOKED, bookingId: booking.id },
    });
    if (seatsClaimed !== seatIds.length) {
      throw new ConflictError('One or more selected seats were just booked by someone else - please pick again');
    }

    const { count: eventUpdated } = await tx.event.updateMany({
      where: { id: eventId, seatsAvailable: { gte: seats.length } },
      data: { seatsAvailable: { decrement: seats.length } },
    });
    if (eventUpdated === 0) {
      throw new ConflictError('Not enough seats available');
    }

    return booking;
  });
  await sendTicketEmailSafely(booking.id);
  return booking;
}

export async function getBookingsForUser(userId: string): Promise<Booking[]> {
  return prisma.booking.findMany({
    where: { userId },
    include: { event: true },
    orderBy: { bookedAt: 'desc' },
  });
}

export async function cancelBooking(userId: string, bookingId: string): Promise<Booking> {
  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      include: { event: true },
    });
    if (!booking) {
      throw new NotFoundError('Booking not found');
    }

    if (booking.userId !== userId) {
      throw new ForbiddenError('You can only cancel your own bookings');
    }

    if (hasEventStarted(booking.event.dateTime)) {
      throw new ValidationError('This event has already started, so the booking can no longer be cancelled');
    }

    // Atomically flips CONFIRMED -> CANCELLED; if another request already
    // cancelled it, this matches zero rows and we report the conflict
    // instead of double-crediting seatsAvailable.
    const { count } = await tx.booking.updateMany({
      where: { id: bookingId, status: BookingStatus.CONFIRMED },
      data: { status: BookingStatus.CANCELLED },
    });
    if (count === 0) {
      throw new ConflictError('This booking has already been cancelled');
    }

    await tx.event.update({
      where: { id: booking.eventId },
      data: { seatsAvailable: { increment: booking.tickets } },
    });

    // No-op for a plain ticket-count booking (it has no Seat rows), but
    // for a seat booking this frees the exact seats back to AVAILABLE
    // instead of leaving them BOOKED-but-orphaned.
    await tx.seat.updateMany({
      where: { bookingId },
      data: { status: SeatStatus.AVAILABLE, bookingId: null },
    });

    return tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
  });
}
