import type { StringValue } from 'ms';

import { addMilliseconds } from 'date-fns';
import ms from 'ms';

import { startOfDayInTimeZone } from './time';

export function isSessionAgeValid(age: StringValue | null, from: Date, to = new Date()): boolean {
  if (!age)
    return true;

  return to.getTime() - from.getTime() < ms(age);
}

export function isSessionFixedPeriodValid(period: `${StringValue}+${StringValue}` | null, from: Date, timeZone: string): boolean {
  if (!period)
    return true;

  const [startOffset, endOffset] = period.split('+');

  const cutoff = addMilliseconds(startOfDayInTimeZone(addMilliseconds(from, ms(startOffset as StringValue)), timeZone), ms(endOffset as StringValue));

  return Date.now() < cutoff.getTime();
}
