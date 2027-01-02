<?php
/**
 * The plugin bootstrap file
 *
 * This file is read by WordPress to generate the plugin information in the plugin
 * admin area. This file also includes all of the dependencies used by the plugin,
 * registers the activation and deactivation functions, and defines a function
 * that starts the plugin.
 *
 * @link              https://github.com/ioos/sanctuarywatch_graphicdata
 * @package           GraphicData_Plugin
 *
 * @wordpress-plugin
 * Plugin Name:       Graphic Data Plugin
 * Plugin URI:        https://github.com/ioos/sanctuarywatch_graphicdata
 * Description:       This plugin customizes a Wordpress installation for the requirements of the Graphic Data framework.
 * Version:           1.13.0
 * Author:            Graphic Data Team
 * Author URI:        https://www.noaa.gov
 * License:           MIT
 * License URI:       https://opensource.org/license/mit
 * Text Domain:       graphic-data
 * Requires Plugins:  svg-support
 * Domain Path:       /languages
 */

// If this file is called directly, abort.
if ( ! defined( 'WPINC' ) ) {
	die;
}

// Prevent direct access.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// Get plugin version from header.
if ( ! defined( 'GRAPHIC_DATA_PLUGIN_VERSION' ) ) {
	$graphic_data_plugin_data = get_file_data( __FILE__, array( 'Version' => 'Version' ) );
	define( 'GRAPHIC_DATA_PLUGIN_VERSION', $graphic_data_plugin_data['Version'] );
}

/**
 * The core plugin class that is used to define
 * admin-specific hooks, and public-facing site hooks.
 */
require plugin_dir_path( __FILE__ ) . 'includes/admin.php';
require_once plugin_dir_path( __FILE__ ) . 'includes/figure-shortlinks.php';
require_once plugin_dir_path( __FILE__ ) . 'includes/modal-shortlinks.php';
require_once plugin_dir_path( __FILE__ ) . 'includes/sitemap.php';
require_once plugin_dir_path( __FILE__ ) . 'includes/site-address.php';
require_once plugin_dir_path( __FILE__ ) . 'includes/admin-frontend-edit-link.php';
require_once plugin_dir_path( __FILE__ ) . 'includes/page-title-appearance.php';


/**
 * The directory path of the plugin.
 */
define( 'GRAPHIC_DATA_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );

/**
 * The data directory inside of wp-content
 */
define( 'GRAPHIC_DATA_DATA_DIR', WP_CONTENT_DIR . '/data' );
define( 'GRAPHIC_DATA_DATA_URL', content_url( 'data' ) );

/**
 * Determine whether the Graphic Data Theme is the active theme.
 */
define( 'GRAPHIC_DATA_IS_ACTIVE_THEME', get_template() === 'graphic_data_theme' );

/**
 * Plugin activation callback.
 *
 * Ensures the public data directory exists when the plugin is activated. Creates figure, modal, and
 * scene publishing capabilities for the Author role.
 *
 * @see graphic_data_ensure_public_data_dir()
 */
function graphic_data_activate() {
	graphic_data_ensure_public_data_dir();

	$author_role = get_role( 'author' );
	$author_role->add_cap( 'edit_figures' );
	$author_role->add_cap( 'edit_published_figures' );
	$author_role->add_cap( 'publish_figures' );
	$author_role->add_cap( 'delete_figures' );
	$author_role->add_cap( 'delete_published_figures' );

	$author_role->add_cap( 'edit_modals' );
	$author_role->add_cap( 'edit_published_modals' );
	$author_role->add_cap( 'publish_modals' );
	$author_role->add_cap( 'delete_modals' );
	$author_role->add_cap( 'delete_published_modals' );

	$author_role->add_cap( 'edit_scenes' );
	$author_role->add_cap( 'edit_published_scenes' );
	$author_role->add_cap( 'publish_scenes' );
	$author_role->add_cap( 'delete_scenes' );
	$author_role->add_cap( 'delete_published_scenes' );

	/*
	 * Regenerate WordPress rewrite rules.
	 *
	 * Our rewrite_rules_array filter will be applied
	 * automatically while the rules are regenerated.
	 */
	flush_rewrite_rules();
}
register_activation_hook( __FILE__, 'graphic_data_activate' );

/**
 * Plugin deactivation callback.
 *
 * Removes figure, modal, and scene publishing capabilities from the Author role
 * that were granted on activation.
 *
 * @see graphic_data_activate()
 */
function graphic_data_deactivate() {
	$author_role = get_role( 'author' );
	$author_role->remove_cap( 'edit_figures' );
	$author_role->remove_cap( 'edit_published_figures' );
	$author_role->remove_cap( 'publish_figures' );
	$author_role->remove_cap( 'delete_figures' );
	$author_role->remove_cap( 'delete_published_figures' );

	$author_role->remove_cap( 'edit_modals' );
	$author_role->remove_cap( 'edit_published_modals' );
	$author_role->remove_cap( 'publish_modals' );
	$author_role->remove_cap( 'delete_modals' );
	$author_role->remove_cap( 'delete_published_modals' );

	$author_role->remove_cap( 'edit_scenes' );
	$author_role->remove_cap( 'edit_published_scenes' );
	$author_role->remove_cap( 'publish_scenes' );
	$author_role->remove_cap( 'delete_scenes' );
	$author_role->remove_cap( 'delete_published_scenes' );
}
register_deactivation_hook( __FILE__, 'graphic_data_deactivate' );

add_action( 'admin_init', 'graphic_data_ensure_public_data_dir' ); // fallback after migrations.

/**
 * Ensure the public data directory exists with correct permissions.
 *
 * Creates GRAPHIC_DATA_DATA_DIR if it does not already exist, sets directory
 * permissions to 0755, and drops an index.php guard file to prevent directory
 * browsing while still allowing direct file access.
 *
 * On failure the error is persisted to the 'graphic_data_data_dir_error' option
 * so it can be surfaced via admin notices; on success that option is deleted.
 *
 * @since 1.0.0
 *
 * @return void
 */
function graphic_data_ensure_public_data_dir() {
	// Bail during this plugin's own deactivation request. admin_init fires
	// before plugins.php processes the deactivate action, so without this
	// check the data directory (and any deletion a user just confirmed via
	// Graphic_Data_Deactivation_Cleanup) would be recreated out from under
	// the deactivation that is about to happen.
	if (
		isset( $_GET['action'], $_GET['plugin'] ) // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		&& 'deactivate' === $_GET['action'] // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		&& plugin_basename( __FILE__ ) === sanitize_text_field( wp_unslash( $_GET['plugin'] ) ) // phpcs:ignore WordPress.Security.NonceVerification.Recommended
	) {
		return;
	}

	// Create dir if missing.
	if ( ! is_dir( GRAPHIC_DATA_DATA_DIR ) ) {
		if ( ! wp_mkdir_p( GRAPHIC_DATA_DATA_DIR ) ) {
			update_option( 'graphic_data_data_dir_error', 'Could not create ' . GRAPHIC_DATA_DATA_DIR . '. Check permissions.' );
			return;
		}
	}

	// Ensure perms (drwxr-xr-x).
	@chmod( GRAPHIC_DATA_DATA_DIR, 0755 );

	// Create index.php to block directory access (but not file access).
	$index = GRAPHIC_DATA_DATA_DIR . '/index.php';
	if ( ! file_exists( $index ) ) {
		$contents = "<?php\nhttp_response_code(403); exit; // Block directory browsing\n";
		@file_put_contents( $index, $contents );
		@chmod( $index, 0644 );
	}

	// Copy README file into data directory if it does not already exist.
	$readme_source      = GRAPHIC_DATA_PLUGIN_DIR . 'example_files/readme_about_data.md';
	$readme_destination = GRAPHIC_DATA_DATA_DIR . '/readme_about_data.md';

	if ( file_exists( $readme_source ) && ! file_exists( $readme_destination ) ) {
		if ( ! copy( $readme_source, $readme_destination ) ) {
			update_option( 'graphic_data_data_dir_error', 'Could not copy readme_about_data.md into ' . GRAPHIC_DATA_DATA_DIR . '.' );
			return;
		}

		@chmod( $readme_destination, 0644 );
	}

	delete_option( 'graphic_data_data_dir_error' );
}

/**
 * Register the blocks in the plugin.
 *
 * Ensures the public data directory exists when the plugin is activated.
 *
 * @see graphic_data_ensure_public_data_dir()
 */
function graphic_data_register_blocks() {
	register_block_type( __DIR__ . '/blocks/insert-figure/build' );
	$figure_modebar_styles = 'public/modebar.css';
	$figure_modebar_path   = __DIR__ . '/' . $figure_modebar_styles;
	if ( is_file( $figure_modebar_path ) ) {
		wp_enqueue_block_style(
			'create-block/graphic-data-insert-figure',
			array(
				'handle' => 'graphic-data-figure-modebar',
				'src'    => plugins_url( $figure_modebar_styles, __FILE__ ),
				'path'   => $figure_modebar_path,
				'ver'    => filemtime( $figure_modebar_path ),
			)
		);
	}
	register_block_type( __DIR__ . '/blocks/insert-modal/build' );
	register_block_type( __DIR__ . '/blocks/insert-scene/build' );
	register_block_type( __DIR__ . '/blocks/insert-instance/build' );
}

add_action( 'init', 'graphic_data_register_blocks' );

add_action(
	'enqueue_block_editor_assets',
	function () {
		wp_enqueue_editor();
	}
);

/**
 * Register the figure fields for posts.
 *
 * Ensures the public data directory exists when the plugin is activated.
 *
 * @see graphic_data_ensure_public_data_dir()
 */
function graphic_data_register_figure_block_meta() {

	$post_types = array( 'post', 'page' );

	$fields = array(
		'figure_published',
		'figure_path',
		'figure_title',
		'figure_title_alignment',
		'figure_title_bold',
		'figure_title_large',
		'figure_science_link_text',
		'figure_science_link_url',
		'figure_data_link_text',
		'figure_data_link_url',
		'figure_internal_url_checkbox',
		'figure_internal_url',
		'figure_external_url',
		'figure_external_alt',
		'figure_code',
		'figure_iframe_code',
		'uploaded_html_file',
		'uploaded_path_html',
		'figure_upload_file',
		'figure_interactive_arguments',
		'figure_interactive_args_rendered',
		'figure_caption_short',
		'figure_caption_long',
	);

	foreach ( $post_types as $post_type ) {
		foreach ( $fields as $field ) {
			register_post_meta(
				$post_type,
				$field,
				array(
					'show_in_rest'      => true,
					'single'            => true,
					'type'              => 'string',
					'sanitize_callback' => 'wp_kses_post',
					'auth_callback'     => function () {
						return current_user_can( 'edit_posts' );
					},
				)
			);
		}
	}
}

add_action( 'init', 'graphic_data_register_figure_block_meta' );

add_action( 'rest_api_init', 'graphic_data_register_figure_block_routes' );

/**
 * Hide Graphic Data drafts from REST collections and search.
 *
 * @param array           $args    Post query arguments.
 * @param WP_REST_Request $request REST request.
 * @return array Filtered post query arguments.
 */
function graphic_data_rest_exclude_drafts( $args, $request ) {
	// WordPress checks edit permissions for each item in editor collections.
	if ( 'edit' === $request['context'] && 'rest_post_search_query' !== current_filter() ) {
		return $args;
	}

	$post_types = array_intersect( array( 'about', 'scene', 'modal', 'figure' ), (array) $args['post_type'] );
	if ( ! $post_types ) {
		return $args;
	}

	$args['graphic_data_exclude_drafts'] = array_values( $post_types );
	return $args;
}
foreach ( array( 'about', 'scene', 'modal', 'figure', 'post_search' ) as $graphic_data_rest_type ) {
	add_filter( "rest_{$graphic_data_rest_type}_query", 'graphic_data_rest_exclude_drafts', 20, 2 );
}
unset( $graphic_data_rest_type );

/**
 * Leave drafts out of queries marked by graphic_data_rest_exclude_drafts().
 *
 * This is a subquery rather than a meta_query. A meta_query needs two joins to
 * the post meta table for each post type, and the second matches every meta row
 * of a post, so REST search multiplied them into a query that took minutes.
 *
 * @param string   $where WHERE clause of the query.
 * @param WP_Query $query The query.
 * @return string Filtered WHERE clause.
 */
function graphic_data_exclude_drafts_where( $where, $query ) {
	global $wpdb;

	$post_types = $query->get( 'graphic_data_exclude_drafts' );
	if ( ! is_array( $post_types ) || ! $post_types ) {
		return $where;
	}

	foreach ( $post_types as $post_type ) {
		$where .= $wpdb->prepare(
			" AND {$wpdb->posts}.ID NOT IN ( SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = %s AND meta_value = 'draft' )",
			$post_type . '_published'
		);
	}

	return $where;
}
add_filter( 'posts_where', 'graphic_data_exclude_drafts_where', 10, 2 );

/**
 * Require permission to edit a draft before reading it through a post endpoint.
 *
 * @param mixed           $response Response or error from an earlier filter.
 * @param array           $handler  Matched endpoint handler.
 * @param WP_REST_Request $request  REST request.
 * @return mixed The earlier response or a REST error.
 */
function graphic_data_rest_protect_draft( $response, $handler, $request ) {
	if ( is_wp_error( $response ) || ! in_array( $request->get_method(), array( 'GET', 'HEAD' ), true ) ) {
		return $response;
	}

	$callback = $handler['callback'];
	$params   = $request->get_url_params();
	if ( ! is_array( $callback ) || ! ( $callback[0] instanceof WP_REST_Posts_Controller ) || empty( $params['id'] ) ) {
		return $response;
	}

	$post = get_post( (int) $params['id'] );
	if ( ! $post || current_user_can( 'edit_post', $post->ID ) ) {
		return $response;
	}

	if ( 'draft' === $post->post_status ||
		( in_array( $post->post_type, array( 'about', 'scene', 'modal', 'figure' ), true ) &&
			'draft' === get_post_meta( $post->ID, $post->post_type . '_published', true ) )
	) {
		return new WP_Error( 'rest_post_invalid_id', 'Invalid post ID.', array( 'status' => 404 ) );
	}

	return $response;
}
add_filter( 'rest_request_before_callbacks', 'graphic_data_rest_protect_draft', 10, 3 );

/**
 * Registers REST API routes for the figure block.
 *
 * Registers a route at `graphic-data/v1/figure/<id>` supporting:
 * - GET: retrieves figure block meta via {@see graphic_data_get_figure_block_meta()}
 * - POST/PUT/PATCH: saves figure block meta via {@see graphic_data_save_figure_block_meta()}
 *
 * GET allows public access to publicly viewable figures marked as published.
 * Editors may also read drafts. Saving requires `edit_post` capability.
 *
 * Hooked to `rest_api_init`.
 *
 * @return void
 */
function graphic_data_register_figure_block_routes() {
	register_rest_route(
		'graphic-data/v1',
		'/figure/(?P<id>\d+)',
		array(
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => 'graphic_data_get_figure_block_meta',
				'permission_callback' => function ( $request ) {
					$post_id = absint( $request['id'] );
					$post = get_post( $post_id );

					if ( ! $post || 'figure' !== $post->post_type ) {
						return false;
					}

					if ( current_user_can( 'edit_post', $post_id ) ) {
						return true;
					}

					return is_post_publicly_viewable( $post )
						&& '' === $post->post_password
						&& 'published' === get_post_meta( $post_id, 'figure_published', true );
				},
			),
			array(
				'methods'             => WP_REST_Server::EDITABLE,
				'callback'            => 'graphic_data_save_figure_block_meta',
				'permission_callback' => function ( $request ) {
					$post_id = absint( $request['id'] );
					return current_user_can( 'edit_post', $post_id );
				},
			),
		)
	);
}


/**
 * Retrieves figure block meta fields for a given post via the REST API.
 *
 * Handles GET requests to `graphic-data/v1/figure/<id>`. Returns a flat object
 * of all figure-related post meta, including fields from the `figure_science_info`
 * and `figure_data_info` Exopite fieldsets which are unpacked into top-level keys
 * for easier consumption by React.
 *
 * @param WP_REST_Request $request The REST request. Must contain a numeric `id` param
 *                                 matching a post of type `figure`.
 * @return WP_REST_Response|WP_Error Response containing figure meta on success, or a
 *                                   400 WP_Error if the post is not of type `figure`.
 */
function graphic_data_get_figure_block_meta( WP_REST_Request $request ) {
	$post_id = absint( $request['id'] );

	if ( 'figure' !== get_post_type( $post_id ) ) {
		return new WP_Error(
			'invalid_post_type',
			'This endpoint only supports figure posts.',
			array( 'status' => 400 )
		);
	}

	$science_info = get_post_meta( $post_id, 'figure_science_info', true );
	$data_info    = get_post_meta( $post_id, 'figure_data_info', true );

	if ( ! is_array( $science_info ) ) {
		$science_info = array();
	}

	if ( ! is_array( $data_info ) ) {
		$data_info = array();
	}

	return rest_ensure_response(
		array(
			'figure_published'                 => get_post_meta( $post_id, 'figure_published', true ),
			'location'                         => get_post_meta( $post_id, 'location', true ),
			'figure_scene'                     => get_post_meta( $post_id, 'figure_scene', true ),
			'figure_modal'                     => get_post_meta( $post_id, 'figure_modal', true ),
			'figure_tab'                       => get_post_meta( $post_id, 'figure_tab', true ),
			'figure_order'                     => get_post_meta( $post_id, 'figure_order', true ),
			'figure_path'                      => get_post_meta( $post_id, 'figure_path', true ),
			'figure_title'                     => get_post_meta( $post_id, 'figure_title', true ),
			'figure_title_alignment'           => get_post_meta( $post_id, 'figure_title_alignment', true ),
			'figure_title_bold'                => get_post_meta( $post_id, 'figure_title_bold', true ),
			'figure_title_large'               => get_post_meta( $post_id, 'figure_title_large', true ),
			'figure_internal_url_checkbox'     => get_post_meta( $post_id, 'figure_internal_url_checkbox', true ),
			'figure_internal_url'              => get_post_meta( $post_id, 'figure_internal_url', true ),
			'figure_image'                     => get_post_meta( $post_id, 'figure_image', true ),
			'figure_external_url'              => get_post_meta( $post_id, 'figure_external_url', true ),
			'figure_external_alt'              => get_post_meta( $post_id, 'figure_external_alt', true ),
			'figure_code'                      => get_post_meta( $post_id, 'figure_code', true ),
			'figure_iframe_code'               => get_post_meta( $post_id, 'figure_iframe_code', true ),
			'uploaded_html_file'               => get_post_meta( $post_id, 'uploaded_html_file', true ),
			'uploaded_path_html'               => get_post_meta( $post_id, 'uploaded_path_html', true ),
			'figure_upload_file'               => get_post_meta( $post_id, 'figure_upload_file', true ),
			'uploaded_file'                    => get_post_meta( $post_id, 'uploaded_file', true ),
			'figure_interactive_arguments'     => get_post_meta( $post_id, 'figure_interactive_arguments', true ),
			'figure_interactive_args_rendered' => get_post_meta( $post_id, 'figure_interactive_args_rendered', true ),
			'figure_caption_short'             => get_post_meta( $post_id, 'figure_caption_short', true ),
			'figure_caption_long'              => get_post_meta( $post_id, 'figure_caption_long', true ),

			// Flatten Exopite fieldsets for React.
			'figure_science_link_text'     => isset( $science_info['figure_science_link_text'] ) ? $science_info['figure_science_link_text'] : '',
			'figure_science_link_url'      => isset( $science_info['figure_science_link_url'] ) ? $science_info['figure_science_link_url'] : '',
			'figure_data_link_text'        => isset( $data_info['figure_data_link_text'] ) ? $data_info['figure_data_link_text'] : '',
			'figure_data_link_url'         => isset( $data_info['figure_data_link_url'] ) ? $data_info['figure_data_link_url'] : '',
		)
	);
}

/**
 * Begins execution of the plugin.
 *
 * Since everything within the plugin is registered via hooks,
 * then kicking off the plugin from this point in the file does
 * not affect the page life cycle.
 */
function graphic_data_plugin_run() {

	$plugin = new Graphic_Data_Plugin();
	$plugin->run();
}
graphic_data_plugin_run();
