import { expect, test } from '@playwright/test';

test('saved host session opens the quiz dashboard', async ({ page }) => {
  await page.goto('/host/dashboard');

  await expect(page.getByRole('heading', { name: 'Quiz sets' })).toBeVisible();
  await expect(page.getByText('Enter your email', { exact: false })).toHaveCount(0);
});
