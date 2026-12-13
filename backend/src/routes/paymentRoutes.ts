import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { confirmCheckoutSessionHandler } from '../controllers/paymentController';

export const paymentRoutes = Router();

paymentRoutes.use(authenticate);
paymentRoutes.get('/checkout-session/:sessionId/confirm', confirmCheckoutSessionHandler);
