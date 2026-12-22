import type { Router } from 'vue-router';

import type { AuthStoreDef } from '../stores';

import { http, mountAuthInterceptors } from '@intake24/ui';

const loginUrl = /auth\/(?:login|verify)$/;

export function mountInterceptors(router: Router, useAuth: AuthStoreDef) {
  http.axios.defaults.withCredentials = true;

  mountAuthInterceptors({
    useAuth,
    isLoginUrl: url => loginUrl.test(url),
    onRefreshFailed: () => {
      if (!router.currentRoute.value.meta?.public)
        router.push({ name: 'login' });
    },
  });
}
