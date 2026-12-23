import { endOfCalendarDay, isValidTimeZone, localTimeZone, offsetTimeZone, startOfCalendarDay, startOfDayInTimeZone, time } from './time';

describe('time schema', () => {
  it.each([
    { hours: 0, minutes: 0 },
    { hours: 23, minutes: 59 },
  ])('should accept $hours:$minutes', (value) => {
    expect(time.safeParse(value).success).toBe(true);
  });

  it.each([
    { hours: 7.5, minutes: 0 },
    { hours: 24, minutes: 0 },
    { hours: 7, minutes: 60 },
    { hours: -1, minutes: 0 },
  ])('should reject $hours:$minutes', (value) => {
    expect(time.safeParse(value).success).toBe(false);
  });
});

describe('time zone helpers', () => {
  it('should validate IANA time zones', () => {
    expect(isValidTimeZone('Europe/London')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('Invalid/Zone')).toBe(false);
  });

  it('should fall back to UTC when browser cannot detect time zone', () => {
    const resolvedOptions = Intl.DateTimeFormat.prototype.resolvedOptions;
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (this: Intl.DateTimeFormat) {
      return {
        ...resolvedOptions.call(this),
        timeZone: 'Etc/Unknown',
      };
    });

    expect(localTimeZone()).toBe('UTC');
    vi.restoreAllMocks();
  });

  it('should convert Date.getTimezoneOffset() to offset time zone', () => {
    expect(offsetTimeZone(-60)).toBe('+01:00');
    expect(offsetTimeZone(330)).toBe('-05:30');
    expect(offsetTimeZone(0)).toBe('+00:00');
    expect(startOfDayInTimeZone(new Date('2026-12-01T23:30:00Z'), offsetTimeZone(-60)).toISOString()).toBe('2026-12-01T23:00:00.000Z');
  });

  it('should return start of day in time zone', () => {
    const now = new Date('2026-12-01T23:30:00Z');

    expect(startOfDayInTimeZone(now, 'UTC').toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(startOfDayInTimeZone(now, 'Europe/Prague').toISOString()).toBe('2026-12-01T23:00:00.000Z');
    expect(startOfDayInTimeZone(now, 'America/New_York').toISOString()).toBe('2026-12-01T05:00:00.000Z');
  });

  it('should respect daylight saving change on the day', () => {
    expect(startOfCalendarDay('2026-03-29', 'Europe/London').toISOString()).toBe('2026-03-29T00:00:00.000Z');
    expect(endOfCalendarDay('2026-03-29', 'Europe/London').toISOString()).toBe('2026-03-29T22:59:59.999Z');
  });
});
