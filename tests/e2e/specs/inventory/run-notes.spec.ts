import fs from 'node:fs';
import path from 'node:path';
import { SKIPPED, SLOW } from '../../fixtures/known-slow-and-skipped';
import { test, expect } from '../../fixtures/playground';
import { compare, markdown, type Ran } from '../../fixtures/run-notes';

/** The notes on slow and skipped tests that GitHub shows with each run. */

const ran = (more: Partial<Ran>): Ran => ({ file: 'forms/pages.spec.ts', title: 'a test', device: 'desktop', minutes: 1, ...more });

test('a skipped test is fine if it is on the list for that device', () => {
    const skipped = { file: 'frontend/modals.spec.ts', title: 'Escape closes a modal', skipped: 'Needs a keyboard.' };
    const notes = compare([ran({ ...skipped, device: 'phone' }), ran({ ...skipped, device: 'desktop' }), ran({ skipped: '' })]);
    expect(notes.skipped).toEqual([{ test: 'frontend/modals.spec.ts › Escape closes a modal', device: 'phone', why: 'Needs a keyboard' }]);
    expect(notes.unexpected.map(({ test: name, device }) => `${name}, ${device}`)).toEqual(['frontend/modals.spec.ts › Escape closes a modal, desktop', 'forms/pages.spec.ts › a test, desktop']);
    expect(markdown(notes)).toContain('- specs/forms/pages.spec.ts › a test (computer): no reason given');
    expect(markdown(notes)).not.toContain('✅');
});

test('a test on the list that is not skipped is mentioned', () => {
    expect(compare([ran({ file: 'frontend/modals.spec.ts', title: 'Escape closes a modal', device: 'phone' })]).outdated).toEqual(['frontend/modals.spec.ts › Escape closes a modal (phone)']);
});

test('a slow file is fine up to its limit', () => {
    const file = 'figures/life.spec.ts';
    const { minutes } = SLOW[file];
    // Its tests together, for each device by itself.
    const half = ran({ file, minutes: minutes / 2 });
    const fine = compare([half, { ...half, title: 'another' }, { ...half, device: 'phone' }, ran({ minutes: 4.9 })]);
    expect(fine.slow.map((slow) => `${slow.file}, ${slow.device}`)).toEqual([`${file}, desktop`, `${file}, phone`]);
    expect(fine.tooSlow).toEqual([]);
    expect(markdown(fine)).toContain('✅');

    const slower = compare([half, { ...half, title: 'another', minutes }, ran({ minutes: 5.1 })]);
    expect(slower.tooSlow.map((slow) => slow.file)).toEqual([file, 'forms/pages.spec.ts']);
    expect(markdown(slower)).toContain('specs/forms/pages.spec.ts (computer) took 5.1 min; it is not on the list of slow files');
});

test('the files on the lists exist', () => {
    const files = [...Object.keys(SLOW), ...SKIPPED.flatMap(({ tests }) => tests.map((name) => name.split(' › ')[0]))];
    expect(files.filter((file) => !fs.existsSync(path.resolve(import.meta.dirname, '..', file)))).toEqual([]);
});
