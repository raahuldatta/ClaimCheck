import axios, { AxiosError } from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.DEV
    ? import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api'
    : '/api',
});

export function setAuthToken(token: string | null): void {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
}

/** The backend always responds with { error: string } on failure - surface that message. */
export function getErrorMessage(err: unknown): string {
  if (err instanceof AxiosError) {
    return err.response?.data?.error ?? err.message;
  }
  return 'Something went wrong. Please try again.';
}
