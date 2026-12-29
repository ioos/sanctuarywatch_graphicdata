import type { Page } from '@playwright/test';
import type { HtmlDocument } from './html-checker';

/**
 * The HTML that our scripts give to the browser as text: innerHTML and the like.
 *
 * The browser repairs mistakes in it at once: it closes what isn't closed, and
 * drops end tags that don't belong. So they can't be found in the page
 * afterwards, only in the text itself, on its way to the browser. Elements that
 * scripts make one by one (createElement) can't have such mistakes.
 */
type Piece = { html: string; parent: string; by: string };

/** Runs in the page, before its own scripts. */
function record(): void {
    const report = (window as any).gdWrittenHtml as (piece: Piece) => void;
    const note = (html: unknown, parent: Node | null) => {
        const text = String(html ?? '');
        const tag = parent instanceof Element ? parent.tagName.toLowerCase() : 'div';
        // Drawings have rules of their own, and the content of these elements isn't HTML.
        const isDrawing = parent instanceof Element && parent.namespaceURI !== 'http://www.w3.org/1999/xhtml';
        if (!/[<&]/.test(text) || isDrawing || ['style', 'script', 'textarea', 'title'].includes(tag)) return;
        const callers = [...(new Error().stack ?? '').matchAll(/(https?:\/\/[^\s()]+?):(\d+):\d+/g)];
        // jQuery passes on what others give it.
        const caller = callers.find(([, url]) => !/\/jquery[^/]*\.js/.test(url));
        if (caller) report({ html: text, parent: tag, by: `${new URL(caller[1]).pathname}:${caller[2]}` });
    };
    for (const [type, name] of [[Element, 'innerHTML'], [Element, 'outerHTML'], [ShadowRoot, 'innerHTML']] as const) {
        const { get, set } = Object.getOwnPropertyDescriptor(type.prototype, name)!;
        Object.defineProperty(type.prototype, name, {
            configurable: true,
            enumerable: true,
            get,
            set(this: Element, html) {
                note(html, name === 'outerHTML' ? this.parentNode : this);
                set!.call(this, html);
            },
        });
    }
    const { insertAdjacentHTML } = Element.prototype;
    Element.prototype.insertAdjacentHTML = function (where, html) {
        note(html, /^(beforebegin|afterend)$/i.test(where) ? this.parentNode : this);
        insertAdjacentHTML.call(this, where, html);
    };
    const { createContextualFragment } = Range.prototype;
    Range.prototype.createContextualFragment = function (html) {
        note(html, this.startContainer);
        return createContextualFragment.call(this, html);
    };
}

/** Our scripts, and those in the page of a figure itself. Plotly, Leaflet and others come from elsewhere. */
const OURS = /^\/wp-content\/(plugins\/graphic_data_plugin|themes\/graphic_data_theme|data)\//;

/** Elements that only make sense within others. */
const WITHIN: Record<string, string[]> = {
    li: ['ul'], summary: ['details'], figcaption: ['figure'], option: ['select'], dt: ['dl'], dd: ['dl'],
    thead: ['table'], tbody: ['table'], tr: ['table'], th: ['table', 'tr'], td: ['table', 'tr'],
};

/**
 * Record what our scripts write on a page. Call this before opening the page.
 *
 * @returns A function that gives what was written until then, each text once, in
 *          the element it was written to. The names say which line of code did it.
 */
export async function recordWrittenHtml(page: Page): Promise<() => HtmlDocument[]> {
    const pieces = new Map<string, Piece>();
    // Not a list in the page: that would be gone with the page.
    await page.exposeBinding('gdWrittenHtml', (_source, piece: Piece) => {
        if (OURS.test(piece.by)) pieces.set(JSON.stringify(piece), piece);
    });
    await page.addInitScript(record);
    return () =>
        [...pieces.values()].map(({ html, parent, by }, i) => {
            const around = [...(WITHIN[parent] ?? []), /^(html|body|template|details)$/.test(parent) || parent.includes('-') ? 'div' : parent];
            const open = around.map((tag) => (tag === 'a' ? '<a href="#">' : `<${tag}>`)).join('');
            const close = around.reverse().map((tag) => `</${tag}>`).join('');
            return {
                // One line of code can write many texts, and results are kept by name.
                name: `${by.replace(/^\/wp-content\/(plugins|themes)\//, '')} in <${parent}>, text ${i + 1}`,
                // On one line, so that line 1 of the text is line 1.
                html: `<!doctype html><html lang="en"><head><title>Test</title></head><body>${open}<!--text-->${html}${close}</body></html>`,
                // With the elements around it: if a <div> isn't closed, or closed twice, the mistake shows there.
                only: { from: /<body>/ },
            };
        });
}
