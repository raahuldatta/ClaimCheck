import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Sparkles, Loader2, Send, RotateCcw } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import type { AskAiResponse, Event, SuggestedEvent, WebSearchSource } from '../types';
import { EventCard } from '../components/EventCard';
import { BookingModal } from '../components/BookingModal';
import { Seat3DPicker } from '../components/Seat3DPicker';
import { hasSeatMap } from '../lib/eventHelpers';

const SUGGESTIONS = [
  'Which concerts are happening in Mumbai this weekend?',
  'Show me affordable sports events under ₹1000',
  'What comedy shows are available near me tonight?',
  'Find tech conferences and registration deadlines in Seattle',
  'Family-friendly events near me this Sunday',
  'Best food and music festivals happening soon',
  'Theater performances with tickets under ₹2000',
  'Upcoming cricket matches and ticket prices',
  'Live music events in Bangalore this Friday',
  'Workshops for learning new skills nearby',
];

interface Exchange {
  id: string;
  question: string;
  reply?: string;
  events?: Event[];
  suggestedEvents?: SuggestedEvent[];
  webAnswer?: string | null;
  webResults?: WebSearchSource[];
  webSearchError?: string;
  interpretationError?: string;
  error?: string;
}

export function AskAiPage() {
  const navigate = useNavigate();
  const [message, setMessage] = useState('');
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingEvent, setBookingEvent] = useState<Event | null>(null);
  const [seatPickerEvent, setSeatPickerEvent] = useState<Event | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const conversationRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const conversation = conversationRef.current;
    if (conversation && typeof conversation.scrollTo === 'function') {
      conversation.scrollTo({ top: conversation.scrollHeight, behavior: 'smooth' });
    }
  }, [exchanges]);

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
      setExchanges((prev) =>
        prev.map((ex) =>
          ex.id === id
            ? {
                ...ex,
                reply: data.reply,
                events: data.events,
                suggestedEvents: data.suggestedEvents,
                webAnswer: data.webAnswer,
                webResults: data.webResults,
                webSearchError: data.webSearchError,
                interpretationError: data.interpretationError,
              }
            : ex,
        ),
      );
    } catch (err) {
      setExchanges((prev) => prev.map((ex) => (ex.id === id ? { ...ex, error: getErrorMessage(err) } : ex)));
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCheckoutBooking(tickets: number) {
    if (!bookingEvent) return;
    const event = bookingEvent;
    setBookingEvent(null);
    navigate('/checkout', { state: { event, tickets, totalPrice: event.price * tickets } });
  }

  function handleBookRequest(event: Event) {
    if (hasSeatMap(event.category)) setSeatPickerEvent(event);
    else setBookingEvent(event);
  }

  function handleCheckoutSeatBooking(seatIds: string[], totalPrice: number) {
    if (!seatPickerEvent) return;
    const event = seatPickerEvent;
    setSeatPickerEvent(null);
    navigate('/checkout', { state: { event, seatIds, totalPrice } });
  }

  return (
    <div ref={listRef} className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="ask-ai-in flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-on-accent shadow-lg">
            <Sparkles className="h-5 w-5" strokeWidth={1.8} />
          </span>
          <div>
            <h1 className="font-display text-2xl font-semibold text-foreground sm:text-3xl">Ask ClaimCheck</h1>
            <p className="text-sm text-muted-foreground">
              Search live events or research conference deadlines and venues
            </p>
          </div>
        </div>
        {exchanges.length > 0 && (
          <button
            type="button"
            onClick={() => setExchanges([])}
            className="flex h-10 items-center gap-2 rounded-full border border-border px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <RotateCcw className="h-4 w-4" />
            <span className="hidden sm:inline">New chat</span>
          </button>
        )}
      </div>

      <div
        ref={conversationRef}
        className="mt-6 flex h-[calc(100svh-240px)] min-h-[480px] flex-col overflow-y-auto rounded-[2rem] border border-border bg-card/55 p-4 backdrop-blur-xl sm:p-6"
      >
        <div className="flex flex-1 flex-col justify-end gap-5">
        {exchanges.length === 0 && (
          <div className="mx-auto my-auto max-w-2xl text-center">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-accent/10 text-accent-ink">
              <Sparkles className="h-7 w-7" />
            </span>
            <h2 className="mt-5 font-display text-2xl font-semibold text-foreground">What are you in the mood for?</h2>
            <p className="mt-2 text-sm text-muted-foreground">Try a city, category, date, or budget.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setMessage(s)}
                  className="surface rounded-2xl p-4 text-left text-sm text-foreground transition-all hover:-translate-y-1 hover:border-accent/40"
                >
                  {s}
                </button>
              ))}
            </div>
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
                {ex.interpretationError && (
                  <p role="status" className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
                    {ex.interpretationError}
                  </p>
                )}
                {ex.webSearchError && (
                  <p role="status" className="rounded-xl border border-border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
                    {ex.webSearchError}
                  </p>
                )}
                {ex.events && ex.events.length > 0 && (
                  <section aria-label="ClaimCheck listings">
                    <h2 className="mb-3 text-sm font-semibold text-foreground">Bookable ClaimCheck listings</h2>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {ex.events.map((event) => (
                        <EventCard key={event.id} event={event} onBook={handleBookRequest} />
                      ))}
                    </div>
                  </section>
                )}
                {(ex.webAnswer || (ex.webResults && ex.webResults.length > 0)) && (
                  <section
                    aria-label="Web research"
                    className="rounded-2xl border border-border bg-muted/50 p-4"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2 className="font-semibold text-foreground">Web research</h2>
                      <p className="text-xs text-muted-foreground">
                        External sources only; verify dates and deadlines with organizers. Not bookable here.
                      </p>
                    </div>
                    {ex.webAnswer && (
                      <p className="mt-3 whitespace-pre-line text-sm text-foreground">{ex.webAnswer}</p>
                    )}
                    {ex.webResults && ex.webResults.length > 0 && (
                      <ul className="mt-4 grid gap-3">
                        {ex.webResults.map((source) => (
                          <li key={source.url} className="rounded-xl border border-border bg-card/70 p-3">
                            <a
                              href={source.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-medium text-accent-ink underline underline-offset-2"
                            >
                              {source.title}
                            </a>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {source.domain}
                              {source.publishedDate ? ` · Source date ${source.publishedDate}` : ''}
                            </p>
                            <p className="mt-2 text-sm text-muted-foreground">{source.content}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}
                {ex.suggestedEvents && ex.suggestedEvents.length > 0 && (
                  <section
                    aria-label="Unconfirmed event ideas"
                    className="rounded-2xl border border-border bg-muted/50 p-4"
                  >
                    <h2 className="font-semibold text-foreground">Ideas to explore</h2>
                    <p className="mt-1 text-xs text-muted-foreground">
                      These are suggestions, not confirmed or bookable events.
                    </p>
                    <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                      {ex.suggestedEvents.map((suggestion, index) => (
                        <li
                          key={`${suggestion.name}-${index}`}
                          className="rounded-xl border border-border bg-card/70 p-3"
                        >
                          <p className="font-medium text-foreground">{suggestion.name}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{suggestion.venue}</p>
                          {suggestion.category && (
                            <p className="mt-2 text-xs capitalize text-muted-foreground">
                              {suggestion.category}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="surface-strong sticky bottom-4 mt-8 flex items-center gap-2 rounded-full p-2">
        <input
          type="text"
          maxLength={500}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Search events by artist, team, city, date, or venue—or research conferences and venues..."
          className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <button
          type="submit"
          disabled={isSubmitting || !message.trim()}
          aria-label="Send message"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-on-accent shadow-md transition-all hover:scale-105 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </form>
      </div>

      {bookingEvent && (
        <BookingModal event={bookingEvent} onClose={() => setBookingEvent(null)} onCheckout={handleCheckoutBooking} />
      )}
      {seatPickerEvent && (
        <Seat3DPicker
          event={seatPickerEvent}
          onClose={() => setSeatPickerEvent(null)}
          onCheckout={handleCheckoutSeatBooking}
        />
      )}
    </div>
  );
}
