import { clientStartOfDay } from '@intake24/api/util';

describe('clientStartOfDay', () => {
  it.each([
    [
      'UTC',
      0,
      '2026-12-22T23:00:00Z',
      '2026-12-22T00:00:00.000Z',
    ],
    [
      'New York late evening',
      300,
      '2026-12-23T04:00:00Z',
      '2026-12-22T05:00:00.000Z',
    ],
    [
      'New York early morning',
      300,
      '2026-12-22T06:00:00Z',
      '2026-12-22T05:00:00.000Z',
    ],
    [
      'Tokyo early morning',
      -540,
      '2026-12-22T16:00:00Z',
      '2026-12-22T15:00:00.000Z',
    ],
    [
      'Tokyo late evening',
      -540,
      '2026-12-22T14:00:00Z',
      '2026-12-21T15:00:00.000Z',
    ],
  ])('%s', (_, tzOffset, now, expected) => {
    expect(clientStartOfDay(tzOffset, new Date(now)).toISOString()).toBe(expected);
  });
});
