import request from 'supertest';
import { app } from '../../src/app';
import * as tmdbClient from '../../src/lib/tmdbClient';

jest.mock('../../src/lib/tmdbClient', () => ({
  __esModule: true,
  listMovieRegions: jest.fn(),
  listUpcomingMovies: jest.fn(),
  searchMovie: jest.fn(),
  pickBestMatch: jest.fn(),
  TmdbNotConfiguredError: class extends Error {},
}));

const mockListMovieRegions = tmdbClient.listMovieRegions as jest.MockedFunction<
  typeof tmdbClient.listMovieRegions
>;
const mockListUpcomingMovies = tmdbClient.listUpcomingMovies as jest.MockedFunction<
  typeof tmdbClient.listUpcomingMovies
>;

describe('public TMDB movie endpoints', () => {
  beforeEach(() => {
    mockListMovieRegions.mockReset();
    mockListUpcomingMovies.mockReset();
  });

  it('returns upcoming TMDB movies for a requested region and page', async () => {
    mockListUpcomingMovies.mockResolvedValue({
      page: 2,
      totalPages: 4,
      totalResults: 65,
      region: 'IN',
      movies: [],
    });

    const response = await request(app).get('/api/public/movies/upcoming?page=2&region=in');

    expect(response.status).toBe(200);
    expect(mockListUpcomingMovies).toHaveBeenCalledWith({ page: 2, region: 'IN' });
    expect(response.body).toMatchObject({ page: 2, region: 'IN', totalPages: 4 });
  });

  it('supports searching for a named movie through TMDB', async () => {
    mockListUpcomingMovies.mockResolvedValue({
      page: 1,
      totalPages: 1,
      totalResults: 1,
      region: null,
      movies: [],
    });

    const response = await request(app).get(
      '/api/public/movies/upcoming?query=Avengers%3A%20Doomsday',
    );

    expect(response.status).toBe(200);
    expect(mockListUpcomingMovies).toHaveBeenCalledWith({
      page: 1,
      region: undefined,
      query: 'Avengers: Doomsday',
    });
  });

  it('rejects invalid region and pagination parameters', async () => {
    const invalidRegion = await request(app).get('/api/public/movies/upcoming?region=India');
    const invalidPage = await request(app).get('/api/public/movies/upcoming?page=501');

    expect(invalidRegion.status).toBe(400);
    expect(invalidPage.status).toBe(400);
    expect(mockListUpcomingMovies).not.toHaveBeenCalled();
  });

  it('exposes TMDB-supported release regions', async () => {
    mockListMovieRegions.mockResolvedValue([{ code: 'IN', name: 'India', nativeName: 'India' }]);

    const response = await request(app).get('/api/public/movies/regions');

    expect(response.status).toBe(200);
    expect(response.body).toEqual([{ code: 'IN', name: 'India', nativeName: 'India' }]);
  });
});
