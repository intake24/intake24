import validator from 'validator';
import { z } from 'zod';

// bcrypt ignores input past 72 bytes, so a longer password would match any password sharing its first 72 bytes
const withinHashLimit = (val: string) => new TextEncoder().encode(val).length <= 72;
const tooLong = { message: 'Password is too long' };

export const strongPassword = z.string().refine(val =>
  validator.isStrongPassword(val, {
    minLength: 10,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 0,
  }), { message: 'Weak password' }).refine(withinHashLimit, tooLong);

export const strongPasswordOptional = z.string().nullish().transform(val => val ?? undefined).refine((val) => {
  if (!val)
    return true;

  return validator.isStrongPassword(val, {
    minLength: 10,
    minLowercase: 1,
    minUppercase: 1,
    minNumbers: 1,
    minSymbols: 0,
  });
}, { message: 'Weak password' }).refine(val => !val || withinHashLimit(val), tooLong);

export const strongPasswordWithConfirm = z.object({
  password: strongPassword,
  passwordConfirm: strongPassword,
});

export const strongPasswordWithConfirmOptional = z.object({
  password: strongPasswordOptional,
  passwordConfirm: strongPasswordOptional,
});

export const usernameSchema = z.string().min(1).max(256).refine(val => !validator.isEmail(val), {
  message: 'Username cannot be an email address',
});
