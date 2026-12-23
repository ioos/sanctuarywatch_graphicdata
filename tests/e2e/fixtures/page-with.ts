/** Put a block in a page of the tutorial. The theme only shows pages that belong to an Instance. */
export const pageWith = (php: (code: string) => Promise<any>, block: string): Promise<string> =>
    php(`
        $page = get_page_by_path('example-page-1') ?: get_posts(array('post_type' => 'page', 'name' => 'example-page-1'))[0];
        wp_update_post(array('ID' => $page->ID, 'post_content' => '${block}'));
        return get_permalink($page->ID);`);
