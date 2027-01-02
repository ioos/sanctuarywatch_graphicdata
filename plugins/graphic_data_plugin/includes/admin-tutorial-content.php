<?php
/**
 * Register class that defines the tutorial content
 *
 * @package GraphicData_Plugin
 */

require_once __DIR__ . '/carousel-images.php';
require_once dirname( __DIR__ ) . '/admin/class-figure-html-rebuild.php';
require_once ABSPATH . 'wp-admin/includes/file.php';
require_once ABSPATH . 'wp-admin/includes/media.php';
require_once ABSPATH . 'wp-admin/includes/image.php';

/**
 * Class Graphic_Data_Tutorial_Content
 *
 * Defines methods that creates or deletes tutorial content.
 *
 * @since 1.0.0
 */
class Graphic_Data_Tutorial_Content {

	/**
	 * Figure types (keys of figure_details.json) of the interactive figure modals that
	 * create_tutorial_modals() adds to each scene, in the order of those modals. These are
	 * data keys, not modal titles: figures are attached to modals by tutorial_id, so the
	 * modal titles can change without changing these.
	 */
	const TUTORIAL_FIGURE_TYPE_MODALS = array( 'Interactive Table', 'Interactive Map', 'Image Comparison Slider', 'Image Gallery' );

	/**
	 * Media Library attachment IDs of tutorial images already copied for figures, keyed by
	 * instance ID and then plugin-relative path, so that each image is copied once per instance.
	 *
	 * @var array<int, array<string, int>>
	 */
	private $tutorial_figure_attachments = array();

	/**
	 * The figures that create_tutorial_figures() made, by figure_details.json key, then by
	 * the figure's position in that key's list, then by instance ID: the first copy of the
	 * figure in each instance. Used to put figures on the tutorial pages.
	 *
	 * @var array<string, array<int, array<int, int>>>
	 */
	private $tutorial_figures_by_instance = array();

	/**
	 * Attachment ID of the image at the top of the tutorial pages.
	 *
	 * @var int
	 */
	private $tutorial_page_image_id = 0;

	/**
	 * Create example instance type taxonomy terms for the tutorial.
	 *
	 * Creates two sample instance type terms with predefined names, slugs,
	 * and descriptions. Sets appropriate term meta including display order
	 * and navbar names.
	 *
	 * @global wpdb $wpdb WordPress database abstraction object.
	 * @return void
	 */
	public function create_tutorial_instance_types() {
		global $wpdb;

		$term_name = [ 'First Instance Type', 'Second Instance Type' ];
		$term_slug = [ 'tutorial-instance-example-1', 'tutorial-instance-example-2' ];
		$term_description = [
			'Welcome, Space Captain! The highest level of organization in Graphic Data is the "Instance Type". Right here is an example (First Instance Type). ' .
			'Instance Types contain Instances. With Graphic Data, you must have at least one Instance Type and each Type must contain one or more Instances. This particular Instance Type contains two Instances. You can check out your Instances and Instance Types in the WordPress admin dashboard (they are options in the left panel).',
			'This is a second example Instance Type and it contains one Instance.',
		];
		$instance_navbar_name = [ 'Example 1', 'Example 2' ];
		// Find current max value of instance order in the database (which really should be called instance type order).
		$max_instance_order = $wpdb->get_var(
			"SELECT MAX(CAST(meta_value AS UNSIGNED)) 
			FROM {$wpdb->termmeta} 
			WHERE meta_key = 'instance_order'"
		);
		$processed_max_order = null !== $max_instance_order ? (int) $max_instance_order : 0;

		for ( $i = 0; $i < 2; $i++ ) {
			$args = array(
				'slug' => $term_slug[ $i ],
				'description' => $term_description[ $i ],
			);

			$term = wp_insert_term( $term_name[ $i ], 'instance_type', $args );
			if ( ! is_wp_error( $term ) ) {
				update_term_meta( $term['term_id'], 'instance_order', $processed_max_order + $i + 1 );
				update_term_meta( $term['term_id'], 'instance_navbar_name', $instance_navbar_name [ $i ] );
				update_term_meta( $term['term_id'], 'tutorial_instance_type_id', $i + 1 );
			}
		}
	}

	/**
	 * Copies a pair of .json and .csv files from the plugin directory to a per-post data folder.
	 *
	 * Creates wp-content/data/ and wp-content/data/figure_{$post_id}/ if they do not already
	 * exist. For each extension (.json, .csv), appends the extension to $file_path to resolve the
	 * source file and copies it to the figure folder. Skips any file that already exists at the
	 * destination. Returns false immediately if any copy operation fails. On success, records the
	 * post ID in the 'graphic_data_tutorial_figure_post_ids' option.
	 *
	 * @param string $file_path Relative path (without extension) to the source file within the
	 *                          plugin directory (e.g. 'example_files/tutorial/data').
	 * @param int    $post_id   ID of the post whose figure folder will receive the copied files.
	 * @return string|false The absolute destination path shared by both files
	 *                      (e.g. '.../data/figure_42/data') on success, or false if a copy fails.
	 */
	public function copy_files_to_data_folder( $file_path, $post_id ) {
		$data_folder = WP_CONTENT_DIR . '/data';
		if ( ! file_exists( $data_folder ) ) {
			wp_mkdir_p( $data_folder );
		}

		$tutorial_folder = $data_folder . '/figure_' . $post_id;
		if ( ! file_exists( $tutorial_folder ) ) {
			wp_mkdir_p( $tutorial_folder );
		}

		$initial_source_path = GRAPHIC_DATA_PLUGIN_DIR . $file_path;
		$initial_destination_path = $tutorial_folder . '/' . basename( $file_path );

		$file_extension_array = [ '.json', '.csv' ];
		foreach ( $file_extension_array as $file_extension ) {
			$final_destination_path = $initial_destination_path . $file_extension;
			$final_source_path = $initial_source_path . $file_extension;
			if ( ! file_exists( $final_destination_path ) ) {
				if ( ! copy( $final_source_path, $final_destination_path ) ) {
					return false;
				}
			}
		}
		$this->record_tutorial_figure_data_folder( $post_id );
		return $initial_destination_path;
	}

	/**
	 * Records a figure post ID in the 'graphic_data_tutorial_figure_post_ids' option so that
	 * its wp-content/data/figure_{$post_id}/ folder can later be found and removed by
	 * delete_data_json_files(). Must be called for every figure that gets such a folder,
	 * regardless of figure type, since that option is the only record of which folders exist.
	 *
	 * @param int $post_id ID of the figure post whose data folder should be tracked.
	 * @return void
	 */
	private function record_tutorial_figure_data_folder( $post_id ) {
		$option_name = 'graphic_data_tutorial_figure_post_ids';
		$post_ids    = get_option( $option_name, [] );

		if ( ! is_array( $post_ids ) ) {
			$post_ids = [];
		}

		$post_id = (int) $post_id;

		if ( ! in_array( $post_id, $post_ids, true ) ) {
			$post_ids[] = $post_id;
			update_option( $option_name, $post_ids, false );
		}
	}

	/**
	 * Create tutorial content within a WordPress playground context.
	 *
	 * This method is only called by the blueprint json file to autopopulate the
	 * WordPress Playground used as a demo/tutorial for Graphic Data.
	 *
	 * @ return void
	 */
	public function create_playground_tutorial_content() {
		$current_user_id = get_current_user_id();
		if ( 0 === $current_user_id ) {
			$users = get_users(
				array(
					'number'  => 1,
					'orderby' => 'ID',
					'order'   => 'ASC',
				)
			);
			if ( ! empty( $users ) ) {
				$current_user_id = $users[0]->ID;
			}
		}

		// Change theme colors to make them more Mars-like.
		set_theme_mod( 'theme_color_1', '#451804' );
		set_theme_mod( 'theme_color_3', '#451804' );
		set_theme_mod( 'theme_color_4', '#c1440e' );
		set_theme_mod( 'theme_color_5', '#451804' );

		$this->create_tutorial_instance_types();
		$this->create_tutorial_instances( $current_user_id );
		$this->create_tutorial_scenes( $current_user_id );
		$this->create_tutorial_standard_pages( $current_user_id );
		$this->create_tutorial_modals( $current_user_id );
		$this->create_tutorial_figures( $current_user_id );
		$this->create_tutorial_about_page( $current_user_id );

		$graphic_data_settings = array(
			'intro_text' => 'Welcome to Graphic Data, a WordPress plugin and theme that connects graphic design with data display. Here, you will find examples of what Graphic Data can do as well as instructions on how to use Graphic Data.',
			'sitewide_footer_title' => 'Sitewide Footer Title',
			'site_footer' => 'This is a column that exists across all pages on the site, called the sitewide footer. It is optional and you can edit it on the Graphic Data Settings page.',
			'front_page_code_block' => '
			<style>
				@import url("https://fonts.googleapis.com/css?family=Lato:300,400,700");
				#starfield-container {
				position: relative;
				width: 100%;
				max-width: 800px;
				height: clamp(200px, 40vw, 400px);
				margin: 0 auto;
				overflow: hidden;
				background: radial-gradient(ellipse at bottom, #1B2735 0%, #090A0F 100%);
				}

				#starfield-container canvas {
				position: absolute;
				top: 0;
				left: 0;
				}

				#stars  { animation: animStar  50s linear infinite; }
				#stars2 { animation: animStar 100s linear infinite; }
				#stars3 { animation: animStar 150s linear infinite; }

				@keyframes animStar {
				from { transform: translateY(0px); }
				to   { transform: translateY(-2000px); }
				}

				#title {
				position: absolute;
				top: 50%;
				left: 0;
				right: 0;
				color: #FFF;
				text-align: center;
				font-family: "Lato", sans-serif;
				font-weight: 300;
				font-size: clamp(16px, 4vw, 36px);
				letter-spacing: clamp(2px, 1vw, 10px);
				transform: translateY(-50%);
				padding-left: 10px;
				z-index: 10;
				}
				#title span {
					display: block;
					background: -webkit-linear-gradient(white, #a8c0d0);
					-webkit-background-clip: text;
					-webkit-text-fill-color: transparent;
					background-clip: text;
					filter: drop-shadow(0px 1px 3px rgba(0, 0, 0, 0.8));
				}
			</style>
			<div id="starfield-container">
				<canvas id="stars"></canvas>
				<canvas id="stars2"></canvas>
				<canvas id="stars3"></canvas>
				<div id="title">
				<span>SAMPLE CODE BLOCK</span>
				<br>
				<span>Create your own within the Graphic Data settings page.</span>
				</div>
			</div>

			<script>
				function generateStars(canvasId, count, size) {
				const canvas = document.getElementById(canvasId);
				const ctx = canvas.getContext("2d");
				const container = document.getElementById("starfield-container");

				function draw() {
					canvas.width  = container.offsetWidth;
					canvas.height = 4000;
					ctx.fillStyle = "#FFF";
					for (let i = 0; i < count; i++) {
					const x = Math.random() * container.offsetWidth;
					const y = Math.random() * 2000;
					ctx.fillRect(x, y, size, size);
					ctx.fillRect(x, y + 2000, size, size);
					}
				}

				draw();
				window.addEventListener("resize", draw);
				}

				generateStars("stars",  700, 1);
				generateStars("stars2", 200, 2);
				generateStars("stars3", 100, 3);
			</script>',
		);
		update_option( 'graphic_data_settings', $graphic_data_settings );
	}

	/**
	 * Delete the data/figure_postID folders and contents inside for each folder in the figures.
	 *
	 * Deletes all files inside the data/tutorial/ directory within the plugin directory,
	 * then removes the tutorial/ directory itself.
	 *
	 * @ return void
	 */
	public function delete_data_json_files() {
		$option_name = 'graphic_data_tutorial_figure_post_ids';
		$post_ids    = get_option( $option_name, [] );
		if ( ! is_array( $post_ids ) || empty( $post_ids ) ) {
			return false;
		}
		$data_folder = WP_CONTENT_DIR . '/data';
		$deleted_ids = [];
		foreach ( $post_ids as $post_id ) {
			$post_id         = (int) $post_id;
			$tutorial_folder = $data_folder . '/figure_' . $post_id;
			// Skip if folder does not exist.
			if ( ! file_exists( $tutorial_folder ) || ! is_dir( $tutorial_folder ) ) {
				continue;
			}
			$files = glob( $tutorial_folder . '/*' );
			if ( false !== $files ) {
				foreach ( $files as $file ) {
					if ( is_file( $file ) ) {
						if ( ! unlink( $file ) ) {
							return false;
						}
					}
				}
			}
			// Remove the now-empty folder.
			if ( ! rmdir( $tutorial_folder ) ) {
				return false;
			}
			$deleted_ids[] = $post_id;
		}
		// Remove deleted IDs from the option.
		if ( ! empty( $deleted_ids ) ) {
			$remaining_ids = array_values(
				array_filter(
					$post_ids,
					function ( $id ) use ( $deleted_ids ) {
						return ! in_array( (int) $id, $deleted_ids, true );
					}
				)
			);
			update_option( $option_name, $remaining_ids, false );
		}
		return true;
	}

	/**
	 * Deletes all tutorial instance type terms from the database.
	 *
	 * Finds all taxonomy terms that have the 'tutorial_instance_type_id' meta key
	 * and removes them along with their associated metadata. Uses wp_delete_term()
	 * which handles cleanup of wp_terms, wp_term_taxonomy, and wp_termmeta tables.
	 *
	 * @since 1.0.0
	 *
	 * @global wpdb $wpdb WordPress database abstraction object.
	 *
	 * @return void
	 */
	public function delete_tutorial_instance_types() {
		global $wpdb;

		// Step 1: Get all term IDs associated with the tutorial (they'll have a value for tutorial_instance_type_id).
		$term_ids = $wpdb->get_col(
			$wpdb->prepare(
				"SELECT DISTINCT term_id 
				FROM {$wpdb->termmeta} 
				WHERE meta_key = %s",
				'tutorial_instance_type_id'
			)
		);

		// Step 2: Delete each term (this also deletes associated metadata).
		if ( ! empty( $term_ids ) ) {
			foreach ( $term_ids as $term_id ) {
				// wp_delete_term() handles wp_terms, wp_term_taxonomy, and wp_termmeta.
				// But we need the taxonomy, so we need to find it first.
				$term = get_term( $term_id );

				if ( $term && ! is_wp_error( $term ) ) {
					wp_delete_term( $term_id, $term->taxonomy );
				}
			}
		}
	}

	/**
	 * Deletes all tutorial images from the media library.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function delete_tutorial_images() {

		// Get all attachments with the image_tutorial_id meta key.
		$attachments = get_posts(
			array(
				'post_type'      => 'attachment',
				'post_status'    => 'any',
				'posts_per_page' => -1,
				'meta_query'     => array(
					array(
						'key'     => 'image_tutorial_id',
						'compare' => 'EXISTS',
					),
				),
			)
		);

		// Delete each attachment.
		foreach ( $attachments as $attachment ) {
			wp_delete_attachment( $attachment->ID, true );
		}
	}

	/**
	 * Deletes all tutorial posts.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function delete_tutorial_posts() {

		// Get all posts with the tutorial_id meta key.
		$posts_to_be_deleted = get_posts(
			array(
				'post_type'      => array( 'instance', 'scene', 'modal', 'figure', 'about', 'page' ),
				'post_status'    => 'any',
				'posts_per_page' => -1,
				'meta_query'     => array(
					array(
						'key'     => 'tutorial_id',
						'compare' => 'EXISTS',
					),
				),
			)
		);

		// Delete each post.
		foreach ( $posts_to_be_deleted as $deleted_post ) {
			wp_delete_post( $deleted_post->ID, true );
		}
	}

	/**
	 * Populate tutorial default values for Graphic Data settings options.
	 *
	 * Sets the intro text, sitewide footer title, sitewide footer body, and
	 * front page code block to pre-written tutorial content. These values are
	 * normally configured by the user on the Graphic Data Settings page.
	 *
	 * @param array $options Existing options array to populate with tutorial content.
	 * @return array The options array with tutorial content values added.
	 */
	public function create_graphic_data_settings_content( $options ) {
		$options['intro_text'] = 'Welcome to Graphic Data, a WordPress plugin and theme that connects graphic design with data display. Here, you will find examples of what Graphic Data can do as well as instructions on how to use Graphic Data.';
		$options['sitewide_footer_title'] = 'Sitewide Footer Title';
		$options['site_footer'] = 'This is a column that exists across all pages on the site, called the sitewide footer. It is optional and you can edit it on the Graphic Data Settings page.';
		$options['front_page_code_block'] = '
			<style>
				@import url("https://fonts.googleapis.com/css?family=Lato:300,400,700");
				#starfield-container {
				position: relative;
				width: 100%;
				max-width: 800px;
				height: clamp(200px, 40vw, 400px);
				margin: 0 auto;
				overflow: hidden;
				background: radial-gradient(ellipse at bottom, #1B2735 0%, #090A0F 100%);
				}

				#starfield-container canvas {
				position: absolute;
				top: 0;
				left: 0;
				}

				#stars  { animation: animStar  50s linear infinite; }
				#stars2 { animation: animStar 100s linear infinite; }
				#stars3 { animation: animStar 150s linear infinite; }

				@keyframes animStar {
				from { transform: translateY(0px); }
				to   { transform: translateY(-2000px); }
				}

				#title {
				position: absolute;
				top: 50%;
				left: 0;
				right: 0;
				color: #FFF;
				text-align: center;
				font-family: "Lato", sans-serif;
				font-weight: 300;
				font-size: clamp(16px, 4vw, 36px);
				letter-spacing: clamp(2px, 1vw, 10px);
				transform: translateY(-50%);
				padding-left: 10px;
				z-index: 10;
				}
				#title span {
					display: block;
					background: -webkit-linear-gradient(white, #a8c0d0);
					-webkit-background-clip: text;
					-webkit-text-fill-color: transparent;
					background-clip: text;
					filter: drop-shadow(0px 1px 3px rgba(0, 0, 0, 0.8));
				}
			</style>
			<div id="starfield-container">
				<canvas id="stars"></canvas>
				<canvas id="stars2"></canvas>
				<canvas id="stars3"></canvas>
				<div id="title">
				<span>SAMPLE CODE BLOCK</span>
				<br>
				<span>Create your own within the Graphic Data settings page.</span>
				</div>
			</div>

			<script>
				function generateStars(canvasId, count, size) {
				const canvas = document.getElementById(canvasId);
				const ctx = canvas.getContext("2d");
				const container = document.getElementById("starfield-container");

				function draw() {
					canvas.width  = container.offsetWidth;
					canvas.height = 4000;
					ctx.fillStyle = "#FFF";
					for (let i = 0; i < count; i++) {
					const x = Math.random() * container.offsetWidth;
					const y = Math.random() * 2000;
					ctx.fillRect(x, y, size, size);
					ctx.fillRect(x, y + 2000, size, size);
					}
				}

				draw();
				window.addEventListener("resize", draw);
				}

				generateStars("stars",  700, 1);
				generateStars("stars2", 200, 2);
				generateStars("stars3", 100, 3);
			</script>';
		return $options;
	}

	/**
	 * Clear tutorial default values from Graphic Data settings options.
	 *
	 * Resets the intro text, sitewide footer title, sitewide footer body, and
	 * front page code block to empty strings, effectively removing the tutorial
	 * content from the Graphic Data settings.
	 *
	 * @param array $options Existing options array to clear tutorial content from.
	 * @return array The options array with tutorial content values emptied.
	 */
	public function delete_graphic_data_settings_content( $options ) {
		$options['intro_text'] = '';
		$options['sitewide_footer_title'] = '';
		$options['site_footer'] = '';
		$options['front_page_code_block'] = '';
		return $options;
	}

	/**
	 * Create example instances for the tutorial.
	 *
	 * @param int $current_user_id The ID of the user to set as post author.
	 * @return void
	 */
	public function create_tutorial_instances( $current_user_id ) {
		global $wpdb;

		// set up information to be saved as the three tutorial instances.
		$post_title = [ 'Example Instance 1', 'Example Instance 2', 'Example Instance 3' ];
		$instance_short_title = [ 'Example 1', 'Example 2', 'Example 3' ];
		$instance_slug = [ 'example-instance-1', 'example-instance-2', 'example-instance-3' ];
		$instance_type = [ 1, 1, 2 ];
		$tutorial_id = [ 3, 4, 5 ];
		$instance_status = 'Published';
		$tile_prefix = 'example_files/tutorial/';
		$instance_tile = [ $tile_prefix . 'instance_tile1.jpg', $tile_prefix . 'instance_tile2.jpg', $tile_prefix . 'instance_tile3.jpg' ];
		$instance_mobile_tile_background_color = '#f0f0f0';
		$instance_mobile_tile_text_color = '#000000';
		$instance_footer_columns = 3;
		$instance_footer_column1 = array(
			'instance_footer_column_title1' => 'First column',
			'instance_footer_column_content1' => 'You can have between zero and three footer columns that are unique to each instance. Here is an example of the first column.',
		);
		$instance_footer_column2 = array(
			'instance_footer_column_title2' => 'Second column',
			'instance_footer_column_content2' => 'Here is an example of the second column.',
		);
		$instance_footer_column3 = array(
			'instance_footer_column_title3' => 'Third column',
			'instance_footer_column_content3' => 'Here is an example of the third column.',
		);

		// create the three tutorial instances.
		for ( $i = 0; $i < 3; $i++ ) {
			$post_data = array(
				'post_title'   => $post_title[ $i ],
				'post_type'    => 'instance',
				'post_status'  => 'publish',
				'post_author'  => $current_user_id,
			);

			// Insert the post and get its ID.
			$post_id = wp_insert_post( $post_data );

			// Check if post was created successfully.
			if ( ! is_wp_error( $post_id ) ) {
				update_post_meta( $post_id, 'instance_short_title', $instance_short_title[ $i ] );
				update_post_meta( $post_id, 'instance_slug', $instance_slug[ $i ] );

				$tutorial_instance_type_id = $wpdb->get_var(
					$wpdb->prepare(
						"SELECT term_id FROM {$wpdb->termmeta} WHERE meta_key = %s AND meta_value = %s",
						'tutorial_instance_type_id',
						$instance_type[ $i ],
					)
				);
				update_post_meta( $post_id, 'instance_type', $tutorial_instance_type_id );
				update_post_meta( $post_id, 'instance_status', 'Published' );

				$instance_tile_attachment_url = $this->copy_image_to_media_library( $instance_tile [ $i ], $tutorial_id [ $i ], $post_id );
				update_post_meta( $post_id, 'instance_tile', $instance_tile_attachment_url );
				update_post_meta( $post_id, 'instance_legacy_content', 'no' );
				update_post_meta( $post_id, 'instance_mobile_tile_background_color', $instance_mobile_tile_background_color );
				update_post_meta( $post_id, 'instance_mobile_tile_text_color', $instance_mobile_tile_text_color );
				update_post_meta( $post_id, 'instance_footer_columns', 3 );
				update_post_meta( $post_id, 'instance_footer_column1', $instance_footer_column1 );
				update_post_meta( $post_id, 'instance_footer_column2', $instance_footer_column2 );
				update_post_meta( $post_id, 'instance_footer_column3', $instance_footer_column3 );
				update_post_meta( $post_id, 'tutorial_id', $tutorial_id [ $i ] );
			}
		};
	}

	/**
	 * Build a blank key-value array for a single accordion link slot.
	 *
	 * All link slots for the scene/modal info and photo accordions must have entries
	 * in the post meta table (even empty ones) for any slot to be visible. Normal form
	 * submissions populate these automatically; tutorial content must construct them
	 * manually, which this helper does.
	 *
	 * @param string $array_key Meta key ending in a numeric index (e.g. `scene_info_link1`).
	 * @return array Associative array of blank sibling meta keys ready for insertion.
	 */
	public function create_blank_array( $array_key ) {
		$key_length = strlen( $array_key );
		$string_fragment1 = substr( $array_key, 0, $key_length - 1 );
		$string_fragment2 = substr( $array_key, -1 );
		$array_type = strpos( $array_key, 'info' );
		if ( false != $array_type ) {
			$first_key = $string_fragment1 . '_text' . $string_fragment2;
			$second_key = $string_fragment1 . '_url' . $string_fragment2;
			return array(
				$first_key => '',
				$second_key  => '',
			);
		} else {
			$first_key = $string_fragment1 . '_location' . $string_fragment2;
			$second_key = $string_fragment1 . '_text' . $string_fragment2;
			$third_key = $string_fragment1 . '_url' . $string_fragment2;
			$fourth_key = $string_fragment1 . '_internal' . $string_fragment2;
			return array(
				$first_key => 'External',
				$second_key  => '',
				$third_key  => '',
				$fourth_key  => '',
			);
		}
	}


	/**
	 * Create example pages for the tutorial.
	 *
	 * @param int $current_user_id The ID of the user to set as post author.
	 * @return void
	 */
	public function create_tutorial_standard_pages( $current_user_id ) {
		global $wpdb;
		$tutorial_id = [ 100, 101, 102 ];
		$page_title = [ 'Example Page 1', 'Example Page 2', 'Example Page 3' ];
		$page_location = [ 3, 4, 5 ];
		$file_prefix = 'example_files/tutorial/';
		$image_path = GRAPHIC_DATA_PLUGIN_DIR . 'example_files/tutorial/torus_space_station.jpg';
		// media_handle_sideload() deletes whatever file 'tmp_name' points to, so hand it a
		// throwaway copy rather than the plugin's permanent asset.
		$tmp_image_path = wp_tempnam( basename( $image_path ) );
		copy( $image_path, $tmp_image_path );
		$file_array = [
			'name'     => basename( $image_path ),
			'tmp_name' => $tmp_image_path,
		];

		$attachment_id = media_handle_sideload( $file_array );
		if ( ! is_wp_error( $attachment_id ) ) {
			update_post_meta( $attachment_id, 'image_tutorial_id', $tutorial_id );
			update_post_meta( $attachment_id, '_wp_attachment_image_alt', $this->get_image_alt( $image_path ) );
		}

		// The image at the top of the pages (see fill_tutorial_pages()).
		$this->tutorial_page_image_id = is_wp_error( $attachment_id ) ? 0 : (int) $attachment_id;

		$page_order = 5;

		// create the three tutorial pages.
		for ( $i = 0; $i < 3; $i++ ) {
			$post_data = array(
				'post_title'   => $page_title[ $i ],
				'post_type'    => 'page',
				'post_status'  => 'publish',
				'post_author'  => $current_user_id,
			);

			// Insert the post and get its ID.
			$post_id = wp_insert_post( $post_data );

			// Check if post was created successfully.
			if ( ! is_wp_error( $post_id ) ) {
				$tutorial_instance_id = $wpdb->get_var(
					$wpdb->prepare(
						"SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = %s AND meta_value = %s",
						'tutorial_id',
						$page_location [ $i ],
					)
				);

				update_post_meta( $post_id, 'scene_location', $tutorial_instance_id );
				update_post_meta( $post_id, 'graphic_data_page_instance_in_navbar', 1 );
				update_post_meta( $post_id, 'scene_order', 8 );
				update_post_meta( $post_id, 'tutorial_id', $tutorial_id [ $i ] );
			}
		};
	}

	/**
	 * Create example scenes for the tutorial.
	 *
	 * @param int $current_user_id The ID of the user to set as post author.
	 * @return void
	 */
	public function create_tutorial_scenes( $current_user_id ) {
		global $wpdb;
		$tutorial_id = [ 6, 7, 8, 9, 10, 11 ];
		$post_title = [ 'Overview', 'Example Scene 1 (Default)', 'Example Scene 2 (Table)', 'Example Scene 3 (Space)', 'Space Base', 'Space Dome' ];
		$scene_location = [ 3, 3, 3, 3, 4, 5 ];
		$file_prefix = 'example_files/tutorial/';
		$scene_infographic = [
			$file_prefix . 'overview-scene.svg',
			$file_prefix . 'default-scene.svg',
			$file_prefix . 'table-scene2.svg',
			$file_prefix . 'space-colony-dome-scene.svg',
			$file_prefix . 'spaceship-scene.svg',
			$file_prefix . 'space-colony-scene.svg',
		];
		$scene_tagline = [
			'Welcome to Instance One, Space Commander! There are three instances in the tutorial content, each of which are there to highlight a different way to organize content. Here in Instance One, we are illustrating an Instance that contains multiple Scenes. When we have multiple Scenes in an Instance, the recommended practice is for the first Scene (the Overview Scene) to link to the other Scenes of the Instance. And so we demonstrate here! The three robots below, link to the same information displayed in three different ways. To see how this Scene is put together, just hit the Edit Scene button at the top of the screen.',
			'<p>Here we are, Orbital Lieutenant, in the Default Scene! The central mechanic of Graphic Data is the clickable image. The thing is that the clickable image needs to be created in a very particular way. We have <a href="https://ioos.github.io/sanctuarywatch_graphicdata/creating_svg_files/">extensive documentation</a> on how to create the image so that it is ready for Graphic Data. But maybe you don\'t like to read (Who does? Reading is the worst). Not to worry Jack (Space Jack), we\'ve got your back on this one. We have built a tool, within the Graphic Data plugin itself to help you build a clickable image that is formatted in just the right way. You can find this tool - "Create SVG" - under, well, Tools in the admin dashboard.</p><p>The tool will build an image that will look remarkably like what you see below - a scalable vector graphic (or SVG) that will work great with Graphic Data. This image looks admittedly a little plain, but stop with the complaining. All you will need to do from here is to bring the SVG into your vector graphic editing software and swap out the artwork elements (while holding onto the image formatting) so that your clickable image sings. To see examples of what you can do, check out the two scintillating other scene examples in this instance.</p><p>In the scene below, you\'ll see six options. These are the major categories of things you can do with a clickable image within Graphic Data. Click around and be prepared to be floored in wonderment and awe. And, dear space traveler, you might just be wondering how this scene is put together. Well, put your mind at ease: just hit the Edit Scene button at the top of the screen.</p>',
			'We have arrived at the Table Scene and what a galactic journey it has been. The content within the clickable image below is exactly the same as in the two other example scenes in this instance. The only difference is that the content is arranged in a report card form. And, just as with the other example scenes, the options below show all of the magical things you can do in a scene. Want to know how this scene was created? Hit Edit Scene above!',
			'<p>Using all of our cunning and - a little worryingly - all of our remaining rocket fuel, we have landed at the Space Scene. All of the example scenes in this instance have the same content, showing the eleven things you can do with a clickable image. Did I say eleven? Then how come there are <em>twelve</em> clickable icons in the image? Well, that is an excellent eye - nicely done! The semi-transparent drone in the foreground is a non-clickable icon - it represents an icon that has yet to be wired up to do anything. It shows yet another way that the master software designers behind Graphic Data have got you covered - you don\'t have to have the content for a given scene completely ready when you go live. You can go live with what you\'ve got and work to completion over time.</p><p>You\'ll notice in the image that there are no captions. You can change that though by clicking the small "Show Text" button in the upper right of the image. Whether this button is turned on or off is an adjustable parameter in the scene.</p>',
			'<p>They say in space, no one can hear you scream - but they\'ve never heard <em>me</em> scream. Where was I? Right, talking (screaming) about Graphic Data. Okay, here we are in an instance (Instance 2) that contains only one scene. This scene contains all of the same fabulous clickable options as the other scenes, PLUS a special bonus non-clickable option (the helmeted fellow to the right). What\'s that guy\'s deal? We\'ll never know, but check out the Edit Scene above to see how this page is put together.</p><p>You\'ll notice that the clickable icons in this scene are organized into what we\'re calling a sectioned list, with two categories. This is yet another way that the kind authors of Graphic Data provide you with content options.</p>',
			'Here on the surface of a planet cruel and merciless, we find another instance (Instance 3) that contains a single scene. This scene contains the same clickable options as the other scenes in this demo, BUT with a (lemon lime) twist. You\'ll see that the icons are organized into two categories that we\'re calling accordions. Now these accordions are great at organizing content, but they are not very good at playing music - but in the vacuum of space it is hard to play a jig in the first place, so you are fine. You\'ll notice the small "Hide Text" button in the upper right of the image. Whether this button is turned on or off is an adjustable parameter in the scene.',
		];
		$scene_info_entries = 2;
		$scene_info1 = array(
			'scene_info_text1' => 'More information',
			'scene_info_url1'  => 'https://en.wikipedia.org/wiki/Space_settlement',
		);
		$scene_info2 = array(
			'scene_info_text2' => 'You can have up to 6 links',
			'scene_info_url2'  => 'https://en.wikipedia.org/wiki/The_Power_of_Six',
		);
		$scene_photo_entries = 3;
		$scene_photo1 = array(
			'scene_photo_location1' => 'External',
			'scene_photo_text1' => 'An illustrative image outside of the site',
			'scene_photo_url1'  => 'https://nss.org/settlement/nasa/70sArtHiRes/70sArt/Cylinder_Interior_AC75-1086_1920.jpg',
			'scene_photo_internal1' => '',
		);
		$scene_photo2 = array(
			'scene_photo_location2' => 'Internal',
			'scene_photo_text2' => 'An illustrative image within the site',
			'scene_photo_url2'  => '',
			'scene_photo_internal2' => '',
		);
		$scene_photo3 = array(
			'scene_photo_location3' => 'External',
			'scene_photo_text3' => 'You can have up to 6 links here too',
			'scene_photo_url3'  => 'https://nss.org/settlement/nasa/70sArtHiRes/70sArt/Torus_Cutaway_AC75-1086-1_5725.jpg',
			'scene_photo_internal3' => '',
		);

		$scene_order = [ 1, 2, 3, 4, 1, 1 ];
		$scene_full_screen_button = [ 'yes', 'no', 'no', 'yes', 'yes', 'yes' ];
		$scene_text_toggle = [ 'toggle_off', 'none', 'none', 'toggle_off', 'toggle_on', 'toggle_on' ];
		$scene_orphan_icon_action = 'translucent';
		$scene_toc_style = [ 'list', 'list', 'list', 'list', 'sectioned_list', 'accordion' ];
		$scene_same_hover_color_sections = [ 'yes', 'yes', 'yes', 'yes', 'no', 'no' ];
		$scene_hover_color = '#ffff00';
		$scene_hover_text_color = '#000000';
		$scene_section_number = [ 0, 0, 0, 0, 2, 2 ];
		$scene_section_details = array(
			array(
				'scene_section_title1' => 'First Section',
				'scene_section_hover_color1' => '#ff1100',
				'scene_section_hover_text_color1' => '#ffffff',
			),
			array(
				'scene_section_title2' => 'Second Section',
				'scene_section_hover_color2' => '#2200ff',
				'scene_section_hover_text_color2' => '#ffffff',
			),
		);

		// create the six tutorial scenes.
		for ( $i = 0; $i < 6; $i++ ) {
			$post_data = array(
				'post_title'   => $post_title[ $i ],
				'post_type'    => 'scene',
				'post_status'  => 'publish',
				'post_author'  => $current_user_id,
			);

			// Insert the post and get its ID.
			$post_id = wp_insert_post( $post_data );

			// Check if post was created successfully.
			if ( ! is_wp_error( $post_id ) ) {
				$tutorial_instance_id = $wpdb->get_var(
					$wpdb->prepare(
						"SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = %s AND meta_value = %s",
						'tutorial_id',
						$scene_location [ $i ],
					)
				);

				update_post_meta( $post_id, 'scene_location', $tutorial_instance_id );
				if ( $i < 1 || $i > 3 ) { // Add an overview scene to each tutorial instance.
					update_post_meta( $tutorial_instance_id, 'instance_overview_scene', $post_id );
				}
				update_post_meta( $post_id, 'scene_published', 'published' );
				update_post_meta( $post_id, 'post_title', $post_title[ $i ] ); // This line is only needed because post title is added to the post meta table for regular scene posts, where it is used for several operations.
				$scene_infographic_url = $this->copy_image_to_media_library( $scene_infographic [ $i ], $tutorial_id [ $i ], $tutorial_instance_id );
				update_post_meta( $post_id, 'scene_infographic', $scene_infographic_url );
				update_post_meta( $post_id, 'scene_tagline', $scene_tagline [ $i ] );
				update_post_meta( $post_id, 'scene_info_entries', $scene_info_entries );
				update_post_meta( $post_id, 'scene_info1', $scene_info1 );
				update_post_meta( $post_id, 'scene_info2', $scene_info2 );
				for ( $q = 3; $q < 7; $q++ ) {
					$meta_key = 'scene_info' . $q;
					update_post_meta( $post_id, $meta_key, $this->create_blank_array( $meta_key ) );
				}
				update_post_meta( $post_id, 'scene_photo_entries', $scene_photo_entries );
				update_post_meta( $post_id, 'scene_photo1', $scene_photo1 );
				$scene_photo2['scene_photo_internal2'] = $this->copy_image_to_media_library( 'example_files/tutorial/tutorial_image1.jpg', $tutorial_id [ $i ], $tutorial_instance_id );
				update_post_meta( $post_id, 'scene_photo2', $scene_photo2 );
				update_post_meta( $post_id, 'scene_photo3', $scene_photo3 );
				for ( $q = 4; $q < 7; $q++ ) {
					$meta_key = 'scene_photo' . $q;
					update_post_meta( $post_id, $meta_key, $this->create_blank_array( $meta_key ) );
				}
				update_post_meta( $post_id, 'scene_order', $scene_order [ $i ] );
				update_post_meta( $post_id, 'scene_full_screen_button', $scene_full_screen_button [ $i ] );
				update_post_meta( $post_id, 'scene_text_toggle', $scene_text_toggle [ $i ] );
				update_post_meta( $post_id, 'scene_orphan_icon_action', $scene_orphan_icon_action );
				update_post_meta( $post_id, 'scene_toc_style', $scene_toc_style [ $i ] );
				update_post_meta( $post_id, 'scene_hover_color', $scene_hover_color );
				update_post_meta( $post_id, 'scene_hover_text_color', $scene_hover_text_color );
				update_post_meta( $post_id, 'scene_same_hover_color_sections', $scene_same_hover_color_sections [ $i ] );
				update_post_meta( $post_id, 'scene_section_number', $scene_section_number [ $i ] );
				if ( $i > 3 ) {
					update_post_meta( $post_id, 'scene_section1', $scene_section_details[0] );
					update_post_meta( $post_id, 'scene_section2', $scene_section_details[1] );
				}
				update_post_meta( $post_id, 'tutorial_id', $tutorial_id [ $i ] );
			}
		};
	}

	/**
	 * Create example figures for the tutorial.
	 *
	 * @param int $current_user_id The ID of the user to set as post author.
	 * @return void
	 */
	public function create_tutorial_figures( $current_user_id ) {

		global $wpdb;
		$figure_tutorial_id  = 45;
		$tutorial_figure_ids = array();

		// The tutorial_id of the modal, in each of the five scenes, that each type of figure is attached to.
		$figure_modal_tutorial_ids = array();
		// create_tutorial_modals() gives each scene seven modals numbered from ( $q + 1 ) * 7 + 9,
		// starting with the Image modal: 16, 23, 30, 37 and 44.
		$modal_tutorial_id_array = [ 16, 23, 30, 37, 44 ];
		// Keys of figure_details.json (not modal titles), in the order of the scene's first five modals.
		foreach ( [ 'Image', 'Video', 'Interactive Bar Chart', 'Interactive Line Chart', 'Code Block' ] as $a => $target_icon ) {
			$figure_modal_tutorial_ids[ $target_icon ] = array_map(
				function ( $id ) use ( $a ) {
					return $id + $a;
				},
				$modal_tutorial_id_array
			);
		}
		// It then gives each scene four interactive figure modals numbered from 200 + $q * 4.
		foreach ( self::TUTORIAL_FIGURE_TYPE_MODALS as $a => $target_icon ) {
			$figure_modal_tutorial_ids[ $target_icon ] = array_map(
				function ( $q ) use ( $a ) {
					return 200 + $q * 4 + $a;
				},
				range( 0, 4 )
			);
		}

		// Load the details of the figures to be saved as tutorial figures from a json.
		$figure_details_json_path = GRAPHIC_DATA_PLUGIN_DIR . 'example_files/tutorial/figure_details.json';
		$figure_details_json = file_get_contents( $figure_details_json_path ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		$figure_details_data = json_decode( $figure_details_json, true );

		// Iterate through each type of figure.
		foreach ( $figure_modal_tutorial_ids as $target_icon => $target_tutorial_id_array ) {
			if ( empty( $figure_details_data[ $target_icon ] ) ) {
				continue;
			}
			// Figures for the interactive figure modals get tutorial IDs from 300, clear of the
			// pages (100-102) and of the interactive figure modals (200-219).
			if ( in_array( $target_icon, self::TUTORIAL_FIGURE_TYPE_MODALS, true ) && $figure_tutorial_id < 300 ) {
				$figure_tutorial_id = 300;
			}
			$target_figure_details = $figure_details_data[ $target_icon ];
			$target_array_length = count( $target_figure_details );
			// Iterate through every figure in each figure type.
			for ( $b = 0; $b < $target_array_length; $b++ ) {
				$target_figure_details_element = $target_figure_details[ $b ];
				// Make a copy of each figure for every scene to which it is to be attached.
				for ( $q = 0; $q < 5; $q++ ) {
					// The other figures use tutorial IDs 45-99; any that do not fit there continue
					// from 300, so that they never take the tutorial IDs of the pages (100-102).
					if ( $figure_tutorial_id >= 100 && $figure_tutorial_id < 300 ) {
						$figure_tutorial_id = 300;
					}
					// Figures get tutorial IDs from 45 too, so match modals only.
					$tutorial_modal_id = $wpdb->get_var(
						$wpdb->prepare(
							"SELECT pm.post_id FROM {$wpdb->postmeta} pm INNER JOIN {$wpdb->posts} p ON p.ID = pm.post_id WHERE pm.meta_key = %s AND pm.meta_value = %s AND p.post_type = %s ORDER BY pm.post_id ASC LIMIT 1",
							'tutorial_id',
							$target_tutorial_id_array[ $q ],
							'modal',
						)
					);
					$tutorial_scene_id = $wpdb->get_var(
						$wpdb->prepare(
							"SELECT meta_value FROM {$wpdb->postmeta} WHERE meta_key = %s AND post_id = %d",
							'modal_scene',
							$tutorial_modal_id,
						)
					);
					$tutorial_instance_id = $wpdb->get_var(
						$wpdb->prepare(
							"SELECT meta_value FROM {$wpdb->postmeta} WHERE meta_key = %s AND post_id = %d",
							'modal_location',
							$tutorial_modal_id,
						)
					);

					$post_data = array(
						'post_title'   => $target_figure_details_element['title'],
						'post_type'    => 'figure',
						'post_status'  => 'publish',
						'post_author'  => $current_user_id,
					);

					// Insert the post and get its ID.
					$post_id = wp_insert_post( $post_data );

					// Check if post was created successfully.
					if ( ! is_wp_error( $post_id ) ) {
						update_post_meta( $post_id, 'tutorial_id', $figure_tutorial_id );

						// The fields of the Figure edit screen, as an author would fill them in.
						$details = $target_figure_details_element;
						$fields  = array(
							'figure_published'     => 'published',
							'location'             => (string) $tutorial_instance_id,
							'figure_scene'         => (string) $tutorial_scene_id,
							'figure_modal'         => (string) $tutorial_modal_id,
							'figure_tab'           => (string) $details['figure_tab'],
							'figure_order'         => (string) $details['figure_order'],
							'figure_path'          => $details['figure_path'],
							'figure_title'         => $details['title'],
							'figure_caption_short' => $details['figure_caption_short'],
							'figure_caption_long'  => $details['figure_caption_long'],
						);
						foreach ( array( 'figure_science_info', 'figure_data_info' ) as $fieldset ) {
							$fields += isset( $details[ $fieldset ] ) && is_array( $details[ $fieldset ] ) ? $details[ $fieldset ] : array();
						}
						$needs_render = false;
						switch ( $details['figure_path'] ) {
							case 'Code':
								$fields['figure_code'] = $details['figure_code'];
								break;
							case 'External':
								$fields['figure_external_url'] = $details['figure_external_url'];
								$fields['figure_external_alt'] = $details['figure_external_alt'];
								break;
							case 'Internal':
								$fields['figure_image'] = $this->copy_image_to_media_library( $details['figure_image'], $figure_tutorial_id, $tutorial_instance_id );
								break;
							case 'Interactive':
								$arguments = $this->create_tutorial_interactive_figure( $post_id, $details, $figure_tutorial_id, $tutorial_instance_id );
								if ( null !== $arguments ) {
									$fields['figure_interactive_arguments'] = (string) wp_json_encode( $arguments, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE );
									$needs_render                           = true;
									foreach ( $arguments as $pair ) {
										if ( 'graphType' === $pair[0] ) {
											$fields['plotFields'] = (string) $pair[1];
										}
									}
								}
								break;
						}
						$this->save_tutorial_figure_fields( $post_id, $fields );

						// The saved interactive figure and the standalone HTML files are built
						// in the browser with the Figure edit screen's own code, when the
						// settings page reloads (see admin/js/tutorial-figures.js).
						if ( $needs_render ) {
							update_post_meta( $post_id, Graphic_Data_Figure_Html_Rebuild::RENDER_META_KEY, '1' );
						}
						$tutorial_figure_ids[] = $post_id;
						if ( ! isset( $this->tutorial_figures_by_instance[ $target_icon ][ $b ][ (int) $tutorial_instance_id ] ) ) {
							$this->tutorial_figures_by_instance[ $target_icon ][ $b ][ (int) $tutorial_instance_id ] = $post_id;
						}

						// The standalone HTML files go in wp-content/data/figure_{$post_id}/
						// whatever the figure type, so every figure's folder is tracked for cleanup.
						$this->record_tutorial_figure_data_folder( $post_id );

						++$figure_tutorial_id;
					}
				}
			}
		}

		Graphic_Data_Figure_Html_Rebuild::enqueue( $tutorial_figure_ids );
	}

	/**
	 * Fills in the content of the tutorial pages, once their figures exist: a cover image with
	 * the welcome text, two columns, and three Graphic Data figures (the first line chart, the
	 * first bar chart and the first map), each with a short paragraph above it. Each page shows
	 * the copies of the figures that belong to its own instance.
	 *
	 * The content is example_files/tutorial/page_content.html: blocks as the block editor saves
	 * them, with {{TOKENS}} for the image and the figures. The figures are Graphic Data - Figure
	 * blocks at 70% width (not used on mobile), aligned left. Run after
	 * create_tutorial_standard_pages() and create_tutorial_figures().
	 *
	 * @return void
	 */
	public function fill_tutorial_pages() {
		$template = file_get_contents( GRAPHIC_DATA_PLUGIN_DIR . 'example_files/tutorial/page_content.html' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		if ( false === $template ) {
			return;
		}
		$figure_keys = array(
			'LINE' => 'Interactive Line Chart',
			'BAR'  => 'Interactive Bar Chart',
			'MAP'  => 'Interactive Map',
		);

		$pages = get_posts(
			array(
				'post_type'      => 'page',
				'post_status'    => 'any',
				'posts_per_page' => -1,
				'meta_query'     => array( // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query
					array(
						'key'     => 'tutorial_id',
						'value'   => array( 100, 101, 102 ),
						'compare' => 'IN',
					),
				),
			)
		);

		foreach ( $pages as $page ) {
			$instance_id = (int) get_post_meta( $page->ID, 'scene_location', true );
			$tokens      = array(
				'{{IMAGE_ID}}'  => (string) (int) $this->tutorial_page_image_id,
				'{{IMAGE_URL}}' => esc_url( (string) wp_get_attachment_url( $this->tutorial_page_image_id ) ),
			);
			foreach ( $figure_keys as $token => $figure_key ) {
				$copies = $this->tutorial_figures_by_instance[ $figure_key ][0] ?? array();
				// The block editor gives each block its own instance ID.
				$tokens[ '{{' . $token . '_FIGURE_ID}}' ]   = (string) (int) ( $copies[ $instance_id ] ?? ( $copies ? reset( $copies ) : 0 ) );
				$tokens[ '{{' . $token . '_INSTANCE_ID}}' ] = wp_generate_uuid4();
			}
			wp_update_post(
				array(
					'ID'           => $page->ID,
					'post_content' => wp_slash( strtr( rtrim( $template ), $tokens ) ),
				)
			);
		}
	}

	/**
	 * Saves a tutorial figure's fields as the Figure edit screen saves them: every field of
	 * the edit screen, blank fields with the edit screen's defaults, each value cleaned the
	 * way the edit screen cleans it. This is how a bulk import saves the fields too (see
	 * Graphic_Data_Transfer_Tsv), and uses its list of the edit screen's fields.
	 *
	 * @param int   $post_id Figure post ID.
	 * @param array $values  Field values by field ID; the fields of fieldsets by their own IDs.
	 * @return void
	 */
	private function save_tutorial_figure_fields( $post_id, array $values ) {
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-transfer-tsv.php';
		if ( ! class_exists( 'Exopite_Simple_Options_Framework_Sanitize' ) ) {
			require_once plugin_dir_path( __DIR__ ) . 'admin/exopite-simple-options/sanitize-class.php';
		}
		$sanitizer = new Exopite_Simple_Options_Framework_Sanitize( false, '', array(), array() );

		$meta = array();
		foreach ( Graphic_Data_Transfer_Tsv::get_columns( 'figure' ) as $name => $column ) {
			if ( in_array( $column['kind'], array( 'ref', 'existing', 'title', 'slug', 'data' ), true ) ) {
				continue;
			}
			$value = isset( $values[ $name ] ) ? (string) $values[ $name ] : '';
			if ( '' === $value && null !== $column['default'] && ! in_array( $column['kind'], array( 'post', 'term' ), true ) ) {
				$value = $column['default'];
			}
			// Code is saved exactly as written, as the edit screen saves it.
			if ( 'code' !== $column['kind'] ) {
				$value = $sanitizer->sanitize( $column['field'], $value );
			}
			if ( '' !== $column['parent'] ) {
				$meta[ $column['parent'] ][ $name ] = $value;
			} else {
				$meta[ $name ] = $value;
			}
		}
		if ( isset( $values['plotFields'] ) ) {
			$meta['plotFields'] = $values['plotFields'];
		}

		foreach ( $meta as $key => $value ) {
			update_post_meta( $post_id, $key, wp_slash( $value ) );
		}
	}

	/**
	 * Saves the data file of an Interactive tutorial figure and returns its settings.
	 *
	 * Bar and line graphs, and tables, copy a JSON and CSV data file; maps copy a GeoJSON file;
	 * sliders and image galleries bring their images into the Media Library, and their settings
	 * get the images' fields as the edit screen's image picker fills them in. The saved figure
	 * is built from the settings later, in the browser (see create_tutorial_figures()).
	 *
	 * @param int   $post_id              Figure post ID.
	 * @param array $details              The figure's entry in figure_details.json.
	 * @param int   $figure_tutorial_id   Tutorial ID of the figure, recorded on its images.
	 * @param int   $tutorial_instance_id ID of the instance that the figure belongs to.
	 * @return array|null The settings, as [name, value] pairs, or null if the data file could not be copied.
	 */
	private function create_tutorial_interactive_figure( $post_id, array $details, $figure_tutorial_id, $tutorial_instance_id ) {
		$arguments  = $details['figure_interactive_arguments'];
		$graph_type = '';
		foreach ( $arguments as $pair ) {
			if ( 'graphType' === $pair[0] ) {
				$graph_type = $pair[1];
			}
		}

		// The editor's graphType values (see includes/figures/js/interactive/), not modal
		// titles, so they must match it exactly.
		switch ( $graph_type ) {
			case 'Leaflet map':
				$geojson_path = $this->copy_geojson_to_data_folder( $details['uploaded_geojson_path'], $post_id );
				if ( false === $geojson_path ) {
					return null;
				}
				// As custom_file_upload_handler() records an uploaded GeoJSON file.
				update_post_meta( $post_id, 'uploaded_path_geojson', $geojson_path );
				update_post_meta( $post_id, 'uploaded_path_json', $geojson_path );
				update_post_meta( $post_id, 'uploaded_file', basename( $geojson_path ) );
				return $arguments;

			case 'Image Comparison Slider':
			case 'Image Carousel':
				// Sliders and image galleries have no data file.
				return $this->fill_tutorial_image_arguments( $arguments, $details['tutorial_images'], $figure_tutorial_id, $tutorial_instance_id );

			default:
				// Bar and line graphs, and tables.
				$figure_file_path = $this->copy_files_to_data_folder( $details['uploaded_file_path'], $post_id );
				if ( false == $figure_file_path ) {
					return null;
				}
				update_post_meta( $post_id, 'uploaded_path_json', $figure_file_path . '.json' );
				update_post_meta( $post_id, 'uploaded_path_csv', $figure_file_path . '.csv' );
				update_post_meta( $post_id, 'uploaded_file', basename( $figure_file_path ) . '.json' );
				return $arguments;
		}
	}

	/**
	 * Copies a tutorial GeoJSON file into a figure's data folder.
	 *
	 * @param string $file_path Plugin-relative path to the file, without its .geojson extension.
	 * @param int    $post_id   ID of the figure whose folder receives the file.
	 * @return string|false Absolute path of the copied file, or false if the copy failed.
	 */
	private function copy_geojson_to_data_folder( $file_path, $post_id ) {
		$tutorial_folder = WP_CONTENT_DIR . '/data/figure_' . $post_id;
		if ( ! file_exists( $tutorial_folder ) ) {
			wp_mkdir_p( $tutorial_folder );
		}

		$destination = $tutorial_folder . '/' . basename( $file_path ) . '.geojson';
		if ( ! file_exists( $destination ) && ! copy( GRAPHIC_DATA_PLUGIN_DIR . $file_path . '.geojson', $destination ) ) {
			return false;
		}
		$this->record_tutorial_figure_data_folder( $post_id );
		return $destination;
	}

	/**
	 * Fills in the Media Library fields of a slider's or image gallery's
	 * settings: AttachmentId, Url, Srcset, Width and Height for each image, as the Figure edit
	 * screen does when an image is chosen (see addLibraryImageFields() in
	 * includes/figures/js/interactive/image-figure-settings.js), with the display image that
	 * its image picker gets from graphic_data_carousel_display_image().
	 *
	 * @param array $arguments            Settings, as [name, value] pairs.
	 * @param array $tutorial_images      Plugin-relative image paths keyed by settings prefix, e.g. 'CarouselImage1'.
	 * @param int   $figure_tutorial_id   Tutorial ID recorded on newly copied images.
	 * @param int   $tutorial_instance_id ID of the instance that the figure belongs to.
	 * @return array The settings with the image fields filled in.
	 */
	private function fill_tutorial_image_arguments( array $arguments, array $tutorial_images, $figure_tutorial_id, $tutorial_instance_id ) {
		$images = array();
		foreach ( $tutorial_images as $prefix => $image_path ) {
			$attachment_id = $this->get_tutorial_figure_attachment( $image_path, $figure_tutorial_id, $tutorial_instance_id );
			$image = $attachment_id ? graphic_data_carousel_display_image( $attachment_id ) : null;
			if ( is_array( $image ) ) {
				$images[ $prefix ] = $image + array( 'id' => $attachment_id );
			}
		}

		foreach ( $arguments as $index => $pair ) {
			foreach ( $images as $prefix => $image ) {
				$fields = array(
					$prefix . 'AttachmentId' => (string) $image['id'],
					$prefix . 'Url'          => $image['src'],
					$prefix . 'Srcset'       => $image['srcset'],
					$prefix . 'Width'        => (string) $image['width'],
					$prefix . 'Height'       => (string) $image['height'],
				);
				if ( isset( $fields[ $pair[0] ] ) ) {
					$arguments[ $index ][1] = $fields[ $pair[0] ];
				}
			}
		}
		return $arguments;
	}

	/**
	 * Copies a tutorial image into the Media Library once per instance, and returns its
	 * attachment ID.
	 *
	 * @param string $image_path           Plugin-relative path to the image.
	 * @param int    $figure_tutorial_id   Tutorial ID recorded on the image if it is copied now.
	 * @param int    $tutorial_instance_id ID of the instance that the image is associated with.
	 * @return int Attachment ID, or 0 if the image could not be copied.
	 */
	private function get_tutorial_figure_attachment( $image_path, $figure_tutorial_id, $tutorial_instance_id ) {
		$instance_key = (int) $tutorial_instance_id;
		if ( ! isset( $this->tutorial_figure_attachments[ $instance_key ][ $image_path ] ) ) {
			$url = $this->copy_image_to_media_library( $image_path, $figure_tutorial_id, $tutorial_instance_id );
			$this->tutorial_figure_attachments[ $instance_key ][ $image_path ] = $url ? attachment_url_to_postid( $url ) : 0;
		}
		return $this->tutorial_figure_attachments[ $instance_key ][ $image_path ];
	}

	/**
	 * Create an example about page for the tutorial, if such a page does not already exist.
	 *
	 * @param int $current_user_id The ID of the user to set as post author.
	 * @return void
	 */
	public function create_tutorial_about_page( $current_user_id ) {
		global $wpdb;
		$about_page_count = $wpdb->get_var(
			"SELECT COUNT(*) FROM {$wpdb->posts} WHERE post_type = 'about' AND post_status IN ('publish', 'draft', 'trash')"
		);
		if ( $about_page_count > 0 ) {
			return;
		}

		$post_data = array(
			'post_title'   => 'About Graphic Data',
			'post_type'    => 'about',
			'post_status'  => 'publish',
			'post_author'  => $current_user_id,
		);

		$central_about_box = array(
			'aboutMain' => 'Graphic Data is an open-source framework for combining artwork with data in a way that is: 1) easy (and attractive!) to use by web users and 2) easy to use by those tasked with entering content. This framework is intended for the small-yet-mighty organizations and people who have big website ambitions, but don\'t necessarily have big website capacity.',
			'aboutDetail' => 'This is an example of what you can do with an About page. Want to edit it? Just hit the "Edit About Page" above.',
		);

		$about_box_1 = array(
			'aboutBoxTitle1' => 'Graphic Data Credits',
			'aboutBoxMain1' => 'You can have up to ten boxes of additional information within the About page. In this box, we\'ll delve into the mysterious yet intriguing creators of the Graphic Data software. The lead Software Dude is mighty <a href="https://github.com/superjai" target="_blank">Jai Ranganathan</a> with the other Software Dude being crafty <a href="https://github.com/robbiecarroll" target="_blank">Robbie Carroll</a>. There have been additional contributions by the stealthy <a href="https://github.com/skanda-vasishta" target="_blank">Skanda Vasishta</a>.',
			'aboutBoxDetail1' => 'Any questions or comments? You can get a hold of Jai at jai.ranganathan@noaa.gov.',
		);
		$about_box_2 = array(
			'aboutBoxTitle2' => 'Learn More',
			'aboutBoxMain2' => 'Want to learn more about Graphic Data? Well, you are in luck, because we have a ton of handy-dandy training materials that you can find <a href="https://ioos.github.io/sanctuarywatch_graphicdata/" target="_blank">here!</a>',
			'aboutBoxDetail2' => '',
		);

		// Insert the post and get its ID.
		$post_id = wp_insert_post( $post_data );

		// Check if post was created successfully.
		if ( ! is_wp_error( $post_id ) ) {
			update_post_meta( $post_id, 'about_published', 'published' );
			update_post_meta( $post_id, 'post_type', 'about' ); // needed? Unclear.
			update_post_meta( $post_id, 'centralAbout', $central_about_box );
			update_post_meta( $post_id, 'numberAboutBoxes', 2 );
			update_post_meta( $post_id, 'aboutBox1', $about_box_1 );
			update_post_meta( $post_id, 'aboutBox2', $about_box_2 );
			update_post_meta( $post_id, 'tutorial_id', '1000' ); // An arbitary number that is clearly higher than any other tutorial post id.
		}
	}

	/**
	 * Create example modals for the tutorial.
	 *
	 * @param int $current_user_id The ID of the user to set as post author.
	 * @return void
	 */
	public function create_tutorial_modals( $current_user_id ) {
		global $wpdb;
		$initial_array = array();
		$initial_array['post_title'] = [ 'Example Scene 1 (Default)', 'Example Scene 2 (Table)', 'Example Scene 3 (Space)' ];
		$initial_array['modal_location'] = 3;
		$initial_array['modal_scene'] = 6;
		$initial_array['modal_icons'] = [ 'Default', 'Table', 'Space' ];
		$initial_array['modal_icon_order'] = [ 1, 2, 3 ];
		$initial_array['icon_function'] = [ 'Scene', 'Scene', 'Scene' ];
		$initial_array['icon_scene_out'] = [ 7, 8, 9 ];
		$initial_array['tutorial_id'] = [ 12, 13, 14 ];
		$this->write_modals_to_database( $initial_array, $current_user_id );

		$modal_location = [ 3, 3, 3, 4, 5 ];
		$modal_scene = [ 7, 8, 9, 10, 11 ];
		$icon_page_out = [ 100, 100, 100, 101, 102 ];
		// default scene: 12.
		for ( $q = 0; $q < 5; $q++ ) {
			$repeat_array = array();

			$tutorial_scene_id = $wpdb->get_var(
				$wpdb->prepare(
					"SELECT pm.post_id FROM {$wpdb->postmeta} pm INNER JOIN {$wpdb->posts} p ON p.ID = pm.post_id WHERE pm.meta_key = %s AND pm.meta_value = %s AND p.post_type = %s ORDER BY pm.post_id ASC LIMIT 1",
					'tutorial_id',
					$modal_scene[ $q ],
					'scene',
				)
			);
			$scene_title = get_the_title( $tutorial_scene_id );
			$repeat_array['post_title'] = [ 'Image', 'Video', 'Bar Chart', 'Line Chart', 'Code Block', 'External Link', 'Page' ];
			$repeat_array['modal_location'] = $modal_location[ $q ];
			$repeat_array['modal_scene'] = $modal_scene[ $q ];
			$repeat_array['icon_page_out'] = [ '', '', '', '', '', '', $icon_page_out[ $q ] ];
			$repeat_array['modal_icons'] = [ 'Image', 'Video', 'Interactive-Bar-Chart', 'Interactive-Line-Chart', 'Code-Block', 'External-Link', 'Page' ];
			if ( $q > 2 ) {
				$repeat_array['icon_toc_section'] = [ 1, 2, 1, 2, 1, 2, 1 ];
			}
			$repeat_array['modal_icon_order'] = [ 1, 1, 1, 1, 1, 1, 1 ];
			$repeat_array['icon_function'] = [ 'Modal', 'Modal', 'Modal', 'Modal', 'Modal', 'External URL', 'Page' ];
			$repeat_array['modal_tagline'] = [
				'Within the iron fist of the Graphic Data organizational structure, Scenes contain multiple Modals. A modal defines what happens when you click on an icon in the scene. One option is for a modal window, which is this pop out box that has opened on the screen. This particular box is the Image Modal, which is here to show you - with humbleness and grace - various ways you can display images. You\'ll also notice that this particular window contains multiple tabs. To see how this modal is put together, click the Edit Modal link that is above and to the right.',
				'If you remember one thing about the mind-bending vastness of Graphic Data (and also space), remember this: Scenes contain multiple Modals. Modals define what happens with clickable icons. In this case, we\'re highlighting Graphic Data\'s ability to show videos. This particular implementation of the video is just a special case of the Code Block, another modal option in this scene.  To see how this modal is put together, click the Edit Modal link that is above and to the right.',
				'Despite all of our technological progress, there are no bars in space (that we know of, anyway). It is for this reason (and solely for this reason) that we have included the ability to show interactive bar charts within Graphic Data. There are only a billion different options we have available for the bar charts, so the three tabs below are just examples - though they are mighty examples, showing off stacked bars, stacked categories, error bars and more. To see how this modal is put together, click the Edit Modal link that is above and to the right.',
				'If I have said it once, I have said it a thousand times - Scenes contain Modals. Modals can do all kind of things: open a new web page, open a new scene, open a new line of credit, etc. (we\'re still working on the last one). This particular modal opens a window that shows a handy-dandy interactive line chart. Graphic Data has a lot of options available for line charts, and the three tabs below show off a few of them: lines by the dozen, markers and spread, and an evaluation period with its own status and trends. See below for more information, but only if you dare! To see how this modal is put together, click the Edit Modal link that is above and to the right.',
				'Okay, time for some real talk. We, the fastidious creators of Graphic Data, have done our absolute best to anticipate what users of our humble software might need. But have we thought of everything? Well, almost everything. But for everything else, we have created something called the Code Block, which allows you to inject your own custom web magic into a modal window.  To see how this modal is put together, click the Edit Modal link that is above and to the right.',
				'',
				'',
			];
			$repeat_array['modal_info_entries'] = 2;
			$repeat_array['modal_photo_entries'] = 3;
			$repeat_array['modal_tab_number'] = [ 2, 1, 3, 3, 1, 1, 1 ];
			$repeat_array['modal_tab_title1'] = [ 'Internal link', 'Video', 'Stacked Bars', 'Many Lines', 'Code Block', 'External Link', 'Page' ];
			$repeat_array['modal_tab_title2'] = [ 'External link', '', 'Stacked Categories', 'Markers and Spread', '', '', '' ];
			$repeat_array['modal_tab_title3'] = [ '', '', 'Error Bars', 'Evaluation Period', '', '', '' ];
			$min_id = ( $q + 1 ) * 7 + 9;
			$max_id = ( $q + 1 ) * 7 + 15;
			$repeat_array['tutorial_id'] = range( $min_id, $max_id );
			$this->write_modals_to_database( $repeat_array, $current_user_id );

			// Interactive figure modals (Table, Map, Slider, Gallery). The table and map modals have three tabs; the slider and gallery modals have one.
			// These get tutorial IDs 200-219 (four per scene) so that the numbering of the
			// modals above, which create_tutorial_figures() relies on, is left untouched.
			$figure_type_array = array();
			$figure_type_array['post_title'] = [ 'Table', 'Map', 'Slider', 'Image Gallery' ];
			$figure_type_array['modal_location'] = $modal_location[ $q ];
			$figure_type_array['modal_scene'] = $modal_scene[ $q ];
			$figure_type_array['modal_icons'] = [ 'Table', 'Map', 'Slider', 'Gallery' ];
			if ( $q > 2 ) {
				$figure_type_array['icon_toc_section'] = [ 2, 1, 2, 1 ];
			}
			$figure_type_array['modal_icon_order'] = [ 1, 1, 1, 1 ];
			$figure_type_array['icon_function'] = [ 'Modal', 'Modal', 'Modal', 'Modal' ];
			$figure_type_array['modal_tagline'] = [
				'Rows! Columns! Cells! Behold the humble table, the unsung workhorse of data presentation since long before humanity first slipped the surly bonds of Earth. Graphic Data lets you turn a plain old spreadsheet into a table that your visitors can sort, filter, and even download for their own inscrutable purposes. This modal has three tabs, each showing off a different table trick, so click around. To see how this modal is put together, click the Edit Modal link that is above and to the right.',
				'Lost in space? We\'ve all been there. Fortunately, Graphic Data can display interactive maps, so at least your visitors will know where they are (even if you don\'t). Bring in your geographic data, pick a basemap, add a legend, and presto - you have a map that users can pan, zoom, and click to their heart\'s content. Each of the three tabs below highlights a different flavor of map. To see how this modal is put together, click the Edit Modal link that is above and to the right.',
				'Space is big. Really big. But you know what else is big? Change. That is why Graphic Data lets you compare two images with a slider. Grab the handle and drag it back and forth to reveal the differences between a pair of images - before and after, then and now, day and night. Mesmerizing, isn\'t it? Try not to spend the rest of your shift doing it. To see how this modal is put together, click the Edit Modal link that is above and to the right.',
				'Every great space explorer needs a scrapbook, and this one is ours. The image gallery lets you bundle a whole collection of images into a single carousel that your visitors can flip through at their leisure, captions and all. Think of it as a slide show at your aunt\'s house, but with fewer vacation photos of the Grand Canyon and more nebulae. To see how this modal is put together, click the Edit Modal link that is above and to the right.',
			];
			$figure_type_array['modal_info_entries'] = 2;
			$figure_type_array['modal_photo_entries'] = 3;
			$figure_type_array['modal_tab_number'] = [ 3, 3, 1, 1 ];
			$figure_type_array['modal_tab_title1'] = [ 'Simple Table', 'Points', 'Before and After', 'Space Art' ];
			$figure_type_array['modal_tab_title2'] = [ 'Filter and Sort', 'Polygons', '', '' ];
			$figure_type_array['modal_tab_title3'] = [ 'Download Data', 'Basemaps', '', '' ];
			$figure_type_array['tutorial_id'] = range( 200 + $q * 4, 203 + $q * 4 );
			$this->write_modals_to_database( $figure_type_array, $current_user_id );
		}
	}

	/**
	 * Creates tutorial modal posts and writes their metadata to the database.
	 *
	 * Iterates over a structured array of modal data and inserts each entry as a
	 * WordPress post of type 'modal'. For each successfully created post, sets
	 * post meta fields based on the keys present in $modal_array.
	 *
	 * @param array $modal_array      Associative array of modal field data, keyed by
	 *                                field name with indexed sub-arrays per modal entry.
	 *                                Expected keys include: 'post_title', 'tutorial_id',
	 *                                'modal_location', 'modal_scene', 'modal_icons',
	 *                                'modal_icon_order', 'icon_function', 'icon_scene_out'.
	 * @param int   $current_user_id  The WordPress user ID to set as the post author.
	 * @return void
	 */
	public function write_modals_to_database( $modal_array, $current_user_id ) {
		global $wpdb;

		$modal_info1 = array(
			'modal_info_text1' => 'More information',
			'modal_info_url1'  => 'https://en.wikipedia.org/wiki/Space_settlement',
		);
		$modal_info2 = array(
			'modal_info_text2' => 'You can have up to 6 links',
			'modal_info_url2'  => 'https://en.wikipedia.org/wiki/The_Power_of_Six',
		);
		$modal_photo1 = array(
			'modal_photo_location1' => 'External',
			'modal_photo_text1' => 'An illustrative image outside of the site',
			'modal_photo_url1'  => 'https://nss.org/settlement/nasa/70sArtHiRes/70sArt/Cylinder_Interior_AC75-1086_1920.jpg',
			'modal_photo_internal1' => '',
		);
		$modal_photo2 = array(
			'modal_photo_location2' => 'Internal',
			'modal_photo_text2' => 'An illustrative image within the site',
			'modal_photo_url2'  => '',
			'modal_photo_internal2' => '',
		);
		$modal_photo3 = array(
			'modal_photo_location3' => 'External',
			'modal_photo_text3' => 'You can have up to 6 links here too',
			'modal_photo_url3'  => 'https://nss.org/settlement/nasa/70sArtHiRes/70sArt/Torus_Cutaway_AC75-1086-1_5725.jpg',
			'modal_photo_internal3' => '',
		);

		$i_max = count( $modal_array['post_title'] );

		for ( $i = 0; $i < $i_max; $i++ ) {
			$post_data = array(
				'post_title'   => $modal_array['post_title'][ $i ],
				'post_type'    => 'modal',
				'post_status'  => 'publish',
				'post_author'  => $current_user_id,
			);

			// Insert the post and get its ID.
			$post_id = wp_insert_post( $post_data );

			// Check if post was created successfully.
			if ( ! is_wp_error( $post_id ) ) {
				update_post_meta( $post_id, 'modal_published', 'published' );
				update_post_meta( $post_id, 'post_type', 'modal' ); // needed? Unclear.
				$modal_array_keys = array_keys( $modal_array );
				foreach ( $modal_array_keys as $key ) {
					switch ( $key ) {
						case 'modal_location':
							$tutorial_instance_id = $wpdb->get_var(
								$wpdb->prepare(
									"SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = %s AND meta_value = %s",
									'tutorial_id',
									$modal_array['modal_location'],
								)
							);
							update_post_meta( $post_id, 'modal_location', $tutorial_instance_id );
							break;
						case 'modal_scene':
							$tutorial_scene_id = $wpdb->get_var(
								$wpdb->prepare(
									"SELECT pm.post_id FROM {$wpdb->postmeta} pm INNER JOIN {$wpdb->posts} p ON p.ID = pm.post_id WHERE pm.meta_key = %s AND pm.meta_value = %s AND p.post_type = %s ORDER BY pm.post_id ASC LIMIT 1",
									'tutorial_id',
									$modal_array['modal_scene'],
									'scene',
								)
							);
							update_post_meta( $post_id, 'modal_scene', $tutorial_scene_id );
							break;
						case 'modal_icons':
							update_post_meta( $post_id, 'modal_icons', $modal_array['modal_icons'][ $i ] );
							break;
						case 'modal_tagline':
							update_post_meta( $post_id, 'modal_tagline', $modal_array['modal_tagline'][ $i ] );
							break;
						case 'modal_icon_order':
							update_post_meta( $post_id, 'modal_icon_order', $modal_array['modal_icon_order'][ $i ] );
							break;
						case 'icon_function':
							update_post_meta( $post_id, 'icon_function', $modal_array['icon_function'][ $i ] );

							if ( 'Scene' == $modal_array['icon_function'][ $i ] ) {
								$tutorial_scene_out_id = $wpdb->get_var(
									$wpdb->prepare(
										"SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = %s AND meta_value = %s",
										'tutorial_id',
										$modal_array['icon_scene_out'][ $i ],
									)
								);
								update_post_meta( $post_id, 'icon_scene_out', $tutorial_scene_out_id );
							} elseif ( 'Page' == $modal_array['icon_function'][ $i ] ) {
								$tutorial_page_out_id = $wpdb->get_var(
									$wpdb->prepare(
										"SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = %s AND meta_value = %s",
										'tutorial_id',
										$modal_array['icon_page_out'][ $i ],
									)
								);
								update_post_meta( $post_id, 'icon_page_out', $tutorial_page_out_id );
							} elseif ( 'External URL' == $modal_array['icon_function'][ $i ] ) {
								update_post_meta( $post_id, 'icon_external_url', 'https://ioos.github.io/sanctuarywatch_graphicdata/' );
							}
							break;
						case 'post_title':
							update_post_meta( $post_id, 'post_title', $modal_array['post_title'][ $i ] ); // This line is only needed because post title is added to the post meta table for regular posts, where it is used for several operations.
							break;
						case 'modal_info_entries':
							update_post_meta( $post_id, 'modal_info_entries', $modal_array['modal_info_entries'] );
							update_post_meta( $post_id, 'modal_info1', $modal_info1 );
							update_post_meta( $post_id, 'modal_info2', $modal_info2 );
							for ( $q = 3; $q < 7; $q++ ) {
								$meta_key = 'modal_info' . $q;
								update_post_meta( $post_id, $meta_key, $this->create_blank_array( $meta_key ) );
							}
							break;
						case 'modal_photo_entries':
							update_post_meta( $post_id, 'modal_photo_entries', $modal_array['modal_photo_entries'] );

							update_post_meta( $post_id, 'modal_photo1', $modal_photo1 );
							$modal_photo2['modal_photo_internal2'] = $this->copy_image_to_media_library( 'example_files/tutorial/tutorial_image1.jpg', $modal_array['tutorial_id'][ $i ], $tutorial_instance_id );
							update_post_meta( $post_id, 'modal_photo2', $modal_photo2 );
							update_post_meta( $post_id, 'modal_photo3', $modal_photo3 );
							for ( $q = 4; $q < 7; $q++ ) {
								$meta_key = 'modal_photo' . $q;
								update_post_meta( $post_id, $meta_key, $this->create_blank_array( $meta_key ) );
							}
							break;
						case 'modal_tab_number':
							if ( 5 != $i ) { // We don't want modal tab recorded for link out modals.
								update_post_meta( $post_id, 'modal_tab_number', $modal_array['modal_tab_number'][ $i ] );
							}
							break;
						case 'modal_tab_title1':
							if ( 5 != $i ) { // We don't want modal tab title recorded for link out modals.
								// Record every non-empty tab title (up to six) supplied for this modal.
								for ( $t = 1; $t < 7; $t++ ) {
									$tab_title_key = 'modal_tab_title' . $t;
									if ( ! empty( $modal_array[ $tab_title_key ][ $i ] ) ) {
										update_post_meta( $post_id, $tab_title_key, $modal_array[ $tab_title_key ][ $i ] );
									}
								}
							}
							break;
						case 'icon_toc_section':
							update_post_meta( $post_id, 'icon_toc_section', $modal_array['icon_toc_section'][ $i ] );
							break;
						case 'tutorial_id':
							update_post_meta( $post_id, 'tutorial_id', $modal_array['tutorial_id'][ $i ] ); // This line is only needed because post title is added to the post meta table for regular posts, where it is used for several operations.
							break;
					}
				}
			}
		};
	}

	/**
	 * The alternative text of a tutorial image, for people who can't see it.
	 *
	 * Those of sliders and image galleries have their own in figure_details.json.
	 *
	 * @param string $path Path of the image.
	 * @return string Alternative text, or an empty string if the image isn't listed here.
	 */
	private function get_image_alt( $path ) {
		$torus = 'A painting of the inside of a toroidal space colony, with homes, trees and a lake under a curved, windowed ceiling.';
		$texts = array(
			'instance_tile1.jpg'          => 'Two people stand arm in arm and look out at the red landscape of Mars.',
			'instance_tile2.jpg'          => 'An astronaut with a jetpack flies up through a deep red canyon on Mars, towards people and a rover on the rim.',
			'instance_tile3.jpg'          => 'Two people ride in a round, glass-walled cable car past the red cliffs of Mars.',
			'overview-scene.svg'          => 'Three robots float in a space station, in front of a window with a view of a planet.',
			'default-scene.svg'           => 'Twelve labeled circles in three rows, on a blue background.',
			'table-scene2.svg'            => 'A dark control panel, with a screen that lists twelve types of content in a table.',
			'space-colony-dome-scene.svg' => 'A domed colony on a red planet, with rovers on the ground and aircraft in the sky.',
			'spaceship-scene.svg'         => 'A spaceship in front of an orange planet, with portraits of aliens and astronauts above and below it.',
			'space-colony-scene.svg'      => 'A futuristic city in the desert of another planet, with round pictures of vehicles and buildings around it.',
			'tutorial_image1.jpg'         => 'A painting of a cylindrical space station with large ring-shaped mirrors, set against a starry sky.',
			'tutorial_image2.jpg'         => 'A painting of green farmland and a winding river inside a cylindrical space colony, with two moons beyond its windows.',
			'tutorial_image3.png'         => 'Three charts of how often coronal mass ejections of each mass were counted by the catalogs ARTEMIS, CDAW and CORIMP: in total, in solar cycle 23 and in cycle 24. Most had a mass of about 10 to the power of 14 to 15 grams.',
			'torus_space_station.jpg'     => $torus,
			'slider_torus_day.jpg'        => $torus,
			'slider_torus_blueprint.jpg'  => 'A white-on-blue blueprint drawing of the inside of a toroidal space colony.',
			'slider_station_restored.jpg' => 'A painting of a cylindrical space station with large ring-shaped mirrors, set against a starry sky.',
			'slider_valley_day.jpg'       => 'A painting of rolling green farmland and a winding river inside a cylindrical space colony.',
		);
		return $texts[ basename( $path ) ] ?? '';
	}

	/**
	 * Copies an image file from the plugin directory to the WordPress media library.
	 *
	 * This method takes an image file from within the plugin's directory structure,
	 * uploads it to the WordPress media library, generates the necessary attachment
	 * metadata (including image sizes), and associates it with a tutorial ID for
	 * later reference or cleanup.
	 *
	 * @since 1.0.0
	 *
	 * @param string $plugin_relative_path The relative path to the image file from the plugin's includes directory.
	 *                                     Example: '../example_files/tutorial/image.jpg'
	 * @param int    $tutorial_id          The tutorial ID to associate with this media library item.
	 *                                     This is stored in post meta to keep track of tutorial media.
	 * @param int    $instance_id          The instance post ID to associate with the uploaded attachment.
	 *
	 * @return string|false The URL of the uploaded attachment on success, false on failure.
	 *                      Failure can occur if the source file doesn't exist or if
	 *                      the upload process encounters an error.
	 */
	public function copy_image_to_media_library( $plugin_relative_path, $tutorial_id, $instance_id ) {
		$plugin_image_path = GRAPHIC_DATA_PLUGIN_DIR . $plugin_relative_path;

		if ( ! file_exists( $plugin_image_path ) ) {
			return false;
		}

		$filename = basename( $plugin_image_path );
		$upload_file = wp_upload_bits( $filename, null, file_get_contents( $plugin_image_path ) );

		if ( $upload_file['error'] ) {
			return false;
		}

		$attachment_data = array(
			'post_mime_type' => $upload_file['type'],
			'post_title'     => sanitize_file_name( pathinfo( $filename, PATHINFO_FILENAME ) ),
			'post_content'   => '',
			'post_status'    => 'inherit',
		);

		$attachment_id = wp_insert_attachment( $attachment_data, $upload_file['file'] );
		$attachment_metadata = wp_generate_attachment_metadata( $attachment_id, $upload_file['file'] );
		wp_update_attachment_metadata( $attachment_id, $attachment_metadata );

		update_post_meta( $attachment_id, '_wp_attachment_image_alt', $this->get_image_alt( $plugin_relative_path ) );

		// Add a flag to the post meta table so that we can find this media library item if we need to delete it later.
		update_post_meta( $attachment_id, 'image_tutorial_id', $tutorial_id );

		// Add the instance id to the post meta table so that we can find this media library item if we need to delete it later.
		update_post_meta( $attachment_id, 'graphic_data_instance_id', $instance_id );

		// Return the URL associated with the media library item.
		return wp_get_attachment_url( $attachment_id );
	}
}
