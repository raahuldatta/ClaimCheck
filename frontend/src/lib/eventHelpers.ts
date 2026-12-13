export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function hasEventStarted(dateTimeIso: string): boolean {
  return new Date(dateTimeIso).getTime() <= Date.now();
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

export function formatCurrency(amount: number): string {
  return inrFormatter.format(amount);
}

/** Movie, concert, conference, and sports events have a generated Seat map
    (see backend's generateSeatLayout) - theatre keeps the plain
    ticket-count booking flow. Centralised here so the three pages that
    branch on this stay in sync instead of repeating the category check. */
export function hasSeatMap(category: string): boolean {
  return category === 'movie' || category === 'concert' || category === 'conference' || category === 'sports';
}

export function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}
