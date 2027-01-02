import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Versions of the plugin and theme from the tags of the repository, and the zip
 * files of an update, for the tests in specs/updates/.
 */

const REPO = path.resolve(import.meta.dirname, '../../..');
const PLUGIN = 'plugins/graphic_data_plugin';
const THEME = 'themes/graphic_data_theme';

/** The version number that the update has: higher than any that is released. */
export const UPDATE = '99.0.0';

const git = (args: string[], options: { env?: Record<string, string>; input?: string } = {}) =>
    execFileSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'], input: options.input, env: { ...process.env, ...options.env } }).trim();

/** Releases by version, newest first. The tags are not all written alike: v1.13.0, but v.1.12.0. */
export function releases(tags: string[]): { version: string; tag: string }[] {
    return tags
        .map((tag) => ({ tag, version: tag.match(/^v\.?(\d+\.\d+\.\d+)$/)?.[1] ?? '' }))
        .filter(({ version }) => version)
        .sort((a, b) => b.version.localeCompare(a.version, 'en', { numeric: true }));
}

/** The tag of a version, or of the latest release. */
function tagOf(version: string): { version: string; tag: string } {
    const all = releases(git(['tag', '--list', 'v*']).split('\n'));
    const found = version === 'latest' ? all[0] : all.find((release) => release.version === version);
    if (!found) throw new Error(`The repository on this computer has no tag for version ${version}. Get them with: git fetch --tags`);
    return found;
}

/** The number of a version: `latest` is the latest release. */
export const versionNumber = (version: string): string => tagOf(version).version;

/** Put the plugin and theme of a version in a folder. */
export function extractVersion(version: string, dir: string): { plugin: string; theme: string } {
    return unpack(dir, tagOf(version).tag);
}

function unpack(dir: string, tree: string, env?: Record<string, string>): { plugin: string; theme: string } {
    fs.mkdirSync(dir, { recursive: true });
    const archive = path.join(dir, 'source.tar');
    git(['archive', `--output=${archive}`, tree, PLUGIN, THEME], { env });
    execFileSync('tar', ['-xf', archive, '-C', dir]);
    fs.rmSync(archive);
    return { plugin: path.join(dir, PLUGIN), theme: path.join(dir, THEME) };
}

/**
 * The plugin and theme as they are in the working tree, as a tree of Git: the
 * files that Git knows or would add. Git keeps what it needs for this in `dir`,
 * and the repository stays as it is.
 *
 * @param version Gives them this version number.
 */
function workingTree(dir: string, version?: string) {
    const objects = path.join(dir, 'objects');
    fs.mkdirSync(objects, { recursive: true });
    const env = {
        GIT_INDEX_FILE: path.join(dir, 'index'),
        GIT_OBJECT_DIRECTORY: objects,
        GIT_ALTERNATE_OBJECT_DIRECTORIES: path.resolve(REPO, git(['rev-parse', '--git-path', 'objects'])),
    };
    git(['read-tree', 'HEAD'], { env });
    git(['add', '--all', '--', PLUGIN, THEME], { env });
    for (const [file, line] of !version ? [] : [[`${PLUGIN}/graphic_data_plugin.php`, /^( \* Version: +)[\d.]+$/m], [`${THEME}/style.css`, /^(Version: )[\d.]+$/m]] as const) {
        const text = fs.readFileSync(path.join(REPO, file), 'utf8');
        if (!line.test(text)) throw new Error(`No version number in ${file}`);
        const blob = git(['hash-object', '-w', '--stdin'], { env, input: text.replace(line, `$1${version}`) });
        git(['update-index', '--cacheinfo', `100644,${blob},${file}`], { env });
    }
    return { env, tree: git(['write-tree'], { env }) };
}

export type Update = {
    /** The zip file on this computer. */
    zip: string;
    /** The files in it, in the folder of the plugin or theme. */
    files: string[];
};

/** The zip files of a release, made from the working tree, with the version number UPDATE. */
export function makeUpdate(dir: string): { plugin: Update; theme: Update } {
    const { env, tree } = workingTree(dir, UPDATE);
    const make = (folder: string): Update => {
        const zip = path.join(dir, `${path.basename(folder)}.zip`);
        git(['archive', '--format=zip', `--output=${zip}`, `${tree}:${path.dirname(folder)}`, path.basename(folder)], { env });
        return { zip, files: git(['-c', 'core.quotePath=false', 'ls-tree', '-r', '--name-only', `${tree}:${folder}`], { env }).split('\n') };
    };
    return { plugin: make(PLUGIN), theme: make(THEME) };
}

/** Put the plugin and theme of the working tree in a folder, as a release would have them. */
export function extractWorkingTree(dir: string): { plugin: string; theme: string } {
    const { env, tree } = workingTree(path.join(dir, 'git'));
    return unpack(dir, tree, env);
}
