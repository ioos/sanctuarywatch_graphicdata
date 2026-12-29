import { generateKeyPairSync } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';
import { answerRequests, takeRequests, type Answer } from '../../fixtures/server-requests';

/** Graphic Data → Site Analytics (TL-05), with Google's answers stubbed. The key is made here and opens nothing. */

test.describe.configure({ mode: 'serial' });

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const EMAIL = 'reports@example-project.iam.gserviceaccount.com';
const keyFile = (content: unknown) => ({ name: 'key.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(content)) });
const KEY = keyFile({ type: 'service_account', client_email: EMAIL, private_key: privateKey });

const TOKEN: Answer = { url: '#^https://oauth2\\.googleapis\\.com/token$#', body: { access_token: 'secret-token', expires_in: 3600 } };
const METADATA: Answer = { url: '#/properties/123456/metadata$#', body: { dimensions: ['sceneID', 'figureID', 'modalID'].map((name) => ({ apiName: `customEvent:${name}` })) } };
const REPORT = '#/properties/123456:runReport$#';

const open = (page: Page) => page.goto('/wp-admin/admin.php?page=graphic-data-site-analytics');
const notice = (page: Page) => page.locator('.gd-analytics').locator('> .notice-success, > .notice-error');

test('without a connection, it explains the setup and shows no reports', async ({ adminPage: page }) => {
    await open(page);
    await expect(page.getByRole('heading', { name: 'Connect a GA4 property' })).toBeVisible();
    await page.locator('#gd-generate').click();
    await expect(page.locator('#gd-status')).toHaveText('Save your property and service-account connection first.');
    await expect(page.locator('#gd-results')).toBeHidden();
    await page.locator('#gd-test').click();
    await expect(page.locator('#gd-test-result')).toHaveText('Save a GA4 Property ID and service-account JSON key first.');
});
test.beforeEach(({ allowConsoleErrors }) => allowConsoleErrors([/status of 400/])); // How the page's requests say no.

test('refuses wrong settings and files that are not a key', async ({ adminPage: page, php }) => {
    const save = async (values: Record<string, string>, file?: typeof KEY) => {
        await open(page);
        for (const [field, value] of Object.entries(values)) await page.locator(`#gd-${field}`).fill(value);
        if (file) await page.locator('#gd-credential').setInputFiles(file);
        await page.locator('.gd-connection form').evaluate((form: HTMLFormElement) => (form.noValidate = true));
        await page.getByRole('button', { name: 'Save connection' }).click();
        await expect(notice(page)).toHaveClass(/notice-error/);
        return notice(page);
    };
    await expect(await save({ property: 'G-ABC123' }, KEY)).toContainText('Enter the numeric GA4 Property ID');
    await expect(await save({ property: '123456', hostname: 'https://example.org/' }, KEY)).toContainText('Enter one hostname');
    await expect(await save({ property: '123456', 'scene-dimension': 'scene id' }, KEY)).toContainText('Custom dimension parameter names');
    await expect(await save({ property: '123456' }, keyFile({ api_key: 'x' }))).toContainText('Choose a Google service-account JSON key file');
    await expect(await save({ property: '123456' }, keyFile({ type: 'service_account', client_email: EMAIL, private_key: 'nonsense' }))).toContainText('valid RSA');
    await expect(await save({ property: '123456' })).toContainText('Choose a service-account JSON key file');
    expect(await php(`return get_option('graphic_data_site_analytics', 'none');`)).toBe('none');
});

test('saves a connection, and never shows the key again', async ({ adminPage: page, php }) => {
    await open(page);
    await page.locator('#gd-property').fill('123456');
    await page.locator('#gd-hostname').fill('Example.org');
    await page.locator('#gd-credential').setInputFiles(KEY);
    await page.getByRole('button', { name: 'Save connection' }).click();
    await expect(notice(page)).toContainText('Connection settings saved.');
    await expect(page.locator('#gd-hostname')).toHaveValue('example.org');
    const secret = privateKey.split('\n')[3];
    const html = await page.content();
    expect(html).toContain(EMAIL);
    expect(html).not.toContain(secret);
    expect(html).not.toContain('PRIVATE KEY');
    const saved: Record<string, string> = await php(`return get_option('graphic_data_site_analytics');`);
    expect(JSON.stringify(saved)).not.toContain(secret);
    expect(html).not.toContain(saved.credential);
    // Saving again without a file keeps the key.
    await page.locator('.gd-panel summary').first().click();
    await page.getByRole('button', { name: 'Save connection' }).click();
    await expect(notice(page)).toContainText('Connection settings saved.');
    expect((await php(`return get_option('graphic_data_site_analytics');`)).credential).toBe(saved.credential);
});

test('Test connection tells what works and what is missing', async ({ adminPage: page, php }) => {
    const total: Answer = { url: REPORT, body: { rowCount: 1, rows: [{ metricValues: [{ value: '1234' }] }] } };
    const result = async (answers: Answer[]) => {
        await answerRequests(php, answers);
        await php(`global $wpdb; $wpdb->query("DELETE FROM $wpdb->options WHERE option_name LIKE '%gd_sa_%'"); wp_cache_flush(); return null;`);
        await open(page);
        await page.locator('.gd-panel summary').first().click();
        await page.locator('#gd-test').click();
        await expect(page.locator('#gd-test-result')).not.toHaveText(/^(Checking|Save changes)/);
        return page.locator('#gd-test-result');
    };
    await expect(await result([TOKEN, METADATA, total])).toHaveText(/^Connected\. Google returned 1234 events/);
    const [login, , report] = await takeRequests(php);
    expect(login.body.assertion.split('.')).toHaveLength(3);
    expect(report.headers.Authorization).toBe('Bearer secret-token');
    expect(JSON.parse(report.body).dimensionFilter.filter.stringFilter.value).toBe('example.org');

    const partly = { ...METADATA, body: { dimensions: [{ apiName: 'customEvent:sceneID' }] } };
    await expect(await result([TOKEN, partly, total])).toContainText('Missing event-scoped custom dimensions: figureID, modalID');
    await expect(await result([{ ...TOKEN, status: 400 }])).toContainText('Google rejected the credential.');
    await expect(await result([TOKEN, { ...METADATA, status: 403 }])).toContainText('Access denied.');
    await expect(await result([TOKEN, METADATA, { url: REPORT, status: 429 }])).toContainText('quota reached');
    await expect(await result([TOKEN, METADATA, { url: REPORT, error: 'timed out' }])).toContainText('could not connect');
});

test('reports show the counts by scene, figure and modal, and per instance', async ({ adminPage: page, php, tutorial }) => {
    const [scene, other, figure] = [await tutorial('scene', 7), await tutorial('scene', 10), await tutorial('figure', 45)];
    const [first, second] = [await tutorial('instance', 3), await tutorial('instance', 4)];
    // Google answers by the kind of event and by the first dimension: a day, or an event.
    const day: string = await php(`return wp_date('Ymd', strtotime('-3 days'));`);
    const row = (label: string, id: number | string, count: number) => ({ dimensionValues: [{ value: label }, { value: String(id) }], metricValues: [{ value: String(count) }, { value: '2' }] });
    const rows = (list: object[]) => ({ rowCount: list.length, rows: list, metadata: { timeZone: 'America/New_York' } });
    await php(`file_put_contents(WPMU_PLUGIN_DIR . '/gd-e2e-reports.php', base64_decode('${Buffer.from(`<?php
        add_filter('pre_http_request', function ($answered, $args, $url) {
            if (!str_ends_with($url, ':runReport')) return $answered;
            $what = json_decode($args['body'], true);
            $events = $what['dimensionFilter']['andGroup']['expressions'][1]['filter']['inListFilter']['values'];
            $label = 'date' === $what['dimensions'][0]['name'] ? '${day}' : $events[0];
            $all = json_decode(base64_decode('${Buffer.from(JSON.stringify({
                sceneLoaded: rows([row('LABEL', scene.id, 1500), row('LABEL', other.id, 20), row('LABEL', 999999, 3)]),
                figureInteractiveGraphLoaded: rows([row('LABEL', figure.id, 7)]),
            })).toString('base64')}'), true);
            $body = str_replace('LABEL', $label, wp_json_encode($all[$events[0]] ?? array('rowCount' => 0)));
            return array('headers' => array(), 'body' => $body, 'response' => array('code' => 200, 'message' => ''), 'cookies' => array(), 'filename' => null);
        }, 5, 3);`).toString('base64')}')); return null;`);
    await answerRequests(php, [TOKEN, METADATA]);
    await open(page);
    await page.locator('#gd-generate').click();
    const scenes = page.locator('#gd-scenes');
    await expect(scenes.locator('.gd-total')).toHaveText('1,523 events', { timeout: 60_000 });
    await expect(scenes.locator('.gd-table-wrap tbody tr')).toHaveCount(3);
    await expect(scenes.locator('.gd-table-wrap tbody tr').first().locator('td')).toContainText([scene.title, first.title, 'sceneLoaded', '1,500', '2']);
    await expect(scenes.getByRole('link', { name: scene.title })).toHaveAttribute('href', new RegExp(`post=${scene.id}&action=edit`));
    await expect(scenes.locator('.gd-table-wrap')).toContainText('Unmapped scene (999999)');
    await expect(scenes.locator('.gd-chart svg circle')).toHaveCount(30);
    await expect(page.locator('#gd-figures')).toContainText(figure.title);
    await page.locator('#gd-instance').selectOption(String(second.id));
    await expect(scenes.locator('.gd-total')).toHaveText('20 events');
    await expect(scenes.locator('.gd-table-wrap')).not.toContainText(scene.title);

    await page.locator('#gd-start').fill('2020-01-01');
    await page.locator('#gd-generate').click();
    await expect(page.locator('#gd-status')).toHaveText('Choose dates in order, spanning at most 366 days.');
});

test('Disconnect removes the key', async ({ adminPage: page, php }) => {
    await open(page);
    await page.locator('.gd-panel summary').first().click();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Disconnect' }).click();
    await expect(notice(page)).toContainText('Connection removed.');
    expect(await php(`return get_option('graphic_data_site_analytics', 'none');`)).toBe('none');
});
