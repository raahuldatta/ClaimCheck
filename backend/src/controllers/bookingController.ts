import { Request, Response } from 'express';
import * as bookingService from '../services/bookingService';

export async function createBookingHandler(req: Request, res: Response): Promise<void> {
  const booking = await bookingService.createBooking(req.user!.userId, req.params.id as string, req.body.tickets);
  res.status(201).json(booking);
}
