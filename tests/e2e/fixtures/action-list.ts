import type { Who } from './actions';

/**
 * Every AJAX action and form (admin-post.php) action of the plugin, with who
 * may use it. An action that is missing here fails specs/inventory.
 */
export type Action = {
    name: string;
    /** Sent to admin-post.php instead of admin-ajax.php. */
    form?: true;
    get?: true;
    nonce: string;
    nonceField: string;
    /** `{figure}` and `{modal}` are replaced by IDs of tutorial content in Instance 1 and 2. */
    params?: Record<string, string>;
    files?: Record<string, { name: string; mimeType: string; buffer: Buffer }>;
    /** Someone who may use it. */
    allowed: Who;
    /** Everyone else who is signed in. */
    refused: readonly Who[];
    /** Why its test is expected to fail for now (TEST-PLAN.md, section 2). */
    knownBug?: string;
};

const file = (name: string, content: string) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(content) });

const transfer = { nonce: 'graphic_data_content_transfer', allowed: 'admin', refused: ['subscriber', 'author'] } as const;
const checker = { nonce: 'graphic_data_site_checker', nonceField: 'nonce', allowed: 'editor', refused: ['subscriber', 'author'] } as const;
const analytics = { nonce: 'graphic-data-site-analytics', allowed: 'admin', refused: ['subscriber', 'author', 'editor'] } as const;
const NO_PERMISSION_CHECK = 'B9: it checks the nonce, but not whether the person may edit the Figure.';

export const ACTIONS: Action[] = [
    // The links to the edit screens in open modals.
    { name: 'graphic_data_figure_edit_link', get: true, nonce: 'graphic_data_figure_edit_link', nonceField: 'nonce', params: { post_id: '{figure}' }, allowed: 'editor', refused: ['subscriber', 'author'] },
    { name: 'graphic_data_modal_edit_link', get: true, nonce: 'graphic_data_figure_edit_link', nonceField: 'nonce', params: { post_id: '{modal}' }, allowed: 'author', refused: ['subscriber'] },

    // Edit screens.
    { name: 'graphic_data_carousel_image', nonce: 'graphic_data_carousel_image', nonceField: 'nonce', params: { attachment_id: '1' }, allowed: 'editor', refused: ['subscriber'] },
    { name: 'proxy_external_image', nonce: 'save_figure_fields', nonceField: 'figure_nonce', params: { image_url: 'not-an-address' }, allowed: 'author', refused: ['subscriber'] },
    {
        name: 'custom_file_upload',
        nonce: 'save_figure_fields',
        nonceField: 'figure_nonce',
        params: { post_id: '{figure}' },
        files: { uploaded_file: file('uploaded.csv', 'x,y\n1,2\n') },
        allowed: 'editor',
        refused: ['subscriber'],
        knownBug: NO_PERMISSION_CHECK,
    },
    { name: 'custom_file_delete', nonce: 'save_figure_fields', nonceField: 'figure_nonce', params: { post_id: '{figure}', file_name: 'figure-{figure}.html' }, allowed: 'editor', refused: ['subscriber'], knownBug: NO_PERMISSION_CHECK },
    {
        name: 'scene_validate_slug',
        nonce: 'scene_validate_slug_nonce',
        nonceField: 'nonce',
        params: { slug: 'overview', post_id: '0' },
        allowed: 'author',
        refused: ['subscriber'],
        knownBug: 'B9: it checks the nonce, but not whether the person may edit Scenes.',
    },
    {
        name: 'scene_preview',
        nonce: 'none',
        nonceField: 'nonce',
        allowed: 'admin',
        refused: ['subscriber'],
        knownBug: 'B10: the action is registered, but the function it calls does not exist, so it crashes.',
    },

    // Site Checker.
    { name: 'graphic_data_gather_urls', ...checker },
    { name: 'graphic_data_check_url_batch', ...checker },
    { name: 'graphic_data_check_alt_text', ...checker },
    { name: 'graphic_data_check_content_structure', ...checker },

    // Content Transfer.
    { name: 'graphic_data_transfer_preview', ...transfer, nonceField: '_ajax_nonce', params: { scope: 'single', item_id_figure: '{figure}' }, allowed: 'editor' },
    { name: 'graphic_data_transfer_import_upload', ...transfer, nonceField: '_ajax_nonce', params: { size: '1', offset: '0' } },
    { name: 'graphic_data_transfer_import_run', ...transfer, nonceField: '_ajax_nonce', params: { token: 'none' } },
    { name: 'graphic_data_transfer_import_links', ...transfer, nonceField: '_ajax_nonce', params: { token: 'none' } },
    { name: 'graphic_data_transfer_import_cancel', ...transfer, nonceField: '_ajax_nonce', params: { token: 'none' } },
    { name: 'graphic_data_transfer_import_undo', ...transfer, nonceField: '_ajax_nonce', params: { token: 'none' } },
    { name: 'graphic_data_transfer_html_list', ...transfer, nonceField: '_ajax_nonce' },
    // Editors may only rebuild the HTML of Figures they just imported.
    { name: 'graphic_data_transfer_html_figure', ...transfer, nonceField: '_ajax_nonce', params: { figure: '{figure}' }, refused: ['subscriber', 'author', 'editor'] },
    { name: 'graphic_data_transfer_html_save', ...transfer, nonceField: '_ajax_nonce', params: { figure: '{figure}' }, refused: ['subscriber', 'author', 'editor'] },
    { name: 'graphic_data_transfer_render_save', ...transfer, nonceField: '_ajax_nonce', params: { figure: '{figure}' }, refused: ['subscriber', 'author', 'editor'] },
    { name: 'graphic_data_transfer_export', ...transfer, form: true, nonceField: '_wpnonce', params: { scope: 'single', item_id_figure: '{figure}' }, allowed: 'editor' },
    { name: 'graphic_data_transfer_tsv_template', ...transfer, form: true, nonceField: '_wpnonce', refused: ['subscriber', 'author', 'editor'] },

    // Site Analytics.
    { name: 'gd_analytics_save', ...analytics, form: true, nonceField: '_wpnonce' },
    { name: 'gd_analytics_test', ...analytics, nonceField: 'nonce' },
    { name: 'gd_analytics_report', ...analytics, nonceField: 'nonce' },

    // Settings and the Plugins screen.
    { name: 'graphic_data_tutorial_content', form: true, nonce: 'graphic_data_tutorial_content', nonceField: '_wpnonce', allowed: 'admin', refused: ['subscriber', 'author', 'editor'] },
    { name: 'graphic_data_set_uninstall_preference', nonce: 'graphic_data_set_uninstall_preference', nonceField: 'nonce', allowed: 'admin', refused: ['subscriber', 'author', 'editor'] },
];
