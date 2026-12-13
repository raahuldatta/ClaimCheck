import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MoviesPage } from './MoviesPage';
import { api } from '../lib/api';

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api');
  return {
    ...actual,
    api: { get: vi.fn() },
  };
});

const doomsday = {
  id: 123,
  title: 'Avengers: Doomsday',
  originalTitle: 'Avengers: Doomsday',
  originalLanguage: 'en',
  overview: 'The next Avengers movie.',
  posterUrl: 'https://image.tmdb.org/t/p/w500/doomsday.jpg',
  backdropUrl: null,
  releaseDate: '2026-12-18',
  rating: 8.2,
  voteCount: 12,
  tmdbUrl: 'https://www.themoviedb.org/movie/123',
  releaseRegions: ['IN', 'US'],
};

describe('MoviesPage', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.get).mockImplementation((path) => {
      if (path === '/public/movies/regions') {
        return Promise.resolve({
          data: [
            { code: 'IN', name: 'India', nativeName: 'India' },
            { code: 'US', name: 'United States', nativeName: 'United States of America' },
          ],
        });
      }
      return Promise.resolve({
        data: {
          page: 1,
          totalPages: 1,
          totalResults: 1,
          region: null,
          movies: [doomsday],
        },
      });
    });
  });

  it('shows upcoming movies and their regional release markets', async () => {
    render(<MoviesPage />);

    expect(await screen.findByRole('heading', { name: 'Avengers: Doomsday' })).toBeInTheDocument();
    expect(screen.getByText('Upcoming in: IN, US')).toBeInTheDocument();
    expect(screen.getByText(/original language: english/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view on tmdb/i })).toHaveAttribute(
      'href',
      'https://www.themoviedb.org/movie/123',
    );
  });

  it('searches by movie title and release region', async () => {
    render(<MoviesPage />);
    await screen.findByRole('heading', { name: 'Avengers: Doomsday' });

    await userEvent.selectOptions(screen.getByLabelText('Release location'), 'IN');
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/public/movies/upcoming',
        expect.objectContaining({ params: { page: 1, region: 'IN' } }),
      );
    });

    await userEvent.type(screen.getByLabelText('Search movie title'), 'Avengers: Doomsday');
    await userEvent.click(screen.getByRole('button', { name: 'Search movies' }));
    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith(
        '/public/movies/upcoming',
        expect.objectContaining({
          params: { page: 1, region: 'IN', query: 'Avengers: Doomsday' },
        }),
      );
    });
  });
});
