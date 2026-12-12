/*
Photo credits — voluntary courtesy, NOT a license requirement. All images
are CC0 / Public Domain / attribution-free; see
src/assets/event-posters/CREDITS.html.txt for the full per-photo list.
*/
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Music, Users, Trophy, Drama, Clapperboard, ChevronDown, Undo2, Settings2, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, getErrorMessage } from '../lib/api';
import { formatCurrency, formatDate } from '../lib/eventHelpers';
import { BookingModal } from '../components/BookingModal';
import type { Event } from '../types';
import concertPhoto from '../assets/event-posters/concert.jpg';
import conferencePhoto from '../assets/event-posters/conference.jpg';
import sportsPhoto from '../assets/event-posters/sports.jpg';
import theatrePhoto from '../assets/event-posters/theatre.jpg';
import moviePhoto from '../assets/event-posters/movie.jpg';

gsap.registerPlugin(ScrollTrigger);

// Marketplace/directory pattern (Hero search > Categories > Featured
// listings > Trust > CTA) in place of the generic hero-pitch +
// feature-card-grid shape this page shipped with before - see
// ui-ux-pro-max's `--design-system` output for an event marketplace, and
// District (Zomato's movies/events/dining app) for the poster-forward,
// photography-led card treatment below.
const CATEGORIES = [
  { value: 'concert', label: 'Concerts', icon: Music, photo: concertPhoto },
  { value: 'conference', label: 'Conferences', icon: Users, photo: conferencePhoto },
  { value: 'sports', label: 'Sports', icon: Trophy, photo: sportsPhoto },
  { value: 'theatre', label: 'Theatre', icon: Drama, photo: theatrePhoto },
  { value: 'movie', label: 'Movies', icon: Clapperboard, photo: moviePhoto },
];

const CATEGORY_PHOTOS: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.value, c.photo]));

const STEPS = [
  {
    number: '01',
    title: 'Register',
    description: 'Create a free account as an attendee, or as an organizer if you\'re running the event yourself.',
  },
  {
    number: '02',
    title: 'Browse and book',
    description: 'Search by name, venue, category, date, or price, then choose how many tickets you need.',
  },
  {
    number: '03',
    title: 'Manage anytime',
    description: 'Cancel before an event starts and get your seats back, or edit the event if you\'re the organizer.',
  },
];

const TRUST_POINTS = [
  { icon: Undo2, text: 'Cancel before an event starts and get your seats back - no questions asked.' },
  { icon: Settings2, text: 'Organizer accounts create events and manage seats with no separate approval step.' },
];

const FAQS = [
  {
    question: 'Do I need an account to book tickets?',
    answer: 'Yes. Registering is free and takes a minute - you need an account to browse events, book, and manage your bookings.',
  },
  {
    question: "What if I can't find the right event by browsing?",
    answer: 'Type what you want in plain language on the Ask AI page - "concerts in Mumbai under ₹2,000" or "something this weekend" - and it turns that into real filters and searches the actual catalog. It never invents listings; if nothing matches, it says so.',
  },
  {
    question: 'Can I get my seats back if my plans change?',
    answer: "Yes, any time before the event starts. Cancel from My Bookings and those tickets are returned to the event's seat count immediately - no cancellation window, no fee, no support ticket.",
  },
  {
    question: 'Is the price I see the price I pay?',
    answer: "Yes. The price on an event's listing is the total per ticket - no convenience fee or booking charge added at checkout.",
  },
  {
    question: 'Can I run my own events?',
    answer: 'Choose "Organizer" when you register to create events, update their details, and add seats - there\'s no separate approval step or waiting period.',
  },
  {
    question: 'What kinds of events are on ClaimCheck?',
    answer: 'Concerts, conferences, sports, theatre, and movies - anything an organizer lists through the same event form, shown to everyone the moment it goes up.',
  },
];

function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="mt-8 flex flex-col gap-3">
      {FAQS.map((faq, index) => {
        const isOpen = openIndex === index;
        return (
          <div key={faq.question} className="reveal-item surface overflow-hidden rounded-2xl">
            <button
              type="button"
              onClick={() => setOpenIndex(isOpen ? null : index)}
              aria-expanded={isOpen}
              className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left"
            >
              <span className="font-medium text-foreground">{faq.question}</span>
              <ChevronDown
                aria-hidden="true"
                className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {isOpen && <p className="px-5 pb-4 text-sm text-muted-foreground">{faq.answer}</p>}
          </div>
        );
      })}
    </div>
  );
}

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const pageRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [featured, setFeatured] = useState<Event[]>([]);
  const [featuredError, setFeaturedError] = useState<string | null>(null);
  const [bookingEvent, setBookingEvent] = useState<Event | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get<Event[]>('/public/events/featured')
      .then(({ data }) => {
        if (!cancelled) setFeatured(data);
      })
      .catch((err) => {
        if (!cancelled) setFeaturedError(getErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '.hero-in',
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.4, stagger: 0.06, ease: 'power2.out' },
        );

        ScrollTrigger.batch('.reveal-up', {
          start: 'top 85%',
          once: true,
          onEnter: (elements) => gsap.to(elements, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }),
        });

        ScrollTrigger.batch('.reveal-item', {
          start: 'top 88%',
          once: true,
          onEnter: (elements) =>
            gsap.to(elements, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out' }),
        });

        ScrollTrigger.batch('.step-rule', {
          start: 'top 88%',
          once: true,
          onEnter: (elements) =>
            gsap.to(elements, { scaleX: 1, duration: 0.5, stagger: 0.08, delay: 0.2, ease: 'power2.out' }),
        });
      });
      return () => mm.revert();
    },
    { scope: pageRef, dependencies: [featured] },
  );

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/events?name=${encodeURIComponent(trimmed)}` : '/events');
  }

  function handleBook(event: Event) {
    if (user) {
      setBookingEvent(event);
    } else {
      navigate('/register');
    }
  }

  async function handleConfirmBooking(tickets: number) {
    if (!bookingEvent) return;
    await api.post(`/events/${bookingEvent.id}/book`, { tickets });
    setBookingEvent(null);
    setFeatured((prev) =>
      prev.map((e) => (e.id === bookingEvent.id ? { ...e, seatsAvailable: e.seatsAvailable - tickets } : e)),
    );
  }

  const heroEvent = featured[0];

  return (
    <div ref={pageRef} className="relative">
      {/* Hero: search-first, the way a real ticketing marketplace leads -
          not a feature pitch. Category chips double as both navigation
          and a concrete demonstration of what's on the platform. */}
      <section className="relative py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 text-center sm:px-6">
          <h1 className="hero-in font-display text-4xl font-semibold leading-[1.05] text-foreground sm:text-6xl">
            Find your next night out.
          </h1>
          <p className="hero-in mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
            Concerts, conferences, sports, theatre, and movies - search what's on, then book your seats in a few taps.
          </p>

          <form
            onSubmit={handleSearch}
            className="hero-in surface-strong mx-auto mt-8 flex max-w-xl items-center gap-2 rounded-full p-2"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by event name…"
              aria-label="Search events by name"
              className="w-full bg-transparent px-4 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <button
              type="submit"
              className="shrink-0 cursor-pointer rounded-full bg-accent px-5 py-2.5 font-semibold text-on-accent transition-opacity hover:opacity-90"
            >
              Search
            </button>
          </form>

          <div className="hero-in mt-6 flex flex-wrap items-center justify-center gap-2">
            {CATEGORIES.map((cat) => (
              <Link
                key={cat.value}
                to={`/events?category=${cat.value}`}
                className="surface flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted"
              >
                <cat.icon className="h-4 w-4 text-muted-foreground" strokeWidth={1.75} />
                {cat.label}
              </Link>
            ))}
          </div>

          <Link
            to="/ask-ai"
            className="hero-in mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-secondary transition-opacity hover:opacity-80"
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            Or just ask in plain language
          </Link>

          {!user && (
            <p className="hero-in mt-6 text-sm text-muted-foreground">
              New here?{' '}
              <Link to="/register" className="font-medium text-accent-ink transition-opacity hover:opacity-80">
                Create a free account
              </Link>
            </p>
          )}
        </div>
      </section>

      {/* Featured events: real, live upcoming events from the public
          endpoint, each as a District-style poster card - a real
          category photograph leads, the scrim and overlaid type carry
          the listing, not a flat text box. A horizontal rail rather than
          a grid, the way District's own home screen scrolls each
          category as a row of posters. The ticket-perforation signature
          lives on the soonest card only - still used once. */}
      {(heroEvent || featuredError) && (
        <section className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <h2 className="reveal-up font-display text-2xl font-semibold text-foreground">Happening soon</h2>

          {featuredError ? (
            <p className="reveal-up mt-4 text-sm text-muted-foreground">
              Couldn't load featured events right now - see the full list on the Events page.
            </p>
          ) : (
            <div className="reveal-item scroll-rail mt-6">
              {featured.map((event, index) => (
                <article
                  key={event.id}
                  className="poster-card flex h-80 w-72 shrink-0 flex-col justify-end overflow-hidden rounded-2xl p-5 sm:w-80"
                  style={{ backgroundImage: `url(${CATEGORY_PHOTOS[event.category] ?? concertPhoto})` }}
                >
                  {index === 0 && <div className="absolute top-0 right-0 left-0 z-10 ticket-perforation" aria-hidden="true" />}
                  <span className="w-fit rounded-full bg-background/80 px-2.5 py-1 text-xs font-medium tracking-wide text-foreground uppercase">
                    {event.category}
                  </span>
                  <h3 className="mt-3 font-display text-xl font-semibold text-[#fffaf5]">{event.name}</h3>
                  <p className="mt-1 text-sm text-[#fffaf5]/80">
                    {event.city ? `${event.venue} · ${event.city}` : event.venue}
                  </p>
                  <p className="text-sm text-[#fffaf5]/80">{formatDate(event.dateTime)}</p>
                  <div className="mt-4 flex items-center justify-between">
                    <div>
                      <p className="font-display text-lg font-semibold tabular-nums text-[#fffaf5]">
                        {formatCurrency(event.price)}
                      </p>
                      <p className="text-xs text-[#fffaf5]/70">
                        {event.seatsAvailable <= 0 ? 'Sold out' : `${event.seatsAvailable} seat(s) left`}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={event.seatsAvailable <= 0}
                      onClick={() => handleBook(event)}
                      className="cursor-pointer rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                    >
                      {event.seatsAvailable <= 0 ? 'Sold out' : 'Book'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          <Link
            to="/events"
            className="reveal-up mt-6 inline-block text-sm font-medium text-accent-ink transition-opacity hover:opacity-80"
          >
            See all events →
          </Link>
        </section>
      )}

      <section id="how-it-works" className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <h2 className="reveal-up font-display text-2xl font-semibold text-foreground">How it works</h2>
        <div className="mt-8 grid grid-cols-1 gap-10 sm:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.number} className="reveal-item">
              <span className="font-display text-3xl font-semibold text-accent-ink">{step.number}</span>
              <div className="step-rule" />
              <h3 className="mt-3 font-medium text-foreground">{step.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Trust + closing CTA, replacing the old 4-card capability grid -
          two concrete, specific claims instead of a generic feature list,
          landing directly on the one action that matters. */}
      <section className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="reveal-up surface-strong flex flex-col items-start gap-8 rounded-3xl p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div className="flex flex-col gap-4">
            {TRUST_POINTS.map((point) => (
              <div key={point.text} className="flex items-start gap-3">
                <point.icon className="mt-0.5 h-5 w-5 shrink-0 text-accent-ink" strokeWidth={1.75} />
                <p className="text-sm text-foreground">{point.text}</p>
              </div>
            ))}
          </div>
          {!user && (
            <Link
              to="/register"
              className="shrink-0 cursor-pointer rounded-full bg-accent px-6 py-3 font-semibold text-on-accent transition-opacity hover:opacity-90"
            >
              Create a free account
            </Link>
          )}
        </div>
      </section>

      <section id="questions" className="relative mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <h2 className="reveal-up font-display text-2xl font-semibold text-foreground">Questions</h2>
        <FaqAccordion />
      </section>

      <footer className="relative border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="reveal-up grid grid-cols-2 gap-10 sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1">
              <span className="font-display text-lg font-semibold text-foreground">ClaimCheck</span>
              <p className="mt-2 max-w-[220px] text-sm text-muted-foreground">
                Ticket booking for concerts, conferences, sports, theatre, and movies.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-medium text-foreground">Get started</h3>
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                <li>
                  <Link to="/register" className="text-muted-foreground transition-colors hover:text-foreground">
                    Register
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="text-muted-foreground transition-colors hover:text-foreground">
                    Log in
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-medium text-foreground">Learn more</h3>
              <ul className="mt-3 flex flex-col gap-2 text-sm">
                <li>
                  <a href="#how-it-works" className="text-muted-foreground transition-colors hover:text-foreground">
                    How it works
                  </a>
                </li>
                <li>
                  <a href="#questions" className="text-muted-foreground transition-colors hover:text-foreground">
                    Questions
                  </a>
                </li>
                <li>
                  <Link to="/events" className="text-muted-foreground transition-colors hover:text-foreground">
                    All events
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-medium text-foreground">Categories</h3>
              <ul className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
                {CATEGORIES.map((cat) => (
                  <li key={cat.value}>{cat.label}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-12 border-t border-border pt-6 text-xs text-muted-foreground">© 2026 ClaimCheck</div>
        </div>
      </footer>

      {bookingEvent && (
        <BookingModal event={bookingEvent} onClose={() => setBookingEvent(null)} onConfirm={handleConfirmBooking} />
      )}
    </div>
  );
}
