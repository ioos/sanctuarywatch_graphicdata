import { openEditor, pageWith } from '../fixtures/page-with';
import { expect, picture, test } from '../fixtures/picture';

/** The plugin's own pages in the admin area, the Customizer and the blocks. */

const PAGES = {
    'manage-instance-types': 'Instance Types',
    'create-svg': 'Create SVG',
    'graphic-data-search': 'Search',
    'graphic-data-support': 'Support',
    'graphic-data-settings': 'Settings',
    'graphic-data-export-figures': 'Figure Reports',
    'graphic-data-site-checker': 'Site Checker',
    'graphic-data-content-transfer': 'Content Transfer',
    'graphic-data-site-analytics': 'Site Analytics',
};

test('every page of the plugin in the menu has a picture', async ({ adminPage: page }) => {
    const links = await page.locator('#adminmenu a[href*="page="]').evaluateAll((all) => all.map((a) => new URLSearchParams(a.getAttribute('href')!.split('?')[1]).get('page')!));
    // SVG Support is a plugin of its own.
    expect([...new Set(links.filter((slug) => slug !== 'svg-support'))].sort()).toEqual(Object.keys(PAGES).sort());
});

for (const [slug, title] of Object.entries(PAGES)) {
    test(`page: ${title}`, async ({ adminPage: page }) => {
        await page.goto(`/wp-admin/admin.php?page=${slug}`);
        // The last thirty days.
        if (title === 'Site Analytics') for (const date of await page.locator('input[type="date"]').all()) await date.fill('2026-01-15');
        await picture(page, `page-${slug.replace('graphic-data-', '')}`);
    });
}

for (const tab of ['modals', 'advanced', 'tutorial']) {
    test(`tab of Settings: ${tab}`, async ({ adminPage: page }) => {
        await page.goto(`/wp-admin/admin.php?page=graphic-data-settings&tab=${tab}`);
        await picture(page, `page-settings-${tab}`);
    });
}

test('the Customizer', async ({ adminPage: page, allowConsoleErrors }) => {
    allowConsoleErrors([/customize_messenger|Failed to load resource/]);
    await page.goto('/wp-admin/customize.php');
    await page.waitForFunction(() => (window as any).wp?.customize?.state?.('saved') && (window as any).wp.customize('single_instance_id'));
    await expect(page.frameLocator('#customize-preview iframe').last().locator('#starfield-container')).toBeVisible();
    await picture(page, 'customizer', { window: true });
});

test('a page with the four blocks, in the block editor', async ({ adminPage: page, php, tutorial, allowConsoleErrors }) => {
    // A 404 of the editor itself, such as a missing template part, is not about these blocks.
    allowConsoleErrors([/wp-json\/wp\/v2\/(templates|global-styles)/]);
    // High enough for all four: the editor scrolls inside the window.
    await page.setViewportSize({ width: 1440, height: 4_400 });
    const block = async (type: 'instance' | 'scene' | 'modal' | 'figure', id: number) => `<!-- wp:create-block/graphic-data-insert-${type} ${JSON.stringify({ [type === 'instance' ? 'instancePostId' : `${type}Id`]: (await tutorial(type, id)).id })} /-->`;
    await pageWith(php, [await block('instance', 3), await block('scene', 7), await block('modal', 18), await block('figure', 65)].join('\n'));
    const id = await php(`return get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0]->ID;`);
    await openEditor(page, php, `/wp-admin/post.php?post=${id}&action=edit`);
    const canvas = (await page.locator('iframe[name="editor-canvas"]').count()) ? page.frameLocator('iframe[name="editor-canvas"]') : page;
    for (const preview of ['.graphic-data-instance-tile', '.graphic-data-scene-preview iframe', '.graphic-data-modal-preview iframe', '.graphic-data-figure-preview .main-svg']) {
        await expect(canvas.locator(preview).first()).toBeVisible({ timeout: 40_000 });
    }
    await picture(page, 'block-editor', { window: true });
});
