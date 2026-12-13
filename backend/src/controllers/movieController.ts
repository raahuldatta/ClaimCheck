import { Request, Response } from 'express';
import { listMovieRegions, listUpcomingMovies, TmdbNotConfiguredError } from '../lib/tmdbClient';
import { ServiceUnavailableError, ValidationError } from '../utils/errors';

function parsePage(value: unknown): number {
  if (value === undefined) return 1;
  const page = Number(value);
  if (!Number.isInteger(page) || page < 1 || page > 500) {
    throw new ValidationError('page must be an integer between 1 and 500');
  }
  return page;
}

function parseRegion(value: unknown): string | undefined {
  if (value === undefined || value === '') return undefined;
  if (typeof value !== 'string' || !/^[A-Za-z]{2}$/.test(value)) {
    throw new ValidationError('region must be a two-letter country code');
  }
  return value.toUpperCase();
}

function serviceUnavailable(err: unknown): never {
  if (err instanceof TmdbNotConfiguredError) {
    throw new ServiceUnavailableError('Upcoming movies require TMDB_API_KEY on the backend.');
  }
  console.error('[movieController] TMDB request failed:', err);
  throw new ServiceUnavailableError('TMDB is temporarily unavailable. Please try again.');
}

export async function listUpcomingMoviesHandler(req: Request, res: Response): Promise<void> {
  const page = parsePage(req.query.page);
  const region = parseRegion(req.query.region);
  const query = req.query.query;
  if (query !== undefined && (typeof query !== 'string' || query.trim().length > 100)) {
    throw new ValidationError('query must be 100 characters or fewer');
  }
  try {
    res.status(200).json(
      await listUpcomingMovies({ page, region, ...(typeof query === 'string' && query.trim() ? { query: query.trim() } : {}) }),
    );
  } catch (err) {
    serviceUnavailable(err);
  }
}

export async function listMovieRegionsHandler(_req: Request, res: Response): Promise<void> {
  try {
    res.status(200).json(await listMovieRegions());
  } catch (err) {
    serviceUnavailable(err);
  }
}
