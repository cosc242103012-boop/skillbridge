import { ApiError } from './api';
/** First message per field from an API validation error, e.g. { title: "Give the project a title" }. */
export const fieldErrors = (e: unknown): Record<string, string> => (e instanceof ApiError && e.fields ? Object.fromEntries(Object.entries(e.fields).map(([k, m]) => [k, m[0]])) : {});
export const errorText = (e: unknown, fallback = 'Something went wrong. Try again.') => (e instanceof Error ? e.message : fallback);
