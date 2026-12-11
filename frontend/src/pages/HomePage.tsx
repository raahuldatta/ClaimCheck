import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Search, Zap, Undo2, Settings2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import LightTunnel from '../components/LightTunnel';
import { formatCurrency } from '../lib/eventHelpers';

gsap.registerPlugin(ScrollTrigger);

const CAPABILITIES = [
  {
    icon: Search,
    label: 'Search and filter',
    description: 'By name, venue, category, date range, or price.',
  },
  {
    icon: Zap,
    label: 'Book instantly',
    description: 'Pick a quantity, confirm, and seats update right away.',
  },
  {
    icon: Undo2,
    label: 'Cancel before it starts',
    description: 'Change your mind and get your seats back, no questions asked.',
  },
  {
    icon: Settings2,
    label: 'Run it as an organizer',
    description: 'Create events, edit details, and add seats from one place.',
  },
];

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

const FAQS = [
  {
    question: 'Do I need an account to book tickets?',
    answer: 'Yes. Registering is free and takes a minute - you need an account to browse events, book, and manage your bookings.',
  },
  {
    question: "Can I get my seats back if my plans change?",
    answer: "Yes. Cancel any booking before the event starts and its tickets are returned to the event's seat count automatically.",
  },
  {
    question: 'Can I run my own events?',
    answer: 'Choose "Organizer" when you register to create events, update their details, and add seats - there\'s no separate approval step.',
  },
  {
    question: 'What kinds of events are on ClaimCheck?',
    answer: 'Concerts, conferences, sports, and theatre - anything an organizer lists through the same event form.',
  },
];

const PREVIEW_EVENTS = [
  {
    name: 'Harbor Lights — Indie Night',
    venue: 'The Crescent',
    date: 'Sat, Jul 18 · 8:00 PM',
    price: 1499,
    status: '12 seats left',
  },
  {
    name: 'Founders Summit 2027',
    venue: 'Civic Hall',
    date: 'Tue, Sep 9 · 9:00 AM',
    price: 4999,
    status: 'Sold out',
  },
];

export function HomePage() {
  const { user } = useAuth();
  const pageRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '.hero-in',
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.4, stagger: 0.06, ease: 'power2.out' },
        );

        // Section headings and footer columns: a plain fade-up as each scrolls into view.
        ScrollTrigger.batch('.reveal-up', {
          start: 'top 85%',
          once: true,
          onEnter: (elements) => gsap.to(elements, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }),
        });

        // Capability, step, and FAQ cards: the same fade-up, staggered within each section's batch.
        ScrollTrigger.batch('.reveal-item', {
          start: 'top 88%',
          once: true,
          onEnter: (elements) =>
            gsap.to(elements, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power2.out' }),
        });

        // The accent rule under each step number, drawn in just after its step card lands.
        ScrollTrigger.batch('.step-rule', {
          start: 'top 88%',
          once: true,
          onEnter: (elements) =>
            gsap.to(elements, { scaleX: 1, duration: 0.5, stagger: 0.08, delay: 0.2, ease: 'power2.out' }),
        });
      });
      return () => mm.revert();
    },
    { scope: pageRef },
  );

  return (
    <div ref={pageRef} className="relative">
      {/* Fixed, not absolute: this is the background for the whole page,
          not just the hero - it stays put and covers the full viewport
          regardless of scroll position or total page height. */}
      <div className="fixed inset-0 -z-10">
        <LightTunnel
          cableColor="#fb923c"
          pulseColor="#fb923c"
          tunnelColor="#fb923c"
          tunnelOpacity={0.12}
          cableCount={40}
          pulseDensity={0.35}
          brightness={0.55}
          glow={0.75}
          opacity={0.85}
          speed={0.08}
          mouseInteraction
          clickSurge
        />
      </div>
      {/* A uniform scrim, not just behind the hero text: every section
          below sits directly on the page background too, so all of them
          need the same contrast guarantee against the animation. */}
      <div className="fixed inset-0 -z-10 bg-background/75" />

      <section className="relative overflow-hidden py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <h1 className="hero-in font-display text-5xl font-semibold leading-[1.05] text-foreground">
                Book tickets for the events worth marking on the calendar.
              </h1>
              <p className="hero-in mt-6 max-w-md text-lg text-muted-foreground">
                ClaimCheck covers concerts, conferences, sports, and theatre. Browse what's on, book your seats, or
                manage the show if you're the one running it.
              </p>

              <div className="hero-in mt-8 flex flex-wrap items-center gap-4">
                {user ? (
                  <Link
                    to="/events"
                    className="cursor-pointer rounded-lg bg-accent px-5 py-3 font-semibold text-on-accent transition-opacity hover:opacity-90"
                  >
                    Go to your dashboard
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="cursor-pointer rounded-lg bg-accent px-5 py-3 font-semibold text-on-accent transition-opacity hover:opacity-90"
                    >
                      Get started
                    </Link>
                    <Link
                      to="/login"
                      className="cursor-pointer rounded-lg px-5 py-3 font-medium text-foreground transition-colors hover:bg-muted"
                    >
                      I already have an account
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="hero-in surface-strong overflow-hidden rounded-2xl">
              <div className="marquee-lights" aria-hidden="true" />
              <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
                <span className="font-mono text-xs text-muted-foreground">claimcheck.app/events</span>
              </div>
              <div className="flex flex-col gap-3 p-4">
                {PREVIEW_EVENTS.map((event) => (
                  <div key={event.name} className="surface rounded-xl p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-display text-base font-semibold text-card-foreground">{event.name}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground">{event.venue}</p>
                        <p className="text-sm text-muted-foreground">{event.date}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-lg font-semibold tabular-nums text-card-foreground">
                          {formatCurrency(event.price)}
                        </p>
                        <p className="text-xs text-muted-foreground">{event.status}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="what-you-can-do" className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <h2 className="reveal-up font-display text-2xl font-semibold text-foreground">What you can do</h2>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {CAPABILITIES.map((item) => (
            <div key={item.label} className="reveal-item surface group flex gap-4 rounded-xl p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground transition-colors duration-300 group-hover:bg-accent/15 group-hover:text-accent-ink">
                <item.icon className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </span>
              <div>
                <h3 className="font-medium text-foreground">{item.label}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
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

      <section id="questions" className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <h2 className="reveal-up font-display text-2xl font-semibold text-foreground">Questions</h2>
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
          {FAQS.map((faq) => (
            <div key={faq.question} className="reveal-item surface rounded-xl p-5">
              <h3 className="font-medium text-foreground">{faq.question}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="relative border-t border-border">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="reveal-up grid grid-cols-2 gap-10 sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1">
              <span className="font-display text-lg font-semibold text-foreground">ClaimCheck</span>
              <p className="mt-2 max-w-[220px] text-sm text-muted-foreground">
                Ticket booking for concerts, conferences, sports, and theatre.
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
                  <a
                    href="#what-you-can-do"
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    What you can do
                  </a>
                </li>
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
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-medium text-foreground">Categories</h3>
              <ul className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
                <li>Concerts</li>
                <li>Conferences</li>
                <li>Sports</li>
                <li>Theatre</li>
              </ul>
            </div>
          </div>

          <div className="mt-12 border-t border-border pt-6 text-xs text-muted-foreground">© 2026 ClaimCheck</div>
        </div>
      </footer>
    </div>
  );
}
