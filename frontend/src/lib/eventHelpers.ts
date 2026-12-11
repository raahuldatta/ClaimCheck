export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function hasEventStarted(dateTimeIso: string): boolean {
  return new Date(dateTimeIso).getTime() <= Date.now();
}
