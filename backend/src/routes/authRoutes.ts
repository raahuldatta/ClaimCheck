import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import {
  forgotPasswordHandler,
  loginHandler,
  registerHandler,
  resendVerificationHandler,
  resetPasswordHandler,
  verifyEmailHandler,
} from '../controllers/authController';

export const authRoutes = Router();

authRoutes.post('/register', registerHandler);
authRoutes.post('/login', loginHandler);
authRoutes.post('/forgot-password', forgotPasswordHandler);
authRoutes.post('/reset-password', resetPasswordHandler);
authRoutes.post('/verify-email', verifyEmailHandler);
authRoutes.post('/resend-verification', authenticate, resendVerificationHandler);
