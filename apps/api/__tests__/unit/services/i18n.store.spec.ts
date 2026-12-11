import type { IoC } from '@intake24/api/ioc';

import i18nStore from '@intake24/api/services/core/i18n/i18n.store';

function createStore(translations: { section: string; messages: object; language: { code: string } }[]) {
  const logger = {
    child: () => ({
      info: () => {},
    }),
  };
  const models = {
    system: {
      LanguageTranslation: {
        findAll: async () => translations,
      },
    },
  };

  return i18nStore({ logger, models } as unknown as Pick<IoC, 'logger' | 'models'>);
}

describe('i18n store', () => {
  it('falls back to English for keys missing in the locale', async () => {
    const store = createStore([
      {
        section: 'rateLimit',
        messages: { generic: 'Trop de requêtes' },
        language: { code: 'xx' },
      },
    ]);
    await store.reload();

    expect(store.translate('rateLimit.generic', 'xx')).toBe('Trop de requêtes');
    expect(store.translate('rateLimit.login', 'xx')).toBe('Too many failed login attempts, try again later.');
    expect(store.translate('validation.attributes.active', 'xx')).toBe('Active');
  });

  it('returns the key when it is missing in English too', async () => {
    const store = createStore([]);
    await store.reload();

    expect(store.translate('rateLimit.unknown', 'en')).toBe('rateLimit.unknown');
    expect(store.translate('rateLimit', 'en')).toBe('rateLimit');
  });

  it('resolves paths deeper than a string to that string', async () => {
    const store = createStore([]);
    await store.reload();

    expect(store.translate('validation.attributes.roles.0', 'en')).toBe('Roles');
  });
});
