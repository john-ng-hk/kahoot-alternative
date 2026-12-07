import { defineConfig } from '@playwright/test';
import { assertLocal, readStackSync } from './e2e/stack';

const stack = readStackSync();
assertLocal(stack.url);

export default defineConfig({
    globalSetup: './e2e/global-setup.ts',
    testDir: 'e2e',
    timeout: 180_000,
    workers: 1,
    projects: [
      {
        name: 'host',
        testMatch: ['**/host-*.spec.ts', '**/game-*.spec.ts', '**/lobby.spec.ts'],
        use: {
          baseURL: 'http://localhost:3000',
          storageState: 'e2e/.auth/host.json',
        },
      },
      {
        name: 'public',
        testMatch: '**/smoke.spec.ts',
        use: {
          baseURL: 'http://localhost:3000',
        },
      },
    ],
    webServer: {
      command: 'npm run build && npm start',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: stack.url,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: stack.anonKey,
      },
      url: 'http://localhost:3000',
      reuseExistingServer: false,
      timeout: 300_000,
    },
});
