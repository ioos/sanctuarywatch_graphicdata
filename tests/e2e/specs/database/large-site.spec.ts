import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '../../fixtures/playground';

/**
 * What our queries cost on a site with thousands of posts (TEST-PLAN.md, QA-06).
 * Only with MySQL, which tells how many rows it read for each query. Time depends
 * on the computer, so only rows and queries count.
 *
 * The limits are roughly twice what was needed on 2 January 2027. A query that
 * reads every row once for each post, or that asks again for every post, goes
 * over them at once.
 */

/** The tutorial content is there this many times more. */
const COPIES = 40;

/** WordPress's own database class, which also notes the rows that each query read. */
const COUNTING = `<?php
class GD_Counting_Wpdb extends wpdb {
	public $counted = array();
	public function query( $query ) {
		$result = parent::query( $query );
		$last   = mysqli_query( $this->dbh, 'SELECT ROWS_EXAMINED FROM performance_schema.events_statements_history WHERE THREAD_ID = PS_CURRENT_THREAD_ID() ORDER BY EVENT_ID DESC LIMIT 1' );
		$from   = '';
		foreach ( debug_backtrace( DEBUG_BACKTRACE_IGNORE_ARGS ) as $call ) {
			if ( strpos( $call['file'] ?? '', '/graphic_data_' ) ) {
				$from = basename( $call['file'] ) . ':' . $call['line'];
				break;
			}
		}
		$this->counted[] = array( 'rows' => (int) mysqli_fetch_row( $last )[0], 'from' => $from ? $from : 'WordPress', 'sql' => preg_replace( '/\\s+/', ' ', $query ) );
		return $result;
	}
}
$GLOBALS['wpdb'] = new GD_Counting_Wpdb( DB_USER, DB_PASSWORD, DB_NAME, DB_HOST );
register_shutdown_function(
	function () {
		file_put_contents( WP_CONTENT_DIR . '/queries/' . uniqid( '', true ) . '.json', wp_json_encode( $GLOBALS['wpdb']->counted ) );
	}
);
`;

type Query = { rows: number; from: string; sql: string };

/** What one or more requests asked the database. */
async function queriesOf(dir: string, visit: () => Promise<unknown>): Promise<Query[]> {
    const folder = path.join(dir, 'wp-content/queries');
    for (const file of fs.readdirSync(folder)) fs.unlinkSync(path.join(folder, file));
    await visit();
    return fs.readdirSync(folder).flatMap((file) => JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8')));
}

const total = (queries: Query[]) => ({ queries: queries.length, rows: queries.reduce((sum, { rows }) => sum + rows, 0) });
/** For the message of a failure: where most of it comes from. */
function worst(queries: Query[]): string {
    const by = new Map<string, { times: number; rows: number; sql: string }>();
    for (const { rows, from, sql } of queries) {
        const one = by.get(from) ?? { times: 0, rows: 0, sql };
        by.set(from, { times: one.times + 1, rows: one.rows + rows, sql: one.sql });
    }
    return [...by].sort(([, a], [, b]) => b.rows - a.rows).slice(0, 5).map(([from, { times, rows, sql }]) => `${rows} rows, ${times} queries, ${from}: ${sql.slice(0, 150)}`).join('\n');
}

test.beforeEach(async ({ site, php }) => {
    if (fs.existsSync(path.join(site.dir, 'wp-content/queries'))) return;
    const version = await php(`global $wpdb; return $wpdb->db_server_info();`);
    if (/maria/i.test(version) || parseInt(version) < 8) throw new Error(`This counts rows in a way that needs MySQL 8 or later, not ${version}.`);
    await php(`
        global $wpdb;
        $step = 1000 + (int) $wpdb->get_var("SELECT MAX(ID) FROM $wpdb->posts");
        $columns = implode(', ', array_diff($wpdb->get_col("SHOW COLUMNS FROM $wpdb->posts"), array('ID', 'post_name', 'post_parent')));
        $ids = implode(', ', $wpdb->get_col("SELECT ID FROM $wpdb->posts WHERE post_type IN ('instance', 'scene', 'modal', 'figure')"));
        // Each copy has its own links: the figures of its modals, in its scenes.
        $links = "'scene_location', 'modal_location', 'modal_scene', 'figure_instance', 'figure_scene', 'figure_modal'";
        for ($i = 1; $i <= ${COPIES}; $i++) {
            $add = $i * $step;
            $wpdb->query("INSERT INTO $wpdb->posts (ID, post_name, post_parent, $columns) SELECT ID + $add, CONCAT(post_name, '-$i'), 0, $columns FROM $wpdb->posts WHERE ID IN ($ids)");
            $wpdb->query("INSERT INTO $wpdb->postmeta (post_id, meta_key, meta_value)
                SELECT post_id + $add, meta_key, IF(meta_key IN ($links) AND meta_value REGEXP '^[0-9]+$', meta_value + $add, meta_value)
                FROM $wpdb->postmeta WHERE post_id IN ($ids) AND meta_key != 'tutorial_id'");
        }
        $wpdb->query("ANALYZE TABLE $wpdb->posts, $wpdb->postmeta");
        return null;`);
    const size = await php(`global $wpdb; return array('posts' => (int) $wpdb->get_var("SELECT COUNT(*) FROM $wpdb->posts"), 'fields' => (int) $wpdb->get_var("SELECT COUNT(*) FROM $wpdb->postmeta"));`);
    expect(size.posts).toBeGreaterThan(5_000);
    expect(size.fields).toBeGreaterThan(150_000);
    fs.mkdirSync(path.join(site.dir, 'wp-content/queries'));
    fs.writeFileSync(path.join(site.dir, 'wp-content/db.php'), COUNTING);
});

/** About 183,000 fields of 6,900 posts are saved. */
const PAGES: { name: string; url: (scene: { id: number }, modal: number) => string; admin?: boolean; queries: number; rows: number }[] = [
    { name: 'the front page', url: () => '/', queries: 350, rows: 45_000 },
    { name: 'a search by a visitor', url: () => '/?s=kelp', queries: 200, rows: 450_000 },
    { name: 'the figures of a modal', url: (_, modal) => `/wp-json/wp/v2/figure?per_page=100&figure_modal=${modal}`, queries: 50, rows: 20_000 },
    { name: 'the list of Scenes', url: () => '/wp-admin/edit.php?post_type=scene', admin: true, queries: 450, rows: 20_000 },
    { name: 'the list of Modals', url: () => '/wp-admin/edit.php?post_type=modal', admin: true, queries: 600, rows: 280_000 },
    { name: 'the list of Figures, with filters', url: ({ id }) => `/wp-admin/edit.php?post_type=figure&figure_scene=${id}`, admin: true, queries: 650, rows: 70_000 },
    { name: 'the search of the admin area', url: () => '/wp-admin/admin.php?page=graphic-data-search&s=kelp', admin: true, queries: 500, rows: 400_000 },
    { name: 'the edit form of a Figure', url: () => '', admin: true, queries: 500, rows: 20_000 },
    { name: 'the search for content in a block', url: () => '/wp-json/wp/v2/search?search=example&per_page=20&type=post', admin: true, queries: 50, rows: 40_000 },
];

for (const { name, url, admin, ...limit } of PAGES) {
    test(`${name}: few queries, and no more rows than needed`, async ({ site, tutorial, php, adminPage, visitorPage }, testInfo) => {
        const scene = await tutorial('scene', 7);
        const [modal, figure] = await php(`
            $modal = get_posts(array('post_type' => 'modal', 'numberposts' => 1, 'fields' => 'ids', 'meta_query' => array(array('key' => 'modal_scene', 'value' => ${scene.id}), array('key' => 'icon_function', 'value' => 'Modal'))))[0];
            return array($modal, get_posts(array('post_type' => 'figure', 'numberposts' => 1, 'fields' => 'ids', 'meta_key' => 'figure_modal', 'meta_value' => $modal))[0]);`);
        const queries = await queriesOf(site.dir, () => (admin ? adminPage : visitorPage).goto(url(scene, modal) || `/wp-admin/post.php?post=${figure}&action=edit`, { waitUntil: 'networkidle' }));
        const cost = total(queries);
        testInfo.annotations.push({ type: 'cost', description: JSON.stringify(cost) });
        expect(cost.queries, worst(queries)).toBeGreaterThan(0);
        expect(cost.queries, worst(queries)).toBeLessThan(limit.queries);
        expect(cost.rows, worst(queries)).toBeLessThan(limit.rows);
    });
}

test('a scene: few queries, and no more rows than needed (B116)', async ({ site, tutorial, scene }, testInfo) => {
    const { url } = await tutorial('scene', 7);
    const queries = await queriesOf(site.dir, () => scene.open(url));
    const cost = total(queries);
    testInfo.annotations.push({ type: 'cost', description: JSON.stringify(cost) });
    expect(cost.queries, worst(queries)).toBeLessThan(60);
    expect(cost.rows, worst(queries)).toBeLessThan(25_000);
});
