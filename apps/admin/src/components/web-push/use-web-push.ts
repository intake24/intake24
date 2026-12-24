import { ref } from 'vue';

import { useHttp } from '@intake24/admin/services';

export type WebPushState = 'unavailable' | 'blocked' | 'off' | 'on';

function hasCurrentKey({ options: { applicationServerKey } }: PushSubscription) {
  if (!applicationServerKey)
    return false;

  const key = btoa(String.fromCharCode(...new Uint8Array(applicationServerKey)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

  return key === import.meta.env.VITE_WEBPUSH_PUBLIC_KEY.replaceAll('=', '');
}

async function getPushManager() {
  const isSupported = window.isSecureContext && 'Notification' in window && 'serviceWorker' in navigator;
  if (!isSupported)
    return undefined;

  const registration = await navigator.serviceWorker.getRegistration();
  return registration?.pushManager;
}

async function subscribe(pushManager: PushManager) {
  return pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: import.meta.env.VITE_WEBPUSH_PUBLIC_KEY,
  });
}

export function useWebPush() {
  const http = useHttp();

  const state = ref<WebPushState>('unavailable');

  /**
   * Save the subscription this browser already has. It never creates the first one, so a browser that was switched off stays off.
   */
  async function sync() {
    const pushManager = await getPushManager();
    if (!pushManager) {
      state.value = 'unavailable';
      return;
    }

    if (Notification.permission === 'denied') {
      state.value = 'blocked';
      return;
    }

    let subscription = await pushManager.getSubscription();
    if (!subscription || Notification.permission !== 'granted') {
      state.value = 'off';
      return;
    }

    // The push service rejects messages signed with a different key than the browser subscribed with
    if (!hasCurrentKey(subscription)) {
      await subscription.unsubscribe();
      subscription = await subscribe(pushManager);
    }

    state.value = 'off';
    await http.post('subscriptions', { subscription });
    state.value = 'on';
  }

  async function enable() {
    const permission = await Notification.requestPermission();
    const pushManager = await getPushManager();

    if (permission === 'granted' && pushManager && !(await pushManager.getSubscription()))
      await subscribe(pushManager);

    await sync();
  }

  async function disable() {
    const pushManager = await getPushManager();
    const subscription = await pushManager?.getSubscription();

    if (subscription) {
      await http.delete('subscriptions', {
        data: { endpoint: subscription.endpoint },
      });
      await subscription.unsubscribe();
    }

    state.value = 'off';
  }

  async function test() {
    const { data: { sent } } = await http.post<{ sent: number }>('subscriptions/push');
    return sent > 0;
  }

  return {
    state,
    sync,
    enable,
    disable,
    test,
  };
}
