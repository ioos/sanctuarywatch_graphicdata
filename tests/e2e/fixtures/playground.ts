import { test as base, expect, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import { openSites, startSite, type PlaygroundSite } from './golden-site';
import { trackLoading } from './loading';
import { useSavedNetwork } from './network';
import { ScenePage, type Layout } from './scene-page';
import { folderOf, stayInFolder } from './subfolder';

export { expect };
export type { PlaygroundSite };

/**
 * Playwright's test, with WordPress sites.
 *
 * Each spec file gets a fresh copy of the tutorial site (golden-site.ts),
 * which its tests share, so nothing a file changes can affect another.
 *
 * Page fixtures (`visitorPage`, `adminPage`, `editorPage`, `authorPage`) fail
 * the test on any JavaScript error. Every test, with or without one, also
 * fails on a PHP error in the plugin or theme, in any request it caused.
 */
type Role = 'admin' | 'editor' | 'author' | 'subscriber';

type TestFixtures = {
    /** Folder that the site is in, such as "graphicdata", or '' for the top of the domain. The same for a whole file. */
    folder: string;
    /** Requests of this test's pages outside the folder. Any of them fails the test. */
    outsideFolder: string[];
    /** This file's copy of the tutorial site. */
    site: PlaygroundSite;
    serverUrl: string;
    /** Run PHP on the site, with WordPress loaded as an administrator; returns what it `return`s. */
    php: (code: string) => Promise<any>;
    /** Look up tutorial content by its tutorial_id, which doesn't change when titles do. */
    tutorial: (type: 'instance' | 'scene' | 'modal' | 'figure' | 'about' | 'page', tutorialId: number) => Promise<TutorialPost>;
    /** Signed out, as a visitor sees the site. */
    visitorPage: Page;
    /** Scenes and modals, on `visitorPage`. */
    scene: ScenePage;
    adminPage: Page;
    editorPage: Page;
    authorPage: Page;
    /**
     * Accept the JavaScript errors that match, or all of them without
     * patterns, on this test's pages.
     */
    allowConsoleErrors: (patterns?: RegExp[]) => void;
    /** Accept the PHP errors that match. */
    allowPhpErrors: (patterns: RegExp[]) => void;
    allowed: { js: RegExp[]; php: RegExp[] };
    failOnPhpErrors: void;
};

export type TutorialPost = { id: number; title: string; slug: string; url: string; editUrl: string };

/** Requests outside the folder of a site, by any page of this worker. */
const outside: string[] = [];

type WorkerFixtures = {
    /** The site of the spec file that is running. */
    siteForFile: (file: string, folder: string) => Promise<PlaygroundSite>;
};

export const test = base.extend<TestFixtures, WorkerFixtures>({
    folder: [process.env.GD_FOLDER ?? '', { option: true }],
    outsideFolder: [
        async ({}, use) => {
            outside.length = 0;
            await use(outside);
            if (outside.length) throw new Error(`${outside.length} request(s) outside the folder of the site:\n${[...new Set(outside)].join('\n')}`);
        },
        { auto: true },
    ],

    /** Every context the tests open uses the saved copies of CDN files. */
    browser: [
        async ({ browser }, use) => {
            const newContext = browser.newContext.bind(browser);
            browser.newContext = async (options?: BrowserContextOptions) => {
                const context = await newContext(options);
                trackLoading(context);
                await useSavedNetwork(context);
                if (folderOf(options?.baseURL)) await stayInFolder(context, options!.baseURL!, outside);
                return context;
            };
            await use(browser);
            browser.newContext = newContext;
        },
        { scope: 'worker' },
    ],

    siteForFile: [
        async ({}, use) => {
            let current: { file: string; site: PlaygroundSite } | undefined;
            await use(async (file, folder) => {
                if (current?.file !== file) {
                    await current?.site.close();
                    current = undefined;
                    current = { file, site: await startSite('tutorial', folder) };
                }
                return current.site;
            });
            await current?.site.close();
        },
        { scope: 'worker' },
    ],

    site: [
        async ({ siteForFile, folder }, use, testInfo) => {
            await use(await siteForFile(testInfo.file, folder));
        },
        { timeout: 120_000 },
    ],

    serverUrl: async ({ site }, use) => {
        await use(site.serverUrl);
    },

    php: async ({ site }, use) => {
        await use((code) => runPhp(site, code));
    },

    tutorial: async ({ php }, use) => {
        await use(async (type, tutorialId) => {
            const post = await php(`
                $posts = get_posts(array('post_type' => '${type}', 'post_status' => 'any', 'numberposts' => -1, 'meta_key' => 'tutorial_id', 'meta_value' => ${tutorialId}));
                if (1 !== count($posts)) return count($posts);
                $post = $posts[0];
                return array('id' => $post->ID, 'title' => $post->post_title, 'slug' => $post->post_name, 'url' => get_permalink($post), 'editUrl' => get_edit_post_link($post, 'raw'));
            `);
            if (typeof post === 'number') throw new Error(`Expected one ${type} with tutorial_id ${tutorialId}, found ${post}.`);
            return post;
        });
    },

    allowed: async ({}, use) => {
        await use({ js: [/heartbeat\.php/i, /wp-emoji-release/i], php: [] });
    },
    allowConsoleErrors: async ({ allowed }, use) => {
        await use((patterns) => void allowed.js.push(...(patterns?.length ? patterns : [/^/])));
    },
    allowPhpErrors: async ({ allowed }, use) => {
        await use((patterns) => void allowed.php.push(...patterns));
    },

    failOnPhpErrors: [
        async ({ allowed }, use, testInfo) => {
            await use();
            const errors = [...openSites]
                .flatMap((site) => site.takePhpErrors())
                .filter((error) => !allowed.php.some((pattern) => pattern.test(error)));
            if (errors.length) {
                await testInfo.attach('php-errors.txt', { body: errors.join('\n'), contentType: 'text/plain' });
                throw new Error(`PHP logged ${errors.length} error(s):\n${errors.slice(0, 20).join('\n')}`);
            }
        },
        { auto: true },
    ],

    visitorPage: async ({ browser, serverUrl, allowed }, use) => {
        await withPage(browser, serverUrl, allowed.js, null, async (page) => {
            await use(page);
            if (page.url().startsWith(serverUrl)) {
                await expect(page.locator('#wpadminbar'), 'A visitor must not be signed in.').toHaveCount(0);
            }
        });
    },
    scene: async ({ visitorPage }, use, testInfo) => {
        // With a touchscreen, a computer gets the scene of a tablet.
        const layout = testInfo.project.name === 'touch' ? 'tablet' : testInfo.project.name;
        await use(new ScenePage(visitorPage, layout === 'phone' || layout === 'tablet' ? (layout satisfies Layout) : 'desktop'));
    },
    adminPage: async ({ browser, serverUrl, allowed }, use) => {
        await withPage(browser, serverUrl, allowed.js, 'admin', use);
    },
    editorPage: async ({ browser, serverUrl, allowed }, use) => {
        await withPage(browser, serverUrl, allowed.js, 'editor', use);
    },
    authorPage: async ({ browser, serverUrl, allowed }, use) => {
        await withPage(browser, serverUrl, allowed.js, 'author', use);
    },
});

/**
 * What only WebKit logs, and what is no error of the site: it doesn't fetch
 * pages ahead without HTTPS, which the test site doesn't have, it logs requests
 * that end because the visitor leaves the page, and it reports resizes that wait
 * for the next frame. Chromium still finds requests that really fail.
 */
const WEBKIT_NOISE = [/Prefetch request denied: URL must be secure/, /TypeError: Load failed/, /ResizeObserver loop completed with undelivered notifications/];

/** What only Firefox logs, and what is no error of the site: a font that was still loading when the visitor left the page (NS_BINDING_ABORTED). */
const FIREFOX_NOISE = [/downloadable font: download failed .* status=2152398850 /];

/**
 * No error of the site in any browser: the newest WordPress fades from one admin
 * page to the next, and Chromium reports a fade that is cut short, or that
 * leads to a page of the site, which doesn't fade. Chrome 159 and later refuse
 * an old event that WordPress's own text editor, TinyMCE, uses.
 */
const BROWSER_NOISE = [
    /^pageerror: Transition was skipped/,
    /^pageerror: Transition was aborted because of invalid state\. ViewTransition opt-in disabled/,
    /^console\.error: Permissions policy violation: unload is not allowed in this document\. \(\S+\/wp-includes\/js\/tinymce\//,
];

/** Open a page as a role, or signed out, and fail if it had JavaScript errors. */
async function withPage(
    browser: Browser,
    serverUrl: string,
    allowed: RegExp[],
    role: Role | null,
    use: (page: Page) => Promise<void>,
): Promise<void> {
    const context = await browser.newContext({ baseURL: serverUrl });
    // On the context, so that tabs the page opens count too. A failed request
    // of the page is a console error as well.
    const errors: string[] = [];
    context.on('console', (message) => {
        if (message.type() !== 'error') return;
        const { url } = message.location();
        errors.push(`console.error: ${message.text()}${url ? ` (${url})` : ''} on ${message.page()?.url()}`);
    });
    context.on('weberror', (error) => errors.push(`pageerror: ${error.error().message} on ${error.page()?.url()}`));
    const page = await context.newPage();

    if (role) await login(page, serverUrl, role);
    await use(page);

    // Closing cuts off whatever is still loading, which logs errors too.
    const until = errors.length;
    await context.close();
    // Only now: the test itself can have added to what is allowed.
    const own = { chromium: [], webkit: WEBKIT_NOISE, firefox: FIREFOX_NOISE }[browser.browserType().name()] ?? [];
    const accepted = [...allowed, ...BROWSER_NOISE, ...own];
    const unexpected = errors.slice(0, until).filter((error) => !accepted.some((pattern) => pattern.test(error)));
    if (unexpected.length) {
        throw new Error(`The page had ${unexpected.length} JavaScript error(s):\n${unexpected.join('\n')}`);
    }
}

/** Run PHP on a site, with WordPress loaded, signed in as the administrator. */
export async function runPhp(site: PlaygroundSite, code: string): Promise<any> {
    const mark = '===gd-result===';
    const { text } = await site.playground.run({
        code: `<?php require_once '/wordpress/wp-load.php'; require_once ABSPATH . 'wp-admin/includes/admin.php'; wp_set_current_user(1);
            $gd_result = (function () { ${code}
            })(); echo '${mark}' . wp_json_encode($gd_result);`,
    });
    const at = text.lastIndexOf(mark);
    if (at < 0) throw new Error(`PHP did not finish: ${text.slice(0, 2000)}`);
    return JSON.parse(text.slice(at + mark.length));
}

/**
 * Start a site besides the one of the spec file, such as the second site of a
 * Content Transfer. Close it when done.
 *
 * @param options.tutorialContent Whether the site has the tutorial content (default true).
 */
export function startPlayground({ tutorialContent = true }: { tutorialContent?: boolean } = {}): Promise<PlaygroundSite> {
    return startSite(tutorialContent ? 'tutorial' : 'empty');
}

export function loginAsAdmin(page: Page, serverUrl: string): Promise<void> {
    return login(page, serverUrl, 'admin');
}

async function login(page: Page, serverUrl: string, role: Role): Promise<void> {
    // Loading the form sets WordPress's test cookie. The form is then posted
    // directly: typing into it races wp-login.php's own script, which can
    // empty the password field as it starts.
    await page.request.get(`${serverUrl}/wp-login.php`);
    await page.request.post(`${serverUrl}/wp-login.php`, {
        form: { log: role, pwd: 'password', 'wp-submit': 'Log In', testcookie: '1' },
    });
    await page.goto(`${serverUrl}/wp-admin/`);
    await expect(page.locator('#wpadminbar'), `Signing in as ${role} failed.`).toBeVisible();
}
