/**
 * Single entry point for every API request in TUX TUTOR.
 *
 * Responsibilities:
 *  - attach the bearer token only to authenticated, token-bearing requests
 *  - a generous but finite timeout (longer for authentication endpoints)
 *  - classify failures into safe, user-friendly outcomes (networkErrors.js)
 *  - controlled exponential-backoff retries for *safe* methods only
 *  - single-flight deduplication for repeated user-initiated submissions
 *  - publish outcomes so the global network monitor can show status toasts
 *  - handle 401s as session loss only when the request actually carried a
 *    token; public auth 401s (bad credentials) never tear down a session
 */

import { API_BASE } from './api.js';
import { clearStoredAuth, getStoredToken } from './auth.js';
import {
    ErrorType,
    classifyError,
    getRetryDelayMs,
    parseRetryAfter,
    shouldRetryRequest,
} from './networkErrors.js';
import { publishNetworkEvent } from './networkEvents.js';

const DEFAULT_TIMEOUT_MS = 12_000;
/** Slow connections and cold backend startups need room to respond. */
export const AUTH_TIMEOUT_MS = 20_000;

let unauthorizedHandler = null;
let lastUnauthorizedAt = 0;
const UNAUTHORIZED_DEDUPE_MS = 1000;
const inFlight = new Map();

export class ApiError extends Error {
    constructor(message, status = 0, classification = null, data = null) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.classification = classification ?? classifyError({ status });
        this.type = this.classification.type;
        this.retryable = this.classification.retryable;
        this.recoverable = this.classification.recoverable;
        this.retryAfterMs = this.classification.retryAfterMs;
        this.data = data;
    }
}

export function setUnauthorizedHandler(handler) {
    unauthorizedHandler = handler;
    return () => {
        if (unauthorizedHandler === handler) unauthorizedHandler = null;
    };
}

function handleUnauthorized(classification) {
    // A genuine authenticated 401 means the stored session is no longer valid.
    clearStoredAuth();

    const now = Date.now();
    if (now - lastUnauthorizedAt < UNAUTHORIZED_DEDUPE_MS) return;
    lastUnauthorizedAt = now;

    unauthorizedHandler?.(classification);
}

function isBrowserOnline() {
    try {
        return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    } catch {
        return true;
    }
}

/** Combine an external abort signal with our own timeout without leaking listeners. */
function createRequestSignal(timeoutMs, externalSignal) {
    const controller = typeof AbortController === 'undefined' ? null : new AbortController();
    if (!controller) return { signal: undefined, didTimeout: () => false, clear() {} };

    let timedOut = false;
    const onExternalAbort = () => controller.abort(externalSignal?.reason);

    if (externalSignal) {
        if (externalSignal.aborted) {
            controller.abort(externalSignal.reason);
        } else {
            externalSignal.addEventListener('abort', onExternalAbort, { once: true });
        }
    }

    const timer = timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            const reason = typeof DOMException === 'function'
                ? new DOMException('Request timed out', 'TimeoutError')
                : Object.assign(new Error('Request timed out'), { name: 'TimeoutError' });
            controller.abort(reason);
        }, timeoutMs)
        : null;

    return {
        signal: controller.signal,
        didTimeout: () => timedOut,
        clear() {
            if (timer != null) clearTimeout(timer);
            externalSignal?.removeEventListener?.('abort', onExternalAbort);
        },
    };
}

function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function parseBody(response) {
    const contentType = response.headers?.get?.('content-type') ?? '';
    if (contentType.includes('json')) {
        return response.json().catch(() => ({}));
    }
    return response.text().catch(() => '');
}

function buildContext(options, control, extra = {}) {
    return {
        online: isBrowserOnline(),
        method: String(options.method ?? 'GET').toUpperCase(),
        isAuthEndpoint: options.authEndpoint === true,
        isAuthenticatedRequest: Boolean(options.auth !== false && getStoredToken()),
        didTimeout: control.didTimeout(),
        abortedByCaller: Boolean(options.signal?.aborted) && !control.didTimeout(),
        ...extra,
    };
}

function reportFailure(classification, path, method) {
    if (classification.silent) return;
    publishNetworkEvent({
        kind: 'request_failure',
        type: classification.type,
        status: classification.status,
        path,
        method,
        at: Date.now(),
    });
}

function reportSuccess(path, method) {
    publishNetworkEvent({ kind: 'request_success', path, method, at: Date.now() });
}

async function executeRequest(path, options) {
    const {
        auth = true,
        handleUnauthorized: sessionCritical = true,
        authEndpoint = false,
        timeout = authEndpoint ? AUTH_TIMEOUT_MS : DEFAULT_TIMEOUT_MS,
        maxRetries = authEndpoint ? 0 : 1,
        retryCount = 0,
        allowBodyRetry = false,
        headers,
        signal: externalSignal,
        ...rest
    } = options;

    const method = String(rest.method ?? 'GET').toUpperCase();
    const token = auth ? getStoredToken() : '';
    const control = createRequestSignal(timeout, externalSignal);

    try {
        const response = await fetch(`${API_BASE}${path}`, {
            cache: 'no-store',
            ...rest,
            signal: control.signal,
            headers: {
                ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
                ...headers,
            },
        });

        const data = await parseBody(response);
        const retryAfterMs = parseRetryAfter(response.headers?.get?.('Retry-After'))
            || parseRetryAfter(data?.retryAfter);

        if (response.status === 401 && auth && sessionCritical) {
            const classification = classifyError(
                {
                    status: 401,
                    code: data?.code,
                    provider: data?.provider,
                    retryAfterMs,
                },
                { ...buildContext(options, control), isAuthEndpoint: authEndpoint }
            );
            handleUnauthorized(classification);
            reportFailure(classification, path, method);
            throw new ApiError(classification.message, 401, classification, data);
        }

        if (!response.ok || data?.success === false) {
            const classification = classifyError(
                {
                    status: response.ok ? 400 : response.status,
                    code: data?.code,
                    provider: data?.provider,
                    retryAfterMs,
                },
                buildContext(options, control)
            );

            // Controlled retry only for transient failures on safe methods.
            if (
                classification.retryable &&
                shouldRetryRequest(classification.type, { method, retryCount, maxRetries, allowBodyRetry }) &&
                !externalSignal?.aborted
            ) {
                await delay(getRetryDelayMs(retryCount, retryAfterMs));
                return executeRequest(path, { ...options, retryCount: retryCount + 1 });
            }

            reportFailure(classification, path, method);
            throw new ApiError(classification.message, response.status, classification, data);
        }

        reportSuccess(path, method);
        return data;
    } catch (error) {
        if (error instanceof ApiError) throw error;

        const classification = classifyError(error, buildContext(options, control));
        reportFailure(classification, path, method);

        if (
            classification.retryable &&
            shouldRetryRequest(classification.type, { method, retryCount, maxRetries, allowBodyRetry }) &&
            !externalSignal?.aborted
        ) {
            await delay(getRetryDelayMs(retryCount));
            return executeRequest(path, { ...options, retryCount: retryCount + 1 });
        }

        throw new ApiError(classification.message, 0, classification);
    } finally {
        control.clear();
    }
}

/**
 * fetch() wrapper for the Tux Tutor API.
 *
 * @param {string} path — e.g. '/api/dashboard'
 * @param {RequestInit & {
 *   auth?: boolean,
 *   authEndpoint?: boolean,
 *   handleUnauthorized?: boolean,
 *   timeout?: number,
 *   maxRetries?: number,
 *   allowBodyRetry?: boolean,
 *   dedupeKey?: string,
 * }} [options]
 *   auth: false for public endpoints (login, register, reset) so a 401 is a
 *   normal credential error and never tears down the current session.
 *   authEndpoint: true gives authentication calls a longer timeout and never
 *   automatically replays them.
 *   handleUnauthorized: false for auxiliary requests (background preference
 *   fetches) that must not, on their own, end an otherwise valid session.
 *   dedupeKey: collapses identical in-flight submissions (double clicks).
 * @returns {Promise<any>} parsed JSON body
 * @throws {ApiError} with a display-safe message and a `classification`
 */
export function apiFetch(path, options = {}) {
    const method = String(options.method ?? 'GET').toUpperCase();
    const dedupeKey = options.dedupeKey
        ? `${method} ${path}::${options.dedupeKey}`
        : null;

    if (dedupeKey && inFlight.has(dedupeKey)) {
        return inFlight.get(dedupeKey);
    }

    const promise = executeRequest(path, options);
    if (!dedupeKey) return promise;

    inFlight.set(dedupeKey, promise);
    const cleanup = () => {
        if (inFlight.get(dedupeKey) === promise) inFlight.delete(dedupeKey);
    };
    promise.then(cleanup, cleanup);
    return promise;
}

export { ErrorType };
