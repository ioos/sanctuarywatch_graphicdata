import { test, expect } from '../../fixtures/playground';

/** The content that the plugin needs behind the scenes (TL-15): always there, never shown to visitors. */

const all = `return array_map(fn($p) => array($p->post_type, $p->post_title, get_permalink($p)), get_posts(array('post_type' => array('instance', 'scene', 'modal'), 'post_status' => 'any', 'numberposts' => -1, 'orderby' => 'post_type', 'order' => 'ASC', 'meta_key' => 'graphic_data_placeholder_id')));`;
const types = `return count(get_terms(array('taxonomy' => 'instance_type', 'hide_empty' => false, 'meta_key' => 'graphic_data_placeholder_id')));`;

test('deleted placeholders come back, linked to each other', async ({ php }) => {
    const titles = async () => (await php(all)).map(([type, title]: string[]) => `${type}: ${title}`);
    const expected = ['instance: Placeholder Instance', 'modal: Placeholder Modal', 'scene: Placeholder Scene'];
    expect(await titles()).toEqual(expected);
    await php(`
        foreach (get_posts(array('post_type' => array('instance', 'scene', 'modal'), 'post_status' => 'any', 'numberposts' => -1, 'fields' => 'ids', 'meta_key' => 'graphic_data_placeholder_id')) as $id) wp_delete_post($id, true);
        foreach (get_terms(array('taxonomy' => 'instance_type', 'hide_empty' => false, 'fields' => 'ids', 'meta_key' => 'graphic_data_placeholder_id')) as $id) wp_delete_term($id, 'instance_type');
        return null;`);
    expect(await titles()).toEqual(expected);
    expect(await php(types)).toBe(1);
    const links = await php(`
        $one = fn($type) => get_posts(array('post_type' => $type, 'numberposts' => 1, 'fields' => 'ids', 'meta_key' => 'graphic_data_placeholder_id'))[0];
        list($i, $s, $m) = array($one('instance'), $one('scene'), $one('modal'));
        return array((int) get_post_meta($i, 'instance_overview_scene', true) === $s, (int) get_post_meta($s, 'scene_location', true) === $i, (int) get_post_meta($m, 'modal_scene', true) === $s, (int) get_post_meta($m, 'modal_location', true) === $i, (bool) get_post_meta($s, 'scene_infographic', true));`);
    expect(links).toEqual([true, true, true, true, true]);
    // Never twice, however often the site is used.
    for (let i = 0; i < 3; i++) await php('return null;');
    expect(await titles()).toEqual(expected);
});

test('visitors do not see them on the front page, in the menu or in a search', async ({ visitorPage: page }) => {
    await page.goto('/');
    await expect(page.locator('body')).not.toContainText(/placeholder/i);
    await page.goto('/?s=placeholder');
    await expect(page.locator('main, #entire_thing, body').first()).not.toContainText(/Placeholder (Scene|Modal|Instance)/);
});

test('search engines are not told about them', async ({ visitorPage: page }) => {
    test.fail(true, 'B57: they are in the sitemap');
    const index = await (await page.request.get('/wp-sitemap.xml')).text();
    const maps = [...index.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
    expect(maps.length).toBeGreaterThan(0);
    const listed: string[] = [];
    for (const map of maps) listed.push(...[...(await (await page.request.get(map)).text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url));
    expect(listed.length).toBeGreaterThan(5);
    expect(listed.filter((url) => /placeholder/.test(url))).toEqual([]);
});
