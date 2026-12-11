import { useEffect, useState } from 'react';
import { api, getErrorMessage } from '../lib/api';
import type { Event } from '../types';
import { EventFormModal, type EventFormValues } from '../components/EventFormModal';

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function AdminEventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [activeEvent, setActiveEvent] = useState<Event | undefined>(undefined);

  async function loadEvents() {
    setIsLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/events');
      setEvents(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  function openCreateModal() {
    setActiveEvent(undefined);
    setModalMode('create');
  }

  function openEditModal(event: Event) {
    setActiveEvent(event);
    setModalMode('edit');
  }

  async function handleFormSubmit(values: EventFormValues) {
    if (modalMode === 'edit' && activeEvent) {
      await api.put(`/events/${activeEvent.id}`, values);
    } else {
      await api.post('/events', values);
    }
    setModalMode(null);
    await loadEvents();
  }

  async function handleDelete(event: Event) {
    if (!window.confirm(`Delete "${event.name}"? This cannot be undone.`)) return;
    setError(null);
    try {
      await api.delete(`/events/${event.id}`);
      await loadEvents();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function handleAddSeats(event: Event) {
    const raw = window.prompt(`How many seats to add to "${event.name}"?`, '10');
    if (!raw) return;
    const seats = Number(raw);
    setError(null);
    try {
      await api.post(`/events/${event.id}/add-seats`, { seats });
      await loadEvents();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-foreground">Manage Events</h1>
          <p className="mt-1 text-muted-foreground">Create, update, and retire events.</p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="cursor-pointer rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent transition-opacity hover:opacity-90"
        >
          + New event
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {isLoading ? (
        <p className="mt-10 text-center text-muted-foreground">Loading events…</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-border bg-card shadow-md">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-card-foreground">{event.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {event.eventCode} · {event.venue}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(event.dateTime)}</td>
                  <td className="px-4 py-3 text-muted-foreground">${event.price.toFixed(2)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{event.seatsAvailable}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEditModal(event)}
                        className="cursor-pointer rounded-md border border-border px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddSeats(event)}
                        className="cursor-pointer rounded-md border border-border px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                      >
                        Add seats
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(event)}
                        className="cursor-pointer rounded-md border border-destructive px-2 py-1 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {events.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                    No upcoming events yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {modalMode && (
        <EventFormModal initialEvent={activeEvent} onClose={() => setModalMode(null)} onSubmit={handleFormSubmit} />
      )}
    </div>
  );
}
