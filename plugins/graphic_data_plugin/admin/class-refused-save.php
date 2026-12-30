<?php
/**
 * Keeps what was entered in an edit form whose save was refused.
 *
 * @package Graphic_Data
 */

/**
 * The validator refuses a save with mistakes in it. WordPress then opens the
 * edit screen again, which has to show what was entered and not what is stored,
 * so that no work is lost. What was entered is kept for one person and one post,
 * and shown once.
 */
class Graphic_Data_Refused_Save {

	/** How long it is kept, in seconds: as long as the messages of the validator. */
	const EXPIRATION = 30;

	/** End of the name of the transient; the post type comes before it. */
	const KEY = '_refused_save';

	/**
	 * The post whose save is refused in this request.
	 *
	 * @var int
	 */
	private static $refused_id = 0;

	/**
	 * What the fields of the form that is being shown hold, or null for what is stored.
	 *
	 * @var array<string, string|array<mixed>>|null
	 */
	private $shown = null;

	/**
	 * Keep what was entered. The validator has checked the form's nonce.
	 *
	 * @param string                   $post_type The custom post type.
	 * @param int                      $post_id   The post ID.
	 * @param array<int|string, mixed> $fields The field configuration of the form.
	 * @return void
	 */
	public static function keep( $post_type, $post_id, $fields ) {
		self::$refused_id = $post_id;
		// Editors are cleaned as they are when saved; the other fields escape what they show.
		$sent = wp_unslash( $_POST ); // phpcs:ignore WordPress.Security.NonceVerification.Missing
		$kept = array( 'fields' => self::get_entered( $fields, $sent ) );
		if ( isset( $sent['post_title'] ) && is_string( $sent['post_title'] ) ) {
			$kept['title'] = $sent['post_title'];
		}
		// Transients are stored as they are: only post meta expects slashes.
		set_transient( self::get_key( $post_type, $post_id ), $kept, self::EXPIRATION );
	}

	/**
	 * What was entered in the fields of a form.
	 *
	 * @param array<int|string, mixed> $fields Field configuration.
	 * @param array<int|string, mixed> $sent   What the form sent.
	 * @return array<string, mixed> Values by field ID; those of a fieldset are in an array.
	 */
	private static function get_entered( $fields, $sent ) {
		$entered = array();
		foreach ( $fields as $field ) {
			if ( ! is_array( $field ) ) {
				continue;
			}
			$inner = isset( $field['fields'] ) && is_array( $field['fields'] ) ? $field['fields'] : array();
			if ( ! isset( $field['id'] ) ) {
				// A section of the form.
				$entered += self::get_entered( $inner, $sent );
				continue;
			}
			$value = isset( $sent[ $field['id'] ] ) ? $sent[ $field['id'] ] : null;
			if ( is_array( $value ) && $inner ) {
				$entered[ $field['id'] ] = self::get_entered( $inner, $value );
			} elseif ( is_string( $value ) ) {
				$entered[ $field['id'] ] = isset( $field['type'] ) && 'editor' === $field['type'] ? wp_kses_post( $value ) : $value;
			}
		}
		return $entered;
	}

	/**
	 * What was entered in the fields of a post whose save was refused, if its form is about to show it.
	 *
	 * @param string $post_type The custom post type.
	 * @param int    $post_id   The post ID.
	 * @return array<string, mixed> Values by field ID; empty if there is nothing to show.
	 */
	public static function get_fields( $post_type, $post_id ) {
		$kept = get_transient( self::get_key( $post_type, $post_id ) );
		return is_array( $kept ) && is_array( $kept['fields'] ) ? $kept['fields'] : array();
	}

	/**
	 * Forget what was entered.
	 *
	 * @param string $post_type The custom post type.
	 * @param int    $post_id   The post ID.
	 * @return void
	 */
	public static function forget( $post_type, $post_id ) {
		delete_transient( self::get_key( $post_type, $post_id ) );
	}

	/**
	 * Name of the transient of the current user and a post.
	 *
	 * @param string $post_type The custom post type.
	 * @param int    $post_id   The post ID.
	 * @return string
	 */
	private static function get_key( $post_type, $post_id ) {
		return ( new Graphic_Data_Utility() )->get_user_transient_key( $post_type . self::KEY, $post_id );
	}

	/**
	 * Keep the stored title when the save is refused: WordPress saves the title by itself.
	 * A new post has none yet, so that gets the title that was entered.
	 *
	 * @hooked wp_insert_post_data
	 *
	 * @param array<string, mixed>   $data    Slashed post data about to be stored.
	 * @param array{ID?: int|string} $postarr The post data that was passed to WordPress.
	 * @return array<string, mixed>
	 */
	public function keep_stored_title( $data, $postarr ) {
		$post_id = isset( $postarr['ID'] ) ? (int) $postarr['ID'] : 0;
		if ( ! $post_id || self::$refused_id !== $post_id ) {
			return $data;
		}
		$stored = get_post( $post_id );
		if ( $stored && 'auto-draft' !== $stored->post_status ) {
			$data['post_title'] = wp_slash( $stored->post_title );
		}
		return $data;
	}

	/**
	 * Show what was entered in the form that opens after a refused save, once.
	 *
	 * @hooked edit_form_top
	 *
	 * @param WP_Post $post The post being edited.
	 * @return void
	 */
	public function show( $post ) {
		$kept = get_transient( self::get_key( $post->post_type, $post->ID ) );
		if ( ! is_array( $kept ) ) {
			return;
		}
		self::forget( $post->post_type, $post->ID );
		$this->shown = $kept['fields'];
		if ( isset( $kept['title'] ) ) {
			$post->post_title = $kept['title'];
		}
	}

	/**
	 * Give the form what was entered in place of what is stored.
	 *
	 * @hooked exopite_sof_post_meta
	 *
	 * @param array<string, mixed> $meta All meta of the post, as get_post_meta() returns it: serialized, in an array for each key.
	 * @return array<string, mixed>
	 */
	public function replace_stored_fields( $meta ) {
		foreach ( (array) $this->shown as $name => $value ) {
			$meta[ $name ] = array( maybe_serialize( $value ) );
		}
		return $meta;
	}
}
