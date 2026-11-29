import { test, expect } from '@playwright/test';

test('boot screen shows a live indeterminate progress bar while the mission loads', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'mock-jwt-token');
    localStorage.setItem('tux_token', 'mock-jwt-token');
    localStorage.setItem('tux_user', JSON.stringify({
      id: 1, name: 'Test User', displayName: 'Test User',
      email: 'test@example.com', level: 1, xp: 0,
    }));
    localStorage.setItem('tux-theme', 'dark');
  });

  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, user: { id: 1, name: 'Test User', displayName: 'Test User', email: 'test@example.com', level: 1, xp: 0 } }) })
  );
  await page.route('**/api/user/settings', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, settings: { terminalFontSize: 14 } }) })
  );
  await page.route('**/api/dashboard', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, user: { id: 1, level: 1, xp: 0 }, streak: { current: 0 }, worlds: [] }) })
  );
  // Hold the mission request open so the boot screen stays visible.
  await page.route('**/api/missions/41', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 6000));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, mission: { id: 41, title: 'ps and top' } }) });
  });

  await page.goto('http://localhost:5173/missions/41', { waitUntil: 'domcontentloaded' });

  const bar = page.getByRole('progressbar', { name: 'Machine Boot Progress' });
  await expect(bar).toBeVisible({ timeout: 15000 });
  await expect(bar).toHaveAttribute('aria-busy', 'true');

  const fill = bar.locator('div').first();
  const first = await fill.evaluate((el) => getComputedStyle(el).transform);
  await page.waitForTimeout(400);
  const second = await fill.evaluate((el) => getComputedStyle(el).transform);
  expect(second).not.toBe(first);

  await page.screenshot({ path: 'C:/Users/madha/AppData/Local/Temp/opencode/boot-loading.png' });
});

test('missing mission shows a recoverable error with retry', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('token', 'mock-jwt-token');
    localStorage.setItem('tux_token', 'mock-jwt-token');
    localStorage.setItem('tux_user', JSON.stringify({
      id: 1, name: 'Test User', displayName: 'Test User',
      email: 'test@example.com', level: 1, xp: 0,
    }));
    localStorage.setItem('tux-theme', 'dark');
  });

  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, user: { id: 1, name: 'Test User', displayName: 'Test User', email: 'test@example.com', level: 1, xp: 0 } }) })
  );
  await page.route('**/api/user/settings', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, settings: { terminalFontSize: 14 } }) })
  );
  await page.route('**/api/dashboard', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, user: { id: 1, level: 1, xp: 0 }, streak: { current: 0 }, worlds: [] }) })
  );
  await page.route('**/api/missions/41', (route) =>
    route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ success: false, error: 'Mission not found' }) })
  );

  await page.goto('http://localhost:5173/missions/41', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { name: 'Mission Not Found' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: 'Retry loading mission' })).toBeVisible();
  await expect(page.getByText('Mission not found', { exact: true })).toBeVisible();
});
