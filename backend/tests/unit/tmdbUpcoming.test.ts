import { listMovieRegions, listUpcomingMovies } from '../../src/lib/tmdbClient';

const originalFetch = global.fetch;
const originalApiKey = process.env.TMDB_API_KEY;
const upcomingDate = (daysAhead: number): string => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  return date.toISOString().slice(0, 10);
};

describe('TMDB upcoming movies', () => {
  beforeEach(() => {
    process.env.TMDB_API_KEY = 'test-tmdb-key';
    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.TMDB_API_KEY;
    else process.env.TMDB_API_KEY = originalApiKey;
  });

  it('discovers upcoming movies without filtering original language and applies a release region', async () => {
    jest.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        page: 2,
        total_pages: 700,
        total_results: 14_000,
        results: [
          {
            id: 123,
            title: 'Avengers: Doomsday',
            original_title: 'Avengers: Doomsday',
            original_language: 'en',
            overview: 'The next Avengers movie.',
            poster_path: '/doomsday.jpg',
            release_date: upcomingDate(10),
            vote_average: 8.2,
            vote_count: 12,
          },
        ],
      }),
    } as Response);

    const result = await listUpcomingMovies({ page: 2, region: 'IN' });

    expect(result).toMatchObject({
      page: 2,
      totalPages: 500,
      region: 'IN',
      movies: [
        {
          id: 123,
          title: 'Avengers: Doomsday',
          originalLanguage: 'en',
          releaseDate: upcomingDate(10),
          releaseRegions: ['IN'],
        },
      ],
    });
    const [requestUrl] = jest.mocked(global.fetch).mock.calls[0];
    const url = new URL(String(requestUrl));
    expect(url.pathname).toBe('/3/discover/movie');
    expect(url.searchParams.get('region')).toBe('IN');
    expect(url.searchParams.has('with_original_language')).toBe(false);
    expect(url.searchParams.get('release_date.gte')).toBe(new Date().toISOString().slice(0, 10));
  });

  it('returns TMDB country names for release-region selection', async () => {
    jest.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => [
        { iso_3166_1: 'IN', english_name: 'India', native_name: 'India' },
        { iso_3166_1: 'US', english_name: 'United States', native_name: 'United States of America' },
      ],
    } as Response);

    await expect(listMovieRegions()).resolves.toEqual([
      { code: 'IN', name: 'India', nativeName: 'India' },
      { code: 'US', name: 'United States', nativeName: 'United States of America' },
    ]);
  });

  it('finds an upcoming movie by title and uses its selected regional theatrical release date', async () => {
    jest.mocked(global.fetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          page: 1,
          total_pages: 1,
          total_results: 2,
          results: [
            {
              id: 456,
              title: 'Avengers: Doomsday',
              original_language: 'en',
              release_date: upcomingDate(10),
            },
            {
              id: 789,
              title: 'Avengers: Doomsday World Premiere',
              original_language: 'en',
              release_date: upcomingDate(1),
            },
          ],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              iso_3166_1: 'IN',
              release_dates: [{ release_date: `${upcomingDate(20)}T00:00:00.000Z`, type: 3 }],
            },
            {
              iso_3166_1: 'US',
              release_dates: [{ release_date: `${upcomingDate(10)}T00:00:00.000Z`, type: 3 }],
            },
          ],
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              iso_3166_1: 'US',
              release_dates: [{ release_date: `${upcomingDate(1)}T00:00:00.000Z`, type: 1 }],
            },
          ],
        }),
      } as Response);

    const result = await listUpcomingMovies({ page: 1, query: 'Avengers: Doomsday', region: 'IN' });

    expect(result.movies).toHaveLength(1);
    expect(result.movies[0]).toMatchObject({
      title: 'Avengers: Doomsday',
      releaseDate: upcomingDate(20),
      releaseRegions: ['IN', 'US'],
    });
    expect(new URL(String(jest.mocked(global.fetch).mock.calls[0][0])).pathname).toBe('/3/search/movie');
    expect(new URL(String(jest.mocked(global.fetch).mock.calls[1][0])).pathname).toBe('/3/movie/456/release_dates');
  });
});
