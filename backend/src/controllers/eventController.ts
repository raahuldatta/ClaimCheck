import { Request, Response } from 'express';
import * as eventService from '../services/eventService';

export async function createEventHandler(req: Request, res: Response): Promise<void> {
  const event = await eventService.createEvent(req.body);
  res.status(201).json(event);
}
