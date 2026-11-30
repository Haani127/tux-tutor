import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError, apiFetch, setUnauthorizedHandler, AUTH_TIMEOUT_MS } from './apiClient.js';
import { ErrorType, ERROR_MESSAGES } from './networkErrors.js';
import { setStoredToken, clearStoredAuth, getStoredToken } from './auth.js';

const originalFetch = globalThis.fetch;
const originalLocalStorage = globalThis.localStorage;

function installStorage() {
    const store = new Map();
    globalThis.localStorage = {
        getItem: (key) => (store.has(key) ? store.get(key) : null),
        setItem: (key, value) => store.set(key, String(value)),
        removeItem: (key) => store.delete(key),
        clear: () => store.clear(),
    };
    return store;
}

function installNavigator(onLine) {
    try {
        Object.defineProperty(globalThis, 'navigator', {
            value: { onLine },
            configurable: true,
            writable: true,
        });
    } catch {
        // Node environments where navigator is not configurable default to online.
    }
}

function jsonResponse(body, { status = 200, headers = {} } = {}) {
    return {
        ok: status >= 200 && status < 300,
        status,
        headers: {
            get: (name) => {
                const key = String(name).toLowerCase();
                if (key === 'content-type') return 'application/json';
                return headers[key] ?? null;
            },
        },
        json: async () => body,
        text: async () => JSON.stringify(body),
    };
}

function deferredFetch(handler) {
    const calls = [];
    globalThis.fetch = async (url, options) => {
        calls.push({ url, options });
        return handler(url, options, calls.length);
    };
    return calls;
}

function abortableFailure(signal) {
    return new Promise((_, reject) => {
        if (signal?.aborted) {
            reject(new DOMException('aborted', 'AbortError'));
            return;
        }
        signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
        }, { once: true });
    });
}

test.beforeEach(() => {
    installStorage();
    installNavigator(true);
    clearStoredAuth();
});

test.afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalLocalStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = originalLocalStorage;
    setUnauthorizedHandler(null);
});

test('authentication timeout is generous and classified as a slow connection', () => {
    assert.equal(AUTH_TIMEOUT_MS, 20_000);
    deferredFetch((_url, options) => abortableFailure(options.signal));

    return apiFetch('/api/auth/login', {
        auth: false,
        authEndpoint: true,
        method: 'POST',
        timeout: 25,
        body: JSON.stringify({ email: 'a@b.com', password: 'x' }),
    }).then(
        () => assert.fail('expected timeout'),
        (error) => {
            assert.ok(error instanceof ApiError);
            assert.equal(error.type, ErrorType.TIMEOUT);
            assert.equal(error.message, ERROR_MESSAGES[ErrorType.TIMEOUT]);
        }
    );
});

test('public login 401 is invalid credentials and never clears an existing session', () => {
    let notified = 0;
    setUnauthorizedHandler(() => { notified += 1; });
    setStoredToken('pre-existing-token');
    const raw = 'No account found with this email. Please sign up to get started.';
    deferredFetch(() => jsonResponse({ success: false, error: raw }, { status: 401 }));

    return apiFetch('/api/auth/login', {
        auth: false,
        authEndpoint: true,
        method: 'POST',
        body: JSON.stringify({ email: 'a@b.com', password: 'wrong' }),
    }).then(
        () => assert.fail('expected rejection'),
        (error) => {
            assert.equal(error.type, ErrorType.INVALID_CREDENTIALS);
            assert.equal(error.message, ERROR_MESSAGES[ErrorType.INVALID_CREDENTIALS]);
            assert.ok(!error.message.includes('sign up'));
            assert.equal(getStoredToken(), 'pre-existing-token');
            assert.equal(notified, 0);
        }
    );
});

test('network failure preserves the token and never triggers unauthorized handling', () => {
    let notified = 0;
    setUnauthorizedHandler(() => { notified += 1; });
    setStoredToken('valid-token');
    deferredFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    return apiFetch('/api/auth/me').then(
        () => assert.fail('expected rejection'),
        (error) => {
            assert.equal(error.type, ErrorType.SERVER_UNAVAILABLE);
            assert.equal(getStoredToken(), 'valid-token');
            assert.equal(notified, 0);
        }
    );
});

test('offline request is classified as offline instead of an auth or server error', () => {
    installNavigator(false);
    deferredFetch(() => Promise.reject(new TypeError('Failed to fetch')));

    return apiFetch('/api/auth/me').then(
        () => assert.fail('expected rejection'),
        (error) => {
            assert.equal(error.type, ErrorType.OFFLINE);
            assert.equal(error.message, ERROR_MESSAGES[ErrorType.OFFLINE]);
        }
    );
});

test('authenticated 401 clears the session once and reports a friendly notice', () => {
    const notices = [];
    setUnauthorizedHandler((classification) => notices.push(classification.message));
    setStoredToken('expired-token');
    deferredFetch(() => jsonResponse({
        success: false,
        code: 'TOKEN_EXPIRED',
        error: 'Authentication session expired. Please sign in again.',
    }, { status: 401 }));

    return Promise.all([
        apiFetch('/api/auth/me').catch((error) => error),
        apiFetch('/api/dashboard').catch((error) => error),
    ]).then((errors) => {
        assert.ok(errors.every((error) => error.type === ErrorType.TOKEN_EXPIRED));
        assert.equal(getStoredToken(), '');
        assert.equal(notices.length, 1);
        assert.equal(notices[0], ERROR_MESSAGES[ErrorType.TOKEN_EXPIRED]);
    });
});

test('529-style server outage is a server error, 503 is an unavailable server', async () => {
    deferredFetch(() => jsonResponse({ success: false }, { status: 500 }));
    const serverError = await apiFetch('/api/dashboard').catch((error) => error);
    assert.equal(serverError.type, ErrorType.SERVER_ERROR);

    deferredFetch(() => jsonResponse({ success: false }, { status: 503 }));
    const unavailable = await apiFetch('/api/dashboard').catch((error) => error);
    assert.equal(unavailable.type, ErrorType.SERVER_UNAVAILABLE);
});

test('duplicate in-flight submissions share one request', async () => {
    let resolveRequest;
    const calls = deferredFetch(() => new Promise((resolve) => { resolveRequest = resolve; }));
    const options = { auth: false, authEndpoint: true, method: 'POST', dedupeKey: 'login-submit' };

    const first = apiFetch('/api/auth/login', options);
    const second = apiFetch('/api/auth/login', options);
    assert.equal(calls.length, 1);
    resolveRequest(jsonResponse({ success: true, token: 't' }));
    const [a, b] = await Promise.all([first, second]);
    assert.equal(a.token, 't');
    assert.equal(b.token, 't');

    // Once settled, a fresh manual retry is allowed.
    deferredFetch(() => jsonResponse({ success: true, token: 't2' }));
    const retry = await apiFetch('/api/auth/login', options);
    assert.equal(retry.token, 't2');
});

test('authentication POST is never automatically replayed', async () => {
    const calls = deferredFetch(() => jsonResponse({ success: false }, { status: 503 }));
    const error = await apiFetch('/api/auth/login', {
        auth: false,
        authEndpoint: true,
        method: 'POST',
        body: '{}',
    }).catch((err) => err);

    assert.equal(error.type, ErrorType.SERVER_UNAVAILABLE);
    assert.equal(calls.length, 1);
});

test('safe GET requests retry with backoff and recover', async () => {
    const calls = deferredFetch((_url, _options, n) => (
        n === 1
            ? jsonResponse({ success: false }, { status: 503 })
            : jsonResponse({ success: true, value: 'ok' })
    ));

    const data = await apiFetch('/api/dashboard');
    assert.equal(data.value, 'ok');
    assert.equal(calls.length, 2);
});

test('429 respects Retry-After and is not retried automatically', async () => {
    const calls = deferredFetch(() => jsonResponse(
        { success: false, error: 'raw backend copy' },
        { status: 429, headers: { 'retry-after': '2' } }
    ));
    const error = await apiFetch('/api/dashboard').catch((err) => err);

    assert.equal(error.type, ErrorType.RATE_LIMITED);
    assert.equal(error.retryAfterMs, 2000);
    assert.equal(error.message, ERROR_MESSAGES[ErrorType.RATE_LIMITED]);
    assert.equal(calls.length, 1);
});
