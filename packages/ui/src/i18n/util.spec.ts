import { createI18n } from 'vue-i18n';

import { createTranslate } from './util';

describe('translate', () => {
  const i18n = createI18n({
    legacy: false,
    locale: 'en',
    messages: {
      en: { label: 'Default label' },
    },
  });
  const translate = createTranslate(i18n.global as Parameters<typeof createTranslate>[0]);

  it('falls back to the first non-empty translation', () => {
    expect(translate({ en: '', cy: 'Cwestiwn' })).toBe('Cwestiwn');
    expect(translate({ en: null, cy: 'Cwestiwn' })).toBe('Cwestiwn');
  });

  it('prefers the path message over other languages', () => {
    expect(translate({ cy: 'Cwestiwn' }, { path: 'label' })).toBe('Default label');
  });
});
