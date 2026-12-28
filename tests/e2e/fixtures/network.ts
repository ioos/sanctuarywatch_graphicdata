import type { BrowserContext, Route } from '@playwright/test';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The internet, for tests.
 *
 * Pages load Plotly, Leaflet, Bootstrap and others from CDNs. The first
 * request for each file goes to the internet and is saved in .cache/cdn; from
 * then on it comes from there. Map tiles are replaced by a blank image,
 * analytics by an empty script, and embedded YouTube videos and CodePens by an
 * empty page. GD_LIVE_NETWORK=1 turns all of this off, except for CodePen.
 */
const CACHE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.cache', 'cdn');

const TILE = /\/tile\/\d+\/\d+\/\d+|\/\d+\/\d+\/\d+(@2x)?\.(png|jpe?g|webp)/;
const ANALYTICS = /(^|\.)(googletagmanager|google-analytics)\.com$/;
/** Turns automated browsers away, and GitHub's computers always. */
const CODEPEN = /(^|\.)codepen\.io$/;
/** Safari's engine logs "Context is stopped" if a modal closes while YouTube's player uses the Cache API. */
const YOUTUBE = /(^|\.)youtube(-nocookie)?\.com$/;
const BLANK_PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64',
);

export async function useSavedNetwork(context: BrowserContext): Promise<void> {
    if (process.env.GD_LIVE_NETWORK) {
        await context.route((url) => CODEPEN.test(url.hostname), (route) => (isPageOf(CODEPEN, route) ? blankPage(route) : route.continue()));
        return;
    }
    await context.route(
        (url) => /^https?:$/.test(url.protocol) && url.hostname !== '127.0.0.1' && url.hostname !== 'localhost',
        respond,
    );
}

const isPageOf = (site: RegExp, route: Route) => site.test(new URL(route.request().url()).hostname) && route.request().resourceType() === 'document';
const blankPage = (route: Route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="en"><title>Embedded page</title></html>' });

async function respond(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    if (ANALYTICS.test(url.hostname)) {
        return route.fulfill({ contentType: 'text/javascript', body: '' });
    }
    if (isPageOf(CODEPEN, route) || isPageOf(YOUTUBE, route)) return blankPage(route);
    if (TILE.test(url.pathname)) {
        return route.fulfill({ contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: BLANK_PNG });
    }
    if (request.method() !== 'GET') return route.continue();

    const file = path.join(CACHE, createHash('sha256').update(request.url()).digest('hex').slice(0, 24));
    if (fs.existsSync(`${file}.json`)) {
        const { headers } = JSON.parse(fs.readFileSync(`${file}.json`, 'utf8'));
        return route.fulfill({ headers, body: fs.readFileSync(file) });
    }
    try {
        const response = await route.fetch({ timeout: 30_000, maxRetries: 2 });
        const body = await response.body();
        // The body is already decoded, so these no longer describe it.
        const { 'content-encoding': _encoding, 'content-length': _length, ...headers } = response.headers();
        if (response.status() === 200) {
            fs.mkdirSync(CACHE, { recursive: true });
            // Renamed into place, as workers may save the same file at once.
            const part = `${file}.${process.pid}`;
            fs.writeFileSync(part, body);
            fs.renameSync(part, file);
            fs.writeFileSync(part, JSON.stringify({ url: request.url(), headers }));
            fs.renameSync(part, `${file}.json`);
        }
        await route.fulfill({ status: response.status(), headers, body });
    } catch {
        // No internet, or the page was closed while waiting.
        await route.abort().catch(() => {});
    }
}
