<?php
/** Graphic Data > Site Analytics. No frontend tracking is changed. */
if ( ! defined( 'ABSPATH' ) ) { exit; }
require_once dirname( __DIR__ ) . '/includes/class-analytics-client.php';

class Graphic_Data_Site_Analytics {
	const PAGE = 'graphic-data-site-analytics';
	private $hook;
	private $url;
	private $content = array();

	public function __construct( $plugin_url ) {
		$this->url = $plugin_url;
		add_action( 'admin_menu', array( $this, 'menu' ), 30 );
		add_action( 'admin_enqueue_scripts', array( $this, 'assets' ) );
		add_action( 'admin_post_gd_analytics_save', array( $this, 'save' ) );
		add_action( 'wp_ajax_gd_analytics_test', array( $this, 'test' ) );
		add_action( 'wp_ajax_gd_analytics_report', array( $this, 'report' ) );
	}

	public function menu() {
		$this->hook = add_submenu_page( 'graphic-data-search', 'Site Analytics', 'Site Analytics', 'manage_options', self::PAGE, array( $this, 'page' ), 25 );
	}

	public static function settings() {
		return wp_parse_args( get_option( Graphic_Data_Analytics_Client::OPTION, array() ), array( 'property' => '', 'hostname' => wp_parse_url( home_url(), PHP_URL_HOST ), 'scene_dimension' => 'sceneID', 'figure_dimension' => 'figureID', 'modal_dimension' => 'modalID', 'credential' => '', 'email' => '' ) );
	}

	public static function groups() {
		return array(
			'scenes' => array( 'section' => 'scenes', 'type' => 'scene', 'events' => array( 'sceneLoaded' ) ),
			'figures' => array( 'section' => 'figures', 'type' => 'figure', 'events' => array( 'figureInteractiveGraphLoaded', 'figureTimeseriesGraphLoaded', 'figureInternalImageLoaded', 'figureExternalImageLoaded', 'figureCodeDisplayLoaded' ) ),
			'modal_actions' => array( 'section' => 'interactions', 'type' => 'modal', 'events' => array( 'modalWindowLoaded', 'modalTabLoaded', 'modalMoreInfoLinkClicked', 'modalImagesLinkClicked', 'modalMoreInfoClicked' ) ),
			'figure_actions' => array( 'section' => 'interactions', 'type' => 'figure', 'events' => array( 'figureScienceLinkClick', 'figureDataLinkClick' ) ),
			'scene_actions' => array( 'section' => 'interactions', 'type' => 'scene', 'events' => array( 'sceneMoreInfoLinkClicked', 'sceneImagesLinkClicked' ) ),
		);
	}

	public function assets( $hook ) {
		if ( $hook !== $this->hook ) { return; }
		$dir = __DIR__ . '/';
		wp_enqueue_style( 'gd-site-analytics', $this->url . 'admin/site-analytics.css', array(), filemtime( $dir . 'site-analytics.css' ) );
		wp_enqueue_script( 'gd-site-analytics', $this->url . 'admin/site-analytics.js', array(), filemtime( $dir . 'site-analytics.js' ), true );
		$settings = self::settings();
		wp_localize_script( 'gd-site-analytics', 'gdSiteAnalytics', array( 'ajaxUrl' => admin_url( 'admin-ajax.php' ), 'nonce' => wp_create_nonce( self::PAGE ), 'configured' => ! empty( $settings['property'] ) && ! empty( $settings['credential'] ), 'groups' => self::groups() ) );
	}

	private function authorize( $ajax = true ) {
		if ( ! current_user_can( 'manage_options' ) ) { wp_die( 'You do not have permission to manage Site Analytics.', '', array( 'response' => 403 ) ); }
		if ( $ajax ) { check_ajax_referer( self::PAGE, 'nonce' ); } else { check_admin_referer( self::PAGE ); }
	}

	private function redirect( $message, $error = false ) {
		set_transient( 'gd_sa_notice_' . get_current_user_id(), array( 'message' => $message, 'error' => $error ), 60 );
		wp_safe_redirect( admin_url( 'admin.php?page=' . self::PAGE ) );
		exit;
	}

	public function save() {
		$this->authorize( false );
		$settings = self::settings();
		if ( isset( $_POST['disconnect'] ) ) {
			delete_option( Graphic_Data_Analytics_Client::OPTION );
			$this->redirect( 'Connection removed. To revoke the key at Google as well, delete it in Google Cloud.' );
		}
		$property = sanitize_text_field( wp_unslash( $_POST['property'] ?? '' ) );
		$hostname = strtolower( trim( sanitize_text_field( wp_unslash( $_POST['hostname'] ?? '' ) ) ) );
		if ( ! preg_match( '/^[1-9][0-9]*$/', $property ) ) { $this->redirect( 'Enter the numeric GA4 Property ID, not a Measurement ID or container ID.', true ); }
		if ( ! $hostname || strlen( $hostname ) > 253 || ! preg_match( '/^[a-z0-9]+(?:[a-z0-9.-]*[a-z0-9])?$/', $hostname ) ) { $this->redirect( 'Enter one hostname, such as example.org, without https://, a path, or a port.', true ); }
		foreach ( array( 'scene', 'figure', 'modal' ) as $type ) {
			$name = sanitize_text_field( wp_unslash( $_POST[ $type . '_dimension' ] ?? '' ) );
			if ( ! preg_match( '/^[A-Za-z][A-Za-z0-9_]{0,39}$/', $name ) ) { $this->redirect( 'Custom dimension parameter names must start with a letter and contain only letters, numbers, and underscores (up to 40 characters).', true ); }
			$settings[ $type . '_dimension' ] = $name;
		}
		$settings['property'] = $property;
		$settings['hostname'] = $hostname;
		$file = $_FILES['credential'] ?? array( 'error' => UPLOAD_ERR_NO_FILE );
		if ( UPLOAD_ERR_NO_FILE !== (int) $file['error'] ) {
			if ( UPLOAD_ERR_OK !== (int) $file['error'] || (int) $file['size'] > 32768 || ! is_uploaded_file( $file['tmp_name'] ) ) { $this->redirect( 'Upload a service-account JSON key file smaller than 32 KB.', true ); }
			$credential = Graphic_Data_Analytics_Client::validate_credentials( file_get_contents( $file['tmp_name'] ) );
			if ( is_wp_error( $credential ) ) { $this->redirect( $credential->get_error_message(), true ); }
			$sealed = Graphic_Data_Analytics_Client::seal( wp_json_encode( $credential ) );
			if ( is_wp_error( $sealed ) ) { $this->redirect( $sealed->get_error_message(), true ); }
			$settings['credential'] = $sealed;
			$settings['email'] = $credential['client_email'];
		}
		if ( empty( $settings['credential'] ) ) { $this->redirect( 'Choose a service-account JSON key file to finish connecting.', true ); }
		update_option( Graphic_Data_Analytics_Client::OPTION, $settings, false );
		$this->redirect( 'Connection settings saved. Use Test connection to verify property access and custom dimensions.' );
	}

	public function test() {
		$this->authorize();
		$settings = self::settings();
		$client = new Graphic_Data_Analytics_Client( $settings );
		$metadata = $client->metadata( true );
		if ( is_wp_error( $metadata ) ) { wp_send_json_error( array( 'message' => $metadata->get_error_message() ), 400 ); }
		$names = array_column( $metadata['dimensions'] ?? array(), 'apiName' );
		$missing = array();
		foreach ( array( 'scene', 'figure', 'modal' ) as $type ) {
			$name = 'customEvent:' . $settings[ $type . '_dimension' ];
			if ( ! in_array( $name, $names, true ) ) { $missing[] = $settings[ $type . '_dimension' ]; }
		}
		$report = $client->report( array( 'dateRanges' => array( array( 'startDate' => '7daysAgo', 'endDate' => 'yesterday' ) ), 'metrics' => array( array( 'name' => 'eventCount' ) ), 'dimensionFilter' => $this->host_filter( $settings['hostname'] ) ), true );
		if ( is_wp_error( $report ) ) { wp_send_json_error( array( 'message' => $report->get_error_message() ), 400 ); }
		$count = $report['rows'][0]['metricValues'][0]['value'] ?? '0';
		wp_send_json_success( array( 'message' => 'Connected. Google returned ' . $count . ' events for this hostname over the last seven completed days.' . ( $missing ? ' Missing event-scoped custom dimensions: ' . implode( ', ', $missing ) . '. Register them in GA4 before loading the affected reports.' : ' All three post-ID custom dimensions are available.' ), 'missing' => $missing ) );
	}

	private function host_filter( $hostname ) {
		return array( 'filter' => array( 'fieldName' => 'hostName', 'stringFilter' => array( 'matchType' => 'EXACT', 'value' => $hostname, 'caseSensitive' => false ) ) );
	}

	public static function validate_dates( $start, $end ) {
		$a = DateTimeImmutable::createFromFormat( '!Y-m-d', $start );
		$b = DateTimeImmutable::createFromFormat( '!Y-m-d', $end );
		if ( ! $a || ! $b || $a->format( 'Y-m-d' ) !== $start || $b->format( 'Y-m-d' ) !== $end || $start > $end || $a->diff( $b )->days > 365 || $end > wp_date( 'Y-m-d' ) ) {
			return new WP_Error( 'dates', 'Choose valid dates in order, no later than today, spanning at most 366 days.' );
		}
		return true;
	}

	/** Resolve IDs with current WordPress relationships; never duplicate shared rows. */
	public function content( $raw, $type ) {
		$key = $type . ':' . $raw;
		if ( isset( $this->content[ $key ] ) ) { return $this->content[ $key ]; }
		$id = ctype_digit( (string) $raw ) ? (int) $raw : 0;
		$post = $id ? get_post( $id ) : null;
		$info = array( 'id' => $raw, 'type' => $type, 'title' => 'Unmapped ' . $type . ' (' . ( $raw ?: 'missing ID' ) . ')', 'url' => '', 'instance' => 0, 'instanceTitle' => 'Unmapped', 'scene' => 0 );
		if ( ! $post || $post->post_type !== $type ) { return $this->content[ $key ] = $info; }
		$info['title'] = html_entity_decode( wp_strip_all_tags( get_the_title( $id ) ), ENT_QUOTES, 'UTF-8' );
		$info['url'] = get_edit_post_link( $id, 'raw' ) ?: '';
		$scene = 'scene' === $type ? $id : 0;
		$direct_key = array( 'figure' => 'location', 'modal' => 'modal_location', 'scene' => 'scene_location' )[ $type ];
		$instance = $this->related_id( $id, $direct_key, 'instance' );
		if ( 'figure' === $type ) {
			$scene = $this->related_id( $id, 'figure_scene', 'scene' );
			$modal = $this->related_id( $id, 'figure_modal', 'modal' );
			if ( $modal ) {
				if ( ! $scene ) { $scene = $this->related_id( $modal, 'modal_scene', 'scene' ); }
				if ( ! $instance ) { $instance = $this->related_id( $modal, 'modal_location', 'instance' ); }
			}
		} elseif ( 'modal' === $type ) {
			$scene = $this->related_id( $id, 'modal_scene', 'scene' );
		}
		if ( ! $instance && $scene ) { $instance = $this->related_id( $scene, 'scene_location', 'instance' ); }
		$info['scene'] = $scene;
		$info['instance'] = $instance;
		$info['instanceTitle'] = $instance ? html_entity_decode( wp_strip_all_tags( get_the_title( $instance ) ), ENT_QUOTES, 'UTF-8' ) : 'Unmapped';
		return $this->content[ $key ] = $info;
	}

	private function related_id( $id, $key, $type ) {
		$value = get_post_meta( $id, $key, true );
		if ( ! is_scalar( $value ) || ! ctype_digit( (string) $value ) ) { return 0; }
		$post = get_post( (int) $value );
		return $post && $post->post_type === $type ? (int) $value : 0;
	}

	public function report() {
		$this->authorize();
		$group = sanitize_key( $_POST['group'] ?? '' );
		$mode = sanitize_key( $_POST['mode'] ?? '' );
		$groups = self::groups();
		if ( ! isset( $groups[ $group ] ) || ! in_array( $mode, array( 'series', 'details' ), true ) ) { wp_send_json_error( array( 'message' => 'Unknown report.' ), 400 ); }
		$start = sanitize_text_field( wp_unslash( $_POST['start'] ?? '' ) );
		$end = sanitize_text_field( wp_unslash( $_POST['end'] ?? '' ) );
		$valid = self::validate_dates( $start, $end );
		if ( is_wp_error( $valid ) ) { wp_send_json_error( array( 'message' => $valid->get_error_message() ), 400 ); }
		$settings = self::settings();
		$spec = $groups[ $group ];
		$dimension = 'customEvent:' . $settings[ $spec['type'] . '_dimension' ];
		$client = new Graphic_Data_Analytics_Client( $settings );
		$metadata = $client->metadata();
		if ( is_wp_error( $metadata ) ) { wp_send_json_error( array( 'message' => $metadata->get_error_message() ), 400 ); }
		if ( ! in_array( $dimension, array_column( $metadata['dimensions'] ?? array(), 'apiName' ), true ) ) {
			wp_send_json_error( array( 'message' => 'Register the event-scoped custom dimension for ' . $settings[ $spec['type'] . '_dimension' ] . ' in GA4, then test the connection again. Allow 24–48 hours for new reporting data.' ), 400 );
		}
		$dimensions = array( 'series' === $mode ? 'date' : 'eventName', $dimension );
		$body = array(
			'dateRanges' => array( array( 'startDate' => $start, 'endDate' => $end ) ),
			'dimensions' => array_map( function( $name ) { return array( 'name' => $name ); }, $dimensions ),
			'metrics' => 'series' === $mode ? array( array( 'name' => 'eventCount' ) ) : array( array( 'name' => 'eventCount' ), array( 'name' => 'totalUsers' ) ),
			'dimensionFilter' => array( 'andGroup' => array( 'expressions' => array( $this->host_filter( $settings['hostname'] ), array( 'filter' => array( 'fieldName' => 'eventName', 'inListFilter' => array( 'values' => $spec['events'], 'caseSensitive' => true ) ) ) ) ) ),
			'orderBys' => array_map( function( $name ) { return array( 'dimension' => array( 'dimensionName' => $name ) ); }, $dimensions ),
		);
		$report = $client->report( $body, ! empty( $_POST['fresh'] ) );
		if ( is_wp_error( $report ) ) { wp_send_json_error( array( 'message' => $report->get_error_message() ), 400 ); }
		// Prime WordPress's post and metadata caches in batches before enriching rows.
		$ids = array();
		foreach ( $report['rows'] as $row ) { $raw = $row['dimensionValues'][1]['value'] ?? ''; if ( ctype_digit( $raw ) && (int) $raw > 0 ) { $ids[] = (int) $raw; } }
		foreach ( array_chunk( array_unique( $ids ), 500 ) as $chunk ) {
			get_posts( array( 'post_type' => $spec['type'], 'post_status' => array( 'publish', 'draft', 'private', 'pending', 'future', 'trash' ), 'post__in' => $chunk, 'numberposts' => count( $chunk ), 'update_post_meta_cache' => true, 'update_post_term_cache' => false ) );
		}
		$rows = array();
		foreach ( $report['rows'] as $row ) {
			$raw = $row['dimensionValues'][1]['value'] ?? '';
			$info = $this->content( $raw, $spec['type'] );
			$info['label'] = $row['dimensionValues'][0]['value'] ?? '';
			$info['count'] = (int) ( $row['metricValues'][0]['value'] ?? 0 );
			if ( 'details' === $mode ) { $info['users'] = (int) ( $row['metricValues'][1]['value'] ?? 0 ); }
			$rows[] = $info;
		}
		$report['rows'] = $rows;
		wp_send_json_success( $report );
	}

	public function page() {
		if ( ! current_user_can( 'manage_options' ) ) { return; }
		$settings = self::settings();
		$notice = get_transient( 'gd_sa_notice_' . get_current_user_id() );
		delete_transient( 'gd_sa_notice_' . get_current_user_id() );
		$instances = get_posts( array( 'post_type' => 'instance', 'post_status' => array( 'publish', 'draft', 'private' ), 'numberposts' => -1, 'orderby' => 'title', 'order' => 'ASC' ) );
		include __DIR__ . '/site-analytics-page.php';
	}
}
