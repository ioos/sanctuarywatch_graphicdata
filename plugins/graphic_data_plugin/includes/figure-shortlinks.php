<?php
/**
 * Short figure links (/f/<ID>/) that redirect to the figure.
 *
 * @package GraphicData_Plugin
 */

/**
 * Force figure shortlinks to the beginning of WordPress rewrite rules.
 *
 * This prevents the generic:
 *
 * ([^/]+)/([^/]+)/?$
 *
 * rule from capturing:
 *
 * /f/127/
 *
 * before the figure shortlink rule can process it.
 *
 * @param array $rules Existing WordPress rewrite rules.
 *
 * @return array
 */
function graphic_data_add_figure_shortlink_rewrite( $rules ) {

	$figure_rules = array(
		'^f/([0-9]+)/?$' =>
			'index.php?graphic_data_figure_id=$matches[1]',
	);

	return $figure_rules + $rules;

	return $rules;
}
add_filter(
	'rewrite_rules_array',
	'graphic_data_add_figure_shortlink_rewrite',
	9999
);

/**
 * Register the custom figure shortlink query variable.
 *
 * @param array $vars Existing WordPress query variables.
 *
 * @return array
 */
function graphic_data_add_figure_query_var( $vars ) {

	$vars[] = 'graphic_data_figure_id';

	return $vars;
}
add_filter(
	'query_vars',
	'graphic_data_add_figure_query_var'
);

/**
 * Stop with an "unavailable" page when a shortlink leads to draft content.
 *
 * Without this, the redirect would show the title of a draft modal in the
 * address and open nothing.
 *
 * @param int $post_id The figure, or its modal or scene.
 * @return void
 */
function graphic_data_require_figure_shortlink_target( int $post_id ): void {
	$post = get_post( $post_id );
	if ( $post && graphic_data_is_shortlink_target_available( $post ) ) {
		return;
	}
	wp_die(
		esc_html__( 'This figure is unavailable, or its modal or scene is not published.', 'graphic-data' ),
		esc_html__( 'Figure unavailable', 'graphic-data' ),
		array(
			'response'  => 404,
			'back_link' => true,
		)
	);
}

/**
 * Redirect a figure shortlink to its actual location.
 *
 * @return void
 */
function graphic_data_redirect_figure_shortlink() {

	if ( is_admin() ) {
		return;
	}

	global $wp;

	$raw_figure_id = get_query_var(
		'graphic_data_figure_id'
	);

	// Unrelated requests have no figure ID and should be ignored silently.
	if ( empty( $raw_figure_id ) || ! is_scalar( $raw_figure_id ) ) {
		return;
	}

	/*
	 * ---------------------------------------------------------
	 * FIGURE
	 * ---------------------------------------------------------
	 */

	$figure_id = absint(
		$raw_figure_id
	);

	if ( ! $figure_id ) {
		return;
	}

	$figure_post = get_post(
		$figure_id
	);

	if ( ! $figure_post ) {

		error_log(
			'FIGURE SHORTLINK STOPPED: Requested figure does not exist.'
		);

		$root_url = home_url( '/' );

		echo '<script>';
		echo 'alert("The requested figure does not exist.");';
		echo 'window.location.replace(' . wp_json_encode( $root_url ) . ');';
		echo '</script>';

		exit;
	}

	$figure_post_type = get_post_type(
		$figure_id
	);

	if ( 'figure' !== $figure_post_type ) {
		error_log(
			'FIGURE SHORTLINK STOPPED: Post is not a figure CPT.'
		);
		return;
	}

	graphic_data_require_figure_shortlink_target( $figure_id );

	$figure_modal_number = absint(
		get_post_meta(
			$figure_id,
			'figure_modal',
			true
		)
	);

	$figure_tab = absint(
		get_post_meta(
			$figure_id,
			'figure_tab',
			true
		)
	);

	if (
		! $figure_modal_number ||
		! $figure_tab
	) {
		error_log(
			'FIGURE SHORTLINK STOPPED: Missing figure_modal or figure_tab.'
		);
		return;
	}

	/*
	 * ---------------------------------------------------------
	 * MODAL
	 * ---------------------------------------------------------
	 */

	$modal_id = $figure_modal_number;

	$modal_post_type = get_post_type(
		$modal_id
	);

	if ( 'modal' !== $modal_post_type ) {
		error_log(
			'FIGURE SHORTLINK STOPPED: Related post is not a modal CPT.'
		);
		return;
	}

	graphic_data_require_figure_shortlink_target( $modal_id );

	$modal_title = get_the_title(
		$modal_id
	);

	$modal_title = wp_specialchars_decode(
		$modal_title,
		ENT_QUOTES
	);

	$modal_slug = sanitize_title(
		$modal_title
	);

	error_log(
		'FIGURE SHORTLINK: Modal slug = ' .
		$modal_slug
	);

	$modal_scene_number = absint(
		get_post_meta(
			$modal_id,
			'modal_scene',
			true
		)
	);

	if (
		empty( $modal_slug ) ||
		! $modal_scene_number
	) {
		error_log(
			'FIGURE SHORTLINK STOPPED: Missing modal slug or modal_scene.'
		);
		return;
	}

	/*
	 * ---------------------------------------------------------
	 * SCENE
	 * ---------------------------------------------------------
	 */

	$scene_id = $modal_scene_number;

	$scene_post_type = get_post_type(
		$scene_id
	);

	if ( 'scene' !== $scene_post_type ) {
		error_log(
			'FIGURE SHORTLINK STOPPED: Related post is not a scene CPT.'
		);
		return;
	}

	graphic_data_require_figure_shortlink_target( $scene_id );

	$scene_slug = get_post_field(
		'post_name',
		$scene_id
	);

	$scene_instance_number = absint(
		get_post_meta(
			$scene_id,
			'scene_location',
			true
		)
	);

	if (
		empty( $scene_slug ) ||
		! $scene_instance_number
	) {
		error_log(
			'FIGURE SHORTLINK STOPPED: Missing scene slug or scene_location.'
		);
		return;
	}

	/*
	 * ---------------------------------------------------------
	 * INSTANCE
	 * ---------------------------------------------------------
	 */

	$instance_id = $scene_instance_number;

	$instance_post_type = get_post_type(
		$instance_id
	);

	if ( 'instance' !== $instance_post_type ) {
		error_log(
			'FIGURE SHORTLINK STOPPED: Related post is not an instance CPT.'
		);
		return;
	}

	$instance_slug = get_post_meta(
		$instance_id,
		'instance_slug',
		true
	);

	if ( empty( $instance_slug ) ) {
		error_log(
			'FIGURE SHORTLINK STOPPED: instance_slug is empty.'
		);
		return;
	}

	/*
	 * ---------------------------------------------------------
	 * CONSTRUCT URL
	 * ---------------------------------------------------------
	 */

	$base_url = home_url(
		'/' .
		trim( $instance_slug, '/' ) .
		'/' .
		trim( $scene_slug, '/' ) .
		'/'
	);

	$constructed_figure_url =
		$base_url .
		'#' .
		$modal_slug .
		'/' .
		$figure_tab .
		'?figure=' .
		$figure_id;

	/*
	 * ---------------------------------------------------------
	 * REDIRECT
	 * ---------------------------------------------------------
	 */

	wp_redirect(
		$constructed_figure_url,
		302
	);

	exit;
}
add_action(
	'template_redirect',
	'graphic_data_redirect_figure_shortlink'
);
