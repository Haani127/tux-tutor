import { test, expect } from '@playwright/test';

test('stale session redirects to login with notice and no console noise', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });

  await page.addInitScript(() => {
    localStorage.setItem('token', 'expired-token');
    localStorage.setItem('tux_token', 'expired-token');
    localStorage.setItem('tux_user', JSON.stringify({
      id: 'u1', name: 'Test User', email: 'test@example.com', level: 5, xp: 1200,
    }));
  });

  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: 'Authentication session expired. Please sign in again.' }) })
  );
  await page.route('**/api/user/settings', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: 'Authentication session expired. Please sign in again.' }) })
  );
  await page.route('**/api/dashboard', (route) =>
    route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, error: 'Authentication session expired. Please sign in again.' }) })
  );

  await page.goto('http://localhost:5173/settings', { waitUntil: 'domcontentloaded' });

  await expect(page).toHaveURL(/\/login$/, { timeout: 15000 });
  await expect(page.getByText('Authentication session expired. Please sign in again.')).toBeVisible();

  const token = await page.evaluate(() => localStorage.getItem('token'));
  expect(token).toBeNull();

  expect(errors.filter((e) => e.includes('Failed to refresh progress'))).toHaveLength(0);
});
