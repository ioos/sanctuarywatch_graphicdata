import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '../../fixtures/playground';

/**
 * The page "Playwright tests" of the documentation has every test, and none
 * that is gone. When this fails, change the page:
 * docs/developers/playwright-tests.md.
 *
 * Each file has a section there that starts with its name, such as
 * `frontend/site.spec.ts`, and then a list of its tests:
 *
 *   - a test
 *   - a test *(phones only)*                      a note, left out here
 *   - refused: no title; no image                 "refused: no title" and "refused: no image"
 *   - it opens, for each of these: Table; Map     "Table: it opens" and "Map: it opens"
 *   - **two posts**                               test.describe('two posts'), with its tests below it
 *     - each shows its own messages
 *   - refused:                                    as above, for longer names
 *     - everything that is required left blank
 */
const root = path.resolve(import.meta.dirname, '../..');
const PAGE = path.resolve(root, '../../docs/developers/playwright-tests.md');
const FOR_EACH = ', for each of these: ';

/** The tests in a section, with the describe() they are in if the page names it. `real` are the names of its file. */
function testsIn(section: string, real: Set<string>): string[] {
    const found: string[] = [];
    let parent = '';
    for (const [, indent, line] of section.matchAll(/^( *)- (.+)$/gm)) {
        const text = line.replace(/ \*\([^)]*\)\*/, '').replaceAll('&lt;', '<').replaceAll('`', '');
        if (!indent) parent = '';
        const describe = text.match(/^\*\*(.+)\*\*$/)?.[1];
        if (describe) parent = `${describe} › `;
        else if (text.endsWith(':')) parent = `${text} `;
        else if (real.has(parent + text)) found.push(parent + text);
        else if (text.includes(FOR_EACH)) {
            const [name, each] = text.split(FOR_EACH);
            found.push(...each.split('; ').map((one) => `${parent}${one}: ${name}`));
        } else {
            const [name, ...each] = text.split(': ');
            found.push(...(each.length ? each.join(': ').split('; ').map((one) => `${parent}${name}: ${one}`) : [parent + text]));
        }
    }
    return found;
}

/** What to change on the page. The tests of each file are named with every describe() they are in. */
function compare(page: string, files: Record<string, string[][]>): string[] {
    const sections = new Map([...page.matchAll(/^`(\S+\.spec\.ts)`([\s\S]*?)(?=^#|(?![\s\S]))/gm)].map(([, file, section]) => [file, section]));
    const wrong = [...sections.keys()].filter((file) => !files[file]).map((file) => `${file}: gone, but on the page`);
    for (const [file, tests] of Object.entries(files)) {
        const section = sections.get(file);
        if (section === undefined) {
            wrong.push(`${file}: has no section`);
            continue;
        }
        // The page may leave out a describe(), such as one that all tests of the file are in.
        const names = tests.map((parts) => parts.map((_, i) => parts.slice(i).join(' › ')));
        const listed = testsIn(section, new Set(names.flat()));
        wrong.push(...names.filter((name) => !name.some((one) => listed.includes(one))).map(([name]) => `${file}: "${name}" is not on the page`));
        wrong.push(...listed.filter((one) => !names.some((name) => name.includes(one))).map((one) => `${file}: "${one}" is on the page, but there is no such test`));
    }
    return wrong;
}

test('every test is on the page of the documentation, and none that is gone', () => {
    type Suite = { title: string; file: string; specs: { title: string }[]; suites?: Suite[] };
    // The page has every test, also those that only run at night, or with MySQL.
    const env = { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(GD_|PLAYWRIGHT_|TEST_)/.test(name))), GD_PICTURES: 'after', GD_FULL: '1', GD_DB: 'mysql' };
    const cli = path.join(root, 'node_modules/@playwright/test/cli.js');
    const list = (config: string): Suite[] =>
        JSON.parse(execFileSync(process.execPath, [cli, 'test', `--config=${config}`, '--list', '--reporter=json', '--project=desktop'], { cwd: root, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })).suites;
    const files: Record<string, string[][]> = {};
    const collect = (suite: Suite, file: string, above: string[]) => {
        for (const { title } of suite.specs) (files[file] ??= []).push([...above, title]);
        for (const inner of suite.suites ?? []) collect(inner, file, [...above, inner.title]);
    };
    for (const suite of list('playwright.config.ts')) collect(suite, suite.file, []);
    for (const suite of list('pictures.config.ts')) collect(suite, `pictures/${suite.file}`, []);
    expect(Object.keys(files).length).toBeGreaterThan(60);

    expect(compare(fs.readFileSync(PAGE, 'utf8'), files), 'change docs/developers/playwright-tests.md').toEqual([]);
});

test('the comparison with that page finds what is missing and what is gone', () => {
    const page = [
        '### Forms', '', '`a.spec.ts`. About forms.', '',
        '- opens *(phones only)*', '- stays; and closes', '- refused: no title; no image', '- it draws, for each of these: `Map`; Table',
        '- **two tabs**', '  - each has its own', '- saved:', '  - a &lt; b', '', '### Other', '', '`b.spec.ts`', '', '- works', '', '## The end', '', '- not a test',
    ].join('\n');
    const files = {
        'a.spec.ts': [['form', 'opens'], ['form', 'stays; and closes'], ['refused: no title'], ['refused: no image'], ['Map: it draws'], ['Table: it draws'], ['two tabs', 'each has its own'], ['saved: a < b']],
        'b.spec.ts': [['works']],
    };
    expect(compare(page, files)).toEqual([]);
    expect(compare(page, { ...files, 'b.spec.ts': [['works well']], 'c.spec.ts': [['new']] })).toEqual([
        'b.spec.ts: "works well" is not on the page',
        'b.spec.ts: "works" is on the page, but there is no such test',
        'c.spec.ts: has no section',
    ]);
    const { 'b.spec.ts': _, ...rest } = files;
    expect(compare(page, { ...rest, 'a.spec.ts': files['a.spec.ts'].slice(0, -2) })).toEqual([
        'b.spec.ts: gone, but on the page',
        'a.spec.ts: "two tabs › each has its own" is on the page, but there is no such test',
        'a.spec.ts: "saved: a < b" is on the page, but there is no such test',
    ]);
});
