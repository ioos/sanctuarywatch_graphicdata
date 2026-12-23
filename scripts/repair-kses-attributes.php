<?php
/**
 * Repair HTML attributes damaged by the slashed-$_POST sanitizing bug.
 *
 * Until the fix in Exopite_Simple_Options_Framework::save(), the Instance,
 * Scene, Modal, Figure and About edit screens ran wp_kses_post() on slashed
 * $_POST data. kses read every attribute as unquoted, which left values like:
 *
 *   href="//example.com/page&quot;"     https: (or http:) removed
 *   href="a@b.org&quot;"                mailto: removed
 *   target="&quot;_blank&quot;"         value wrapped in &quot;
 *   rel="&quot;noopener"                cut at the first space
 *
 * This script finds those values in the post meta of the five post types, and
 * of their revisions, and repairs them:
 *
 *   - removes the stray &quot; around attribute values;
 *   - puts back the removed protocol: https: for //host links, mailto: for
 *     email addresses, tel: for phone numbers;
 *   - lists what it cannot repair (a value cut at the first space, such as a
 *     title or alt text, or a link whose protocol it cannot tell), so those can
 *     be fixed by hand.
 *
 * It cannot bring back what kses removed outright: style attributes (underline,
 * text alignment) and the words after the first space of a multi-word value.
 *
 * Repaired published Figures are queued for an HTML rebuild, since their
 * captions are also in their standalone HTML files: open Graphic Data's
 * Content Transfer page afterward to build them.
 *
 * Deploy the plugin fix before running this, or new saves will damage values
 * again.
 *
 * Usage, from the WordPress root. It changes nothing unless given "apply":
 *
 *   wp eval-file wp-content/scripts/repair-kses-attributes.php          # dry run
 *   wp eval-file wp-content/scripts/repair-kses-attributes.php apply    # repair
 *
 * Without WP-CLI:
 *
 *   php wp-content/scripts/repair-kses-attributes.php /path/to/wordpress
 *   php wp-content/scripts/repair-kses-attributes.php /path/to/wordpress apply
 *
 * With "apply", the original values are first written to a JSON backup file in
 * the current directory. To undo a repair, give that file to "restore":
 *
 *   wp eval-file wp-content/scripts/repair-kses-attributes.php restore graphic-data-kses-repair-backup-<date>.json
 *
 * @package GraphicData_Plugin
 */

if ( 'cli' !== PHP_SAPI ) {
	exit( 'Run this script from the command line.' );
}

if ( ! defined( 'ABSPATH' ) ) {
	// Run with plain PHP: the first argument is the WordPress root.
	if ( empty( $argv[1] ) || ! is_file( rtrim( $argv[1], '/' ) . '/wp-load.php' ) ) {
		fwrite( STDERR, "Usage: php repair-kses-attributes.php /path/to/wordpress [apply]\n" );
		exit( 1 );
	}
	require rtrim( $argv[1], '/' ) . '/wp-load.php';
	$gd_repair_args = array_slice( $argv, 2 );
} else {
	// Run with wp eval-file: WP-CLI passes the arguments in $args.
	$gd_repair_args = isset( $args ) ? (array) $args : array();
}

/**
 * Print a line.
 *
 * @param string $line Text.
 * @return void
 */
function gd_repair_log( $line = '' ) {
	if ( class_exists( 'WP_CLI' ) ) {
		WP_CLI::log( $line );
	} else {
		echo $line . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}

/**
 * Repair the damaged attributes of the HTML tags in a string.
 *
 * Only attributes in plain double quotes are looked at, so JSON that holds
 * HTML (with \" quotes) is left alone.
 *
 * @param string   $html    HTML.
 * @param string[] $changes Receives a line for each repaired attribute.
 * @param string[] $review  Receives a line for each attribute to check by hand.
 * @return string Repaired HTML.
 */
function gd_repair_html( $html, array &$changes, array &$review ) {
	$uri_attributes = wp_kses_uri_attributes();
	$quot           = '&quot;';

	return preg_replace_callback(
		'/<[a-zA-Z][a-zA-Z0-9]*\b[^<>]*>/',
		function ( $tag ) use ( $uri_attributes, $quot, &$changes, &$review ) {
			return preg_replace_callback(
				'/(\s)([a-zA-Z_:][-a-zA-Z0-9_:.]*)="([^"]*)"/',
				function ( $m ) use ( $uri_attributes, $quot, &$changes, &$review ) {
					list( $whole, $space, $name, $value ) = $m;

					$lead  = 0 === strpos( $value, $quot );
					$trail = strlen( $value ) > strlen( $quot ) && substr( $value, -strlen( $quot ) ) === $quot;
					if ( ! $lead && ! $trail ) {
						return $whole;
					}

					$fixed = $value;
					if ( $lead ) {
						$fixed = substr( $fixed, strlen( $quot ) );
					}
					if ( $trail && substr( $fixed, -strlen( $quot ) ) === $quot ) {
						$fixed = substr( $fixed, 0, -strlen( $quot ) );
					}

					$lname = strtolower( $name );
					if ( $trail && ! $lead && in_array( $lname, $uri_attributes, true ) ) {
						// kses removed the protocol along with the opening quote.
						if ( 0 === strpos( $fixed, '//' ) ) {
							$fixed = 'https:' . $fixed;
						} elseif ( is_email( $fixed ) ) {
							$fixed = 'mailto:' . $fixed;
						} elseif ( preg_match( '/^\+?[0-9][0-9 ().-]{4,}$/', $fixed ) ) {
							$fixed = 'tel:' . $fixed;
						} else {
							$review[] = sprintf( '%s="%s": the start of this link (its protocol) was removed; check it.', $name, $fixed );
						}
					} elseif ( $lead && ! $trail && 'rel' !== $lname ) {
						// A multi-word value cut at the first space. rel="noopener" alone is fine.
						$review[] = sprintf( '%s="%s": only the first word of this value was kept; complete it.', $name, $fixed );
					}

					$changes[] = sprintf( '%s: "%s" -> "%s"', $name, $value, $fixed );
					return $space . $name . '="' . $fixed . '"';
				},
				$tag[0]
			);
		},
		$html
	);
}

/**
 * Repair a meta value: a string, or the strings in an array.
 *
 * @param mixed    $value   Meta value, unserialized.
 * @param string[] $changes Receives a line for each repaired attribute.
 * @param string[] $review  Receives a line for each attribute to check by hand.
 * @return mixed
 */
function gd_repair_value( $value, array &$changes, array &$review ) {
	if ( is_string( $value ) ) {
		return gd_repair_html( $value, $changes, $review );
	}
	if ( is_array( $value ) ) {
		foreach ( $value as $key => $item ) {
			$value[ $key ] = gd_repair_value( $item, $changes, $review );
		}
	}
	return $value;
}

global $wpdb;

// restore <backup file>: write the backed-up values back, as they were.
$gd_restore_at = array_search( 'restore', $gd_repair_args, true );
if ( false !== $gd_restore_at ) {
	$gd_file = $gd_repair_args[ $gd_restore_at + 1 ] ?? '';
	$gd_rows = is_file( $gd_file ) ? json_decode( (string) file_get_contents( $gd_file ), true ) : null; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	if ( ! is_array( $gd_rows ) ) {
		gd_repair_log( 'Give the backup file to restore: restore <file>.' );
		return;
	}
	foreach ( $gd_rows as $gd_row ) {
		// The raw stored value, already serialized: written back unchanged.
		$wpdb->update( $wpdb->postmeta, array( 'meta_value' => $gd_row['meta_value'] ), array( 'meta_id' => (int) $gd_row['meta_id'] ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery, WordPress.DB.SlowDBQuery.slow_db_query_meta_value
		wp_cache_delete( (int) $gd_row['post_id'], 'post_meta' );
	}
	gd_repair_log( sprintf( 'Restored %d meta values from %s.', count( $gd_rows ), $gd_file ) );
	return;
}

$gd_apply      = in_array( 'apply', $gd_repair_args, true ) || in_array( '--apply', $gd_repair_args, true );
$gd_post_types = array( 'instance', 'scene', 'modal', 'figure', 'about' );
// Raw HTML/JS, saved without kses.
$gd_skip_keys = array( 'figure_code' );

$gd_types_in = implode( ',', array_fill( 0, count( $gd_post_types ), '%s' ) );
// phpcs:disable WordPress.DB.PreparedSQLPlaceholders, WordPress.DB.DirectDatabaseQuery
$gd_rows = $wpdb->get_results(
	$wpdb->prepare(
		"SELECT m.meta_id, m.post_id, m.meta_key, m.meta_value, p.post_type, p.post_parent
		FROM {$wpdb->postmeta} m
		JOIN {$wpdb->posts} p ON p.ID = m.post_id
		LEFT JOIN {$wpdb->posts} parent ON parent.ID = p.post_parent
		WHERE ( p.post_type IN ($gd_types_in) OR ( p.post_type = 'revision' AND parent.post_type IN ($gd_types_in) ) )
		AND ( m.meta_value LIKE %s OR m.meta_value LIKE %s )
		ORDER BY m.post_id, m.meta_key",
		array_merge(
			$gd_post_types,
			$gd_post_types,
			array(
				'%' . $wpdb->esc_like( '="&quot;' ) . '%',
				'%' . $wpdb->esc_like( '&quot;"' ) . '%',
			)
		)
	)
);
// phpcs:enable

gd_repair_log( $gd_apply ? 'Repairing damaged attributes.' : 'Dry run: nothing will be changed. Add "apply" to repair.' );
gd_repair_log();

$gd_updates      = array();
$gd_review_count = 0;
$gd_figures      = array();

foreach ( $gd_rows as $gd_row ) {
	if ( in_array( $gd_row->meta_key, $gd_skip_keys, true ) ) {
		continue;
	}
	$gd_changes = array();
	$gd_review  = array();
	$gd_old     = maybe_unserialize( $gd_row->meta_value );
	$gd_new     = gd_repair_value( $gd_old, $gd_changes, $gd_review );
	if ( ! $gd_changes ) {
		continue;
	}

	$gd_label = 'revision' === $gd_row->post_type
		? sprintf( 'Revision %d of %s %d', $gd_row->post_id, get_post_type( $gd_row->post_parent ), $gd_row->post_parent )
		: sprintf( '%s %d "%s"', ucfirst( $gd_row->post_type ), $gd_row->post_id, get_the_title( $gd_row->post_id ) );
	gd_repair_log( sprintf( '%s, %s:', $gd_label, $gd_row->meta_key ) );
	foreach ( $gd_changes as $gd_line ) {
		gd_repair_log( '    ' . $gd_line );
	}
	foreach ( $gd_review as $gd_line ) {
		gd_repair_log( '    CHECK BY HAND: ' . $gd_line );
	}
	$gd_review_count += count( $gd_review );

	$gd_updates[] = array(
		'meta_id'  => (int) $gd_row->meta_id,
		'post_id'  => (int) $gd_row->post_id,
		'meta_key' => $gd_row->meta_key, // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
		'old'      => $gd_row->meta_value,
		'new'      => $gd_new,
	);
	if ( 'figure' === $gd_row->post_type ) {
		$gd_figures[] = (int) $gd_row->post_id;
	}
}

gd_repair_log();
gd_repair_log( sprintf( '%d meta values to repair; %d attributes to check by hand.', count( $gd_updates ), $gd_review_count ) );

if ( ! $gd_apply || ! $gd_updates ) {
	return;
}

// Back up the original values before changing anything.
$gd_backup = getcwd() . '/graphic-data-kses-repair-backup-' . gmdate( 'Ymd-His' ) . '.json';
$gd_saved  = file_put_contents( // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
	$gd_backup,
	wp_json_encode(
		array_map(
			function ( $u ) {
				return array(
					'meta_id'    => $u['meta_id'],
					'post_id'    => $u['post_id'],
					'meta_key'   => $u['meta_key'], // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
					'meta_value' => $u['old'], // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
				);
			},
			$gd_updates
		),
		JSON_PRETTY_PRINT
	)
);
if ( false === $gd_saved ) {
	gd_repair_log( 'Could not write the backup file ' . $gd_backup . '. Nothing was changed.' );
	return;
}
gd_repair_log( 'Original values backed up to ' . $gd_backup );

$gd_failed = 0;
foreach ( $gd_updates as $gd_update ) {
	// Unlike update_post_meta(), update_metadata_by_mid() does not unslash its value,
	// so it is passed as is. It serializes arrays and clears the meta cache.
	if ( ! update_metadata_by_mid( 'post', $gd_update['meta_id'], $gd_update['new'] ) ) {
		++$gd_failed;
		gd_repair_log( sprintf( 'Could not update meta %d (post %d, %s).', $gd_update['meta_id'], $gd_update['post_id'], $gd_update['meta_key'] ) );
	}
}
gd_repair_log( sprintf( 'Repaired %d meta values.', count( $gd_updates ) - $gd_failed ) );

// Captions are also in each published Figure's standalone HTML.
if ( $gd_figures ) {
	if ( ! class_exists( 'Graphic_Data_Figure_Html_Rebuild' ) ) {
		$gd_rebuild_file = WP_PLUGIN_DIR . '/graphic_data_plugin/admin/class-figure-html-rebuild.php';
		if ( is_file( $gd_rebuild_file ) ) {
			require_once $gd_rebuild_file;
		}
	}
	if ( class_exists( 'Graphic_Data_Figure_Html_Rebuild' ) ) {
		$gd_queued = Graphic_Data_Figure_Html_Rebuild::enqueue( array_unique( $gd_figures ) );
		gd_repair_log( sprintf( 'Queued %d Figures for an HTML rebuild: open Graphic Data\'s Content Transfer page to build them.', count( $gd_queued ) ) );
	} else {
		gd_repair_log( 'Rebuild the HTML of the repaired Figures: ' . implode( ', ', array_unique( $gd_figures ) ) );
	}
}
