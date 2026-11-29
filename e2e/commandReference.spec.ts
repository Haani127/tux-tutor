import { test, expect } from '@playwright/test';

const user = {
  id: 1,
  name: 'Command Tester',
  displayName: 'Command Tester',
  username: 'commandtester',
  email: 'commands@example.com',
  level: 3,
  xp: 420,
};

const dashboard = {
  success: true,
  user,
  streak: { current: 3, best: 5, activeToday: true },
  stats: { missionsCompleted: 1, missionsTotal: 8 },
  worlds: [
    {
      id: 1,
      name: 'Linux Basics',
      orderIndex: 1,
      unlocked: true,
      missions: [
        { id: 41, title: 'Explore Your Terminal: pwd & ls', command: 'pwd > where.txt', status: 'completed', xpReward: 50 },
        { id: 42, title: 'Search with grep', command: 'grep -i "error" app.log', status: 'current', xpReward: 60 },
      ],
      boss: null,
    },
  ],
  leaderboard: [],
  leaderboardRank: 9,
};

test('command reference searches, filters by category and shows curriculum-linked details', async ({ page }) => {
  await page.addInitScript((u) => {
    localStorage.setItem('token', 'mock-jwt-token');
    localStorage.setItem('tux_token', 'mock-jwt-token');
    localStorage.setItem('tux_user', JSON.stringify(u));
    localStorage.setItem('tux-theme', 'dark');
  }, user);

  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, user }) })
  );
  await page.route('**/api/user/settings', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, settings: { terminalFontSize: 14 } }) })
  );
  await page.route('**/api/dashboard', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dashboard) })
  );

  await page.goto('http://localhost:5173/commands', { waitUntil: 'domcontentloaded' });

  await expect(page.getByRole('heading', { name: 'Linux command reference' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Commands' })).toBeVisible();
  await expect(page.getByTestId('command-count')).toContainText('commands');

  // Search by command name; the detail pane follows the first result.
  const search = page.getByTestId('command-search');
  await search.fill('grep');
  await expect(page.getByTestId('command-count')).toContainText('command');
  await expect(page.getByTestId('command-item-grep')).toBeVisible();
  await expect(page.getByTestId('command-item-pwd')).toHaveCount(0);
  const detail = page.getByTestId('command-detail');
  await expect(detail).toContainText('grep');
  await expect(detail).toContainText('Commonly used flags');
  await expect(detail).toContainText('ignore letter case');
  await expect(detail).toContainText('Real-world use cases');
  await expect(detail.getByTestId('related-missions').getByRole('link', { name: /Search with grep/ })).toHaveAttribute('href', '/missions/42');

  // Search by keyword/topic, not just name.
  await search.fill('permissions execute');
  await expect(page.getByTestId('command-item-chmod')).toBeVisible();
  await expect(page.getByTestId('command-item-pwd')).toHaveCount(0);

  // Clear + category browsing.
  await page.getByRole('button', { name: 'Clear search' }).click();
  await page.getByRole('tab', { name: 'Permissions' }).click();
  await expect(page.getByTestId('command-item-chmod')).toBeVisible();
  await expect(page.getByTestId('command-item-sudo')).toBeVisible();
  await expect(page.getByTestId('command-item-grep')).toHaveCount(0);

  // Empty state and reset.
  await search.fill('zzzznotacommand');
  await expect(page.getByText('No commands match')).toBeVisible();
  await page.getByRole('button', { name: 'Show all commands' }).click();
  await expect(page.getByTestId('command-item-pwd')).toBeVisible();
  await expect(page.getByRole('tab', { name: 'All commands' })).toHaveAttribute('aria-selected', 'true');
});
