import type { Page, Locator } from '@playwright/test';
import { test, expect } from '../../fixtures/playground';

/**
 * The post picker of the Graphic Data blocks (blocks/shared/post-picker.js):
 * full list, title or ID search, and filtering by Instance, Scene and Modal.
 *
 * Runs the built blocks, so rebuild them after changing their source.
 * Expected lists come from the REST API rather than from fixed titles.
 */

const PARENTS: Record<string, [string, string][]> = {
    instance: [],
    scene: [['Instance', 'scene_location']],
    modal: [['Instance', 'modal_location'], ['Scene', 'modal_scene']],
    figure: [['Instance', 'location'], ['Scene', 'figure_scene'], ['Modal', 'figure_modal']],
};
const ATTRIBUTE: Record<string, string> = {
    instance: 'instancePostId', scene: 'sceneId', modal: 'modalId', figure: 'figureId',
};

async function fetchPosts(page: Page, type: string): Promise<any[]> {
    const res = await page.request.get(`/wp-json/wp/v2/${type}?per_page=100&orderby=title&order=asc`);
    expect(res.ok()).toBe(true);
    return res.json();
}

async function insertBlock(page: Page, type: string): Promise<Locator> {
    await page.goto('/wp-admin/post-new.php?post_type=page');
    await page.waitForFunction(() => (window as any).wp?.data?.select('core/editor')?.getCurrentPostId());
    await page.evaluate((name) => {
        const { wp } = window as any;
        wp.data.dispatch('core/preferences').set('core/edit-post', 'welcomeGuide', false);
        wp.data.dispatch('core/preferences').set('core', 'enableChoosePatternModal', false);
        wp.data.dispatch('core/block-editor').insertBlock(wp.blocks.createBlock(name));
    }, `create-block/graphic-data-insert-${type}`);
    const frame = page.frameLocator('iframe[name="editor-canvas"]');
    const inFrame = frame.locator('.graphic-data-post-picker');
    const direct = page.locator('.graphic-data-post-picker');
    await expect(inFrame.or(direct).first()).toBeVisible({ timeout: 40_000 }).catch(() => {});
    // First visit: the welcome guide or pattern chooser covers the editor.
    const overlay = page.locator('.components-modal__screen-overlay');
    await overlay.first().waitFor({ timeout: 3_000 }).catch(() => {});
    while (await overlay.count()) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
    }
    return (await direct.count()) ? direct : inFrame;
}

const selected = (page: Page, type: string) => page.evaluate((attribute) => {
    const blocks = (window as any).wp.data.select('core/block-editor').getBlocks();
    return blocks.find((b: any) => attribute in b.attributes).attributes[attribute];
}, ATTRIBUTE[type]);

const optionIds = async (select: Locator) =>
    (await select.locator('option').evaluateAll((els) => els.map((el) => Number((el as HTMLOptionElement).value))))
        .filter(Boolean).sort((a, b) => a - b);

const ids = (posts: any[]) => posts.map((post) => post.id).sort((a, b) => a - b);

/** The dropdown that selects the post is the last one in the picker. */
const postSelect = (picker: Locator) => picker.locator('select').last();

for (const type of Object.keys(PARENTS)) {
    test.describe(`${type} block picker`, () => {
        // Previews load remote scripts and tutorial files; not under test here.
        test.beforeEach(({ allowConsoleErrors }) => allowConsoleErrors([/Failed to load resource/]));

        test('full list and title or ID search', async ({ adminPage }) => {
            const posts = await fetchPosts(adminPage, type);
            expect(posts.length).toBeGreaterThan(0);
            const picker = await insertBlock(adminPage, type);

            expect(await optionIds(postSelect(picker))).toEqual(ids(posts));
            await expect(picker.getByRole('radio')).toHaveCount(PARENTS[type].length ? 3 : 2);

            await picker.getByRole('radio', { name: 'Title or ID search' }).check();
            const search = picker.getByRole('searchbox');
            // Words in any order and case match; no posts are listed before typing.
            await expect(picker.getByRole('listitem')).toHaveCount(0);
            const target = posts[posts.length - 1];
            const plain = await adminPage.evaluate((html) =>
                new DOMParser().parseFromString(html, 'text/html').body.textContent!, target.title.rendered);
            await search.fill(plain.toUpperCase().split(/\s+/).reverse().join(' '));
            const result = picker.getByRole('listitem').getByRole('button').filter({ hasText: `(id:${target.id})` });
            await expect(result).toHaveCount(1);
            await result.click();
            expect(await selected(adminPage, type)).toBe(target.id);
            await expect(result).toHaveAttribute('aria-pressed', 'true');

            // By ID, bare or as the lists show it; the exact ID comes first.
            for (const text of [`${target.id}`, `#${target.id}`, `id:${target.id}`, `(id:${target.id})`]) {
                await search.fill(text);
                await expect(picker.getByRole('listitem').first()).toContainText(`(id:${target.id})`);
            }

            // The rest of the label, such as "id", is not searched.
            await search.fill(`id:${target.id}x`);
            await expect(picker.getByRole('status')).toHaveText('0 matches');
            await expect(picker.getByRole('listitem')).toHaveCount(0);

            await picker.getByRole('button', { name: 'Clear', exact: true }).click();
            expect(await selected(adminPage, type)).toBe(0);
        });

        if (!PARENTS[type].length) return;

        test('filters by parents', async ({ adminPage }) => {
            const posts = await fetchPosts(adminPage, type);
            const picker = await insertBlock(adminPage, type);
            await picker.getByRole('radio', { name: /^Filter/ }).check();
            const parents = PARENTS[type];
            const target = posts.find((post) => parents.every(([, field]) => Number(post[field]) > 0));
            expect(target, 'a post with every parent set').toBeTruthy();

            let remaining = posts;
            for (const [label, field] of parents) {
                await picker.getByLabel(label, { exact: true }).selectOption(String(target[field]));
                remaining = remaining.filter((post) => Number(post[field]) === Number(target[field]));
                await expect.poll(() => optionIds(postSelect(picker))).toEqual(ids(remaining));
            }
            await postSelect(picker).selectOption(String(target.id));
            expect(await selected(adminPage, type)).toBe(target.id);

            // Changing the Instance resets narrower filters, and keeps the selected post.
            const first = picker.getByLabel(parents[0][0], { exact: true });
            const otherId = (await optionIds(first)).find((id) => id !== Number(target[parents[0][1]]));
            if (otherId) {
                await first.selectOption(String(otherId));
                for (const [label] of parents.slice(1)) {
                    await expect(picker.getByLabel(label, { exact: true })).toHaveValue('0');
                }
                await expect(postSelect(picker)).toHaveValue(String(target.id));
                expect(await selected(adminPage, type)).toBe(target.id);
            }

            // Returning to the filters starts from the selected post's parents.
            await picker.getByRole('radio', { name: 'Full list' }).check();
            await picker.getByRole('radio', { name: /^Filter/ }).check();
            for (const [label, field] of parents) {
                await expect(picker.getByLabel(label, { exact: true })).toHaveValue(String(target[field]));
            }
        });
    });
}
