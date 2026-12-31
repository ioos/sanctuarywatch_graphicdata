<?php
/**
 * What the site's sitemap (wp-sitemap.xml) tells search engines about Graphic Data content.
 *
 * WordPress lists everything of a public post type. Much of that has no page of its own, or one
 * that isn't meant for visitors.
 *
 * @package GraphicData_Plugin
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_filter( 'wp_sitemaps_post_types', 'graphic_data_sitemap_post_types' );

/**
 * Leave out content that has no page of its own.
 *
 * Instances, modals and figures are shown within scenes. Scenes and About only have a page if the
 * theme has a template for them.
 *
 * @param array<string, WP_Post_Type> $post_types The post types in the sitemap, by name.
 * @return array<string, WP_Post_Type>
 */
function graphic_data_sitemap_post_types( $post_types ): array {
	unset( $post_types['instance'], $post_types['modal'], $post_types['figure'] );
	foreach ( array( 'scene', 'about' ) as $type ) {
		if ( '' === locate_template( "single-$type.php" ) ) {
			unset( $post_types[ $type ] );
		}
	}
	return $post_types;
}

add_filter( 'wp_sitemaps_posts_query_args', 'graphic_data_sitemap_query_args', 10, 2 );

/**
 * Leave out drafts and placeholders, and scenes of an instance that isn't published.
 *
 * A Graphic Data draft is published as far as WordPress is concerned.
 *
 * @param array<string, mixed> $args      Arguments of the query for the sitemap.
 * @param string               $post_type The post type that is listed.
 * @return array<string, mixed>
 */
function graphic_data_sitemap_query_args( $args, $post_type ): array {
	if ( 'scene' !== $post_type && 'about' !== $post_type ) {
		return $args;
	}

	$meta_query = isset( $args['meta_query'] ) && is_array( $args['meta_query'] ) ? $args['meta_query'] : array();

	// As in the theme's single-scene.php and single-about.php: without a status, it is shown.
	$meta_query[] = array(
		'relation' => 'OR',
		array(
			'key'     => $post_type . '_published',
			'compare' => 'NOT EXISTS',
		),
		array(
			'key'     => $post_type . '_published',
			'value'   => 'draft',
			'compare' => '!=',
		),
	);

	if ( 'scene' === $post_type ) {
		$instances = get_posts(
			array(
				'post_type'      => 'instance',
				'posts_per_page' => -1,
				'fields'         => 'ids',
				'meta_query'     => array(
					array(
						'key'   => 'instance_status',
						'value' => 'Published',
					),
					// It is the first part of the address of a scene.
					array(
						'key'     => 'instance_slug',
						'value'   => '',
						'compare' => '!=',
					),
					array(
						'key'     => 'graphic_data_placeholder_id',
						'compare' => 'NOT EXISTS',
					),
				),
			)
		);
		$meta_query[] = array(
			'key'     => 'scene_location',
			'value'   => $instances ? $instances : array( 0 ),
			'compare' => 'IN',
		);
	}

	$args['meta_query'] = $meta_query;
	return $args;
}
