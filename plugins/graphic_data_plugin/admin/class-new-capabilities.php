<?php
/**
 *
 * Administrator, Editor and Author Capacity Implementation
 *
 * This file creates custom user capabilities for Administrators, Editors and Authors
 *
 * @package GraphicData_Plugin
 */

// Don't allow direct access.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Manages custom user capabilities for the Graphic Data Plugin.
 *
 * @since   1.0.0
 * @package GraphicData_Plugin
 */
class Graphic_Data_Custom_Capabilities {

	/**
	 * Removes admin menu pages that authors should not access.
	 *
	 * Hides Posts and Manage Instance Types menu items from users with the
	 * 'author' role. The Pages, Instances, and About menus are additionally hidden
	 * from every role other than editor, administrator, and super administrator.
	 *
	 * @since 1.0.0
	 *
	 * @return void
	 */
	public function restrict_author_admin_menu() {
		$user = wp_get_current_user();
		$user_role = $user->roles[0];

		if ( 'author' == $user_role ) {
			remove_menu_page( 'edit.php' );                   // Posts.
			remove_menu_page( 'manage-instance-types' ); // Manage Instance Types.
		}

		// The Pages, Instances, and About menus are only for editors, administrators, and super administrators.
		if ( ! in_array( $user_role, array( 'editor', 'administrator' ), true ) && ! is_super_admin( $user->ID ) ) {
			remove_menu_page( 'edit.php?post_type=page' );
			remove_menu_page( 'edit.php?post_type=instance' );
			remove_menu_page( 'edit.php?post_type=about' );
		}
	}

	/**
	 * Removes "New" post, page, about, and instance content links from the admin bar for non-admin users.
	 *
	 * Strips the new-post, new-page, new-about, and new-instance nodes from the
	 * admin bar for any user who lacks the 'manage_options' capability.
	 *
	 * @since 1.0.0
	 *
	 * @param WP_Admin_Bar $wp_admin_bar The WordPress admin bar instance.
	 * @return void
	 */
	public function restrict_new_post_from_admin_bar( $wp_admin_bar ) {
		// Check if the user has a role of editor or lower.
		if ( ! current_user_can( 'manage_options' ) ) {
			// Remove the "Post" item from the "New" dropdown.
			$wp_admin_bar->remove_node( 'new-post' );
			$wp_admin_bar->remove_node( 'new-page' );
			$wp_admin_bar->remove_node( 'new-about' );
			$wp_admin_bar->remove_node( 'new-instance' );

		}
	}

	/**
	 * Filters admin list queries to show only posts belonging to an author's assigned instances.
	 *
	 * Applies a meta query on the main admin listing query for scene, modal, and figure post types.
	 * Authors will only see posts whose location meta field matches one of their assigned
	 * instances. If no instances are assigned, no posts are shown.
	 *
	 * @since 1.0.0
	 *
	 * @param WP_Query $query The current WordPress query object.
	 * @return void
	 */
	public function restrict_listing( $query ) {
		global $pagenow;

		// Ensure this is the main query in the admin area.
		if ( ! is_admin() || ! $query->is_main_query() ) {
			return;
		}

		// Ensure that we are dealing with the scene, modal, or figure post types (the only ones where the author restrictions come to bear).
		$current_post_type = $query->get( 'post_type' );
		if ( 'scene' != $current_post_type && 'modal' != $current_post_type && 'figure' != $current_post_type ) {
			return;
		}

		$user = wp_get_current_user();
		$user_role = $user->roles[0];

		// Only filter when viewing the scene list table ('edit.php') and for authors.
		if ( 'edit.php' === $pagenow && 'author' === $user_role ) {

			// Get the current user.
			$current_user = wp_get_current_user();

			// Get instances associated with this author.
			$user_instances = get_user_meta( $current_user->ID, 'assigned_instances', true );

			// If we have associated instances and it's a non-empty array.
			if ( ! empty( $user_instances ) && is_array( $user_instances ) ) {

				if ( 'figure' == $current_post_type ) {
					$target_field = 'location';
				} else {
					$target_field = $current_post_type . '_location'; // e.g., 'scene_location', 'modal_location'.
				}

				// Set up meta query to only show post associated with these instances.
				$meta_query = $query->get( 'meta_query' ) ? $query->get( 'meta_query' ) : array(); // Get existing meta query or initialize if needed.
				$meta_query[] = array(
					'key'     => $target_field, // Make sure this is the correct meta key.
					'value'   => $user_instances,
					'compare' => 'IN',
				);
				$query->set( 'meta_query', $meta_query );

			} else {
				// If no instances are associated, show no posts (safer than showing all).
				$query->set( 'post__in', array( 0 ) ); // This ensures no posts will be found.
			}
		}
	}

	/**
	 * Grants author-role users full create, edit, and delete access to selected scene, modal, and figure post types.
	 *
	 * Iterates over the three custom post types and calls add_cap() for every
	 * primitive capability WordPress maps to those types, covering own posts,
	 * others' posts, published posts, and private posts.
	 *
	 * @since 1.0.0
	 *
	 * @return void
	 */
	public function add_author_custom_post_type_caps() {
		$options = get_option( 'graphic_data_settings' );

		if ( is_array( $options ) && isset( $options['author_caps_version'] ) &&
			GRAPHIC_DATA_PLUGIN_VERSION === $options['author_caps_version'] ) {
				return;
		}

		$author_role = get_role( 'author' );

		if ( ! $author_role ) {
			return;
		}

		$post_types = array( 'scene', 'modal', 'figure' );

		foreach ( $post_types as $post_type ) {
			$plural = $post_type . 's';
			$author_role->add_cap( 'edit_' . $plural );
			$author_role->add_cap( 'edit_others_' . $plural );
			$author_role->add_cap( 'edit_published_' . $plural );
			$author_role->add_cap( 'edit_private_' . $plural );
			$author_role->add_cap( 'delete_' . $plural );
			$author_role->add_cap( 'delete_others_' . $plural );
			$author_role->add_cap( 'delete_published_' . $plural );
			$author_role->add_cap( 'delete_private_' . $plural );
			$author_role->add_cap( 'read_private_' . $plural );
		}

		if ( ! is_array( $options ) ) {
			add_option( 'graphic_data_settings', array( 'author_caps_version' => GRAPHIC_DATA_PLUGIN_VERSION ) );
		} else {
			$options['author_caps_version'] = GRAPHIC_DATA_PLUGIN_VERSION;
			update_option( 'graphic_data_settings', $options );
		}
	}

	/**
	 * Renders the Instance Assignments checkbox fields on the user edit screen.
	 *
	 * Displays a list of all published instance posts as checkboxes, allowing
	 * administrators to assign specific instances to a user. The section is only
	 * visible to administrators and is toggled via inline JavaScript to show only
	 * when the selected user role is 'author'.
	 *
	 * @since 1.0.0
	 *
	 * @param WP_User $user The user object being edited.
	 * @return void
	 */
	public function add_instance_selection_fields( $user ) {

		// Only show these fields if the CURRENTLY LOGGED-IN user is an Administrator.
		if ( ! current_user_can( 'manage_options' ) ) {
			return; // Exit if the current user is not an administrator.
		}

		// Get user role.
		$selected_user_roles = $user->roles; // This is an array.
		$selected_user_role  = ! empty( $selected_user_roles ) ? $selected_user_roles[0] : '';

		// Get all instance posts.
		$instances = get_posts(
			array(
				'post_type' => 'instance',
				'numberposts' => -1,
				'orderby' => 'title',
				'order' => 'ASC',
			)
		);

		// Get the currently selected instances for this user.
		$selected_instances = get_user_meta( $user->ID, 'assigned_instances', true );
		if ( ! is_array( $selected_instances ) ) {
			$selected_instances = array();
		}

		// Display the fields.
		if ( 'author' == $selected_user_role ) {
			?>
			<h3>Instance Assignments</h3>
			<?php wp_nonce_field( 'save_assigned_instances_' . $user->ID, 'assigned_instances_nonce' ); ?>
			<table class="form-table">
				<tr>
					<th><label>Assigned Instances</label></th>
					<td>
						<?php if ( ! empty( $instances ) ) : ?>
							<fieldset>
								<legend class="screen-reader-text">Assigned Instances</legend>
								<?php foreach ( $instances as $instance ) : ?>
									<label>
										<input type="checkbox"
											name="assigned_instances[]"
											value="<?php echo esc_attr( $instance->ID ); ?>"
											<?php checked( in_array( $instance->ID, $selected_instances ) ); ?>>
										<?php echo esc_html( $instance->post_title ); ?>
									</label><br>
								<?php endforeach; ?>
							</fieldset>
							<p class="description">Select the instances this author can manage.</p>
						<?php else : ?>
							<p>No instances found.</p>
						<?php endif; ?>
						

						<!-- Script below makes sure that this only shows if we're editing an author.  -->
						<script>
						document.addEventListener('DOMContentLoaded', function () {
							const roleDropdown = document.getElementById('role');
							if (!roleDropdown) {
								console.warn('Role dropdown not found. Instance visibility toggle skipped.');
								return;
							}

							const headings = document.querySelectorAll('h3');
							let instanceHeading = null;
							let instanceTable = null;

							// Locate the specific <h3> and its following .form-table
							headings.forEach(function (heading) {
								if (heading.textContent.trim() === 'Instance Assignments') {
									const table = heading.nextElementSibling;
									if (table && table.classList.contains('form-table')) {
										instanceHeading = heading;
										instanceTable = table;
									}
								}
							});

							if (!instanceHeading || !instanceTable) {
								console.warn('Instance Assignments section not found.');
								return;
							}

							function toggleInstanceSection() {
								const selectedRole = roleDropdown.value;
								const show = selectedRole === 'author';

								instanceHeading.style.display = show ? '' : 'none';
								instanceTable.style.display = show ? '' : 'none';
							}

							// Initial check on load.
							toggleInstanceSection();

							// Re-check on dropdown change.
							roleDropdown.addEventListener('change', toggleInstanceSection);
						});
						</script>
					</td>
				</tr>
			</table>
			<?php
		}
	}

	/**
	 * Saves the assigned instance selections when a user profile is saved.
	 *
	 * Sanitizes the submitted instance IDs with `absint` and stores them as the
	 * 'assigned_instances' user meta. Only processes the save if the current user
	 * has permission to edit the target user and the target user has the
	 * 'author' role.
	 *
	 * @since 1.0.0
	 *
	 * @param int $user_id The ID of the user being saved.
	 * @return bool|void False if the current user lacks edit permissions, void otherwise.
	 */
	public function save_instance_selections( $user_id ) {
		// Verify nonce.
		if ( ! isset( $_POST['assigned_instances_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['assigned_instances_nonce'] ) ), 'save_assigned_instances_' . $user_id ) ) {
			return false;
		}

		// Check for permissions.
		if ( ! current_user_can( 'edit_user', $user_id ) ) {
			return false;
		}

		// Get the current user object.
		$user = get_userdata( $user_id );

		// Only save instance selections, for users with the role of author.
		if ( in_array( 'author', $user->roles ) ) {
			// Get the selected instances.
			$selected_instances = isset( $_POST['assigned_instances'] ) ? array_map( 'absint', wp_unslash( $_POST['assigned_instances'] ) ) : array();

			// Save the selected instances.
			update_user_meta( $user_id, 'assigned_instances', $selected_instances );
		}
	}

	/**
	 * Restricts access to individual post edit screens for authors.
	 *
	 * On `post.php` for scene, modal, and figure post types, and on
	 * `revision.php` (where a revision can be restored) for their revisions,
	 * verifies that the Author's assigned instances include the instance
	 * associated with the post being edited. If the user has no assigned instances or the post belongs
	 * to an unassigned instance, the user is redirected to the post type's list screen.
	 * Administrators and non-Content-Editor roles are not affected.
	 *
	 * @since 1.0.0
	 *
	 * @return void
	 */
	public function restrict_editing() {
		global $pagenow;

		// Only on post editing screens.
		if ( ! is_admin() || ! in_array( $pagenow, array( 'post.php', 'post-new.php', 'revision.php' ) ) ) {
			return;
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only access control check on page load, no form processing.
		$post_type = isset( $_GET['post_type'] ) ? sanitize_text_field( wp_unslash( $_GET['post_type'] ) ) : '';
		// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only access control check on page load, no form processing.
		$post_id   = isset( $_GET['post'] ) ? absint( $_GET['post'] ) : 0;

		// The Revisions screen names a revision; check the post it belongs to.
		if ( 'revision.php' === $pagenow ) {
			foreach ( array( 'revision', 'to', 'from' ) as $param ) {
				// phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Read-only access control check on page load, no form processing.
				$revision_id = isset( $_GET[ $param ] ) ? absint( $_GET[ $param ] ) : 0;
				if ( $revision_id > 0 ) {
					$post_id = (int) wp_get_post_parent_id( $revision_id );
					break;
				}
			}
		}

		// Determine the actual post type being edited.
		if ( $post_id > 0 ) {
			$current_post_type = get_post_type( $post_id );
		} elseif ( ! empty( $post_type ) ) {
			$current_post_type = $post_type;
		} else {
			$current_post_type = '';
		}

		$user = wp_get_current_user();

		// Only apply restrictions to scene, modal, and figure post types.
		if ( 'scene' !== $current_post_type && 'modal' !== $current_post_type && 'figure' !== $current_post_type ) {
			return;
		}

		// For new posts, there is nothing to check yet: the instance chosen in the form is checked when it is saved.
		if ( 'post-new.php' === $pagenow ) {
			return;
		}

		// If editing an existing post of an instance that is not theirs, back to the list.
		if ( $post_id > 0 && ! self::user_can_access_post( $user->ID, $post_id ) ) {
			wp_safe_redirect( admin_url( 'edit.php?post_type=' . $current_post_type ) );
			exit;
		}
	}

	/**
	 * Refuses Authors the editing and deleting of content outside their assigned instances.
	 *
	 * Filter callback for `map_meta_cap`. Everything that changes a post asks for
	 * one of these capabilities (the edit form, Quick Edit, bulk actions, REST,
	 * the plugin's AJAX actions), so the limit holds whichever way a request arrives.
	 *
	 * @param string[] $caps    Primitive capabilities the user needs.
	 * @param string   $cap     Capability being checked.
	 * @param int      $user_id User ID.
	 * @param mixed[]  $args    Further parameters, starting with the post ID.
	 * @return string[]
	 */
	public function limit_authors_to_assigned_instances( $caps, $cap, $user_id, $args ) {
		if ( ! in_array( $cap, array( 'edit_post', 'delete_post', 'edit_page', 'delete_page' ), true ) || empty( $args[0] ) ) {
			return $caps;
		}

		$post = $args[0] instanceof WP_Post || is_numeric( $args[0] ) ? get_post( $args[0] instanceof WP_Post ? $args[0] : (int) $args[0] ) : null;
		if ( $post && ! self::user_can_access_post( $user_id, $post ) ) {
			$caps[] = 'do_not_allow';
		}
		return $caps;
	}

	/**
	 * Refuses everyone WordPress's custom fields on the plugin's content.
	 *
	 * Filter callback for `map_meta_cap`. The edit screens clean what is entered and
	 * keep code for administrators; custom fields would go around both. The screens
	 * themselves don't ask for these capabilities. Hidden fields, whose names start
	 * with an underscore, are left to WordPress, which refuses them unless the plugin
	 * they belong to allows it.
	 *
	 * @param string[] $caps    Primitive capabilities the user needs.
	 * @param string   $cap     Capability being checked.
	 * @param int      $user_id User ID.
	 * @param mixed[]  $args    Further parameters: the post ID and the field's name.
	 * @return string[]
	 */
	public function refuse_custom_fields( $caps, $cap, $user_id, $args ) {
		if ( ! in_array( $cap, array( 'add_post_meta', 'edit_post_meta', 'delete_post_meta' ), true ) || ! isset( $args[0], $args[1] ) || ! is_scalar( $args[0] ) || ! is_scalar( $args[1] ) ) {
			return $caps;
		}

		$post = get_post( (int) $args[0] );
		// WordPress changes the fields of the post itself when asked to change a revision's.
		if ( $post && 'revision' === $post->post_type ) {
			$post = get_post( $post->post_parent );
		}
		if ( $post && in_array( $post->post_type, array( 'instance', 'scene', 'modal', 'figure', 'about' ), true ) && ! is_protected_meta( (string) $args[1], 'post' ) ) {
			$caps[] = 'do_not_allow';
		}
		return $caps;
	}

	/**
	 * Whether a user is an Author, who may only change the content of assigned instances.
	 *
	 * @param int $user_id User ID.
	 * @return bool
	 */
	public static function is_limited_to_instances( $user_id ) {
		$user = get_userdata( $user_id );
		return $user && in_array( 'author', $user->roles, true )
			&& ! array_intersect( array( 'editor', 'administrator' ), $user->roles )
			&& ! is_super_admin( $user_id );
	}

	/**
	 * Whether a user's instance assignments let them change an instance's content.
	 *
	 * @param int   $user_id     User ID.
	 * @param mixed $instance_id Instance ID.
	 * @return bool True for everyone but Authors without that instance.
	 */
	public static function user_can_access_instance( $user_id, $instance_id ) {
		if ( ! self::is_limited_to_instances( $user_id ) ) {
			return true;
		}
		$assigned    = get_user_meta( $user_id, 'assigned_instances', true );
		$instance_id = is_numeric( $instance_id ) ? absint( $instance_id ) : 0;
		return $instance_id && is_array( $assigned ) && in_array( $instance_id, array_map( 'absint', $assigned ), true );
	}

	/**
	 * Whether a user's instance assignments let them change a post.
	 *
	 * Only says no to Authors, for scenes, modals and figures (and their
	 * revisions). A post that has no instance yet, such as one just created, is
	 * open to the Author who created it.
	 *
	 * @param int         $user_id User ID.
	 * @param int|WP_Post $post    Post or post ID.
	 * @return bool
	 */
	public static function user_can_access_post( $user_id, $post ) {
		$post = get_post( $post );
		if ( $post && 'revision' === $post->post_type ) {
			$post = get_post( $post->post_parent );
		}
		if ( ! $post || ! in_array( $post->post_type, array( 'scene', 'modal', 'figure' ), true ) || ! self::is_limited_to_instances( $user_id ) ) {
			return true;
		}

		$instance_id = get_post_meta( $post->ID, 'figure' === $post->post_type ? 'location' : $post->post_type . '_location', true );
		$instance_id = is_scalar( $instance_id ) ? trim( (string) $instance_id ) : '';
		if ( '' === $instance_id ) {
			return (int) $post->post_author === (int) $user_id;
		}
		return self::user_can_access_instance( $user_id, $instance_id );
	}

	/**
	 * Fields that place a scene, modal or figure in an instance the user may not change.
	 *
	 * @param int     $user_id   User ID.
	 * @param string  $post_type 'scene', 'modal' or 'figure'.
	 * @param mixed[] $values    Field values. Empty ones are left to the form's validation.
	 * @return string[] Names of the fields; always empty for everyone but Authors.
	 */
	public static function get_unassigned_fields( $user_id, $post_type, $values ) {
		$fields = array(
			'scene'  => array( 'scene_location' => 'instance' ),
			'modal'  => array(
				'modal_location' => 'instance',
				'modal_scene'    => 'post',
			),
			'figure' => array(
				'location'     => 'instance',
				'figure_scene' => 'post',
				'figure_modal' => 'post',
			),
		);

		$unassigned = array();
		foreach ( $fields[ $post_type ] ?? array() as $field => $refers_to ) {
			$value = isset( $values[ $field ] ) && is_scalar( $values[ $field ] ) ? trim( (string) $values[ $field ] ) : '';
			if ( '' === $value || '0' === $value ) {
				continue;
			}
			$allowed = 'instance' === $refers_to
				? self::user_can_access_instance( $user_id, $value )
				: self::user_can_access_post( $user_id, absint( $value ) );
			if ( ! $allowed ) {
				$unassigned[] = $field;
			}
		}
		return $unassigned;
	}

	/**
	 * Keeps Authors from moving content to an instance that is not theirs.
	 *
	 * Filter callback for `exopite_sof_save_meta_options`, which runs right before
	 * a form's fields are saved. The form's validation reports such a choice; this
	 * covers requests that get around it.
	 *
	 * @param mixed[] $values  Sanitized field values.
	 * @param string  $unique  ID of the fields' meta box.
	 * @param int     $post_id Post being saved.
	 * @return mixed[]
	 */
	public function drop_unassigned_fields( $values, $unique, $post_id ) {
		if ( ! is_array( $values ) ) {
			return $values;
		}
		return array_diff_key( $values, array_flip( self::get_unassigned_fields( get_current_user_id(), (string) get_post_type( $post_id ), $values ) ) );
	}

	/**
	 * Grants administrator and editor roles full access to the scene, modal, and figure post types.
	 *
	 * Because these post types use a custom capability_type ('scene', 'modal', 'figure')
	 * with map_meta_cap enabled, WordPress generates primitive capabilities
	 * (e.g. edit_scenes, publish_scenes) that are not present in any default role.
	 * This method explicitly adds those primitives to administrator and editor so they
	 * can list, create, edit, publish, and delete these posts in the admin.
	 *
	 * @since 1.0.0
	 *
	 * @return void
	 */
	public function add_admin_editor_custom_post_type_caps() {
		$options = get_option( 'graphic_data_settings' );

		if ( is_array( $options ) && isset( $options['admin_editor_caps_version'] ) &&
			GRAPHIC_DATA_PLUGIN_VERSION === $options['admin_editor_caps_version'] ) {
				return;
		}

		$post_types      = array( 'scene', 'modal', 'figure' );
		$roles_to_update = array( 'administrator', 'editor' );

		foreach ( $roles_to_update as $role_slug ) {
			$role = get_role( $role_slug );
			if ( ! $role ) {
				continue;
			}

			foreach ( $post_types as $post_type ) {
				$plural = $post_type . 's';
				$role->add_cap( 'edit_' . $plural );
				$role->add_cap( 'edit_others_' . $plural );
				$role->add_cap( 'edit_published_' . $plural );
				$role->add_cap( 'edit_private_' . $plural );
				$role->add_cap( 'delete_' . $plural );
				$role->add_cap( 'delete_others_' . $plural );
				$role->add_cap( 'delete_published_' . $plural );
				$role->add_cap( 'delete_private_' . $plural );
				$role->add_cap( 'read_private_' . $plural );
				$role->add_cap( 'publish_' . $plural );
				$role->add_cap( 'create_' . $plural );
			}
		}

		if ( ! is_array( $options ) ) {
			add_option( 'graphic_data_settings', array( 'admin_editor_caps_version' => GRAPHIC_DATA_PLUGIN_VERSION ) );
		} else {
			$options['admin_editor_caps_version'] = GRAPHIC_DATA_PLUGIN_VERSION;
			update_option( 'graphic_data_settings', $options );
		}
	}
}
