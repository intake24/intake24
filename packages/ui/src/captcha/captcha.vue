<template>
  <div v-if="provider">
    <v-divider class="mx-6 mt-3" />
    <v-card-text class="px-6 pt-2 pb-6 text-body-small">
      <v-alert v-if="failed" class="mb-4" type="error">
        {{ $t('common.captcha.failed') }}
      </v-alert>
      <turnstile
        v-if="provider === 'turnstile'"
        ref="captcha"
        :action="action"
        :sitekey="sitekey"
        @error="errored"
        @expired="expired"
        @verify="verified"
      />
      <component
        :is="provider"
        v-else
        ref="captcha"
        :sitekey="sitekey"
        size="invisible"
        @challenge-expired="expired"
        @expired="expired"
        @verify="verified"
      />
      <template v-if="provider === 'h-captcha'">
        This site is protected by <a href="https://hCaptcha.com" target="_blank">hCaptcha</a>
        and its
        <a href="https://hcaptcha.com/privacy" target="_blank">Privacy Policy</a> and
        <a href="https://hcaptcha.com/terms" target="_blank">Terms of Service</a>
        apply.
      </template>
      <template v-else-if="provider === 'turnstile'">
        This site is protected by
        <a href="https://www.cloudflare.com/products/turnstile/" target="_blank">Cloudflare Turnstile</a>
        and its
        <a href="https://www.cloudflare.com/turnstile-privacy-policy/" target="_blank">Privacy Addendum</a>
        applies.
      </template>
      <template v-else>
        This site is protected by
        <a href="https://www.google.com/recaptcha" target="_blank">reCAPTCHA</a>.
      </template>
    </v-card-text>
  </div>
</template>

<script lang="ts" setup>
import type { CaptchaAction, CaptchaProvider } from '@intake24/common/security';

import HCaptcha from '@hcaptcha/vue3-hcaptcha';
import { ref, useTemplateRef } from 'vue';
import { VueRecaptcha as ReCaptcha } from 'vue-recaptcha';

import Turnstile from './turnstile.vue';

defineOptions({
  name: 'Captcha',

  components: { HCaptcha, ReCaptcha, Turnstile },
});

defineProps<{
  action: CaptchaAction;
}>();

const emit = defineEmits(['expired', 'verified']);

const captcha = useTemplateRef<InstanceType<typeof HCaptcha | typeof ReCaptcha | typeof Turnstile>>('captcha');
const provider = ref<CaptchaProvider | null>(import.meta.env.VITE_CAPTCHA_PROVIDER || null);
const sitekey = ref<string>(import.meta.env.VITE_CAPTCHA_SITEKEY || '');
const failed = ref(false);
const pending = ref(false);

function execute() {
  failed.value = false;
  captcha.value?.execute();
}

function reset() {
  pending.value = false;
  captcha.value?.reset();
}

function errored() {
  failed.value = true;
  pending.value = false;
}

function expired() {
  emit('expired');
  reset();
}

function verified(token?: string) {
  emit('verified', token);
}

function executeIfCan() {
  if (!provider.value) {
    verified();
    return;
  }

  if (pending.value)
    return;

  // hCaptcha and reCAPTCHA challenges can be dismissed by the user, reCAPTCHA does not report it
  pending.value = provider.value === 'turnstile';
  execute();
}

defineExpose({
  executeIfCan,
  pending,
  reset,
});
</script>

<style lang="scss"></style>
