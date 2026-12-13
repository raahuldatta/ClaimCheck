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

export async function forgotPasswordHandler(req: Request, res: Response): Promise<void> {
  await authService.requestPasswordReset(req.body.email);
  res.status(200).json({ message: 'If an account exists for that email, a reset link has been sent.' });
}

export async function resetPasswordHandler(req: Request, res: Response): Promise<void> {
  const { token, password } = req.body;
  await authService.resetPassword(token, password);
  res.status(200).json({ message: 'Password updated. You can now log in.' });
}

export async function verifyEmailHandler(req: Request, res: Response): Promise<void> {
  const { token } = req.body;
  await authService.verifyEmail(token);
  res.status(200).json({ message: 'Email verified.' });
}

export async function resendVerificationHandler(req: Request, res: Response): Promise<void> {
  await authService.resendVerificationEmail(req.user!.userId);
  res.status(200).json({ message: 'If your email is unverified, a new link has been sent.' });
}
