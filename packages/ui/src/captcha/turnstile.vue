<template>
  <div ref="container" />
</template>

<script lang="ts" setup>
import type { TurnstileOptions } from './turnstile-api';
import type { CaptchaAction } from '@intake24/common/security';

import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';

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

let script: HTMLScriptElement | undefined;
let widgetId: string | undefined;

function fail() {
  reset();
  emit('error');
}

function render() {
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

  widgetId = window.turnstile!.render(container.value!, options);
}

function execute() {
  if (!widgetId) {
    emit('error');
    return;
  }

  window.turnstile!.execute(widgetId);
}

function reset() {
  window.turnstile!.reset(widgetId!);
}

onMounted(() => {
  if (window.turnstile) {
    render();
    return;
  }

  script = document.querySelector<HTMLScriptElement>('script[src^="https://challenges.cloudflare.com/turnstile/"]')!;
  script.addEventListener('load', render, { once: true });
});

onBeforeUnmount(() => {
  script?.removeEventListener('load', render);

  if (widgetId)
    window.turnstile!.remove(widgetId);
});

defineExpose({ execute, reset });
</script>
