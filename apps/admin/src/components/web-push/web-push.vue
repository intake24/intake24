<template>
  <v-list-item>
    <template #prepend>
      <v-avatar color="primary-darken-2" icon="fas fa-bell" />
    </template>
    <v-sheet border class="d-flex flex-wrap align-center ga-4 px-4 py-2" rounded>
      <v-switch
        :disabled="['blocked', 'unavailable'].includes(state)"
        hide-details="auto"
        :hint="hint"
        :label="$t('user.pushNotifications._')"
        :model-value="state === 'on'"
        name="pushNotifications"
        persistent-hint
        @update:model-value="toggle"
      />
      <v-btn
        v-if="state === 'on'"
        class="ml-auto"
        color="primary-darken-2"
        prepend-icon="fas fa-paper-plane"
        size="small"
        variant="tonal"
        @click="sendTest"
      >
        {{ $t('user.pushNotifications.test') }}
      </v-btn>
    </v-sheet>
  </v-list-item>
</template>

<script lang="ts" setup>
import { computed, onMounted } from 'vue';

import { useMessages } from '@intake24/admin/stores';
import { useI18n } from '@intake24/ui';

import { useWebPush } from './use-web-push';

const { i18n: { t } } = useI18n();
const { state, sync, enable, disable, test } = useWebPush();

const hint = computed(() => {
  switch (state.value) {
    case 'blocked':
      return t('user.pushNotifications.blocked');
    case 'unavailable':
      return t('user.pushNotifications.unavailable');
    default:
      return t('user.pushNotifications.hint');
  }
});

async function toggle() {
  const wasOn = state.value === 'on';
  await (wasOn
    ? disable()
    : enable());

  // The user dismissed or declined the browser prompt
  if (!wasOn && state.value !== 'on')
    return;

  useMessages().success(t('common.msg.updated', {
    name: t('user.pushNotifications._'),
  }));
}

async function sendTest() {
  if (!(await test()))
    useMessages().error(t('user.pushNotifications.testFailed'));
}

onMounted(sync);
</script>
