import { addYears } from 'date-fns';

import { personalAccessToken } from './personal-access-tokens.contract';

describe('personal access token store body', () => {
  const body = personalAccessToken.store.body;

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should evaluate expiry bounds at validation time', () => {
    vi.useFakeTimers();
    vi.setSystemTime(addYears(new Date(), 3));

    expect(body.safeParse({
      name: 'token',
      expiresAt: new Date(),
    }).success).toBe(false);
    expect(body.safeParse({
      name: 'token',
      expiresAt: addYears(new Date(), 1),
    }).success).toBe(true);
  });

  it('should reject expiry beyond 2 years', () => {
    expect(body.safeParse({
      name: 'token',
      expiresAt: addYears(new Date(), 3),
    }).success).toBe(false);
  });
});
