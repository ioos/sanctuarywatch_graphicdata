import { keepPost, restorePost } from '../../fixtures/edit-form';
import { test, expect } from '../../fixtures/playground';
import { readSitemap } from '../../fixtures/sitemap';

/**
 * Content whose Status is Draft stays hidden from visitors (ACC-01), and short
 * links to content that isn't available give nothing away (ACC-02).
 */

const TYPES = ['scene', 'modal', 'figure', 'about'] as const;

type Php = (code: string) => Promise<any>;
const drafts: string[] = [];

/** Make a post a draft, until `publish()` or the end of the test. */
async function draft(php: Php, type: string, id: number): Promise<void> {
    const status = (value: string) => `update_post_meta(${id}, '${type}_published', '${value}');`;
    drafts.push(status('published'));
    await php(status('draft'));
}

async function publish(php: Php): Promise<void> {
    await php(drafts.splice(0).join(''));
}

test.afterEach(({ php }) => publish(php));

test('visitors cannot reach drafts by REST, search or the block', async ({ visitorPage: page, php, tutorial }) => {
    // A figure, its modal, and other content.
    const posts = { scene: await tutorial('scene', 9), modal: await tutorial('modal', 212), figure: await tutorial('figure', 311), about: (await php(`return array('id' => get_posts(array('post_type' => 'about', 'numberposts' => 1))[0]->ID);`)) as { id: number } };
    const status = async (path: string) => (await page.request.get(path)).status();
    const single = (type: string, id: number) => `/wp-json/wp/v2/${type}/${id}`;

    for (const type of TYPES) expect(await status(single(type, posts[type].id)), type).toBe(200);
    expect(await status(`/wp-json/graphic-data/v1/figure/${posts.figure.id}`)).toBe(200);

    for (const type of TYPES) await draft(php, type, posts[type].id);
    for (const type of TYPES) expect(await status(single(type, posts[type].id)), type).toBe(404);
    expect(await status(`/wp-json/graphic-data/v1/figure/${posts.figure.id}`)).toBeGreaterThanOrEqual(401);

    // The plugin's own search, for words of the caption.
    const search = async () => (await page.request.get('/?s=ship%27s+computer')).text();
    expect(await search()).not.toContain(`figure=${posts.figure.id}`);
});

test('a draft scene is not in the menu, the search or the front page, and does not open', async ({ visitorPage: page, adminPage, php, tutorial }) => {
    const scene = await tutorial('scene', 9);
    const other = await tutorial('scene', 7);
    await page.goto(other.url);
    await expect(page.locator('#navbarColor01').getByRole('link', { name: scene.title })).toHaveCount(1);

    await draft(php, 'scene', scene.id);
    await page.goto(other.url);
    await expect(page.locator('#navbarColor01').getByRole('link', { name: scene.title })).toHaveCount(0);
    await page.goto(scene.url);
    await expect(page).toHaveURL(/^http:\/\/[^/]+\/$/);
    await page.goto('/?s=Example+Scene+3');
    // By address: the icon in the Overview that led to it has the same name.
    const result = (url: string) => page.locator(`a[href$="${new URL(url).pathname}"]`);
    await expect(result(other.url)).toHaveCount(1);
    await expect(result(scene.url)).toHaveCount(0);

    // Signed in, it opens for review.
    await adminPage.goto(scene.url);
    await expect(adminPage.getByRole('heading', { level: 1, name: scene.title })).toBeVisible();
});

test('a draft modal has no icon to click, and a draft figure is not in its modal', async ({ scene, php, tutorial }) => {
    const { url } = await tutorial('scene', 8);
    await draft(php, 'modal', (await tutorial('modal', 23)).id); // Image, in Example Scene 2.
    const figure = await tutorial('figure', 311); // In the third tab of Table.
    await draft(php, 'figure', figure.id);

    await scene.open(url);
    await expect(scene.listItem('Table')).toBeVisible();
    await expect(scene.listItem('Image')).toHaveCount(0);
    await scene.openModal('Table');
    await expect(scene.modal.locator('#myTab button[role="tab"]').first()).toBeAttached();
    await scene.page.waitForLoadState('networkidle');
    await expect(scene.modal.locator(`#figure-${figure.id}`)).toHaveCount(0);
});

test('short links to content that is not available give a 404 without its title', async ({ visitorPage: page, php, tutorial }) => {
    const modal = await tutorial('modal', 212);
    const figure = await tutorial('figure', 311);
    const scenes = { modal: (await tutorial('scene', 10)).id, figure: (await tutorial('scene', 8)).id };
    const figureModal = await php(`return (int) get_post_meta(${figure.id}, 'figure_modal', true);`);

    const get = (path: string) => page.request.get(path, { maxRedirects: 0 });
    const expectUnavailable = async (path: string, title: string) => {
        const response = await get(path);
        expect(response.status(), path).toBe(404);
        expect(await response.text(), path).not.toContain(title);
    };
    expect((await get(`/m/${modal.id}/`)).status()).toBe(302);
    expect((await get(`/f/${figure.id}/`)).status()).toBe(302);

    for (const [type, id, path, title] of [
        ['modal', modal.id, `/m/${modal.id}/`, modal.title],
        ['scene', scenes.modal, `/m/${modal.id}/`, modal.title],
        ['figure', figure.id, `/f/${figure.id}/`, figure.title],
        ['modal', figureModal, `/f/${figure.id}/`, figure.title],
        ['scene', scenes.figure, `/f/${figure.id}/`, figure.title],
    ] as const) {
        await test.step(`${type} is a draft: ${path}`, async () => {
            await draft(php, type, id);
            await expectUnavailable(path, title);
            await publish(php);
            expect((await get(path)).status(), path).toBe(302);
        });
    }

    // Of another type, without a scene, and gone.
    await expectUnavailable(`/m/${figure.id}/`, figure.title);
    const lost = await php(`return wp_insert_post(array('post_type' => 'modal', 'post_status' => 'publish', 'post_title' => 'Lost modal', 'meta_input' => array('modal_published' => 'published')));`);
    await expectUnavailable(`/m/${lost}/`, 'Lost modal');
    await php(`wp_trash_post(${lost});`);
    await expectUnavailable(`/m/${lost}/`, 'Lost modal');
    for (const path of ['/m/99999999/', '/m/0/']) await expectUnavailable(path, 'Lost modal');
    // Figure links that never were one lead to the front page instead, with a 200.
    for (const path of [`/f/${lost}/`, '/f/99999999/']) expect(await (await get(path)).text(), path).not.toContain('Lost modal');
});

test('a signed-in author can follow a short link into a draft scene', async ({ authorPage: page, php, tutorial }) => {
    const modal = await tutorial('modal', 212);
    const scene = await tutorial('scene', 10);
    await draft(php, 'scene', scene.id);
    await page.goto(`/m/${modal.id}/`);
    await expect(page).toHaveURL(/\/space-base\/#table/);
    await expect(page.locator('#modal-title')).toHaveText('Table');
});

test('the sitemap only has pages that visitors can open (B57)', async ({ visitorPage: page, php, tutorial }) => {
    const [scene, hidden, instance] = [await tutorial('scene', 7), await tutorial('scene', 9), await tutorial('instance', 4)];
    const inHidden = await tutorial('scene', 10); // Published, but its instance won't be.
    const about: { id: number; url: string } = await php(`$id = get_posts(array('post_type' => 'about', 'numberposts' => 1, 'fields' => 'ids'))[0]; return array('id' => $id, 'url' => get_permalink($id));`);
    const pages: { id: number; url: string }[] = await php(`
        $out = array();
        foreach (array('Of an instance' => ${(await tutorial('instance', 3)).id}, 'Of the site' => 'global', 'Of nothing' => 'none', 'Not set' => null) as $title => $location) {
            $id = wp_insert_post(array('post_type' => 'page', 'post_status' => 'publish', 'post_title' => $title));
            if (null === $location) delete_post_meta($id, 'scene_location'); else update_post_meta($id, 'scene_location', $location);
            $out[] = array('id' => $id, 'url' => get_permalink($id));
        }
        return $out;`);
    await keepPost(php, instance.id);
    try {
        await draft(php, 'scene', hidden.id);
        await php(`update_post_meta(${instance.id}, 'instance_status', 'Draft'); return null;`);
        const lists = await readSitemap(page);
        expect(Object.keys(lists).sort()).toEqual(['posts-about', 'posts-page', 'posts-post', 'posts-scene']);
        for (const url of Object.values(lists).flat()) expect.soft((await page.request.get(url, { maxRedirects: 0 })).status(), url).toBe(200);
        expect(lists['posts-scene']).toContain(scene.url);
        for (const { url } of [hidden, inHidden]) expect(lists['posts-scene']).not.toContain(url);
        expect(lists['posts-about']).toEqual([about.url]);
        for (const [i, { url }] of pages.entries()) expect(lists['posts-page'].includes(url), url).toBe(i < 2);

        // A page that is the front page opens without an instance.
        await php(`update_option('show_on_front', 'page'); update_option('page_on_front', ${pages[3].id}); return null;`);
        const front = (await readSitemap(page))['posts-page'];
        expect(front.map((url) => new URL(url).pathname)).toContain('/');
        expect(front).not.toContain(pages[2].url);

        await draft(php, 'about', about.id);
        expect(Object.values(await readSitemap(page)).flat()).not.toContain(about.url);
    } finally {
        await php(`update_option('show_on_front', 'posts'); update_option('page_on_front', 0); foreach (array(${pages.map(({ id }) => id).join(', ')}) as $id) wp_delete_post($id, true); return null;`);
        await restorePost(php, instance.id);
    }
});
