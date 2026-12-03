import { defineConfig, devices, firefox } from '@playwright/test';

const PORT = 5190;
const SITE_PORT = PORT + 3;
// e2e/site.spec.ts reads where the website is served from this.
process.env.LEVIT_SITE_URL = `http://localhost:${SITE_PORT}/levit/`;

// On a Mac, outside CI, Firefox starts through a script that works around
// macOS 27 keeping it from its app-data folder (see the script).
const localMac = process.platform === 'darwin' && !process.env.CI;
if (localMac) process.env.LEVIT_FIREFOX = firefox.executablePath();
const firefoxLaunch = localMac ? { launchOptions: { executablePath: 'scripts/firefox-macos.sh' } } : {};

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    // The installed Google Chrome, so Chrome needs no separate download.
    { name: 'chromium', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], ...firefoxLaunch } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: [
    {
      command: `npx vite --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}/e2e/fixture.html`,
      reuseExistingServer: !process.env.CI,
    },
    // The website (site/), for e2e/site.spec.ts.
    {
      command: `npx vite --config site/vite.config.ts --port ${SITE_PORT} --strictPort`,
      url: process.env.LEVIT_SITE_URL,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
