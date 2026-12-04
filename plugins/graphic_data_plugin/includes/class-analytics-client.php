<?php
/** Read-only GA4 reporting and server-side service-account authentication. */
if ( ! defined( 'ABSPATH' ) ) { exit; }

class Graphic_Data_Analytics_Client {

	const OPTION = 'graphic_data_site_analytics';
	const TOKEN_URL = 'https://oauth2.googleapis.com/token';
	private $settings;
	private $credential;

	public function __construct( $settings ) {
		$this->settings = $settings;
	}

	/** Encrypt secrets at rest; never expose the service-account key to JavaScript. */
	public static function seal( $value ) {
		if ( ! function_exists( 'openssl_encrypt' ) ) {
			return new WP_Error( 'crypto', 'PHP OpenSSL is required to store the connection securely.' );
		}
		$iv = random_bytes( 12 );
		$tag = '';
		$cipher = openssl_encrypt( $value, 'aes-256-gcm', hash( 'sha256', wp_salt( 'auth' ), true ), OPENSSL_RAW_DATA, $iv, $tag, 'graphic-data-analytics' );
		return false === $cipher ? new WP_Error( 'crypto', 'Could not encrypt the connection.' ) : base64_encode( $iv . $tag . $cipher );
	}

	public static function unseal( $value ) {
		$raw = base64_decode( $value, true );
		if ( ! function_exists( 'openssl_decrypt' ) || false === $raw || strlen( $raw ) < 29 ) {
			return new WP_Error( 'credential', 'The saved credential cannot be read. Upload the service-account JSON again.' );
		}
		$plain = openssl_decrypt( substr( $raw, 28 ), 'aes-256-gcm', hash( 'sha256', wp_salt( 'auth' ), true ), OPENSSL_RAW_DATA, substr( $raw, 0, 12 ), substr( $raw, 12, 16 ), 'graphic-data-analytics' );
		return false === $plain ? new WP_Error( 'credential', 'The saved credential cannot be decrypted. If WordPress salts changed, upload the JSON again.' ) : $plain;
	}

	public static function validate_credentials( $json ) {
		$data = json_decode( $json, true );
		if ( ! is_array( $data ) || 'service_account' !== ( $data['type'] ?? '' ) || ! preg_match( '/^[^\s@]+@[^\s@]+\.gserviceaccount\.com$/', $data['client_email'] ?? '' ) || empty( $data['private_key'] ) ) {
			return new WP_Error( 'credential', 'Choose a Google service-account JSON key file, not an API key or OAuth client file.' );
		}
		if ( ! function_exists( 'openssl_pkey_get_private' ) ) {
			return new WP_Error( 'crypto', 'PHP OpenSSL is required for the Analytics connection.' );
		}
		$key = @openssl_pkey_get_private( $data['private_key'] );
		$details = $key ? openssl_pkey_get_details( $key ) : false;
		if ( ! $details || OPENSSL_KEYTYPE_RSA !== $details['type'] || $details['bits'] < 2048 ) {
			return new WP_Error( 'credential', 'The JSON file must contain a valid RSA service-account private key.' );
		}
		// Ignore token_uri and every other URL supplied by the uploaded file.
		return array( 'type' => 'service_account', 'client_email' => $data['client_email'], 'private_key' => $data['private_key'] );
	}

	private function fingerprint() {
		return hash( 'sha256', wp_json_encode( $this->settings ) );
	}

	private function credentials() {
		if ( $this->credential ) { return $this->credential; }
		if ( empty( $this->settings['credential'] ) || empty( $this->settings['property'] ) ) {
			return new WP_Error( 'setup', 'Save a GA4 Property ID and service-account JSON key first.' );
		}
		$json = self::unseal( $this->settings['credential'] );
		if ( is_wp_error( $json ) ) { return $json; }
		$this->credential = self::validate_credentials( $json );
		return $this->credential;
	}

	private static function base64url( $value ) {
		return rtrim( strtr( base64_encode( $value ), '+/', '-_' ), '=' );
	}

	private function token( $renew = false ) {
		$credential = $this->credentials();
		if ( is_wp_error( $credential ) ) { return $credential; }
		$key = 'gd_sa_token_' . $this->fingerprint();
		$cached = get_transient( $key );
		if ( $cached && ! $renew ) {
			$token = self::unseal( $cached );
			if ( ! is_wp_error( $token ) ) { return $token; }
		}
		$now = time();
		$claims = array( 'iss' => $credential['client_email'], 'scope' => 'https://www.googleapis.com/auth/analytics.readonly', 'aud' => self::TOKEN_URL, 'iat' => $now - 30, 'exp' => $now + 3500 );
		$jwt = self::base64url( '{"alg":"RS256","typ":"JWT"}' ) . '.' . self::base64url( wp_json_encode( $claims ) );
		$signature = '';
		if ( ! openssl_sign( $jwt, $signature, $credential['private_key'], OPENSSL_ALGO_SHA256 ) ) {
			return new WP_Error( 'sign', 'Could not sign the service-account request.' );
		}
		$response = wp_remote_post( self::TOKEN_URL, array( 'timeout' => 20, 'redirection' => 0, 'body' => array( 'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer', 'assertion' => $jwt . '.' . self::base64url( $signature ) ) ) );
		if ( is_wp_error( $response ) ) { return new WP_Error( 'network', 'Could not reach Google authentication. Check server outbound HTTPS access.' ); }
		$data = json_decode( wp_remote_retrieve_body( $response ), true );
		if ( 200 !== wp_remote_retrieve_response_code( $response ) || empty( $data['access_token'] ) ) {
			return new WP_Error( 'auth', 'Google rejected the credential. Check that the key is active and the server clock is correct.' );
		}
		$sealed = self::seal( $data['access_token'] );
		if ( ! is_wp_error( $sealed ) ) { set_transient( $key, $sealed, max( 60, min( 3300, (int) ( $data['expires_in'] ?? 3600 ) - 120 ) ) ); }
		return $data['access_token'];
	}

	private function request( $suffix, $body = null, $retry = false ) {
		$token = $this->token( $retry );
		if ( is_wp_error( $token ) ) { return $token; }
		$property = $this->settings['property'];
		if ( ! preg_match( '/^[1-9][0-9]*$/', $property ) ) { return new WP_Error( 'property', 'Use the numeric GA4 Property ID, not the G- Measurement ID.' ); }
		$args = array( 'timeout' => 25, 'redirection' => 0, 'headers' => array( 'Authorization' => 'Bearer ' . $token, 'Content-Type' => 'application/json' ), 'method' => null === $body ? 'GET' : 'POST' );
		if ( null !== $body ) { $args['body'] = wp_json_encode( $body ); }
		$response = wp_remote_request( 'https://analyticsdata.googleapis.com/v1beta/properties/' . $property . $suffix, $args );
		if ( is_wp_error( $response ) ) { return new WP_Error( 'network', 'The Analytics request timed out or could not connect. Retry in a moment.' ); }
		$status = wp_remote_retrieve_response_code( $response );
		if ( 401 === $status && ! $retry ) { return $this->request( $suffix, $body, true ); }
		if ( 200 !== $status ) {
			$messages = array( 400 => 'Google rejected the report. Check the custom dimension names and their compatibility in GA4.', 401 => 'Google authentication failed. Re-upload an active service-account key.', 403 => 'Access denied. Enable the Google Analytics Data API and add the service-account email as a Viewer on this GA4 property.', 404 => 'GA4 property not found. Check the numeric Property ID and account access.', 429 => 'Google Analytics quota reached. Wait before refreshing reports.' );
			return new WP_Error( 'google_' . $status, $messages[ $status ] ?? 'Google Analytics is temporarily unavailable. Try again later.' );
		}
		$data = json_decode( wp_remote_retrieve_body( $response ), true );
		return is_array( $data ) ? $data : new WP_Error( 'response', 'Google returned an unreadable response.' );
	}

	public function metadata( $fresh = false ) {
		$key = 'gd_sa_meta_' . $this->fingerprint();
		$data = get_transient( $key );
		if ( ! $fresh && false !== $data ) { return $data; }
		$data = $this->request( '/metadata' );
		if ( ! is_wp_error( $data ) ) { set_transient( $key, $data, HOUR_IN_SECONDS ); }
		return $data;
	}

	/** Fetch every row or fail explicitly; never display silently truncated totals. */
	public function report( $body, $fresh = false ) {
		$key = 'gd_sa_report_' . hash( 'sha256', $this->fingerprint() . wp_json_encode( $body ) );
		$cached = get_transient( $key );
		if ( ! $fresh && false !== $cached ) { return $cached; }
		$rows = array();
		$warnings = array();
		$offset = 0;
		do {
			$body['limit'] = '10000';
			$body['offset'] = (string) $offset;
			$result = $this->request( ':runReport', $body );
			if ( is_wp_error( $result ) ) { return $result; }
			if ( (int) ( $result['rowCount'] ?? 0 ) > 20000 ) { return new WP_Error( 'large_report', 'This report exceeds 20,000 rows. Select a shorter date range.' ); }
			$page = $result['rows'] ?? array();
			if ( empty( $page ) && $offset < (int) ( $result['rowCount'] ?? 0 ) ) { return new WP_Error( 'incomplete', 'Google returned an incomplete report. Retry with a shorter date range.' ); }
			$rows = array_merge( $rows, $page );
			$offset += count( $page );
			$meta = $result['metadata'] ?? array();
			if ( ! empty( $meta['subjectToThresholding'] ) ) { $warnings[] = 'Google may withhold rows due to privacy thresholds.'; }
			if ( ! empty( $meta['dataLossFromOtherRow'] ) ) { $warnings[] = 'Google combined some values into an (other) row.'; }
			if ( ! empty( $meta['samplingMetadatas'] ) ) { $warnings[] = 'Google returned sampled results.'; }
		} while ( $offset < (int) ( $result['rowCount'] ?? 0 ) );
		$output = array( 'rows' => $rows, 'warnings' => array_values( array_unique( $warnings ) ), 'timezone' => $meta['timeZone'] ?? '', 'fetched' => gmdate( 'c' ) );
		set_transient( $key, $output, HOUR_IN_SECONDS );
		return $output;
	}
}
