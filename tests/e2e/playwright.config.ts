import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/** GD_BROWSER=webkit tests the public pages in the engine of Safari, which all iPhones and iPads use. */
const webkit = process.env.GD_BROWSER === 'webkit';
/** GD_BROWSER=firefox tests them in Firefox, on a computer only: Playwright can't imitate a phone in it. */
const firefox = process.env.GD_BROWSER === 'firefox';

/**
 * On a Mac, Firefox only starts if it can make a folder in the Library of its user,
 * which can fail ("Could not find profile folder"). So it gets a Library of its own.
 */
function firefoxHome(): Record<string, string> {
  if (process.platform !== 'darwin') return {};
  const home = path.join(import.meta.dirname, '.cache', 'firefox-home');
  fs.mkdirSync(path.join(home, 'Library', 'Application Support'), { recursive: true });
  return { CFFIXED_USER_HOME: home };
}
/** GD_TOUCH=1 tests the public pages on a computer with a touchscreen, which is also what current iPads say they are. */
const touch = !!process.env.GD_TOUCH;

/**
 * Playwright config for the Graphic Data plugin/theme.
 *
 *  - Global setup builds the test site if there is none yet, which takes a few
 *    minutes (fixtures/golden-site.ts). Each spec file then gets its own copy.
 *  - Spec files run in parallel. Each worker runs a WordPress server and a
 *    browser, so more workers than this slow each other down.
 *  - Nothing is retried: a test that only passes the second time is a problem
 *    to fix.
 */
export default defineConfig({
  testDir: './specs',
  testIgnore: [
    // Updates from older versions take long, and what they test seldom changes.
    ...(process.env.GD_FULL ? [] : ['**/updates/night/**']),
    // These count what MySQL reads (fixtures/mysql.ts).
    ...(process.env.GD_DB === 'mysql' ? [] : ['**/database/**']),
  ],
  globalSetup: './fixtures/global-setup.ts',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.PW_WORKERS ? Number(process.env.PW_WORKERS) : process.env.CI ? 2 : 3,
  reporter: [[process.env.CI ? 'github' : 'list'], ['html', { open: 'never' }], ['./fixtures/run-notes.ts']],
  // run-notes.ts does this, with a list of the files that may be slow.
  reportSlowTests: null,

  // Per-test timeout. Individual assertions can still be faster.
  timeout: 120_000,
  expect: {
    timeout: 20_000,
  },

  use: {
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  // A scene's layout depends on touch and the user agent, not on the width of
  // the window (TEST-PLAN.md, section 3), so phones and tablets are emulated.
  projects: touch ? [
    {
      name: 'touch',
      testDir: './specs/frontend',
      // The window of an iPad Air on its side.
      use: { ...devices[webkit ? 'Desktop Safari' : 'Desktop Chrome'], viewport: { width: 1180, height: 820 }, hasTouch: true },
    },
  ] : firefox ? [
    {
      name: 'desktop',
      testDir: './specs/frontend',
      use: {
        ...devices['Desktop Firefox'],
        viewport: { width: 1440, height: 900 },
        launchOptions: { env: { ...(process.env as Record<string, string>), ...firefoxHome() } },
      },
    },
  ] : [
    {
      name: 'desktop',
      ...(webkit && { testDir: './specs/frontend' }),
      use: { ...devices[webkit ? 'Desktop Safari' : 'Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'phone',
      testDir: './specs/frontend',
      use: { ...devices[webkit ? 'iPhone 15' : 'Pixel 7'] },
    },
    {
      name: 'tablet',
      testDir: './specs/frontend',
      // iPads use WebKit; without GD_BROWSER only their screen, touch and user agent are emulated.
      use: { ...devices['iPad Mini'], defaultBrowserType: webkit ? 'webkit' : 'chromium' },
    },
  ],
});
