/**
 * What does my change do to the screens? Takes pictures of every screen with the
 * plugin and theme of main, then with those of the working tree, and compares the
 * two. Both are made on this computer, so its fonts don't matter.
 *
 *   npm run test:pictures                          all screens
 *   npm run test:pictures -- -g modal              only tests with "modal" in their name
 *   npm run test:pictures -- --base=<commit>       compare with another version
 *
 * The report is in .cache/pictures/report, and opens by itself if something differs.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const REPO = path.resolve(ROOT, '..', '..');
const DIR = path.join(ROOT, '.cache', 'pictures');
const SOURCES = ['plugins/graphic_data_plugin', 'themes/graphic_data_theme'];

const git = (...args: string[]) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** Where this work left GitHub's main, as others may have changed that since. */
function startOfWork(): string {
    for (const main of ['origin/main', 'main']) {
        try {
            return git('merge-base', 'HEAD', main);
        } catch {
            // There is no such branch here.
        }
    }
    throw new Error('There is no branch "main" here. Name a commit to compare with: npm run test:pictures -- --base=<commit>');
}

const args = process.argv.slice(2);
const given = args.find((arg) => arg.startsWith('--base='))?.slice('--base='.length);
const rest = args.filter((arg) => !arg.startsWith('--base='));
const base = git('rev-parse', '--verify', `${given ?? startOfWork()}^{commit}`);

function run(pictures: 'before' | 'after', env: Record<string, string> = {}): number {
    const cli = path.join(ROOT, 'node_modules', '@playwright', 'test', 'cli.js');
    return spawnSync(process.execPath, [cli, 'test', '--config=pictures.config.ts', ...rest], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...env, GD_PICTURES: pictures } }).status ?? 1;
}

const before = path.join(DIR, 'source');
for (const dir of ['source', 'before', 'results', 'report']) fs.rmSync(path.join(DIR, dir), { recursive: true, force: true });
fs.mkdirSync(before, { recursive: true });
const archive = path.join(DIR, 'source.tar');
git('archive', `--output=${archive}`, base, ...SOURCES);
execFileSync('tar', ['-xf', archive, '-C', before]);
fs.rmSync(archive);

const changed = git('status', '--short', '--', ...SOURCES) || git('diff', '--name-only', base, '--', ...SOURCES);
console.log(`\n1. Before: pictures with ${git('log', '-1', '--format=%h, "%s", %ad', '--date=short', base)}\n`);
const failed = run('before', { GD_SOURCE: before }) !== 0;
if (!fs.existsSync(path.join(DIR, 'before'))) throw new Error('There are no pictures of the earlier version, so there is nothing to compare with. The reason is above.');
if (failed) console.log('\nSome pictures of the earlier version failed (see above). Those screens have nothing to be compared with, and will fail below too.');

console.log(`\n2. After: your files, compared with those${changed ? '' : '. The plugin and theme are the same, so nothing should differ'}\n`);
const different = run('after') !== 0;
fs.rmSync(before, { recursive: true, force: true });

const report = '.cache/pictures/report';
if (!different) console.log('\nEvery screen looks the same as before.');
else if (process.stdout.isTTY) spawnSync('npx', ['playwright', 'show-report', report], { cwd: ROOT, stdio: 'inherit' });
else console.log(`\nSomething differs. To see it: npx playwright show-report ${report}`);
process.exitCode = different ? 1 : 0;
