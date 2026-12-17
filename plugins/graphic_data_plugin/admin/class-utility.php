<?php
/**
 * Utility functions used across the plugin
 *
 * @link       https://github.com/ioos/sanctuarywatch_graphicdata
 * @since      1.0.0
 *
 * @package GraphicData_Plugin
 */
class Graphic_Data_Utility {

	/**
	 * Shorten string without cutting words midword.
	 *
	 * @param string $string The string to be shortened.
	 * @param int    $your_desired_width The number of characters in the shortened string.
	 * @return string The shortened string
	 * @since    1.0.0
	 */
	public function string_truncate( $string, $your_desired_width ) {
		$parts = preg_split( '/([\s\n\r]+)/', $string, -1, PREG_SPLIT_DELIM_CAPTURE );
		$parts_count = count( $parts );

		$length = 0;
		for ( $last_part = 0; $last_part < $parts_count; ++$last_part ) {
			$length += strlen( $parts[ $last_part ] );
			if ( $length > $your_desired_width ) {
				break;
			}
		}
		return implode( array_slice( $parts, 0, $last_part ) );
	}

	/**
	 * Customizes TinyMCE editors for specific post types.
	 *
	 * Runs on admin screens for 'instance', 'scene', 'modal', 'figure', and 'about'
	 * post types. For a defined set of field IDs, restricts the toolbar to bold,
	 * italic, underline, link, and unlink, and injects a style tag into the editor
	 * iframe to render body text in a sans-serif font.
	 *
	 * @since 1.0.0
	 * @return void Returns early if not on an allowed post type screen or if the
	 *              editor ID is not in the allowed fields list.
	 */
	public function inject_tinymce_changes() {
		$screen = get_current_screen();
		if ( ! $screen ) {
			return;
		}

		$allowed_post_types = [ 'instance', 'scene', 'modal', 'figure', 'about' ];
		$on_post_type_screen = in_array( $screen->post_type, $allowed_post_types, true );
		$on_theme_settings   = ( 'toplevel_page_theme_settings' === $screen->id );

		if ( ! $on_post_type_screen && ! $on_theme_settings ) {
			return;
		}
		?>
		<script>
		jQuery( document ).on( 'tinymce-editor-setup', function( event, editor ) {
			const allowedFields = [
				'instance_footer_column_content1',
				'instance_footer_column_content2',
				'instance_footer_column_content3',
				'scene_tagline',
				'modal_tagline',
				'figure_caption_short',
				'figure_caption_long',
				'aboutMain',
				'aboutDetail',
				'site_footer_editor',
				'graphic_data_intro_text_editor',
			];
			for (let i = 1; i < 11; i++) {
				allowedFields.push( 'aboutBoxMain' + i , 'aboutBoxDetail' + i )
			}

			if ( ! allowedFields.includes( editor.settings.id ) ) {
				return;
			}

			editor.settings.toolbar1 = 'bold,italic,underline,link,unlink,bullist,numlist';
			editor.settings.toolbar2 = '';

			editor.on( 'init', function() {
				const doc = this.getDoc();
				const style = doc.createElement( 'style' );
				style.textContent = 'body { font-family: Arial, Helvetica, sans-serif !important; }';
				doc.head.appendChild( style );
			} );
		} );
		</script>
		<?php
	}

	/**
	 * Add nonce field to about, modal, scene, instance, and figure custom post types.
	 *
	 * @since 1.0.0
	 *
	 * @param WP_Post $post Current post object.
	 */
	public function render_nonce_field( $post ) {
		if ( null != $post ) {
			$custom_post_type = $post->post_type;
			switch ( $custom_post_type ) {
				case 'about':
					$action = 'save_about_fields';
					$name   = 'about_nonce';
					break;
				case 'modal':
					$action = 'save_modal_fields';
					$name   = 'modal_nonce';
					break;
				case 'scene':
					$action = 'save_scene_fields';
					$name   = 'scene_nonce';
					break;
				case 'instance':
					$action = 'save_instance_fields';
					$name   = 'instance_nonce';
					break;
				case 'figure':
					$action = 'save_figure_fields';
					$name   = 'figure_nonce';
					break;
				default:
					return; // No nonce for other post types.
			}
			wp_nonce_field( $action, $name );
		}
	}

	/**
	 * Output transient data as JavaScript for field validation.
	 *
	 * Retrieves user-specific transient data containing custom field values
	 * and outputs it as a JavaScript variable on post edit pages. Only runs
	 * for specific custom post types (modal, scene, instance, figure, about).
	 * The transient is deleted after being output.
	 *
	 * @return void
	 * @since 1.0.0
	 */
	public function output_transient_to_js() {
		// Only run on edit post pages for certain custom content post types.
		global $pagenow, $post;

		if ( 'post.php' !== $pagenow ) {
			return;
		}

		$acceptable_post_types = [ 'modal', 'scene', 'instance', 'figure', 'about' ];
		$current_post_type = isset( $post->post_type ) ? $post->post_type : '';

		if ( ! $post || ! in_array( $current_post_type, $acceptable_post_types ) ) {
			return;
		}

		// Get current user ID.
		$user_id = get_current_user_id();

		if ( ! $user_id ) {
			return;
		}

		// Check if transient exists for this user.
		$transient_name = $current_post_type . "_error_all_fields_user_{$user_id}";

		$transient_data = get_transient( $transient_name );

		if ( false !== $transient_data ) {
			// Output the transient data as JavaScript.
			?>
			<script type="application/json" id="graphic-data-transient-fields">
				<?php echo wp_json_encode( $transient_data ); ?>
			</script>
			<?php

			// Delete the transient after outputting it.
			delete_transient( $transient_name );
		}
	}

	/**
	 * Store field values in a user-specific transient.
	 *
	 * Writes field configuration data to a transient for later retrieval during
	 * field validation. Handles both array and string data types. For arrays with
	 * keys ending in 'error_all_fields', extracts nested field values; otherwise
	 * stores the data as-is. Cleans up expired transients before storing new ones.
	 *
	 * @param string       $key_name      The base key for the transient (e.g., 'modal_error_all_fields').
	 * @param array|string $fields_config The fields configuration array or string value to store.
	 * @param int          $expiration    Optional. Time until expiration in seconds. Default 1800 (30 minutes).
	 * @param int          $post_id       Optional. Post the data belongs to, if only that post should see it. Default 0.
	 * @return void
	 * @since 1.0.0
	 */
	public function fields_to_transient( $key_name, $fields_config, $expiration = 1800, $post_id = 0 ) {
		delete_expired_transients(); // Ensure expired transients are cleaned up before storing new ones.
		$all_fields = array();

		$variable_type = gettype( $fields_config );

		if ( 'array' == $variable_type ) {
			if ( substr( $key_name, -16 ) === 'error_all_fields' ) {
				$this->extract_field_values( $fields_config, $all_fields, $key_name );
			} else {
				$all_fields = $fields_config;
			}
		} else if ( 'string' === $variable_type ) {
			$all_fields = $fields_config;
		}
		// Create a unique transient key for this user and content type.
		$transient_key = $this->get_user_transient_key( $key_name, $post_id );

		// Store in transient instead of session.
		set_transient( $transient_key, $all_fields, $expiration );
	}

	/**
	 * Helper function to create a unique transient key for the current user, based on the user ID.
	 *
	 * This function is used as part of the field validation process in multiple places.
	 *
	 * @param string $base_key The base key for the transient
	 * @param int    $post_id  Optional. Post the transient belongs to. Default 0, for none.
	 * @return string The user-specific transient key
	 */
	public function get_user_transient_key( $base_key, $post_id = 0 ) {
		$user_id = get_current_user_id();
		$key     = $base_key . '_user_' . $user_id;
		return $post_id ? $key . '_post_' . $post_id : $key;
	}

	/**
	 * Delete the messages (status, errors and warnings) that earlier saves of a
	 * post left for its edit screen.
	 *
	 * @param string $post_type The custom post type.
	 * @param int    $post_id   The post ID.
	 * @return void
	 */
	public function delete_post_messages( $post_type, $post_id ) {
		foreach ( array( '_post_status', '_errors', '_warnings' ) as $message_type ) {
			delete_transient( $this->get_user_transient_key( $post_type . $message_type, $post_id ) );
		}
	}

	/**
	 * Helper function to retrieve field values from transients.
	 *
	 * @param string $content_type The custom content type
	 * @return array|false The stored field values or false if not found
	 */
	public function get_fields_from_transient( $content_type ) {
		$transient_key = $this->get_user_transient_key( $content_type . '_error_all_fields' );
		return get_transient( $transient_key );
	}

	/**
	 * Helper function to delete field values from transients
	 *
	 * @param string $content_type The custom content type
	 * @return bool True if successful, false otherwise
	 */
	public function delete_fields_transient( $content_type ) {
		$transient_key = $this->get_user_transient_key( $content_type . '_error_all_fields' );
		return delete_transient( $transient_key );
	}

	/**
	 * Recursively extract field values from POST data based on field configuration
	 *
	 * @param array  $fields The fields configuration array
	 * @param array  &$all_fields Reference to array where field values will be stored
	 * @param string $key_name  The base key for the associated transient, used  (e.g., 'modal_error_all_fields').
	 */
	public function extract_field_values( $fields, &$all_fields, $key_name ) {

		$content_type = strstr( $key_name, '_', true );
		$nonce_action = 'save_' . $content_type . '_fields';
		$nonce_name = $content_type . '_nonce';

		// Verify nonce first.
		if ( ! isset( $_POST[ $nonce_name ] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST[ $nonce_name ] ) ), $nonce_action ) ) {
			wp_die( 'Security check failed during function extract_field_values.' );
		}

		foreach ( $fields as $field ) {
			// Skip button type fields.
			if ( isset( $field['type'] ) && 'button' === $field['type'] ) {
				continue;
			}

			// Handle fieldsets (nested fields).
			if ( isset( $field['type'] ) && 'fieldset' === $field['type'] ) {
				$fieldset_id = $field['id'];

				// Process each field within the fieldset.
				if ( isset( $field['fields'] ) && is_array( $field['fields'] ) ) {
					foreach ( $field['fields'] as $nested_field ) {
						if ( isset( $nested_field['id'] ) && isset( $nested_field['type'] ) && 'button' !== $nested_field['type'] ) {
							$nested_field_id = $nested_field['id'];
							// For fieldsets, data is nested: $_POST[fieldset_id][field_id].
							if ( isset( $_POST[ $fieldset_id ][ $nested_field_id ] ) ) {
								$all_fields[ $nested_field_id ] = sanitize_text_field( wp_unslash( $_POST[ $fieldset_id ][ $nested_field_id ] ) );
							}
						}
					}
				}
			} elseif ( isset( $field['id'] ) && isset( $field['type'] ) ) {
				// Handle regular fields.
				$field_id = $field['id'];
				// For regular fields, data is direct: $_POST[field_id].
				if ( isset( $_POST[ $field_id ] ) ) {
					$all_fields[ $field_id ] = sanitize_text_field( wp_unslash( $_POST[ $field_id ] ) );
				}
			}

			// Handle nested field arrays (like tabFields).
			if ( isset( $field['fields'] ) && is_array( $field['fields'] ) ) {
				$this->extract_field_values( $field['fields'], $all_fields, $key_name );
			}
		}
	}

	/**
	 * Checks if a scene is the overview scene for an instance and - if so - if the scene has been set to draft (hint: it shouldn't be)
	 *
	 * The overview scene for an instance should not be in draft status, unless the instance is itself not published.
	 * The reason is that the front page tile for the instance will just redirect back to the front page of the site
	 * (if the the overview scene is set to draft). If the overview scene is set to draft then an admin notice is posted
	 * in the edit screen for the relevant scene and instance.
	 *
	 * @return void Outputs the appropriate admin notice if necessary.
	 */
	public function check_draft_overview_scene() {

		if ( function_exists( 'get_current_screen' ) ) {
			$current_screen = get_current_screen();
			if ( $current_screen ) {
				$post_type = $current_screen->post_type;
				if ( 'post' == $current_screen->base && $current_screen->id == $post_type && ! ( 'add' == $current_screen->action ) ) {
					if ( 'scene' == $post_type || 'instance' == $post_type ) {
						if ( 'scene' == $post_type ) {
							$current_scene_id = get_the_ID();
							$instance_id = get_post_meta( $current_scene_id, 'scene_location', true );
							if ( '' == $instance_id ) {
								return;
							}
						} else {
							$instance_id = get_the_ID();
						}

						$instance_overview_scene = get_post_meta( $instance_id, 'instance_overview_scene', true );

						if ( '' == $instance_overview_scene ) {
							return;
						}

						$instance_overview_scene_status = get_post_meta( $instance_overview_scene, 'scene_published', true );

						if ( 'draft' != $instance_overview_scene_status ) {
							return;
						}

						if ( 'scene' == $post_type && ( $current_scene_id != $instance_overview_scene ) ) {
							return;
						}

						if ( 'scene' == $post_type ) {
							$warning_message = "Warning: this scene has a scene status of 'Draft'. This will cause the front page tile for the instance to not work.";
						} else {
							$warning_message = "Warning: the overview scene for this instance has a scene status of 'Draft'. This will cause the front page tile for the instance to not work.";
						}

						wp_admin_notice(
							$warning_message,
							array(
								'type'               => 'warning',
								'additional_classes' => array( 'updated' ),
								'dismissible'        => true,
							)
						);
					}
				}
			}
		}
	}

	/**
	 * Displays admin notices for the following kind of custom content posts: about, instance, scene, modal, and figure.
	 *
	 * Shows informational, error, or warning messages based on the status of the post.
	 * Notices are displayed only on the post type edit screen after a post has been updated.
	 *
	 * @return void Outputs the appropriate admin notice.
	 */
	public function post_admin_notice() {
		// First let's determine where we are. We only want to show admin notices in the right places. Namely in one of our custom
		// posts after it has been updated. The if statement is looking for three things: 1. Right post type? 2. An individual post (as opposed to the scene
		// admin screen)? 3. A new post.

		if ( function_exists( 'get_current_screen' ) ) {
			$current_screen = get_current_screen();
			if ( $current_screen ) {
				$post_type = $current_screen->post_type;
				if ( 'post' == $current_screen->base && $current_screen->id == $post_type && ! ( 'add' == $current_screen->action ) ) {
					$post_id = (int) get_the_ID();
					$current_post_status = $this->retrieve_post_status( $post_type, $post_id );
					if ( 'none' == $current_post_status ) {
						return;
					}
					if ( 'post_good' == $current_post_status ) {
						echo '<div class="notice notice-info is-dismissible"><p>' . esc_html( ucfirst( $post_type ) ) . ' created or updated.</p></div>';
					} else if ( 'post_error' == $current_post_status ) {
						$error_message = '<p>Error or errors in ' . $post_type . '</p>';
						$error_list_array = $this->retrieve_post_errors_warnings( $post_type, '_errors', $post_id );
						if ( 'none' != $error_list_array ) {
							$error_array_length = count( $error_list_array );
							$error_message = $error_message . '<p><ul>';
							for ( $i = 0; $i < $error_array_length; $i++ ) {
								$error_message = $error_message . '<li>' . $error_list_array[ $i ] . '</li>';
							}
							$error_message = $error_message . '</ul></p>';
						}

						echo '<div class="notice notice-error is-dismissible">' . wp_kses_post( $error_message ) . '</div>';
					}
					$warning_list_array = $this->retrieve_post_errors_warnings( $post_type, '_warnings', $post_id );
					if ( 'none' != $warning_list_array ) {
						$warning_message = '<p>Warning or warnings in ' . $post_type . '</p>';
						$warning_array_length = count( $warning_list_array );
						$warning_message = $warning_message . '<p><ul>';
						for ( $i = 0; $i < $warning_array_length; $i++ ) {
							$warning_message = $warning_message . '<li>' . $warning_list_array[ $i ] . '</li>';
						}
						$warning_message = $warning_message . '</ul></p>';
						echo '<div class="notice notice-warning is-dismissible">' . wp_kses(
							$warning_message,
							array(
								'p' => array(),
								'ul' => array(),
								'li' => array(),
							)
						) . '</div>';
					}
				}
			}
		}
	}

	/**
	 * Return post status for custom posts.
	 *
	 * This function the post status associated with custom
	 * posts of type about, instance, scene, modal, and figure. The retrieval
	 * occurs from a WordPress transient, which is recorded at the moment
	 * that the post in question was saved. This function is used after that
	 * posts reloads after the save.
	 *
	 * @param string $post_type The custom post type.
	 * @param int    $post_id   The post ID.
	 */
	public function retrieve_post_status( $post_type, $post_id ) {
		$user_id = get_current_user_id();

		if ( ! $user_id ) {
			return 'none';
		}

		// Check if transient exists for this user.
		$transient_name = $this->get_user_transient_key( $post_type . '_post_status', $post_id );

		// Retrieve transient, if it's there.
		$transient_data = get_transient( $transient_name );
		// Post status.
		if ( false == $transient_data ) {
			return 'none';
		} else {
			// Each message is shown once.
			delete_transient( $transient_name );
			return $transient_data;
		}
	}

	/**
	 * Return data entry errors and warnings associated with custom posts.
	 *
	 * This function retrieves errors and warnings associated with custom
	 * posts of type about, instance, scene, modal, and figure. The retrieval
	 * occurs from WordPress transients, which are recorded at the moment
	 * that the post in question was saved. This function is used after that
	 * posts reloads after the save.
	 *
	 * @param string $post_type The custom post type.
	 * @param string $issue_type Either 'errors' or 'warnings'.
	 * @param int    $post_id The post ID.
	 */
	public function retrieve_post_errors_warnings( $post_type, $issue_type, $post_id ) {
		$user_id = get_current_user_id();

		if ( ! $user_id ) {
			return 'none';
		}

		// Check if transient exists for this user.
		$transient_name = $this->get_user_transient_key( $post_type . $issue_type, $post_id );

		// Retrieve transient, if it's there.
		$transient_data = get_transient( $transient_name );
		// Post status.
		if ( false == $transient_data ) {
			return 'none';
		} else {
			// Each message is shown once.
			delete_transient( $transient_name );
			return $transient_data;
		}
	}

	/**
	 * Check if stored filter values are still valid and retrieve them if they are.
	 *
	 * This function retrieves a stored filter value from user metadata and verifies
	 * if it has exceeded its expiration time. If the value has expired, it cleans up
	 * the metadata entries and returns false. Otherwise, it returns the stored value.
	 *
	 * @since    1.0.0
	 * @access   public
	 * @param    string $meta_key  The meta key to check expiration for.
	 * @return   bool|string|int    False if expired or not found, the value if still valid.
	 */
	public function get_filter_value( $meta_key ) {
		$user_id = get_current_user_id();
		if ( ! $user_id ) {
			return false;
		}

		$value = get_user_meta( $user_id, $meta_key, true );
		if ( empty( $value ) ) {
			return false;
		}

		// Check if the value has expired.
		$expiration_time = get_user_meta( $user_id, $meta_key . '_expiration', true );
		$current_time = time();

		if ( $current_time > $expiration_time ) {
			// Delete expired values.
			delete_user_meta( $user_id, $meta_key );
			delete_user_meta( $user_id, $meta_key . '_expiration' );
			return false;
		}

		return $value;
	}

	/**
	 * Create Instance filter dropdown shown in the Scene, Modal, and Figure admin column screens.
	 *
	 * Generates a dropdown filter for selecting instances with role-based access control.
	 * Authors see only their assigned instances, while administrators and editors see all published instances.
	 * The dropdown maintains the selected value across page loads via GET parameter or stored filter value.
	 *
	 * @since 1.0.0
	 *
	 * @global wpdb $wpdb WordPress database abstraction object.
	 *
	 * @param string $element_name The name and ID attribute for the select element.
	 *                             Used for form submission and DOM targeting.
	 *
	 * @return void Outputs the HTML select element directly to the buffer.
	 *
	 * @uses wp_get_current_user()     Retrieves the current user object.
	 * @uses current_user_can()        Checks user capabilities for role-based filtering.
	 * @uses get_user_meta()            Fetches assigned instances for authors.
	 * @uses selected()                 WordPress helper for marking selected options.
	 * @uses esc_attr()                 Escapes attribute values for security.
	 * @uses esc_html()                 Escapes output text for security.
	 * @uses esc_html__()               Translates and escapes text.
	 * @uses $this->get_filter_value()  Retrieves stored filter value (custom method).
	 *
	 * @example
	 * // Display instance filter with custom element name
	 * $this->create_instance_dropdown_filter('scene_instance');
	 *
	 * @security
	 * - Sanitizes instance IDs using absint() before SQL queries
	 * - Escapes all output using esc_attr() and esc_html()
	 * - Validates user permissions before showing filtered results
	 * - Prepares SQL safely by using sanitized, imploded integer arrays
	 *
	 * @access public
	 */
	public function create_instance_dropdown_filter( $element_name ) {
		global $wpdb;
		$instances = array(); // Initialize as empty array.

		$current_user = wp_get_current_user();

		// Check if user is author.
		$user = wp_get_current_user();
		$user_role = $user->roles[0];

		if ( 'author' == $user_role ) {
			// Get assigned instances for the author.
			$user_instances = get_user_meta( $current_user->ID, 'assigned_instances', true );

			// Ensure user_instances is a non-empty array before querying.
			if ( ! empty( $user_instances ) && is_array( $user_instances ) ) {
				// Sanitize instance IDs.
				$instance_ids = array_map( 'absint', $user_instances );

				// Create placeholders for prepare().
				$placeholders = implode( ', ', array_fill( 0, count( $instance_ids ), '%d' ) );

				// Build query with placeholders.
				$query = "
					SELECT ID, post_title
					FROM {$wpdb->posts}
					WHERE post_type = 'instance'
					AND post_status = 'publish'
					AND ID IN ($placeholders)
					ORDER BY post_title ASC";

				// Query only the assigned instances.
				$instances = $wpdb->get_results(
					$wpdb->prepare(
						$query, // phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared
						...$instance_ids
					)
				);
			}
			// If author has no assigned instances, $instances remains empty, so only "All Instances" shows.

		} elseif ( in_array( $user_role, array( 'editor', 'administrator' ), true ) || is_super_admin( $current_user->ID ) ) {
			// Editors, administrators, and super administrators see all instances.
			$instances = $wpdb->get_results(
				"
				SELECT ID, post_title
				FROM {$wpdb->posts}
				WHERE post_type = 'instance'
				AND post_status = 'publish'
				ORDER BY post_title ASC"
			);
		} else {
			// Any other role gets no instance list.
			$instances = null;
		}

		// Get selected instance from URL or from stored value.
		$current_selection = isset( $_GET[ $element_name ] ) ? absint( $_GET[ $element_name ] ) : $this->get_filter_value( "{$element_name}" );

		// Generate the dropdown HTML.
		echo '<select name="' . esc_attr( $element_name ) . '" id="' . esc_attr( $element_name ) . '">';
		echo '<option value="">All Instances</option>';

		// Check if $instances is not null and is an array before looping.
		if ( is_array( $instances ) ) {
			foreach ( $instances as $instance ) {
				// Ensure $instance is an object with ID and post_title properties.
				if ( is_object( $instance ) && isset( $instance->ID ) && isset( $instance->post_title ) ) {
					$selected = selected( $current_selection, $instance->ID, false ); // Use selected() helper.
					echo '<option value="' . esc_attr( $instance->ID ) . '" ' . esc_attr( $selected ) . '>' . esc_html( get_the_title( $instance->ID ) ) . '</option>';
				}
			}
		}
		echo '</select>';
	}


	/**
	 * Get a list of all instances, filtered for 'author' role.
	 *
	 * @return array An associative array of instance IDs and titles.
	 */
	public function return_all_instances() {
		// Initialize the result array with a default empty option.
		$instances_array = array( ' ' => '' );

		// Get the current user.
		$current_user = wp_get_current_user();
		if ( ! $current_user || 0 === $current_user->ID ) {
			// If no user is logged in, return just the empty option (or handle as needed).
			return $instances_array;
		}

		// Default query arguments to get all published instances.
		$args = array(
			'post_type'      => 'instance',
			'posts_per_page' => -1,
			'orderby'        => 'title',
			'order'          => 'ASC',
			'post_status'    => 'publish', // Ensure only published instances are fetched.
			'fields'         => 'ids',     // Only retrieve IDs initially.
		);

		// --- Role-Based Filtering Logic ---
		// Check if the current user is an author.
		// Check if user is author.
		$user = wp_get_current_user();
		$user_role = $user->roles[0];

		if ( 'author' == $user_role ) {
			// Get the instances assigned to this author.
			$user_assigned_instances = get_user_meta( $current_user->ID, 'assigned_instances', true );

			// Ensure it's a non-empty array.
			if ( ! empty( $user_assigned_instances ) && is_array( $user_assigned_instances ) ) {
				// Modify the query to only include posts with these IDs.
				$args['post__in'] = array_map( 'absint', $user_assigned_instances ); // Sanitize IDs just in case.
			} else {
				// If the author has no assigned instances, return only the default empty option.
				return $instances_array;
			}
		}
		// --- End Role-Based Filtering Logic ---
		// Administrators and other roles will use the default $args (fetching all instances).

		// Execute the query.
		$query = new WP_Query( $args );

		// Build the associative array of ID => Title.
		if ( $query->have_posts() ) {
			foreach ( $query->posts as $post_id ) {
				$title = get_the_title( $post_id );
				// Add to array only if title is not empty.
				if ( $title ) {
					$instances_array[ $post_id ] = $title;
				}
			}
		}
		// WP_Query already handled the 'orderby' => 'title', so no need to sort again here.

		return $instances_array;
	}

	/**
	 * Get a list of all scenes associated with an instance.
	 *
	 * @param int $instance_id The instance ID to find scenes for.
	 * @return array Associative array of scene IDs to scene titles, sorted alphabetically.
	 */
	public function return_instance_scenes( $instance_id ) {

		$scene_titles = array();
		$args = array(
			'post_type' => array( 'scene', 'page' ),  // Custom "scene" post type or a regular WordPress page.
			'posts_per_page' => -1,  // Retrieve all matching posts (-1 means no limit).
			'meta_query' => array(
				array(
					'key' => 'scene_location',      // The custom field key.
					'value' => $instance_id, // The value you are searching for.
					'compare' => '=',         // Comparison operator.
				),
			),
			'fields' => 'ids',            // Only return post IDs.
		);

		// Execute the query.
		$query = new WP_Query( $args );

		// Get the array of post IDs.
		$scene_post_ids = $query->posts;
		foreach ( $scene_post_ids as $target_id ) {
			$scene_titles[ $target_id ] = get_the_title( $target_id );
		}
		asort( $scene_titles );
		return $scene_titles;
	}

	/**
	 * Get scene titles for scenes sharing the same instance as a modal.
	 *
	 * @param int $scene_id The scene ID to get the title for.
	 * @param int $modal_id The modal ID to determine the scene instance.
	 * @return array Associative array of scene IDs to titles with an empty option first, sorted alphabetically.
	 */
	public function return_scene_titles( $scene_id, $modal_id ) {
		$final_scene_titles = array( ' ' => '' );
		if ( array_key_exists( 'post', $_GET ) ) {
			$scene_location = get_post_meta( $modal_id, 'modal_location', true );

			$args = array(
				'post_type' => 'scene',  // Your custom post type.
				'posts_per_page' => -1,  // Retrieve all matching posts (-1 means no limit).
				'meta_query' => array(
					array(
						'key' => 'scene_location',      // The custom field key.
						'value' => $scene_location, // The value you are searching for.
						'compare' => '=',         // Comparison operator.
					),
				),
				'fields' => 'ids',            // Only return post IDs.
			);

			// Execute the query.
			$query = new WP_Query( $args );

			// Get the array of post IDs.
			$scene_post_ids = $query->posts;

			$scene_titles = array();
			foreach ( $scene_post_ids as $target_id ) {
				$scene_titles[ $target_id ] = get_the_title( $target_id );
			}
			asort( $scene_titles );

			// Create the final array starting with the desired empty option.
			$final_scene_titles = array( ' ' => '' );

			// Use the union operator (+) to add the sorted scenes after the empty option.
			// This preserves the keys from $scene_titles.
			$final_scene_titles += $scene_titles;
		}
		return $final_scene_titles;
	}

	/**
	 * Convert a URL pointing into the current site's public tree to the
	 * absolute filesystem path it maps to, or null if the URL does not
	 * resolve to a file inside this installation.
	 *
	 * This is the single source of truth for "given a URL the editor pasted
	 * in, where is the actual file on disk?" It is intentionally strict:
	 *   - URLs pointing to a different host return null (never silently
	 *     resolve them to some unrelated local file).
	 *   - The site's URL path prefix (if any) is stripped before the path
	 *     is appended to ABSPATH. This is what handles WordPress Playground,
	 *     where the public URL contains a /scope:xxx/ segment that is NOT
	 *     part of the filesystem layout, as well as subdirectory installs
	 *     where home and siteurl differ.
	 *
	 * The helper uses ABSPATH rather than get_home_path() because
	 * get_home_path() is only defined after wp-admin/includes/file.php is
	 * loaded, returns inconsistent results when home != siteurl, and is
	 * documented as not working on the front end. ABSPATH is always
	 * defined and always points at the WordPress root.
	 *
	 * @since 1.3.7
	 *
	 * @param string $url A URL, typically from a custom field or post meta.
	 * @return string|null Absolute filesystem path if the URL maps onto a
	 *                     file within this install, null otherwise.
	 */
	public function site_url_to_filesystem_path( $url ) {
		$url = (string) $url;
		if ( '' === $url ) {
			return null;
		}

		$parsed_target = wp_parse_url( $url );
		if ( empty( $parsed_target['path'] ) ) {
			return null;
		}

		// If the URL is absolute (has a host), verify it belongs to this site
		// before resolving it to a local path. Relative URLs and path-only
		// inputs skip this check.
		if ( ! empty( $parsed_target['host'] ) ) {
			$site_host = wp_parse_url( home_url(), PHP_URL_HOST );
			if ( $site_host && 0 !== strcasecmp( $parsed_target['host'], $site_host ) ) {
				return null;
			}
		}

		$url_path  = $parsed_target['path'];
		$site_path = wp_parse_url( home_url(), PHP_URL_PATH );

		// Strip the site's URL path prefix if present. In Playground the
		// site URL is https://playground.wordpress.net/scope:x, so
		// $site_path is '/scope:x' and URL paths start with it. On a
		// plain install, $site_path is empty and nothing is stripped.
		if ( is_string( $site_path ) && '' !== $site_path ) {
			$site_path_trailing = trailingslashit( $site_path );
			$url_path_check     = trailingslashit( $url_path );
			if ( 0 === stripos( $url_path_check, $site_path_trailing ) ) {
				$url_path = substr( $url_path, strlen( $site_path ) );
			}
		}

		$relative = ltrim( $url_path, '/' );
		$abspath  = rtrim( ABSPATH, '/\\' );

		return $abspath . '/' . $relative;
	}

	/**
	 * Retrieves icon IDs from an SVG infographic associated with a scene.
	 *
	 * Parses the SVG file linked to the scene's infographic meta field and extracts
	 * the IDs of all child elements within the 'icons' group element.
	 *
	 * @param int         $scene_id The post ID of the scene.
	 * @param string|null $error    Optional. Set by reference to a human-readable
	 *                              description of why no icons could be resolved
	 *                              (no infographic set, file missing/unreadable,
	 *                              file unreadable, or no 'icons' element found).
	 *                              Left `null` on success.
	 * @return array Associative array of icon IDs where both key and value are the icon ID.
	 *               Returns array with single empty key/value pair if no infographic exists
	 *               or if the 'icons' element is not found in the SVG.
	 */
	public function return_icons( $scene_id, &$error = null ) {
		$error = null;
		$modal_icons = array( '' => '' );
		$scene_infographic = get_post_meta( $scene_id, 'scene_infographic', true );
		if ( ! $scene_infographic ) {
			$error = 'There is no scene infographic.';
			return $modal_icons;
		}

		$full_path = $this->site_url_to_filesystem_path( $scene_infographic );
		if ( null === $full_path || ! is_readable( $full_path ) ) {
			error_log( "Utility::return_icons - Could not locate SVG on disk for URL: {$scene_infographic}" );
			$error = 'Could not locate the scene infographic on disk.';
			return $modal_icons;
		}

		$svg_content = file_get_contents( $full_path );
		if ( false === $svg_content ) {
			error_log( "Utility::return_icons - file_get_contents failed for: {$full_path}" );
			$error = 'Could not retrieve the scene infographic from disk.';
			return $modal_icons;
		}

		// Create a new DOMDocument instance and load the SVG content.
		$dom = new DOMDocument();
		libxml_use_internal_errors( true );
		$dom->loadXML( $svg_content );
		libxml_clear_errors();

		// Create a new DOMXPath instance.
		$xpath = new DOMXPath( $dom );

		// Find the element with the ID "icons" (case-insensitive).
		// XPath 1.0 doesn't have lower-case(), so we use translate().
		$query = "//*[translate(@id, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz') = 'icons']";
		$icons_element = $xpath->query( $query )->item( 0 );

		if ( null === $icons_element ) {
			error_log( "Utility::return_icons - Element with ID 'icons' (case-insensitive) not found in SVG: " . $full_path );
			$error = 'There are no clickable icons in the infographic.';
			return $modal_icons; // Element not found.
		}

		// Get all child elements of the "icons" element.
		// The phpcs ignore command on the next line is needed to suppress a php code sniffer error.
		// phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
		$child_elements = $icons_element->childNodes;

		// Initialize an array to hold the IDs.
		$child_ids = array();

		// Loop through the child elements and extract their IDs.
		foreach ( $child_elements as $child ) {
			// The phpcs ignore command on the next two lines is needed to suppress a php code sniffer error.
			// phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
			if ( XML_ELEMENT_NODE === $child->nodeType && $child instanceof DOMElement && $child->hasAttribute( 'id' ) ) {
				// phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
				$child_ids[] = $child->getAttribute( 'id' );
			}
		}
		asort( $child_ids );
		foreach ( $child_ids as $single_icon ) {
			$modal_icons[ $single_icon ] = $single_icon;
		}
		return $modal_icons;
	}

	/**
	 * Return an array of scenes, other than the current scene, for a given location.
	 *
	 * @param int $scene_id The current scene ID to exclude from results.
	 * @return array Associative array of scene IDs to titles with an empty option first, sorted alphabetically.
	 */
	public function return_scenes_except_current( $scene_id ) {
		$potential_scenes = array();
		$scene_location = get_post_meta( $scene_id, 'scene_location', true );
		if ( true == $scene_location ) {
			$args = array(
				'post_type' => 'scene',  // Your custom post type.
				'posts_per_page' => -1,       // Retrieve all matching posts (-1 means no limit).
				'meta_query' => array(
					array(
						'key' => 'scene_location',      // The custom field key.
						'value' => $scene_location, // The value you are searching for.
						'compare' => '=',         // Comparison operator.
					),
				),
				'fields' => 'ids',            // Only return post IDs.
			);

			// Execute the query.
			$query = new WP_Query( $args );

			// Get the array of post IDs.
			$scene_post_ids = wp_parse_id_list( $query->posts );
			foreach ( $scene_post_ids as $target_id ) {
				if ( $target_id != $scene_id ) {
					$potential_scenes[ $target_id ] = get_the_title( $target_id );
				}
			}
			asort( $potential_scenes );
			$potential_scenes = array( '' => '' ) + $potential_scenes;
		}
		return $potential_scenes;
	}

	/**
	 * Return an array of pages for a given location.
	 *
	 * @param int $scene_id The current scene ID to exclude from results.
	 * @return array Associative array of scene IDs to titles with an empty option first, sorted alphabetically.
	 */
	public function return_pages( $scene_id ) {
		$potential_scenes = array();
		$scene_location = get_post_meta( $scene_id, 'scene_location', true );
		if ( true == $scene_location ) {
			$args = array(
				'post_type' => 'page',  // Your custom post type.
				'posts_per_page' => -1,       // Retrieve all matching posts (-1 means no limit).
				'meta_query' => array(
					'relation' => 'OR',
					array(
						'key' => 'scene_location',      // The custom field key.
						'value' => $scene_location, // The value you are searching for.
						'compare' => '=',         // Comparison operator.
					),
					array(
						'key' => 'scene_location',      // Also include pages available globally.
						'value' => 'Global',
						'compare' => '=',
					),
				),
				'fields' => 'ids',            // Only return post IDs.
			);

			// Execute the query.
			$query = new WP_Query( $args );

			// Get the array of post IDs.
			$scene_post_ids = $query->posts;
			foreach ( $scene_post_ids as $target_id ) {
				$potential_scenes[ $target_id ] = get_the_title( $target_id );
			}
			asort( $potential_scenes );
			$potential_scenes = array( '' => '' ) + $potential_scenes;
		}
		return $potential_scenes;
	}

	/**
	 * Retrieve modal section headers for a given scene.
	 *
	 * Iterates through up to six scene sections, pulling each section's
	 * post meta and collecting non-empty titles. The resulting array is
	 * sorted alphabetically and prefixed with a blank entry for use as
	 * dropdown options.
	 *
	 * @param int $scene_id The post ID of the scene.
	 * @return array Associative array keyed by section field name (e.g. 'scene_section1')
	 *               with section titles as values. Includes a leading empty entry.
	 */
	public function return_modal_sections( $scene_id ) {
		$modal_sections = array();
		for ( $i = 1; $i < 7; $i++ ) {
			$field_target = 'scene_section' . $i;
			$target_section = get_post_meta( $scene_id, $field_target, true );
			if ( null != $target_section && '' != $target_section & is_array( $target_section ) ) {
				$target_title = $target_section[ 'scene_section_title' . $i ];
				if ( null != $target_title && '' != $target_title ) {
					$modal_sections[ $field_target ] = $target_title;
				}
			}
		}
		asort( $modal_sections );
		$modal_sections = array_merge( array( '' => '' ), $modal_sections );
		return $modal_sections;
	}

	/**
	 * Retrieve scene dropdown options for the figure content type.
	 *
	 * Queries all 'scene' posts whose 'scene_location' meta matches
	 * the given location and returns their IDs mapped to titles.
	 * The resulting array includes a leading empty entry for use
	 * as a default dropdown option.
	 *
	 * @param string $location The location value to match against the 'scene_location' meta field.
	 * @return array Associative array keyed by scene post ID with post titles as values.
	 *               Includes a leading empty entry.
	 */
	public function return_scenes_figure( $location ) {
		$potential_scenes[''] = '';

		if ( '' != $location ) {
			$args = array(
				'post_type' => 'scene',  // Your custom post type.
				'posts_per_page' => -1,   // Retrieve all matching posts (-1 means no limit).
				'meta_query' => array(
					array(
						'key' => 'scene_location',      // The custom field key.
						'value' => $location, // The value you are searching for.
						'compare' => '=',         // Comparison operator.
					),
				),
				'fields' => 'ids',            // Only return post IDs.
			);
			// Execute the query.
			$query = new WP_Query( $args );

			// Get the array of post IDs.
			$scene_post_ids = $query->posts;
			foreach ( $scene_post_ids as $target_id ) {
				$potential_scenes[ $target_id ] = get_the_title( $target_id );
			}
		}
		return $potential_scenes;
	}

	/**
	 * Sanitize the field value when the option is a whole number or an empty string.
	 *
	 * Returns an empty string if the value is empty, otherwise
	 * converts it to a non-negative integer using absint().
	 *
	 * @since 1.0.0
	 *
	 * @param mixed $value The raw field value to sanitize.
	 * @return string|int Empty string if blank, otherwise a non-negative integer.
	 */
	public function sanitize_number_or_quotes_field( $value ) {
		if ( '' === $value ) {
			return '';
		}
		return absint( $value );
	}

	/**
	 * Normalize display order without changing the stable tab IDs.
	 *
	 * Keeps valid tab IDs (1-6) in their given order, drops duplicates and
	 * anything else, then appends any missing IDs in numeric order.
	 *
	 * @param mixed $value Comma-separated tab IDs, e.g. "3,1,2".
	 * @return string All six tab IDs, comma-separated, e.g. "3,1,2,4,5,6".
	 */
	public function sanitize_modal_tab_order( $value ): string {
		$ids = array_filter(
			explode( ',', is_string( $value ) ? $value : '' ),
			static function ( string $id ): bool {
				return 1 === preg_match( '/^[1-6]$/', trim( $id ) );
			}
		);
		return implode( ',', array_unique( array_merge( array_map( 'intval', $ids ), range( 1, 6 ) ) ) );
	}

	/**
	 * Retrieve tab titles for a given modal.
	 *
	 * Iterates through up to six tab title meta fields for the specified
	 * modal post and collects any non-empty titles. The resulting array
	 * includes a leading empty entry for use as a default dropdown option.
	 *
	 * @param int|string $modal_id The post ID of the modal.
	 * @return array Associative array keyed by tab number (1-6) with tab titles
	 *               as values. Includes a leading empty entry.
	 */
	public function return_modal_tabs( $modal_id ) {
		$potential_tabs[''] = '';
		if ( '' != $modal_id ) {
			$modal_id = absint( $modal_id );
			$order    = $this->sanitize_modal_tab_order( get_post_meta( $modal_id, 'modal_tab_order', true ) );
			$count    = get_post_meta( $modal_id, 'modal_tab_number', true );
			$count    = is_numeric( $count ) ? (int) $count : 0;
			foreach ( explode( ',', $order ) as $i ) {
				if ( (int) $i > $count ) {
					continue;
				}
				$target_field = 'modal_tab_title' . $i;
				$target_title = get_post_meta( $modal_id, $target_field, true );
				if ( '' != $target_title && null != $target_title ) {
					$potential_tabs[ $i ] = $target_title;
				}
			}
		}
		return $potential_tabs;
	}

	/**
	 * Retrieve modal icon dropdown options for the figure content type.
	 *
	 * Queries all 'modal' posts that belong to the given scene and have
	 * an 'icon_function' of 'Modal', then returns their IDs mapped to
	 * titles. The resulting array includes a leading empty entry for use
	 * as a default dropdown option.
	 *
	 * @param int|string $scene_id The post ID of the scene to retrieve modal icons for.
	 * @return array Associative array keyed by modal post ID with post titles
	 *               as values. Includes a leading empty entry.
	 */
	public function return_figure_icons( $scene_id ) {
		$potential_icons[''] = '';
		if ( '' != $scene_id ) {

			$args = array(
				'post_type' => 'modal',  // Your custom post type.
				'fields' => 'ids',           // Only return post IDs.
				'posts_per_page' => -1,       // Retrieve all matching posts.
				'meta_query' => array(
					array(
						'key' => 'modal_scene',      // The custom field key.
						'value' => $scene_id, // The value you are searching for.
						'compare' => '=',         // Comparison operator.
					),
					array(
						'key' => 'icon_function',
						'value' => 'Modal',
						'compare' => '=',
					),
				),
			);

			// Execute the query.
			$query = new WP_Query( $args );

			// Get the array of post IDs.
			$modal_post_ids = $query->posts;

			$modal_titles = array();
			foreach ( $modal_post_ids as $target_id ) {
				$potential_icons[ $target_id ] = get_the_title( $target_id );
			}
		}
		return $potential_icons;
	}

	/**
	 * Register custom meta fields with the REST API for a given post type.
	 *
	 * Iterates through the provided field names and registers each one
	 * as a readable REST API field using the class's meta_get_callback method.
	 *
	 * @param string   $post_type   The post type slug to register the fields for.
	 * @param string[] $rest_fields Array of meta field names to expose via the REST API.
	 * @return void
	 */
	public function register_custom_rest_fields( $post_type, $rest_fields ) {
		foreach ( $rest_fields as $target_field ) {
			register_rest_field(
				$post_type, // Custom post type name.
				$target_field, // Name of the custom field.
				array(
					'get_callback' => array( $this, 'meta_get_callback' ),
					'schema' => null,
				)
			);
		}
	}

	/**
	 * REST API get callback for retrieving a post meta value.
	 *
	 * Used as the get_callback by register_custom_rest_fields().
	 *
	 * @param array           $object     The post data array containing the post 'id'.
	 * @param string          $field_name The meta field name to retrieve.
	 * @param WP_REST_Request $request    The current REST API request object.
	 * @return mixed The single post meta value for the given field.
	 */
	public function meta_get_callback( $object, $field_name, $request ) {
		return get_post_meta( $object['id'], $field_name, true );
	}


	/**
	 * Display warning message if add new post is not possible for custom content post type.
	 *
	 * This function display a warning message on the admin screen for a custom content type, if the underlying data necessary
	 * to create a new post of that content type is not present. This function is only currently
	 * implemented for the instance content type, but is intended to be generalized for use with scene, modal, and figure content types as well.
	 *
	 * @global string $pagenow  The current admin page filename.
	 * @global string $typenow  The current post type being viewed.
	 *
	 * @return void  Outputs HTML directly to the admin screen. No return value.
	 * @since    1.0.0
	 */
	public function display_warning_message_if_new_post_impossible() {

		global $pagenow, $typenow;

		// Check if we're on the instance post type admin page.
		if ( 'edit.php' == $pagenow && 'instance' == $typenow ) {
			// Check if there are no terms.
			$terms = get_terms(
				array(
					'taxonomy' => 'instance_type',
					'hide_empty' => false,
					'number' => 1,
					'fields' => 'ids',
				)
			);

			if ( is_wp_error( $terms ) || empty( $terms ) ) {
				?>
				<div class="notice notice-error is-dismissible">
					<p><strong>Cannot create Instance posts.</strong> You must create at least one <a href="<?php echo esc_url( admin_url( 'edit-tags.php?taxonomy=instance_type&post_type=instance' ) ); ?>">Instance Type</a> before you can add an Instance post. </p>
				</div>
				<?php
			}
		}
	}

	/**
	 * Constructs a query argument array for retrieving posts with a specific meta key value.
	 *
	 * This function generates an array of arguments tailored for a WordPress query. It targets
	 * any post type and filters posts based on a meta key `modal_icons` matching the provided
	 * icon name.
	 *
	 * @param string $icon_name The value to be matched against the `modal_icons` meta key.
	 * @return array The argument array to be used with a WordPress query.
	 * @since 1.0.0
	 */
	private function post_query( $icon_name ) {
		$args = array(
			'post_type' => 'any',
			'posts_per_page' => -1,
			'no_found_rows'  => true,
			'meta_query' => array(
				'relation' => 'AND', // Ensures both conditions must be met.
				array(
					'key'     => 'modal_icons',
					'value'   => $icon_name,
					'compare' => '=',
				),
				array(
					'key'     => 'modal_published',
					'value'   => 'published',
					'compare' => '=',
				),
			),
			'fields' => 'ids',
		);
		return $args;
	}

	/**
	 * Processes a modal post and adds its data to the child IDs array.
	 *
	 * Helper function that retrieves metadata for a modal post (icon type, title,
	 * external URL, scene link, etc.) and adds the processed data to the child_ids
	 * array. Handles duplicate child IDs by appending an index suffix.
	 *
	 * @param int    $child_post_id The post ID of the modal to process.
	 * @param array  $child_ids     The existing array of processed child data.
	 * @param string $child_id      The SVG element ID associated with this modal.
	 * @param int    $idx           Optional. Index suffix for duplicate IDs. Default 0.
	 * @return array The updated child_ids array with the new modal data added.
	 * @since 1.0.0
	 */
	private function modal_helper( $child_post_id, $child_ids, $child_id, $idx = 0 ) {
		// Get icon_type to check if modal.
		$icon_type = get_post_meta( $child_post_id, 'icon_function', true ) ?? '';
		// Title and type come from the post itself: only Modals saved on the edit
		// screen have post_title / post_type meta, so imported Modals would be skipped.
		$icon_title = get_the_title( $child_post_id );
		$modal = false;
		$external_url = '';
		$is_modal = 'modal' === get_post_type( $child_post_id );
		$icon_order = get_post_meta( $child_post_id, 'modal_icon_order', true ) ?? '';
		// Create array/map from child id to different attributes (ie hyperlinks).
		if ( $is_modal ) {
			if ( 'Modal' === $icon_type ) {
				$modal = true;
			} elseif ( 'External URL' === $icon_type ) {
				$external_url = get_post_meta( $child_post_id, 'icon_external_url', true ) ?? '';
			} elseif ( 'Scene' === $icon_type ) {
				$external_scene_id = get_post_meta( $child_post_id, 'icon_scene_out', true ) ?? '';
				$external_scene_link = $external_scene_id ? get_permalink( $external_scene_id ) : '';
				$external_url = $external_scene_link ? $external_scene_link : '';
			} elseif ( 'Page' === $icon_type ) {
				$external_page_id = get_post_meta( $child_post_id, 'icon_page_out', true ) ?? '';
				$external_page_link = $external_page_id ? get_permalink( $external_page_id ) : '';
				$external_url = $external_page_link ? $external_page_link : '';
			}

			$scene_id = get_post_meta( $child_post_id, 'modal_scene', true ) ?? '';
			$scene_post_obj = $scene_id ? get_post( $scene_id ) : null;
			$scene_post = $scene_post_obj ? $scene_post_obj->ID : 0;

			$section_name = get_post_meta( $child_post_id, 'icon_toc_section', true ) ?? '';
			$child = $child_id;

			if ( array_key_exists( $child_id, $child_ids ) ) {
				$child = ( $child_id . $idx );
			}

			$modal_icon_order = is_numeric( $icon_order ) ? (int) $icon_order : 1;

			$child_ids[ $child ] = array(
				'title' => $icon_title,
				'modal_id' => $child_post_id,
				'external_url' => $external_url,
				'modal' => $modal,
				'scene' => $scene_post,
				'section_name' => $section_name,
				'original_name' => $child_id,
				'modal_icon_order' => $modal_icon_order,
			);
		}
		return $child_ids;
	}

	/**
	 * Builds an array of modal data from SVG icon elements.
	 *
	 * Parses an SVG file to find elements within the "icons" group, then queries
	 * WordPress for associated modal posts. Returns an associative array mapping
	 * each icon ID to its modal metadata (title, URLs, scene links, etc.).
	 *
	 * @param string $svg_url The URL of the SVG file to be processed.
	 * @return array|null Associative array of modal data keyed by icon ID,
	 *                    or null if the SVG URL is empty or file cannot be processed.
	 * @since 1.0.0
	 */
	public function get_modal_array( $svg_url ) {
		// From original function - just preprocessing of the svg url, etc.
		if ( $svg_url ) {

			// Translate URL to filesystem path using WP's own upload dir info.
			$upload_dir  = wp_upload_dir();
			$upload_url  = trailingslashit( $upload_dir['baseurl'] );
			$upload_path = trailingslashit( $upload_dir['basedir'] );

			if ( str_starts_with( $svg_url, $upload_url ) ) {
				// File is in the uploads directory — use WP's known path.
				$full_path = $upload_path . substr( $svg_url, strlen( $upload_url ) );
			} else {
				// Fall back to the ABSPATH method for plugin/theme assets.
				$relative_path = ltrim( parse_url( $svg_url )['path'], '/' );
				$full_path = ABSPATH . $relative_path;
			}

	        $svg_content = file_get_contents( $full_path ); // phpcs:ignore

			// If the SVG content could not be loaded, log it and let the caller render without icons.
			if ( ! $svg_content ) {
				error_log( "get_modal_array: failed to load SVG file at {$full_path}" ); // phpcs:ignore
				return null;
			}
			// Load the SVG content into a DOMDocument.
			$dom  = new DOMDocument();
			libxml_use_internal_errors( true );
			$dom->loadXML( $svg_content );
			libxml_clear_errors();

			// Create a DOMXPath object for querying the DOMDocument.
			$xpath = new DOMXPath( $dom );

			// Find the element with ID "icons".
			$icons_element = $xpath->query( '//*[@id="icons"]' )->item( 0 );

			// If the element with ID "icons" is not found, log it and let the caller render without icons.
			if ( null === $icons_element ) {
				error_log( "get_modal_array: element with ID \"icons\" not found in SVG at {$full_path}" ); // phpcs:ignore
				return null;
			}

			// Get the child nodes of the "icons" element. The phpcs ignore command on the next line is needed to suppress a php code sniffer error.
			// phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
			$child_elements = $icons_element->childNodes;
			$child_ids = array();

			foreach ( $child_elements as $child ) {
				if ( $child instanceof DOMElement && $child->hasAttribute( 'id' ) ) {
					// Add the "id" attribute to the array. The phpcs ignore command on the next line is needed to suppress a php code sniffer error.
					// phpcs:ignore WordPress.NamingConventions.ValidVariableName.UsedPropertyNotSnakeCase
					$child_id = $child->getAttribute( 'id' );
					// This is a WP_query object for the current child ID.
					$query = new WP_Query( $this->post_query( $child_id ) ); // Here, the query produces all the modals with that ID.

					$child_post_id_list = $query->posts;
					if ( count( $child_post_id_list ) > 1 ) {
						$idx = 1;
						foreach ( $child_post_id_list as $cid ) {
							$child_ids = $this->modal_helper( $cid, $child_ids, $child_id, $idx );
							$idx++;
						}
						continue;
					}
					if ( ! empty( $query->posts ) ) {
						$child_post_id = $query->posts[0]; // Should not always be 0th index; want to loop through all the posts and select the one that is found on this scene.
						$child_ids = $this->modal_helper( $child_post_id, $child_ids, $child_id );
					}
				}
			}
			// Reset global $Post object.
			wp_reset_postdata();
			return $child_ids;
		}
		return null;
	}
}

