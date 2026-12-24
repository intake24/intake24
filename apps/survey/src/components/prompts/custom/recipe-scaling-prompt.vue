<template>
  <component
    :is="customPromptLayout"
    v-bind="{ food, meal, prompt, section, isValid }"
    @action="action"
  >
    <v-card-text class="pt-6">
      <component
        :is="quantityCardComponent"
        v-if="prompt.multiple.type === 'counter'"
        v-model="answer"
        v-model:confirmed="confirmed"
        :confirm="prompt.multiple.confirm"
        :fraction="prompt.multiple.fraction"
        :max="prompt.multiple.max"
        :min="prompt.multiple.min"
        :whole="prompt.multiple.whole"
      />
      <quantity-slider
        v-else
        v-model="answer"
        v-model:confirmed="confirmed"
        :confirm="prompt.multiple.confirm"
        :current="prompt.multiple.current"
        :max="prompt.multiple.max"
        :min="prompt.multiple.min"
        :step="prompt.multiple.step"
      />
    </v-card-text>
    <template #actions>
      <next :disabled="!isValid" @click="action('next')" />
    </template>
  </component>
</template>

<script lang="ts" setup>
import type { PropType } from 'vue';

import type { RecipeBuilder } from '@intake24/common/surveys';

import { computed, onMounted, ref } from 'vue';

import { usePromptUtils } from '@intake24/survey/composables';

import { BaseLayout, CardLayout, PanelLayout } from '../layouts';
import { Next, QuantityCard, QuantityCardAccessible, QuantitySlider } from '../partials';
import { createBasePromptProps } from '../prompt-props';

defineOptions({
  name: 'RecipeScalingPrompt',
  components: {
    BaseLayout,
    CardLayout,
    PanelLayout,
    QuantityCard,
    QuantityCardAccessible,
    QuantitySlider,
  },
});

const props = defineProps({
  ...createBasePromptProps<'recipe-scaling-prompt', RecipeBuilder>(),
  modelValue: {
    type: Number as PropType<number>,
  },
});

const emit = defineEmits(['action', 'update:modelValue']);

const { action, customPromptLayout } = usePromptUtils(props, { emit });
const confirmed = ref(typeof props.modelValue === 'number');

const answer = computed({
  get: () => props.modelValue
    ?? (props.prompt.multiple.type === 'counter'
      ? props.prompt.multiple.current ?? 1
      : props.prompt.multiple.current.value ?? 1),
  set: (value: number) => emit('update:modelValue', value),
});

const quantityCardComponent = computed(() =>
  props.prompt.quantityCard === 'accessible'
    ? QuantityCardAccessible
    : QuantityCard,
);

const isValid = computed(() =>
  answer.value > 0
  && (!props.prompt.multiple.confirm || confirmed.value),
);

onMounted(() => {
  if (typeof props.modelValue !== 'number')
    emit('update:modelValue', answer.value);
});

defineExpose({ isValid });
</script>
