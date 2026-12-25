<template>
  <v-tabs-window-item value="options">
    <v-row class="mb-2">
      <v-col cols="12">
        <v-switch
          hide-details="auto"
          :label="$t('survey-schemes.prompts.other')"
          :model-value="other"
          @update:model-value="update('other', !!$event)"
        />
      </v-col>
    </v-row>
    <v-input
      class="mb-2"
      :model-value="subsetsStale"
      :rules="subsetsStaleRules"
      validate-on="invalid-input"
    />
    <v-input
      class="mb-2"
      :model-value="isGrouped && hasSubsets"
      :rules="groupedSubsetsRules"
      validate-on="invalid-input"
    />
    <language-selector
      border
      :default="[]"
      :label="$t('common.options.title')"
      :model-value="options"
      :required="true"
      @update:model-value="update('options', $event)"
    >
      <template v-for="lang in Object.keys(options)" :key="lang" #[`lang.${lang}`]>
        <options-list
          exclusive
          :options="options[lang]"
          :show-update-food-action="false"
          @update:options="updateLanguage('options', lang, $event)"
        />

        <v-switch
          class="mt-3"
          density="compact"
          :disabled="isGrouped && !showUpdateFoodActions"
          hide-details="auto"
          :label="$t('survey-schemes.prompts.checkbox-list-prompt.toggleUpdateFood')"
          :model-value="showUpdateFoodActions"
          @update:model-value="toggleUpdateFoodActions"
        />
        <v-alert v-if="isGrouped" class="mt-3" density="compact" type="error">
          {{ $t('survey-schemes.prompts.checkbox-list-prompt.groupedPrompt') }}
        </v-alert>
        <template v-if="showUpdateFoodActions">
          <v-alert v-if="isNonFoodSection" class="mt-3" density="compact" type="warning">
            {{ $t('survey-schemes.prompts.checkbox-list-prompt.nonFoodSection') }}
          </v-alert>
          <v-alert v-if="subsetsStale" class="mt-3" type="warning">
            {{ $t('survey-schemes.prompts.checkbox-list-prompt.subsetsStale') }}
          </v-alert>
          <div class="d-flex flex-wrap gc-2 gr-2 my-4">
            <update-food-subset-dialog
              :disabled="subsetsStale || isSubsetsLimitReached(lang) || hasDuplicateOptionValues(options[lang])"
              :options="options[lang]"
              :subsets="subsetsFor(lang)"
              @add="addSubset(lang, $event)"
            />
            <v-btn color="primary" :disabled="subsetsStale || !canAddAllSubsets(lang)" @click="addAllSubsets(lang)">
              <v-icon icon="$add" start />{{ $t('survey-schemes.prompts.checkbox-list-prompt.addAllSubsets') }}
            </v-btn>
            <v-btn color="primary" :disabled="!subsetsStale" @click="refreshSubsets">
              <v-icon icon="$sync" start />{{ $t('survey-schemes.prompts.checkbox-list-prompt.refreshSubsets') }}
            </v-btn>
          </div>
          <template v-if="!subsetsStale">
            <v-alert v-if="hasDuplicateOptionValues(options[lang])" class="mb-4" density="compact" type="warning">
              {{ $t('survey-schemes.prompts.checkbox-list-prompt.duplicateOptionValues') }}
            </v-alert>
            <v-alert v-else-if="isSubsetsLimitReached(lang)" class="mb-4" density="compact" type="info">
              {{ $t('survey-schemes.prompts.checkbox-list-prompt.subsetsLimitReached', { limit: updateFoodSubsetsLimit }) }}
            </v-alert>
            <v-alert v-else-if="countUpdateFoodSubsets(options[lang]) > updateFoodSubsetsLimit" class="mb-4" density="compact" type="info">
              {{ $t('survey-schemes.prompts.checkbox-list-prompt.addAllSubsetsLimit', { count: countUpdateFoodSubsets(options[lang]), limit: updateFoodSubsetsLimit }) }}
            </v-alert>
          </template>
          <v-list v-if="subsetsFor(lang).length" class="list-border" density="compact">
            <v-list-item
              v-for="(subset, idx) in subsetsFor(lang)"
              :key="`${idx}-${updateFoodSubsetKey(subset.options)}`"
              :ripple="false"
            >
              <div class="d-flex flex-column gr-2 pa-2">
                <div class="text-body-large font-weight-medium">
                  {{ subsetLabel(lang, subset) }}
                </div>
                <select-resource
                  :disabled="subsetsStale"
                  item-id="code"
                  :label="$t('common.options.action.foodCode')"
                  :model-value="subset.action.params.code"
                  resource="foods"
                  @update:model-value="updateSubsetFoodCode(lang, idx, $event)"
                >
                  <template #title>
                    {{ $t('fdbs.foods.title') }}
                  </template>
                  <template #item="{ item }">
                    <v-list-item-title>{{ item.code }}</v-list-item-title>
                    <v-list-item-subtitle>{{ item.name }}</v-list-item-subtitle>
                  </template>
                </select-resource>
              </div>
              <template #append>
                <v-list-item-action>
                  <v-btn
                    color="error"
                    :disabled="subsetsStale"
                    icon="$delete"
                    :title="$t('survey-schemes.prompts.checkbox-list-prompt.removeSubset')"
                    @click.stop="removeSubset(lang, idx)"
                  />
                </v-list-item-action>
              </template>
            </v-list-item>
          </v-list>
          <v-alert v-else density="compact" type="info">
            {{ $t('survey-schemes.prompts.checkbox-list-prompt.noSubsets') }}
          </v-alert>
        </template>
      </template>
    </language-selector>
    <confirm-dialog
      v-model="disableUpdateFoodActionsDialog"
      color="error"
      external
      :label="$t('survey-schemes.prompts.checkbox-list-prompt.disableUpdateFoodActions')"
      @confirm="confirmDisableUpdateFoodActions"
    >
      {{ $t('survey-schemes.prompts.checkbox-list-prompt.disableUpdateFoodActionsWarning') }}
    </confirm-dialog>
    <confirm-dialog
      v-model="refreshSubsetsDialog"
      color="error"
      external
      :label="$t('survey-schemes.prompts.checkbox-list-prompt.refreshSubsets')"
      @confirm="confirmRefreshSubsets"
    >
      {{ $t('survey-schemes.prompts.checkbox-list-prompt.refreshSubsetsWarning', { count: pendingRefresh?.removedConfigured }) }}
    </confirm-dialog>
  </v-tabs-window-item>
</template>

<script lang="ts" setup>
import type { PropType } from 'vue';

import type { LocaleUpdateFoodSubsets, UpdateFoodSubset } from '@intake24/common/prompts';
import type { PromptSection } from '@intake24/common/surveys';

import { computed, ref, watch } from 'vue';

import { SelectResource } from '@intake24/admin/components/dialogs';
import { LanguageSelector } from '@intake24/admin/components/forms';
import { OptionsList } from '@intake24/admin/components/lists';
import {
  isUpdateFoodActionConfigured,
  updateFoodCodePlaceholder,
  updateFoodSubsetKey,
  updateFoodSubsetsLimit,
} from '@intake24/common/prompts';
import { foodSections } from '@intake24/common/surveys';
import { ConfirmDialog, useI18n } from '@intake24/ui';

import { selectListProps, UpdateFoodSubsetDialog, useBasePrompt } from '../partials';
import {
  countUpdateFoodSubsets,
  generateUpdateFoodSubsets,
  hasDuplicateOptionValues,
  keepValidUpdateFoodSubsets,
} from './update-food-subsets';

defineOptions({ name: 'CheckboxListPrompt' });

const props = defineProps({
  ...selectListProps,
  updateFoodActions: {
    type: Object as PropType<LocaleUpdateFoodSubsets>,
    required: true,
  },
  section: {
    type: String as PropType<PromptSection>,
  },
  group: {
    type: String as PropType<string | null>,
  },
});

const emit = defineEmits(['update:options']);

const { i18n: { t } } = useI18n();
const { update, updateLanguage } = useBasePrompt(props, { emit });

// prompt-selector deep-merges every emitted patch (omitted keys are kept, arrays are replaced), so a
// language is removed by emitting `undefined`, which stays in props until the prompt is saved.
// The respondent API merges survey overrides into scheme prompts the same way, so clearing subsets
// emits `[]` to replace inherited ones rather than removing the language.
const subsetsByLanguage = computed(() => Object.fromEntries(
  Object.entries(props.updateFoodActions as Partial<LocaleUpdateFoodSubsets>)
    .filter((entry): entry is [string, UpdateFoodSubset[]] => entry[1] !== undefined),
));
const hasSubsets = computed(() => Object.values(subsetsByLanguage.value).some(subsets => subsets.length > 0));
const isGrouped = computed(() => !!props.group);
const groupedSubsetsRules = [
  (blocked: boolean) => !blocked || t('survey-schemes.prompts.checkbox-list-prompt.groupedPromptSubsets'),
];
const isNonFoodSection = computed(() =>
  !!props.section && !(foodSections as readonly PromptSection[]).includes(props.section),
);

const showUpdateFoodActions = ref(hasSubsets.value);
const optionsChanged = ref(false);
const hasInvalidSubsets = computed(() => Object.entries(subsetsByLanguage.value).some(([lang, subsets]) => {
  if (!subsets.length)
    return false;

  const options = props.options[lang];
  return !options || keepValidUpdateFoodSubsets(subsets, options).length !== subsets.length;
}));
const subsetsStale = computed(() => optionsChanged.value || hasInvalidSubsets.value);
const subsetsStaleRules = [
  (stale: boolean) => !stale || t('survey-schemes.prompts.checkbox-list-prompt.subsetsStale'),
];
const disableUpdateFoodActionsDialog = ref(false);
const refreshSubsetsDialog = ref(false);
const pendingRefresh = ref<{ patch: Partial<LocaleUpdateFoodSubsets>; removedConfigured: number }>();

const optionsFingerprint = computed(() =>
  JSON.stringify(
    Object.entries(props.options)
      .sort(([langA], [langB]) => langA.localeCompare(langB))
      .map(([lang, options]) => [
        lang,
        options.map(option => ({
          value: option.value,
          label: option.label,
          exclusive: !!option.exclusive,
        })),
      ]),
  ),
);

watch(optionsFingerprint, () => {
  if (hasSubsets.value)
    optionsChanged.value = true;
});

function subsetsFor(lang: string) {
  return subsetsByLanguage.value[lang] ?? [];
}

function subsetLabel(lang: string, subset: UpdateFoodSubset) {
  return subset.options
    .map(value => props.options[lang]?.find(option => option.value === value)?.label ?? value)
    .join(', ');
}

function isSubsetsLimitReached(lang: string) {
  return subsetsFor(lang).length >= updateFoodSubsetsLimit;
}

function canAddAllSubsets(lang: string) {
  const options = props.options[lang];
  const count = countUpdateFoodSubsets(options);
  return !hasDuplicateOptionValues(options) && count <= updateFoodSubsetsLimit && count > subsetsFor(lang).length;
}

function emitSubsets(patch: Partial<LocaleUpdateFoodSubsets>) {
  emit('update:options', { updateFoodActions: patch });
}

function createSubset(values: string[]): UpdateFoodSubset {
  return {
    options: values,
    action: {
      type: 'updateFood',
      params: { code: updateFoodCodePlaceholder },
    },
  };
}

function toggleUpdateFoodActions(enable: boolean | null) {
  if (enable) {
    showUpdateFoodActions.value = true;
    return;
  }

  if (hasSubsets.value) {
    disableUpdateFoodActionsDialog.value = true;
    return;
  }

  showUpdateFoodActions.value = false;
}

function confirmDisableUpdateFoodActions() {
  emitSubsets(Object.fromEntries(Object.keys(subsetsByLanguage.value).map(lang => [lang, []])));
  showUpdateFoodActions.value = false;
  optionsChanged.value = false;
}

function addSubset(lang: string, values: string[]) {
  const subsets = subsetsFor(lang);
  const key = updateFoodSubsetKey(values);
  if (isSubsetsLimitReached(lang) || subsets.some(subset => updateFoodSubsetKey(subset.options) === key))
    return;

  emitSubsets({
    [lang]: [
      ...subsets,
      createSubset(values),
    ],
  });
}

function addAllSubsets(lang: string) {
  const subsets = subsetsFor(lang);
  const existing = new Set(subsets.map(subset => updateFoodSubsetKey(subset.options)));
  const missing = generateUpdateFoodSubsets(props.options[lang])
    .filter(values => !existing.has(updateFoodSubsetKey(values)));

  emitSubsets({
    [lang]: [
      ...subsets,
      ...missing.map(createSubset),
    ],
  });
}

function removeSubset(lang: string, index: number) {
  emitSubsets({
    [lang]: subsetsFor(lang).filter((_, idx) => idx !== index),
  });
}

function updateSubsetFoodCode(lang: string, index: number, code: string | null) {
  emitSubsets({
    [lang]: subsetsFor(lang).map((subset, idx) => idx === index
      ? {
          ...subset,
          action: {
            ...subset.action,
            params: { ...subset.action.params, code: code ?? '' },
          },
        }
      : subset),
  });
}

function refreshSubsets() {
  const patch: Partial<LocaleUpdateFoodSubsets> = {};
  let removedConfigured = 0;

  for (const [lang, subsets] of Object.entries(subsetsByLanguage.value)) {
    const options = props.options[lang];
    const kept = options
      ? keepValidUpdateFoodSubsets(subsets, options)
      : [];

    removedConfigured += subsets
      .filter(subset => !kept.includes(subset) && isUpdateFoodActionConfigured(subset.action))
      .length;
    patch[lang] = options ? kept : undefined;
  }

  if (removedConfigured) {
    pendingRefresh.value = { patch, removedConfigured };
    refreshSubsetsDialog.value = true;
    return;
  }

  emitSubsets(patch);
  optionsChanged.value = false;
}

function confirmRefreshSubsets() {
  if (!pendingRefresh.value)
    return;

  emitSubsets(pendingRefresh.value.patch);
  pendingRefresh.value = undefined;
  optionsChanged.value = false;
}
</script>

<style lang="scss" scoped></style>
