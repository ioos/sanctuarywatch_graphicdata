import { expect, type Locator, type Page } from '@playwright/test';
import { finishedLoading } from './loading';

/** Layouts of a scene, which depend on touch and the user agent (TEST-PLAN.md, section 3). */
export type Layout = 'desktop' | 'phone' | 'tablet';

/** The icons every scene of the tutorial but the Overview has, by what a click does. */
export const MODAL_ICONS = {
    Image: 'Image',
    Video: 'Video',
    'Interactive-Bar-Chart': 'Bar Chart',
    'Interactive-Line-Chart': 'Line Chart',
    'Code-Block': 'Code Block',
    Table: 'Table',
    Map: 'Map',
    Slider: 'Slider',
    Gallery: 'Image Gallery',
} as const;
export type ModalIcon = keyof typeof MODAL_ICONS;

/** A scene and its modal, as a visitor uses them on one kind of device. */
export class ScenePage {
    readonly modal: Locator;
    readonly modalTitle: Locator;
    readonly toc: Locator;

    constructor(
        readonly page: Page,
        readonly layout: Layout,
    ) {
        this.modal = page.locator('#myModal');
        this.modalTitle = page.locator('#modal-title');
        this.toc = page.locator('#toc-container');
    }

    /** Open a scene and wait until its icons respond. */
    async open(url: string): Promise<void> {
        const response = await this.page.goto(url);
        expect(response?.status()).toBe(200);
        await this.ready();
    }

    async ready(): Promise<void> {
        if (this.layout === 'phone') {
            await expect(this.page.locator('div.container-fluid [id$="-container"] svg').first()).toBeAttached();
        } else {
            await expect(this.page.locator('#svg1 svg g#icons')).toBeAttached();
            // Added after the scene, just before its icons get their click handlers.
            await expect(this.toc.locator('li').first()).toBeAttached();
        }
    }

    /** An icon: in the scene, or on phones its tile in the grid. */
    icon(name: string): Locator {
        return this.layout === 'phone' ? this.page.locator(`#${name.toLowerCase()}-container`) : this.page.locator(`#svg1 g#icons > g[id="${name}"]`);
    }

    /** The list entry of an icon. Phones have no list. */
    listItem(title: string): Locator {
        return this.toc.getByRole('link', { name: title, exact: true });
    }

    /** On phones, open the section an icon's tile is in. */
    async showTile(name: string): Promise<void> {
        const tile = this.icon(name);
        // All sections show for a moment while the tiles are measured, so a tap
        // on a heading that comes too early is repeated.
        await expect(async () => {
            if (!(await tile.isVisible())) {
                const section = await tile.evaluate((el) => el.closest('.accordion-body')?.id);
                await this.page.locator(`[data-target="${section}"]`).tap({ timeout: 2_000 });
            }
            await this.page.waitForTimeout(100);
            await expect(tile).toBeVisible({ timeout: 500 });
        }).toPass({ timeout: 20_000 });
    }

    /** Click or tap an icon. */
    async activate(name: string): Promise<void> {
        const icon = this.icon(name);
        if (this.layout === 'phone') {
            await this.showTile(name);
            await icon.tap();
        } else {
            // Parts of a drawing overlap, so the middle of an icon can belong to
            // another; the event goes to the icon itself.
            await icon.dispatchEvent('click');
        }
    }

    async openModal(name: ModalIcon): Promise<void> {
        await this.activate(name);
        await this.expectModal(MODAL_ICONS[name]);
        if (name.startsWith('Interactive-')) {
            // All tabs' charts are drawn at once, a moment after the modal opens.
            const charts = this.modal.locator('[id^="javascript_figure_target_"]');
            await expect(charts.first()).toBeAttached();
            await expect(this.modal.locator('.js-plotly-plot')).toHaveCount(await charts.count());
        }
    }

    /** The modal is open with this title, and has drawn its first tab's figures. */
    async expectModal(title: string): Promise<void> {
        await expect(this.modal).toBeVisible();
        await expect(this.modalTitle).toHaveText(title);
        await expect(this.pane.locator('.figure').first()).toBeVisible();
    }

    /** The open tab. Hidden tabs have no tabpanel role. */
    get pane(): Locator {
        return this.modal.getByRole('tabpanel');
    }

    /** Switch to a tab by its number: with the topic picker on narrow screens. */
    async selectTab(number: number): Promise<void> {
        const button = this.modal.locator(`#myTab button[role="tab"][id$="-${number}"]`);
        await expect(button).toBeAttached();
        const picker = this.modal.locator('.gd-modal-topic-picker select');
        await expect(picker.or(button).filter({ visible: true }).first()).toBeVisible();
        if (await picker.isVisible()) {
            await picker.selectOption((await button.getAttribute('id'))!);
        } else {
            await button.click();
        }
        await expect(this.modal.locator(`[role="tabpanel"][id$="-${number}-pane"]`)).toBeVisible();
    }

    async close(): Promise<void> {
        await this.modal.locator('#close').click();
        await expect(this.modal).toBeHidden();
    }
}

/** Open or close an accordion, and wait until it has: clicks while it moves are ignored. */
export async function toggleAccordion(button: Locator): Promise<void> {
    const open = (await button.getAttribute('aria-expanded')) === 'true';
    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', String(!open));
    await expect(button.page().locator('.collapsing')).toHaveCount(0);
}

/** Closed accordions beside each other open and close, each without touching the others. */
export async function expectAccordionsWork(container: Locator, names: string[]): Promise<void> {
    const parts: { name: string; button: Locator; panel: Locator }[] = [];
    for (const name of names) {
        const button = container.getByRole('button', { name, exact: true });
        parts.push({ name, button, panel: container.locator(`[id="${await button.getAttribute('aria-controls')}"]`) });
    }
    const expectOpen = async (open: string[]) => {
        for (const { name, button, panel } of parts) {
            await expect(button).toHaveAttribute('aria-expanded', String(open.includes(name)));
            await expect(panel, name).toBeVisible({ visible: open.includes(name) });
        }
    };
    await expectOpen([]);
    for (const [i, { button }] of parts.entries()) {
        await toggleAccordion(button);
        await expectOpen(names.slice(0, i + 1));
    }
    // The first one first, so that the others are still open.
    for (const [i, { button }] of parts.entries()) {
        await toggleAccordion(button);
        await expectOpen(names.slice(i + 1));
    }
}

/**
 * Wait until a page has stopped loading things, so that errors in them count.
 * Some screens never quite stop: those get a few seconds.
 */
export async function settle(page: Page): Promise<void> {
    await finishedLoading(page, 8_000);
}

/** A page must fit the window: visitors should never have to scroll sideways. */
export async function expectNoSidewaysScroll(page: Page): Promise<void> {
    const wide = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        // One pixel can come from rounding.
        if (document.documentElement.scrollWidth <= width + 1) return null;
        const outside = [...document.body.querySelectorAll('*')].filter((el) => el.getBoundingClientRect().right > width + 1);
        return `${document.documentElement.scrollWidth}px wide in a ${width}px window: ${outside
            .slice(0, 5)
            .map((el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : ''))
            .join(', ')}`;
    });
    expect(wide, `${page.url()} scrolls sideways`).toBeNull();
}
