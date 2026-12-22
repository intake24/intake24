import { strongPassword, strongPasswordOptional } from './password';

describe('strong password', () => {
  const valid = 'Password123';
  const multiByte = `Password1${'é'.repeat(32)}`;

  it('should accept password up to 72 bytes', () => {
    expect(strongPassword.safeParse(valid.padEnd(72, 'a')).success).toBe(true);
  });

  it('should reject password over 72 bytes', () => {
    expect(strongPassword.safeParse(valid.padEnd(73, 'a')).success).toBe(false);
    expect(strongPasswordOptional.safeParse(valid.padEnd(73, 'a')).success).toBe(false);
  });

  it('should count bytes, not characters', () => {
    expect(multiByte.length).toBeLessThan(72);
    expect(strongPassword.safeParse(multiByte).success).toBe(false);
  });
});
