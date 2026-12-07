const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const { resolveFrontendUrl } = require('./env');

const ENV_MODULE_PATH = path.resolve(__dirname, './env.js');

function loadEnvInSubprocess(extraEnv) {
  return spawnSync(
    process.execPath,
    ['-e', `const e = require(${JSON.stringify(ENV_MODULE_PATH)}); console.log(e.FRONTEND_URL);`],
    {
      env: {
        PATH: process.env.PATH,
        JWT_SECRET: 'test-secret-at-least-32-characters-long-1234',
        ...extraEnv,
      },
      encoding: 'utf8',
    }
  );
}

describe('env FRONTEND_URL validation', () => {
  it('defaults to http://localhost:5173 in development/test when omitted', () => {
    assert.equal(resolveFrontendUrl(undefined, false), 'http://localhost:5173');
    assert.equal(resolveFrontendUrl('   ', false), 'http://localhost:5173');
  });

  it('normalizes trailing slashes for valid http(s) URLs', () => {
    assert.equal(
      resolveFrontendUrl('https://proud-ocean-0820dbb00.5.azurestaticapps.net/', true),
      'https://proud-ocean-0820dbb00.5.azurestaticapps.net'
    );
  });

  it('throws in production when FRONTEND_URL is missing or empty', () => {
    assert.throws(() => resolveFrontendUrl(undefined, true), /FRONTEND_URL must be set/);
    assert.throws(() => resolveFrontendUrl('', true), /FRONTEND_URL must be set/);
  });

  it('throws when FRONTEND_URL is malformed or uses a non-http(s) protocol', () => {
    assert.throws(() => resolveFrontendUrl('not-a-url', true), /not a valid URL/);
    assert.throws(() => resolveFrontendUrl('ftp://example.com', true), /must use http or https/);
  });

  it('fails fast on module load in production when FRONTEND_URL is empty or invalid', () => {
    const emptyRes = loadEnvInSubprocess({ NODE_ENV: 'production', FRONTEND_URL: '' });
    assert.notEqual(emptyRes.status, 0);
    assert.match(emptyRes.stderr, /FRONTEND_URL must be set/);

    const badRes = loadEnvInSubprocess({ NODE_ENV: 'production', FRONTEND_URL: 'invalid-url' });
    assert.notEqual(badRes.status, 0);
    assert.match(badRes.stderr, /not a valid URL/);

    const validRes = loadEnvInSubprocess({
      NODE_ENV: 'production',
      FRONTEND_URL: 'https://proud-ocean-0820dbb00.5.azurestaticapps.net/',
    });
    assert.equal(validRes.status, 0);
    const lastLine = validRes.stdout.trim().split(/\r?\n/).pop();
    assert.equal(lastLine, 'https://proud-ocean-0820dbb00.5.azurestaticapps.net');
  });
});
