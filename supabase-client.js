/* supabase-client.js
 * 灰星终端 - Supabase 客户端（含官方 Auth 会话持久化）
 * 依赖：vendor/supabase.min.js（本地 SDK）
 */
(function () {
  'use strict';

  const SUPABASE_DIRECT_URL = 'https://ehuarcyhoczfrtfkshkc.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_51oZG6OnBjFvsonkWHMNHw_MCspzAlK';
  const PROJECT_REF = 'ehuarcyhoczfrtfkshkc';
  const DEFAULT_AUTH_STORAGE_KEY = 'sb-' + PROJECT_REF + '-auth-token';
  const LEGACY_CUSTOM_STORAGE_KEY = 'grey-supabase-auth';
  let failedSdk = null;
  let initializationError = null;
  let selectedBaseUrl = null;
  let selectionPromise = null;
  let activeBaseUrl = null;

  if (!window.GreySupabase) window.GreySupabase = null;

  function migrateAuthStorage() {
    try {
      const storage = window.localStorage;
      if (!storage) return;
      if (!storage.getItem(DEFAULT_AUTH_STORAGE_KEY)) {
        const customSession = storage.getItem(LEGACY_CUSTOM_STORAGE_KEY);
        const legacySession = storage.getItem('supabase.auth.token');
        const session = customSession || legacySession;
        if (session) storage.setItem(DEFAULT_AUTH_STORAGE_KEY, session);
      }
      if (storage.getItem(DEFAULT_AUTH_STORAGE_KEY) &&
          storage.getItem(LEGACY_CUSTOM_STORAGE_KEY)) {
        storage.removeItem(LEGACY_CUSTOM_STORAGE_KEY);
      }
    } catch (error) {
      console.warn('[GreySupabase] Auth storage migration failed:', error);
    }
  }

  function initializeClient(baseUrl) {
    const sdk = window.supabase;
    if (!sdk || typeof sdk.createClient !== 'function' || sdk === failedSdk) return null;
    if (window.GreySupabase && activeBaseUrl === baseUrl) return window.GreySupabase;

    try {
      migrateAuthStorage();
      window.GreySupabase = sdk.createClient(baseUrl, SUPABASE_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          storageKey: DEFAULT_AUTH_STORAGE_KEY
        }
      });
      activeBaseUrl = baseUrl;
      initializationError = null;
      window.dispatchEvent(new Event('supabase-ready'));
      return window.GreySupabase;
    } catch (error) {
      failedSdk = sdk;
      initializationError = error;
      console.error('[GreySupabase] Client initialization failed:', error);
      return null;
    }
  }

  async function selectBaseUrl() {
    if (selectedBaseUrl) return selectedBaseUrl;
    if (selectionPromise) return selectionPromise;
    selectionPromise = (async () => {
      const origin = window.location.origin;
      const isHosted = origin && origin !== 'null' &&
        !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(origin);

      if (isHosted) {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 5000);
          const response = await fetch(origin + '/supabase/auth/v1/settings', {
            method: 'GET',
            headers: { apikey: SUPABASE_KEY },
            cache: 'no-store',
            signal: controller.signal
          });
          clearTimeout(timeout);
          const contentType = response.headers.get('content-type') || '';
          const isSupabaseResponse = response.ok && /json/i.test(contentType);
          if (isSupabaseResponse) {
            selectedBaseUrl = origin + '/supabase';
            return selectedBaseUrl;
          }
          console.warn('[GreySupabase] Same-origin endpoint is not the Supabase proxy:', {
            status: response.status,
            contentType: contentType
          });
        } catch (error) {
          console.warn('[GreySupabase] Same-origin proxy unavailable, using direct connection:', error);
        }
      }
      selectedBaseUrl = SUPABASE_DIRECT_URL;
      return selectedBaseUrl;
    })();
    return selectionPromise;
  }

  window.getGreySupabase = async function (timeoutMs) {
    const timeout = Number.isFinite(timeoutMs) ? Math.max(0, timeoutMs) : 15000;
    const deadline = Date.now() + timeout;
    while (true) {
      const baseUrl = await selectBaseUrl();
      const client = initializeClient(baseUrl);
      if (client) return client;
      if (Date.now() >= deadline) {
        const detail = initializationError && initializationError.message
          ? ' ' + initializationError.message
          : '';
        throw new Error('Supabase 客户端加载超时，请检查网络后重试。' + detail);
      }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  };

  window.useGreySupabaseDirect = function () {
    selectedBaseUrl = SUPABASE_DIRECT_URL;
    failedSdk = null;
    window.GreySupabase = null;
    activeBaseUrl = null;
    return initializeClient(SUPABASE_DIRECT_URL);
  };

  // Initialize once synchronously for modules that need a client during startup.
  // getGreySupabase will replace it with the same-origin proxy when available.
  initializeClient(SUPABASE_DIRECT_URL);
})();
