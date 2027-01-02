import { execFileSync } from 'node:child_process';
import { releases } from '../fixtures/older-versions.ts';

/**
 * Fetches the versions that the tests in specs/updates/ start from: 1.9.0 and the
 * latest release. For GitHub, which only gets the newest commit, without tags. On
 * your own computer, `git fetch --tags` does.
 */
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const all = releases(git('ls-remote', '--tags', '--refs', 'origin').split('\n').map((line) => line.split('refs/tags/')[1] ?? ''));
const tags = [all[0], all.find(({ version }) => version === '1.9.0')].map((release) => {
    if (!release) throw new Error('The repository on GitHub has no release, or not 1.9.0.');
    return `refs/tags/${release.tag}:refs/tags/${release.tag}`;
});
git('fetch', '--depth=1', 'origin', ...tags);
console.log(`Fetched ${tags.map((tag) => tag.split(':')[0]).join(' and ')}.`);
