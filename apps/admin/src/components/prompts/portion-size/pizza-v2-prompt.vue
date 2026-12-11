<template>
  <v-tabs-window-item value="options">
    <v-row class="mb-3">
      <v-col cols="12" md="6">
        <image-map-settings
          :model-value="imageMap"
          @update:model-value="update('imageMap', $event)"
        />
        <v-select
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

<script lang="ts" setup>
import type { PropType } from 'vue';

import type { Prompts } from '@intake24/common/prompts';

import { quantityCards } from '@intake24/common/prompts';
import { useI18n } from '@intake24/ui';

import { ImageMapSettings, useBasePrompt } from '../partials';

defineOptions({ name: 'PizzaV2Prompt' });

const props = defineProps({
  imageMap: {
    type: Object as PropType<Prompts['pizza-v2-prompt']['imageMap']>,
    required: true,
  },
  quantityCard: {
    type: String as PropType<Prompts['pizza-v2-prompt']['quantityCard']>,
    required: true,
  },
});

const emit = defineEmits(['update:options']);
const { i18n } = useI18n();
const quantityCardStyles = quantityCards.map(value => ({
  title: i18n.t(`survey-schemes.prompts.quantityCard.${value}`),
  value,
}));

const { update } = useBasePrompt(props, { emit });
</script>

<style lang="scss" scoped></style>
