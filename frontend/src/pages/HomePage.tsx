import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useAuth } from '../context/AuthContext';

const FEATURES = [
  {
    title: 'Browse & search',
    description: 'Filter upcoming concerts, conferences, sports, and theatre by name, venue, category, date, or price.',
  },
  {
    title: 'Book in seconds',
    description: 'Pick a ticket quantity, confirm, and you\'re in - seats update instantly, no waiting room.',
  },
  {
    title: 'Cancel with confidence',
    description: 'Change your mind before an event starts and get your seats back automatically.',
  },
  {
    title: 'Run the show as an organizer',
    description: 'Create and edit events, add seats, and manage capacity from one dashboard.',
  },
];

export function HomePage() {
  const { user } = useAuth();
  const gridRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('.feature-card', {
          opacity: 0,
          y: 24,
          scale: 0.95,
          duration: 0.5,
          stagger: 0.08,
          ease: 'back.out(1.4)',
        });
      });
      return () => mm.revert();
    },
    { scope: gridRef },
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <div className="mx-auto max-w-3xl text-center">
        <span className="glass inline-block rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-primary">
          Concerts · Conferences · Sports · Theatre
        </span>
        <h1 className="mt-6 font-display text-5xl font-bold text-foreground sm:text-6xl">
          Every headline event, under one marquee.
        </h1>
        <p className="mt-6 text-lg text-muted-foreground">
          Marquee is a ticket booking platform for the events worth putting your name in lights for. Browse what's
          on, book your seats, and manage the show if you're the one running it.
        </p>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          {user ? (
            <Link
              to="/events"
              className="cursor-pointer rounded-xl bg-accent px-6 py-3.5 text-base font-semibold text-on-accent shadow-lg transition-opacity hover:opacity-90"
            >
              Go to your dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/register"
                className="cursor-pointer rounded-xl bg-accent px-6 py-3.5 text-base font-semibold text-on-accent shadow-lg transition-opacity hover:opacity-90"
              >
                Get started
              </Link>
              <Link
                to="/login"
                className="glass cursor-pointer rounded-xl px-6 py-3.5 text-base font-semibold text-foreground transition-colors hover:bg-muted/40"
              >
                I already have an account
              </Link>
            </>
          )}
        </div>
      </div>

      <div ref={gridRef} className="mt-20 grid grid-cols-1 gap-5 sm:grid-cols-2">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="feature-card glass rounded-2xl p-6 shadow-lg">
            <h2 className="font-display text-xl font-bold text-card-foreground">{feature.title}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{feature.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
