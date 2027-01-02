import { expect, type Page } from '@playwright/test';

/** The import on the Content Transfer screen, as a user goes through it. */

/** Upload a package and wait for the dry run (or the error). */
export async function checkPackage(page: Page, file: string | { name: string; mimeType: string; buffer: Buffer }) {
    await page.setInputFiles('#graphic-data-transfer-import-file', file);
    await page.click('#graphic-data-transfer-import-check');
    const output = page.locator('#graphic-data-transfer-import-output');
    await output
        .locator('button.button-primary, .notice-error')
        .first()
        .waitFor({ timeout: 120_000 });
    return output;
}

/** Run the checked import and wait for the standalone HTML build. */
export async function runImport(page: Page) {
    const output = page.locator('#graphic-data-transfer-import-output');
    await output.locator('button.button-primary').click();
    await output.locator('.notice-success').first().waitFor({ timeout: 300_000 });
    // Building many figures takes as long as the computer needs, so this gives
    // up when it stops getting further rather than after a fixed time.
    const built = output.getByText(/Standalone HTML built for \d+ Figures?\./);
    const progress = () => page.locator('#graphic-data-transfer-import-progress').evaluate((bar: HTMLProgressElement) => `${bar.value} of ${bar.max}`);
    let last = await progress();
    for (let changed = Date.now(); !(await built.isVisible()); await page.waitForTimeout(500)) {
        const now = await progress();
        if (now !== last) changed = Date.now();
        last = now;
        if (Date.now() - changed > 120_000) throw new Error(`Building the standalone HTML stopped at ${now}.`);
    }
    await expect(output.getByText(/could not be built/)).toHaveCount(0);
    return output;
}
