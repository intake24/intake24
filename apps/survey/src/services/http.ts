import type { Router } from 'vue-router';

import type { AuthStoreDef } from '../stores';

import { mountAuthInterceptors } from '@intake24/ui';

export function mountInterceptors(router: Router, useAuth: AuthStoreDef) {
  mountAuthInterceptors({
    useAuth,
    // Sign-in 401s: /login/alias and /login/token/:token
    isLoginUrl: url => url.includes('auth/login'),
    onRefreshFailed: () => {
      const { name, params: { surveyId } = {} } = router.currentRoute.value;

      if (surveyId && name !== 'survey-login') {
        router.push({
          name: 'survey-login',
          params: { surveyId },
        });
      }
    },
  });
}
