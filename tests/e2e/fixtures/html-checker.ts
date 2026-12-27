import type { TestInfo } from '@playwright/test';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { promisify } from 'node:util';

/**
 * Checks HTML against WordPress's coding standards for HTML
 * (https://developer.wordpress.org/coding-standards/wordpress-coding-standards/html/):
 *
 * - it has to be valid. The W3C's Nu Html Checker decides; it runs on this
 *   computer, so no page is sent anywhere.
 * - tags and attributes are written in lowercase, values in quotes, and the
 *   slash of a self-closing tag after a space.
 *
 * It judges what the server sends. Browsers repair mistakes, so a page that has
 * been loaded no longer shows most of them.
 */
export type HtmlDocument = {
    /** What to call it in messages. */
    name: string;
    html: string;
    /** Only mistakes from the first match of `from` up to `to` count: the rest is not ours. */
    only?: { from: RegExp; to?: RegExp };
};
export type HtmlProblem = { rule: 'valid' | 'lowercase' | 'quotes' | 'slash'; message: string; line: number; extract: string };

type Message = { type: string; subType?: string; url: string; message: string; lastLine?: number; lastColumn?: number; extract?: string; hiliteStart?: number; hiliteLength?: number };

/** The validator uses the computer's Java 11 or later. Without one it downloads its own, once, into node_modules. */
async function validate(files: string[]): Promise<Message[]> {
    const require = createRequire(import.meta.url);
    const jar = String(require('vnu-jar'));
    const java: string = await require('vnu-jar/vnu-java-downloader.js').resolveJava();
    const { stdout } = await promisify(execFile)(java, ['-jar', jar, '--format', 'json', '--stdout', '--exit-zero-always', ...files], { maxBuffer: 256 * 1024 * 1024 });
    return JSON.parse(stdout).messages;
}

/**
 * Stylelint checks our stylesheets, so CSS only counts in `style` attributes. The
 * validator knows less CSS than browsers do: "doesn't exist" can be a new property.
 */
const isNoMistake = ({ message, extract = '' }: Message) => message.startsWith('CSS:') && (!/\sstyle\s*=/.test(extract) || /doesn.t exist/.test(message));

/** How much the validator quotes after a mistake. */
const AFTER = 6;

/**
 * The validator's quote of a mistake and the HTML around it. It reads a page in blocks,
 * and cuts the quote off where one ends; the rest is taken from the page. Otherwise a known
 * mistake would look like a new one whenever a page grows to just the wrong length.
 */
function quote({ extract = '', hiliteStart = 0, hiliteLength = 0 }: Message, html: string, at: number): string {
    const after = extract.length - hiliteStart - hiliteLength;
    return extract && after < AFTER ? extract + html.slice(at + 1 + after, at + 1 + AFTER) : extract;
}

export async function checkHtml(documents: HtmlDocument[], testInfo: TestInfo): Promise<Map<string, HtmlProblem[]>> {
    const folder = testInfo.outputPath('html');
    fs.mkdirSync(folder, { recursive: true });
    const files = documents.map(({ html }, i) => {
        const file = path.join(folder, `${i}.html`);
        fs.writeFileSync(file, html);
        return file;
    });
    // All at once: starting the validator takes longer than checking a page.
    const messages = await validate(files);
    // Nothing but silence would look the same as nothing wrong.
    const stopped = messages.filter(({ type }) => type === 'non-document-error');
    if (stopped.length) throw new Error(`The validator failed: ${stopped.map(({ message }) => message).join('\n')}`);

    const found = new Map<string, HtmlProblem[]>();
    documents.forEach(({ name, html, only }, i) => {
        const from = only ? html.search(only.from) : 0;
        if (from < 0) throw new Error(`${name}: nothing matches ${only!.from}`);
        const length = only?.to ? html.slice(from).search(only.to) : -1;
        const to = length < 0 ? html.length : from + length;

        const starts = [0];
        for (let at = html.indexOf('\n'); at >= 0; at = html.indexOf('\n', at + 1)) starts.push(at + 1);
        const problems: (HtmlProblem & { at: number })[] = messages
            .filter((message) => message.type === 'error' && message.url.endsWith(`/${path.basename(folder)}/${i}.html`) && !isNoMistake(message))
            .map((message) => {
                const line = message.lastLine ?? 1;
                const at = starts[line - 1] + (message.lastColumn ?? 1) - 1;
                return { rule: 'valid', message: message.message, line, extract: quote(message, html, at).replace(/\s+/g, ' ').trim(), at };
            });
        problems.push(...writtenWrong(html).map(({ at, ...problem }) => ({ ...problem, at, line: html.slice(0, at).split('\n').length })));
        found.set(name, problems.filter(({ at }) => at >= from && at < to).sort((a, b) => a.at - b.at).map(({ at, ...problem }) => problem));
    });
    await testInfo.attach('html-problems.json', { body: JSON.stringify(Object.fromEntries(found), null, 2), contentType: 'application/json' });
    return found;
}

/** What WordPress asks for and a validator accepts. */
export function writtenWrong(html: string): (Omit<HtmlProblem, 'line'> & { at: number })[] {
    // The same length, so that positions stay right. SVG has names with capitals.
    const blank = (text: string) => text.replace(/[^\n]/g, ' ');
    const markup = html
        .replace(/<!--[\s\S]*?-->/g, blank)
        .replace(/(<(script|style|textarea|title|svg)\b(?:"[^"]*"|'[^']*'|[^>"'])*>)([\s\S]*?)(?=<\/\2\s*>)/gi, (_, tag: string, _name, content: string) => tag + blank(content));

    const wrong: (Omit<HtmlProblem, 'line'> & { at: number })[] = [];
    for (const match of markup.matchAll(/<(\/?)([a-z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi)) {
        const [tag, end, name, rest] = match;
        const add = (rule: HtmlProblem['rule'], message: string) => wrong.push({ rule, message, extract: tag.replace(/\s+/g, ' ').slice(0, 160), at: match.index });
        if (/[A-Z]/.test(name)) add('lowercase', `The tag "${name}" is not in lowercase.`);
        if (end) continue;
        if (/\S\/$/.test(tag.slice(0, -1))) add('slash', `There is no space before the slash of "${name}".`);
        if (name.toLowerCase() === 'svg') continue;
        for (const [, attribute, value] of rest.replace(/\/$/, '').matchAll(/([^\s=/"']+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"']+))?/g)) {
            if (/[A-Z]/.test(attribute)) add('lowercase', `The attribute "${attribute}" is not in lowercase.`);
            if (value && !/^["']/.test(value)) add('quotes', `The value of "${attribute}" is not in quotes.`);
        }
    }
    return wrong;
}
