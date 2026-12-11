import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/requireAdmin';
import {
  createEventHandler,
  deleteEventHandler,
  listEventsHandler,
  searchEventsHandler,
  updateEventHandler,
} from '../controllers/eventController';

export const eventRoutes = Router();

eventRoutes.use(authenticate);

eventRoutes.post('/', requireAdmin, createEventHandler);
eventRoutes.get('/search', searchEventsHandler);
eventRoutes.get('/', listEventsHandler);
eventRoutes.put('/:id', requireAdmin, updateEventHandler);
eventRoutes.delete('/:id', requireAdmin, deleteEventHandler);
