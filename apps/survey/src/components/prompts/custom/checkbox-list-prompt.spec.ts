import type { UpdateFoodSubset } from '@intake24/common/prompts';

import { enableAutoUnmount, shallowMount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computed, ref } from 'vue';

import { updateFoodCodePlaceholder } from '@intake24/common/prompts';

import CheckboxListPrompt from './checkbox-list-prompt.vue';

enableAutoUnmount(afterEach);

vi.mock('@intake24/survey/composables', () => ({
  useForm: () => ({
    form: ref({ isValid: true }),
    inputTooLog: () => () => true,
  }),
  usePromptUtils: (_props: unknown, { emit }: { emit: (event: string, ...args: unknown[]) => void }) => ({
    action: (type: string, ...args: unknown[]) => emit('action', type, ...args),
    customPromptLayout: computed(() => 'card-layout'),
    type: computed(() => 'checkboxList'),
  }),
}));

vi.mock('@intake24/ui', () => ({
  useI18n: () => ({
    i18n: {
      locale: ref('en'),
      t: (key: string) => key,
    },
  }),
}));

vi.mock('../partials', () => ({
  Next: { name: 'Next', template: '<button />' },
}));

vi.mock('../layouts', () => ({
  BaseLayout: { name: 'BaseLayout', template: '<div />' },
  CardLayout: { name: 'CardLayout', template: '<div />' },
  PanelLayout: { name: 'PanelLayout', template: '<div />' },
}));

const subsets: UpdateFoodSubset[] = [
  {
    options: ['a', 'b'],
    action: {
      type: 'updateFood',
      params: { code: 'FOOD_AB' },
    },
  },
  {
    options: ['a'],
    action: {
      type: 'updateFood',
      params: { code: updateFoodCodePlaceholder },
    },
  },
  {
    options: ['b'],
    action: {
      type: 'updateFood',
      params: { code: '' },
    },
  },
];

function mountPrompt(selected: string[], target: 'food' | 'meal' = 'food') {
  return shallowMount(CheckboxListPrompt, {
    props: {
      ...(target === 'food'
        ? {
            food: { id: 'food-1' } as never,
          }
        : {
            meal: { id: 'meal-1' } as never,
          }),
      modelValue: selected,
      prompt: {
        id: 'checkbox-list-prompt',
        component: 'checkbox-list-prompt',
        type: 'custom',
        options: {
          en: [
            { label: 'A', value: 'a' },
            { label: 'B', value: 'b' },
            { label: 'C', value: 'c' },
          ],
        },
        updateFoodActions: { en: subsets },
        other: false,
        validation: { required: false },
      } as never,
      section: 'foods',
    },
    global: {
      stubs: {
        CardLayout: {
          emits: ['action'],
          template: `<div>
            <button class="layout-next" @click="$emit('action', 'next')" />
            <button class="layout-add-meal" @click="$emit('action', 'addMeal')" />
            <slot />
            <slot name="actions" />
          </div>`,
        },
        Next: {
          props: ['disabled'],
          emits: ['click'],
          template: '<button class="next" :disabled="disabled" @click="$emit(\'click\')" />',
        },
        VForm: {
          setup: () => ({ isValid: true }),
          template: '<form><slot /></form>',
        },
      },
    },
  });
}

describe('checkbox list prompt', () => {
  it('dispatches updateFood for a configured combination', async () => {
    const wrapper = mountPrompt(['b', 'a']);

    await wrapper.find('button.next').trigger('click');

    expect(wrapper.emitted('action')).toEqual([
      [
        'updateFood',
        'food-1',
        { code: 'FOOD_AB' },
      ],
    ]);
  });

  it('applies a configured combination when next comes from the layout', async () => {
    const wrapper = mountPrompt(['a', 'b']);

    await wrapper.find('button.layout-next').trigger('click');

    expect(wrapper.emitted('action')).toEqual([
      [
        'updateFood',
        'food-1',
        { code: 'FOOD_AB' },
      ],
    ]);
  });

  it('forwards other layout actions unchanged', async () => {
    const wrapper = mountPrompt(['a', 'b']);

    await wrapper.find('button.layout-add-meal').trigger('click');

    expect(wrapper.emitted('action')).toEqual([
      ['addMeal'],
    ]);
  });

  it('dispatches next for a configured combination without a food', async () => {
    const wrapper = mountPrompt(['a', 'b'], 'meal');

    await wrapper.find('button.next').trigger('click');

    expect(wrapper.emitted('action')).toEqual([
      ['next'],
    ]);
  });

  it.each([
    [
      'without a subset',
      ['a', 'c'],
    ],
    [
      'with a placeholder code',
      ['a'],
    ],
    [
      'with an empty code',
      ['b'],
    ],
  ])('dispatches next for a combination %s', async (_, selected) => {
    const wrapper = mountPrompt(selected);

    await wrapper.find('button.next').trigger('click');

    expect(wrapper.emitted('action')).toEqual([
      ['next'],
    ]);
  });
});
