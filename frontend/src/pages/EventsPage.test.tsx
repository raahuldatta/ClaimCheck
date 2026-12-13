import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventsPage } from './EventsPage';
import { api } from '../lib/api';

vi.mock('../lib/api', async () => {
  const actual = await vi.importActual<typeof import('../lib/api')>('../lib/api');
  return {
    ...actual,
    api: { get: vi.fn() },
  };
});

describe('EventsPage filters', () => {
  beforeEach(() => {
    vi.mocked(api.get).mockReset();
    vi.mocked(api.get).mockResolvedValue({
      data: { items: [], total: 0, page: 1, pageSize: 12, totalPages: 1 },
    });
  });

  it('submits the selected filters to the search endpoint', async () => {
    render(
      <MemoryRouter initialEntries={['/events']}>
        <EventsPage />
      </MemoryRouter>,
    );

    await screen.findByText('No events match these filters');
    vi.mocked(api.get).mockClear();

    await userEvent.type(screen.getByLabelText('City'), 'Mumbai');
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'concert');
    await userEvent.type(screen.getByLabelText('To date'), '2027-05-01');
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/events/search', {
        params: expect.objectContaining({
          city: 'Mumbai',
          category: 'concert',
          dateTo: '2027-05-01',
          page: 1,
          pageSize: 12,
        }),
      });
    });
  });

  it('shows TMDB upcoming releases in the movie category and searches them by title and region', async () => {
      const movie = {
        id: 1003596,
        title: 'Avengers: Doomsday',
        originalTitle: 'Avengers: Doomsday',
        originalLanguage: 'en',
        overview: 'An upcoming movie.',
        posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
        backdropUrl: null,
        releaseDate: '2026-12-17',
        rating: 7.8,
        voteCount: 20,
        tmdbUrl: 'https://www.themoviedb.org/movie/1003596',
        releaseRegions: ['IN'],
      };
      vi.mocked(api.get).mockResolvedValue({
        data: {
          items: [],
          total: 0,
          page: 1,
          pageSize: 12,
          totalPages: 1,
          movies: [movie],
          totalResults: 1,
          region: 'IN',
        },
      } as never);
      vi.mocked(api.get).mockResolvedValueOnce({
        data: [{ code: 'IN', name: 'India', nativeName: 'India' }],
      } as never);

      render(
        <MemoryRouter initialEntries={['/events?category=movie']}>
          <EventsPage />
        </MemoryRouter>,
      );

      expect(await screen.findByText('Avengers: Doomsday')).toBeInTheDocument();
      expect(screen.getByText('No local showtimes match these filters')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Book' })).not.toBeInTheDocument();

      vi.mocked(api.get).mockClear();
      await userEvent.selectOptions(screen.getByLabelText('Release region'), 'IN');
      await userEvent.type(screen.getByLabelText('Event name'), 'Avengers: Doomsday');
      await userEvent.click(screen.getByRole('button', { name: 'Search' }));

      await waitFor(() => {
        expect(api.get).toHaveBeenCalledWith('/public/movies/upcoming', {
          params: {
            page: 1,
            region: 'IN',
            query: 'Avengers: Doomsday',
          },
      });
    });
  });
});
