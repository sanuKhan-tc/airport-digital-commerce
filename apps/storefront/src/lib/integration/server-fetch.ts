import {
  isPrivateNoStoreHeader,
  isValidIdempotencyKey,
  type IntegrationErrorCode,
  type IntegrationResult,
} from './storefront-contracts.ts'

export const DEFAULT_SERVER_CONTRACT_TIMEOUT_MS = 8000

export type ServerContractRequest<T> = {
  url: string
  method?: 'GET' | 'POST' | 'DELETE'
  headers?: Record<string, string>
  body?: Record<string, unknown>
  idempotencyKey?: string
  requirePrivateNoStore?: boolean
  timeoutMs?: number
  signal?: AbortSignal
  validate: (payload: unknown) => T | null
  fetchImpl?: typeof fetch
}

function mapHttpStatusToError(status: number): {
  code: IntegrationErrorCode
  retryable: boolean
  message: string
} {
  if (status === 400) {
    return { code: 'INVALID_REQUEST', retryable: false, message: 'The request was invalid.' }
  }
  if (status === 401 || status === 403) {
    return { code: 'UNAUTHORIZED', retryable: false, message: 'You are not authorized to perform this request.' }
  }
  if (status === 404) {
    return { code: 'NOT_FOUND', retryable: false, message: 'The requested resource was not found.' }
  }
  if (status === 409) {
    return { code: 'CONFLICT', retryable: false, message: 'The request conflicts with the current state.' }
  }
  if (status === 503 || status >= 500) {
    return { code: 'UNAVAILABLE', retryable: true, message: 'The service is temporarily unavailable.' }
  }
  return { code: 'UNAVAILABLE', retryable: true, message: 'The backend request failed.' }
}

/**
 * Server-backed HTTP transport for versioned storefront backend contracts.
 * Enforces:
 * - Bounded timeouts with AbortSignal listener cleanup in finally
 * - Mandatory Idempotency-Key validation when supplied
 * - Mandatory Cache-Control: private, no-store verification on protected responses
 * - Strict runtime payload validation (fail closed on unexpected/malformed responses)
 * - Safe error mapping (never surfaces raw provider payloads or credentials)
 */
export async function executeServerContractRequest<T>(
  req: ServerContractRequest<T>,
): Promise<IntegrationResult<T>> {
  const method = req.method ?? 'GET'
  const timeoutMs = req.timeoutMs ?? DEFAULT_SERVER_CONTRACT_TIMEOUT_MS
  const requirePrivateNoStore = req.requirePrivateNoStore ?? true
  const fetchFn = req.fetchImpl ?? fetch

  if (req.idempotencyKey !== undefined && !isValidIdempotencyKey(req.idempotencyKey)) {
    return {
      ok: false,
      source: 'live',
      isMockData: false,
      error: {
        code: 'INVALID_REQUEST',
        message: 'Idempotency-Key must be 16–128 characters matching ^[A-Za-z0-9._~-]+$.',
        retryable: false,
      },
    }
  }

  if (req.signal?.aborted) {
    return {
      ok: false,
      source: 'live',
      isMockData: false,
      error: {
        code: 'UNAVAILABLE',
        message: 'Backend contract request was aborted.',
        retryable: true,
      },
    }
  }

  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const onExternalAbort = () => controller.abort()
  req.signal?.addEventListener('abort', onExternalAbort, { once: true })

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Cache-Control': 'no-store',
      ...(req.body ? { 'Content-Type': 'application/json' } : {}),
      ...(req.idempotencyKey ? { 'Idempotency-Key': req.idempotencyKey } : {}),
      ...req.headers,
    }

    const response = await fetchFn(req.url, {
      method,
      headers,
      body: req.body ? JSON.stringify(req.body) : undefined,
      signal: controller.signal,
    })

    if (requirePrivateNoStore && !isPrivateNoStoreHeader(response.headers.get('cache-control'))) {
      return {
        ok: false,
        source: 'live',
        isMockData: false,
        error: {
          code: 'PRIVATE_CACHE_HEADER_MISSING',
          message:
            'Protected backend response omitted required Cache-Control: private, no-store header.',
          retryable: false,
          httpStatus: response.status,
        },
      }
    }

    let jsonPayload: unknown = null
    if (response.status !== 204) {
      let onParseAbort: (() => void) | undefined
      try {
        jsonPayload = await Promise.race([
          response.json(),
          new Promise<never>((_, reject) => {
            if (controller.signal.aborted) {
              reject(new Error('Aborted during response body parsing'))
              return
            }
            onParseAbort = () => reject(new Error('Aborted during response body parsing'))
            controller.signal.addEventListener('abort', onParseAbort, { once: true })
          }),
        ])
      } catch (parseErr) {
        if (timedOut || controller.signal.aborted || req.signal?.aborted) {
          throw parseErr
        }
        return {
          ok: false,
          source: 'live',
          isMockData: false,
          error: {
            code: 'INVALID_RESPONSE',
            message: 'Backend contract response was not valid JSON.',
            retryable: response.status >= 500,
            httpStatus: response.status,
          },
        }
      } finally {
        if (onParseAbort) {
          controller.signal.removeEventListener('abort', onParseAbort)
        }
      }
    }

    if (!response.ok) {
      const mapped = mapHttpStatusToError(response.status)
      return {
        ok: false,
        source: 'live',
        isMockData: false,
        error: {
          code: mapped.code,
          message: mapped.message,
          retryable: mapped.retryable,
          httpStatus: response.status,
        },
      }
    }

    const validated = req.validate(jsonPayload)
    if (validated === null) {
      return {
        ok: false,
        source: 'live',
        isMockData: false,
        error: {
          code: 'INVALID_RESPONSE',
          message: 'Backend response did not match the expected versioned contract schema.',
          retryable: false,
          httpStatus: response.status,
        },
      }
    }

    return {
      ok: true,
      source: 'live',
      isMockData: false,
      data: validated,
    }
  } catch {
    if (timedOut) {
      return {
        ok: false,
        source: 'live',
        isMockData: false,
        error: {
          code: 'TIMEOUT',
          message: `Backend contract request timed out after ${timeoutMs}ms.`,
          retryable: true,
        },
      }
    }
    if (req.signal?.aborted || controller.signal.aborted) {
      return {
        ok: false,
        source: 'live',
        isMockData: false,
        error: {
          code: 'UNAVAILABLE',
          message: 'Backend contract request was aborted.',
          retryable: true,
        },
      }
    }
    return {
      ok: false,
      source: 'live',
      isMockData: false,
      error: {
        code: 'NETWORK_ERROR',
        message: 'Unable to reach backend contract service.',
        retryable: true,
      },
    }
  } finally {
    clearTimeout(timer)
    req.signal?.removeEventListener('abort', onExternalAbort)
  }
}
