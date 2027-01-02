<template>
  <div ref="container" />
</template>

<script lang="ts" setup>
import type { TurnstileApi, TurnstileOptions } from './turnstile-api';
import type { CaptchaAction } from '@intake24/common/security';

import { onBeforeUnmount, useTemplateRef } from 'vue';

import { loadTurnstile } from './turnstile-api';

defineOptions({ name: 'Turnstile' });

const props = defineProps<{
  action: CaptchaAction;
  sitekey: string;
}>();

const emit = defineEmits<{
  error: [];
  expired: [];
  verify: [token: string];
}>();

const container = useTemplateRef<HTMLDivElement>('container');

let widgetId: string | undefined;

function fail() {
  reset();
  emit('error');
}

function render(turnstile: TurnstileApi) {
  const options: TurnstileOptions = {
    action: props.action,
    appearance: 'interaction-only',
    callback: token => emit('verify', token),
    'error-callback': (code) => {
      console.error(`Turnstile error: ${code}`);
      fail();
      return true;
    },
    execution: 'execute',
    'expired-callback': () => emit('expired'),
    // Default 'auto' solves the challenge again on expiry, which would re-submit the form
    'refresh-expired': 'never',
    'refresh-timeout': 'never',
    // Default 'auto' would submit the form later, after the user has already seen the error
    retry: 'never',
    sitekey: props.sitekey,
    'timeout-callback': fail,
    'unsupported-callback': fail,
  };

  return turnstile.render(container.value!, options);
}

async function execute() {
  try {
    const turnstile = await loadTurnstile();

    // Component can unmount while the script is loading
    if (!container.value)
      return;

    widgetId ??= render(turnstile);
    turnstile.execute(widgetId);
  }
  catch (err) {
    console.error(err);
    emit('error');
  }
}

function reset() {
  window.turnstile!.reset(widgetId!);
}

onBeforeUnmount(() => {
  if (widgetId)
    window.turnstile!.remove(widgetId);
});

defineExpose({ execute, reset });
</script>
