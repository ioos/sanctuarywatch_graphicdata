import type { APIRequestContext, BrowserContext, Page } from '@playwright/test';

/**
 * A test site in a subfolder, such as http://127.0.0.1:12345/graphicdata.
 *
 * Playground also answers outside the folder, where a real server has another
 * site, or nothing. So this refuses those requests, and the test fails.
 */

/** What to replace in saved content, to move a site from the top of a domain to an address with a folder. */
export function folderPairs(folder: string): [string, string][] {
    // Tables, maps and figures' own pages have addresses without a domain, as JSON.
    return [
        ['"/wp-content/', `"/${folder}/wp-content/`],
        ['"\\/wp-content\\/', `"\\/${folder}\\/wp-content\\/`],
    ];
}

/** Replace text in a value of the database. PHP writes the length of a text before it, which then has to change too. */
export function replaceInValue(value: string, replace: (text: string) => string): string {
    if (!/^(a|O|s):\d+:/.test(value)) return replace(value);
    const bytes = Buffer.from(value);
    const parts: Buffer[] = [];
    let copied = 0;
    for (let at = 0; at < bytes.length; at++) {
        if (bytes[at] !== 0x73 /* s */ || (at > 0 && !';{}'.includes(String.fromCharCode(bytes[at - 1])))) continue;
        const start = /^s:(\d+):"/.exec(bytes.toString('latin1', at, at + 16));
        if (!start) continue;
        const from = at + start[0].length;
        const to = from + Number(start[1]);
        const text = Buffer.from(replaceInValue(bytes.toString('utf8', from, to), replace));
        parts.push(bytes.subarray(copied, at), Buffer.from(`s:${text.length}:"`), text);
        copied = to;
        at = to;
    }
    return Buffer.concat([...parts, bytes.subarray(copied)]).toString();
}

/** The folder in the address of a site, as "/graphicdata", or ''. */
export const folderOf = (address = ''): string => (address ? new URL(address).pathname.replace(/\/$/, '') : '');

/** Tests open addresses such as /about/, which are in the folder. */
const inFolder = (folder: string, url: string): string =>
    url.startsWith('/') && url !== folder && !url.startsWith(`${folder}/`) ? folder + url : url;

/** Send what tests open to the folder, and refuse what the site asks for outside it. */
export async function stayInFolder(context: BrowserContext, address: string, outside: string[]): Promise<void> {
    const { origin } = new URL(address);
    const folder = folderOf(address);
    await context.route(
        (url) => url.origin === origin && url.pathname !== folder && !url.pathname.startsWith(`${folder}/`),
        (route) => {
            outside.push(`${route.request().url()} on ${route.request().frame().page().url()}`);
            return route.fulfill({ status: 404, contentType: 'text/html', body: 'Outside the folder of the site' });
        },
    );

    context.on('page', (page: Page) => {
        const goto = page.goto.bind(page);
        page.goto = (url, options) => goto(inFolder(folder, url), options);
    });
    const requests: APIRequestContext = context.request;
    for (const method of ['get', 'post', 'put', 'patch', 'delete', 'head', 'fetch'] as const) {
        const send = requests[method].bind(requests) as (url: any, options?: any) => any;
        (requests as any)[method] = (url: any, options?: any) => send(typeof url === 'string' ? inFolder(folder, url) : url, options);
    }
}
