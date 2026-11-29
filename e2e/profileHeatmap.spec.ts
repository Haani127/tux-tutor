import { test, expect } from '@playwright/test';

const user = {
  id: 1,
  name: 'Heatmap Tester',
  displayName: 'Heatmap Tester',
  username: 'heatmaptester',
  email: 'heatmap@example.com',
  level: 2,
  xp: 180,
};

const activity = [
  { date: '2026-11-20', xp: 60 },
  { date: '2026-11-25', xp: 120 },
];

test('profile consistency heatmap renders from live activity data after a refresh', async ({ page }) => {
  await page.addInitScript((u) => {
    localStorage.setItem('token', 'mock-jwt-token');
    localStorage.setItem('tux_token', 'mock-jwt-token');
    localStorage.setItem('tux_user', JSON.stringify(u));
    localStorage.setItem('tux-theme', 'dark');
  }, user);

  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, user }) })
  );
  await page.route('**/api/dashboard', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      success: true,
      user,
      streak: { current: 2, best: 4, activeToday: true },
      stats: { missionsCompleted: 2, missionsTotal: 8 },
      worlds: [],
      leaderboard: [],
      leaderboardRank: 11,
      dailyMission: null,
    }) })
  );
  await page.route('**/api/user/settings', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, settings: { profileIsPublic: true } }) })
  );
  await page.route('**/api/user/activity', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, activity }) })
  );

  const assertHeatmap = async () => {
    await expect(page.getByRole('heading', { name: 'A year in motion' })).toBeVisible();
    await expect(page.getByText('XP earned')).toBeVisible();
    const activeCells = page.locator('span[data-level="1"], span[data-level="2"], span[data-level="3"]');
    await expect(activeCells.first()).toBeVisible({ timeout: 15000 });
    expect(await activeCells.count()).toBeGreaterThan(0);
    await expect(page.getByText('Your first study day will appear here.')).toHaveCount(0);
  };

  await page.goto('http://localhost:5173/profile', { waitUntil: 'domcontentloaded' });
  await assertHeatmap();

  // Hard refresh — the section must still render from the real activity data.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await assertHeatmap();
});
