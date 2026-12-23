/**
 * Standardized protected WordPress REST transport & mount-config boundary
 * for all Angular staff services (ADM-011).
 *
 * Guarantees:
 * - Same-origin URL enforcement (resolves against `window.location.origin` and
 *   rejects cross-origin URLs before issuing `fetch`, preventing `X-WP-Nonce` leakage).
 * - Redirect rejection (`redirect: 'manual'` + rejecting 3xx / `opaqueredirect`).
 * - Same-origin credentials (`credentials: 'same-origin'`), `X-WP-Nonce` header,
 *   `Accept: 'application/json'`, and `cache: 'no-store'` on every request.
 * - Fail-closed detection whenever ANY WordPress mount attribute is present
 *   (partial/missing nonce or endpoint URL NEVER falls back to synthetic mocks).
 * - Bounded request timeouts via `AbortController` covering BOTH connection AND
 *   response body parsing, with guaranteed timer/listener cleanup in `finally`.
 * - Distinct typed classification for 401, 403, 404, 400/422 validation errors,
 *   timeouts, offline conditions, 5xx server errors, and malformed JSON.
 * - Safe transient retry for idempotent GET requests on 502/503/504 only.
 */

export type StaffHttpErrorKind =
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'validation'
  | 'timeout'
  | 'offline'
  | 'server'
  | 'invalid-json'
  | 'misconfigured';

export class StaffHttpError extends Error {
  readonly kind: StaffHttpErrorKind;
  readonly status: number | null;
  readonly retryable: boolean;

  constructor(
    kind: StaffHttpErrorKind,
    message: string,
    options?: { readonly status?: number | null; readonly retryable?: boolean }
  ) {
    super(message);
    this.name = 'StaffHttpError';
    this.kind = kind;
    this.status = options?.status ?? null;
    this.retryable = options?.retryable ?? false;
  }
}

export interface WordPressMountConfig {
  readonly isWordPressHost: boolean;
  readonly sessionUrl: string | null;
  readonly restNonce: string | null;
  readonly catalogUrl: string | null;
  readonly ordersUrl: string | null;
  readonly staffUsersUrl: string | null;
  readonly shuttleUrl: string | null;
  readonly fulfillmentUrl: string | null;
  readonly reportingUrl: string | null;
  readonly transactionsUrl: string | null;
  readonly promotionsUrl: string | null;
}

const WP_MOUNT_ATTRIBUTES = [
  'data-session-url',
  'data-rest-nonce',
  'data-catalog-url',
  'data-orders-url',
  'data-staff-users-url',
  'data-shuttle-url',
  'data-fulfillment-url',
  'data-reporting-url',
  'data-transactions-url',
  'data-promotions-url'
] as const;

function readTrimmedAttr(el: Element | null, name: string): string | null {
  const raw = el?.getAttribute(name);
  if (raw === null || raw === undefined) return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Inspects `<airport-admin>` mount attributes.
 * `isWordPressHost` is `true` if ANY WordPress mount attribute exists on the
 * element (even if empty), ensuring partial/broken WordPress configuration
 * always fails closed and never leaks synthetic preview data.
 */
export function readWordPressMountConfig(root?: Element | null): WordPressMountConfig {
  const element =
    root !== undefined
      ? root
      : typeof document !== 'undefined'
        ? document.querySelector('airport-admin')
        : null;

  const isWordPressHost = Boolean(
    element && WP_MOUNT_ATTRIBUTES.some((attr) => element.hasAttribute(attr))
  );

  return {
    isWordPressHost,
    sessionUrl: readTrimmedAttr(element, 'data-session-url'),
    restNonce: readTrimmedAttr(element, 'data-rest-nonce'),
    catalogUrl: readTrimmedAttr(element, 'data-catalog-url'),
    ordersUrl: readTrimmedAttr(element, 'data-orders-url'),
    staffUsersUrl: readTrimmedAttr(element, 'data-staff-users-url'),
    shuttleUrl: readTrimmedAttr(element, 'data-shuttle-url'),
    fulfillmentUrl: readTrimmedAttr(element, 'data-fulfillment-url'),
    reportingUrl: readTrimmedAttr(element, 'data-reporting-url'),
    transactionsUrl: readTrimmedAttr(element, 'data-transactions-url'),
    promotionsUrl: readTrimmedAttr(element, 'data-promotions-url')
  };
}

export interface ProtectedFetchOptions {
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly retryDelayMs?: number;
  readonly fetchImpl?: typeof fetch;
  readonly signal?: AbortSignal;
  readonly origin?: string;
}

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_MAX_RETRIES = 1;
const DEFAULT_RETRY_DELAY_MS = 250;
const TRANSIENT_STATUSES = new Set([502, 503, 504]);

function isOfflineNow(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function isAbortError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === 'AbortError') {
    return true;
  }
  return Boolean(
    error &&
      typeof error === 'object' &&
      'name' in error &&
      (error as { name?: unknown }).name === 'AbortError'
  );
}

/**
 * Resolves a protected endpoint URL against the current origin (`window.location.origin`
 * in the browser) and rejects any cross-origin, non-HTTP(S), or credentialed URL
 * so `X-WP-Nonce` is never sent to another origin.
 */
export function resolveSameOriginUrl(rawUrl: string, explicitOrigin?: string): string {
  const trimmedUrl = rawUrl.trim();
  if (!trimmedUrl) {
    throw new StaffHttpError('misconfigured', 'WordPress REST endpoint URL is missing. Failing closed.');
  }

  const baseOrigin =
    explicitOrigin?.trim() ||
    (typeof window !== 'undefined' && window.location?.origin && window.location.origin !== 'null'
      ? window.location.origin
      : 'https://airport.local');

  let baseParsed: URL;
  let targetParsed: URL;
  try {
    baseParsed = new URL(baseOrigin);
    targetParsed = new URL(trimmedUrl, baseParsed);
  } catch {
    throw new StaffHttpError('misconfigured', 'Invalid WordPress REST endpoint URL. Failing closed.');
  }

  if (
    (targetParsed.protocol !== 'http:' && targetParsed.protocol !== 'https:') ||
    targetParsed.origin !== baseParsed.origin ||
    targetParsed.username !== '' ||
    targetParsed.password !== ''
  ) {
    throw new StaffHttpError(
      'misconfigured',
      'Cross-origin WordPress REST endpoint URL is not permitted. Failing closed.'
    );
  }

  return targetParsed.toString();
}

function raceWithAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    return Promise.reject(abortErr);
  }

  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      const abortErr = new Error('Aborted');
      abortErr.name = 'AbortError';
      reject(abortErr);
    };
    signal.addEventListener('abort', onAbort, { once: true });

    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

async function extractSafeErrorMessage(response: Response, signal: AbortSignal): Promise<string | null> {
  try {
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('json')) {
      return null;
    }
    const body = (await raceWithAbort(response.json(), signal)) as unknown;
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      const msg = (body as Record<string, unknown>)['message'];
      if (typeof msg === 'string' && msg.trim().length > 0 && msg.trim().length <= 240) {
        return msg.trim();
      }
    }
  } catch (error: unknown) {
    if (isAbortError(error)) {
      throw error;
    }
    // Ignore non-JSON error bodies.
  }
  return null;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Executes a protected, same-origin, non-redirected, non-cached GET request
 * against a WordPress REST endpoint with nonce authentication, full-lifecycle
 * timeout (connect + body read), offline detection, safe JSON parsing, and
 * bounded transient retry.
 */
export async function fetchProtectedJson(
  url: string,
  nonce: string,
  options: ProtectedFetchOptions = {}
): Promise<unknown> {
  const trimmedNonce = nonce.trim();
  if (!url.trim() || !trimmedNonce) {
    throw new StaffHttpError(
      'misconfigured',
      'WordPress REST endpoint URL or security nonce is missing. Failing closed.'
    );
  }

  const sameOriginUrl = resolveSameOriginUrl(url, options.origin);

  if (isOfflineNow()) {
    throw new StaffHttpError(
      'offline',
      'You appear to be offline. Reconnect to the network and retry.',
      { retryable: true }
    );
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = Math.max(50, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const maxRetries = Math.max(0, Math.min(3, Math.floor(options.maxRetries ?? DEFAULT_MAX_RETRIES)));
  const retryDelayMs = Math.max(0, options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();

    let shouldRetry = false;

    try {
      if (options.signal) {
        if (options.signal.aborted) {
          throw new StaffHttpError('timeout', 'The request was cancelled before completion.', {
            retryable: true
          });
        }
        options.signal.addEventListener('abort', onExternalAbort, { once: true });
      }

      let response: Response;
      try {
        response = await fetchFn(sameOriginUrl, {
          method: 'GET',
          credentials: 'same-origin',
          redirect: 'manual',
          headers: {
            'X-WP-Nonce': trimmedNonce,
            Accept: 'application/json'
          },
          cache: 'no-store',
          signal: controller.signal
        });
      } catch (error: unknown) {
        if (isAbortError(error)) {
          throw new StaffHttpError(
            'timeout',
            'The WordPress API request timed out. Please retry.',
            { retryable: true }
          );
        }

        if (isOfflineNow()) {
          throw new StaffHttpError(
            'offline',
            'Network connection lost. Reconnect and retry.',
            { retryable: true }
          );
        }

        throw new StaffHttpError(
          'offline',
          'Unable to reach the WordPress REST endpoint. Check your connection and retry.',
          { retryable: true }
        );
      }

      if (
        response.type === 'opaqueredirect' ||
        (response.status >= 300 && response.status < 400)
      ) {
        throw new StaffHttpError(
          'misconfigured',
          'Protected WordPress REST request returned a redirect, which is not permitted. Sign in again or verify endpoint configuration.',
          { status: response.status || 302, retryable: false }
        );
      }

      if (response.status === 401) {
        throw new StaffHttpError(
          'unauthorized',
          'Your WordPress staff session has expired or is unauthenticated. Sign in again.',
          { status: 401, retryable: false }
        );
      }

      if (response.status === 403) {
        throw new StaffHttpError(
          'forbidden',
          'Access denied by WordPress. Required staff capabilities are enforced on the backend.',
          { status: 403, retryable: false }
        );
      }

      if (response.status === 404) {
        throw new StaffHttpError(
          'not-found',
          'The requested resource was not found on this airport site.',
          { status: 404, retryable: false }
        );
      }

      if (response.status === 400 || response.status === 422) {
        let detail: string | null = null;
        try {
          detail = await extractSafeErrorMessage(response, controller.signal);
        } catch (error: unknown) {
          if (isAbortError(error)) {
            throw new StaffHttpError(
              'timeout',
              'The WordPress API request timed out while reading the error response. Please retry.',
              { retryable: true }
            );
          }
        }
        throw new StaffHttpError(
          'validation',
          detail || 'The request parameters were rejected by WordPress validation.',
          { status: response.status, retryable: false }
        );
      }

      if (TRANSIENT_STATUSES.has(response.status) && attempt < maxRetries) {
        shouldRetry = true;
      } else if (!response.ok) {
        throw new StaffHttpError(
          'server',
          `WordPress REST endpoint returned HTTP ${response.status}.`,
          { status: response.status, retryable: response.status >= 500 }
        );
      } else {
        try {
          return await raceWithAbort(response.json(), controller.signal);
        } catch (error: unknown) {
          if (isAbortError(error)) {
            throw new StaffHttpError(
              'timeout',
              'The WordPress API request timed out while reading the response body. Please retry.',
              { retryable: true }
            );
          }
          throw new StaffHttpError(
            'invalid-json',
            'WordPress returned an unexpected non-JSON response.',
            { status: response.status, retryable: false }
          );
        }
      }
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', onExternalAbort);
    }

    if (shouldRetry && retryDelayMs > 0) {
      await delay(retryDelayMs * (attempt + 1));
    }
  }

  throw new StaffHttpError('server', 'WordPress REST request failed after retries.', {
    retryable: true
  });
}

export function clampPage(page: number): number {
  if (!Number.isFinite(page)) return 1;
  return Math.min(10_000, Math.max(1, Math.floor(page)));
}

export function clampPerPage(perPage: number): number {
  if (!Number.isFinite(perPage)) return 10;
  return Math.min(100, Math.max(1, Math.floor(perPage)));
}

export function clampPositiveIntId(id: number, label = 'Resource'): number {
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) {
    throw new StaffHttpError('validation', `${label} identifier must be a positive integer.`, {
      status: 400
    });
  }
  return id;
}

export function clampQueryText(value: string, maxLength = 100): string {
  return value.trim().slice(0, maxLength);
}
