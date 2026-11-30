import test from 'node:test';
import assert from 'node:assert/strict';
import {
    ERROR_MESSAGES,
    ErrorType,
    classifyError,
    getRetryDelayMs,
    isRecoverable,
    parseRetryAfter,
    shouldRetryRequest,
} from './networkErrors.js';

test('every error type maps to the exact display-safe message', () => {
    assert.equal(ERROR_MESSAGES[ErrorType.OFFLINE], "You're offline. Check your internet connection and try again.");
    assert.equal(ERROR_MESSAGES[ErrorType.TIMEOUT], 'Your connection is taking longer than expected. Please try again.');
    assert.equal(ERROR_MESSAGES[ErrorType.SERVER_UNAVAILABLE], "We're temporarily unable to connect to our server. Please try again shortly.");
    assert.equal(ERROR_MESSAGES[ErrorType.INVALID_CREDENTIALS], 'Incorrect email or password. Please check your details.');
    assert.equal(ERROR_MESSAGES[ErrorType.TOKEN_EXPIRED], 'Your session has expired. Please sign in again.');
    assert.equal(ERROR_MESSAGES[ErrorType.BAD_REQUEST], "We couldn't process your request. Please check your details.");
    assert.equal(ERROR_MESSAGES[ErrorType.SERVER_ERROR], 'Something went wrong on our end. Please try again later.');
    assert.equal(ERROR_MESSAGES[ErrorType.RATE_LIMITED], 'Too many attempts. Please wait a moment before trying again.');
    assert.equal(ERROR_MESSAGES[ErrorType.UNKNOWN], 'Something went wrong. Please try again.');
});

test('status codes are classified independently of backend error text', () => {
    const raw = 'An unexpected error occurred during login. Please try again.';
    const serverError = classifyError({ status: 500, message: raw });
    assert.equal(serverError.type, ErrorType.SERVER_ERROR);
    assert.equal(serverError.message, ERROR_MESSAGES[ErrorType.SERVER_ERROR]);
    assert.ok(!serverError.message.includes('unexpected'));

    assert.equal(classifyError({ status: 502 }).type, ErrorType.SERVER_UNAVAILABLE);
    assert.equal(classifyError({ status: 503 }).type, ErrorType.SERVER_UNAVAILABLE);
    assert.equal(classifyError({ status: 504 }).type, ErrorType.SERVER_UNAVAILABLE);
    assert.equal(classifyError({ status: 400 }).type, ErrorType.BAD_REQUEST);
    assert.equal(classifyError({ status: 409 }).type, ErrorType.BAD_REQUEST);
    assert.equal(classifyError({ status: 422 }).type, ErrorType.BAD_REQUEST);
});

test('a 401 is not automatically an invalid token', () => {
    const publicLogin = classifyError(
        { status: 401, message: 'No account found with this email' },
        { isAuthEndpoint: true, isAuthenticatedRequest: false }
    );
    assert.equal(publicLogin.type, ErrorType.INVALID_CREDENTIALS);

    const oauthAccount = classifyError(
        { status: 401, provider: 'google' },
        { isAuthEndpoint: true, isAuthenticatedRequest: false }
    );
    assert.equal(oauthAccount.type, ErrorType.OAUTH_REQUIRED);
    assert.equal(oauthAccount.oauthProvider, 'google');

    const authenticated = classifyError(
        { status: 401, code: 'TOKEN_EXPIRED' },
        { isAuthEndpoint: false, isAuthenticatedRequest: true }
    );
    assert.equal(authenticated.type, ErrorType.TOKEN_EXPIRED);

    // A public 401 with no auth context is still credentials, never a token.
    assert.equal(classifyError({ status: 401 }).type, ErrorType.INVALID_CREDENTIALS);
});

test('network failures are never authentication failures', () => {
    const offline = classifyError(new TypeError('Failed to fetch'), { online: false });
    assert.equal(offline.type, ErrorType.OFFLINE);
    assert.equal(offline.isNetworkFailure, true);
    assert.equal(offline.recoverable, true);

    const serverDown = classifyError(new TypeError('Failed to fetch'), { online: true });
    assert.equal(serverDown.type, ErrorType.SERVER_UNAVAILABLE);
    assert.equal(serverDown.type === ErrorType.INVALID_CREDENTIALS, false);

    const axiosStyle = classifyError({ isAxiosError: true, request: {}, message: 'Network Error' });
    assert.equal(axiosStyle.type, ErrorType.SERVER_UNAVAILABLE);
});

test('timeouts are distinguished from caller aborts and from offline', () => {
    assert.equal(classifyError(new Error('aborted'), { didTimeout: true, online: true }).type, ErrorType.TIMEOUT);
    assert.equal(classifyError({ code: 'ECONNABORTED', name: 'AxiosError' }, { online: true }).type, ErrorType.TIMEOUT);

    const aborted = classifyError({ name: 'AbortError' }, { abortedByCaller: true, online: true });
    assert.equal(aborted.type, ErrorType.ABORTED);
    assert.equal(aborted.silent, true);
    assert.equal(aborted.message, '');
});

test('rate limits expose Retry-After without exposing backend copy', () => {
    const limited = classifyError(
        { status: 429, data: { retryAfter: 7 }, message: 'Too many sign-in attempts. Please try again in a few minutes.' },
        { retryAfterMs: 0 }
    );
    // Body fallback is parsed by the API client; classification itself keeps
    // whatever validated delay it was given.
    assert.equal(limited.type, ErrorType.RATE_LIMITED);
    assert.equal(limited.message, ERROR_MESSAGES[ErrorType.RATE_LIMITED]);
    assert.equal(isRecoverable(limited.type), true);
    assert.equal(shouldRetryRequest(limited.type, { method: 'GET' }), false);
});

test('retry policy only replays transient failures on safe methods', () => {
    assert.equal(shouldRetryRequest(ErrorType.TIMEOUT, { method: 'GET' }), true);
    assert.equal(shouldRetryRequest(ErrorType.SERVER_UNAVAILABLE, { method: 'HEAD' }), true);
    assert.equal(shouldRetryRequest(ErrorType.TIMEOUT, { method: 'POST' }), false);
    assert.equal(shouldRetryRequest(ErrorType.TIMEOUT, { method: 'POST', allowBodyRetry: true }), true);
    assert.equal(shouldRetryRequest(ErrorType.OFFLINE, { method: 'GET' }), false);
    assert.equal(shouldRetryRequest(ErrorType.BAD_REQUEST, { method: 'GET' }), false);
    assert.equal(shouldRetryRequest(ErrorType.TIMEOUT, { method: 'GET', retryCount: 1, maxRetries: 1 }), false);
});

test('backoff is exponential and respects Retry-After', () => {
    assert.equal(getRetryDelayMs(0), 500);
    assert.equal(getRetryDelayMs(1), 1250);
    assert.equal(getRetryDelayMs(2), 3000);
    assert.equal(getRetryDelayMs(5, 9000), 9000);
    assert.equal(parseRetryAfter('3'), 3000);
    assert.equal(parseRetryAfter('-1'), 0);
    const expiry = Date.parse('Wed, 21 Oct 2015 07:28:00 GMT');
    assert.equal(parseRetryAfter('Wed, 21 Oct 2015 07:28:00 GMT', expiry - 5000), 5000);
});

test('unknown errors never surface their original text', () => {
    const weird = classifyError({ message: 'SECRET INTERNAL STACK TRACE at /srv/app/index.js:42' });
    assert.equal(weird.type, ErrorType.UNKNOWN);
    assert.equal(weird.message, ERROR_MESSAGES[ErrorType.UNKNOWN]);
    assert.ok(!weird.message.includes('SECRET'));
});
