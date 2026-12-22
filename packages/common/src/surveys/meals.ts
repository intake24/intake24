import { z } from 'zod';

import { requiredLocaleTranslationWithLimit } from '../types/common';

export const meal = z.object({
  name: requiredLocaleTranslationWithLimit({ max: 64 }),
  time: z.string().regex(/^([01]?\d|2[0-3]):[0-5]\d$/),
  flags: z.array(z.string()),
});

export type Meal = z.infer<typeof meal>;
