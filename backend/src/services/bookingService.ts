import { Booking, BookingStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors';
import { hasEventStarted, requirePositiveInteger } from '../utils/validation';

export async function createBooking(userId: string, eventId: string, ticketsInput: unknown): Promise<Booking> {
  const tickets = requirePositiveInteger(ticketsInput, 'tickets');

  return prisma.$transaction(async (tx) => {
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
      },
    });
  });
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

    return tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
  });
}
