<template>
  <component
    :is="prompt.component"
    :key="prompt.id"
    v-model="state"
    v-bind="{
      meal,
      food,
      parentFood,
      prompt,
      section,
    }"
    @action="action"
  />
</template>

<script lang="ts" setup>
import type { CustomPromptAnswer, FoodState } from '@intake24/common/surveys';
import type { TrackingContext } from '@intake24/survey/util';

import { computed, ref, watch } from 'vue';

import { customPrompts } from '@intake24/survey/components/prompts';
import { getOrCreatePromptStateStore, useSurvey } from '@intake24/survey/stores';
import { pushFullHistoryEntry } from '@intake24/survey/stores/recall-history';

import { createHandlerProps, useCustomPromptHandler } from '../composables';

defineOptions({
  components: { ...customPrompts },
});

const props = defineProps(createHandlerProps());

const emit = defineEmits(['action']);

const infoPrompts = ['info-prompt'];

const {
  commitPromptAnswer,
  resolvePromptAnswer,
  foodOptional: food,
  mealOptional: meal,
  parentFoodOptional: parentFood,
}
  = useCustomPromptHandler(props);
const survey = useSurvey();

const promptStore = getOrCreatePromptStateStore<{ value: CustomPromptAnswer }>(props.prompt.component)();

function getEntityId(): string {
  if (survey.selection.element?.type === 'food')
    return food.value?.id ?? '$survey';
  if (survey.selection.element?.type === 'meal')
    return meal.value?.id ?? '$survey';
  return '$survey';
}

const entityId = getEntityId();
const storedState: CustomPromptAnswer | undefined = promptStore.prompts[entityId]?.[props.prompt.id]?.value;

const isInfoPrompt = computed(() => infoPrompts.includes(props.prompt.component));
const state = ref<CustomPromptAnswer | undefined>(
  isInfoPrompt.value
    ? 'next'
    : (storedState ?? resolvePromptAnswer(props.prompt)),
);

if (!isInfoPrompt.value) {
  watch(state, (value) => {
    if (value !== undefined)
      promptStore.updateState(entityId, props.prompt.id, { value });
  });
}

function commitAnswer() {
  if (props.prompt.component === 'no-more-information-prompt') {
    const newSelection = survey.selection;
    newSelection.mode = 'auto';
    survey.setSelection(newSelection);
  }

  if (props.prompt.component === 'recipe-scaling-prompt') {
    const recipe = food.value;
    if (recipe?.type !== 'recipe-builder')
      throw new Error('Recipe scaling prompt needs a recipe builder prompt');
    if (typeof state.value !== 'number' || !Number.isFinite(state.value) || state.value <= 0)
      throw new Error('Recipe scaling prompt needs a positive number');

    const previousScale = recipe.customPromptAnswers[props.prompt.id];
    const scaleFactor = state.value / (typeof previousScale === 'number'
      ? previousScale
      : 1);
    if (!Number.isFinite(scaleFactor))
      throw new Error('Recipe scaling factor must be finite');

    const scaleIngredients = (ingredients: FoodState[]) => {
      ingredients.forEach((ingredient) => {
        if (ingredient.type === 'encoded-food' && ingredient.portionSize) {
          if ('quantity' in ingredient.portionSize && typeof ingredient.portionSize.quantity === 'number')
            ingredient.portionSize.quantity *= scaleFactor;
          if (ingredient.portionSize.method === 'pizza')
            ingredient.portionSize.slice.quantity *= scaleFactor;
          if (ingredient.portionSize.servingWeight !== null)
            ingredient.portionSize.servingWeight *= scaleFactor;
          if (ingredient.portionSize.leftoversWeight !== null)
            ingredient.portionSize.leftoversWeight *= scaleFactor;
        }

        scaleIngredients(ingredient.linkedFoods);
      });
    };

    scaleIngredients(recipe.linkedFoods);
  }

  commitPromptAnswer(props.prompt, state.value);
}

function action(type: string, ...args: [id?: string, params?: object, tracking?: TrackingContext]) {
  if (type === 'next' || type === 'updateFood' || isInfoPrompt.value) {
    pushFullHistoryEntry(props.prompt.component);
    commitAnswer();
  }

  emit('action', type, ...args);
}
</script>

<style scoped></style>
