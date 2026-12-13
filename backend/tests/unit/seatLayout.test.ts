import {
  generateMovieSeatLayout,
  generateStadiumSeatLayout,
  generateSeatLayout,
} from '../../src/lib/seatLayout';

function uniqueKeys(seats: { section: string | null; row: string; number: number }[]): Set<string> {
  return new Set(seats.map((s) => `${s.section ?? ''}-${s.row}-${s.number}`));
}

describe('generateMovieSeatLayout', () => {
  it('generates exactly the requested total number of seats', () => {
    const seats = generateMovieSeatLayout(96, 400);
    expect(seats).toHaveLength(96);
  });

  it('gives every seat a unique row+number', () => {
    const seats = generateMovieSeatLayout(96, 400);
    expect(uniqueKeys(seats).size).toBe(96);
  });

  it('has no section (a cinema hall is one block, not multiple sections)', () => {
    const seats = generateMovieSeatLayout(50, 400);
    expect(seats.every((s) => s.section === null)).toBe(true);
  });

  it('marks the back rows as premium, priced above the base price', () => {
    const seats = generateMovieSeatLayout(100, 400);
    const premium = seats.filter((s) => s.tier === 'premium');
    const standard = seats.filter((s) => s.tier === 'standard');

    expect(premium.length).toBeGreaterThan(0);
    expect(standard.length).toBeGreaterThan(0);
    expect(premium.every((s) => s.price > 400)).toBe(true);
    expect(standard.every((s) => s.price === 400)).toBe(true);
  });

  it('returns an empty layout for zero or negative seats', () => {
    expect(generateMovieSeatLayout(0, 400)).toEqual([]);
    expect(generateMovieSeatLayout(-5, 400)).toEqual([]);
  });

  it('handles a count that does not divide evenly into full rows', () => {
    const seats = generateMovieSeatLayout(23, 400);
    expect(seats).toHaveLength(23);
    expect(uniqueKeys(seats).size).toBe(23);
  });
});

describe('generateStadiumSeatLayout', () => {
  it('generates exactly the requested total number of seats, spread across 4 sections', () => {
    const seats = generateStadiumSeatLayout(400, 500);
    expect(seats).toHaveLength(400);
    const sections = new Set(seats.map((s) => s.section));
    expect(sections.size).toBe(4);
  });

  it('gives every seat a unique section+row+number', () => {
    const seats = generateStadiumSeatLayout(347, 500);
    expect(uniqueKeys(seats).size).toBe(347);
  });

  it('marks only the front row of each section as premium', () => {
    const seats = generateStadiumSeatLayout(400, 500);
    const premiumRows = new Set(seats.filter((s) => s.tier === 'premium').map((s) => `${s.section}-${s.row}`));
    // Exactly one premium row per section (4 sections).
    expect(premiumRows.size).toBe(4);
    for (const key of premiumRows) {
      expect(key.endsWith('-A')).toBe(true);
    }
  });

  it('returns an empty layout for zero seats', () => {
    expect(generateStadiumSeatLayout(0, 500)).toEqual([]);
  });
});

describe('generateSeatLayout', () => {
  it('uses the movie layout for category "movie"', () => {
    const seats = generateSeatLayout('movie', 30, 400);
    expect(seats).not.toBeNull();
    expect(seats!.every((s) => s.section === null)).toBe(true);
  });

  it('uses the stadium layout for category "sports"', () => {
    const seats = generateSeatLayout('sports', 80, 500);
    expect(seats).not.toBeNull();
    expect(seats!.some((s) => s.section !== null)).toBe(true);
  });

  it('uses the movie layout for "concert" and "conference" too', () => {
    for (const category of ['concert', 'conference']) {
      const seats = generateSeatLayout(category, 30, 400);
      expect(seats).not.toBeNull();
      expect(seats!.every((s) => s.section === null)).toBe(true);
    }
  });

  it('returns null for theatre or any unrecognised category', () => {
    expect(generateSeatLayout('theatre', 50, 100)).toBeNull();
    expect(generateSeatLayout('something-else', 50, 100)).toBeNull();
  });
});
