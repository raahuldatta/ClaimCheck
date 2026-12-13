import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Sparkles, Loader2, Send, RotateCcw } from 'lucide-react';
import { api, getErrorMessage } from '../lib/api';
import type { AskAiResponse, Event } from '../types';
import { EventCard } from '../components/EventCard';
import { BookingModal } from '../components/BookingModal';
import { Seat3DPicker } from '../components/Seat3DPicker';
import { hasSeatMap } from '../lib/eventHelpers';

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
      setExchanges((prev) => prev.map((ex) => (ex.id === id ? { ...ex, reply: data.reply, events: data.events } : ex)));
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
            <p className="text-sm text-muted-foreground">Search real events in plain language</p>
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
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setMessage(s)}
                  className="rounded-2xl border border-border bg-card p-4 text-left text-sm text-foreground transition-all hover:-translate-y-1 hover:border-accent/40 hover:shadow-lg"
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
                {ex.events && ex.events.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {ex.events.map((event) => (
                      <EventCard key={event.id} event={event} onBook={handleBookRequest} />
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
