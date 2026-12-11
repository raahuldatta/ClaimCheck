import type { Event } from '../types';

const CATEGORY_LABELS: Record<string, string> = {
  concert: 'Concert',
  conference: 'Conference',
  sports: 'Sports',
  theatre: 'Theatre',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

interface EventCardProps {
  event: Event;
  onBook: (event: Event) => void;
}

export function EventCard({ event, onBook }: EventCardProps) {
  const hasStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const bookingDisabled = hasStarted || isSoldOut;

  return (
    <article className="event-card flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-md transition-shadow hover:shadow-lg">
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full bg-secondary/20 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">
          {CATEGORY_LABELS[event.category] ?? event.category}
        </span>
        <span className="text-sm font-medium text-muted-foreground">{event.eventCode}</span>
      </div>

      <h3 className="font-display text-xl font-bold text-card-foreground">{event.name}</h3>
      <p className="text-sm text-muted-foreground">{event.venue}</p>
      <p className="text-sm text-muted-foreground">{formatDate(event.dateTime)}</p>

      <div className="mt-auto flex items-center justify-between pt-2">
        <div>
          <p className="font-display text-2xl font-bold text-primary">${event.price.toFixed(2)}</p>
          <p className="text-xs text-muted-foreground">
            {isSoldOut ? 'Sold out' : `${event.seatsAvailable} seat(s) left`}
          </p>
        </div>

        <button
          type="button"
          disabled={bookingDisabled}
          onClick={() => onBook(event)}
          className="cursor-pointer rounded-lg bg-accent px-4 py-2 font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
        >
          {hasStarted ? 'Started' : isSoldOut ? 'Sold out' : 'Book'}
        </button>
      </div>
    </article>
  );
}
