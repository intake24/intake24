import { pickBy } from 'lodash-es';
import { z } from 'zod';

import { hasTranslation, localeTranslation, translationRequired } from '../common';
import { standardUnitAttributes } from '../http/admin';

// Version 2.0 packages could contain null translations, these are dropped on parse
const pkgV2StandardUnitTranslation = localeTranslation
  .transform(value => pickBy(value, (text): text is string => text !== null))
  .refine(hasTranslation, translationRequired);

export const pkgV2StandardUnit = standardUnitAttributes.pick({
  code: true,
  name: true,
  icon: true,
}).partial({ icon: true }).extend({
  estimateIn: pkgV2StandardUnitTranslation,
  howMany: pkgV2StandardUnitTranslation,
});

export type PkgV2StandardUnit = z.infer<typeof pkgV2StandardUnit>;

export const pkgV2StandardUnitList = pkgV2StandardUnit.array().superRefine((units, ctx) => {
  const seen = new Set<string>();

  units.forEach(({ code }, index) => {
    if (seen.has(code)) {
      ctx.addIssue({
        code: 'custom',
        message: `Duplicate standard unit code "${code}"`,
        path: [index, 'code'],
      });
    }

    seen.add(code);
  });
});
