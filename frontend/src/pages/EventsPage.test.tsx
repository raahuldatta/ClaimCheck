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
});
