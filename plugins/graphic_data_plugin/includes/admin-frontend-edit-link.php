<?php
/**
 * Authenticated edit links for frontend figures and modals.
 *
 * @package Graphic_Data_Plugin
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'wp_head', 'graphic_data_figure_edit_link_config' );

add_action( 'admin_bar_menu', 'graphic_data_admin_bar_preview', 100 );

add_action( 'admin_bar_menu', 'graphic_data_hide_list_archive_link', 100 );

/**
 * Hide the archive toolbar link only on Graphic Data post list screens.
 *
 * @param WP_Admin_Bar $admin_bar The admin bar instance.
 * @return void
 */
function graphic_data_hide_list_archive_link( $admin_bar ): void {
	if ( ! is_admin() ) {
		return;
	}
	$screen = get_current_screen();
	if ( $screen && 'edit' === $screen->base && in_array( $screen->post_type, array( 'instance', 'scene', 'modal', 'figure' ), true ) ) {
		$admin_bar->remove_node( 'archive' );
	}
}

/**
 * Launch the existing live preview from the post editor's toolbar.
 *
 * @param WP_Admin_Bar $admin_bar The admin bar instance.
 * @return void
 */
function graphic_data_admin_bar_preview( $admin_bar ): void {
	if ( ! is_admin() ) {
		return;
	}
	$screen = get_current_screen();
	$labels = array(
		'scene'  => __( 'Preview Scene', 'graphic-data' ),
		'modal'  => __( 'Preview Modal', 'graphic-data' ),
		'figure' => __( 'Preview Figure', 'graphic-data' ),
	);
	if ( ! $screen || 'post' !== $screen->base || ! isset( $labels[ $screen->post_type ] ) ) {
		return;
	}
	$post = get_post();
	if ( ! $post || ! current_user_can( 'edit_post', $post->ID ) ) {
		return;
	}
	$admin_bar->add_node(
		array(
			'id'    => 'graphic-data-preview',
			'title' => $labels[ $screen->post_type ] . ' ' . __( '(Desktop)', 'graphic-data' ),
			'href'  => '#graphic-data-preview',
			'meta'  => array( 'title' => __( 'Preview current editor contents (desktop mode)', 'graphic-data' ) ),
		)
	);
	$admin_bar->add_node(
		array(
			'id'    => 'graphic-data-preview-mobile',
			'title' => $labels[ $screen->post_type ] . ' ' . __( '(Mobile)', 'graphic-data' ),
			'href'  => '#graphic-data-preview-mobile',
			'meta'  => array( 'title' => __( 'Preview current editor contents (mobile mode)', 'graphic-data' ) ),
		)
	);

	// Reuse the list-table duplication action for saved figures only.
	if ( 'figure' === $post->post_type && 'auto-draft' !== $post->post_status ) {
		$admin_bar->add_node(
			array(
				'id'    => 'graphic-data-duplicate-figure',
				'title' => '<span style="color: #ff6b6b;">' . esc_html__( 'Duplicate Figure', 'graphic-data' ) . '</span>',
				'href'  => wp_nonce_url(
					admin_url( 'admin.php?action=duplicate_figure&post=' . absint( $post->ID ) ),
					'duplicate_figure_' . absint( $post->ID )
				),
				'meta'  => array( 'title' => __( 'Duplicate the saved figure as a new draft', 'graphic-data' ) ),
			)
		);
	}
}

/**
 * Expose the permission lookup only on signed-in frontend pages.
 *
 * @return void
 */
function graphic_data_figure_edit_link_config(): void {
	if ( ! is_user_logged_in() ) {
		return;
	}
	wp_print_inline_script_tag(
		(string) wp_json_encode(
			array(
				'url'   => admin_url( 'admin-ajax.php' ),
				'nonce' => wp_create_nonce( 'graphic_data_figure_edit_link' ),
			)
		),
		array(
			'type' => 'application/json',
			'id'   => 'graphic-data-figure-edit-config',
		)
	);
}

add_action( 'wp_ajax_graphic_data_figure_edit_link', 'graphic_data_figure_edit_link' );
add_action( 'wp_ajax_graphic_data_modal_edit_link', 'graphic_data_modal_edit_link' );

/**
 * Use the same access checks for modal edit links.
 *
 * @return void
 */
function graphic_data_modal_edit_link(): void {
	graphic_data_send_post_edit_link( 'modal' );
}

/**
 * Set the figure type explicitly rather than accepting AJAX hook arguments.
 *
 * @return void
 */
function graphic_data_figure_edit_link(): void {
	graphic_data_send_post_edit_link( 'figure' );
}

/**
 * Return an edit URL only when both capabilities and instance access allow it.
 *
 * @param string $post_type The post type the requested post must have ('figure' or 'modal').
 * @return void
 */
function graphic_data_send_post_edit_link( string $post_type ): void {
	check_ajax_referer( 'graphic_data_figure_edit_link', 'nonce' );
	$post_id = isset( $_GET['post_id'] ) ? absint( $_GET['post_id'] ) : 0;
	if ( get_post_type( $post_id ) !== $post_type || ! current_user_can( 'edit_post', $post_id ) ) {
		wp_send_json_success( array( 'url' => '' ) );
	}

	$user = wp_get_current_user();
	if ( in_array( 'author', $user->roles, true ) ) {
		$instances    = get_user_meta( $user->ID, 'assigned_instances', true );
		$location_key = 'modal' === $post_type ? 'modal_location' : 'location';
		$location     = get_post_meta( $post_id, $location_key, true );
		$instance     = is_numeric( $location ) ? absint( $location ) : 0;
		if ( ! $instance || ! is_array( $instances ) || ! in_array( $instance, array_map( 'absint', $instances ), true ) ) {
			wp_send_json_success( array( 'url' => '' ) );
		}
	}

	$data = array( 'url' => get_edit_post_link( $post_id, 'raw' ) );
	if ( 'modal' === $post_type ) {
		$figure_type = get_post_type_object( 'figure' );
		$modal_location = get_post_meta( $post_id, 'modal_location', true );
		$instance_id    = is_numeric( $modal_location ) ? (int) $modal_location : 0;
		if ( $figure_type && current_user_can( $figure_type->cap->edit_posts ) && $instance_id > 0 ) {
			$modal_scene = get_post_meta( $post_id, 'modal_scene', true );
			$modal_scene = is_numeric( $modal_scene ) ? absint( $modal_scene ) : 0;
			$data['figures_url'] = add_query_arg(
				array(
					'post_status'     => 'all',
					'post_type'       => 'figure',
					'figure_instance' => $instance_id,
					'figure_scene'    => $modal_scene,
					'figure_icon'     => $post_id,
					'filter_action'   => 'Filter',
					'paged'           => 1,
				),
				admin_url( 'edit.php' )
			);
		}
	}

	wp_send_json_success( $data );
}
