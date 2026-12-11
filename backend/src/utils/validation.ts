import { ValidationError } from './errors';

export function requirePositiveInteger(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new ValidationError(`${field} must be a whole number of at least 1`);
  }
  return value;
}

export function hasEventStarted(dateTime: Date): boolean {
  return dateTime.getTime() <= Date.now();
}
