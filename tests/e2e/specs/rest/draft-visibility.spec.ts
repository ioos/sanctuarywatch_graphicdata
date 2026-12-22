import { test, expect } from '../../fixtures/playground';

/**
 * Drafts stay out of the public REST lists and REST search, and finding them
 * doesn't join the post meta table (graphic_data_rest_exclude_drafts()). With
 * joins, a single search request kept a MySQL database busy for minutes.
 */

const TYPES = ['about', 'scene', 'modal', 'figure'] as const;

test('visitors see published and unmarked content in REST lists and search, but no drafts', async ({ php, visitorPage: page }) => {
    const ids = await php(`
        // The plugin allows one About post; this test needs several.
        remove_all_filters('wp_insert_post_data');
        $ids = array();
        foreach (array('about', 'scene', 'modal', 'figure') as $type) {
            foreach (array('draft', 'published', '') as $state) {
                $id = wp_insert_post(array('post_type' => $type, 'post_status' => 'publish', 'post_title' => 'Zebrafish ' . $type . ' ' . $state));
                delete_post_meta($id, $type . '_published');
                if ($state) update_post_meta($id, $type . '_published', $state);
                $ids[$type][$state ? $state : 'unmarked'] = $id;
            }
        }
        return $ids;
    `);

    const get = async (path: string) => {
        const response = await page.request.get(`/wp-json/wp/v2/${path}`);
        expect(response.status(), path).toBe(200);
        return ((await response.json()) as { id: number }[]).map(({ id }) => id);
    };

    const found = await get('search?search=Zebrafish&per_page=100');
    for (const type of TYPES) {
        const listed = await get(`${type}?search=Zebrafish&per_page=100`);
        for (const [name, list] of [['list', listed], ['search', found]] as const) {
            expect(list, `${type} ${name}`).toContain(ids[type].published);
            expect(list, `${type} ${name}`).toContain(ids[type].unmarked);
            expect(list, `${type} ${name}`).not.toContain(ids[type].draft);
        }
    }
});

test('hiding drafts from REST search does not join the post meta table', async ({ php }) => {
    const queries: string[] = await php(`
        global $wpdb;
        wp_set_current_user(0);
        $queries = array();
        add_filter('query', function ($sql) use (&$queries) { $queries[] = $sql; return $sql; });
        $request = new WP_REST_Request('GET', '/wp/v2/search');
        $request->set_param('search', 'Example');
        rest_do_request($request);
        return $queries;
    `);
    const hiding = queries.filter((sql) => sql.includes('figure_published') && sql.includes('post_type IN'));
    expect(hiding.length).toBeGreaterThan(0);
    for (const sql of hiding) expect(sql).not.toMatch(/JOIN\s+wp_postmeta/i);
});
