export type SeatTier = 'standard' | 'premium';

export interface SeatBlueprint {
  section: string | null;
  row: string;
  number: number;
  tier: SeatTier;
  price: number;
}

function rowLabel(index: number): string {
  return String.fromCharCode('A'.charCodeAt(0) + index);
}

const MOVIE_SEATS_PER_ROW = 10;
const MOVIE_PREMIUM_PRICE_MULTIPLIER = 1.25;
// The back ~30% of rows (further from the screen, in a raked cinema hall)
// are the premium tier.
const MOVIE_PREMIUM_ROW_FRACTION = 0.3;

/** A single block of rows, screen-facing - no sections, just row + seat
    number, like any real cinema hall. */
export function generateMovieSeatLayout(totalSeats: number, basePrice: number): SeatBlueprint[] {
  if (totalSeats <= 0) return [];

  const rows = Math.ceil(totalSeats / MOVIE_SEATS_PER_ROW);
  const premiumRowStart = Math.max(0, rows - Math.ceil(rows * MOVIE_PREMIUM_ROW_FRACTION));

  const seats: SeatBlueprint[] = [];
  let remaining = totalSeats;
  for (let r = 0; r < rows; r++) {
    const seatsInRow = Math.min(MOVIE_SEATS_PER_ROW, remaining);
    const tier: SeatTier = r >= premiumRowStart ? 'premium' : 'standard';
    const price = tier === 'premium' ? Math.round(basePrice * MOVIE_PREMIUM_PRICE_MULTIPLIER) : basePrice;
    for (let n = 1; n <= seatsInRow; n++) {
      seats.push({ section: null, row: rowLabel(r), number: n, tier, price });
    }
    remaining -= seatsInRow;
  }
  return seats;
}

const STADIUM_SECTIONS = ['North', 'East', 'South', 'West'];
const STADIUM_SEATS_PER_ROW = 20;
const STADIUM_PREMIUM_PRICE_MULTIPLIER = 1.5;

/** Four sections around the pitch, each its own block of rows - the front
    row of each section (closest to the field) is the premium tier. */
export function generateStadiumSeatLayout(totalSeats: number, basePrice: number): SeatBlueprint[] {
  if (totalSeats <= 0) return [];

  const perSection = Math.ceil(totalSeats / STADIUM_SECTIONS.length);
  const seats: SeatBlueprint[] = [];
  let totalRemaining = totalSeats;

  for (const section of STADIUM_SECTIONS) {
    let sectionRemaining = Math.min(perSection, totalRemaining);
    const rows = Math.ceil(sectionRemaining / STADIUM_SEATS_PER_ROW);

    for (let r = 0; r < rows && sectionRemaining > 0; r++) {
      const seatsInRow = Math.min(STADIUM_SEATS_PER_ROW, sectionRemaining);
      const tier: SeatTier = r === 0 ? 'premium' : 'standard';
      const price = tier === 'premium' ? Math.round(basePrice * STADIUM_PREMIUM_PRICE_MULTIPLIER) : basePrice;
      for (let n = 1; n <= seatsInRow; n++) {
        seats.push({ section, row: rowLabel(r), number: n, tier, price });
      }
      sectionRemaining -= seatsInRow;
      totalRemaining -= seatsInRow;
    }
  }
  return seats;
}

/** Movie, concert, and conference venues are all one raked block of rows
    facing a stage/screen, so they share generateMovieSeatLayout; sports is
    the one genuinely different shape (a bowl around a field). Theatre
    keeps the plain ticket-count flow (not asked for), and anything else
    returns null. */
export function generateSeatLayout(category: string, totalSeats: number, basePrice: number): SeatBlueprint[] | null {
  if (category === 'movie' || category === 'concert' || category === 'conference') {
    return generateMovieSeatLayout(totalSeats, basePrice);
  }
  if (category === 'sports') return generateStadiumSeatLayout(totalSeats, basePrice);
  return null;
}
