import { ApiError, isPermissionDeniedError } from '../../services/api/errors';

/** `retrySafe`: sending the same thing again cannot save it twice. */
export function saveErrorText(error: unknown, fallback: string, { retrySafe }: { retrySafe: boolean }): string {
  if (error instanceof ApiError && error.isNetworkError) {
    return retrySafe
      ? 'Could not reach SIE. What you typed is still here — check your connection and try again.'
      : 'Could not reach SIE. It may have been saved — refresh the page to check before trying again.';
  }
  if (isPermissionDeniedError(error)) return 'You don’t have permission to do this in this organization.';
  return error instanceof Error ? error.message : fallback;
}

/** 16px on a phone: iOS zooms the page when a smaller field takes focus. */
export const FIELD_CLASS = 'text-base sm:text-sm';
