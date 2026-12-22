import { defineConfig, devices } from '@playwright/test';

// Set CHROMIUM_PATH to use a browser that is already installed.
const executablePath = process.env.CHROMIUM_PATH;
const url = 'http://localhost:4173/mech-game/';

export default defineConfig({
  testDir: 'tests/browser',
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: url, ...(executablePath ? { launchOptions: { executablePath } } : {}) },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: { command: 'npm run preview -- --port 4173 --strictPort', url, reuseExistingServer: !process.env.CI },
});
