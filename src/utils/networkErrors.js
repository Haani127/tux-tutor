/**
 * Centralized, side-effect-free network/error classification for TUX TUTOR.
 *
 * Every failed request is translated into one of a small set of user-facing
 * situations. Raw Axios/fetch errors, backend exception strings and stack
 * traces never leave this module as displayable text — callers only receive
 * the fixed, friendly message stored in ERROR_MESSAGES.
 *
 * This module deliberately has no browser/React imports so it can be unit
 * tested with `node --test`.
 */

export const ErrorType = Object.freeze({
    OFFLINE: 'offline',
    TIMEOUT: 'timeout',
    SERVER_UNAVAILABLE: 'server_unavailable',
    INVALID_CREDENTIALS: 'invalid_credentials',
    TOKEN_EXPIRED: 'token_expired',
    BAD_REQUEST: 'bad_request',
    SERVER_ERROR: 'server_error',
    RATE_LIMITED: 'rate_limited',
    OAUTH_REQUIRED: 'oauth_required',
    UNKNOWN: 'unknown',
    /** Caller aborted the request (component unmount/navigation) — stay silent. */
    ABORTED: 'aborted',
});

/** The only strings that may be shown to a user for a failed request. */
export const ERROR_MESSAGES = Object.freeze({
    [ErrorType.OFFLINE]: "You're offline. Check your internet connection and try again.",
    [ErrorType.TIMEOUT]: 'Your connection is taking longer than expected. Please try again.',
    [ErrorType.SERVER_UNAVAILABLE]: "We're temporarily unable to connect to our server. Please try again shortly.",
    [ErrorType.INVALID_CREDENTIALS]: 'Incorrect email or password. Please check your details.',
    [ErrorType.TOKEN_EXPIRED]: 'Your session has expired. Please sign in again.',
    [ErrorType.BAD_REQUEST]: "We couldn't process your request. Please check your details.",
    [ErrorType.SERVER_ERROR]: 'Something went wrong on our end. Please try again later.',
    [ErrorType.RATE_LIMITED]: 'Too many attempts. Please wait a moment before trying again.',
    [ErrorType.OAUTH_REQUIRED]: 'This account uses a different sign-in method. Please use the button below.',
    [ErrorType.UNKNOWN]: 'Something went wrong. Please try again.',
    [ErrorType.ABORTED]: '',
});

/** Global status messages (kept separate from per-request messages). */
export const NETWORK_STATUS_MESSAGES = Object.freeze({
    OFFLINE: "You're offline. Some features may be unavailable.",
    RESTORED: 'Connection restored.',
    SERVER_UNAVAILABLE: "We're having trouble connecting. Please try again.",
});

/** Situations where the user can usefully press "Retry". */
const RECOVERABLE_TYPES = new Set([
    ErrorType.OFFLINE,
    ErrorType.TIMEOUT,
    ErrorType.SERVER_UNAVAILABLE,
    ErrorType.SERVER_ERROR,
    ErrorType.RATE_LIMITED,
]);

/** Transient situations where an automatic retry of a safe request is allowed. */
const AUTO_RETRY_TYPES = new Set([
    ErrorType.TIMEOUT,
    ErrorType.SERVER_UNAVAILABLE,
    ErrorType.SERVER_ERROR,
]);

/** HTTP methods that cannot create duplicate effects when replayed. */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const OFFLINE_HINTS = [
    'failed to fetch',
    'networkerror',
    'network request failed',
    'load failed',
    'network is unreachable',
    'internet connection',
];

const TIMEOUT_HINTS = ['timeout', 'timed out', 'econnaborted', 'etimedout'];

/**
 * Parse a Retry-After header (delta-seconds or HTTP-date) into milliseconds.
 * Never returns a negative value; caps at 30s so the UI stays responsive.
 */
export function parseRetryAfter(value, nowMs = Date.now()) {
    if (value == null || value === '') return 0;
    if (/^\d+$/.test(String(value).trim())) {
        return Math.min(Number(value) * 1000, 30_000);
    }
    const asDate = Date.parse(String(value));
    if (Number.isFinite(asDate)) {
        return Math.min(Math.max(0, asDate - nowMs), 30_000);
    }
    return 0;
}

function makeResult(type, extra = {}) {
    const {
        status = 0,
        code = '',
        retryAfterMs = 0,
        oauthProvider = '',
        silent = false,
    } = extra;

    return {
        type,
        message: ERROR_MESSAGES[type] ?? ERROR_MESSAGES[ErrorType.UNKNOWN],
        status,
        code,
        retryAfterMs: Math.max(0, retryAfterMs),
        oauthProvider,
        retryable: AUTO_RETRY_TYPES.has(type),
        recoverable: RECOVERABLE_TYPES.has(type),
        isNetworkFailure: type === ErrorType.OFFLINE || type === ErrorType.TIMEOUT || type === ErrorType.SERVER_UNAVAILABLE,
        silent,
    };
}

function isOffline(error) {
    const name = String(error?.name ?? '');
    const message = String(error?.message ?? '');
    const code = String(error?.code ?? '');
    const haystack = `${name} ${message} ${code}`.toLowerCase();
    return OFFLINE_HINTS.some((hint) => haystack.includes(hint));
}

function isTimeout(error, context) {
    if (context.didTimeout === true) return true;
    const name = String(error?.name ?? '');
    const code = String(error?.code ?? '');
    const haystack = `${name} ${code}`.toLowerCase();
    return TIMEOUT_HINTS.some((hint) => haystack.includes(hint));
}

/**
 * Classify any error into a stable, display-safe result.
 *
 * @param {unknown} error — ApiError, AxiosError, TypeError, DOMException, etc.
 * @param {object} [context]
 * @param {boolean} [context.online] — navigator.onLine (injected for testability)
 * @param {boolean} [context.didTimeout] — true when our own timeout fired
 * @param {number}  [context.status] — HTTP status, when already known
 * @param {string}  [context.method] — HTTP method (retry safety)
 * @param {boolean} [context.isAuthEndpoint] — login/signup/OTP/reset endpoint
 * @param {boolean} [context.isAuthenticatedRequest] — request carried a bearer token
 * @param {number}  [context.retryAfterMs] — parsed Retry-After value
 */
export function classifyError(error, context = {}) {
    if (error?.classification) return error.classification;

    const status = error?.status ?? error?.response?.status ?? context.status ?? 0;
    const code = error?.code ?? error?.response?.data?.code ?? '';
    const data = error?.data ?? error?.response?.data ?? {};
    const retryAfterMs = context.retryAfterMs
        ?? error?.retryAfterMs
        ?? parseRetryAfter(error?.retryAfter ?? data?.retryAfter);
    const oauthProvider = error?.oauthProvider ?? error?.provider ?? data?.provider ?? '';

    // Cancelled by the caller (unmount/navigation) — no message, no toast.
    if (context.abortedByCaller === true || error?.name === 'AbortError' && context.didTimeout !== true) {
        return makeResult(ErrorType.ABORTED, { status, code, silent: true });
    }

    if (context.didTimeout === true || isTimeout(error, context)) {
        return makeResult(ErrorType.TIMEOUT, { status, code });
    }

    if (status >= 200 && status < 600) {
        if (status === 429) {
            return makeResult(ErrorType.RATE_LIMITED, { status, code, retryAfterMs });
        }
        if (status === 502 || status === 503 || status === 504) {
            return makeResult(ErrorType.SERVER_UNAVAILABLE, { status, code });
        }
        if (status >= 500) {
            return makeResult(ErrorType.SERVER_ERROR, { status, code });
        }
        if (status === 401) {
            // A 401 on a public auth endpoint means bad credentials — never an
            // invalid token. Only an explicitly token-bearing request (or an
            // explicit token error code) is treated as a lost session.
            const tokenFailureCode = ['TOKEN_EXPIRED', 'INVALID_TOKEN', 'SESSION_INVALIDATED', 'ACCOUNT_NOT_FOUND', 'MISSING_TOKEN'].includes(String(code));
            const tokenFailure = tokenFailureCode || (context.isAuthenticatedRequest === true && context.isAuthEndpoint !== true);
            if (!tokenFailure) {
                if (oauthProvider || code === 'OAUTH_REQUIRED') {
                    return makeResult(ErrorType.OAUTH_REQUIRED, { status, code, oauthProvider });
                }
                return makeResult(ErrorType.INVALID_CREDENTIALS, { status, code });
            }
            return makeResult(ErrorType.TOKEN_EXPIRED, { status, code });
        }
        if (status === 400 || status === 403 || status === 404 || status === 409 || status === 422) {
            return makeResult(ErrorType.BAD_REQUEST, { status, code, retryAfterMs });
        }
    }

    // Status 0: the request never reached an HTTP response.
    if (context.online === false) {
        return makeResult(ErrorType.OFFLINE, { status, code });
    }
    if (error?.type && ERROR_MESSAGES[error.type]) {
        return makeResult(error.type, { status, code, retryAfterMs, oauthProvider });
    }
    if (isOffline(error)) {
        return makeResult(context.online === false ? ErrorType.OFFLINE : ErrorType.SERVER_UNAVAILABLE, { status, code });
    }
    if (error && typeof error === 'object' && (error.request || error.isAxiosError)) {
        return makeResult(ErrorType.SERVER_UNAVAILABLE, { status, code });
    }

    return makeResult(ErrorType.UNKNOWN, { status, code });
}

/** Whether a failed operation offers a meaningful manual retry. */
export function isRecoverable(type) {
    return RECOVERABLE_TYPES.has(type);
}

/**
 * Controlled automatic retry: only safe methods and only transient failures.
 * Authentication POSTs are never retried automatically here.
 */
export function shouldRetryRequest(type, options = {}) {
    const {
        method = 'GET',
        retryCount = 0,
        maxRetries = 1,
        allowBodyRetry = false,
    } = options;

    if (!AUTO_RETRY_TYPES.has(type)) return false;
    if (retryCount >= maxRetries) return false;
    if (!SAFE_METHODS.has(String(method).toUpperCase()) && !allowBodyRetry) return false;
    return true;
}

/** Exponential backoff with a small deterministic spread, capped at 8s. */
export function getRetryDelayMs(attempt = 0, retryAfterMs = 0) {
    if (retryAfterMs > 0) return Math.min(retryAfterMs, 30_000);
    const base = Math.min(500 * 2 ** Math.max(0, attempt), 8000);
    return base + Math.floor(base * 0.25 * (attempt % 3));
}

export function createClassifiedError(type, extra = {}) {
    const classification = makeResult(type, extra);
    const error = new Error(classification.message);
    error.name = 'ApiError';
    error.classification = classification;
    return error;
}
