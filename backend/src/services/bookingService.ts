import { Booking, BookingStatus } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors';
import { requirePositiveInteger } from '../utils/validation';

export async function createBooking(userId: string, eventId: string, ticketsInput: unknown): Promise<Booking> {
  const tickets = requirePositiveInteger(ticketsInput, 'tickets');

  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) {
    throw new NotFoundError('Event not found');
  }

  if (event.dateTime.getTime() <= Date.now()) {
    throw new ValidationError('This event has already started and can no longer be booked');
  }

  if (tickets > event.seatsAvailable) {
    throw new ValidationError(`Only ${event.seatsAvailable} seat(s) available`);
  }

  const [, booking] = await prisma.$transaction([
    prisma.event.update({
      where: { id: eventId },
      data: { seatsAvailable: event.seatsAvailable - tickets },
    }),
    prisma.booking.create({
      data: {
        userId,
        eventId,
        tickets,
        totalPrice: event.price * tickets,
        status: BookingStatus.CONFIRMED,
      },
    }),
  ]);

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
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { event: true },
  });
  if (!booking) {
    throw new NotFoundError('Booking not found');
  }

  if (booking.userId !== userId) {
    throw new ForbiddenError('You can only cancel your own bookings');
  }

  if (booking.status === BookingStatus.CANCELLED) {
    throw new ConflictError('This booking has already been cancelled');
  }

  if (booking.event.dateTime.getTime() <= Date.now()) {
    throw new ValidationError('This event has already started, so the booking can no longer be cancelled');
  }

  const [, updatedBooking] = await prisma.$transaction([
    prisma.event.update({
      where: { id: booking.eventId },
      data: { seatsAvailable: booking.event.seatsAvailable + booking.tickets },
    }),
    prisma.booking.update({
      where: { id: bookingId },
      data: { status: BookingStatus.CANCELLED },
    }),
  ]);

  return updatedBooking;
}
