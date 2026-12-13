import type { Seat } from '../types';

export interface PositionedSeat extends Seat {
  x: number;
  y: number;
  z: number;
  /** Facing direction in radians, so a seat can be rotated to face the
      screen/field rather than always facing the same way (matters for the
      stadium layout, where sections sit on four different sides). */
  rotationY: number;
}

export interface SeatLayoutResult {
  seats: PositionedSeat[];
  /** Bounding info the scene uses to place the screen/field and point the
      camera at the layout's centre instead of the world origin. */
  center: { x: number; y: number; z: number };
  focalPlane: { width: number; depth: number; z: number } | null;
}

const MOVIE_SEAT_SPACING_X = 0.55;
const MOVIE_ROW_SPACING_Z = 0.7;
const MOVIE_ROW_RISE_Y = 0.16;
const MOVIE_FRONT_OFFSET_Z = 1.6;

function groupByRow(seats: Seat[]): Map<string, Seat[]> {
  const rows = new Map<string, Seat[]>();
  for (const seat of seats) {
    const list = rows.get(seat.row) ?? [];
    list.push(seat);
    rows.set(seat.row, list);
  }
  for (const list of rows.values()) list.sort((a, b) => a.number - b.number);
  return rows;
}

/** One block of rows facing a screen at z=0, each row further back (+z)
    and slightly higher (+y) than the last - a raked cinema hall floor. */
export function layoutMovieSeats(seats: Seat[]): SeatLayoutResult {
  const rows = [...groupByRow(seats).entries()].sort(([a], [b]) => a.localeCompare(b));
  const positioned: PositionedSeat[] = [];
  let maxRowWidth = 0;

  rows.forEach(([, rowSeats], rowIndex) => {
    const z = MOVIE_FRONT_OFFSET_Z + rowIndex * MOVIE_ROW_SPACING_Z;
    const y = rowIndex * MOVIE_ROW_RISE_Y;
    const width = (rowSeats.length - 1) * MOVIE_SEAT_SPACING_X;
    maxRowWidth = Math.max(maxRowWidth, width);

    rowSeats.forEach((seat, i) => {
      const x = i * MOVIE_SEAT_SPACING_X - width / 2;
      positioned.push({ ...seat, x, y, z, rotationY: 0 });
    });
  });

  const maxZ = MOVIE_FRONT_OFFSET_Z + Math.max(0, rows.length - 1) * MOVIE_ROW_SPACING_Z;
  const maxY = Math.max(0, rows.length - 1) * MOVIE_ROW_RISE_Y;

  return {
    seats: positioned,
    center: { x: 0, y: maxY / 2, z: maxZ / 2 },
    focalPlane: { width: maxRowWidth + 2, depth: 0.2, z: 0 },
  };
}

const STADIUM_SEAT_SPACING = 0.5;
const STADIUM_ROW_SPACING = 0.6;
const STADIUM_ROW_RISE_Y = 0.28;
const STADIUM_FRONT_OFFSET = 1;
const FIELD_HALF_WIDTH = 6;
const FIELD_HALF_DEPTH = 4;

interface SectionPlacement {
  /** Unit vector pointing away from the field (the direction rows stack). */
  outward: { x: number; z: number };
  /** Unit vector along the row (the direction seats spread within a row). */
  along: { x: number; z: number };
  /** Point on the field's edge this section starts from. */
  edge: { x: number; z: number };
  rotationY: number;
}

const SECTION_PLACEMENTS: Record<string, SectionPlacement> = {
  North: { outward: { x: 0, z: -1 }, along: { x: 1, z: 0 }, edge: { x: 0, z: -FIELD_HALF_DEPTH }, rotationY: 0 },
  South: { outward: { x: 0, z: 1 }, along: { x: -1, z: 0 }, edge: { x: 0, z: FIELD_HALF_DEPTH }, rotationY: Math.PI },
  East: { outward: { x: 1, z: 0 }, along: { x: 0, z: 1 }, edge: { x: FIELD_HALF_WIDTH, z: 0 }, rotationY: -Math.PI / 2 },
  West: { outward: { x: -1, z: 0 }, along: { x: 0, z: -1 }, edge: { x: -FIELD_HALF_WIDTH, z: 0 }, rotationY: Math.PI / 2 },
};

function groupBySectionThenRow(seats: Seat[]): Map<string, Map<string, Seat[]>> {
  const sections = new Map<string, Map<string, Seat[]>>();
  for (const seat of seats) {
    const key = seat.section ?? 'General';
    const rows = sections.get(key) ?? new Map<string, Seat[]>();
    const list = rows.get(seat.row) ?? [];
    list.push(seat);
    rows.set(seat.row, list);
    sections.set(key, rows);
  }
  for (const rows of sections.values()) {
    for (const list of rows.values()) list.sort((a, b) => a.number - b.number);
  }
  return sections;
}

/** Four tiered sections around a rectangular field, each stacking its rows
    outward and upward from the field's edge - an approximated stadium
    bowl (flat sides, not a true curve) that keeps the geometry simple
    while still reading as "stands around a pitch" from an orbit camera. */
export function layoutStadiumSeats(seats: Seat[]): SeatLayoutResult {
  const sections = groupBySectionThenRow(seats);
  const positioned: PositionedSeat[] = [];

  for (const [sectionName, rows] of sections) {
    const placement = SECTION_PLACEMENTS[sectionName] ?? SECTION_PLACEMENTS.North;
    const sortedRows = [...rows.entries()].sort(([a], [b]) => a.localeCompare(b));

    sortedRows.forEach(([, rowSeats], rowIndex) => {
      const distance = STADIUM_FRONT_OFFSET + rowIndex * STADIUM_ROW_SPACING;
      const baseX = placement.edge.x + placement.outward.x * distance;
      const baseZ = placement.edge.z + placement.outward.z * distance;
      const y = rowIndex * STADIUM_ROW_RISE_Y;
      const width = (rowSeats.length - 1) * STADIUM_SEAT_SPACING;

      rowSeats.forEach((seat, i) => {
        const offset = i * STADIUM_SEAT_SPACING - width / 2;
        const x = baseX + placement.along.x * offset;
        const z = baseZ + placement.along.z * offset;
        positioned.push({ ...seat, x, y, z, rotationY: placement.rotationY });
      });
    });
  }

  return {
    seats: positioned,
    center: { x: 0, y: 0.6, z: 0 },
    focalPlane: { width: FIELD_HALF_WIDTH * 2, depth: FIELD_HALF_DEPTH * 2, z: 0 },
  };
}

/** Picks the right 3D layout for a category - sports is a bowl around a
    field, everything else with a seat map (movie/concert/conference) is
    one raked block of rows facing a stage/screen. */
export function layoutSeats(category: string, seats: Seat[]): SeatLayoutResult {
  if (category === 'sports') return layoutStadiumSeats(seats);
  return layoutMovieSeats(seats);
}
