import { Request, Response } from 'express';
import * as paymentService from '../services/paymentService';

export async function createCheckoutSessionHandler(req: Request, res: Response): Promise<void> {
  const { tickets, seatIds } = req.body as { tickets?: unknown; seatIds?: unknown };
  const result = await paymentService.createCheckoutSession(req.user!.userId, req.params.id as string, {
    tickets,
    seatIds,
  });
  res.status(200).json(result);
}

export async function confirmCheckoutSessionHandler(req: Request, res: Response): Promise<void> {
  const booking = await paymentService.confirmCheckoutSession(req.user!.userId, req.params.sessionId as string);
  res.status(200).json(booking);
}

export async function stripeWebhookHandler(req: Request, res: Response): Promise<void> {
  await paymentService.handleCheckoutWebhook(req.body as Buffer, req.headers['stripe-signature']);
  res.status(200).json({ received: true });
}
