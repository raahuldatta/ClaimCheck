import { Router } from 'express';
import { listFeaturedEventsHandler } from '../controllers/eventController';

// Deliberately separate from eventRoutes, which applies `authenticate` to
// the whole router - a public marketing page (the homepage) needs to show
// real upcoming events to a visitor who hasn't registered yet.
export const publicEventRoutes = Router();

publicEventRoutes.get('/featured', listFeaturedEventsHandler);
