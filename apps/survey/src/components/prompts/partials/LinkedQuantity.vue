<template>
  <v-expansion-panel v-bind="$attrs">
    <v-expansion-panel-title>
      <i18n-t keypath="prompts.linkedAmount.label" tag="span">
        <template #unit>
          {{ linkedQuantityUnit }}
        </template>
        <template #food>
          <span class="font-weight-medium">{{ foodName }}</span>
        </template>
        <template #quantity>
          <span class="font-weight-medium">{{ round(parentQuantity, 2) }}</span>
        </template>
      </i18n-t>
      <template #actions>
        <expansion-panel-actions :valid="confirmed" />
      </template>
    </v-expansion-panel-title>
    <v-expansion-panel-text>
      <component
        :is="quantityCardComponent"
        :confirmed="confirmed"
        :max="parentQuantity"
        :model-value="modelValue"
        :show-all="!!linkedParent.categories.length"
        @update:confirmed="updateConfirmed"
        @update:model-value="updateQuantity"
        @update:valid="emit('update:valid', $event)"
      />
    </v-expansion-panel-text>
  </v-expansion-panel>
</template>

<script lang="ts" setup>
import type { PropType } from 'vue';

import type { LinkedParent } from '../../handlers/composables';
import type { Prompt } from '@intake24/common/prompts';
import type { EncodedFood, MissingFood } from '@intake24/common/surveys';

import { computed } from 'vue';

import { round } from '@intake24/common/util';
import { ExpansionPanelActions } from '@intake24/survey/components/elements';
import { useFoodUtils } from '@intake24/survey/composables';
import { useI18n } from '@intake24/ui';

import QuantityCard from './QuantityCard.vue';
import QuantityCardAccessible from './QuantityCardAccessible.vue';
import { useStandardUnits } from './use-standard-units';

const props = defineProps({
  confirmed: {
    type: Boolean,
    required: true,
  },
  food: {
    type: Object as PropType<EncodedFood | MissingFood>,
    required: true,
  },
  linkedParent: {
    type: Object as PropType<LinkedParent>,
    required: true,
  },
  prompt: {
    type: Object as PropType<Prompt>,
    required: true,
  },
  modelValue: {
    type: Number,
    required: true,
  },
});

const emit = defineEmits(['update:modelValue', 'update:confirmed', 'update:valid']);

const { foodName } = useFoodUtils(props);
const { i18n: { t } } = useI18n();

const units = computed(() => props.linkedParent.categories.map(({ unit }) => unit).filter(Boolean) as string[]);
const { getStandardUnitHowMany } = useStandardUnits({ units });

const linkedQuantityUnit = computed(() => {
  const unit = props.linkedParent.categories.at(0)?.unit;
  return unit
    ? getStandardUnitHowMany(unit)
    : t('prompts.linkedAmount.unit');
});

const parentQuantity = computed(() => props.linkedParent.quantity ?? 1);

const quantityCardComponent = computed(() => {
  if (
    props.prompt.component !== 'guide-image-prompt'
    && props.prompt.component !== 'standard-portion-prompt'
    && props.prompt.component !== 'as-served-prompt'
  ) {
    return QuantityCard;
  }

  if (
    ((props.prompt.component === 'guide-image-prompt' || props.prompt.component === 'standard-portion-prompt') && (props.prompt?.quantityCard === 'accessible'))
    || (props.prompt.component === 'as-served-prompt' && props.prompt?.asServedStyle === 'accessible')
  ) {
    return QuantityCardAccessible;
  }

  return QuantityCard;
});

function updateQuantity(value: number) {
  emit('update:modelValue', value);
}

function updateConfirmed(value: boolean) {
  emit('update:confirmed', value);
}
</script>

<style lang="scss" scoped></style>
