import type { StringValue } from 'ms';

import { formatDate } from 'date-fns/format';
import ms from 'ms';

/**
 * Add time
 *
 * @param {(string | number)} offset time in `ms` format or milliseconds
 * @param {Date} [since]
 * @returns {Date}
 */
export function addTime(offset: StringValue | number, since: Date = new Date()): Date {
  return new Date(since.getTime() + (typeof offset === 'string'
    ? ms(offset)
    : offset));
}

/**
 * Subtract time
 *
 * @param {(string | number)} offset time in `ms` format or milliseconds
 * @param {Date} [since]
 * @returns {Date}
 */
export function subtractTime(offset: StringValue | number, since: Date = new Date()): Date {
  return new Date(since.getTime() - (typeof offset === 'string'
    ? ms(offset)
    : offset));
}

/**
 * Simple sleep/wait async helper
 *
 * @param {number} timeout
 * @returns {Promise<void>}
 */
export function sleep(timeout: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, timeout);
  });
}

/**
 * Generates a filename with a concise timestamp in YYYYMMDDHHmm format (e.g., file-20251112-1345.zip)
 */
export function getTimestampedFileName(baseName: string, extension: string): string {
  const timestamp = formatDate(new Date(), 'yyyyMMdd-HHmm');
  return `${baseName}-${timestamp}.${extension}`;
}

/**
 * Start of the client's calendar day as an absolute instant
 *
 * @param {number} tzOffset client's `Date.getTimezoneOffset()` in minutes (positive west of UTC)
 * @param {Date} [now]
 * @returns {Date}
 */
export function clientStartOfDay(tzOffset: number, now: Date = new Date()): Date {
  const day = 24 * 60 * 60 * 1000;
  const offset = tzOffset * 60 * 1000;

  return new Date(Math.floor((now.getTime() - offset) / day) * day + offset);
}
