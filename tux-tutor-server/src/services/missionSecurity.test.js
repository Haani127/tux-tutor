const test = require('node:test');
const assert = require('node:assert/strict');
const {
  getCompletionRejection,
  noncesMatch,
  shouldFlagSuspiciousCompletions,
} = require('./missionSecurity');

test('flags a user after three rejected completion attempts', () => {
  assert.equal(shouldFlagSuspiciousCompletions(0), false);
  assert.equal(shouldFlagSuspiciousCompletions(2), false);
  assert.equal(shouldFlagSuspiciousCompletions(3), true);
  assert.equal(shouldFlagSuspiciousCompletions(4), true);
});

test('treats invalid counters as below the flag threshold', () => {
  assert.equal(shouldFlagSuspiciousCompletions(undefined), false);
  assert.equal(shouldFlagSuspiciousCompletions('nope'), false);
});

test('accepts only a matching session nonce and an elapsed server duration', () => {
  assert.equal(noncesMatch('ab12cd34', 'ab12cd34'), true);
  assert.equal(noncesMatch('ab12cd34', 'ab12cd35'), false);
  assert.equal(noncesMatch('ab12cd34', 'short'), false);

  assert.deepEqual(getCompletionRejection({
    startedAt: new Date(), storedNonce: 'ab12cd34', presentedNonce: 'ab12cd34',
    elapsedSeconds: 3, minSeconds: 3,
  }), null);
});

test('classifies missing sessions, invalid proofs, and too-fast attempts', () => {
  const valid = { startedAt: new Date(), storedNonce: 'ab12cd34', presentedNonce: 'ab12cd34', elapsedSeconds: 1, minSeconds: 3 };
  assert.equal(getCompletionRejection({ ...valid, startedAt: null }).reason, 'missing_session');
  assert.equal(getCompletionRejection({ ...valid, presentedNonce: 'forged' }).reason, 'invalid_nonce');
  assert.equal(getCompletionRejection(valid).reason, 'too_fast');
});
