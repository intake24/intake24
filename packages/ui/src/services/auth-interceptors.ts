import type { AxiosError } from 'axios';

import type { SubscribeCallback } from './http.service';

import { HttpStatusCode } from 'axios';

import http from './http.service';

export type AuthInterceptorsOptions = {
  useAuth: () => {
    accessToken: string | null;
    refresh: () => Promise<unknown>;
    logout: () => Promise<unknown>;
  };
  isLoginUrl: (url: string) => boolean;
  onRefreshFailed: () => void;
};

let isRefreshing = false;
let tokenSubscribers: SubscribeCallback[] = [];

function onTokenRefreshed(errRefreshing?: AxiosError) {
  tokenSubscribers.forEach(cb => cb(errRefreshing));
  tokenSubscribers = [];
}

export function mountAuthInterceptors({ useAuth, isLoginUrl, onRefreshFailed }: AuthInterceptorsOptions) {
  http.axios.interceptors.request.use((request) => {
    const { accessToken } = useAuth();

    if (accessToken)
      request.headers.Authorization = `Bearer ${accessToken}`;

    return request;
  });

  const auth = useAuth();

  http.axios.interceptors.response.use(
    response => response,
    async (err: AxiosError) => {
      const { config, response: { status } = {} } = err;

      if (!config?.url || status !== HttpStatusCode.Unauthorized || isLoginUrl(config.url))
        return Promise.reject(err);

      if (config.url.includes('auth/refresh')) {
        isRefreshing = false;

        await auth.logout();
        onRefreshFailed();

        return Promise.reject(err);
      }

      if (!isRefreshing) {
        isRefreshing = true;

        auth
          .refresh()
          .then(() => {
            isRefreshing = false;
            onTokenRefreshed();
          })
          .catch(() => {
            isRefreshing = false;
            onTokenRefreshed(err);
          });
      }

      return new Promise((resolve, reject) => {
        tokenSubscribers.push((errRefreshing) => {
          if (errRefreshing)
            return reject(errRefreshing);

          return resolve(http.axios(config));
        });
      });
    },
  );
}
