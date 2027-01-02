<?php
/**
 * The address of the site: what scripts need to know of it, and notices about set-ups in which
 * Graphic Data doesn't work, or not completely.
 *
 * @package GraphicData_Plugin
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

add_action( 'wp_head', 'graphic_data_print_site_paths', 1 );
add_action( 'admin_head', 'graphic_data_print_site_paths', 1 );

/**
 * Tell scripts where the site is, as WordPress can be in a subfolder.
 *
 * `includes/figures/js/site-urls.js` reads this. It holds paths without the domain, so that
 * requests go to the domain that the visitor uses, also if that isn't the one in the settings.
 *
 * @return void
 */
function graphic_data_print_site_paths(): void {
	$addresses = array(
		'home'    => home_url( '/' ),
		// With "Plain" permalinks, rest_url() has the route in a parameter, where scripts can't add to it.
		'rest'    => get_option( 'permalink_structure' ) ? rest_url() : home_url( '/' . rest_get_url_prefix() . '/' ),
		'content' => content_url( '/' ),
		'admin'   => admin_url(),
	);
	$paths = array();
	foreach ( $addresses as $name => $address ) {
		$paths[ $name ] = trailingslashit( (string) wp_parse_url( $address, PHP_URL_PATH ) );
	}
	wp_print_inline_script_tag(
		(string) wp_json_encode( $paths ),
		array(
			'type' => 'application/json',
			'id'   => 'graphic-data-site-paths',
		)
	);
}

add_action( 'admin_notices', 'graphic_data_unsupported_site_notices' );

/**
 * Tell administrators about settings of WordPress with which Graphic Data doesn't work.
 *
 * @return void
 */
function graphic_data_unsupported_site_notices(): void {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$notice = array( 'type' => 'warning' );
	if ( ! get_option( 'permalink_structure' ) ) {
		wp_admin_notice(
			sprintf(
				'<strong>Graphic Data doesn\'t work with "Plain" permalinks.</strong> Scenes and links to modals and figures don\'t open. Choose another structure in <a href="%s">Settings → Permalinks</a>.',
				esc_url( admin_url( 'options-permalink.php' ) )
			),
			$notice
		);
	}
	if ( is_multisite() ) {
		wp_admin_notice(
			'<strong>Graphic Data doesn\'t support WordPress networks (multisite).</strong> If more than one site of this network uses it, they can overwrite each other\'s figure files.',
			$notice + array( 'dismissible' => true )
		);
	}
}

add_action( 'admin_notices', 'graphic_data_older_theme_notice' );

/**
 * Ask administrators to update the theme too, if it is older than the plugin.
 *
 * They load each other's scripts, so scenes can stay empty until both have the same version. If the
 * plugin is the older one, the theme says so: graphic_data_theme_older_plugin_notice().
 *
 * @return void
 */
function graphic_data_older_theme_notice(): void {
	if ( 'graphic_data_theme' !== get_template() || ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$version = (string) wp_get_theme( 'graphic_data_theme' )->get( 'Version' );
	if ( version_compare( $version, GRAPHIC_DATA_PLUGIN_VERSION, '<' ) ) {
		wp_admin_notice(
			sprintf(
				'<strong>Update the Graphic Data theme too.</strong> It has version %1$s, and the plugin %2$s. Scenes may not work until both have the same version. Update the theme in <a href="%3$s">Dashboard → Updates</a>.',
				esc_html( $version ),
				esc_html( GRAPHIC_DATA_PLUGIN_VERSION ),
				esc_url( admin_url( 'update-core.php?force-check=1' ) )
			),
			array( 'type' => 'warning' )
		);
	}
}
