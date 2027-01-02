import './downloads'; // First: it has to be there before Playground.
import { chromium } from '@playwright/test';
import { runCLI } from '@wp-playground/cli';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { dropDatabase, dropLeftovers, fillDatabase, MYSQL, newDatabase, saveDatabase, startMysql, useOwnDatabase } from './mysql';
import { useSavedNetwork } from './network';
import { extractVersion, extractWorkingTree, versionNumber } from './older-versions';
import { folderPairs, replaceInValue } from './subfolder';

/**
 * The golden site: a WordPress site that is built once, saved on disk, and
 * copied for every spec file.
 *
 * Seeding the tutorial content and building its figures takes minutes;
 * starting a server on a copy takes seconds. There are two golden sites:
 *   - tutorial: the tutorial content, with every figure built, and a user of
 *               each role
 *   - empty:    the plugin and theme, but no Graphic Data content
 *
 * Playground runs WordPress from a folder of ours (mount-before-install), so
 * a site is its folder: files, database (SQLite) and uploads. The plugin and
 * theme are not part of it. They are mounted from the working tree each time,
 * so changes to them always take effect. With GD_DB=mysql, the database is on a
 * MySQL server instead (mysql.ts).
 *
 * Besides, there is a tutorial site for each older version that the tests in
 * specs/updates/ need. It has its own copies of that version's plugin and theme,
 * which an update may replace.
 */

const E2E_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** The repository is laid out as a wp-content folder. */
const REPO_ROOT = path.resolve(E2E_ROOT, '..', '..');
/** The plugin and theme to test: those of the working tree, or another version for scripts/compare-pictures.ts. */
const SOURCE = process.env.GD_SOURCE ? path.resolve(process.env.GD_SOURCE) : REPO_ROOT;
const PLUGIN = path.join(SOURCE, 'plugins', 'graphic_data_plugin');
const THEME = path.join(SOURCE, 'themes', 'graphic_data_theme');
const CACHE = path.join(E2E_ROOT, '.cache');

/** Folders that the plugin and theme of a site are mounted from. Without them, it has its own. */
type Source = { plugin: string; theme: string };
const WORKING_TREE: Source = { plugin: PLUGIN, theme: THEME };

/** Versions to test with; CI sets these for each job. */
export const PHP_VERSION = process.env.GD_PHP ?? '8.3';
export const WP_VERSION = process.env.GD_WP ?? '6.8';

/** File in wp-content that the test mu-plugin logs PHP errors to. */
const PHP_ERROR_LOG = 'gd-e2e-php-errors.log';

export type SiteKind = 'tutorial' | 'empty';

export type PlaygroundSite = {
    /** The site's own folder on this computer, which is WordPress's. */
    dir: string;
    /** Without a slash at the end. Has a folder if the site is in one. */
    serverUrl: string;
    /** Playground's PHP API, for running PHP against the site (`run({ code })`). */
    playground: any;
    /** PHP errors from the plugin or theme, and all fatal errors, since the last call. */
    takePhpErrors: () => string[];
    close: () => Promise<void>;
};

/** Sites that are running in this worker. */
export const openSites = new Set<PlaygroundSite>();

/** Raise this when a change to this file affects what is saved. */
const BUILD = 1;

/**
 * What the saved content depends on. The rest of the plugin and theme is left
 * out, so that most changes don't mean building the golden site again; use
 * GD_FRESH=1 when one of them does affect the tutorial content. CI always
 * starts without a golden site.
 */
const GOLDEN_SOURCES = [
    path.join(PLUGIN, 'example_files'),
    path.join(PLUGIN, 'includes', 'admin-tutorial-content.php'),
    path.join(PLUGIN, 'includes', 'figures'),
    path.join(PLUGIN, 'admin', 'class-figure-html-rebuild.php'),
    path.join(PLUGIN, 'admin', 'class-figure-page.php'),
    path.join(PLUGIN, 'admin', 'js', 'figure-html-build.js'),
    path.join(PLUGIN, 'admin', 'js', 'tutorial-figures.js'),
    path.join(E2E_ROOT, 'blueprints'),
    path.join(E2E_ROOT, 'node_modules', '@wp-playground', 'cli', 'package.json'),
];

function goldenRoot(): string {
    const hash = createHash('sha256').update([BUILD, PHP_VERSION, WP_VERSION].join('|'));
    const add = (file: string) => {
        // An earlier version of the plugin may not have a file yet.
        if (path.basename(file) === '.DS_Store' || !fs.existsSync(file)) return;
        if (fs.statSync(file).isDirectory()) {
            for (const name of fs.readdirSync(file).sort()) add(path.join(file, name));
        } else {
            hash.update(path.relative(file.startsWith(SOURCE) ? SOURCE : REPO_ROOT, file)).update(fs.readFileSync(file));
        }
    };
    GOLDEN_SOURCES.forEach(add);
    return path.join(CACHE, 'golden', `${MYSQL ? 'mysql-' : ''}php${PHP_VERSION}-wp${WP_VERSION}-${hash.digest('hex').slice(0, 16)}`);
}

/**
 * Build whichever golden sites are missing. Called once, by global setup.
 *
 * @returns What to do after the run, if anything.
 */
export async function buildGoldenSites(): Promise<(() => Promise<void>) | undefined> {
    for (const dir of [PLUGIN, THEME]) {
        if (!fs.existsSync(dir)) throw new Error(`Not found: ${dir}`);
    }
    const root = goldenRoot();
    if (process.env.GD_FRESH) fs.rmSync(root, { recursive: true, force: true });
    // Golden sites for earlier versions of the sources, except the one used last: to compare
    // pictures with main, or to go back and forth between branches, takes two.
    const golden = path.dirname(root);
    const versions = path.basename(root).slice(0, -16);
    const others = (fs.existsSync(golden) ? fs.readdirSync(golden) : [])
        .filter((name) => name.startsWith(versions) && name !== path.basename(root))
        .map((name) => path.join(golden, name))
        .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    for (const dir of others.slice(1)) fs.rmSync(dir, { recursive: true, force: true });
    // Copies left by an interrupted run, and the data of its MySQL server.
    for (const folder of ['sites', 'mysql']) {
        const copies = path.join(CACHE, folder);
        for (const name of fs.existsSync(copies) ? fs.readdirSync(copies) : []) {
            if (!isRunning(Number(name.split('-')[0]))) fs.rmSync(path.join(copies, name), { recursive: true, force: true });
        }
    }

    let stop: (() => Promise<void>) | undefined;
    if (MYSQL && process.env.GD_MYSQL) await dropLeftovers(await getFreePort(), isRunning);
    else if (MYSQL) stop = await startMysql(path.join(CACHE, 'mysql', String(process.pid)), await getFreePort());

    // One at a time: the first downloads WordPress if this computer doesn't have
    // it yet, and Playground crashes when two sites download it at once.
    for (const kind of ['empty', 'tutorial'] satisfies SiteKind[]) {
        if (fs.existsSync(path.join(root, kind, 'site.json'))) continue;
        const started = Date.now();
        console.log(`Building the ${kind} test site${kind === 'tutorial' ? ' (a few minutes; it is kept for the next run)' : ''}...`);
        await buildGoldenSite(kind, path.join(root, kind));
        console.log(`Built the ${kind} test site in ${Math.round((Date.now() - started) / 1000)} s.`);
    }
    fs.utimesSync(root, new Date(), new Date());
    return stop;
}

async function buildGoldenSite(kind: SiteKind, dir: string, source = WORKING_TREE): Promise<void> {
    fs.rmSync(dir, { recursive: true, force: true });
    const wordpress = path.join(dir, 'wordpress');
    fs.mkdirSync(wordpress, { recursive: true });

    const blueprint = JSON.parse(fs.readFileSync(path.join(E2E_ROOT, 'blueprints', 'blueprint.test.json'), 'utf8'));
    if (kind === 'empty') {
        blueprint.steps = blueprint.steps.filter(
            (step: any) =>
                !(step.step === 'runPHP' && step.code.includes('create_playground_tutorial_content')) &&
                !(step.step === 'setSiteOptions' && step.options?.graphic_data_settings),
        );
        blueprint.steps.push({ step: 'setSiteOptions', options: { blueprint_setup_notice: 'success' } });
    }

    const port = await getFreePort();
    if (MYSQL) await newDatabase(wordpress, port);
    const site = await serve(wordpress, port, { wp: WP_VERSION, blueprint }, source);
    try {
        const response = await fetch(`${site.serverUrl}/?graphic_data_test_status=1`, { redirect: 'manual' });
        const status = response.status === 200 ? await response.json() : { setup: `HTTP ${response.status}` };
        if (status.setup !== 'success') {
            throw new Error(`The blueprint did not complete: ${JSON.stringify(status)}`);
        }
        // Before version 1.11, the server made the figures by itself.
        const inBrowser = fs.existsSync(path.join(source.plugin, 'admin', 'js', 'tutorial-figures.js'));
        if (kind === 'tutorial' && inBrowser) await buildTutorialFigures(site.serverUrl);
        const errors = site.takePhpErrors();
        if (errors.length && source === WORKING_TREE) throw new Error(`PHP errors while building the ${kind} test site:\n${errors.join('\n')}`);
        if (MYSQL) await saveDatabase(site.playground, wordpress, port, path.join(dir, 'database.json'));
    } finally {
        await site.close();
    }

    // Playground may have put its own, older copy of these here. Those of the working tree are always mounted.
    for (const [mount, from] of [['plugins/graphic_data_plugin', source.plugin], ['themes/graphic_data_theme', source.theme]]) {
        const target = path.join(wordpress, 'wp-content', mount);
        fs.rmSync(target, { recursive: true, force: true });
        if (source === WORKING_TREE) fs.mkdirSync(target, { recursive: true });
        else fs.cpSync(from, target, { recursive: true });
    }
    // Written last: a folder without it is an unfinished build.
    fs.writeFileSync(path.join(dir, 'site.json'), JSON.stringify({ host: `127.0.0.1:${port}` }));
}

/**
 * Finish the tutorial figures as an administrator does, by opening the
 * Settings page and waiting for its notice.
 */
async function buildTutorialFigures(serverUrl: string): Promise<void> {
    const browser = await chromium.launch();
    try {
        const context = await browser.newContext({ baseURL: serverUrl });
        await useSavedNetwork(context);
        await context.request.get('/wp-login.php');
        await context.request.post('/wp-login.php', {
            form: { log: 'admin', pwd: 'password', 'wp-submit': 'Log In', testcookie: '1' },
        });
        const page = await context.newPage();
        page.on('dialog', (dialog) => dialog.accept());
        await page.goto('/wp-admin/admin.php?page=graphic-data-settings', { timeout: 90_000 });
        const notice = page.locator('#graphic-data-tutorial-figures');
        // The notice counts the figures as they are built.
        let progress = '';
        let changed = Date.now();
        while (!(await notice.evaluate((el) => el.matches('.notice-success, .notice-error')))) {
            const now = await notice.innerText();
            if (now !== progress) [progress, changed] = [now, Date.now()];
            if (Date.now() - changed > 120_000) throw new Error(`Building the tutorial figures stopped at: ${now}`);
            await page.waitForTimeout(500);
        }
        const text = (await notice.innerText()).trim();
        if (!text.includes('are ready')) throw new Error(`The tutorial figures were not built: ${text}`);
    } finally {
        await browser.close();
    }
}

/**
 * Start a server on a fresh copy of a golden site.
 *
 * @param folder Folder that the site is in, such as "graphicdata" (subfolder.ts), or '' for the top of the domain.
 */
export async function startSite(kind: SiteKind, folder = ''): Promise<PlaygroundSite> {
    const golden = path.join(goldenRoot(), kind);
    if (!fs.existsSync(path.join(golden, 'site.json'))) {
        throw new Error('The test site has not been built, or its sources changed during the run. Run the tests again.');
    }
    return startCopy(golden, folder, WORKING_TREE);
}

/**
 * Start a copy of the tutorial site of a version, with its own plugin and theme,
 * which the test may replace. Builds that site first if there is none yet.
 *
 * @param version Such as "1.9.0", "latest" for the latest release, or "this" for the working tree.
 */
export async function startSiteOfVersion(version: string): Promise<PlaygroundSite> {
    const site = await (version === 'this'
        ? startCopy(path.join(goldenRoot(), 'tutorial'), '', null, (dir) => {
              const files = `${dir}.source`;
              const source = extractWorkingTree(files);
              fs.cpSync(source.plugin, path.join(dir, 'wp-content/plugins/graphic_data_plugin'), { recursive: true });
              fs.cpSync(source.theme, path.join(dir, 'wp-content/themes/graphic_data_theme'), { recursive: true });
              fs.rmSync(files, { recursive: true, force: true });
          })
        : startCopy(await olderGoldenSite(versionNumber(version)), '', null));
    for (const own of ['plugins/graphic_data_plugin', 'themes/graphic_data_theme']) {
        const real = fs.realpathSync(path.join(site.dir, 'wp-content', own));
        if (!real.startsWith(fs.realpathSync(CACHE) + path.sep)) throw new Error(`An update would overwrite ${real}`);
    }
    return site;
}

/** The saved site of an older version. It never changes, so it is kept until the tests or Playground do. */
async function olderGoldenSite(version: string): Promise<string> {
    const hash = createHash('sha256').update(String(BUILD));
    for (const file of ['blueprints/blueprint.test.json', 'node_modules/@wp-playground/cli/package.json']) hash.update(fs.readFileSync(path.join(E2E_ROOT, file)));
    const dir = path.join(CACHE, 'older', `${MYSQL ? 'mysql-' : ''}${version}-php${PHP_VERSION}-wp${WP_VERSION}-${hash.digest('hex').slice(0, 16)}`);
    const lock = `${dir}.lock`;
    fs.mkdirSync(path.dirname(dir), { recursive: true });
    while (!fs.existsSync(path.join(dir, 'site.json'))) {
        try {
            fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
        } catch {
            // Another worker is building it, or was stopped while it did.
            const owner = fs.existsSync(lock) ? Number(fs.readFileSync(lock, 'utf8')) : 0;
            if (owner && !isRunning(owner)) fs.rmSync(lock, { force: true });
            await new Promise((resolve) => setTimeout(resolve, 1000));
            continue;
        }
        const source = `${dir}.source`;
        try {
            const started = Date.now();
            fs.rmSync(source, { recursive: true, force: true });
            await buildGoldenSite('tutorial', dir, extractVersion(version, source));
            console.log(`Built the test site of version ${version} in ${Math.round((Date.now() - started) / 1000)} s.`);
        } finally {
            fs.rmSync(source, { recursive: true, force: true });
            fs.rmSync(lock, { force: true });
        }
    }
    return dir;
}

/**
 * Start a server on a fresh copy of a saved site.
 *
 * Saved content holds the site's address, which has a different port in each
 * copy, so the address is replaced throughout.
 *
 * @param source  Where the plugin and theme are mounted from, or null if the site has its own.
 * @param prepare Changes the copy before it starts.
 */
async function startCopy(golden: string, folder: string, source: Source | null, prepare?: (dir: string) => void): Promise<PlaygroundSite> {
    const { host } = JSON.parse(fs.readFileSync(path.join(golden, 'site.json'), 'utf8'));
    const port = await getFreePort();
    const dir = path.join(CACHE, 'sites', `${process.pid}-${port}`);
    await fs.promises.cp(path.join(golden, 'wordpress'), dir, {
        recursive: true,
        // Copy-on-write where the disk supports it.
        mode: fs.constants.COPYFILE_FICLONE,
    });
    const address = `127.0.0.1:${port}${folder && `/${folder}`}`;
    const pairs = [[host, address], [encodeURIComponent(host), encodeURIComponent(address)], ...(folder ? folderPairs(folder) : [])];
    const replace = (text: string) => pairs.reduce((value, [a, b]) => value.replaceAll(a, b), text);
    replaceInFiles(dir, replace);
    if (MYSQL) useOwnDatabase(dir, port);
    else replaceInSqlite(dir, pairs.map(([from]) => from), replace);
    prepare?.(dir);
    if (!source) noticeTheEndOfUpdates(dir);
    fs.copyFileSync(path.join(import.meta.dirname, 'forget-deleted-files.php'), path.join(dir, 'wp-content/mu-plugins/forget-deleted-files.php'));
    const site = await serve(dir, port, { wordpressInstallMode: 'do-not-attempt-installing', ...(folder && { 'site-url': `http://${address}` }) }, source);
    if (MYSQL) await fillDatabase(site.playground, dir, port, path.join(golden, 'database.json'), (value) => replaceInValue(value, replace));
    const { close } = site;
    site.close = async () => {
        openSites.delete(site);
        if (MYSQL) await dropDatabase(site.playground, port);
        await close();
        fs.rmSync(dir, { recursive: true, force: true });
    };
    openSites.add(site);
    return site;
}

/**
 * While WordPress installs an update, it closes the site with a file. A PHP worker
 * that saw the file goes on saying that it exists after another deleted it, and
 * then fails to open it: see forget-deleted-files.php. In this copy, WordPress
 * looks for it in the list of the folder, which is right.
 * It can't be written again after that, so a second update doesn't close the site.
 */
function noticeTheEndOfUpdates(dir: string): void {
    const file = path.join(dir, 'wp-includes/load.php');
    const code = fs.readFileSync(file, 'utf8');
    const check = "! file_exists( ABSPATH . '.maintenance' )";
    if (!code.includes(check)) throw new Error(`WordPress no longer looks for .maintenance as it did: change noticeTheEndOfUpdates() in ${import.meta.filename}`);
    fs.writeFileSync(file, code.replace(check, "! in_array( '.maintenance', scandir( ABSPATH ), true )"));
}

/** Change the values in the database that have one of these texts. */
function replaceInSqlite(dir: string, texts: string[], replace: (text: string) => string): void {
    const database = path.join(dir, 'wp-content', 'database');
    const file = fs
        .readdirSync(database, { recursive: true, encoding: 'utf8' })
        .find((name) => path.basename(name) === '.ht.sqlite');
    if (!file) throw new Error(`No database in ${database}`);
    const db = new DatabaseSync(path.join(database, file));
    db.exec('BEGIN');
    for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'wp\\_%' ESCAPE '\\'").all()) {
        for (const column of db.prepare(`PRAGMA table_info("${name}")`).all()) {
            if (!/TEXT|CHAR/i.test(String(column.type))) continue;
            const has = texts.map(() => `instr("${column.name}", ?)`).join(' OR ');
            const update = db.prepare(`UPDATE "${name}" SET "${column.name}" = ? WHERE rowid = ?`);
            for (const row of db.prepare(`SELECT rowid AS id, "${column.name}" AS value FROM "${name}" WHERE ${has}`).all(...texts)) {
                update.run(replaceInValue(String(row.value), replace), row.id);
            }
        }
    }
    db.exec('COMMIT');
    db.close();
}

/** The same for the figures' own pages and data. */
function replaceInFiles(dir: string, replace: (text: string) => string): void {
    const data = path.join(dir, 'wp-content', 'data');
    for (const name of fs.existsSync(data) ? fs.readdirSync(data, { recursive: true, encoding: 'utf8' }) : []) {
        if (!/\.(html|json|geojson)$/.test(name)) continue;
        const text = fs.readFileSync(path.join(data, name), 'utf8');
        const replaced = replace(text);
        if (replaced !== text) fs.writeFileSync(path.join(data, name), replaced);
    }
}

/**
 * Run a Playground server on a folder.
 *
 * `blueprint` is a parsed object, not a path, and Playground ignores its
 * preferredVersions: `php` and `wp` have to be passed.
 */
async function serve(dir: string, port: number, options: Record<string, unknown>, source: Source | null): Promise<PlaygroundSite> {
    const cli: any = await runCLI({
        command: 'server',
        php: PHP_VERSION as any,
        port,
        verbosity: 'quiet',
        'mount-before-install': [{ hostPath: dir, vfsPath: '/wordpress' }],
        mount: source ? [
            { hostPath: source.plugin, vfsPath: '/wordpress/wp-content/plugins/graphic_data_plugin' },
            { hostPath: source.theme, vfsPath: '/wordpress/wp-content/themes/graphic_data_theme' },
        ] : [],
        ...(MYSQL && { skipSqliteSetup: true }),
        ...options,
    });
    // By default, connections close after a few unused seconds. A test that uses one just then fails with ECONNRESET.
    cli.server.keepAliveTimeout = 3_600_000;
    const log = path.join(dir, 'wp-content', PHP_ERROR_LOG);
    let read = 0;
    return {
        dir,
        serverUrl: options['site-url'] ? String(options['site-url']) : cli.serverUrl,
        playground: cli.playground,
        takePhpErrors: () => {
            const lines = fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : [];
            const added = lines.slice(read);
            read = lines.length;
            return [...new Set(added)];
        },
        close: () => cli[Symbol.asyncDispose](),
    };
}

function isRunning(pid: number): boolean {
    try {
        process.kill(pid, 0);
        return true;
    } catch {
        return false;
    }
}

/** Whether a port is free: on one address, or on every address, as Playground uses it. */
function canListen(port: number, host?: string): Promise<boolean> {
    return new Promise((resolve) => {
        const server = net.createServer();
        server.on('error', () => resolve(false));
        server.listen(port, host, () => server.close(() => resolve(true)));
    });
}

/**
 * A free port with five digits, below the ones that systems hand out by
 * themselves: those could be taken again before the server starts. Not 10080,
 * the only one of them that browsers refuse to open (ERR_UNSAFE_PORT).
 */
export async function getFreePort(): Promise<number> {
    for (;;) {
        const port = 10_000 + Math.floor(Math.random() * 20_000);
        if (port === 10_080) continue;
        // macOS lets a server listen on every address while another program, such
        // as the MySQL of Local, has the port on 127.0.0.1, where the tests go.
        const free = (await canListen(port, '127.0.0.1')) && (await canListen(port));
        if (free) return port;
    }
}
