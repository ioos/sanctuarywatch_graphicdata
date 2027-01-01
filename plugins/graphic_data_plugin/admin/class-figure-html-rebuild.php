<?php
/**
 * When figures' own pages are written.
 *
 * Each published Figure has two standalone HTML files in
 * wp-content/data/figure_<ID>/: figure-<ID>.html (with title, links and
 * captions; its URL is stored in figure_iframe_code) and
 * figure-<ID>_figure_only.html. Graphic_Data_Figure_Page makes their HTML from
 * the Figure's saved fields; this class writes the files:
 *
 * - whenever a Figure is saved, restored from a revision or put back by undoing
 *   an import (sync()), which also removes them if it is no longer published;
 * - for imported Figures and the tutorial's, which are queued here, when the
 *   Content Transfer page (or, for the tutorial, the Graphic Data Settings
 *   page) works through the queue;
 * - when an administrator rebuilds every Figure, or every Figure in an
 *   Instance, for example after the site moves to a new domain. Line and bar
 *   charts can be redrawn from their settings at the same time, for example
 *   after an update that corrects how charts are drawn.
 *
 * Only Figures that visitors can see get pages, and Interactive figures only
 * once they have saved JSON.
 *
 * Interactive figures from a bulk import (Graphic_Data_Transfer_Tsv), and the
 * tutorial's Interactive figures, have
 * settings and data but no saved JSON yet. They are marked with
 * RENDER_META_KEY, and the browser first builds their saved JSON from the
 * settings with the edit screen's chart, table and map code (see
 * save_render()). That is why the queue is worked through in the browser.
 *
 * @package GraphicData_Plugin
 */

// Prevent direct access.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once plugin_dir_path( __DIR__ ) . 'admin/class-figure-page.php';

/**
 * Class Graphic_Data_Figure_Html_Rebuild.
 *
 * @since 1.10.0
 */
class Graphic_Data_Figure_Html_Rebuild {

	/**
	 * Option listing the IDs of Figures waiting for their HTML.
	 */
	const QUEUE_OPTION = 'graphic_data_figure_html_queue';

	/**
	 * Figure types that have standalone HTML.
	 */
	const FIGURE_TYPES = array( 'Interactive', 'Internal', 'External', 'Code' );

	/**
	 * Hidden meta key marking an Interactive figure whose saved JSON
	 * (figure_interactive_args_rendered) is still to be built from its
	 * settings.
	 */
	const RENDER_META_KEY = '_graphic_data_render_pending';

	/**
	 * Graph types whose saved JSON holds the whole drawing, so that they can be
	 * redrawn. The others read their data when they are shown.
	 */
	const CHART_TYPES = array( 'Plotly bar graph', 'Plotly line graph (time series)' );

	/**
	 * Register the browser modules that build Figures with the Figure edit
	 * screen's own code (admin/js/figure-html-build.js): the chart builders that
	 * build bulk-imported and tutorial Interactive figures' saved figures from
	 * their settings.
	 * class-admin.php registers some of the same modules on post edit screens
	 * only.
	 *
	 * @param string $plugin_url Absolute URL of the plugin root, with trailing slash.
	 * @param string $version    Version string for the module URLs.
	 * @return void
	 */
	public static function register_build_modules( $plugin_url, $version ) {
		$modules = array(
			'@graphic-data/tabulator-table'         => array( 'includes/figures/js/interactive/tabulator-table.js', array() ),
			'@graphic-data/plotly-utility'          => array( 'includes/figures/js/interactive/plotly-utility.js', array() ),
			'@graphic-data/plotly-bar'              => array( 'includes/figures/js/interactive/plotly-bar.js', array( '@graphic-data/plotly-utility' ) ),
			'@graphic-data/plotly-timeseries-line'  => array( 'includes/figures/js/interactive/plotly-timeseries-line.js', array( '@graphic-data/plotly-utility' ) ),
			'@graphic-data/figure-html-build'       => array( 'admin/js/figure-html-build.js', array( '@graphic-data/plotly-bar', '@graphic-data/plotly-timeseries-line', '@graphic-data/tabulator-table' ) ),
		);
		foreach ( $modules as $id => $module ) {
			wp_register_script_module( $id, $plugin_url . $module[0], $module[1], $version );
		}
	}

	/**
	 * Add Figures to the queue. Figures that cannot have HTML are skipped.
	 *
	 * @param int[] $figure_ids Figure IDs.
	 * @return int[] The IDs that were queued.
	 */
	public static function enqueue( $figure_ids ) {
		$queued = array_values( array_filter( array_map( 'intval', $figure_ids ), array( __CLASS__, 'is_buildable' ) ) );
		if ( $queued ) {
			update_option( self::QUEUE_OPTION, array_values( array_unique( array_merge( self::get_queue(), $queued ) ) ), false );
		}
		return $queued;
	}

	/**
	 * Remove a Figure from the queue.
	 *
	 * @param int $figure_id Figure ID.
	 * @return void
	 */
	public static function dequeue( $figure_id ) {
		$queue = self::get_queue();
		$index = array_search( (int) $figure_id, $queue, true );
		if ( false !== $index ) {
			unset( $queue[ $index ] );
			update_option( self::QUEUE_OPTION, array_values( $queue ), false );
		}
	}

	/**
	 * IDs of the Figures waiting for their HTML. Figures that were deleted,
	 * or can no longer have HTML (for example their Status was set to Draft),
	 * are dropped.
	 *
	 * @return int[]
	 */
	public static function get_queue() {
		$queue = array_map( 'intval', (array) get_option( self::QUEUE_OPTION, array() ) );
		$valid = array_values( array_filter( $queue, array( __CLASS__, 'is_buildable' ) ) );
		if ( $valid !== $queue ) {
			update_option( self::QUEUE_OPTION, $valid, false );
		}
		return $valid;
	}

	/**
	 * Whether a Figure gets standalone HTML: visitors can see it, and what it
	 * is made from is there.
	 *
	 * @param int $figure_id Figure ID.
	 * @return bool
	 */
	public static function is_buildable( $figure_id ) {
		if ( 'figure' !== get_post_type( $figure_id ) || 'publish' !== get_post_status( $figure_id ) ) {
			return false;
		}
		if ( 'published' !== get_post_meta( $figure_id, 'figure_published', true ) ) {
			return false;
		}
		$type = (string) get_post_meta( $figure_id, 'figure_path', true );
		if ( ! in_array( $type, self::FIGURE_TYPES, true ) ) {
			return false;
		}
		return 'Interactive' !== $type || '' !== trim( (string) get_post_meta( $figure_id, 'figure_interactive_args_rendered', true ) ) || self::needs_render( $figure_id );
	}

	/**
	 * Whether an Interactive figure's saved JSON is still to be built from
	 * its settings. An updated Figure keeps its earlier saved JSON, which the
	 * site goes on showing, until the new one is built.
	 *
	 * @param int $figure_id Figure ID.
	 * @return bool
	 */
	public static function needs_render( $figure_id ) {
		return 'Interactive' === get_post_meta( $figure_id, 'figure_path', true )
			&& (bool) get_post_meta( $figure_id, self::RENDER_META_KEY, true )
			&& '' !== trim( (string) get_post_meta( $figure_id, 'figure_interactive_arguments', true ) );
	}

	/**
	 * Whether a Figure is a line or bar chart that can be redrawn from its
	 * settings.
	 *
	 * @param int $figure_id Figure ID.
	 * @return bool
	 */
	public static function is_chart( $figure_id ) {
		if ( 'Interactive' !== get_post_meta( $figure_id, 'figure_path', true ) ) {
			return false;
		}
		$settings = json_decode( (string) get_post_meta( $figure_id, 'figure_interactive_arguments', true ), true );
		foreach ( is_array( $settings ) ? $settings : array() as $setting ) {
			if ( is_array( $setting ) && 'graphType' === ( $setting[0] ?? '' ) ) {
				return in_array( $setting[1] ?? '', self::CHART_TYPES, true );
			}
		}
		return false;
	}

	/**
	 * Save an Interactive figure's saved JSON, built in the browser from its
	 * settings, cleaned as the edit screen cleans the field when it saves.
	 *
	 * @param int    $figure_id Figure ID.
	 * @param string $rendered  JSON.
	 * @param bool   $redraw    Whether to replace the saved JSON of a chart that
	 *                          has one. The old one is kept in a revision.
	 * @return true|WP_Error
	 */
	public static function save_render( $figure_id, $rendered, $redraw = false ) {
		if ( ! self::needs_render( $figure_id ) && ! ( $redraw && self::is_chart( $figure_id ) ) ) {
			return new WP_Error( 'graphic_data_figure_html', 'This Figure already has its saved interactive figure.' );
		}
		if ( ! is_array( json_decode( $rendered, true ) ) ) {
			return new WP_Error( 'graphic_data_figure_html', 'The interactive figure could not be built from its settings.' );
		}
		if ( ! class_exists( 'Graphic_Data_Figure' ) ) {
			require_once plugin_dir_path( __DIR__ ) . 'includes/admin-figure.php';
		}
		if ( $redraw ) {
			// Saves nothing if the last revision already has the old chart.
			wp_save_post_revision( $figure_id );
		}
		update_post_meta( $figure_id, 'figure_interactive_args_rendered', wp_slash( Graphic_Data_Figure::sanitize_json( $rendered ) ) );
		delete_post_meta( $figure_id, self::RENDER_META_KEY );
		// An import's revision was saved before the chart was built.
		wp_save_post_revision( $figure_id );
		return true;
	}

	/**
	 * Remove the HTML of a Figure that no longer has it, for example because
	 * its Status was set to Draft.
	 *
	 * @param int $figure_id Figure ID.
	 * @return void
	 */
	public static function remove_html( $figure_id ) {
		self::dequeue( $figure_id );
		foreach ( self::get_paths( $figure_id ) as $path ) {
			if ( is_file( $path ) ) {
				wp_delete_file( $path );
			}
		}
		update_post_meta( $figure_id, 'uploaded_path_html', '' );
		update_post_meta( $figure_id, 'uploaded_html_file', '' );
	}

	/**
	 * Web pages in the Figures' folders that rebuilding every Figure doesn't
	 * write again: those of Figures that are gone, in the Trash or not
	 * published, and those with another name. Someone may have put them there
	 * on purpose, so they are shown rather than deleted.
	 *
	 * @return string[] Paths below wp-content.
	 */
	public static function get_other_pages() {
		$written = array();
		foreach ( self::get_buildable_figures() as $figure_id ) {
			foreach ( self::get_paths( $figure_id ) as $path ) {
				$written[ $path ] = true;
			}
		}
		$others = array();
		$files  = glob( WP_CONTENT_DIR . '/data/figure_*/*' );
		foreach ( $files ? $files : array() as $path ) {
			if ( preg_match( '/\.(x?html?|shtml|svg)$/i', $path ) && ! isset( $written[ $path ] ) ) {
				$others[] = substr( $path, strlen( WP_CONTENT_DIR ) + 1 );
			}
		}
		return $others;
	}

	/**
	 * Every Figure that gets HTML, optionally only those in one Instance.
	 *
	 * @param int $instance_id Instance ID, or 0 for every Figure.
	 * @return int[]
	 */
	public static function get_buildable_figures( $instance_id = 0 ) {
		$args = array(
			'post_type'        => 'figure',
			'post_status'      => 'publish',
			'posts_per_page'   => -1,
			'fields'           => 'ids',
			'orderby'          => 'ID',
			'order'            => 'ASC',
			'suppress_filters' => true,
		);
		if ( $instance_id ) {
			$args['meta_key']   = 'location'; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_key
			$args['meta_value'] = (string) $instance_id; // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_value
		}
		return array_values( array_filter( array_map( 'intval', get_posts( $args ) ), array( __CLASS__, 'is_buildable' ) ) );
	}

	/**
	 * Write or remove a Figure's two HTML files after it was saved. Action
	 * callback for `wp_after_insert_post`, which runs once its fields are saved.
	 *
	 * A Figure in the Trash keeps its files, for when it is taken out again. If
	 * the edit screen refused to save the fields, the files are made from the
	 * fields that are still stored, so visitors never see refused changes.
	 *
	 * @param int $figure_id Figure ID.
	 * @return void
	 */
	public static function sync( $figure_id ) {
		if ( 'figure' !== get_post_type( $figure_id ) || 'trash' === get_post_status( $figure_id ) ) {
			return;
		}
		if ( self::is_buildable( $figure_id ) ) {
			self::build( $figure_id );
		} elseif ( array_filter( self::get_paths( $figure_id ), 'is_file' ) || '' !== (string) get_post_meta( $figure_id, 'uploaded_path_html', true ) ) {
			self::remove_html( $figure_id );
		}
	}

	/**
	 * Paths of a Figure's two HTML files.
	 *
	 * @param int $figure_id Figure ID.
	 * @return array{full: string, figure_only: string}
	 */
	private static function get_paths( $figure_id ) {
		$name = WP_CONTENT_DIR . '/data/figure_' . (int) $figure_id . '/figure-' . (int) $figure_id;
		return array(
			'full'        => $name . '.html',
			'figure_only' => $name . '_figure_only.html',
		);
	}

	/**
	 * Write a Figure's two HTML files from its saved fields and point its meta
	 * at them. It stays in the queue if its saved figure is still to be built.
	 *
	 * @param int $figure_id Figure ID.
	 * @return true|WP_Error
	 */
	public static function build( $figure_id ) {
		if ( ! self::is_buildable( $figure_id ) ) {
			return new WP_Error( 'graphic_data_figure_html', 'This Figure cannot have standalone HTML.' );
		}
		if ( self::needs_render( $figure_id ) && '' === trim( (string) get_post_meta( $figure_id, 'figure_interactive_args_rendered', true ) ) ) {
			return new WP_Error( 'graphic_data_figure_html', 'The interactive figure is still to be built from its settings.' );
		}

		$paths = self::get_paths( $figure_id );
		$pages = array(
			$paths['full']        => Graphic_Data_Figure_Page::get_html( $figure_id, false ),
			$paths['figure_only'] => Graphic_Data_Figure_Page::get_html( $figure_id, true ),
		);
		foreach ( $pages as $html ) {
			if ( is_wp_error( $html ) ) {
				return $html;
			}
		}
		if ( ! wp_mkdir_p( dirname( $paths['full'] ) ) ) {
			return new WP_Error( 'graphic_data_figure_html', 'Could not create the figure data folder.' );
		}
		foreach ( $pages as $path => $html ) {
			// phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents
			if ( false === file_put_contents( $path, $html, LOCK_EX ) ) {
				return new WP_Error( 'graphic_data_figure_html', sprintf( 'Could not write %s.', wp_basename( $path ) ) );
			}
		}

		$name = wp_basename( $paths['full'] );
		update_post_meta( $figure_id, 'uploaded_path_html', $paths['full'] );
		update_post_meta( $figure_id, 'uploaded_html_file', $name );
		update_post_meta( $figure_id, 'figure_iframe_code', content_url( 'data/figure_' . (int) $figure_id . '/' . $name ) );

		if ( ! self::needs_render( $figure_id ) ) {
			self::dequeue( $figure_id );
		}
		return true;
	}
}
