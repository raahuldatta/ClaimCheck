import { useRef, useState, type FormEvent } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Sparkles, Loader2 } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import type { AskAiResponse, Event } from '../types';
import { EventCard } from '../components/EventCard';
import { BookingModal } from '../components/BookingModal';

const SUGGESTIONS = [
  'Any concerts in Mumbai next month?',
  'Cheap sports events under ₹1000',
  "What's happening in Bangalore this weekend?",
];

interface Exchange {
  id: string;
  question: string;
  reply?: string;
  events?: Event[];
  error?: string;
}

export function AskAiPage() {
  const [message, setMessage] = useState('');
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingEvent, setBookingEvent] = useState<Event | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo('.ask-ai-in', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.06, ease: 'power2.out' });
      });
      return () => mm.revert();
    },
    { scope: listRef },
  );

  useGSAP(
    () => {
      if (exchanges.length === 0) return undefined;
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '.exchange:last-child',
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' },
        );
      });
      return () => mm.revert();
    },
    { scope: listRef, dependencies: [exchanges.length] },
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const question = message.trim();
    if (!question || isSubmitting) return;

    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setExchanges((prev) => [...prev, { id, question }]);
    setMessage('');
    setIsSubmitting(true);

    try {
      const { data } = await api.post<AskAiResponse>('/ai/ask', { message: question });
      setExchanges((prev) => prev.map((ex) => (ex.id === id ? { ...ex, reply: data.reply, events: data.events } : ex)));
    } catch (err) {
      setExchanges((prev) => prev.map((ex) => (ex.id === id ? { ...ex, error: getErrorMessage(err) } : ex)));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmBooking(tickets: number) {
    if (!bookingEvent) return;
    await api.post(`/events/${bookingEvent.id}/book`, { tickets });
    setNotice(`Booked ${tickets} ticket(s) for ${bookingEvent.name}.`);
    setBookingEvent(null);
  }

  return (
    <div ref={listRef} className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="ask-ai-in flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/15 text-accent-ink">
          <Sparkles className="h-[18px] w-[18px]" strokeWidth={1.5} />
        </span>
        <h1 className="font-display text-3xl font-semibold text-foreground">Ask AI</h1>
      </div>
      <p className="ask-ai-in mt-2 text-muted-foreground">
        Ask in plain language - by city, category, date, or price - and I'll search real listings for you.
      </p>

      {notice && <p className="ask-ai-in mt-4 rounded-full bg-muted px-3 py-2 text-sm text-foreground">{notice}</p>}

      <div className="mt-8 flex flex-col gap-6">
        {exchanges.length === 0 && (
          <div className="ask-ai-in surface flex flex-wrap gap-2 rounded-2xl p-4">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setMessage(s)}
                className="cursor-pointer rounded-full border border-border px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {exchanges.map((ex) => (
          <div key={ex.id} className="exchange flex flex-col gap-3">
            <p className="self-end rounded-full bg-primary px-4 py-2 text-sm font-medium text-on-primary">
              {ex.question}
            </p>

            {ex.error ? (
              <p role="alert" className="surface rounded-2xl px-4 py-3 text-sm text-destructive">
                {ex.error}
              </p>
            ) : ex.reply === undefined ? (
              <p className="surface flex items-center gap-2 rounded-2xl px-4 py-3 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Thinking…
              </p>
            ) : (
              <>
                <p className="surface rounded-2xl px-4 py-3 text-sm text-foreground">{ex.reply}</p>
                {ex.events && ex.events.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {ex.events.map((event) => (
                      <EventCard key={event.id} event={event} onBook={setBookingEvent} />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="surface-strong sticky bottom-4 mt-8 flex items-center gap-2 rounded-full p-2">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Ask about events by city, category, date, or price..."
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSubmitting || !message.trim()}
          className="cursor-pointer rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Asking…' : 'Ask'}
        </button>
      </form>

      {bookingEvent && (
        <BookingModal event={bookingEvent} onClose={() => setBookingEvent(null)} onConfirm={handleConfirmBooking} />
      )}
    </div>
  );
}
