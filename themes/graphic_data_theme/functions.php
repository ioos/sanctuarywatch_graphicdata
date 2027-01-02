<?php
/**
 * Theme Functionality File
 *
 * This file is part of a WordPress theme and is responsible for defining and handling the loading of all theme-specific
 * scripts, styles, and custom post types. The functions are designed to enhance the theme's capabilities, ensuring
 * proper style, script management, and custom post type functionalities. Each function is hooked to an appropriate action or filter within WordPress to ensure they execute at the right time
 * during page load or admin panel interactions. Proper use of actions and filters follows WordPress best practices,
 * aiming to extend the functionality of WordPress themes without modifying core files.
 *
 * @package GraphicData_Theme
 */

/**
 * Get the current theme version number from style.css
 *
 * Retrieves the version string from the theme's style.css header.
 * Used for cache-busting enqueued styles and scripts.
 *
 * @since 1.0.0
 *
 * @return string The theme version number (e.g., '1.0.0')
 */
function graphic_data_get_theme_asset_version() {
	$theme = wp_get_theme();
	return $theme->get( 'Version' );
}

// Customizer functions - first let's load the customizer class.
include_once get_template_directory() . '/customizer.php';
$graphic_data_customizer_settings = new Graphic_Data_Customizer_Settings();

// Now let's call the customizer functions.
add_action( 'customize_register', array( $graphic_data_customizer_settings, 'sanctuary_watch_customize_register' ) );
add_action( 'wp_head', array( $graphic_data_customizer_settings, 'sanctuary_watch_customizer_css' ) );
add_action( 'wp_head', array( $graphic_data_customizer_settings, 'modal_control_colors_css' ) );
add_action( 'admin_head', array( $graphic_data_customizer_settings, 'modal_control_colors_css' ) );
add_action( 'customize_register', array( $graphic_data_customizer_settings, 'remove_customizer_sections' ), 20 );
add_action( 'customize_controls_print_footer_scripts', array( $graphic_data_customizer_settings, 'header_row_customizer_inline_script' ) );
add_action(
	'after_setup_theme',
	function () {
		$graphic_data_customizer_settings = new Graphic_Data_Customizer_Settings();
		add_action( 'admin_init', array( $graphic_data_customizer_settings, 'validate_header_settings_on_save' ) );
	}
);

/**
 * Redirects the front page to a specific scene if single instance mode is enabled.
 *
 * This function is hooked to the 'template_redirect' action. It checks if the current
 * page is the front page and if the "Single Instance View" setting is enabled in the
 * Customizer. If both conditions are met, it calls graphic_data_single_instance_check() to determine
 * the target scene. If a valid scene post ID is returned, it performs a temporary
 * redirect to that scene's permalink.
 *
 * @since 1.0.0
 *
 * @uses is_front_page() To check if the current page is the front page.
 * @uses is_admin() To prevent execution in the admin area.
 * @uses graphic_data_single_instance_check() To determine if a redirect is needed and get the target post ID.
 * @uses get_permalink() To get the URL of the target scene.
 * @uses wp_safe_redirect() To perform the browser redirect.
 */
function graphic_data_single_instance_front_page_redirect() {
	// Only run on the front page.
	if ( ! is_front_page() || is_admin() ) {
		return;
	}

	$single_instance = graphic_data_single_instance_check();
	if ( false != $single_instance ) {
		// Get the permalink for the page.
		$redirect_url = get_permalink( $single_instance['sceneID'] );

		// Make sure the page exists and we have a valid URL.
		if ( $redirect_url && get_permalink() !== $redirect_url ) {
			// Perform the redirect.
			nocache_headers();
			wp_safe_redirect( $redirect_url, 302 );
			exit;
		}
	}
}

// Hook the function to run early in the WordPress loading process.
add_action( 'template_redirect', 'graphic_data_single_instance_front_page_redirect' );

/**
 * Retrieve the raw scene_location meta value for a page or scene.
 *
 * For a Page the scene_location meta is set from the "Instance" control in the
 * Page options panel and is one of 'none' (the default), 'global', or the post
 * ID of an Instance. Two of those values change front-end behaviour: 'none'
 * (the page is not browsable and is redirected to the front page) and 'global'
 * (the page is site-wide and shares the front page navigation).
 *
 * @since 1.6.3
 *
 * @param int $post_id Optional. Post ID. Defaults to the current post in the loop.
 * @return string The scene_location meta value, or an empty string when it is not set.
 */
function graphic_data_get_scene_location( $post_id = 0 ) {
	$post_id = $post_id ? (int) $post_id : (int) get_the_ID();

	if ( ! $post_id ) {
		return '';
	}

	$scene_location = get_post_meta( $post_id, 'scene_location', true );

	return is_string( $scene_location ) ? $scene_location : '';
}

/**
 * Determine whether a page or scene is configured as site-wide ("global").
 *
 * Global posts are not attached to a specific Instance and therefore display
 * the same navigation bar as the site's front page.
 *
 * @since 1.6.3
 *
 * @param int $post_id Optional. Post ID. Defaults to the current post in the loop.
 * @return bool True when the scene_location meta value is 'global', false otherwise.
 */
function graphic_data_scene_location_is_global( $post_id = 0 ) {
	return 'global' === graphic_data_get_scene_location( $post_id );
}


/**
 * Redirect Pages with no usable Instance to the front page.
 *
 * A Page whose scene_location meta is empty or explicitly set to 'none' is not
 * attached to a browsable Instance, so any front-end request for it is sent to
 * the site's front page. The front page itself and preview requests are left
 * alone so pages can still be configured before an Instance is assigned.
 *
 * @since 1.6.3
 *
 * @uses is_page()               To limit the redirect to single Page views.
 * @uses is_front_page()         To avoid redirecting a static front page to itself.
 * @uses get_queried_object_id() To identify the Page being requested.
 * @uses graphic_data_get_scene_location() To read the scene_location meta value.
 * @uses wp_safe_redirect()      To send the visitor to the front page.
 *
 * @return void
 */
function graphic_data_page_instance_redirect() {
	if ( is_admin() || is_preview() || is_front_page() || ! is_page() ) {
		return;
	}

	$scene_location = graphic_data_get_scene_location( get_queried_object_id() );

	if ( '' === $scene_location || 'none' === $scene_location ) {
		wp_safe_redirect( home_url( '/' ) );
		exit;
	}
}
add_action( 'template_redirect', 'graphic_data_page_instance_redirect' );

/**
 * Take the style elements out of HTML, as they are only allowed in the head of a page.
 *
 * Those within scripts and comments are text, and stay.
 *
 * @param string $html HTML, such as the code block of the front page.
 * @return array{styles: string, html: string} The style elements, and what is left.
 */
function graphic_data_split_styles( $html ) {
	$styles = '';
	$rest   = preg_replace_callback(
		'~<!--.*?-->|<(script|template|textarea|svg|noscript)\b.*?</\1\s*>|<style\b[^>]*>.*?</style\s*>~is',
		function ( $found ) use ( &$styles ) {
			if ( 0 !== stripos( $found[0], '<style' ) ) {
				return $found[0];
			}
			$styles .= $found[0] . "\n";
			return '';
		},
		$html
	);
	return null === $rest ? array(
		'styles' => '',
		'html'   => $html,
	) : array(
		'styles' => $styles,
		'html'   => $rest,
	);
}

/**
 * Answer "not found" for lists of posts by category, tag, Instance Type, author or date.
 *
 * This theme has no pages for them. WordPress would show the front page instead. Their feeds work.
 *
 * @return void
 */
function graphic_data_no_post_archives() {
	if ( ! is_feed() && ( is_category() || is_tag() || is_tax() || is_author() || is_date() ) ) {
		global $wp_query;
		$wp_query->set_404();
		status_header( 404 );
		nocache_headers();
	}
}
add_action( 'template_redirect', 'graphic_data_no_post_archives', 1 );

/**
 * Leave Pages with no usable Instance out of the sitemap.
 *
 * Visitors can't open them, see graphic_data_page_instance_redirect().
 *
 * @param array<string, mixed> $args      Arguments of the query for the sitemap.
 * @param string               $post_type The post type that is listed.
 * @return array<string, mixed>
 */
function graphic_data_sitemap_page_args( $args, $post_type ) {
	if ( 'page' !== $post_type ) {
		return $args;
	}

	$hidden = get_posts(
		array(
			'post_type'      => 'page',
			'posts_per_page' => -1,
			'fields'         => 'ids',
			'meta_query'     => array(
				'relation' => 'OR',
				array(
					'key'     => 'scene_location',
					'compare' => 'NOT EXISTS',
				),
				array(
					'key'     => 'scene_location',
					'value'   => array( '', 'none' ),
					'compare' => 'IN',
				),
			),
		)
	);
	// The front page opens without an Instance too.
	$front_page = get_option( 'page_on_front' );
	if ( 'page' === get_option( 'show_on_front' ) && is_numeric( $front_page ) ) {
		$hidden = array_diff( $hidden, array( (int) $front_page ) );
	}

	$args['post__not_in'] = array_merge( (array) ( $args['post__not_in'] ?? array() ), $hidden );
	return $args;
}
add_filter( 'wp_sitemaps_posts_query_args', 'graphic_data_sitemap_page_args', 10, 2 );

/**
 * Leave authors out of the sitemap: this theme has no page for them.
 *
 * @param WP_Sitemaps_Provider|false $provider What lists the addresses.
 * @param string                     $name     Its name.
 * @return WP_Sitemaps_Provider|false
 */
function graphic_data_sitemap_provider( $provider, $name ) {
	return 'users' === $name ? false : $provider;
}
add_filter( 'wp_sitemaps_add_provider', 'graphic_data_sitemap_provider', 10, 2 );

// The same for categories, tags and Instance Types.
add_filter( 'wp_sitemaps_taxonomies', '__return_empty_array' );

/**
 * Sort callback for navigation-bar item tuples.
 *
 * Orders [ title, order, ID ] tuples by their numeric order (index 1), falling
 * back to a case-sensitive title comparison (index 0) when the order matches.
 *
 * @since 1.6.3
 *
 * @param array{0: string, 1: int, 2: int} $a First navigation item tuple.
 * @param array{0: string, 1: int, 2: int} $b Second navigation item tuple.
 * @return int Negative, zero, or positive per the usort() contract.
 */
function graphic_data_compare_navbar_items( $a, $b ) {
	$graphic_data_order_diff = $a[1] - $b[1];

	return ( 0 !== $graphic_data_order_diff ) ? $graphic_data_order_diff : strcmp( $a[0], $b[0] );
}

/**
 * Retrieve the Pages that have opted in to an Instance's navigation bar.
 *
 * Returns published Pages whose scene_location meta matches the given value and
 * whose graphic_data_page_instance_in_navbar meta is enabled. Each entry is a
 * [ title, order, ID ] tuple, matching the shape template-parts/navbar.php uses
 * for scenes so the Pages can be sorted in alongside them by scene_order. The
 * returned list is pre-sorted by scene_order and then by title.
 *
 * @since 1.6.3
 *
 * @param string $scene_location The Instance ID, or 'global', to match against the Page's scene_location meta.
 * @return array<int, array{0: string, 1: int, 2: int}> List of [ title, order, Page ID ] tuples.
 */
function graphic_data_get_navbar_pages( $scene_location ) {
	$scene_location = (string) $scene_location;

	// 'none' pages are redirected away from the front end, so they never belong in the navbar.
	if ( '' === $scene_location || 'none' === $scene_location ) {
		return array();
	}

	$graphic_data_pages_query = new WP_Query(
		array(
			'post_type'      => 'page',
			'post_status'    => 'publish',
			'posts_per_page' => -1,
			'no_found_rows'  => true,
			'meta_query'     => array(
				'relation' => 'AND',
				array(
					'key'     => 'scene_location',
					'value'   => $scene_location,
					'compare' => '=',
				),
				array(
					'key'     => 'graphic_data_page_instance_in_navbar',
					'value'   => '1',
					'compare' => '=',
				),
			),
		)
	);

	$graphic_data_navbar_pages = array();

	while ( $graphic_data_pages_query->have_posts() ) {
		$graphic_data_pages_query->the_post();

		$graphic_data_page_id = get_the_ID();
		if ( ! $graphic_data_page_id ) {
			continue;
		}

		$graphic_data_page_order = get_post_meta( $graphic_data_page_id, 'scene_order', true );

		$graphic_data_navbar_pages[] = array(
			get_the_title(),
			is_numeric( $graphic_data_page_order ) ? (int) $graphic_data_page_order : 0,
			$graphic_data_page_id,
		);
	}

	wp_reset_postdata();

	usort( $graphic_data_navbar_pages, 'graphic_data_compare_navbar_items' );

	return $graphic_data_navbar_pages;
}

/**
 * Enqueues Google Fonts for the theme.
 *
 * Loads the Roboto and Open Sans font families from Google Fonts
 * with specified font weights for use throughout the theme.
 *
 * @since 1.0.0
 *
 * @return void
 */
function graphic_data_enqueue_fonts() {
	wp_enqueue_style(
		'google-fonts',
		'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&family=Open+Sans:wght@400;700&display=swap',
		array(),
		null
	);
}
add_action( 'wp_enqueue_scripts', 'graphic_data_enqueue_fonts' );

/**
 * Resolve a selectable instance to its published overview scene or page.
 *
 * @param int $instance_id Instance post ID.
 * @return array|false Instance and overview IDs, or false when unavailable.
 */
function graphic_data_get_instance_overview( $instance_id ) {
	$instance_id = absint( $instance_id );
	if ( ! $instance_id || 'instance' !== get_post_type( $instance_id )
		|| 'publish' !== get_post_status( $instance_id )
		|| metadata_exists( 'post', $instance_id, 'graphic_data_placeholder_id' )
		|| 'Published' !== get_post_meta( $instance_id, 'instance_status', true ) ) {
		return false;
	}

	$overview_id = absint( get_post_meta( $instance_id, 'instance_overview_scene', true ) );
	$overview_type = get_post_type( $overview_id );
	if ( ! $overview_id || ! in_array( $overview_type, array( 'scene', 'page' ), true )
		|| 'publish' !== get_post_status( $overview_id )
		|| metadata_exists( 'post', $overview_id, 'graphic_data_placeholder_id' )
		|| (string) get_post_meta( $overview_id, 'scene_location', true ) !== (string) $instance_id
		|| ( 'scene' === $overview_type && 'published' !== get_post_meta( $overview_id, 'scene_published', true ) ) ) {
		return false;
	}

	return array(
		'instanceID' => $instance_id,
		'sceneID' => $overview_id,
	);
}

/**
 * Get the explicitly selected instance, regardless of other instances on the site.
 *
 * @return array|false Selected instance and overview IDs, or false for all-instance view.
 */
function graphic_data_single_instance_check() {
	return graphic_data_get_instance_overview( get_theme_mod( 'single_instance_id', 0 ) );
}

/**
 * Build the <img> tag for an instance tile on the front page.
 *
 * When the tile URL belongs to a Media Library attachment, the image is output with
 * srcset/sizes so browsers download a resized copy that fits the card instead of the
 * full upload. Tiles are lazy-loaded, since they sit below the front-page map.
 *
 * @param string $url Tile image URL from the instance_tile post meta.
 * @param string $alt Alternative text for the image.
 * @return string Image HTML, or an empty string when there is no URL.
 */
function graphic_data_instance_tile_image( $url, $alt ) {
	if ( '' === trim( (string) $url ) ) {
		return '';
	}

	$attributes = array(
		'class'    => 'card-img-top',
		'alt'      => $alt,
		'loading'  => 'lazy',
		'decoding' => 'async',
		// Cards are full width below 576px, two per row below 768px, three per row above,
		// inside a container no wider than 1320px.
		'sizes'    => '(min-width: 1400px) 440px, (min-width: 768px) 33vw, (min-width: 576px) 50vw, 100vw',
	);

	$attachment_id = attachment_url_to_postid( $url );
	if ( $attachment_id ) {
		$image = wp_get_attachment_image( $attachment_id, 'large', false, $attributes );
		if ( $image ) {
			return $image;
		}
	}

	return sprintf(
		'<img class="card-img-top" src="%s" alt="%s" loading="lazy" decoding="async">',
		esc_url( $url ),
		esc_attr( $alt )
	);
}

/**
 * Enqueue Google Analytics gtag.js script and initialization code.
 *
 * Retrieves the Google Analytics Measurement ID from theme settings and enqueues
 * the gtag.js script if a valid ID is present. Also adds the inline initialization
 * script to configure Google Analytics tracking.
 *
 * The script is loaded in the header with async attribute for optimal performance
 * as recommended by Google Analytics documentation.
 *
 * @since 1.0.0
 *
 * @return void
 */
function graphic_data_enqueue_google_analytics() {
	$settings = get_option( 'graphic_data_settings' );
	$measurement_id = isset( $settings['google_analytics_measurement_id'] ) ? sanitize_text_field( $settings['google_analytics_measurement_id'] ) : '';

	if ( ! empty( $measurement_id ) ) {
		// Enqueue gtag.js script.
		wp_enqueue_script(
			'google-analytics-gtag',
			'https://www.googletagmanager.com/gtag/js?id=' . $measurement_id,
			array(),
			null,
			false // Load in header (Google recommends this).
		);

		// Add async attribute.
		add_filter( 'script_loader_tag', 'graphic_data_add_async_to_gtag', 10, 2 );

		// Add inline initialization script.
		wp_add_inline_script(
			'google-analytics-gtag',
			"window.dataLayer = window.dataLayer || [];
			function gtag(){dataLayer.push(arguments);}
			gtag('js', new Date());
			gtag('config', '" . esc_js( $measurement_id ) . "');",
			'after'
		);
	}
}
add_action( 'wp_enqueue_scripts', 'graphic_data_enqueue_google_analytics' );

/**
 * Add async attribute to Google Analytics gtag.js script tag.
 *
 * Modifies the script tag for the gtag.js file to include the async attribute,
 * allowing the script to load asynchronously without blocking page rendering.
 * This follows Google's recommended implementation for optimal page performance.
 *
 * @since 1.0.0
 *
 * @param string $tag    The script tag HTML.
 * @param string $handle The script handle (registered name).
 *
 * @return string Modified script tag with async attribute if handle matches,
 *                original tag otherwise.
 */
function graphic_data_add_async_to_gtag( $tag, $handle ) {
	if ( 'google-analytics-gtag' === $handle ) {
		$tag = str_replace( ' src', ' async src', $tag );
	}
	return $tag;
}

/**
 * Enqueues the Font Awesome icon library stylesheet.
 *
 * Loads Font Awesome 6.6.0 from the cdnjs CDN to provide icon support
 * throughout the theme.
 *
 * @since 1.0.0
 *
 * @return void
 */
function graphic_data_enqueue_font_awesome() {
	wp_enqueue_style(
		'font-awesome',
		'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.6.0/css/all.min.css',
		array(),
		'6.6.0',
		'all',
	);
}
add_action( 'wp_enqueue_scripts', 'graphic_data_enqueue_font_awesome' );

/**
 * Enqueues the theme's main stylesheet, after Bootstrap's, which it builds on.
 *
 * Bootstrap is not imported in style.css, because the page editor would look for
 * it at an address relative to the editor instead of the theme.
 *
 * This function utilizes `wp_enqueue_style` to register the theme's main
 * stylesheet using the current theme's stylesheet URI. Used to ensure
 * that the main stylesheet is properly added to the HTML output of the WordPress theme.
 *
 * @return void
 */
function graphic_data_enqueue_main_css() {
	$modified = filemtime( get_stylesheet_directory() . '/style.css' );
	wp_enqueue_style( 'graphic-data-bootstrap', get_template_directory_uri() . '/assets/css/bootstrap.css', array(), graphic_data_get_theme_asset_version() );
	wp_enqueue_style( 'style', get_stylesheet_uri(), array( 'graphic-data-bootstrap' ), $modified ? (string) $modified : graphic_data_get_theme_asset_version() );
}
add_action( 'wp_enqueue_scripts', 'graphic_data_enqueue_main_css' );

/**
 * Enqueues the Bootstrap JavaScript bundle from local theme assets.
 *
 * Loads the Bootstrap JS bundle from the theme's assets directory in the footer.
 *
 * @return void
 */
function graphic_data_enqueue_bootstrap() {
	// Enqueue Bootstrap JS Bundle from local assets.
	wp_enqueue_script(
		'bootstrap-bundle',
		get_template_directory_uri() . '/assets/js/bootstrap.bundle.min.js',
		array(),
		graphic_data_get_theme_asset_version(),
		true
	);
}
add_action( 'wp_enqueue_scripts', 'graphic_data_enqueue_bootstrap' );

/**
 * Enqueues the WordPress REST API JavaScript client.
 *
 * Loads the built-in wp-api script which provides a Backbone.js client
 * for interacting with the WordPress REST API.
 *
 * @since 1.0.0
 *
 * @return void
 */
function graphic_data_enqueue_api_script() {
	// The front page renders no figures, so skip wp-api and its jQuery, Underscore and Backbone dependencies.
	if ( is_front_page() ) {
		return;
	}
	wp_enqueue_script( 'wp-api' );
}
add_action( 'wp_enqueue_scripts', 'graphic_data_enqueue_api_script' );

/**
 * Sets a default site icon if none is configured.
 *
 * Checks if a site icon (favicon) is already set. If not, attempts to use
 * the theme's default ONMS logo image located in the assets/images directory.
 * The image is uploaded to the media library if not already present, then
 * set as the site icon.
 *
 * @since 1.0.0
 *
 * @return void
 */
function graphic_data_set_theme_default_site_icon() {
	// Only set if no site icon is already configured.
	if ( ! has_site_icon() ) {
		$icon_url = get_stylesheet_directory_uri() . '/assets/images/graphic_data_logo_no_text_340.png';
		$icon_path = get_stylesheet_directory() . '/assets/images/graphic_data_logo_no_text_340.png';

		// Check if the file exists.
		if ( file_exists( $icon_path ) ) {
			// Upload the image to media library and set as site icon.
			$attachment_id = attachment_url_to_postid( $icon_url );

			if ( ! $attachment_id ) {
				// If not in media library, add it.
				require_once ABSPATH . 'wp-admin/includes/file.php';
				require_once ABSPATH . 'wp-admin/includes/media.php';
				require_once ABSPATH . 'wp-admin/includes/image.php';

				$attachment_id = media_sideload_image( $icon_url, 0, 'Site Icon', 'id' );
			}

			if ( ! is_wp_error( $attachment_id ) ) {
				update_option( 'site_icon', $attachment_id );
			}
		}
	}
}
add_action( 'after_setup_theme', 'graphic_data_set_theme_default_site_icon' );


// is_plugin_active() lives in wp-admin/includes/plugin.php, which isn't loaded on the front end.
if ( ! function_exists( 'is_plugin_active' ) ) {
	include_once ABSPATH . 'wp-admin/includes/plugin.php';
}

// Include the GitHub Updater class if not already included by the plugin.
if ( is_plugin_active( 'graphic_data_plugin/graphic_data_plugin.php' ) ) {
	$graphic_data_github_updater_class_file = get_template_directory() . '/admin/class-github-updater.php';

	// Include the GitHub Updater class if not already included by the plugin.
	if ( ! class_exists( 'Graphic_Data_GitHub_Updater' ) && file_exists( $graphic_data_github_updater_class_file ) ) {
		require_once $graphic_data_github_updater_class_file;
	}

	// Initialize the theme updater (only if the class is available).
	if ( class_exists( 'Graphic_Data_GitHub_Updater' ) ) {
		new Graphic_Data_GitHub_Updater(
			get_template_directory() . '/style.css',
			'ioos', // GitHub username.
			'sanctuarywatch_graphicdata', // Repository name.
			true, // This is a theme, not a plugin.
			'themes/graphic_data_theme' // Subdirectory path in the repository.
		);
	}
}

/**
 * Add theme support for title tag
 */
add_theme_support( 'title-tag' );

/**
 * Add block-editor support for normal WordPress Pages.
 *
 * The Graphic Data Theme is a classic PHP theme, so Pages need classic-theme
 * block support flags plus a page.php template that calls the_content().
 */
function graphic_data_theme_add_page_block_support() {
	add_theme_support( 'wp-block-styles' );
	add_theme_support( 'align-wide' );
	add_theme_support( 'responsive-embeds' );
	add_theme_support( 'editor-styles' );
	add_editor_style( array( 'assets/css/bootstrap.css', 'style.css' ) );
}
add_action( 'after_setup_theme', 'graphic_data_theme_add_page_block_support' );

/**
 * Keep the text editors (TinyMCE) of the edit forms white, with a margin.
 *
 * WordPress loads the editor styles above, which are for the block editor, into
 * these editors too. Without this they get the gray background of the site, and
 * the text touches the edge.
 *
 * @param array $settings Settings of TinyMCE.
 * @return array Settings with a white background and a margin for the text.
 */
function graphic_data_theme_text_editor_style( $settings ) {
	$content_style             = isset( $settings['content_style'] ) ? $settings['content_style'] . ' ' : '';
	$settings['content_style'] = $content_style . 'body.mce-content-body { background-color: #fff; margin: 10px; }';
	return $settings;
}
add_filter( 'tiny_mce_before_init', 'graphic_data_theme_text_editor_style' );

/**
 * Create document title.
 *
 * Modifies the title display based on the page type:
 * - Front page: Shows only the site name without tagline.
 * - Scene or About posts: Shows post title followed by site name.
 *
 * @param array $title The document title.
 * @return array Modified title.
 */
function graphic_data_document_title_parts( $title ) {
	if ( is_front_page() ) {
		// Front page: just the site name.
		$title['title'] = get_bloginfo( 'name' );
		unset( $title['tagline'] );
	} elseif ( is_singular( array( 'scene', 'about' ) ) ) {
		// Scene or About posts: post title | site name.
		$title['title'] = get_the_title();
		$title['site'] = get_bloginfo( 'name' );
	}

	return $title;
}
add_filter( 'document_title_parts', 'graphic_data_document_title_parts' );

/**
 * Check if the Graphic Data plugin is active and display an admin notice if not.
 *
 * This function verifies whether the Graphic Data plugin required by the theme
 * is currently active. If the plugin is not active, it displays a dismissible
 * warning notice in the WordPress admin panel with a link to activate the plugin.
 *
 * @since 1.0.0
 * @access public
 *
 * @uses is_plugin_active()   To check if the plugin is active
 * @uses admin_url()          To generate the URL to the plugins page
 * @uses add_action()         Hooked into 'admin_notices' action
 *
 * @return void
 */
function graphic_data_theme_check_required_plugin() {
	// Check if the is_plugin_active function is available.
	if ( ! function_exists( 'is_plugin_active' ) ) {
		include_once ABSPATH . 'wp-admin/includes/plugin.php';
	}

	// Check if the required plugin is active.
	if ( ! is_plugin_active( 'graphic_data_plugin/graphic_data_plugin.php' ) ) {
		$message = sprintf(
			'Warning: This theme requires the <strong>Graphic Data</strong> plugin to function properly. Please %1$s the plugin.',
			'<a href="' . esc_url( admin_url( 'plugins.php' ) ) . '">activate</a>'
		);
		echo '<div class="notice notice-warning is-dismissible"><p>' . wp_kses_post( $message ) . '</p></div>';
	}
}
add_action( 'admin_notices', 'graphic_data_theme_check_required_plugin' );

/**
 * Ask administrators to update the plugin too, if it is older than the theme.
 *
 * They load each other's scripts, so scenes can stay empty until both have the same version. If the
 * theme is the older one, the plugin says so: graphic_data_older_theme_notice().
 *
 * @return void
 */
function graphic_data_theme_older_plugin_notice() {
	if ( ! defined( 'GRAPHIC_DATA_PLUGIN_VERSION' ) || ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$version = (string) wp_get_theme( get_template() )->get( 'Version' );
	if ( version_compare( GRAPHIC_DATA_PLUGIN_VERSION, $version, '<' ) ) {
		wp_admin_notice(
			sprintf(
				'<strong>Update the Graphic Data plugin too.</strong> It has version %1$s, and the theme %2$s. Scenes may not work until both have the same version. Update the plugin in <a href="%3$s">Dashboard → Updates</a>.',
				esc_html( GRAPHIC_DATA_PLUGIN_VERSION ),
				esc_html( $version ),
				esc_url( admin_url( 'update-core.php?force-check=1' ) )
			),
			array( 'type' => 'warning' )
		);
	}
}
add_action( 'admin_notices', 'graphic_data_theme_older_plugin_notice' );


/**
 * Enqueue JavaScript files for the theme.
 *
 * Registers and enqueues all JavaScript files required by the theme, including:
 * - Core theme scripts (script.js, index.js)
 * - Scene, modal, and figure rendering scripts from the graphic_data_plugin
 * - Plotly interactive chart scripts (line, bar, map)
 * - Google Tag Manager tracking script
 *
 * All scripts are loaded with the 'defer' strategy and use versioning
 * from graphic_data_get_theme_asset_version() for cache busting.
 *
 * @since 1.0.0
 *
 * @see wp_enqueue_script()
 * @see graphic_data_get_theme_asset_version()
 *
 * @return void
 */
function graphic_data_enqueue_scripts() {
	// The scene script requires the data emitted by the single-scene template.
	if ( is_singular( 'scene' ) ) {
		wp_register_script_module(
			'@graphic-data/theme-script',
			get_template_directory_uri() . '/assets/js/script.js',
			array(
				'@graphic-data/scene-render',
				'@graphic-data/scene-shared',
			),
			graphic_data_get_theme_asset_version(),
		);
		wp_enqueue_script_module( '@graphic-data/theme-script' );
	}

	// assets/js/index.js is no longer enqueued: it fetched /wp-json/wp/v2/instance on every
	// page to fill an #instance-list element that no template outputs.

	// If this variable doesn't exist then the Graphic Data plugin is not installed.
	// Fail gracefully, by just not loading files from the plugin.
	if ( defined( 'GRAPHIC_DATA_PLUGIN_VERSION' ) && GRAPHIC_DATA_PLUGIN_VERSION ) {
		// The front page has no scenes, modals or figures, so these render modules are
		// registered (other modules depend on them) but only enqueued on other pages.
		$graphic_data_enqueue_render_modules = ! is_front_page();

		// Enqueue the scene render script.
		wp_register_script_module(
			'@graphic-data/scene-render',
			content_url() . '/plugins/graphic_data_plugin/includes/scenes/js/scene-render.js',
			array( '@graphic-data/scene-shared', '@graphic-data/modal-render' ),
			GRAPHIC_DATA_PLUGIN_VERSION
		);
		if ( $graphic_data_enqueue_render_modules ) {
			wp_enqueue_script_module( '@graphic-data/scene-render' );
		}

		// Enqueue the modal render module.
		wp_register_script_module(
			'@graphic-data/modal-render',
			content_url() . '/plugins/graphic_data_plugin/includes/modals/js/modal-render.js',
			array( '@graphic-data/figure-render' ),
			GRAPHIC_DATA_PLUGIN_VERSION
		);
		if ( $graphic_data_enqueue_render_modules ) {
			wp_enqueue_script_module( '@graphic-data/modal-render' );
		}

		// Enqueue the figure render module.
		wp_register_script_module(
			'@graphic-data/figure-render',
			content_url() . '/plugins/graphic_data_plugin/includes/figures/js/figure-render.js',
			array(
				'@graphic-data/plotly-timeseries-line',
				'@graphic-data/plotly-bar',
				'@graphic-data/tabulator-table',
			),
			GRAPHIC_DATA_PLUGIN_VERSION
		);
		if ( $graphic_data_enqueue_render_modules ) {
			wp_enqueue_script_module( '@graphic-data/figure-render' );
		}

		// register the plotly utility module used for interactive figures.
		wp_register_script_module(
			'@graphic-data/plotly-utility',
			content_url() . '/plugins/graphic_data_plugin/includes/figures/js/interactive/plotly-utility.js',
			array(),
			graphic_data_get_theme_asset_version()
		);

		// register the plotly line chart module used in interactive figures.
		wp_register_script_module(
			'@graphic-data/plotly-timeseries-line',
			content_url() . '/plugins/graphic_data_plugin/includes/figures/js/interactive/plotly-timeseries-line.js',
			array( '@graphic-data/plotly-utility' ),
			graphic_data_get_theme_asset_version()
		);

		// register the scene shared module that contains utility functions and values needed to render scenes.
		wp_register_script_module(
			'@graphic-data/scene-shared',
			content_url() . '/plugins/graphic_data_plugin/includes/scenes/js/scene-shared.js',
			array(),
			GRAPHIC_DATA_PLUGIN_VERSION
		);

		// register the plotly bar chart module used in interactive figures.
		wp_register_script_module(
			'@graphic-data/plotly-bar',
			content_url() . '/plugins/graphic_data_plugin/includes/figures/js/interactive/plotly-bar.js',
			array( '@graphic-data/plotly-utility' ),
			graphic_data_get_theme_asset_version()
		);

		// register the Tabulator table module used in interactive figures.
		wp_register_script_module(
			'@graphic-data/tabulator-table',
			content_url() . '/plugins/graphic_data_plugin/includes/figures/js/interactive/tabulator-table.js',
			array(),
			graphic_data_get_theme_asset_version()
		);
	}

	// Enqueue the google tag script used to log user behavior with tag manager.
	wp_register_script_module(
		'@graphic-data/googletags',
		get_template_directory_uri() . '/assets/js/googletags.js',
		array(),
		graphic_data_get_theme_asset_version()
	);
	wp_enqueue_script_module( '@graphic-data/googletags' );

	wp_register_script_module(
		'@graphic-data/search-dialog',
		get_template_directory_uri() . '/assets/js/search-dialog.js',
		array(),
		wp_get_theme()->get( 'Version' )
	);
	wp_enqueue_script_module( '@graphic-data/search-dialog' );
}
add_action( 'wp_enqueue_scripts', 'graphic_data_enqueue_scripts' );

/**
 * Extend WP_Query's search SQL to also match against non-private postmeta values.
 *
 * Only runs for queries that pass the `graphic_data_meta_search` query var as truthy.
 * The `LEFT(pm.meta_key, 1) != '_'` clause skips WordPress internal meta
 * (_edit_lock, _thumbnail_id, etc.) to avoid false positives.
 *
 * @param string   $search   The generated SEARCH SQL clause (starts with " AND ...").
 * @param WP_Query $wp_query The current WP_Query object.
 * @return string Modified SEARCH clause.
 */
function graphic_data_extend_search_to_postmeta( $search, $wp_query ) {
	global $wpdb;

	if ( ! $wp_query->get( 'graphic_data_meta_search' ) ) {
		return $search;
	}

	$graphic_data_terms = $wp_query->get( 'search_terms' );
	if ( empty( $graphic_data_terms ) || ! is_array( $graphic_data_terms ) ) {
		return $search;
	}

	$graphic_data_new_search = '';
	$graphic_data_and        = '';
	foreach ( $graphic_data_terms as $graphic_data_term ) {
		$graphic_data_like       = '%' . $wpdb->esc_like( $graphic_data_term ) . '%';
		$graphic_data_new_search .= $graphic_data_and . $wpdb->prepare(
			"(({$wpdb->posts}.post_title LIKE %s)"
			. " OR ({$wpdb->posts}.post_content LIKE %s)"
			. " OR ({$wpdb->posts}.post_excerpt LIKE %s)"
			. ' OR EXISTS ('
			. "   SELECT 1 FROM {$wpdb->postmeta} pm"
			. "   WHERE pm.post_id = {$wpdb->posts}.ID"
			. "     AND LEFT(pm.meta_key, 1) != '_'"
			. '     AND pm.meta_value LIKE %s'
			. ' ))',
			$graphic_data_like,
			$graphic_data_like,
			$graphic_data_like,
			$graphic_data_like
		);
		$graphic_data_and = ' AND ';
	}

	if ( '' !== $graphic_data_new_search ) {
		$search = " AND ({$graphic_data_new_search}) ";
	}

	return $search;
}
add_filter( 'posts_search', 'graphic_data_extend_search_to_postmeta', 10, 2 );
