import { Platform } from 'react-native';
import Constants from 'expo-constants';

// Production backend URL — this is the canonical fallback used when the env
// var is not baked into the bundle (e.g. EAS build ran without the secret).
// Update this constant whenever the production domain changes.
const PRODUCTION_API_URL = 'https://doctor.aurasutra.org';

function getDevServerHost(): string | null {
  if (!__DEV__ || Platform.OS === 'web') return null;
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as any).expoGoConfig?.debuggerHost ??
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost;
  const devHost = typeof hostUri === 'string' ? hostUri.split(':')[0] : '';
  return devHost || null;
}

function resolveDevBackendUrl(): string | null {
  const devHost = getDevServerHost();
  if (!devHost) return null;
  const configured = process.env.EXPO_PUBLIC_API_URL;
  const normalized = configured ? configured.replace(/\/$/, '') : '';
  // Preserve explicit port when it's a local/dev URL; default to backend :3001.
  if (normalized && !normalized.startsWith('https://') && !normalized.includes('aurasutra.org')) {
    return normalized.replace(/^(https?:\/\/)[^/:]+/, `$1${devHost}`);
  }
  return `http://${devHost}:3001`;
}

// This machine's LAN address changes with every network it joins (Wi-Fi,
// hotspot, Ethernet, ...), so a hardcoded host in .env goes stale the moment the
// phone switches networks and every request then times out. In development we
// instead reuse the host the JS bundle was actually served from: if the device
// could load the bundle from Metro, the very same machine is reachable on that
// exact address for the backend too. EXPO_PUBLIC_API_URL still provides the port
// (and remains the source of truth for production, where there is no dev server).
function resolveApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_URL;
  const normalized = configured ? configured.replace(/\/$/, '') : '';

  const isRemote = !!normalized && (
    normalized.startsWith('https://') ||
    normalized.includes('aurasutra.org') ||
    normalized.includes('trycloudflare.com') ||
    normalized.includes('vercel.app')
  );

  // Non-dev builds, web, or an explicit remote/public URL: use it verbatim
  // (matches patient app behavior).
  if (isRemote) return normalized;

  if (__DEV__ && Platform.OS !== 'web') {
    const devUrl = resolveDevBackendUrl();
    if (devUrl) return devUrl;
  }

  if (normalized) return normalized;

  // Last resort: use the hardcoded production URL so a production APK built
  // without the EAS env secret still works. In dev this logs a warning.
  if (__DEV__ && Platform.OS !== 'web') {
    console.warn(
      '[fetchWithAuth] EXPO_PUBLIC_API_URL is not set and no dev-server host could be ' +
      'detected. Falling back to production URL. Set EXPO_PUBLIC_API_URL in .env for local dev.'
    );
  }

  return PRODUCTION_API_URL;
}

export function getApiBaseUrl(): string {
  return resolveApiBaseUrl();
}

export const API_BASE_URL = resolveApiBaseUrl();

/**
 * Without this a request to an unreachable host never settles, so every query
 * stays `isLoading: true` forever and the UI spins with no explanation. The
 * backend's own database timeouts can exceed this on a cold pool, so the client
 * needs its own ceiling.
 */
const DEFAULT_TIMEOUT_MS = __DEV__ ? 60000 : 45000;

export class RequestTimeoutError extends Error {
  readonly endpoint: string;
  readonly timeoutMs: number;

  constructor(endpoint: string, timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms: ${endpoint}`);
    this.name = 'RequestTimeoutError';
    this.endpoint = endpoint;
    this.timeoutMs = timeoutMs;
  }
}

export interface FetchWithAuthOptions extends RequestInit {
  timeoutMs?: number;
  logTimeout?: boolean;
}

export async function fetchWithAuth(
  arg1: string,
  arg2?: any,
  arg3?: any,
  arg4?: any
) {
  let endpoint = arg1;
  let tokenFnOrString = arg2;
  let options: FetchWithAuthOptions = arg3 || {};

  // Overload support: if called as (baseUrl, endpoint, token, options)
  if (typeof arg2 === 'string' && (arg2.startsWith('/') || arg1.startsWith('http://') || arg1.startsWith('https://'))) {
    endpoint = arg2;
    tokenFnOrString = arg3;
    options = arg4 || {};
  }

  const baseUrl = resolveApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = `${baseUrl}${cleanEndpoint}`;

  let token: string | null = null;
  try {
    token = typeof tokenFnOrString === 'function' ? await tokenFnOrString() : tokenFnOrString;
    if (!token && typeof tokenFnOrString === 'function') {
      const deadline = Date.now() + 3000;
      while (!token && Date.now() < deadline) {
        await new Promise(r => setTimeout(r, 300));
        token = await tokenFnOrString();
      }
    }
  } catch (tErr) {
    console.warn(`[fetchWithAuth] Failed to resolve token for ${endpoint}:`, tErr);
  }
  if (!token) {
    console.warn(`[fetchWithAuth] No token available for ${endpoint} – request will be unauthenticated`);
  }

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const { timeoutMs = DEFAULT_TIMEOUT_MS, logTimeout = true, signal: callerSignal, ...rest } = options;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener('abort', onCallerAbort);
  }

  try {
    const response = await fetch(url, {
      ...rest,
      headers,
      signal: controller.signal,
    });
    return response;
  } catch (error) {
    if (timedOut) {
      const timedOutErr = new Error(
        `Request timed out after ${timeoutMs}ms: ${url}. ` +
        `The backend at ${baseUrl || '(same origin)'} is not responding — it may be down or unreachable from this device.`
      );
      timedOutErr.name = 'TimeoutError';
      if (logTimeout) console.error(`[fetchWithAuth] ${timedOutErr.message}`);
      throw timedOutErr;
    }
    console.error(`Error fetching ${url}:`, error);
    throw error;
  } finally {
    clearTimeout(timer);
    if (callerSignal) callerSignal.removeEventListener('abort', onCallerAbort);
  }
}
