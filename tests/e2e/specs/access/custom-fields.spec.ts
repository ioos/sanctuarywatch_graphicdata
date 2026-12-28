import { test, expect } from '../../fixtures/playground';
import { signIn, type Who } from '../../fixtures/actions';
import { pageWith } from '../../fixtures/page-with';

/**
 * WordPress's custom fields must not change the plugin's fields (ACC-08): they go
 * around the checks of the edit screens, which clean text and keep code for
 * administrators. (XML-RPC, which has them too, is off: "xmlrpc_enabled" in admin.php.)
 */

const SCRIPT = `<img src="x" onerror="document.title = 'The script ran'">`;

/** Who may edit the content, and a field of it that visitors see. */
const CONTENT: [type: string, who: Who, field: string][] = [
    ['figure', 'author', 'figure_code'],
    ['modal', 'author', 'modal_tagline'],
    ['scene', 'author', 'scene_tagline'],
    ['instance', 'editor', 'instance_legacy_content'],
    ['about', 'editor', 'centralAbout'],
];

for (const [type, who, field] of CONTENT) {
    test(`custom fields don't change content: ${type}`, async ({ site, php }) => {
        const person = await signIn(site, who);
        const location = { figure: 'location', modal: 'modal_location', scene: 'scene_location' }[type];
        const { id, revision, meta } = await php(`
            $user = get_user_by('login', '${who}');
            $query = array('post_type' => '${type}', 'numberposts' => 1);
            if ('${location ?? ''}') $query += array('meta_key' => '${location ?? ''}', 'meta_value' => get_user_meta($user->ID, 'assigned_instances', true)[0]);
            $id = get_posts($query)[0]->ID;
            if (!user_can($user, 'edit_post', $id)) throw new Exception('They may not edit it at all.');
            delete_post_meta($id, '${field}');
            // One that exists can be changed too, by its own ID.
            return array('id' => $id, 'revision' => _wp_put_post_revision($id), 'meta' => add_post_meta($id, '${field}', 'As it was'));`);
        const values = () => php(`wp_cache_flush(); return get_post_meta(${id}, '${field}');`);

        const ajax = (form: Record<string, string>) => person.request.post('/wp-admin/admin-ajax.php', { form });
        const add = { action: 'add-meta', metakeyinput: field, metavalue: SCRIPT, '_ajax_nonce-add-meta': await person.nonce('add-meta') };
        await ajax({ ...add, post_id: String(id) });
        expect.soft(await values(), 'adding').toEqual(['As it was']);
        await ajax({ ...add, post_id: String(revision) });
        expect.soft(await values(), 'adding to a revision, which WordPress does to the post itself').toEqual(['As it was']);
        await ajax({ ...add, post_id: String(id), [`meta[${meta}][key]`]: field, [`meta[${meta}][value]`]: SCRIPT });
        expect.soft(await values(), 'changing').toEqual(['As it was']);
        await ajax({ action: 'delete-meta', id: String(meta), _ajax_nonce: await person.nonce(`delete-meta_${meta}`) });
        expect.soft(await values(), 'deleting').toEqual(['As it was']);
        await person.request.dispose();
    });
}

test("a script in a custom field of an Author's figure doesn't reach visitors", async ({ site, php, visitorPage: page }) => {
    const id = await php(`
        $user = get_user_by('login', 'author');
        $id = wp_insert_post(array('post_type' => 'figure', 'post_status' => 'publish', 'post_title' => 'Theirs', 'post_author' => $user->ID));
        foreach (array('location' => get_user_meta($user->ID, 'assigned_instances', true)[0], 'figure_path' => 'Code', 'figure_published' => 'published', 'figure_title' => 'A figure with code') as $key => $value) update_post_meta($id, $key, $value);
        return $id;`);
    const author = await signIn(site, 'author');
    await author.request.post('/wp-admin/admin-ajax.php', {
        form: { action: 'add-meta', post_id: String(id), metakeyinput: 'figure_code', metavalue: `${SCRIPT}<script>document.title = 'The script ran'</script>`, '_ajax_nonce-add-meta': await author.nonce('add-meta') },
    });
    await page.goto(await pageWith(php, `<!-- wp:create-block/graphic-data-insert-figure {"figureId":${id},"instanceId":"a"} /-->`));
    await expect(page.getByText('A figure with code')).toBeVisible();
    await expect(page).not.toHaveTitle('The script ran');
    await author.request.dispose();
});

test("the custom fields of a post, and other plugins' hidden fields, still work", async ({ site, php }) => {
    const { post, figure } = await php(`
        $user = get_user_by('login', 'author');
        return array(
            'post' => wp_insert_post(array('post_type' => 'post', 'post_status' => 'draft', 'post_title' => 'A post', 'post_author' => $user->ID)),
            'figure' => get_posts(array('post_type' => 'figure', 'numberposts' => 1, 'meta_key' => 'location', 'meta_value' => get_user_meta($user->ID, 'assigned_instances', true)[0]))[0]->ID,
        );`);
    const author = await signIn(site, 'author');
    await author.request.post('/wp-admin/admin-ajax.php', { form: { action: 'add-meta', post_id: String(post), metakeyinput: 'mood', metavalue: 'good', '_ajax_nonce-add-meta': await author.nonce('add-meta') } });
    expect(await php(`wp_cache_flush(); return get_post_meta(${post}, 'mood', true);`)).toBe('good');
    // Such as a plugin for search engines, which says itself who may change its fields.
    expect(await php(`
        register_post_meta('figure', '_other_plugin', array('auth_callback' => '__return_true'));
        return user_can(get_user_by('login', 'author'), 'edit_post_meta', ${figure}, '_other_plugin');`)).toBe(true);
    await author.request.dispose();
});
