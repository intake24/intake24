<template>
  <v-tabs-window-item value="options">
    <v-row class="mb-3">
      <v-col cols="12" md="6">
        <v-select
          class="mt-4"
          hide-details="auto"
          :items="inputTypes"
          :label="$t('survey-schemes.prompts.recipeScaling.input')"
          :model-value="multiple.type"
          variant="outlined"
          @update:model-value="updateMultiple($event)"
        />
        <component
          :is="multiple.type"
          class="mt-4"
          :hide="['strategy', 'confirm']"
          :model-value="multiple"
          @update:model-value="update('multiple', $event)"
        />
        <v-select
          v-if="multiple.type === 'counter'"
          class="mt-4"
          hide-details="auto"
          :items="quantityCardStyles"
          :label="$t('survey-schemes.prompts.quantityCard._')"
          :model-value="quantityCard"
          variant="outlined"
          @update:model-value="update('quantityCard', $event)"
        />
      </v-col>
    </v-row>
  </v-tabs-window-item>
</template>

<script lang="ts">
import type { PropType } from 'vue';

import type { Prompts } from '@intake24/common/prompts';

import { defineComponent } from 'vue';

import { useI18n } from '@intake24/ui';

import { CounterSettings, SliderSettings, useBasePrompt, useMultiple } from '../partials';

export default defineComponent({
  name: 'RecipeScalingPrompt',

  components: {
    Counter: CounterSettings,
    Slider: SliderSettings,
  },

  props: {
    multiple: {
      type: Object as PropType<Prompts['recipe-scaling-prompt']['multiple']>,
      required: true,
    },
    quantityCard: {
      type: String as PropType<Prompts['recipe-scaling-prompt']['quantityCard']>,
      required: true,
    },
  },

  setup(props, ctx) {
    const { update } = useBasePrompt(props, ctx);
    const { updateMultiple } = useMultiple(props, ctx);
    const { i18n } = useI18n();

    const inputTypes = ['counter', 'slider'].map(item => ({
      title: i18n.t(`survey-schemes.prompts.${item}._`),
      value: item,
    }));
    const quantityCardStyles = (['classic', 'accessible'] as const).map(item => ({
      title: i18n.t(`survey-schemes.prompts.quantityCard.${item}`),
      value: item,
    }));

    return {
      inputTypes,
      quantityCardStyles,
      update,
      updateMultiple,
    };
  },
});
</script>

<style lang="scss" scoped></style>
