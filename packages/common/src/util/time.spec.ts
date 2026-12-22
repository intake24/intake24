import { time } from './time';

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
