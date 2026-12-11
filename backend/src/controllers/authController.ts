import { Request, Response } from 'express';
import * as authService from '../services/authService';

export async function registerHandler(req: Request, res: Response): Promise<void> {
  const { email, password, role } = req.body;
  const result = await authService.register(email, password, role);
  res.status(201).json(result);
}

export async function loginHandler(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body;
  const result = await authService.login(email, password);
  res.status(200).json(result);
}
