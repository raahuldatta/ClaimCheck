import { Request, Response } from 'express';
import * as bookingService from '../services/bookingService';

export async function createBookingHandler(req: Request, res: Response): Promise<void> {
  const { tickets, seatIds, paymentMethod, paymentReference } = req.body as {
    tickets?: unknown;
    seatIds?: unknown;
    paymentMethod?: unknown;
    paymentReference?: unknown;
  };
  const method = typeof paymentMethod === 'string' ? paymentMethod : undefined;
  const reference = typeof paymentReference === 'string' ? paymentReference : undefined;
  const booking = Array.isArray(seatIds)
    ? await bookingService.createSeatBooking(req.user!.userId, req.params.id as string, seatIds, method, reference)
    : await bookingService.createBooking(req.user!.userId, req.params.id as string, tickets, method, reference);
  res.status(201).json(booking);
}

export async function getMyBookingsHandler(req: Request, res: Response): Promise<void> {
  const bookings = await bookingService.getBookingsForUser(req.user!.userId);
  res.status(200).json(bookings);
}

export async function cancelBookingHandler(req: Request, res: Response): Promise<void> {
  const booking = await bookingService.cancelBooking(req.user!.userId, req.params.id as string);
  res.status(200).json(booking);
}
