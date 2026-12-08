const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-at-least-32-characters-long-1234';
process.env.FRONTEND_URL = 'https://proud-ocean-0820dbb00.5.azurestaticapps.net';

const prisma = require('./db');
const app = require('./server');
const { JWT_SECRET } = require('./src/config/env');

let server;
let baseUrl;

function request(path, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(`${baseUrl}${path}`, { method, headers }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(body); } catch { /* non-JSON */ }
        resolve({ status: res.statusCode, headers: res.headers, body, json });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

describe('Backend production readiness smoke tests', () => {
  const originalQueryRaw = prisma.$queryRaw;
  const originalFindUnique = prisma.user.findUnique;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    prisma.$queryRaw = originalQueryRaw;
    prisma.user.findUnique = originalFindUnique;
    await new Promise((resolve) => server.close(resolve));
  });

  it('GET /api/health/live returns 200 without accessing Prisma', async () => {
    let queryCalled = false;
    prisma.$queryRaw = async () => {
      queryCalled = true;
      throw new Error('Prisma should not be called by /api/health/live');
    };
    const res = await request('/api/health/live');
    assert.equal(res.status, 200);
    assert.equal(res.json?.status, 'ok');
    assert.equal(typeof res.json?.message, 'string');
    assert.equal(queryCalled, false);
  });

  it('GET /api/health returns 200 when database query succeeds', async () => {
    prisma.$queryRaw = async () => [{ '?column?': 1 }];
    const res = await request('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.json?.status, 'ok');
  });

  it('GET /api/health returns 500 without leaking DB details when database fails', async () => {
    prisma.$queryRaw = async () => { throw new Error('ECONNREFUSED secret-host:5432'); };
    const res = await request('/api/health');
    assert.equal(res.status, 500);
    assert.equal(res.json?.status, 'error');
    assert.equal(res.json?.message, 'Database connection failed');
    assert.equal(res.body.includes('secret-host'), false);
  });

  it('Protected routes reject missing or invalid JWTs with 401', async () => {
    const protectedPaths = [
      '/api/auth/me',
      '/api/user/settings',
      '/api/missions/1',
      '/api/dashboard',
      '/api/leaderboard',
      '/api/admin/analytics',
    ];

    for (const path of protectedPaths) {
      const noToken = await request(path);
      assert.equal(noToken.status, 401, `${path} should reject missing token`);

      const badToken = await request(path, {
        headers: { Authorization: 'Bearer invalid.jwt.token' },
      });
      assert.equal(badToken.status, 401, `${path} should reject invalid token`);
    }
  });

  it('GET /api/admin/analytics rejects non-admin USER role with 403', async () => {
    prisma.user.findUnique = async () => ({ password: null, role: 'USER' });
    const token = jwt.sign({ id: 1, pv: 'oauth' }, JWT_SECRET, { expiresIn: '5m' });

    const res = await request('/api/admin/analytics', {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(res.status, 403);
    assert.equal(res.json?.success, false);
  });

  it('CORS preflight allows DELETE from production frontend and blocks unknown origins', async () => {
    const allowed = await request('/api/user/account', {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://proud-ocean-0820dbb00.5.azurestaticapps.net',
        'Access-Control-Request-Method': 'DELETE',
      },
    });
    assert.equal(allowed.status, 204);
    assert.equal(
      allowed.headers['access-control-allow-origin'],
      'https://proud-ocean-0820dbb00.5.azurestaticapps.net'
    );
    assert.match(allowed.headers['access-control-allow-methods'] || '', /\bDELETE\b/);

    const blocked = await request('/api/user/account', {
      method: 'GET',
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(blocked.status, 403);
  });
});
