<template>
  <v-dialog v-model="dialog" :fullscreen="$vuetify.display.smAndDown" max-width="600px">
    <template #activator="{ props: activatorProps }">
      <v-btn color="primary" :disabled="disabled" v-bind="activatorProps">
        <v-icon icon="$add" start />{{ $t('survey-schemes.prompts.checkbox-list-prompt.addSubset') }}
      </v-btn>
    </template>
    <v-card :tile="$vuetify.display.smAndDown">
      <v-toolbar>
        <v-btn icon="$cancel" :title="$t('common.action.cancel')" variant="plain" @click.stop="close" />
        <v-toolbar-title>
          {{ $t('survey-schemes.prompts.checkbox-list-prompt.addSubset') }}
        </v-toolbar-title>
      </v-toolbar>
      <v-card-text class="pa-6 d-flex flex-column gr-4">
        <div>
          <v-checkbox
            v-for="option in options"
            :key="option.value"
            v-model="selected"
            density="compact"
            :disabled="isExclusiveSelected && !selected.includes(option.value)"
            hide-details="auto"
            :label="option.label"
            :value="option.value"
            @update:model-value="select(option)"
          />
        </div>
        <v-alert v-if="isExisting" type="error">
          {{ $t('survey-schemes.prompts.checkbox-list-prompt.subsetExists') }}
        </v-alert>
      </v-card-text>
      <v-card-actions>
        <v-btn class="font-weight-bold" color="error" variant="text" @click.stop="close">
          <v-icon icon="$cancel" start />{{ $t('common.action.cancel') }}
        </v-btn>
        <v-spacer />
        <v-btn
          class="font-weight-bold"
          color="info"
          :disabled="!selected.length || isExisting"
          variant="text"
          @click.stop="confirm"
        >
          <v-icon icon="$success" start />{{ $t('common.action.ok') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts" setup>
import type { PropType } from 'vue';

import type { UpdateFoodSubset } from '@intake24/common/prompts';
import type { ListOption } from '@intake24/common/types';

import { computed, ref, watch } from 'vue';

import { updateFoodSubsetKey } from '@intake24/common/prompts';

defineOptions({ name: 'UpdateFoodSubsetDialog' });

const props = defineProps({
  disabled: {
    type: Boolean,
    default: false,
  },
  options: {
    type: Array as PropType<ListOption[]>,
    required: true,
  },
  subsets: {
    type: Array as PropType<UpdateFoodSubset[]>,
    required: true,
  },
});

const emit = defineEmits(['add']);

const dialog = ref(false);
const selected = ref<string[]>([]);

const isExclusiveSelected = computed(() =>
  props.options.some(option => option.exclusive && selected.value.includes(option.value)),
);
const isExisting = computed(() => {
  const key = updateFoodSubsetKey(selected.value);
  return props.subsets.some(subset => updateFoodSubsetKey(subset.options) === key);
});

function select(option: ListOption) {
  if (option.exclusive && selected.value.includes(option.value))
    selected.value = [option.value];
}

watch(dialog, (open) => {
  if (!open)
    selected.value = [];
});

function close() {
  dialog.value = false;
}

function confirm() {
  const values = props.options
    .filter(option => selected.value.includes(option.value))
    .map(option => option.value);

  emit('add', values);
  close();
}
</script>
