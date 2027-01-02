import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import { clearPromptStores, getOrCreatePromptStateStore } from './prompt';

describe('clearPromptStores', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it('should not restore previous state when store is recreated', () => {
    getOrCreatePromptStateStore('as-served-prompt')().updateState('food-1', 'prompt-1', { value: 1 });

    clearPromptStores();

    expect(getOrCreatePromptStateStore('as-served-prompt')().prompts).toEqual({});
  });
});
