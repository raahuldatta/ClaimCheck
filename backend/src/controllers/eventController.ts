import { Request, Response } from 'express';
import * as eventService from '../services/eventService';
import { paginate, parsePaginationParams } from '../utils/pagination';

export async function createEventHandler(req: Request, res: Response): Promise<void> {
  const event = await eventService.createEvent(req.body);
  res.status(201).json(event);
}

export async function listEventsHandler(req: Request, res: Response): Promise<void> {
  const events = eventService.sortEvents(await eventService.listUpcomingEvents(), req.query.sortBy);
  const pagination = parsePaginationParams(req.query);
  res.status(200).json(pagination ? paginate(events, pagination) : events);
}

export async function listFeaturedEventsHandler(_req: Request, res: Response): Promise<void> {
  const events = await eventService.listFeaturedEvents();
  res.status(200).json(events);
}

export async function searchEventsHandler(req: Request, res: Response): Promise<void> {
  const events = eventService.sortEvents(
    await eventService.searchEvents(req.query as eventService.EventSearchFilters),
    req.query.sortBy,
  );
  const pagination = parsePaginationParams(req.query);
  res.status(200).json(pagination ? paginate(events, pagination) : events);
}

export async function nearbyEventsHandler(req: Request, res: Response): Promise<void> {
  const events = await eventService.findNearbyEvents(req.query as eventService.NearbyEventQuery);
  res.status(200).json(events);
}

export async function listSeatsHandler(req: Request, res: Response): Promise<void> {
  const seats = await eventService.listSeatsForEvent(req.params.id as string);
  res.status(200).json(seats);
}

export async function updateEventHandler(req: Request, res: Response): Promise<void> {
  const event = await eventService.updateEvent(req.params.id as string, req.body);
  res.status(200).json(event);
}

export async function deleteEventHandler(req: Request, res: Response): Promise<void> {
  await eventService.deleteEvent(req.params.id as string);
  res.status(204).send();
}

export async function addSeatsHandler(req: Request, res: Response): Promise<void> {
  const event = await eventService.addSeats(req.params.id as string, req.body.seats);
  res.status(200).json(event);
}
