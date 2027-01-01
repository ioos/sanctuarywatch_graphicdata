import { defineConfig, devices } from '@playwright/test';

/**
 * Pictures of the screens, compared with earlier ones (README.md, "Pictures").
 * Apart from playwright.config.ts, as they need something to compare with:
 *
 *  - On GitHub, the approved pictures in pictures/approved. Those are made on
 *    GitHub too, as each kind of computer draws text a little differently.
 *  - On any other computer, pictures of the version on main that
 *    scripts/compare-pictures.ts takes there first. It starts both runs.
 */
const github = !!process.env.GITHUB_ACTIONS;
if (!github && !process.env.GD_PICTURES) throw new Error('To compare pictures on your own computer: npm run test:pictures');

export default defineConfig({
  testDir: './pictures',
  outputDir: github ? './test-results' : './.cache/pictures/results',
  snapshotPathTemplate: `${github ? './pictures/approved' : './.cache/pictures/before'}/{projectName}/{arg}{ext}`,
  // Left out, a screen that has nothing to be compared with fails, and the report has its new picture.
  // Not so with 'none', which keeps no picture, nor with 'missing', which lets it pass.
  ...(process.env.GD_PICTURES === 'before' && { updateSnapshots: 'all' as const }),
  globalSetup: './fixtures/global-setup.ts',
  fullyParallel: false,
  forbidOnly: github,
  retries: 0,
  workers: process.env.PW_WORKERS ? Number(process.env.PW_WORKERS) : github ? 2 : 4,
  reporter: github
    ? [['github'], ['html', { open: 'never' }], ['./fixtures/new-pictures.ts']]
    : [['list'], ...(process.env.GD_PICTURES === 'before' ? [] : [['html', { open: 'never', outputFolder: './.cache/pictures/report' }] as const])],

  timeout: 120_000,
  expect: {
    timeout: 20_000,
    toHaveScreenshot: {
      stylePath: './pictures/picture.css',
      animations: 'disabled',
      // Strict, as the same computer draws the same page the same way. With Playwright's own
      // threshold of 0.2, white may turn into a clearly visible gray (#cccccc) unnoticed.
      threshold: 0.04,
      // Less than the smallest button, and more than a few pixels at the edge of a letter.
      maxDiffPixels: 100,
    },
  },

  use: {
    actionTimeout: 15_000,
    navigationTimeout: 45_000,
    trace: 'retain-on-failure',
  },

  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', testMatch: 'public.spec.ts', use: { ...devices['Pixel 7'] } },
  ],
});
