import { isSessionFixedPeriodValid } from './session';

describe('isSessionFixedPeriodValid', () => {
  const startTime = new Date('2026-12-01T10:00:00Z');

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should cut off at fixed time of the next day in the given time zone', () => {
    vi.useFakeTimers({
      now: new Date('2026-12-02T08:30:00Z'),
    });

    expect(isSessionFixedPeriodValid('0d+28h', startTime, 'UTC')).toBe(false);
    expect(isSessionFixedPeriodValid('0d+28h', startTime, 'America/New_York')).toBe(true);
  });
});
