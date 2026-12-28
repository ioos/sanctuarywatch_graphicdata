import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test, expect } from '../../fixtures/playground';
import { signIn, type Session } from '../../fixtures/actions';
import { answerRequests, takeRequests } from '../../fixtures/server-requests';

type Php = (code: string) => Promise<any>;

/**
 * The site visits links to see if they work: on saving, and in the Site Checker.
 * That must not reach servers that only the site can reach (ACC-09).
 */

/** What the check on saving makes of an address: its HTTP status, or 0 if it can't be reached. */
const checkOnSaving = (php: Php, url: string) => php(`return (new Graphic_Data_Validation())->check_url_is_accessible('${url}');`);

/** What the Site Checker makes of it. */
async function checkInSiteChecker(editor: Session, url: string) {
    const response = await editor.request.post('/wp-admin/admin-ajax.php', {
        form: { action: 'graphic_data_check_url_batch', nonce: await editor.nonce('graphic_data_site_checker'), urls: JSON.stringify([url]) },
    });
    return (await response.json()).data.results[url];
}

/**
 * Have WordPress judge addresses as on a real site, and the link check on saving not skipped.
 * Each time in a new file, because PHP can keep using the old content of one for a while.
 */
const beLikeARealSite = (php: Php, more = '') => php(`file_put_contents(WPMU_PLUGIN_DIR . '/gd-e2e-links-' . uniqid() . '.php', '<?php
    add_filter("graphic_data_skip_url_accessibility_check", "__return_false", 99);
    add_filter("http_request_host_is_external", "__return_false", 99);
    ${more}');`);

test.afterEach(({ php }) => php(`array_map('unlink', glob(WPMU_PLUGIN_DIR . '/gd-e2e-links-*.php'));`));

test('the checks of links visit only public addresses', async ({ site, php }) => {
    // A server on this computer, which nobody but the site should reach. It refuses HEAD, after which the checks try GET.
    const reached: string[] = [];
    const internal = http.createServer((request, response) => {
        reached.push(`${request.method} ${request.url}`);
        response.writeHead(request.method === 'HEAD' ? 403 : 200).end('internal');
    });
    await new Promise<void>((resolve) => internal.listen(0, resolve));
    const { port } = internal.address() as AddressInfo;
    // The port is allowed, so that only the address can be the reason to refuse. The site
    // trusts its own address, so its page that leads elsewhere shows what redirects do.
    await beLikeARealSite(php, `add_filter("http_allowed_safe_ports", function ($ports) { $ports[] = ${port}; return $ports; });
        if (0 === strpos($_SERVER["REQUEST_URI"] ?? "", "/gd-e2e-redirect")) { header("Location: http://localhost:${port}/redirected", true, 302); exit; }`);
    const editor = await signIn(site, 'editor');
    try {
        for (const url of [`http://localhost:${port}/direct`, `${site.serverUrl}/gd-e2e-redirect`]) {
            expect.soft(await checkOnSaving(php, url), `on saving: ${url}`).toBe(0);
            expect.soft(await checkInSiteChecker(editor, url), `Site Checker: ${url}`).toMatchObject({ ok: false, status: 0 });
        }
        expect.soft(await checkInSiteChecker(editor, `http://localhost:${port}/direct`)).toMatchObject({ error: 'Not checked: this is an internal address' });
        expect(reached, 'requests to the internal server').toEqual([]);
    } finally {
        internal.close();
        await editor.request.dispose();
    }
});

test('the checks of links still tell which public addresses work', async ({ site, php }) => {
    await beLikeARealSite(php);
    await answerRequests(php, [
        { url: '#^https://example\\.test/works$#', body: 'a page' },
        { url: '#^https://example\\.test/gone$#', status: 404, body: '' },
    ]);
    const editor = await signIn(site, 'editor');
    for (const [url, status] of [['https://example.test/works', 200], ['https://example.test/gone', 404]] as const) {
        expect(await checkOnSaving(php, url)).toBe(status);
        expect(await checkInSiteChecker(editor, url)).toMatchObject({ ok: status === 200, status });
    }
    await editor.request.dispose();
});

test('a public address with an unusual port is not visited, and not called broken', async ({ site, php }) => {
    await beLikeARealSite(php);
    const editor = await signIn(site, 'editor');
    // WordPress only visits ports 80, 443 and 8080; data servers use others too.
    const url = 'https://93.184.215.14:8443/data';
    expect(await checkOnSaving(php, url)).toBe(200);
    expect(await checkInSiteChecker(editor, url)).toMatchObject({ ok: true });
    await editor.request.dispose();
});
