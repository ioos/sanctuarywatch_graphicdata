<?php
/**
 * Stable modal links that open the modal in its parent scene.
 *
 * @package GraphicData_Plugin
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_filter( 'rewrite_rules_array', 'graphic_data_add_modal_shortlink_rewrite', 9999 );

/**
 * Keep modal shortlinks ahead of generic instance/scene rules.
 *
 * @param array<string, string> $rules Rewrite rules, regex => query string.
 * @return array<string, string>
 */
function graphic_data_add_modal_shortlink_rewrite( $rules ): array {
	return array( '^m/([0-9]+)/?$' => 'index.php?graphic_data_modal_id=$matches[1]' ) + $rules;
}

add_filter( 'query_vars', 'graphic_data_add_modal_query_var' );

/**
 * Register the modal shortlink query variable.
 *
 * @param string[] $vars Public query variables.
 * @return string[]
 */
function graphic_data_add_modal_query_var( $vars ): array {
	$vars[] = 'graphic_data_modal_id';
	return $vars;
}

add_action( 'parse_request', 'graphic_data_parse_modal_shortlink' );

/**
 * Support existing installations before their next rewrite-rule refresh.
 *
 * @param WP $wp The current WordPress environment instance.
 * @return void
 */
function graphic_data_parse_modal_shortlink( $wp ): void {
	if ( preg_match( '~^m/([0-9]+)/?$~', $wp->request, $matches ) ) {
		$wp->query_vars = array( 'graphic_data_modal_id' => $matches[1] );
	}
}

/**
 * Whether a figure, modal or scene can be opened from a shortlink.
 *
 * Checks the Graphic Data status as well as the WordPress one: drafts are
 * usually published as far as WordPress is concerned.
 *
 * @param WP_Post $post              The figure, modal or scene.
 * @param bool    $allow_draft_scene Optional. Whether a draft scene counts as available. Default false.
 * @return bool
 */
function graphic_data_is_shortlink_target_available( WP_Post $post, bool $allow_draft_scene = false ): bool {
	if ( ! is_post_publicly_viewable( $post ) ) {
		return false;
	}
	$status = get_post_meta( $post->ID, $post->post_type . '_published', true );
	if ( 'scene' === $post->post_type ) {
		return 'draft' !== $status || $allow_draft_scene;
	}
	return 'published' === $status;
}

/**
 * Resolve a publicly available modal and its parent scene.
 *
 * @param int $modal_id The modal post ID.
 * @return string The scene URL with the modal's hash, or '' when the modal can't be linked.
 */
function graphic_data_get_modal_shortlink_destination( int $modal_id ): string {
	// get_post( 0 ) would return the global post, so reject missing IDs up front.
	if ( ! $modal_id ) {
		return '';
	}
	$modal = get_post( $modal_id );
	if ( ! $modal || 'modal' !== $modal->post_type || ! graphic_data_is_shortlink_target_available( $modal ) || '' !== $modal->post_password ) {
		return '';
	}

	$scene_id = get_post_meta( $modal->ID, 'modal_scene', true );
	$scene    = is_numeric( $scene_id ) && absint( $scene_id ) ? get_post( absint( $scene_id ) ) : null;
	// Signed-in users can open draft scenes; see the theme's single-scene.php.
	if ( ! $scene || 'scene' !== $scene->post_type || ! graphic_data_is_shortlink_target_available( $scene, is_user_logged_in() ) || '' !== $scene->post_password ) {
		return '';
	}

	$instance_id = get_post_meta( $scene->ID, 'scene_location', true );
	$instance    = is_numeric( $instance_id ) && absint( $instance_id ) ? get_post( absint( $instance_id ) ) : null;
	if ( ! $instance || 'instance' !== $instance->post_type ) {
		return '';
	}
	$instance_slug = get_post_meta( $instance->ID, 'instance_slug', true );
	$modal_slug    = sanitize_title( wp_specialchars_decode( get_the_title( $modal->ID ), ENT_QUOTES ) );
	if ( ! is_string( $instance_slug ) || ! $instance_slug || ! $scene->post_name || ! $modal_slug ) {
		return '';
	}

	return home_url( '/' . trim( $instance_slug, '/' ) . '/' . $scene->post_name . '/' ) . '#' . $modal_slug;
}

add_action( 'template_redirect', 'graphic_data_redirect_modal_shortlink', 1 );

/**
 * Redirect before WordPress attempts to canonicalize the shortlink.
 *
 * @return void
 */
function graphic_data_redirect_modal_shortlink(): void {
	$raw_id = get_query_var( 'graphic_data_modal_id' );
	if ( is_admin() || '' === $raw_id || ! is_scalar( $raw_id ) ) {
		return;
	}
	$destination = graphic_data_get_modal_shortlink_destination( absint( $raw_id ) );
	if ( ! $destination ) {
		wp_die(
			esc_html__( 'This modal is unavailable or does not have a published parent scene and valid instance assignment.', 'graphic-data' ),
			esc_html__( 'Modal unavailable', 'graphic-data' ),
			array(
				'response'  => 404,
				'back_link' => true,
			)
		);
	}
	wp_safe_redirect( $destination, 302 );
	exit;
}

add_action( 'admin_bar_menu', 'graphic_data_admin_bar_content_shortlink', 100 );

/**
 * Point the editor toolbar's View action at the frontend scene.
 *
 * @param WP_Admin_Bar $admin_bar The admin bar instance.
 * @return void
 */
function graphic_data_admin_bar_content_shortlink( $admin_bar ): void {
	if ( ! is_admin() ) {
		return;
	}
	$post = get_post();
	if ( ! $post || ! in_array( $post->post_type, array( 'figure', 'modal' ), true ) ) {
		return;
	}
	$node = $admin_bar->get_node( 'view' );
	if ( ! $node ) {
		return;
	}
	$prefix     = 'figure' === $post->post_type ? 'f' : 'm';
	$node->href = home_url( '/' . $prefix . '/' . $post->ID . '/' );
	$admin_bar->add_node( (array) $node );
}
