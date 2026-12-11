import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { cancelBookingHandler, getMyBookingsHandler } from '../controllers/bookingController';

export const bookingRoutes = Router();

bookingRoutes.use(authenticate);

bookingRoutes.get('/me', getMyBookingsHandler);
bookingRoutes.post('/:id/cancel', cancelBookingHandler);
