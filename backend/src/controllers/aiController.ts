import { Request, Response } from 'express';
import * as aiService from '../services/aiService';
import { ValidationError } from '../utils/errors';

export async function askAiHandler(req: Request, res: Response): Promise<void> {
  const { message } = req.body as { message?: unknown };
  if (typeof message !== 'string' || message.trim().length === 0) {
    throw new ValidationError('message is required');
  }
  if (message.trim().length > 500) {
    throw new ValidationError('message must be 500 characters or fewer');
  }

  const result = await aiService.askAboutEvents(message.trim());
  res.status(200).json(result);
}
