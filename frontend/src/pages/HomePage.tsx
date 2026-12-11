import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Search, Zap, Undo2, Settings2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import LightTunnel from '../components/LightTunnel';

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

const PREVIEW_EVENTS = [
  {
    name: 'Harbor Lights — Indie Night',
    venue: 'The Crescent',
    date: 'Sat, Jul 18 · 8:00 PM',
    price: '$42',
    status: '12 seats left',
  },
  {
    name: 'Founders Summit 2027',
    venue: 'Civic Hall',
    date: 'Tue, Sep 9 · 9:00 AM',
    price: '$180',
    status: 'Sold out',
  },
];

export function HomePage() {
  const { user } = useAuth();
  const heroRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.fromTo(
          '.hero-in',
          { opacity: 0, y: 10 },
          { opacity: 1, y: 0, duration: 0.4, stagger: 0.06, ease: 'power2.out' },
        );
      });
      return () => mm.revert();
    },
    { scope: heroRef },
  );

  return (
    <div>
      <section className="relative min-h-[620px] overflow-hidden">
        <div className="absolute inset-0">
          {/* The "venue marquee at night" world, made literal: a tunnel of
              light in our ember accent, instead of the default white. Tuned
              down from the defaults (brightness/glow/opacity) so it reads
              as ambience behind the content, not a distraction. */}
          <LightTunnel
            cableColor="#fb923c"
            pulseColor="#fb923c"
            tunnelColor="#fb923c"
            tunnelOpacity={0.12}
            cableCount={40}
            pulseDensity={0.35}
            brightness={0.6}
            glow={0.8}
            opacity={0.85}
            speed={0.08}
            mouseInteraction
            clickSurge
          />
        </div>
        {/* Scrim: solid behind the text column, fading out toward the
            preview panel, so the headline/body always clear 4.5:1 contrast
            regardless of what the animation is doing underneath. */}
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/75 to-background/10" />

        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div ref={heroRef} className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2 lg:gap-16">
            <div>
              <h1 className="hero-in font-display text-5xl font-semibold leading-[1.05] text-foreground">
                Book tickets for the events worth marking on the calendar.
              </h1>
              <p className="hero-in mt-6 max-w-md text-lg text-muted-foreground">
                Marquee covers concerts, conferences, sports, and theatre. Browse what's on, book your seats, or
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
                <span className="font-mono text-xs text-muted-foreground">marquee.app/events</span>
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
                          {event.price}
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

      <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="mt-16 grid grid-cols-1 gap-x-10 gap-y-8 sm:grid-cols-2">
          {CAPABILITIES.map((item) => (
            <div key={item.label} className="flex gap-3">
              <item.icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-muted-foreground" strokeWidth={1.5} />
              <div>
                <h2 className="font-medium text-foreground">{item.label}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
