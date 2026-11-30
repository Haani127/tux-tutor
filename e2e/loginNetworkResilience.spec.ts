import { test, expect } from '@playwright/test';

/**
 * Focused E2E coverage for the login network lifecycle. Pure classification
 * and retry/timeout mechanics are covered faster in `src/utils/*.test.js`;
 * these specs verify user-visible behaviour only.
 */

async function openLoginWithPassword(page: import('@playwright/test').Page) {
  await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded' });
  await page.locator('#login-email').fill('learner@example.com');
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.locator('#login-password')).toBeVisible();
  await page.locator('#login-password').fill('correct horse battery staple');
}

test.beforeEach(async ({ page }) => {
  // Keep the signed-in landing quiet; these tests only assert the login form.
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, user: { id: 'u1', name: 'Test User', email: 'learner@example.com' } }),
    })
  );
  await page.route('**/api/user/settings', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, settings: {} }) })
  );
  await page.route('**/api/dashboard', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        user: { id: 'u1', name: 'Test User', level: 1, xp: 0, xpToNext: 500 },
        streak: { current: 0, best: 0, activeToday: false },
        stats: { missionsCompleted: 0, missionsTotal: 6, totalXp: 0 },
        worlds: [],
      }),
    })
  );
});

test('rapid double submit produces a single authentication request', async ({ page }) => {
  let loginRequests = 0;
  await page.route('**/api/auth/login', async (route) => {
    loginRequests += 1;
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        token: 'mock-token',
        user: { id: 'u1', name: 'Test User', email: 'learner@example.com' },
      }),
    });
  });

  await openLoginWithPassword(page);
  // Stable selector: the accessible name changes to "Signing in..." on submit.
  const signIn = page.locator('form.apple-form-body button[type="submit"]');
  await Promise.all([
    signIn.click({ force: true }),
    signIn.click({ force: true }).catch(() => {}),
  ]);

  await expect(signIn).toContainText('Signing in...');
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 10000 });
  expect(loginRequests).toBe(1);
});

test('offline login shows a friendly message and keeps entered details', async ({ page, context }) => {
  await openLoginWithPassword(page);
  await context.setOffline(true);

  await page.getByRole('button', { name: 'Sign In', exact: true }).click();

  await expect(page.getByRole('alert')).toContainText("You're offline. Check your internet connection and try again.");
  await expect(page.locator('#login-email')).toHaveValue('learner@example.com');
  await expect(page.locator('#login-password')).toHaveValue('correct horse battery staple');
  await expect(page.getByRole('button', { name: /Retry signing in/ })).toBeVisible();
  await context.setOffline(false);
});

test('invalid credentials show one friendly inline message, never backend copy', async ({ page }) => {
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ success: false, error: 'Incorrect password. Please check your credentials and try again.' }),
    })
  );

  await openLoginWithPassword(page);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();

  await expect(page.getByRole('alert')).toContainText('Incorrect email or password. Please check your details.');
  await expect(page.getByRole('alert')).not.toContainText('Please check your credentials and try again');
  await expect(page.getByRole('button', { name: /Retry signing in/ })).toHaveCount(0);
  await expect(page.locator('#login-password')).toHaveValue('correct horse battery staple');
});

test('server errors and rate limits produce distinct actionable messages', async ({ page }) => {
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ success: false, error: 'An unexpected error occurred during login. Please try again.' }),
    })
  );

  await openLoginWithPassword(page);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Something went wrong on our end. Please try again later.');
  await expect(page.getByRole('alert')).not.toContainText('unexpected error');

  await page.route('**/api/auth/login', (route) =>
    route.fulfill({
      status: 429,
      contentType: 'application/json',
      headers: { 'Retry-After': '2' },
      body: JSON.stringify({ success: false, error: 'Too many sign-in attempts. Please try again in a few minutes.' }),
    })
  );
  await page.getByRole('button', { name: /Retry signing in/ }).click();
  await expect(page.getByRole('alert')).toContainText('Too many attempts. Please wait a moment before trying again.');
  await expect(page.getByRole('button', { name: /Retry in \d+s/ })).toBeVisible();
});

test('a stalled login eventually shows the timeout message instead of an auth failure', async ({ page }) => {
  await page.route('**/api/auth/login', () => {
    // Intentionally never resolve — simulates a request stalled in transit.
  });

  await openLoginWithPassword(page);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();

  await expect(page.getByRole('alert')).toContainText(
    'Your connection is taking longer than expected. Please try again.',
    { timeout: 25_000 }
  );
  await expect(page.locator('#login-password')).toHaveValue('correct horse battery staple');
});
