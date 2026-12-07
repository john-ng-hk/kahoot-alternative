import { chromium, type FullConfig } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { readStack } from './stack';
import { latestCode } from './mail';

export const HOST_EMAIL = `e2e-host-${Date.now()}@example.test`;

export default async function globalSetup(_config: FullConfig): Promise<void> {
  const stack = await readStack();
  const baseURL = 'http://localhost:3000';
  const authDirectory = 'e2e/.auth';
  const storageStatePath = `${authDirectory}/host.json`;
  const browser = await chromium.launch();

  process.env.E2E_HOST_EMAIL = HOST_EMAIL;

  try {
    const page = await browser.newPage();
    await page.goto(`${baseURL}/host/dashboard`);
    await page.getByLabel('Email').fill(HOST_EMAIL);

    const sentAt = Date.now();
    await page.getByRole('button', { name: 'Send sign-in link' }).click();
    const code = await latestCode(stack.mailApi, HOST_EMAIL, sentAt);

    await page.getByLabel('Code').fill(code);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('heading', { name: 'Quiz sets' }).waitFor({ state: 'visible' });

    await mkdir(authDirectory, { recursive: true });
    await page.context().storageState({ path: storageStatePath });
  } finally {
    await browser.close();
  }
}
