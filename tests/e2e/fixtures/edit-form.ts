import type { Locator, Page, Request } from '@playwright/test';
import { expect } from './playground';

export type FormType = 'instance' | 'scene' | 'modal' | 'figure' | 'about';

/** A field, as create_*_fields() describes it. `name` is the one in the form. */
export type Field = {
    name: string;
    id: string;
    group: string | null;
    type: string;
    title: string;
    max?: number;
    options?: string[];
};

export type Values = Record<string, string>;
export type Messages = { errors: string[]; warnings: string[]; saved: boolean };

type Php = (code: string) => Promise<any>;

/** What the form of a content type has, from the plugin itself, so that new fields are noticed. */
export function fieldsOf(php: Php, type: FormType): Promise<Field[]> {
    return php(`
        foreach (get_declared_classes() as $class) {
            if (0 === strpos($class, 'Graphic_Data') && method_exists($class, 'create_${type}_fields')) break;
        }
        $fields = array();
        // A figure's are in sections.
        foreach ((new ReflectionClass($class))->newInstanceWithoutConstructor()->{'create_${type}_fields'}(true) as $field) {
            $fields = array_merge($fields, isset($field['type']) ? array($field) : $field['fields']);
        }
        $list = array();
        $add = function ($field, $group) use (&$list) {
            if (in_array($field['type'], array('button', 'content', 'notice'), true)) return;
            $list[] = array(
                'name' => $group ? $group . '[' . $field['id'] . ']' : $field['id'],
                'id' => $field['id'], 'group' => $group, 'type' => $field['type'],
                'title' => isset($field['title']) ? $field['title'] : '',
                'max' => isset($field['max']) ? (int) $field['max'] : null,
                'options' => isset($field['options']) && 'select' === $field['type'] ? array_map('strval', array_keys($field['options'])) : null,
            );
        };
        foreach ($fields as $field) {
            if ('fieldset' === $field['type']) foreach ($field['fields'] as $inner) $add($inner, $field['id']);
            else $add($field, null);
        }
        return $list;`);
}

/** The custom fields stored for a post. A refused save must leave them alone. */
export function storedFields(php: Php, id: number): Promise<Record<string, unknown>> {
    return php(`
        $stored = array();
        foreach (get_post_meta(${id}) as $key => $value) if ('_' !== $key[0]) $stored[$key] = maybe_unserialize($value[0]);
        ksort($stored);
        return $stored;`);
}

export const storedTitle = (php: Php, id: number): Promise<string> => php(`return get_post(${id})->post_title;`);

/** Keep a post as it is now, to go back to. */
export const keepPost = (php: Php, id: number): Promise<unknown> =>
    php(`
        global $wpdb;
        update_option('gd_e2e_post_${id}', array('post' => $wpdb->get_row("SELECT * FROM $wpdb->posts WHERE ID = ${id}", ARRAY_A), 'meta' => get_post_meta(${id})), false);`);

/** Put a post back as it was kept, and forget all messages and refused values. */
export const restorePost = (php: Php, id: number): Promise<unknown> =>
    php(`
        global $wpdb;
        $kept = get_option('gd_e2e_post_${id}');
        if (false === $wpdb->update($wpdb->posts, $kept['post'], array('ID' => ${id}))) throw new Exception($wpdb->last_error);
        $wpdb->delete($wpdb->postmeta, array('post_id' => ${id}));
        foreach ($kept['meta'] as $key => $values) foreach ($values as $value) $wpdb->insert($wpdb->postmeta, array('post_id' => ${id}, 'meta_key' => $key, 'meta_value' => $value));
        $wpdb->query("DELETE FROM $wpdb->options WHERE option_name LIKE '%transient%user%'");
        wp_cache_flush();`);

/** The edit screen of an Instance, Scene, Modal, Figure or About page, used as an editor does. */
export class EditForm {
    private readonly pending = new Set<Request>();

    constructor(
        readonly page: Page,
        readonly type: FormType,
    ) {
        page.on('request', (request) => this.pending.add(request));
        page.on('requestfinished', (request) => this.pending.delete(request));
        page.on('requestfailed', (request) => this.pending.delete(request));
        page.on('framenavigated', (frame) => frame === page.mainFrame() && this.pending.clear());
    }

    /** The form has everything it asked for. */
    protected async quiet(): Promise<void> {
        for (let still = 0; still < 3; still = this.pending.size ? 0 : still + 1) await this.page.waitForTimeout(100);
    }

    async open(url: string): Promise<this> {
        await this.page.goto(url);
        await this.ready();
        return this;
    }

    openNew(): Promise<this> {
        return this.open(`/wp-admin/post-new.php?post_type=${this.type}`);
    }

    /** The scripts of the form have run, and its text editors have started. */
    async ready(): Promise<void> {
        await expect(this.page.locator('.exopite-sof-wrapper')).toBeVisible();
        await this.page.waitForFunction(() => {
            const areas = [...document.querySelectorAll<HTMLElement>('form#post textarea.wp-editor-area')];
            const { tinymce } = window as any;
            return document.readyState === 'complete' && areas.every((area) => tinymce?.get(area.id)?.initialized);
        });
        if (this.type === 'figure') {
            // The settings of an interactive figure are drawn after its data file is read.
            await expect(this.page.locator('#graphType')).toBeAttached();
            await this.quiet();
            await this.page.locator('.gd-figure-title-formatting').evaluate((details) => ((details as HTMLDetailsElement).open = true));
        }
        if (this.type === 'modal') {
            // Its lists and preview are fetched, and for a second it takes changes for its own (isPageLoad in admin-modal.js).
            await this.page.waitForTimeout(1_200);
            await this.quiet();
        }
    }

    control(name: string): Locator {
        // A checkbox follows a hidden field of the same name, for when it isn't checked.
        return this.page.locator(`form#post [name="${name}"]:not([type="hidden"][value="no"])`);
    }

    /** The row of a field: its title, help and control. */
    row(name: string): Locator {
        return this.control(name).locator('xpath=ancestor::*[contains(concat(" ", @class, " "), " exopite-sof-field ")][1]');
    }

    async set(name: string, value: string): Promise<void> {
        const control = this.control(name);
        const kind = await control.evaluate((el) => (el.classList.contains('wp-editor-area') ? 'editor' : el.classList.contains('exopite-sof-ace-editor-textarea') ? 'code' : (el as HTMLInputElement).type));
        if (kind === 'editor') {
            await control.evaluate((el, html) => {
                const editor = (window as any).tinymce.get(el.id);
                editor.setContent(html);
                editor.fire('change');
                editor.save();
            }, value);
        } else if (kind === 'code') {
            await this.row(name).locator('.exopite-sof-ace-editor').evaluate((el, text) => (window as any).ace.edit(el).setValue(text, -1), value);
        } else if (kind === 'checkbox') {
            await control.setChecked(value === 'yes');
        } else if (kind === 'select-one') {
            await control.selectOption(value === '' ? await this.blankOption(name) : value);
            // These fetch the choices of other lists. An editor sees those change; so wait for them.
            if (['modal_location', 'modal_scene', 'modal_icons', 'location', 'figure_scene', 'figure_modal', 'figure_path'].includes(name)) await this.quiet();
        } else if (kind === 'range') {
            await control.fill(value);
        } else {
            await control.fill(value);
            await control.blur();
        }
    }

    /** The choices of a drop-down list, without the blank one. */
    async options(name: string): Promise<string[]> {
        return (await this.allOptions(name)).filter((value) => value.trim() !== '');
    }

    private allOptions(name: string): Promise<string[]> {
        return this.control(name).locator('option').evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
    }

    /** The blank choice of a list is '' in some, and a space in others. */
    private async blankOption(name: string): Promise<string> {
        const blank = (await this.allOptions(name)).find((value) => value.trim() === '');
        if (blank === undefined) throw new Error(`${name} has no blank choice.`);
        return blank;
    }

    async setAll(values: Values): Promise<void> {
        for (const [name, value] of Object.entries(values)) await this.set(name, value);
    }

    /** What the visible fields hold. A checkbox holds 'yes' or ''. */
    async values(names?: string[]): Promise<Values> {
        return this.page.evaluate((only) => {
            (window as any).tinymce?.triggerSave();
            const found: Record<string, string> = {};
            for (const el of document.querySelectorAll<HTMLInputElement>('form#post .exopite-sof-field [name], form#post [name="post_title"]')) {
                const row = el.closest<HTMLElement>('.exopite-sof-field');
                // A blank choice is '' in some lists, and a space in others.
                if (only ? only.includes(el.name) : !row || row.offsetParent) found[el.name] = el.tagName === 'SELECT' ? el.value.trim() : el.type === 'checkbox' && !el.checked ? '' : el.value;
            }
            return found;
        }, names ?? null);
    }

    /** Click Save, and read what the edit screen says afterwards. */
    async save(): Promise<Messages> {
        // WordPress saves a draft of a new title, and takes no click until it has.
        await expect(this.page.locator('#publish')).not.toHaveClass(/disabled/);
        await this.saving(() => this.page.locator('#publish').click(), (await this.savesTwice()) ? 2 : 1);
        return this.messages();
    }

    /** Do something that saves the post, and wait for the edit screen that follows. */
    async saving(act: () => Promise<unknown>, times = 1): Promise<void> {
        const saved = (async () => {
            for (let i = 0; i < times; i++) {
                await this.page.waitForResponse((response) => response.request().method() === 'POST' && response.url().includes('/wp-admin/post.php'), { timeout: 60_000 });
                await this.page.waitForEvent('load', { timeout: 60_000 });
            }
        })();
        await Promise.all([saved, act()]);
        await expect(this.page).toHaveURL(/post\.php\?post=\d+&action=edit/);
        await this.ready();
    }

    /** A new, published figure is saved to get an ID, and again with its standalone pages (FIG-20). */
    private async savesTwice(): Promise<boolean> {
        if (this.type !== 'figure' || !this.page.url().includes('post-new.php')) return false;
        const { figure_published, figure_path } = await this.values(['figure_published', 'figure_path']);
        const graph = await this.page.locator('#graphType').inputValue();
        return figure_published === 'published' && (figure_path !== 'Interactive' || ['Image Carousel', 'Image Comparison Slider'].includes(graph));
    }

    /** Send the form as Save does, without looking at the answer. */
    async sendOnly(): Promise<void> {
        await this.page.evaluate(async () => {
            (window as any).tinymce?.triggerSave();
            const form = document.querySelector<HTMLFormElement>('form#post')!;
            // A field of the form is named "action" as well.
            await fetch(form.getAttribute('action')!, { method: 'POST', body: new FormData(form), redirect: 'manual' });
        });
    }

    async messages(): Promise<Messages> {
        const list = (kind: string) =>
            this.page.locator(`.notice.notice-${kind}`, { hasText: new RegExp(`(Error or errors|Warning or warnings) in ${this.type}`) }).locator('li').allInnerTexts();
        return {
            errors: (await list('error')).map((text) => text.trim()),
            warnings: (await list('warning')).map((text) => text.trim()),
            saved: await this.page.locator('.notice.notice-info', { hasText: /created or updated/i }).isVisible(),
        };
    }

    /** The post that is open. */
    async id(): Promise<number> {
        return Number(await this.page.locator('#post_ID').inputValue());
    }
}

/** Text that a careless form would change. */
export const trickyText = (label: string) => `${label} 'single' "double" & é ñ 日本 100% \\ < ok`;
export const richText = (label: string) => `<p>${label} <strong>bold</strong> <em>é ñ 日本</em> "quoted" &amp; 100%</p>\n<p>Second <a href="https://example.com/a?b=1&amp;c=2">line</a></p>`;

/** Links to unreachable.example.com fail the check that the forms make of a link. All others pass it, unasked. */
export const UNREACHABLE = 'https://unreachable.example.com/page';
export function failUnreachableLinks(php: Php): Promise<unknown> {
    return php(`
        file_put_contents(WPMU_PLUGIN_DIR . '/gd-unreachable-links.php', <<<'PHP'
        <?php
        add_filter('graphic_data_skip_url_accessibility_check', function ($skip, $url) { return false === strpos($url, 'unreachable.example.com'); }, 20, 2);
        add_filter('pre_http_request', function ($done, $args, $url) {
            return false === strpos($url, 'unreachable.example.com') ? $done : array('headers' => array(), 'body' => '', 'response' => array('code' => 404, 'message' => 'Not Found'), 'cookies' => array());
        }, 10, 3);
        PHP);`);
}
