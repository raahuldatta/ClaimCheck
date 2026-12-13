import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search, Sparkles } from 'lucide-react';
import { getHeroCopy } from '../lib/timeGreeting';
import './HeroSection.css';

export type HeroCategory = { value: string; label: string; photo: string };

type HeroSectionProps = {
  categories: HeroCategory[];
  isSignedIn: boolean;
  /** Number of featured upcoming events - drives the "live" eyebrow pill. */
  upcomingCount: number;
};

// Tilted ticket-stub posters that float either side of the headline (lg+ only).
const FLOATERS: { category: string; style: CSSProperties }[] = [
  { category: 'concert', style: { top: '8%', left: '3%', '--rot': '-9deg', '--delay': '0s' } as CSSProperties },
  { category: 'theatre', style: { top: '52%', left: '7%', '--rot': '6deg', '--delay': '-2.5s' } as CSSProperties },
  { category: 'sports', style: { top: '6%', right: '4%', '--rot': '8deg', '--delay': '-1.2s' } as CSSProperties },
  { category: 'movie', style: { top: '50%', right: '7%', '--rot': '-5deg', '--delay': '-3.6s' } as CSSProperties },
];

const TICKER = [
  'Live music',
  'Keynotes & meetups',
  'Match days',
  'Opening nights',
  'Film premieres',
  'Weekend gigs',
  'Tech summits',
  'Late-night screenings',
];

export function HeroSection({ categories, isSignedIn, upcomingCount }: HeroSectionProps) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [heroCopy, setHeroCopy] = useState(() => getHeroCopy());
  const photoFor = (value: string) => categories.find((c) => c.value === value)?.photo;

  // The headline is purely a function of the device's local clock - re-read
  // it periodically so a tab left open across a period boundary (e.g. open
  // through 5pm) still catches up without needing a reload.
  useEffect(() => {
    const id = setInterval(() => setHeroCopy(getHeroCopy()), 60_000);
    return () => clearInterval(id);
  }, []);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/events?name=${encodeURIComponent(trimmed)}` : '/events');
  }

  return (
    <section className="hero-stage relative overflow-hidden pt-14 pb-8 sm:pt-20">
      {/* Atmosphere: spotlights, a breathing glow, and a faint dot grid. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="hero-grid" />
        <div className="hero-beam hero-beam--left" />
        <div className="hero-beam hero-beam--right" />
        <div className="hero-glow" />
      </div>

      {/* Floating poster stubs */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden lg:block">
        {FLOATERS.map(({ category, style }) => {
          const photo = photoFor(category);
          if (!photo) return null;
          const label = categories.find((c) => c.value === category)?.label;
          return (
            <div key={category} className="hero-floater" style={style}>
              <div className="hero-floater-card" style={{ backgroundImage: `url(${photo})` }}>
                <span className="hero-floater-label">{label}</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="relative z-10 mx-auto max-w-3xl px-4 text-center sm:px-6">
        <span className="hero-in surface inline-flex items-center gap-2 rounded-full border border-border px-3.5 py-1.5 text-xs font-medium tracking-wide text-muted-foreground">
          <span className="hero-live-dot" aria-hidden="true" />
          {upcomingCount > 0 ? `${upcomingCount} featured events coming up` : 'Tickets for every kind of night out'}
        </span>

        <h1
          aria-label={`Find your next ${heroCopy.highlight}`}
          className="hero-in mt-6 font-display text-5xl font-semibold leading-[1.02] tracking-tight text-foreground sm:text-7xl"
        >
          Find your next{' '}
          <span className="relative inline-block whitespace-nowrap">
            <span className="hero-gradient-text">{heroCopy.highlight}</span>
            <svg className="hero-underline" viewBox="0 0 300 20" preserveAspectRatio="none" aria-hidden="true">
              <path pathLength={1} d="M4 14 C 60 4, 120 4, 170 11 S 260 17, 296 6" />
            </svg>
          </span>
        </h1>

        <p className="hero-in mx-auto mt-6 max-w-xl text-lg text-muted-foreground">{heroCopy.tagline}</p>

        <form
          onSubmit={handleSearch}
          className="hero-in hero-search surface-strong mx-auto mt-9 flex max-w-xl items-center gap-2 rounded-full p-2"
        >
          <Search className="ml-3 h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by event name…"
            aria-label="Search events by name"
            className="w-full bg-transparent px-2 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="submit"
            className="group inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-accent px-5 py-2.5 font-semibold text-on-accent transition-opacity hover:opacity-90"
          >
            Search
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" strokeWidth={2.25} />
          </button>
        </form>

        <div className="hero-in mt-6 flex flex-wrap items-center justify-center gap-2">
          {categories.map((cat) => (
            <Link
              key={cat.value}
              to={`/events?category=${cat.value}`}
              className="hero-chip surface flex items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 text-sm font-medium text-foreground"
            >
              <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full">
                <img src={cat.photo} alt="" className="h-full w-full object-cover" />
              </span>
              {cat.label}
            </Link>
          ))}
        </div>

        <Link
          to="/ask-ai"
          className="hero-in group mt-5 inline-flex items-center gap-2 rounded-full border border-secondary/30 bg-secondary/10 px-3.5 py-1.5 text-sm font-medium text-secondary transition-colors hover:bg-secondary/20"
        >
          <Sparkles className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          Or just ask in plain language
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" strokeWidth={2} />
        </Link>

        {!isSignedIn && (
          <p className="hero-in mt-6 text-sm text-muted-foreground">
            New here?{' '}
            <Link to="/register" className="font-medium text-accent-ink transition-opacity hover:opacity-80">
              Create a free account
            </Link>
          </p>
        )}
      </div>

      {/* Ticker */}
      <div aria-hidden="true" className="hero-marquee relative z-10 mt-14 border-y border-border py-3">
        <div className="hero-marquee-track">
          {[...TICKER, ...TICKER].map((item, i) => (
            <span key={i} className="hero-marquee-item">
              {item}
              <span className="hero-marquee-star">✦</span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
