<?php
/**
 * Register class that defines the Instance Type functions
 *
 * @package GraphicData_Plugin
 */
class Graphic_Data_Instance_Type {

	/**
	 * Register the instance settings group and settings section.
	 *
	 * Registers the 'instance_settings' option under the 'theme_settings_group'
	 * and adds a settings section for the instance configuration page.
	 *
	 * @since 1.0.0
	 *
	 * @return void
	 */
	public function instance_settings_init() {
		// Register a new settings group.
		register_setting( 'theme_settings_group', 'instance_settings' );

		// Add a new section.
		add_settings_section(
			'instance_settings_section',
			'Instance Settings',
			null,
			'instance_settings'
		);
	}

	/**
	 * Register the 'instance_type' custom taxonomy if it does not already exist.
	 *
	 * Registers a flat (non-hierarchical) taxonomy with admin UI support,
	 * an admin column, query var support, and a custom rewrite slug.
	 *
	 * @since 1.0.0
	 *
	 * @return void
	 */
	public function register_instance_type_taxonomy() {
		if ( ! taxonomy_exists( 'instance_type' ) ) {
			register_taxonomy(
				'instance_type',
				'post',
				[
					'hierarchical' => false,
					'labels' => [
						'name' => 'Instance Types',
						'singular_name' => 'Instance Type',
						'menu_name' => 'Instance Types',
						'all_items' => 'All Instance Types',
						'edit_item' => 'Edit Instance Type',
						'view_item' => 'View Instance Type',
						'update_item' => 'Update Instance Type',
						'add_new_item' => 'Add New Instance Type',
						'new_item_name' => 'New Instance Type Name',
						'search_items' => 'Search Instance Types',
					],
					'show_ui' => true,
					'show_admin_column' => true,
					'query_var' => true,
					'rewrite' => [ 'slug' => 'instance-type' ],
				]
			);
		}
	}

	/**
	 * Register the 'instance_order' meta field for the 'instance_type' taxonomy.
	 *
	 * Registers an integer meta field used to control the display order of
	 * instance types. The field is exposed in the REST API and sanitized
	 * with absint.
	 *
	 * @since 1.0.0
	 *
	 * @return void
	 */
	public function register_instance_type_order_meta() {
		register_meta(
			'term',
			'instance_order',
			[
				'type' => 'integer',
				'single' => true,
				'show_in_rest' => true,
				'sanitize_callback' => 'absint',
			]
		);
	}

	/**
	 * Register the 'navbar_name' meta field for the 'instance_type' taxonomy.
	 *
	 * Registers a meta field used to store the navigation bar display name
	 * for each instance type. The field is exposed in the REST API.
	 *
	 * @since 1.0.0
	 *
	 * @return void
	 */
	public function register_instance_type_navbar_name_meta() {
		register_meta(
			'term',
			'navbar_name',
			[
				'type' => 'integer',
				'single' => true,
				'show_in_rest' => true,
			]
		);
	}

	/**
	 * Add the Instance Types admin menu item.
	 *
	 * Registers a top-level WordPress admin menu page for managing
	 * instance types. Requires the 'manage_categories' capability.
	 *
	 * @return void
	 */
	public function add_instance_type_admin_menu() {
		add_menu_page(
			'Manage Instance Types',
			'Instance Types',
			'manage_categories',
			'manage-instance-types',
			[ $this, 'render_instance_type_admin_page' ],
			'dashicons-category',
			25
		);
	}

	/**
	 * Why WordPress refused an Instance Type, in words that fit this page.
	 *
	 * @param WP_Error $error     The answer of WordPress.
	 * @param string   $term_name The name that was entered.
	 * @return string Plain text.
	 */
	private function get_refusal_reason( $error, $term_name ) {
		if ( 'term_exists' === $error->get_error_code() ) {
			return sprintf( 'An Instance Type named "%s" already exists.', $term_name );
		}
		return html_entity_decode( wp_strip_all_tags( $error->get_error_message() ), ENT_QUOTES, 'UTF-8' );
	}

	/**
	 * Render the Instance Type taxonomy admin page.
	 *
	 * Handles POST submissions for adding, editing, and deleting
	 * instance_type taxonomy terms (including custom meta fields
	 * 'instance_order' and 'instance_navbar_name'), then outputs
	 * the management interface with an add form, existing terms
	 * table, and a hidden edit form toggled via JavaScript.
	 *
	 * @return void
	 */
	public function render_instance_type_admin_page() {

		// Verify nonce first.
		if ( isset( $_SERVER['REQUEST_METHOD'] ) && 'POST' === $_SERVER['REQUEST_METHOD'] ) {
			if ( ! isset( $_POST['instance_type_nonce'] ) || ! wp_verify_nonce( sanitize_text_field( wp_unslash( $_POST['instance_type_nonce'] ) ), 'save_instance_type_fields' ) ) {
				wp_die( 'Security check failed on Instance Type page.' );
			}
		}

		// Check if taxonomy exists before proceeding.
		if ( ! taxonomy_exists( 'instance_type' ) ) {
			echo '<div class="error"><p>Error: The instance_type taxonomy is not properly registered.</p></div>';
			return;
		}

		$message = ''; // What happened, for above the forms.
		$refused = ''; // What was refused: 'add', 'edit' or 'delete'.
		$entered = array(); // What was entered in it.

		// Handle form submissions.
		if ( isset( $_SERVER['REQUEST_METHOD'] ) && 'POST' === $_SERVER['REQUEST_METHOD'] ) {
			if ( isset( $_POST['action'] ) ) {
				switch ( $_POST['action'] ) {
					case 'add':
						if ( isset( $_POST['term_name'] ) && isset( $_POST['instance_order'] ) && isset( $_POST['term_description'] ) && isset( $_POST['term_slug'] ) && isset( $_POST['instance_navbar_name'] ) ) {
							$term_name = sanitize_text_field( wp_unslash( $_POST['term_name'] ) );
							$term_slug = sanitize_title( wp_unslash( $_POST['term_slug'] ) );
							$term_description = sanitize_textarea_field( wp_unslash( $_POST['term_description'] ) );
							$instance_order = absint( $_POST['instance_order'] );
							$instance_navbar_name = sanitize_text_field( wp_unslash( $_POST['instance_navbar_name'] ) );

							$args = array(
								'slug' => $term_slug,
								'description' => $term_description,
							);

							$term = wp_insert_term( $term_name, 'instance_type', $args );
							if ( is_wp_error( $term ) ) {
								$refused = 'add';
								$message = 'The Instance Type was not added. ' . $this->get_refusal_reason( $term, $term_name );
								$entered = compact( 'term_name', 'term_slug', 'term_description', 'instance_order', 'instance_navbar_name' );
							} else {
								update_term_meta( $term['term_id'], 'instance_order', $instance_order );
								update_term_meta( $term['term_id'], 'instance_navbar_name', $instance_navbar_name );
								$message = sprintf( 'The Instance Type "%s" was added.', $term_name );
							}
						}
						break;

					case 'edit':
						if ( isset( $_POST['term_id'] ) && isset( $_POST['term_name'] ) && isset( $_POST['instance_order'] ) && isset( $_POST['instance_navbar_name'] ) ) {
							$term_id = absint( $_POST['term_id'] );
							$term_name = sanitize_text_field( wp_unslash( $_POST['term_name'] ) );
							$term_slug = sanitize_title( wp_unslash( $_POST['term_slug'] ) );
							$term_description = sanitize_textarea_field( wp_unslash( $_POST['term_description'] ) );
							$instance_order = absint( $_POST['instance_order'] );
							$instance_navbar_name = sanitize_text_field( wp_unslash( $_POST['instance_navbar_name'] ) );

							$term = wp_update_term(
								$term_id,
								'instance_type',
								[
									'name' => $term_name,
									'slug' => $term_slug,
									'description' => $term_description,
								]
							);
							if ( is_wp_error( $term ) ) {
								$refused = 'edit';
								$message = 'The Instance Type was not changed. ' . $this->get_refusal_reason( $term, $term_name );
								$entered = compact( 'term_id', 'term_name', 'term_slug', 'term_description', 'instance_order', 'instance_navbar_name' );
							} else {
								update_term_meta( $term_id, 'instance_order', $instance_order );
								update_term_meta( $term_id, 'instance_navbar_name', $instance_navbar_name );
								$message = sprintf( 'The Instance Type "%s" was updated.', $term_name );
							}
						}
						break;

					case 'delete':
						if ( isset( $_POST['term_id'] ) ) {
							$term_id = absint( $_POST['term_id'] );
							$term = get_term( $term_id, 'instance_type' );
							if ( $term instanceof WP_Term && true === wp_delete_term( $term_id, 'instance_type' ) ) {
								$message = sprintf( 'The Instance Type "%s" was deleted.', $term->name );
							} else {
								$refused = 'delete';
								$message = 'The Instance Type was not deleted. It may be gone already.';
							}
						}
						break;
				}
			}
		}

		// Get all instance_type terms.
		$terms = get_terms(
			[
				'taxonomy' => 'instance_type',
				'hide_empty' => false,
			]
		);

		// Check if we got an error.
		if ( is_wp_error( $terms ) ) {
			echo '<div class="error"><p>Error retrieving terms: ' . esc_html( $terms->get_error_message() ) . '</p></div>';
			return;
		}

		// Convert terms to array if it's not already (for older WordPress versions).
		$terms = is_array( $terms ) ? $terms : array();

		// A refused form still has what was entered.
		$to_add = 'add' === $refused ? $entered : array();
		?>
		<div class="wrap">
			<h1>Manage Instance Types</h1>
			<?php if ( '' !== $message ) : ?>
				<div class="notice <?php echo '' === $refused ? 'notice-success' : 'notice-error'; ?> is-dismissible"><p><?php echo esc_html( $message ); ?></p></div>
			<?php endif; ?>

			<!-- Add new term form -->
			<h2>Add New Instance Type</h2>
			<form method="post">
				<?php wp_nonce_field( 'save_instance_type_fields', 'instance_type_nonce' ); ?>
				<input type="hidden" name="action" value="add">
				<table class="form-table">
					<tr>
						<th><label for="term_name">Name</label></th>
						<td><input type="text" name="term_name" id="term_name" class="regular-text" value="<?php echo esc_attr( $to_add['term_name'] ?? '' ); ?>" required></td>
					</tr>
					<tr>
						<th><label for="term_slug">Slug</label></th>
						<td><input type="text" name="term_slug" id="term_slug" class="regular-text" value="<?php echo esc_attr( $to_add['term_slug'] ?? '' ); ?>"></td>
					</tr>
					<tr>
						<th><label for="term_description">Description</label></th>
						<td><textarea name="term_description" id="term_description" class="large-text" rows="5"><?php echo esc_textarea( $to_add['term_description'] ?? '' ); ?></textarea></td>
					</tr>
					<tr>
						<th><label for="instance_order">Order</label></th>
						<td><input type="number" name="instance_order" id="instance_order" class="small-text" value="<?php echo esc_attr( (string) ( $to_add['instance_order'] ?? '' ) ); ?>" required></td>
					</tr>
					<tr>
						<th><label for="instance_navbar_name">Navbar Name</label></th>
						<td><input type="text" name="instance_navbar_name" id="instance_navbar_name" class="regular-text" value="<?php echo esc_attr( $to_add['instance_navbar_name'] ?? '' ); ?>" required></td>
					</tr>
				</table>
				<?php submit_button( 'Add New Instance Type' ); ?>
			</form>
			
			<!-- List existing terms -->
			<h2>Existing Instance Types</h2>
			<?php if ( empty( $terms ) ) : ?>
				<p>No instance types found.</p>
			<?php else : ?>
				<table class="wp-list-table widefat fixed striped">
					<thead>
						<tr>
							<th>Name</th>
							<th>Slug</th>
							<th>Description</th>
							<th>Order</th>
							<th>Navbar Name</th>
							<th>Actions</th>
						</tr>
					</thead>
					<tbody>
						<?php
						foreach ( $terms as $term ) :
							// Ensure $term is a WP_Term object.
							if ( ! is_object( $term ) || ! isset( $term->term_id ) ) {
								continue;
							}
							$instance_order = get_term_meta( $term->term_id, 'instance_order', true );
							$instance_navbar_name = get_term_meta( $term->term_id, 'instance_navbar_name', true );
							?>
							<tr>
								<td><?php echo esc_html( $term->name ); ?></td>
								<td><?php echo esc_html( $term->slug ); ?></td>
								<td><?php echo esc_html( $term->description ); ?></td>
								<td><?php echo esc_html( $instance_order ); ?></td>
								<td><?php echo esc_html( $instance_navbar_name ); ?></td>
								<td>
									<button type="button" class="button" 
										onclick="showEditForm(
											<?php echo esc_js( $term->term_id ); ?>,
											'<?php echo esc_js( $term->name ); ?>',
											'<?php echo esc_js( $term->slug ); ?>',
											'<?php echo esc_js( $term->description ); ?>',
											<?php echo esc_js( $instance_order ); ?>,
											'<?php echo esc_js( $instance_navbar_name ); ?>'
										)">
										Edit
									</button>
									<form method="post" style="display: inline;">
										<input type="hidden" name="instance_type_nonce" value="<?php echo esc_attr( wp_create_nonce( 'save_instance_type_fields' ) ); ?>">
										<input type="hidden" name="action" value="delete">
										<input type="hidden" name="term_id" value="<?php echo esc_attr( $term->term_id ); ?>">
										<button type="submit" class="button" onclick="return confirm('Are you sure you want to delete this term?')">
											Delete
										</button>
									</form>
								</td>
							</tr>
						<?php endforeach; ?>
					</tbody>
				</table>
			<?php endif; ?>
			
			<!-- Edit form (hidden by default) -->
			<div id="edit-form" style="display: none;">
				<h2>Edit Instance Type</h2>
				<form method="post">
					<input type="hidden" name="instance_type_nonce" value="<?php echo esc_attr( wp_create_nonce( 'save_instance_type_fields' ) ); ?>">
					<input type="hidden" name="action" value="edit">
					<input type="hidden" name="term_id" id="edit_term_id">
					<table class="form-table">
						<tr>
							<th><label for="edit_term_name">Name</label></th>
							<td><input type="text" name="term_name" id="edit_term_name" class="regular-text" required></td>
						</tr>
						<tr>
							<th><label for="edit_term_slug">Slug</label></th>
							<td><input type="text" name="term_slug" id="edit_term_slug" class="regular-text"></td>
						</tr>
						<tr>
							<th><label for="edit_term_description">Description</label></th>
							<td><textarea name="term_description" id="edit_term_description" class="large-text" rows="5"></textarea></td>
						</tr>
						<tr>
							<th><label for="edit_instance_order">Order</label></th>
							<td><input type="number" name="instance_order" id="edit_instance_order" class="small-text" required></td>
						</tr>
						<tr>
							<th><label for="edit_instance_navbar_name">Navbar Name</label></th>
							<td><input type="text" name="instance_navbar_name" id="edit_instance_navbar_name" class="regular-text" required></td>
						</tr>
					</table>
					<?php submit_button( 'Update Instance Type', 'primary', 'submit', true, array( 'id' => 'update-instance-type' ) ); ?>
				</form>
			</div>
			
			<script>
				function showEditForm(termId, termName, termSlug, termDescription, termOrder, termNavbarName) {
					document.getElementById('edit-form').style.display = 'block';
					document.getElementById('edit_term_id').value = termId;
					document.getElementById('edit_term_name').value = termName;
					document.getElementById('edit_term_slug').value = termSlug;
					document.getElementById('edit_term_description').value = termDescription;
					document.getElementById('edit_instance_order').value = termOrder;
					document.getElementById('edit_instance_navbar_name').value = termNavbarName;
				}
				<?php if ( 'edit' === $refused ) : ?>
				showEditForm( ...<?php echo wp_json_encode( array_values( $entered ), JSON_HEX_TAG | JSON_HEX_AMP ); ?> );
				<?php endif; ?>
				// Loading the page again must not send the form a second time.
				history.replaceState( null, '', location.href );
			</script>

		</div>
		<?php
	}
}
