import { test, expect } from '@playwright/test';

test('boss challenges page shows a skeleton layout while loading', async ({ page }) => {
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
  await page.route('**/api/dashboard', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 4000));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, user: { id: 1, level: 1, xp: 0 }, streak: { current: 0 }, worlds: [] }) });
  });

  await page.goto('http://localhost:5173/bosses', { waitUntil: 'domcontentloaded' });

  const status = page.locator('div[aria-busy="true"]');
  await expect(status).toBeVisible({ timeout: 15000 });
  await expect(status).toHaveAttribute('aria-busy', 'true');
  await expect(status).toHaveAttribute('aria-label', /Loading your boss challenges/);

  // Skeleton uses the real card structure: 3 cards, each with a 3-item
  // mission list, matching the actual boss grid layout and dimensions.
  const skeletonCards = status.locator('article[data-state="loading"]');
  await expect(skeletonCards).toHaveCount(3);
  await expect(skeletonCards.first().locator('ul li')).toHaveCount(3);

  // Page heading stays rendered (not duplicated by the skeleton).
  await expect(page.getByRole('heading', { name: 'Boss challenges' })).toBeVisible();

  // Once the dashboard resolves, the skeleton is replaced by content.
  await expect(status).not.toBeVisible({ timeout: 15000 });
});
