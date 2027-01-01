import type { Reporter, TestCase, TestResult } from '@playwright/test/reporter';
import fs from 'node:fs';
import path from 'node:path';

/**
 * On GitHub, collects the pictures that differ from the approved ones, or have
 * none yet, in new-pictures/. The folder is laid out like pictures/approved, so
 * approving them means copying them there and committing them.
 */
const FOLDER = path.resolve(import.meta.dirname, '..', 'new-pictures');

export default class NewPictures implements Reporter {
    private readonly pictures: string[] = [];
    private readonly broken: string[] = [];

    onTestEnd(test: TestCase, result: TestResult): void {
        if (result.status === 'passed' || result.status === 'skipped') return;
        const project = test.parent.project()!.name;
        const actual = result.attachments.find(({ name, path: file }) => file && name.endsWith('-actual.png'));
        if (!actual) {
            this.broken.push(`${test.title} (${project})`);
            return;
        }
        const picture = `${project}/${actual.name.replace(/-actual\.png$/, '.png')}`;
        fs.mkdirSync(path.dirname(path.join(FOLDER, picture)), { recursive: true });
        fs.copyFileSync(actual.path!, path.join(FOLDER, picture));
        this.pictures.push(picture);
    }

    onEnd(): void {
        if (!process.env.GITHUB_STEP_SUMMARY) return;
        const { pictures, broken } = this;
        const lines = ['### Pictures', ''];
        if (pictures.length) {
            lines.push(`❌ **Different from the approved picture, or without one: ${pictures.length}**`, '', ...pictures.sort().map((name) => `- ${name}`), '');
            lines.push('Below, download `playwright-report-pictures` to see the difference.', '');
            lines.push('- **Not meant to change?** Correct the plugin or theme.', '- **As it should be?** Download `new-pictures`, unpack it in `tests/e2e/pictures/approved/`, and commit that.', '');
        }
        if (broken.length) lines.push(`❌ **Failed before there was a picture: ${broken.length}**`, '', ...broken.map((name) => `- ${name}`), '');
        if (!pictures.length && !broken.length) lines.push('✅ Every screen looks like its approved picture.', '');
        fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n'));
    }

    printsToStdio(): boolean {
        return false;
    }
}
