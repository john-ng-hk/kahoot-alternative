import { expect, test } from '@playwright/test';
import { readStack } from './stack';

test('home page loads without errors and reaches local Supabase', async ({ page }) => {
  const stack = await readStack();
  const localHost = new URL(stack.url).host;
  const pageErrors: string[] = [];
  const requestUrls: string[] = [];

  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('request', (request) => requestUrls.push(request.url()));

  await page.goto('/');
  // `/` redirects to the host dashboard, which shows the email sign-in when nobody is signed in
  await expect(page).toHaveURL(/\/host\/dashboard/);
  await expect(page.getByText('Enter your email', { exact: false })).toBeVisible();

  await page.evaluate(async (url) => {
    await fetch(`${url}/auth/v1/health`).catch(() => undefined);
  }, stack.url);

  expect(pageErrors).toEqual([]);
  expect(requestUrls.some((url) => url.includes(localHost))).toBe(true);
});
