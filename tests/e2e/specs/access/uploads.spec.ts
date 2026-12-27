import { test, expect } from '../../fixtures/playground';
import { isRefused, signIn } from '../../fixtures/actions';
import { isListed } from '../../fixtures/files';

/** Figure data uploads only take data files, and stay in the figure's folder (ACC-05). */

test('uploads with a wrong type or name are refused or made safe', async ({ site, php, tutorial }) => {
    const { id } = await tutorial('figure', 312);
    const admin = await signIn(site, 'admin');
    const nonce = await admin.nonce('save_figure_fields');
    const upload = (name: string, content = 'x,y\n1,2\n') =>
        admin.request.post('/wp-admin/admin-ajax.php', {
            multipart: { action: 'custom_file_upload', figure_nonce: nonce, post_id: String(id), uploaded_file: { name, mimeType: 'text/csv', buffer: Buffer.from(content) } },
        });
    // Every file below wp-content that isn't from WordPress, the plugin or theme.
    const files = (): Promise<string[]> =>
        php(`
            $files = array();
            foreach (array(ABSPATH, WP_CONTENT_DIR . '/', WP_CONTENT_DIR . '/uploads/', WP_CONTENT_DIR . '/data/') as $dir) {
                foreach (glob($dir . '*') as $file) if (is_file($file)) $files[] = $file;
            }
            foreach (glob(WP_CONTENT_DIR . '/data/figure_*/*') as $file) $files[] = $file;
            return $files;`);

    const before = await files();
    for (const name of ['shell.php', 'data.csv.php', 'data.phtml', 'data.svg', 'data.exe', 'data', '.htaccess', 'data.csv ']) {
        const response = await upload(name);
        if (name !== 'data.csv ') expect(await isRefused(response), name).toBe(true);
    }
    const added = (await files()).filter((file) => !before.includes(file));
    for (const file of added) expect(file).toMatch(new RegExp(`/data/figure_${id}/[^/]+\\.csv$`));

    // A path in the name is dropped.
    for (const name of ['../../escaped.csv', '..\\..\\escaped2.csv', '/tmp/escaped3.csv']) await upload(name);
    for (const file of (await files()).filter((path) => !before.includes(path))) {
        expect(file).toMatch(new RegExp(`/data/figure_${id}/[^/]+\\.csv$`));
    }
    await admin.request.dispose();
});

test('deleting takes no path out of the folder', async ({ site, php, tutorial }) => {
    const { id } = await tutorial('figure', 312);
    const admin = await signIn(site, 'admin');
    const nonce = await admin.nonce('save_figure_fields');
    await php(`file_put_contents(WP_CONTENT_DIR . '/data/keep.csv', 'x'); file_put_contents(WP_CONTENT_DIR . '/keep.html', 'x');`);
    for (const name of ['../keep.csv', '../../keep.html', '../../../wp-config.php', '..']) {
        await admin.request.post('/wp-admin/admin-ajax.php', { form: { action: 'custom_file_delete', figure_nonce: nonce, post_id: String(id), file_name: name } });
    }
    expect(await php(`return array(${isListed("WP_CONTENT_DIR . '/data/keep.csv'")}, ${isListed("WP_CONTENT_DIR . '/keep.html'")}, ${isListed("ABSPATH . 'wp-config.php'")} || ${isListed("dirname(ABSPATH) . '/wp-config.php'")});`)).toEqual([true, true, true]);
    await admin.request.dispose();
});
