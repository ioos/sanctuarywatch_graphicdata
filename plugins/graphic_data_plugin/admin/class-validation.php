<?php

include_once plugin_dir_path( __DIR__ ) . 'admin/class-utility.php';
include_once plugin_dir_path( __DIR__ ) . 'admin/class-graphic-data-SVGValidator.php';

/**
 * Handles validation of custom post type fields before saving.
 *
 * This class provides comprehensive validation for all custom content types in the
 * Graphic Data plugin, including About, Scene, Modal, Figure, and Instance posts.
 * Each validation method checks required fields, validates URLs for syntax and
 * accessibility, and stores errors/warnings in transients for display after page reload.
 *
 * @since      1.0.0
 * @package    GraphicData_Plugin
 */
class Graphic_Data_Validation {

	/**
	 * Routes validation to the appropriate content type validator.
	 *
	 * Acts as a dispatcher that calls the specific validation method based on
	 * the content type being saved. Each content type has its own validation
	 * logic with specific field requirements and rules.
	 *
	 * @since 1.0.0
	 *
	 * @param string $validate_content_type The content type to validate.
	 *                                      Accepts 'about', 'scene', 'modal', 'figure', or 'instance'.
	 * @return bool True if validation passes, false if validation fails or content type is invalid.
	 */
	public function master_validate( $validate_content_type ) {
		// Messages of an earlier save must not be shown with those of this one.
		( new Graphic_Data_Utility() )->delete_post_messages( $validate_content_type, $this->get_submitted_post_id() );

		switch ( $validate_content_type ) {
			case 'about':
				return $this->validate_about();
				break;
			case 'scene':
				return $this->validate_scene();
				break;
			case 'modal':
				return $this->validate_modal();
				break;
			case 'figure':
				return $this->validate_figure();
				break;
			case 'instance':
				return $this->validate_instance();
				break;
			default:
				return false;
		}
	}

	/**
	 * Errors for an instance, scene or icon chosen in a form that the current
	 * user, an Author, is not assigned to. The form's menus only offer their own.
	 *
	 * @param string $post_type 'scene', 'modal' or 'figure'.
	 * @return string[]
	 */
	private function get_assignment_errors( $post_type ) {
		$labels = array(
			'scene_location' => 'Instance',
			'modal_location' => 'Instance',
			'location'       => 'Instance',
			'modal_scene'    => 'Scene',
			'figure_scene'   => 'Scene',
			'figure_modal'   => 'Icon',
		);
		// Each validator checks its form's nonce before calling this.
		$chosen = array_map( 'sanitize_text_field', array_filter( wp_unslash( array_intersect_key( $_POST, $labels ) ), 'is_string' ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
		$errors = array();
		foreach ( Graphic_Data_Custom_Capabilities::get_unassigned_fields( get_current_user_id(), $post_type, $chosen ) as $field ) {
			$errors[] = 'Instance' === $labels[ $field ]
				? 'The Instance field must be an Instance that you are assigned to.'
				: 'The ' . $labels[ $field ] . ' field must belong to an Instance that you are assigned to.';
		}
		return $errors;
	}

	/**
	 * ID of the post whose form was submitted.
	 *
	 * @return int
	 */
	private function get_submitted_post_id() {
		// Only names the messages shown after the save; each validator checks its form's nonce.
		return isset( $_POST['post_ID'] ) ? absint( $_POST['post_ID'] ) : 0; // phpcs:ignore WordPress.Security.NonceVerification.Missing
	}

	/**
	 * Validates a post of About custom post type before saving.
	 *
	 * Performs validation on a given About post, checking that required fields
	 * such as the central content main field and about box titles/content are filled.
	 * If validation fails, stores error messages and field values in transients
	 * for display after page reload.
	 *
	 * @since 1.0.0
	 *
	 * @global array $_POST Contains the submitted About post type field values.
	 * @return bool True if all validation passes and post can be saved, false otherwise.
	 *
	 * Transients set on validation failure:
	 * - 'about_errors': Array of error messages (30 second expiration)
	 * - 'about_post_status': Set to "post_error" (30 second expiration)
	 * - 'about_error_all_fields': Field configuration and submitted values (30 second expiration)
	 *
	 * Transient set on validation success:
	 * - 'about_post_status': Set to "post_good" (30 second expiration)
	 */
	public function validate_about() {
		$function_utilities = new Graphic_Data_Utility();

		$save_about_fields = true;
		$about_errors = [];
		$about_warnings = [];

		// Verify nonce first.
		if ( ! isset( $_POST['about_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['about_nonce'] ) ), 'save_about_fields' ) ) {
			wp_die( 'Security check failed for post of About custom post type.' );
		}

		if ( isset( $_POST['centralAbout']['aboutMain'] ) && '' === $_POST['centralAbout']['aboutMain'] ) {
			array_push( $about_errors, 'The "Central content: main" field cannot be left blank.' );
			$save_about_fields = false;
		}

		$number_about_boxes = isset( $_POST['numberAboutBoxes'] ) ? absint( wp_unslash( $_POST['numberAboutBoxes'] ) ) : 0;
		if ( $number_about_boxes > 0 ) {
			for ( $i = 1; $i <= $number_about_boxes; $i++ ) {

				if ( ( isset( $_POST[ 'aboutBox' . $i ], $_POST[ 'aboutBox' . $i ][ 'aboutBoxTitle' . $i ] ) && '' === sanitize_text_field( wp_unslash( $_POST[ 'aboutBox' . $i ][ 'aboutBoxTitle' . $i ] ) ) ) ||
					( isset( $_POST[ 'aboutBox' . $i ], $_POST[ 'aboutBox' . $i ][ 'aboutBoxMain' . $i ] ) && '' === sanitize_textarea_field( wp_unslash( $_POST[ 'aboutBox' . $i ][ 'aboutBoxMain' . $i ] ) ) ) ) {
					array_push( $about_errors, 'In About Box ' . $i . ' , the title and  "content: main" fields cannot be left blank.' );
					$save_about_fields = false;
				}
			}
		}

		if ( false == $save_about_fields ) {
			$function_utilities->fields_to_transient( 'about_errors', $about_errors, 30, $this->get_submitted_post_id() );
			$function_utilities->fields_to_transient( 'about_post_status', 'post_error', 30, $this->get_submitted_post_id() );

			// Instantiate the about class - we need this to get the current custom fields list for the content type.
			$about_class = new Graphic_Data_About();

			// Get the list of custom fields for the content type.
			$fields_config = $this->get_fields_config( 'about', $about_class );

			// save the fields to the transient.

			$function_utilities->fields_to_transient( 'about_error_all_fields', $fields_config, 30 );
		} else {
			$function_utilities->fields_to_transient( 'about_post_status', 'post_good', 30, $this->get_submitted_post_id() );
		}

		return $save_about_fields;
	}

	/**
	 * Associate an instance with a media attachment via post meta.
	 *
	 * Resolves the attachment post ID from a URL, stripping any WordPress-generated
	 * size suffix (e.g. `-300x200.jpg`) before the lookup so that scaled variants
	 * resolve to the original attachment. If the attachment exists and does not
	 * already have a `graphic_data_instance_id` value, the instance ID is written
	 * as post meta. Existing associations are left unchanged.
	 *
	 * @param string $image_url   Full URL of the image (may include a size suffix).
	 * @param int    $instance_id The instance post ID to associate with the attachment.
	 * @return void
	 */
	public function add_instance_id_to_media( $image_url, $instance_id ) {
		// Remove WP-generated size suffix before lookup.
		$root_image_url = preg_replace( '/-\d+x\d+(\.[a-z]+)$/i', '$1', $image_url );
		$tile_attachment_id = attachment_url_to_postid( $root_image_url );
		// Does attachment exist?
		if ( $tile_attachment_id ) {
			// If so, attach instance, if it isn't already attached.
			$instance_id_present = get_post_meta( $tile_attachment_id, 'graphic_data_instance_id', true );
			if ( empty( $instance_id_present ) ) {
				update_post_meta( $tile_attachment_id, 'graphic_data_instance_id', $instance_id );
			}
		}
	}

	/**
	 * Validates a post of Instance custom post type before saving.
	 *
	 * Performs comprehensive validation on a given Instance post. If the validation succeeds, the function
	 * returns true, allowing the post to be saved. If any validation checks fail, it returns false and sets
	 * several transients to store error messages, warnings, and field values for display after a page reload.
	 *
	 * @since 1.0.0
	 *
	 * @global array $_POST Contains the submitted Modal post type field values.
	 * @return bool True if all validation passes and post can be saved, false otherwise.
	 *
	 * Transients set on validation failure:
	 * - 'instance_errors': Array of error messages (30 second expiration)
	 * - 'instance_post_status': Set to "post_error" (30 second expiration)
	 * - 'instance_error_all_fields': Field configuration and submitted values (30 second expiration)
	 *
	 * Transient set on validation success:
	 * - 'modal_post_status': Set to "post_good" (30 second expiration)
	 *
	 * Transient potentially set on either validation failure or success:
	 * - 'instance_warnings': Array of error messages (30 second expiration)
	 */
	public function validate_instance() {

		$function_utilities = new Graphic_Data_Utility();
		$save_instance_fields = true;

		$instance_errors = [];
		$instance_warnings = [];

		// First, verify nonce.
		if ( ! isset( $_POST['instance_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['instance_nonce'] ) ), 'save_instance_fields' ) ) {
			wp_die( 'Security check failed for post of Instance custom post type.' );
		}

		// Check instance title.
		$instance_title = isset( $_POST['post_title'] )
			? sanitize_text_field( wp_unslash( $_POST['post_title'] ) )
			: '';
		if ( '' === $instance_title ) {
			array_push( $instance_errors, 'There is no instance title.' );
			$save_instance_fields = false;
		}

		$instance_short_title = isset( $_POST['instance_short_title'] ) ? sanitize_text_field( wp_unslash( $_POST['instance_short_title'] ) ) : '';
		if ( '' === $instance_short_title ) {
			array_push( $instance_errors, 'The short title field cannot be left blank.' );
			$save_instance_fields = false;
		}

		if ( isset( $_POST['instance_slug'] ) && '' == $_POST['instance_slug'] ) {
			array_push( $instance_errors, 'The URL component field cannot be left blank.' );
			$save_instance_fields = false;
		}

		if ( isset( $_POST['instance_overview_scene'] ) && '' == $_POST['instance_overview_scene'] ) {
			array_push( $instance_warnings, 'No overview scene is set. This will cause several issues with the display of the instance until it is corrected.' );
		}

		if ( ! isset( $_SERVER['DOCUMENT_ROOT'] ) ) {
			array_push( $instance_errors, "Server error: the array key SERVER['DOCUMENT_ROOT'] does not exist." );
			$save_instance_fields = false;
		}

		if ( isset( $_POST['instance_tile'] ) && '' == $_POST['instance_tile'] ) {
			array_push( $instance_warnings, 'No tile image is set. This will cause an issue with the display of the front page of the site until it is corrected.' );
		} elseif ( isset( $_SERVER['DOCUMENT_ROOT'] ) ) {
			$image_path = sanitize_text_field( wp_unslash( $_SERVER['DOCUMENT_ROOT'] ) ) . wp_make_link_relative( esc_url_raw( wp_unslash( $_POST['instance_tile'] ) ) );
			if ( ! file_exists( $image_path ) ) {
				array_push( $instance_errors, "The image specified by the 'Tile image' field does not exist." );
				$save_instance_fields = false;
			} else {
				// Check file type based on content.
				$file_info = finfo_open( FILEINFO_MIME_TYPE );
				$mime_type = finfo_file( $file_info, $image_path );
				finfo_close( $file_info );

				// Return false for SVG and other vector formats.
				// PHP before 8.0 calls some SVG files image/svg.
				if ( in_array( $mime_type, array( 'image/svg+xml', 'image/svg' ), true ) ) {
					array_push( $instance_errors, "The image specified by the 'Tile image' field has a SVG format. Only pixel-based formats like jpeg or png are allowed." );
					$save_instance_fields = false;
				} else {
					$image_size = getimagesize( $image_path );
					if ( $image_size ) {
						$width = $image_size[0];
						$height = $image_size[1];

						if ( empty( $width ) || 0 == $width || empty( $height ) || 0 == $height ) {
							array_push( $instance_errors, "The image specified by the 'Tile image' field has an unreadable height or width." );
							$save_instance_fields = false;
						} else if ( $width / 1.25 != $height ) {
							array_push( $instance_errors, "The image specified by the 'Tile image' field does not have the correct aspect ratio. The image must be exactly 25% wider than it is tall." );
							$save_instance_fields = false;
						} else if ( $width < 250 ) {
							array_push( $instance_errors, "The image specified by the 'Tile image' field is too small. The image must be, at the minimum, 250 pixels wide by 200 pixels tall." );
							$save_instance_fields = false;
						} else if ( $width > 1000 ) {
							array_push( $instance_errors, "The image specified by the 'Tile image' field is too big. The image must be, at the maximum, 1000 pixels wide by 800 pixels tall." );
							$save_instance_fields = false;
						} else if ( ! empty( $_POST['post_ID'] ) ) {
							// Attach instance id to tile as post meta.
							$this->add_instance_id_to_media( esc_url_raw( wp_unslash( $_POST['instance_tile'] ) ), absint( $_POST['post_ID'] ) );
						}
					}
				}
			}
		}

		if ( isset( $_POST['instance_legacy_content'] ) && 'yes' == $_POST['instance_legacy_content'] ) {
			$instance_legacy_content_url = isset( $_POST['instance_legacy_content_url'] )
				? sanitize_url( wp_unslash( $_POST['instance_legacy_content_url'] ) )
				: '';
			if ( '' == $instance_legacy_content_url ) {
				array_push( $instance_errors, "If Legacy content is set to 'yes', then the Legacy content URL field cannot be left blank." );
				$save_instance_fields = false;
			} elseif ( $this->url_check( $instance_legacy_content_url ) == false ) {
					$save_instance_fields = false;
					array_push( $instance_errors, 'The Legacy content URL is not valid' );
			} else {
				$url_http_code = $this->check_url_is_accessible( $instance_legacy_content_url );
				if ( 200 != $url_http_code ) {
					array_push( $instance_warnings, "The 'Legacy content URL' field cannot be accessed. This may be because there is something wrong with that URL. Alternatively, the automatic process used to check URL's might have been blocked in this case." );
				}
			}
		}

		$instance_footer_column_number = isset( $_POST['instance_footer_columns'] )
			? absint( wp_unslash( $_POST['instance_footer_columns'] ) )
			: 0;

		for ( $i = 1; $i <= $instance_footer_column_number; $i++ ) {
			$footer_column = isset( $_POST[ 'instance_footer_column' . $i ] )
				? array_map( 'wp_kses_post', wp_unslash( $_POST[ 'instance_footer_column' . $i ] ) )
				: '';
			if ( '' == $footer_column[ 'instance_footer_column_title' . $i ] || '' == $footer_column[ 'instance_footer_column_content' . $i ] ) {
				$save_instance_fields = false;
				array_push( $instance_errors, 'The Header and Content fields in Footer column ' . $i . ' cannot be blank.' );
			}
		}

		if ( ! empty( $instance_warnings ) ) {
			$function_utilities->fields_to_transient( 'instance_warnings', $instance_warnings, 30, $this->get_submitted_post_id() );
		}
		if ( false == $save_instance_fields ) {
			$function_utilities->fields_to_transient( 'instance_errors', $instance_errors, 30, $this->get_submitted_post_id() );
			$function_utilities->fields_to_transient( 'instance_post_status', 'post_error', 30, $this->get_submitted_post_id() );

			// Instantiate the modal class - we need this to get the current custom fields list for the content type.
			$instance_class = new Graphic_Data_Instance();

			// Get the list of custom fields for the content type.
			$fields_config = $this->get_fields_config( 'instance', $instance_class );

			// save the fields to the transient.
			$function_utilities->fields_to_transient( 'instance_error_all_fields', $fields_config, 30 );
		} else {
			$function_utilities->fields_to_transient( 'instance_post_status', 'post_good', 30, $this->get_submitted_post_id() );
		}
		return $save_instance_fields;
	}

	/**
	 * Validates a post of Figure custom post type before saving.
	 *
	 * Performs comprehensive validation on a given Figure post. If the validation succeeds, the function
	 * returns true, allowing the post to be saved. If any validation checks fail, it returns false and sets
	 * several transients to store error messages, warnings, and field values for display after a page reload.
	 *
	 * @since 1.0.0
	 *
	 * @global array $_POST Contains the submitted Figure post type field values.
	 * @return bool True if all validation passes and post can be saved, false otherwise.
	 *
	 * Transients set on validation failure:
	 * - 'figure_errors': Array of error messages (30 second expiration)
	 * - 'figure_post_status': Set to "post_error" (30 second expiration)
	 * - 'figure_error_all_fields': Field configuration and submitted values (30 second expiration)
	 *
	 * Transient set on validation success:
	 * - 'figure_post_status': Set to "post_good" (30 second expiration)
	 *
	 * Transient potentially set on either validation failure or success:
	 * - 'figure_warnings': Array of error messages (30 second expiration)
	 */
	public function validate_figure() {

		$function_utilities = new Graphic_Data_Utility();
		$save_figure_fields = true;

		$figure_errors = [];
		$figure_warnings = [];

		// First, verify nonce.
		if ( ! isset( $_POST['figure_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['figure_nonce'] ) ), 'save_figure_fields' ) ) {
			wp_die( 'Security check failed for post of Figure custom post type.' );
		}

		// Check figure title.
		$figure_title = isset( $_POST['post_title'] )
			? sanitize_text_field( wp_unslash( $_POST['post_title'] ) )
			: '';
		if ( '' === $figure_title ) {
			array_push( $figure_errors, 'There is no figure title.' );
			$save_figure_fields = false;
		}

		$assignment_errors = $this->get_assignment_errors( 'figure' );
		if ( $assignment_errors ) {
			$figure_errors      = array_merge( $figure_errors, $assignment_errors );
			$save_figure_fields = false;
		}

		if ( isset( $_POST['location'] ) && ' ' == $_POST['location'] ) {
			array_push( $figure_errors, 'The Instance field cannot be left blank.' );
			$save_figure_fields = false;
		}

		if ( isset( $_POST['figure_scene'] ) && '' == $_POST['figure_scene'] ) {
			array_push( $figure_errors, 'The Scene field cannot be left blank.' );
			$save_figure_fields = false;
		}

		if ( isset( $_POST['figure_modal'] ) && '' == $_POST['figure_modal'] ) {
			array_push( $figure_errors, 'The Icon field cannot be left blank.' );
			$save_figure_fields = false;
		}

		if ( isset( $_POST['figure_tab'] ) && '' == $_POST['figure_tab'] ) {
			array_push( $figure_errors, 'The Tab field cannot be left blank.' );
			$save_figure_fields = false;
		}

		if ( isset( $_POST['figure_path'] ) && 'Internal' == $_POST['figure_path'] && isset( $_POST['figure_image'] ) && '' == $_POST['figure_image'] ) {
			array_push( $figure_errors, "If the Figure Type is set to 'Internal image', then the 'Figure image' field cannot be left blank." );
			$save_figure_fields = false;
		}

		if ( isset( $_POST['figure_path'] ) && 'Internal' == $_POST['figure_path'] && isset( $_POST['figure_image'] ) && '' != $_POST['figure_image'] ) {
			if ( isset( $_POST['location'] ) && ' ' != $_POST['location'] ) {
				$this->add_instance_id_to_media( esc_url_raw( wp_unslash( $_POST['figure_image'] ) ), absint( $_POST['location'] ) );
			}
		}

		if ( 'External' == $_POST['figure_path'] ) {
			$figure_external_url = isset( $_POST['figure_external_url'] )
				? sanitize_url( wp_unslash( $_POST['figure_external_url'] ) )
				: '';

			if ( '' == $figure_external_url ) {
				$save_figure_fields = false;
				array_push( $figure_errors, "If the Figure Type is set to 'External image', then the External URL field cannot be left blank." );
			} elseif ( $this->url_check( $figure_external_url ) == false ) {
					$save_figure_fields = false;
					array_push( $figure_errors, 'The External URL is not a valid URL.' );
			} else {
				$url_http_code = $this->check_url_is_accessible( $figure_external_url );
				if ( 200 != $url_http_code ) {
					array_push( $figure_warnings, "The 'External URL' field cannot be accessed. This may be because there is something wrong with that URL. Alternatively, the automatic process used to check URL's might have been blocked in this case." );
				}
			}
		}

		if ( isset( $_POST['figure_path'] ) && 'External' == $_POST['figure_path'] && isset( $_POST['figure_external_alt'] ) && '' == $_POST['figure_external_alt'] ) {
			array_push( $figure_errors, "If the Figure Type is set to 'External image', then the 'Alt text for external image' field cannot be left blank." );
			$save_figure_fields = false;
		}

		$field_types = array( 'figure_science_', 'figure_data_' );
		$error_notice_name = [];
		$error_notice_name['figure_science_'] = 'Monitoring program';
		$error_notice_name['figure_data_'] = 'Data';

		foreach ( $field_types as $field_type ) {
			$form_fieldset = $field_type . 'info';
			$field_couplet = isset( $_POST[ $form_fieldset ] )
				? array_map( 'sanitize_text_field', wp_unslash( $_POST[ $form_fieldset ] ) )
				: array();

			$field_text = $field_type . 'link_text';
			$field_url = $field_type . 'link_url';
			if ( '' != $field_couplet[ $field_url ] || '' != $field_couplet[ $field_text ] ) {
				if ( '' == $field_couplet[ $field_url ] || '' == $field_couplet[ $field_text ] ) {
					$save_figure_fields = false;
					array_push( $figure_errors, 'The URL or Text is blank for the ' . $error_notice_name[ $field_type ] . ' link.' );
				}
				if ( '' != $field_couplet[ $field_url ] ) {
					if ( $this->url_check( $field_couplet[ $field_url ] ) == false ) {
						$save_figure_fields = false;
						array_push( $figure_errors, 'The URL for the ' . $error_notice_name[ $field_type ] . ' link is not valid' );
					} else {
						$url_http_code = $this->check_url_is_accessible( $field_couplet[ $field_url ] );
						if ( 200 != $url_http_code ) {
							array_push( $figure_warnings, 'The URL for the ' . $error_notice_name[ $field_type ] . " link cannot be accessed. This may be because there is something wrong with that URL. Alternatively, the automatic process used to check URL's might have been blocked in this case." );
						}
					}
				}
			}
		}

		if ( ! empty( $figure_warnings ) ) {
			$function_utilities->fields_to_transient( 'figure_warnings', $figure_warnings, 30, $this->get_submitted_post_id() );
		}
		if ( false == $save_figure_fields ) {
			$function_utilities->fields_to_transient( 'figure_errors', $figure_errors, 30, $this->get_submitted_post_id() );
			$function_utilities->fields_to_transient( 'figure_post_status', 'post_error', 30, $this->get_submitted_post_id() );

			// Instantiate the figure class - we need this to get the current custom fields list for the content type.
			$figure_class = new Graphic_Data_Figure();

			// Get the list of custom fields for the content type.
			$fields_config = $this->get_fields_config( 'figure', $figure_class );

			// save the fields to the transient.
			$function_utilities->fields_to_transient( 'figure_error_all_fields', $fields_config, 30 );
		} else {
			$function_utilities->fields_to_transient( 'figure_post_status', 'post_good', 30, $this->get_submitted_post_id() );
		}
		return $save_figure_fields;
	}

	/**
	 * Validates a post of Modal custom post type before saving.
	 *
	 * Performs comprehensive validation on a given Modal post. If the validation succeeds, the function
	 * returns true, allowing the post to be saved. If any validation checks fail, it returns false and sets
	 * several transients to store error messages, warnings, and field values for display after a page reload.
	 *
	 * @since 1.0.0
	 *
	 * @global array $_POST Contains the submitted Modal post type field values.
	 * @return bool True if all validation passes and post can be saved, false otherwise.
	 *
	 * Transients set on new modal post:
	 * - 'modal_new_post': Set to "true"  (30 second expiration)
	 *
	 * Transients set on validation failure:
	 * - 'modal_errors': Array of error messages (30 second expiration)
	 * - 'modal_post_status': Set to "post_error" (30 second expiration)
	 * - 'modal_error_all_fields': Field configuration and submitted values (30 second expiration)
	 *
	 * Transient set on validation success:
	 * - 'modal_post_status': Set to "post_good" (30 second expiration)
	 *
	 * Transient potentially set on either validation failure or success:
	 * - 'modal_warnings': Array of error messages (30 second expiration)
	 */
	public function validate_modal() {

		$function_utilities = new Graphic_Data_Utility();
		$save_modal_fields = true;

		$modal_errors = [];
		$modal_warnings = [];

		// Verify nonce first.
		if ( ! isset( $_POST['modal_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['modal_nonce'] ) ), 'save_modal_fields' ) ) {
			wp_die( 'Security check failed for post of Modal custom post type.' );
		}

		// Check modal title for potential errors.
		$modal_title = isset( $_POST['post_title'] )
			? sanitize_text_field( wp_unslash( $_POST['post_title'] ) )
			: '';

		if ( '' == $modal_title || ' ' == $modal_title ) {
			array_push( $modal_errors, 'There is no modal title.' );
			$save_modal_fields = false;
		} else {
			$words = explode( ' ', $modal_title );
			foreach ( $words as $word ) {
				// Remove any punctuation for accurate word length.
				$clean_word = preg_replace( '/[^\p{L}\p{N}]/u', '', $word );
				if ( strlen( $clean_word ) > 14 ) {
					array_push( $modal_warnings, "The word '" . $clean_word . "' in the modal title is longer than 14 characters, which may cause issues in mobile view." );
				}
			}
		}

		// Report warning if total title length exceeds 70 characters.
		$string_length = strlen( $modal_title );
		if ( $string_length > 70 ) {
			array_push( $modal_warnings, "The title length is {$string_length} characters long, which exceeds the 70 character limit recommendation for proper layout." );
		}

		$assignment_errors = $this->get_assignment_errors( 'modal' );
		if ( $assignment_errors ) {
			$modal_errors      = array_merge( $modal_errors, $assignment_errors );
			$save_modal_fields = false;
		}

		if ( ! isset( $_POST['modal_location'] ) || ' ' == $_POST['modal_location'] || '' == $_POST['modal_location'] ) {
			array_push( $modal_errors, 'The Instance field cannot be left blank.' );
			$save_modal_fields = false;
		}

		if ( ! isset( $_POST['modal_scene'] ) || ' ' == $_POST['modal_scene'] || '' == $_POST['modal_scene'] ) {
			array_push( $modal_errors, 'The Scene field cannot be left blank.' );
			$save_modal_fields = false;
		}

		if ( ! isset( $_POST['modal_icons'] ) || ' ' == $_POST['modal_icons'] || '' == $_POST['modal_icons'] ) {
			array_push( $modal_errors, 'The Icons field cannot be left blank.' );
			$save_modal_fields = false;
		}

		if ( ' ' != $_POST['modal_scene'] && '' != $_POST['modal_icons'] ) {
			// Icon IDs are the text IDs of elements in the scene's infographic, such as "Code-Block".
			$icon_id = sanitize_text_field( wp_unslash( $_POST['modal_icons'] ) );
			$scene_id = absint( wp_unslash( $_POST['modal_scene'] ) );

			$args = array(
				'post_type'      => 'modal',       // Specify the custom post type.
				'posts_per_page' => -1,          // Ensure we count all matching posts, not just the first page.
				'fields'         => 'ids',         // More efficient: Only retrieve post IDs, not full post objects.
				'meta_query'     => array(
					'relation' => 'AND', // Both conditions must be true.
					array(
						'key'     => 'modal_icons', // First custom field key.
						'value'   => $icon_id,      // Value to match for modal_icons.
						'compare' => '=',           // Exact match comparison.
					),
					array(
						'key'     => 'modal_scene', // Second custom field key.
						'value'   => $scene_id,     // Value to match for modal_scene.
						'compare' => '=',           // Exact match comparison.
						'type'    => 'NUMERIC',     // Treat the value as a number.
					),
				),
				// Performance optimizations for counting.
				'no_found_rows'          => false, // We *need* found_rows to get the count.
				'cache_results'          => false, // Disable caching.
				'update_post_meta_cache' => false, // Don't need post meta cache for counting IDs.
				'update_post_term_cache' => false, // Don't need term cache for counting IDs.
			);

			// Create a new WP_Query instance.
			$query = new WP_Query( $args );

			// Get the total number of posts found by the query.
			$record_count = $query->found_posts;
			if ( $record_count > 1 ) {
				array_push( $modal_warnings, 'This icon has already been claimed by one or more other modals.' );
			} else if ( 1 == $record_count ) {
				$saved_id = $query->posts[0];
				if ( isset( $_POST['post_ID'] ) && $saved_id != $_POST['post_ID'] ) {
					array_push( $modal_warnings, 'This icon has already been claimed by one or more other modals.' );
				}
			}
		}

		// If the associated scene contains sections, force the use of sections with this modal.
		if ( '' != $_POST['modal_scene'] ) {
			$scene_id = intval( $_POST['modal_scene'] );
			$scene_toc_style = get_post_meta( $scene_id, 'scene_toc_style', true );
			$scene_section_number = get_post_meta( $scene_id, 'scene_section_number', true );
			if ( 'list' != $scene_toc_style && 0 != $scene_section_number ) {
				if ( ! isset( $_POST['icon_toc_section'] ) || ( isset( $_POST['icon_toc_section'] ) && '' == $_POST['icon_toc_section'] ) ) {
					array_push( $modal_errors, 'The Icon Section field cannot be left blank.' );
					$save_modal_fields = false;
				}
			}
		}

		// Based upon the value of the icon action field (that's the title, but the actual name is icon function), do some error checking.
		if ( ! isset( $_POST['icon_function'] ) ) {
			$save_modal_fields = false;
			array_push( $modal_errors, 'The Icon Function field can not be left blank.' );
		} else {
			$modal_icon_function = sanitize_text_field( wp_unslash( $_POST['icon_function'] ) );
			switch ( $modal_icon_function ) {
				case 'External URL':
					$icon_external_url = isset( $_POST['icon_external_url'] )
						? sanitize_url( wp_unslash( $_POST['icon_external_url'] ) )
						: '';

					if ( '' == $icon_external_url ) {
						$save_modal_fields = false;
						array_push( $modal_errors, 'The Icon External URL field is blank.' );
					} elseif ( $this->url_check( $icon_external_url ) == false ) {
							$save_modal_fields = false;
							array_push( $modal_errors, 'The Icon External URL is not valid' );
					} else {
						$url_http_code = $this->check_url_is_accessible( $icon_external_url );
						if ( 200 != $url_http_code ) {
							array_push( $modal_warnings, "The 'Icon External URL' field cannot be accessed. This may be because there is something wrong with that URL. Alternatively, the automatic process used to check URL's might have been blocked in this case." );
						}
					}
					break;
				case 'Modal':
					if ( ! isset( $_POST['modal_tab_number'] ) ) {
						$save_modal_fields = false;
						array_push( $modal_errors, 'The Modal tab number field can not be left blank.' );
					} else {
						$modal_tab_number = absint( wp_unslash( $_POST['modal_tab_number'] ) );
						if ( 0 == $modal_tab_number ) {
							$save_modal_fields = false;
							array_push( $modal_errors, 'There must be at least one modal tab if the Icon Action is set to Modal' );
						} else {
							for ( $i = 1; $i <= $modal_tab_number; $i++ ) {
								$tab_title = isset( $_POST[ 'modal_tab_title' . $i ] )
									? sanitize_text_field( wp_unslash( $_POST[ 'modal_tab_title' . $i ] ) )
									: '';
								if ( empty( $tab_title ) || is_null( $tab_title ) || '' == $tab_title ) {
									$save_modal_fields = false;
									array_push( $modal_errors, 'The Modal Tab Title ' . $i . ' is blank.' );
								}
							}
						}
					}
					break;
				case 'Scene':
					$icon_scene_out = isset( $_POST['icon_scene_out'] )
						? sanitize_text_field( wp_unslash( $_POST['icon_scene_out'] ) )
						: '';

					if ( '' == $icon_scene_out ) {
						$save_modal_fields = false;
						array_push( $modal_errors, 'The Icon Scene Out field is blank.' );
					}
					break;
				case 'Page':
					$icon_page_out = isset( $_POST['icon_page_out'] )
						? sanitize_text_field( wp_unslash( $_POST['icon_page_out'] ) )
						: '';

					if ( '' == $icon_page_out ) {
						$save_modal_fields = false;
						array_push( $modal_errors, 'The Icon Page Out field is blank.' );
					}
					break;
			}
		}

		$field_types = array( 'info', 'photo' );

		foreach ( $field_types as $field_type ) {

			if ( 'info' == $field_type ) {
				$field_max = isset( $_POST['modal_info_entries'] )
					? intval( $_POST['modal_info_entries'] ) + 1
					: 1;

			} else {
				$field_max = isset( $_POST['modal_photo_entries'] )
					? intval( $_POST['modal_photo_entries'] ) + 1
					: 1;
			}

			for ( $i = 1; $i < $field_max; $i++ ) {
				$form_fieldset = 'modal_' . $field_type . $i;
				$field_couplet = isset( $_POST[ $form_fieldset ] )
					? array_map( 'sanitize_text_field', wp_unslash( $_POST[ $form_fieldset ] ) )
					: array();
				$field_text = 'modal_' . $field_type . '_text' . $i;
				$field_url = 'modal_' . $field_type . '_url' . $i;
				$field_photo_internal = 'modal_photo_internal' . $i;

				if ( '' == $field_couplet[ $field_url ] && '' == $field_couplet[ $field_text ] ) {
					$save_modal_fields = false;
					array_push( $modal_errors, 'The Modal ' . ucfirst( $field_type ) . ' Link ' . $i . ' is blank.' );
				} elseif ( '' != $field_couplet[ $field_url ] || '' != $field_couplet[ $field_text ] ) {
					if ( ( 'info' == $field_type && ( '' == $field_couplet[ $field_url ] || '' == $field_couplet[ $field_text ] ) ) || ( 'photo' == $field_type && ( ( '' == $field_couplet[ $field_url ] && '' == $field_couplet[ $field_photo_internal ] ) || '' == $field_couplet[ $field_text ] ) ) ) {
						$save_modal_fields = false;
						array_push( $modal_errors, 'Error in Modal ' . ucfirst( $field_type ) . ' Link ' . $i );
					}

					if ( 'photo' == $field_type && '' != $field_couplet[ $field_photo_internal ] ) {
						if ( isset( $_POST['modal_location'] ) && ' ' != $_POST['modal_location'] ) {
							$this->add_instance_id_to_media( $field_couplet[ $field_photo_internal ], absint( $_POST['modal_location'] ) );
						}
					}

					if ( '' != $field_couplet[ $field_url ] ) {
						if ( $this->url_check( $field_couplet[ $field_url ] ) == false ) {
							$save_modal_fields = false;
							array_push( $modal_errors, 'The URL for Modal ' . ucfirst( $field_type ) . ' Link ' . $i . ' is not valid' );
						} else {
							$url_http_code = $this->check_url_is_accessible( $field_couplet[ $field_url ] );
							if ( 200 != $url_http_code ) {
								array_push( $modal_warnings, 'The URL for Modal ' . ucfirst( $field_type ) . ' Link ' . $i . " cannot be accessed. This may be because there is something wrong with that URL. Alternatively, the automatic process used to check URL's might have been blocked in this case." );
							}
						}
					}
				}
			}
		}

		if ( ! empty( $modal_warnings ) ) {
			$function_utilities->fields_to_transient( 'modal_warnings', $modal_warnings, 30, $this->get_submitted_post_id() );
		}
		if ( false == $save_modal_fields ) {
			$function_utilities->fields_to_transient( 'modal_errors', $modal_errors, 30, $this->get_submitted_post_id() );
			$function_utilities->fields_to_transient( 'modal_post_status', 'post_error', 30, $this->get_submitted_post_id() );

			// Instantiate the modal class - we need this to get the current custom fields list for the content type.
			$modal_class = new Graphic_Data_Modal();

			// Get the custom fields list for the content type.
			$fields_config = $this->get_fields_config( 'modal', $modal_class );

			// save the fields to the transient.
			$function_utilities->fields_to_transient( 'modal_error_all_fields', $fields_config, 30 );

		} else {
			$function_utilities->fields_to_transient( 'modal_post_status', 'post_good', 30, $this->get_submitted_post_id() );
		}

		if ( isset( $_POST['_wp_http_referer'] ) ) {
			$http_referer = sanitize_url( wp_unslash( $_POST['_wp_http_referer'] ) );
			if ( str_contains( $http_referer, 'post-new.php' ) ) {
				$function_utilities->fields_to_transient( 'modal_post_new', 'true', 30 );
			}
		}
		return $save_modal_fields;
	}

	/**
	 * Validates a post of Scene custom post type before saving.
	 *
	 * Performs comprehensive validation on a given Scene post. If the validation succeeds, the function
	 * returns true, allowing the post to be saved. If any validation checks fail, it returns false and sets
	 * several transients to store error messages, warnings, and field values for display after a page reload.
	 *
	 * @since 1.0.0
	 *
	 * @global array $_POST Contains the submitted Scene post type field values.
	 * @return bool True if all validation passes and post can be saved, false otherwise.
	 *
	 * Transients set on validation failure:
	 * - 'scene_errors': Array of error messages (30 second expiration)
	 * - 'scene_warnings': Array of warning messages (30 second expiration)
	 * - 'scene_post_status': Set to "post_error" (30 second expiration)
	 * - 'scene_error_all_fields': Field configuration and submitted values (30 second expiration)
	 *
	 * Transient set on validation success:
	 * - 'scene_post_status': Set to "post_good" (30 second expiration)
	 *
	 * Transient potentially set on either validation failure or success:
	 * - 'scene_warnings': Array of error messages (30 second expiration)
	 */
	public function validate_scene() {
		$function_utilities = new Graphic_Data_Utility();
		$save_scene_fields = true;

		$scene_errors = [];
		$scene_warnings = [];

		// Verify nonce first.
		if ( ! isset( $_POST['scene_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['scene_nonce'] ) ), 'save_scene_fields' ) ) {
			wp_die( 'Security check failed for post of Scene custom post type.' );
		}

		// Check scene title.
		$scene_title = isset( $_POST['post_title'] )
			? sanitize_text_field( wp_unslash( $_POST['post_title'] ) )
			: '';
		if ( '' === $scene_title ) {
			array_push( $scene_errors, 'There is no scene title.' );
			$save_scene_fields = false;
		}

		$assignment_errors = $this->get_assignment_errors( 'scene' );
		if ( $assignment_errors ) {
			$scene_errors      = array_merge( $scene_errors, $assignment_errors );
			$save_scene_fields = false;
		}

		if ( ! isset( $_POST['scene_location'] ) || ( isset( $_POST['scene_location'] ) && ' ' == $_POST['scene_location'] ) ) {
			array_push( $scene_errors, 'The Instance field cannot be left blank.' );
			$save_scene_fields = false;
		}

		$scene_infographic = isset( $_POST['scene_infographic'] )
			? sanitize_url( wp_unslash( $_POST['scene_infographic'] ) )
			: '';

		if ( is_null( $scene_infographic ) || '' == $scene_infographic ) {
			array_push( $scene_errors, 'The Infographic field cannot be left blank.' );
			$save_scene_fields = false;
		} else {
			$content_path = $function_utilities->site_url_to_filesystem_path( $scene_infographic );

			if ( null === $content_path ) {
				array_push( $scene_errors, 'The Infographic URL does not appear to reference a file on this site.' );
				$save_scene_fields = false;
			} else {
				$infographic_svg_validate = new Graphic_Data_SVG_Validator();
				$svg_analyze = $infographic_svg_validate->validate_svg_file( $content_path );

				if ( false == $svg_analyze['valid'] ) {
					array_push( $scene_errors, $svg_analyze['error'] );
					$save_scene_fields = false;
				} else if ( isset( $_POST['scene_location'] ) && ' ' != $_POST['scene_location'] ) {
					$this->add_instance_id_to_media( $scene_infographic, absint( $_POST['scene_location'] ) );
				}
			}
		}

		if ( isset( $_POST['scene_toc_style'] ) && 'list' != $_POST['scene_toc_style'] && isset( $_POST['scene_section_number'] ) && '0' == $_POST['scene_section_number'] ) {
			array_push( $scene_errors, "If the field 'Table of contents style' is not set to List, then the 'Number of scene sections' field must be greater than 0." );
			$save_scene_fields = false;
		}

		if ( 'list' != $_POST['scene_toc_style'] && '0' != $_POST['scene_section_number'] ) {
			$section_number = intval( $_POST['scene_section_number'] );
			for ( $q = 1; $q <= $section_number; $q++ ) {
				if ( ! isset( $_POST[ 'scene_section' . $q ][ 'scene_section_title' . $q ] ) || ( isset( $_POST[ 'scene_section' . $q ][ 'scene_section_title' . $q ] ) && '' == $_POST[ 'scene_section' . $q ][ 'scene_section_title' . $q ] ) ) {
					array_push( $scene_errors, 'Scene section title ' . $q . ' is blank.' );
					$save_scene_fields = false;
				}
			}
		}

		$field_types = array( 'info', 'photo' );

		foreach ( $field_types as $field_type ) {
			if ( 'info' == $field_type ) {
				$field_max = isset( $_POST['scene_info_entries'] )
					? intval( $_POST['scene_info_entries'] ) + 1
					: 1;
			} else {
				$field_max = isset( $_POST['scene_photo_entries'] )
					? intval( $_POST['scene_photo_entries'] ) + 1
					: 1;
			}
			for ( $i = 1; $i < $field_max; $i++ ) {
				$form_fieldset = 'scene_' . $field_type . $i;
				$field_couplet = isset( $_POST[ $form_fieldset ] )
					? array_map( 'sanitize_text_field', wp_unslash( $_POST[ $form_fieldset ] ) )
					: array();
				$field_text = 'scene_' . $field_type . '_text' . $i;
				$field_url = 'scene_' . $field_type . '_url' . $i;
				$field_photo_internal = 'scene_photo_internal' . $i;
				if ( '' == $field_couplet[ $field_url ] && '' == $field_couplet[ $field_text ] ) {
					$save_scene_fields = false;
					array_push( $scene_errors, 'The Scene ' . ucfirst( $field_type ) . ' Link ' . $i . ' is blank.' );
				} else {
					if ( ( 'info' === $field_type && ( '' === $field_couplet[ $field_url ] || '' === $field_couplet[ $field_text ] ) ) || ( 'photo' === $field_type && ( ( '' === $field_couplet[ $field_url ] && '' === $field_couplet[ $field_photo_internal ] ) || '' === $field_couplet[ $field_text ] ) ) ) {
						$save_scene_fields = false;
						array_push( $scene_errors, 'Error in Scene ' . ucfirst( $field_type ) . ' Link ' . $i );
					}
					if ( 'photo' == $field_type && '' != $field_couplet[ $field_photo_internal ] ) {
						if ( isset( $_POST['scene_location'] ) && ' ' != $_POST['scene_location'] ) {
							$this->add_instance_id_to_media( $field_couplet[ $field_photo_internal ], absint( $_POST['scene_location'] ) );
						}
					}
					if ( '' != $field_couplet[ $field_url ] ) {
						if ( $this->url_check( $field_couplet[ $field_url ] ) == false ) {
							$save_scene_fields = false;
							array_push( $scene_errors, 'The URL for Scene ' . ucfirst( $field_type ) . ' Link ' . $i . ' is not valid' );
						} else {
							$url_http_code = $this->check_url_is_accessible( $field_couplet[ $field_url ] );
							if ( 200 != $url_http_code ) {
								array_push( $scene_warnings, 'The URL for Scene ' . ucfirst( $field_type ) . ' Link ' . $i . ' cannot be accessed' );
							}
						}
					}
				}
			}
		}
		if ( ! empty( $scene_warnings ) ) {
			$function_utilities->fields_to_transient( 'scene_warnings', $scene_warnings, 30, $this->get_submitted_post_id() );
		}
		if ( false == $save_scene_fields ) {
			$function_utilities->fields_to_transient( 'scene_errors', $scene_errors, 30, $this->get_submitted_post_id() );
			$function_utilities->fields_to_transient( 'scene_post_status', 'post_error', 30, $this->get_submitted_post_id() );

			// Instantiate the scene class - we need this to get the current custom fields list for the content type.
			$scene_class = new Graphic_Data_Scene();

			// Get the custom fields list for the content type.
			$fields_config = $this->get_fields_config( 'scene', $scene_class );

			// save the fields to the transient.
			$function_utilities->fields_to_transient( 'scene_error_all_fields', $fields_config, 30 );
		} else {
			$function_utilities->fields_to_transient( 'scene_post_status', 'post_good', 30, $this->get_submitted_post_id() );
		}
		return $save_scene_fields;
	}

	/**
	 * Return HTTP status code for a given URL to check if it's accessible.
	 *
	 * Uses WordPress's HTTP API to perform a HEAD request. Falls back to GET
	 * if the server rejects HEAD (some hosts do). The URL should already be
	 * validated for correct syntax before calling this method.
	 *
	 * Internal addresses, which only the server itself can reach, are not contacted
	 * and count as a connection failure. Public addresses with a port that WordPress
	 * doesn't contact count as accessible: nothing suggests that they are wrong.
	 *
	 * @since 1.0.0
	 *
	 * @param string $url_to_be_checked The URL to be checked for accessibility.
	 * @return int The HTTP status code (e.g. 200, 404), or 0 on connection failure.
	 */
	public function check_url_is_accessible( $url_to_be_checked ) {
		// In environments without reliable outbound HTTP (e.g. WordPress Playground),
		// treat every syntactically valid URL as accessible. Skipping the check
		// prevents save hooks from hanging or crashing when outbound HTTP is
		// unavailable. The `graphic_data_skip_url_accessibility_check` filter lets tests
		// and demo environments opt in.
		if ( apply_filters( 'graphic_data_skip_url_accessibility_check', false, $url_to_be_checked ) ) {
			return 200;
		}
		$args = array(
			'timeout'     => 5,
			'redirection' => 5,
			'user-agent'  => 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) '
				. 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
			'sslverify'   => true,
		);

		// The safe variants refuse internal addresses, also after a redirect.
		$response = wp_safe_remote_head( $url_to_be_checked, $args );

		// Some servers (and some WAFs) reject HEAD with 405 or 403.
		// Retry as GET in that case.
		if ( ! is_wp_error( $response ) ) {
			$code = wp_remote_retrieve_response_code( $response );
			if ( in_array( $code, array( 405, 403 ), true ) ) {
				$response = wp_safe_remote_get( $url_to_be_checked, $args );
			}
		}

		if ( is_wp_error( $response ) ) {
			return 'port' === self::get_refusal_reason( $url_to_be_checked ) ? 200 : 0;
		}

		return (int) wp_remote_retrieve_response_code( $response );
	}

	/**
	 * Why WordPress's safe requests refuse to contact a URL. They give the same
	 * error for every reason.
	 *
	 * @param string $url The URL that could not be reached.
	 * @return string 'port' for a public address with a port other than 80, 443 and 8080,
	 *                'host' for a host that doesn't exist, 'address' for an internal or
	 *                otherwise refused address, or '' if the URL isn't refused.
	 */
	public static function get_refusal_reason( $url ) {
		if ( wp_http_validate_url( $url ) ) {
			return '';
		}

		$host = trim( (string) wp_parse_url( $url, PHP_URL_HOST ), '[].' );
		$port = wp_parse_url( $url, PHP_URL_PORT );
		if ( $port && wp_http_validate_url( (string) preg_replace( '#^([a-z]+://[^/?\#]*):' . $port . '(?=[/?\#]|$)#i', '$1', $url ) ) ) {
			return 'port';
		}
		if ( '' !== $host && ! filter_var( $host, FILTER_VALIDATE_IP ) && gethostbyname( $host ) === $host ) {
			return 'host';
		}
		return 'address';
	}

	/**
	 * Validates URL syntax with path requirement.
	 *
	 * Checks whether the provided URL has valid syntax according to PHP's URL
	 * validation filter. The URL must include a path component to pass validation.
	 *
	 * @since 1.0.0
	 *
	 * @param string $input_url The URL to validate.
	 * @return bool True if the URL is valid and contains a path, false otherwise.
	 *
	 * @example
	 * $this->url_check('https://example.com/path'); // Returns true
	 * $this->url_check('https://example.com');      // Returns false (no path)
	 * $this->url_check('not-a-url');                // Returns false
	 */
	public function url_check( $input_url ) {
		if ( filter_var( $input_url, FILTER_VALIDATE_URL, FILTER_FLAG_PATH_REQUIRED ) == false ) {
			return false;
		} else {
			return true;
		}
	}

	/**
	 * Get fields configuration from a content type's field creation method.
	 *
	 * Retrieves the field configuration array from a content type class by calling
	 * its field creation method with a flag to return the configuration instead
	 * of creating the options panel.
	 *
	 * @since 1.0.0
	 *
	 * @param string $content_type   The custom content type (e.g., 'modal', 'scene', 'about', 'figure', 'instance').
	 * @param object $class_instance Instance of the class containing the field creation method.
	 * @return array The fields configuration array, or empty array if method doesn't exist.
	 */
	public function get_fields_config( $content_type, $class_instance ) {
		$method_name = 'create_' . $content_type . '_fields';

		if ( method_exists( $class_instance, $method_name ) ) {
			// We need to modify the field creation methods to return the fields array
			// instead of just creating the options panel.
			return $class_instance->$method_name( true ); // Pass true to indicate we want fields returned.
		}

		return [];
	}
}
