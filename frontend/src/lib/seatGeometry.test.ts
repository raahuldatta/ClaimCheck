import { describe, expect, it } from 'vitest';
import { layoutMovieSeats, layoutStadiumSeats, layoutSeats } from './seatGeometry';
import type { Seat } from '../types';

function makeSeat(overrides: Partial<Seat>): Seat {
  return {
    id: `${overrides.section ?? 'none'}-${overrides.row}-${overrides.number}`,
    eventId: 'event-1',
    section: null,
    row: 'A',
    number: 1,
    tier: 'standard',
    price: 400,
    status: 'AVAILABLE',
    bookingId: null,
    ...overrides,
  };
}

describe('layoutMovieSeats', () => {
  it('positions every seat exactly once', () => {
    const seats = [
      makeSeat({ row: 'A', number: 1 }),
      makeSeat({ row: 'A', number: 2 }),
      makeSeat({ row: 'B', number: 1 }),
    ];
    const { seats: positioned } = layoutMovieSeats(seats);
    expect(positioned).toHaveLength(3);
  });

  it('pushes later rows further back (+z) and higher (+y) than earlier rows', () => {
    const seats = [makeSeat({ row: 'A', number: 1 }), makeSeat({ row: 'B', number: 1 })];
    const { seats: positioned } = layoutMovieSeats(seats);
    const rowA = positioned.find((s) => s.row === 'A')!;
    const rowB = positioned.find((s) => s.row === 'B')!;

    expect(rowB.z).toBeGreaterThan(rowA.z);
    expect(rowB.y).toBeGreaterThan(rowA.y);
  });

  it('centers seats within a row around x=0', () => {
    const seats = [makeSeat({ row: 'A', number: 1 }), makeSeat({ row: 'A', number: 2 }), makeSeat({ row: 'A', number: 3 })];
    const { seats: positioned } = layoutMovieSeats(seats);
    const xs = positioned.map((s) => s.x).sort((a, b) => a - b);
    expect(xs[1]).toBeCloseTo(0, 5);
    expect(xs[0]).toBeCloseTo(-xs[2], 5);
  });

  it('gives every seat the same rotation (all facing the screen)', () => {
    const seats = [makeSeat({ row: 'A', number: 1 }), makeSeat({ row: 'B', number: 1 })];
    const { seats: positioned } = layoutMovieSeats(seats);
    expect(positioned.every((s) => s.rotationY === 0)).toBe(true);
  });

  it('returns a focal plane (the screen) in front of row A', () => {
    const { focalPlane, seats } = layoutMovieSeats([makeSeat({ row: 'A', number: 1 })]);
    expect(focalPlane).not.toBeNull();
    expect(focalPlane!.z).toBeLessThan(seats[0].z);
  });
});

describe('layoutStadiumSeats', () => {
  function stadiumSeats(): Seat[] {
    const sections = ['North', 'East', 'South', 'West'];
    const seats: Seat[] = [];
    for (const section of sections) {
      for (const row of ['A', 'B']) {
        for (let n = 1; n <= 3; n++) {
          seats.push(makeSeat({ section, row, number: n }));
        }
      }
    }
    return seats;
  }

  it('positions every seat exactly once', () => {
    const seats = stadiumSeats();
    const { seats: positioned } = layoutStadiumSeats(seats);
    expect(positioned).toHaveLength(seats.length);
  });

  it('places each section on a different side of the field (distinct rotation)', () => {
    const { seats: positioned } = layoutStadiumSeats(stadiumSeats());
    const rotations = new Set(positioned.map((s) => s.rotationY));
    expect(rotations.size).toBe(4);
  });

  it('pushes later rows further from the field edge than earlier rows, per section', () => {
    const { seats: positioned } = layoutStadiumSeats(stadiumSeats());
    const northA = positioned.find((s) => s.section === 'North' && s.row === 'A')!;
    const northB = positioned.find((s) => s.section === 'North' && s.row === 'B')!;
    // North's outward direction is -z, so a later (further) row has a more negative z.
    expect(northB.z).toBeLessThan(northA.z);
    expect(northB.y).toBeGreaterThan(northA.y);
  });

  it('falls back to a single "General" section when section is null', () => {
    const seats = [makeSeat({ section: null, row: 'A', number: 1 }), makeSeat({ section: null, row: 'A', number: 2 })];
    const { seats: positioned } = layoutStadiumSeats(seats);
    expect(positioned).toHaveLength(2);
  });
});

describe('layoutSeats', () => {
  it('uses the stadium layout for "sports"', () => {
    const seats = [makeSeat({ section: 'North', row: 'A', number: 1 })];
    const { seats: positioned } = layoutSeats('sports', seats);
    expect(positioned[0].rotationY).toBe(0); // North's rotation
  });

  it('uses the movie layout for "movie" and anything else', () => {
    const seats = [makeSeat({ row: 'A', number: 1 })];
    const { focalPlane } = layoutSeats('movie', seats);
    expect(focalPlane).not.toBeNull();
  });
});
