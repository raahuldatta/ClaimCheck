export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export interface HeroCopy {
  period: TimeOfDay;
  category: 'concert' | 'conference' | 'sports' | 'theatre' | 'movie';
  /** The phrase after "Find your next" - keeps the trailing period so it
      reads as a complete sentence either way. */
  highlight: string;
  tagline: string;
}

const COPY: Record<TimeOfDay, HeroCopy> = {
  morning: {
    period: 'morning',
    category: 'conference',
    highlight: 'morning lineup.',
    tagline: "Catch an early show or lock in matinee tickets before the day fills up.",
  },
  afternoon: {
    period: 'afternoon',
    category: 'movie',
    highlight: 'afternoon plan.',
    tagline: "Conferences, matinees, and afternoon sets - find something for the rest of today.",
  },
  evening: {
    period: 'evening',
    category: 'concert',
    highlight: 'evening out.',
    tagline: "Dinner-and-a-show energy - concerts, theatre, and sports kicking off tonight.",
  },
  night: {
    period: 'night',
    category: 'theatre',
    highlight: 'night out.',
    tagline:
      "Concerts, conferences, sports, theatre, and movies - search what's on, then book your seats in a few taps.",
  },
};

/** Buckets the device's local hour into a period - the only input this
    reads is the clock, so the hero's headline always matches whatever
    time it actually is for the person looking at it, device-local, not
    server or UTC time. */
export function getTimeOfDay(date: Date = new Date()): TimeOfDay {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function getHeroCopy(date: Date = new Date()): HeroCopy {
  return COPY[getTimeOfDay(date)];
}
