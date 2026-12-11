import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/requireAdmin';
import { createEventHandler, listEventsHandler } from '../controllers/eventController';

export const eventRoutes = Router();

eventRoutes.use(authenticate);

eventRoutes.post('/', requireAdmin, createEventHandler);
eventRoutes.get('/', listEventsHandler);
