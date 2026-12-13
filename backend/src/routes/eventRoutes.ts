import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/requireAdmin';
import {
  addSeatsHandler,
  createEventHandler,
  deleteEventHandler,
  listEventsHandler,
  listSeatsHandler,
  nearbyEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from '../controllers/eventController';
import { createBookingHandler } from '../controllers/bookingController';
import { createCheckoutSessionHandler } from '../controllers/paymentController';

export const eventRoutes = Router();

eventRoutes.use(authenticate);

eventRoutes.post('/', requireAdmin, createEventHandler);
eventRoutes.get('/search', searchEventsHandler);
eventRoutes.get('/nearby', nearbyEventsHandler);
eventRoutes.get('/', listEventsHandler);
eventRoutes.get('/:id/seats', listSeatsHandler);
eventRoutes.put('/:id', requireAdmin, updateEventHandler);
eventRoutes.delete('/:id', requireAdmin, deleteEventHandler);
eventRoutes.post('/:id/add-seats', requireAdmin, addSeatsHandler);
eventRoutes.post('/:id/book', createBookingHandler);
eventRoutes.post('/:id/checkout-session', createCheckoutSessionHandler);
