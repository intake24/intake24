<template>
  <v-alert v-if="labels.image" class="mb-2 text-body-medium" color="info" variant="tonal">
    {{ labels.image }}
  </v-alert>
  <v-img :aspect-ratio="16 / 9" cover rounded :src="image">
    <template #placeholder>
      <image-placeholder />
    </template>
    <div class="label">
      <slot name="label" />
      <v-chip
        v-if="labelsEnabled && label"
        class="ma-1 ma-md-2 pa-3 pa-md-4 text-title-large font-weight-bold border-info-1"
        color="info"
      >
        {{ label }}
      </v-chip>
    </div>
    <as-served-weight-factor
      v-if="selectorStyle === 'classic'"
      v-bind="weightFactorProps"
      @update:model-value="updateWeightFactor"
    />
  </v-img>
  <v-container class="px-0">
    <p aria-atomic="true" aria-live="polite" class="sr-only" role="status">
      {{ accessibleActiveWeightFactor }}
    </p>
    <v-row v-if="asServedData" class="ga-1">
      <v-col v-if="selectorStyle === 'classic'" class="pa-1 rounded-lg" :class="{ 'border-primary-2': isLessWeightFactorActive }" cols="3" lg sm="2">
        <v-card :disabled="isLessWeightFactorActive" @click="updateSelection(-1)">
          <v-img cover :src="firstThumbnail" />
          <v-overlay
            absolute
            class="align-center justify-center"
            contained
            :model-value="true"
            scroll-strategy="none"
          >
            <v-btn
              color="transparent"
              :disabled="isLessWeightFactorActive"
              icon
              size="x-large"
              tabindex="-1"
              :title="$t(`prompts.asServed.${type}.less`)"
            >
              <v-icon color="white" size="large">
                $decrement
              </v-icon>
            </v-btn>
          </v-overlay>
        </v-card>
      </v-col>
      <v-col
        v-for="(images, idx) in asServedData.images" :key="idx"
        class="pa-1 rounded-lg"
        :class="{ 'border-primary-2': isSelected(idx) }"
        cols="3"
        lg
        sm="2"
      >
        <v-card
          :aria-label="imageAriaLabel(idx)"
          tabindex="0"
          @click="setSelection(idx)"
          @keydown="onKeydown($event, idx)"
        >
          <v-img cover :src="images.thumbnailUrl" />
        </v-card>
      </v-col>
      <v-col v-if="selectorStyle === 'classic' && showMoreWeightFactor" class="pa-1 rounded-lg" :class="{ 'border-primary-2': isMoreWeightFactorActive }" cols="3" lg sm="2">
        <v-card :disabled="isMoreWeightFactorActive" @click="updateSelection(1)">
          <v-img cover :src="lastThumbnail" />
          <v-overlay
            absolute
            class="align-center justify-center"
            contained
            :model-value="true"
            scroll-strategy="none"
          >
            <v-btn
              color="transparent"
              :disabled="isMoreWeightFactorActive"
              icon
              size="x-large"
              tabindex="-1"
              :title="$t(`prompts.asServed.${type}.more`)"
            >
              <v-icon color="white" size="large">
                $increment
              </v-icon>
            </v-btn>
          </v-overlay>
        </v-card>
      </v-col>
    </v-row>
    <v-row v-if="accessibleActiveWeightFactor">
      <quantity-card-accessible
        :key="objectIdx"
        v-model="portionQuantity"
        :confirm="false"
        :description="accessibleActiveWeightFactor"
        :label-key="accessibleTotalLabelKey"
        :label-weight="displayWeight"
        :max="isMaxPortionSelected ? maxPortionQuantity : 1"
        :min="isMinPortionSelected ? 0.25 : 1"
        @update:valid="updateQuantityValidity"
      />
    </v-row>
    <v-row>
      <v-col class="px-1" cols="12" sm="auto">
        <v-btn :block="$vuetify.display.mobile" color="primary" :disabled="!!accessibleActiveWeightFactor && !portionQuantityValid" @click="confirm">
          {{ $t(`prompts.asServed.${type}.confirm`) }}
        </v-btn>
      </v-col>
    </v-row>
  </v-container>
</template>

<script lang="ts" setup>
import type { PropType } from 'vue';

import type { WeightFactorProps } from './AsServedWeightFactor.vue';
import type { Prompts } from '@intake24/common/prompts';
import type { EncodedFood, SelectedAsServedImage } from '@intake24/common/surveys';
import type { AsServedSetResponse } from '@intake24/common/types/http/foods';

import { deepEqual } from 'fast-equals';
import { computed, ref, watch } from 'vue';

import { ImagePlaceholder } from '@intake24/survey/components/elements';
import { useI18n } from '@intake24/ui';

import AsServedWeightFactor from './AsServedWeightFactor.vue';
import QuantityCardAccessible from './QuantityCardAccessible.vue';
import { useFetchImageData } from './use-fetch-image-data';
import { useLabels } from './use-labels';

const props = defineProps({
  asServedSetId: {
    type: String,
    required: true,
  },
  food: {
    type: Object as PropType<EncodedFood>,
    required: true,
  },
  maxWeight: {
    type: Number,
  },
  prompt: {
    type: Object as PropType<Prompts['as-served-prompt' | 'cereal-prompt']>,
    required: true,
  },
  type: {
    type: String as PropType<'serving' | 'leftovers'>,
    default: 'serving',
  },
  selectorStyle: {
    type: String as PropType<Prompts['as-served-prompt']['asServedStyle']>,
    default: 'classic',
  },
  modelValue: {
    type: Object as PropType<SelectedAsServedImage | null>,
    default: null,
  },
});

const emit = defineEmits(['confirm', 'update:modelValue', 'update:valid']);

const { i18n: { t } } = useI18n();

const denominator = 4;
const maxMultiplier = 5;
const objectIdx = ref<number | undefined>(undefined);
const portionQuantityValid = ref(true);

const { imageData: asServedData } = useFetchImageData<AsServedSetResponse>({
  url: `portion-sizes/as-served-sets/${props.asServedSetId}`,
  onFetch: () => {
    initSelection();
  },
});
const { labels, labelsEnabled } = useLabels(props, { type: 'asServed', data: asServedData });
const label = computed(() => {
  if (objectIdx.value === undefined || !asServedData.value)
    return null;

  return labels.value.objects.at(objectIdx.value);
});

function noWeightFactor(weight: number): WeightFactorProps {
  return {
    show: false,
    type: props.type,
    subType: 'less',
    minNumerator: denominator,
    maxNumerator: denominator,
    denominator,
    weight,
    modelValue: denominator,
  };
}

function lessWeightFactor(show: boolean, weight: number, modelValue?: number): WeightFactorProps {
  return {
    show,
    type: props.type,
    subType: 'less',
    minNumerator: 1,
    maxNumerator: denominator - 1,
    denominator,
    weight,
    modelValue: modelValue ?? denominator - 1,
  };
}

function maxMoreNumerator(weight: number) {
  const limit = denominator * maxMultiplier;

  if (!props.maxWeight)
    return limit;

  let numerator = denominator;
  while (
    ((numerator + 1) / denominator) * weight < props.maxWeight
    && numerator < limit
  ) {
    numerator += 1;
  }

  return numerator;
}

function moreWeightFactor(show: boolean, weight: number, modelValue?: number): WeightFactorProps {
  let minNumerator = denominator + 1;
  let maxNumerator = maxMoreNumerator(weight);

  if (props.maxWeight && (minNumerator / denominator) * weight >= props.maxWeight) {
    minNumerator = denominator;
    maxNumerator = denominator;
    modelValue = denominator;
  }

  return {
    show,
    type: props.type,
    subType: 'more',
    minNumerator,
    maxNumerator,
    denominator,
    weight,
    modelValue: modelValue ?? denominator + 1,
  };
}

const weightFactorProps = ref(noWeightFactor(0));

const image = computed(() => {
  if (objectIdx.value === undefined)
    return '';

  return asServedData.value?.images[objectIdx.value].mainImageUrl ?? '';
});
const isLessWeightFactorActive = computed(() => weightFactorProps.value.show && weightFactorProps.value.subType === 'less');
const isMoreWeightFactorActive = computed(() => weightFactorProps.value.show && weightFactorProps.value.subType === 'more');

const isMinPortionSelected = computed(() => objectIdx.value === 0);
const isMaxPortionSelected = computed(() => {
  const totalImages = asServedData.value?.images?.length ?? 0;
  return totalImages > 0 && (objectIdx.value === totalImages - 1);
});

const accessibleTotalLabelKey = computed(() =>
  props.type === 'leftovers'
    ? 'prompts.asServed.accessible.leftoversTotal'
    : 'prompts.asServed.accessible.total',
);

const accessibleActiveWeightFactor = computed(() => {
  if (props.selectorStyle === 'accessible') {
    if (isMinPortionSelected.value) {
      return props.type === 'leftovers'
        ? t('prompts.asServed.accessible.description.leftovers.min')
        : t('prompts.asServed.accessible.description.min');
    }

    if (isMaxPortionSelected.value) {
      return props.type === 'leftovers'
        ? t('prompts.asServed.accessible.description.leftovers.max')
        : t('prompts.asServed.accessible.description.max');
    }
  }
  return '';
});

const effectiveQuantityValidity = computed(() =>
  accessibleActiveWeightFactor.value ? portionQuantityValid.value : true,
);

watch(effectiveQuantityValidity, value => emit('update:valid', value), { immediate: true });

const firstThumbnail = computed(() => {
  if (objectIdx.value === undefined)
    return '';

  return asServedData.value?.images[0].thumbnailUrl ?? '';
});
const lastThumbnail = computed(() => {
  const lastImage = asServedData.value?.images.at(-1);
  if (objectIdx.value === undefined || !asServedData.value || !lastImage)
    return '';

  return lastImage.thumbnailUrl;
});
const showMoreWeightFactor = computed(() => {
  if (props.maxWeight === undefined)
    return true;

  const lastImage = asServedData.value?.images.at(-1);
  if (objectIdx.value === undefined || !asServedData.value || !lastImage)
    return false;

  return ((denominator + 1) / denominator) * lastImage.weight < props.maxWeight;
});
const weightFactor = computed(() => weightFactorProps.value.modelValue / weightFactorProps.value.denominator);
const portionQuantity = computed<number>({
  get: () => weightFactor.value,
  set: value => updateWeightFactor(Math.round(value * denominator)),
});

const maxPortionQuantity = computed(() => {
  if (objectIdx.value === undefined || !asServedData.value)
    throw new Error('maxPortionQuantity was read before a portion was selected');

  const { weight } = asServedData.value.images[objectIdx.value];
  return maxMoreNumerator(weight) / denominator;
});

const adjustedWeight = computed(() => {
  if (objectIdx.value === undefined || !asServedData.value)
    throw new Error('adjustedWeight was read before a portion was selected');

  const { weight } = asServedData.value.images[objectIdx.value];
  return weight * portionQuantity.value;
});

const displayWeight = computed(() => Math.round(adjustedWeight.value));

function initSelection() {
  if (!asServedData.value || objectIdx.value !== undefined)
    return;

  const { maxWeight } = props;

  if (maxWeight) {
    asServedData.value.images = asServedData.value.images.filter(
      image => image.weight <= maxWeight,
    );
  }

  if (props.modelValue?.index !== undefined)
    setSelection(props.modelValue.index, true);
  else setSelection(Math.floor(asServedData.value.images.length / 2));
};

function initWeightFactor(asServedData: AsServedSetResponse, objectIdx: number) {
  const objectWeight = asServedData.images[objectIdx].weight;
  const initWeight = props.modelValue?.weight;

  if (initWeight === undefined)
    return;

  const value = Math.round((initWeight / objectWeight) * denominator);

  if (initWeight > objectWeight && objectIdx === asServedData.images.length - 1) {
    weightFactorProps.value = moreWeightFactor(
      true,
      asServedData.images[objectIdx].weight,
      value,
    );

    return;
  }

  if (initWeight < objectWeight && objectIdx === 0) {
    weightFactorProps.value = lessWeightFactor(
      true,
      asServedData.images[objectIdx].weight,
      value,
    );

    return;
  }

  noWeightFactor(asServedData.images[objectIdx].weight);
};

function setSelection(idx: number, init = false) {
  if (!asServedData.value)
    return;

  if (idx >= asServedData.value.images.length) {
    const lastImage = asServedData.value.images.at(-1);
    if (!lastImage)
      return;

    weightFactorProps.value = moreWeightFactor(true, lastImage.weight);
    update();
    return;
  }

  if (idx < 0) {
    weightFactorProps.value = lessWeightFactor(true, asServedData.value.images[0].weight);
    update();
    return;
  }

  objectIdx.value = idx;

  if (init)
    initWeightFactor(asServedData.value, idx);
  else weightFactorProps.value = noWeightFactor(asServedData.value.images[idx].weight);
  update();
};

function updateSelection(value: number) {
  if (objectIdx.value === undefined)
    return;

  setSelection(objectIdx.value + value);
};

function updateWeightFactor(value: number) {
  weightFactorProps.value.modelValue = value;
  update();
};

function updateQuantityValidity(value: boolean) {
  portionQuantityValid.value = value;
};

function isSelected(idx: number) {
  if (
    props.selectorStyle === 'classic'
    && (isLessWeightFactorActive.value || isMoreWeightFactorActive.value)
  ) {
    return false;
  }

  return idx === objectIdx.value;
};

function imageAriaLabel(idx: number) {
  const portion = labels.value.objects?.[idx];

  return portion && isSelected(idx)
    ? t('prompts.asServed.accessible.selectedPortion', { portion })
    : portion;
}

function update() {
  if (objectIdx.value === undefined || !asServedData.value)
    return;

  const state: SelectedAsServedImage = {
    asServedSetId: props.asServedSetId,
    index: objectIdx.value,
    weight: adjustedWeight.value,
    imageUrl: asServedData.value.images[objectIdx.value].mainImageUrl,
  };

  if (deepEqual(props.modelValue, state))
    return;

  emit('update:modelValue', state);
};

function confirm() {
  if (objectIdx.value === undefined)
    return;

  emit('confirm');
};

function onKeydown(e: KeyboardEvent, idx: number) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    setSelection(idx);
  }
}
</script>

<style lang="scss" scoped>
.label {
  position: absolute;
  bottom: 0;
  right: 0;
  z-index: 2;
}
</style>
