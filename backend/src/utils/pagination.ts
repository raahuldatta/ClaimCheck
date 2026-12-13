import { ValidationError } from './errors';

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 50;

/** Pagination is opt-in: a request with no `page` query param gets back the
    plain array it always has (the admin event table and the AI search path
    both depend on that), and only passing `page` switches a list endpoint
    over to the `{ items, total, ... }` shape. */
export function parsePaginationParams(query: { page?: unknown; pageSize?: unknown }): PaginationParams | undefined {
  if (query.page === undefined) return undefined;

  const page = Number(query.page);
  if (!Number.isInteger(page) || page < 1) {
    throw new ValidationError('page must be a positive integer');
  }

  const pageSize = query.pageSize !== undefined ? Number(query.pageSize) : DEFAULT_PAGE_SIZE;
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
    throw new ValidationError(`pageSize must be an integer between 1 and ${MAX_PAGE_SIZE}`);
  }

  return { page, pageSize };
}

export function paginate<T>(items: T[], { page, pageSize }: PaginationParams): PaginatedResult<T> {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), total, page, pageSize, totalPages };
}
