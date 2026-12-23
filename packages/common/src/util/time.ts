import { TZDate } from '@date-fns/tz';
import { endOfDay, startOfDay } from 'date-fns';
import { z } from 'zod';

export const time = z.object({
  hours: z.number().int().min(0).max(23),
  minutes: z.number().int().min(0).max(59),
});
export type Time = z.infer<typeof time>;

export function fromTime(time: Time, doubleDigit = true): string {
  const { hours, minutes } = time;

  if (!doubleDigit)
    return `${hours}:${minutes}`;

  return [hours, minutes]
    .map(item => (item.toString().length === 1
      ? `0${item}`
      : item.toString()))
    .join(':');
}

export function toTime(time: string): Time {
  const [hours, minutes] = time.split(':').map(item => Number.parseInt(item, 10));

  return { hours, minutes };
}

export function toMinutes(time: Time | string) {
  const { hours, minutes } = typeof time === 'string'
    ? toTime(time)
    : time;

  return hours * 60 + minutes;
}

export function minutesWrapAround(minutes: number) {
  return minutes < 0
    ? 1440 + minutes
    : minutes;
}

// Intl.supportedValuesOf('timeZone') omits aliases (e.g. Europe/Kiev) that browsers still report, so let Intl reject unknown zones
export function isValidTimeZone(timeZone: string): boolean {
  try {
    return !!new Intl.DateTimeFormat(undefined, { timeZone }).resolvedOptions().timeZone;
  }
  catch {
    return false;
  }
}

export const timeZone = z.string().refine(isValidTimeZone, { message: 'Invalid time zone' });

export function localTimeZone(): string {
  const { timeZone } = new Intl.DateTimeFormat().resolvedOptions();

  return isValidTimeZone(timeZone)
    ? timeZone
    : 'UTC';
}

// Date.getTimezoneOffset() is positive west of UTC, e.g. -60 for UTC+01:00
export function offsetTimeZone(tzOffset: number): string {
  const minutes = Math.abs(tzOffset);
  const hours = String(Math.floor(minutes / 60)).padStart(2, '0');

  return `${tzOffset > 0
    ? '-'
    : '+'}${hours}:${String(minutes % 60).padStart(2, '0')}`;
}

export function startOfDayInTimeZone(date: Date, timeZone: string): Date {
  return new Date(startOfDay(new TZDate(date, timeZone)).getTime());
}

function calendarDayInTimeZone(day: string, timeZone: string): TZDate {
  const [year, month, date] = day.split('-').map(Number);
  return new TZDate(year, month - 1, date, timeZone);
}

export function startOfCalendarDay(day: string, timeZone: string): Date {
  return new Date(calendarDayInTimeZone(day, timeZone).getTime());
}

export function endOfCalendarDay(day: string, timeZone: string): Date {
  return new Date(endOfDay(calendarDayInTimeZone(day, timeZone)).getTime());
}
