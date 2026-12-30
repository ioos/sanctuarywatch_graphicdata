import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import fs from 'node:fs';
import { DEVICES, SKIPPED, SLOW, SLOW_FROM, type Device } from './known-slow-and-skipped';

/**
 * Notes on slow and skipped tests, on the page of each run on GitHub: which there
 * were and why that is fine, or that it isn't. The lists are in
 * known-slow-and-skipped.ts. On other computers it only says what isn't expected.
 */

export type Ran = {
    /** In specs/, such as "forms/scene.spec.ts". */
    file: string;
    title: string;
    device: Device;
    minutes: number;
    /** The reason that the test gives, if it was skipped. */
    skipped?: string;
};
type SlowFile = { file: string; device: Device; minutes: number; most: number; why?: string };
type Skip = { test: string; device: Device; why: string };
export type Notes = { slow: SlowFile[]; tooSlow: SlowFile[]; skipped: Skip[]; unexpected: Skip[]; outdated: string[] };

export function compare(tests: Ran[]): Notes {
    const notes: Notes = { slow: [], tooSlow: [], skipped: [], unexpected: [], outdated: [] };

    const files = new Map<string, SlowFile>();
    for (const { file, device, minutes } of tests) {
        const known = SLOW[file];
        const sum = files.get(`${device} ${file}`) ?? { file, device, minutes: 0, most: known?.minutes ?? SLOW_FROM, why: known?.why };
        sum.minutes += minutes;
        files.set(`${device} ${file}`, sum);
    }
    for (const file of [...files.values()].sort((a, b) => b.minutes - a.minutes)) {
        if (file.minutes > file.most) notes.tooSlow.push(file);
        else if (file.minutes > SLOW_FROM) notes.slow.push(file);
    }

    for (const { file, title, device, skipped } of tests) {
        const test = `${file} › ${title}`;
        const known = SKIPPED.find(({ on, tests: names }) => on.includes(device) && names.includes(test));
        if (skipped !== undefined) (known ? notes.skipped : notes.unexpected).push({ test, device, why: known?.why ?? skipped });
        else if (known) notes.outdated.push(`${test} (${DEVICES[device]})`);
    }
    return notes;
}

const time = (minutes: number) => `${minutes.toFixed(1)} min`;
const count = (number: number, one: string) => `${number} ${one}${number === 1 ? '' : 's'}`;
const tooSlowText = ({ file, device, minutes, most, why }: SlowFile) => `specs/${file} (${DEVICES[device]}) took ${time(minutes)}; ${why ? `up to ${most} is normal` : 'it is not on the list of slow files'}`;
const unexpectedText = ({ test, device, why }: Skip) => `specs/${test} (${DEVICES[device]}): ${why || 'no reason given'}`;

/** For the summary on the page of the run. */
export function markdown({ slow, tooSlow, skipped, unexpected, outdated }: Notes): string {
    const cell = (text: string) => text.replaceAll('|', '\\|').replaceAll('<', '&lt;');
    const lines = ['### Slow and skipped tests', ''];
    if (unexpected.length) lines.push(`❌ **Skipped, but not on purpose as far as the list knows:**`, '', ...unexpected.map((skip) => `- ${cell(unexpectedText(skip))}`), '');
    if (tooSlow.length) lines.push('⚠️ **Slower than expected:**', '', ...tooSlow.map((file) => `- ${cell(tooSlowText(file))}`), '');
    if (!unexpected.length && !tooSlow.length) lines.push('✅ No unexpected slow or skipped tests.', '');

    if (slow.length) {
        lines.push(`**Slow, and that is fine: ${count(slow.length, 'file')}**`, '', '| File in `tests/e2e/specs` | Device | Took | Normal up to | Why |', '|---|---|---|---|---|');
        lines.push(...slow.map(({ file, device, minutes, most, why }) => `| ${file} | ${DEVICES[device]} | ${time(minutes)} | ${most} min | ${cell(why!)} |`), '');
    }
    if (skipped.length) {
        lines.push(`<details><summary><b>Skipped on purpose: ${count(skipped.length, 'test')}</b></summary>`, '', '| Why | Test | Skipped on |', '|---|---|---|');
        for (const why of new Set(skipped.map((skip) => skip.why))) {
            const devices = new Map<string, string[]>();
            for (const skip of skipped) if (skip.why === why) devices.set(skip.test, [...(devices.get(skip.test) ?? []), DEVICES[skip.device]]);
            lines.push(...[...devices].map(([test, on]) => `| ${cell(why)} | ${cell(test)} | ${on.join(', ')} |`));
        }
        lines.push('', '</details>', '');
    }
    if (outdated.length) lines.push('**On the list of skipped tests, but not skipped.** Take them off:', '', ...outdated.map((test) => `- ${cell(test)}`), '');
    lines.push('The lists are in `tests/e2e/fixtures/known-slow-and-skipped.ts`.', '');
    return lines.join('\n');
}

/** GitHub shows these at the top of the run's page. It takes ten of a kind for each step, so all go in one. */
function annotate(kind: 'warning' | 'error', title: string, lines: string[]): void {
    const text = lines.join('\n').replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
    console.log(`\n::${kind} title=${title}::${text}`);
}

export default class RunNotes implements Reporter {
    private tests = new Map<string, Ran>();

    onTestEnd(test: TestCase, result: TestResult): void {
        // The first two are the root and the project; the file is the one in specs/, also
        // for the forms, whose tests are in fixtures/form-suite.ts.
        const [, project, file, ...titles] = test.titlePath();
        const browser = process.env.GD_BROWSER;
        const webkit = browser === 'webkit';
        const device = (browser === 'firefox' ? browser : project === 'touch' ? (webkit ? 'ipad' : 'touch') : webkit ? `safari-${project}` : project) as Device;
        // Without this, it didn't run because something before it failed.
        const skip = [...test.annotations, ...result.annotations].find(({ type }) => type === 'skip' || type === 'fixme');
        if (result.status === 'skipped' && !skip) return;
        const before = this.tests.get(test.id)?.minutes ?? 0;
        this.tests.set(test.id, {
            file: file.replaceAll('\\', '/'),
            title: titles.join(' › '),
            device,
            minutes: before + result.duration / 60_000,
            skipped: result.status === 'skipped' ? (skip!.description ?? '') : undefined,
        });
    }

    async onEnd(): Promise<{ status: FullResult['status'] } | undefined> {
        const notes = compare([...this.tests.values()]);
        const github = !!process.env.CI;
        const help = 'If this is on purpose, add it to tests/e2e/fixtures/known-slow-and-skipped.ts with the reason.';
        const say = (kind: 'warning' | 'error', title: string, lines: string[]) =>
            github ? annotate(kind, title, [...lines, help]) : console.log(`\n  ${title}:\n${lines.map((line) => `    ${line}`).join('\n')}`);
        if (notes.tooSlow.length) say('warning', 'Slower than expected', notes.tooSlow.map(tooSlowText));
        if (notes.unexpected.length) say('error', 'Skipped, but not on the list', notes.unexpected.map(unexpectedText));
        if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown(notes));
        // Elsewhere, a few tests are often run by themselves, and some skip then.
        return github && notes.unexpected.length ? { status: 'failed' } : undefined;
    }

    printsToStdio(): boolean {
        return false;
    }
}
