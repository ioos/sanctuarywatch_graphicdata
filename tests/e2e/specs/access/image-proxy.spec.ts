import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { test, expect } from '../../fixtures/playground';
import { isRefused, signIn, type Session } from '../../fixtures/actions';
import { answerRequests, takeRequests } from '../../fixtures/server-requests';

/**
 * Figure Reports has the site fetch the pictures of external figures. That must
 * not reach servers that only the site can reach (ACC-07).
 */

const PICTURE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

/** What the site answers an Author, the lowest role that the tests have an account for. */
async function fetchPicture(author: Session, image_url: string) {
    return author.request.get('/wp-admin/admin-ajax.php', {
        params: { action: 'proxy_external_image', figure_nonce: await author.nonce('save_figure_fields'), image_url },
    });
}

test('pictures of external figures are fetched only from public addresses', async ({ site, php }) => {
    // A server on this computer, which nobody but the site should reach.
    const reached: string[] = [];
    const internal = http.createServer((request, response) => {
        reached.push(request.url!);
        response.writeHead(200, { 'content-type': 'image/png' }).end(PICTURE);
    });
    await new Promise<void>((resolve) => internal.listen(0, resolve));
    const { port } = internal.address() as AddressInfo;
    const author = await signIn(site, 'author');
    try {
        // Playground lets WordPress take internal addresses for public ones; real sites don't.
        // The port is allowed, so that only the address can be the reason to refuse. The site
        // trusts its own address, so its page that leads elsewhere shows what redirects do.
        await php(`file_put_contents(WPMU_PLUGIN_DIR . '/gd-e2e-addresses.php', '<?php
            add_filter("http_request_host_is_external", "__return_false", 99);
            add_filter("http_allowed_safe_ports", function ($ports) { $ports[] = ${port}; return $ports; });
            if (0 === strpos($_SERVER["REQUEST_URI"] ?? "", "/gd-e2e-redirect")) { header("Location: http://localhost:${port}/redirected.png", true, 302); exit; }');`);

        for (const url of [`http://localhost:${port}/direct.png`, `${site.serverUrl}/gd-e2e-redirect`]) {
            const response = await fetchPicture(author, url);
            expect.soft(await response.text(), url).not.toContain(PICTURE.toString('base64'));
            expect.soft(response.status(), url).toBe(502);
        }
        expect(reached, 'requests to the internal server').toEqual([]);
    } finally {
        internal.close();
        await php(`unlink(WPMU_PLUGIN_DIR . '/gd-e2e-addresses.php');`);
        await author.request.dispose();
    }
});

test('pictures of external figures on public addresses are still fetched', async ({ site, php }) => {
    await answerRequests(php, [
        { url: '#^https://example\\.test/picture\\.png$#', headers: { 'content-type': 'image/png' }, body: 'a picture' },
        { url: '#^https://example\\.test/page$#', headers: { 'content-type': 'text/html' }, body: 'a page' },
    ]);
    const author = await signIn(site, 'author');
    const picture = await fetchPicture(author, 'https://example.test/picture.png');
    expect(await picture.json()).toEqual({ success: true, data: { contentType: 'image/png', base64: Buffer.from('a picture').toString('base64') } });
    expect(await isRefused(await fetchPicture(author, 'https://example.test/page'))).toBe(true);
    expect((await takeRequests(php)).map(({ url }) => url)).toEqual(['https://example.test/picture.png', 'https://example.test/page']);
    await author.request.dispose();
});
