<?php
/**
 * The file that defines the core plugin class
 *
 * A class definition that includes attributes and functions used across both the
 * public-facing side of the site and the admin area.
 *
 * @link       https://github.com/ioos/sanctuarywatch_graphicdata
 * @package    GraphicData_Plugin
 * @since      1.0.0
 */

/**
 * The core plugin class.
 *
 * This is used to define admin-specific hooks, and
 * public-facing site hooks.
 *
 * Also maintains the unique identifier of this plugin as well as the current
 * version of the plugin.
 *
 * @since      1.0.0
 */
class Graphic_Data_Plugin {

	/**
	 * The loader that's responsible for maintaining and registering all hooks that power
	 * the plugin.
	 *
	 * @since    1.0.0
	 * @access   protected
	 * @var      Graphic_Data_Loader    $loader    Maintains and registers all hooks for the plugin.
	 */
	protected $loader;

	/**
	 * The unique identifier of this plugin.
	 *
	 * @since    1.0.0
	 * @access   protected
	 * @var      string    $plugin_name    The string used to uniquely identify this plugin.
	 */
	protected $plugin_name;

	/**
	 * The current version of the plugin.
	 *
	 * @since    1.0.0
	 * @access   protected
	 * @var      string    $version    The current version of the plugin.
	 */
	protected $version;

	/**
	 * Define the core functionality of the plugin.
	 *
	 * Set the plugin name and the plugin version that can be used throughout the plugin.
	 * Load the dependencies and set the hooks for the admin area and
	 * the public-facing side of the site.
	 *
	 * @since    1.0.0
	 */
	public function __construct() {

		$this->load_dependencies();
		$this->define_admin_hooks();
	}

	/**
	 * Load the required dependencies for this plugin.
	 *
	 * Include the following files that make up the plugin:
	 *
	 * - Graphic_Data_Loader. Orchestrates the hooks of the plugin.
	 * - Admin. Defines all hooks for the admin area.
	 * - Graphic_Data_Public. Defines all hooks for the public side of the site.
	 *
	 * Create an instance of the loader which will be used to register the hooks
	 * with WordPress.
	 *
	 * @since    1.0.0
	 * @access   private
	 */
	private function load_dependencies() {

		/**
		 * The class responsible for orchestrating the actions and filters of the
		 * core plugin.
		 */
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-loader.php';

		/**
		 * The class responsible for defining all actions that occur in the admin area.
		 */
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-admin.php';

		// The class that keeps what was entered in a form whose save was refused.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-refused-save.php';

		// The class that defines the metaboxes used for field entry.
		require_once plugin_dir_path( __DIR__ ) . 'admin/exopite-simple-options/exopite-simple-options-framework-class.php';

		// The class that defines the functions used to alter the WordPress login screen.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-login.php';

		// The class that defines the functions used for the Scene custom content type.
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-scene.php';

		// The class that defines the functions used for the Modal custom content type.
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-modal.php';

		// The class that defines the functions used for the Figure custom content type.
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-figure.php';

		// The class that defines the functions used for the Instance custom content type.
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-instance.php';

		// The class that defines the functions used to define Instance Types.
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-instance-type.php';

		// The class that defines the functions used for the About custom content type.
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-about.php';

		// The class that defines the functions used for the Export Figures Tool.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-export-figures.php';

		// The class that defines the functions used for the Create SVG Tool.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-create-svg.php';

		// The class that defines the validation methods used for the custom post types.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-validation.php';

		// The class that defines the validation methods used for the new user roles.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-new-capabilities.php';

		// The class that defines the support page for the plugin.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-graphic-data-support.php';

		// The class that defines the alterations for the media manager for the plugin.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-media-manager.php';

		// The class that defines the settings page for the plugin.
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-settings-page.php';

		// The class that defines general utility functions for the plugin.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-utility.php';

		// The class that adds the required Instance section to the Gutenberg page editor.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-page-options.php';

		// The class that defines the optional data wipe offered on plugin deactivation.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-deactivation-cleanup.php';

		// The class that defines plugin only functions for the plugin.
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-plugin-only.php';

		// The class that defines plugin only functions for the plugin.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-search.php';

		// Include the GitHub Updater class.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-github-updater.php';

		// For deleting all files and folder associated with a figure custom post type from wp-content/data when a figure is deleted.
		require_once plugin_dir_path( __DIR__ ) . 'includes/figures/figure-delete-handler.php';

		// Initialize the GitHub Updater.
		new Graphic_Data_GitHub_Updater(
			plugin_dir_path( __DIR__ ) . 'graphic_data_plugin.php',
			'ioos', // the GitHub username.
			'sanctuarywatch_graphicdata', // the repository name.
			false, // This is a plugin, not a theme.
			'plugins/graphic_data_plugin' // Subdirectory path in the repository.
		);

		$this->loader = new Graphic_Data_Loader();

		require_once plugin_dir_path( __DIR__ ) . 'admin/class-graphic-data-site-checker.php';

		new Graphic_Data_Site_Checker(
			plugin_dir_url( __FILE__ ),
			GRAPHIC_DATA_PLUGIN_VERSION
		);

		require_once plugin_dir_path( __DIR__ ) . 'admin/class-site-analytics.php';

		new Graphic_Data_Site_Analytics( plugin_dir_url( __DIR__ ) );

		require_once plugin_dir_path( __DIR__ ) . 'admin/class-content-transfer.php';

		new Graphic_Data_Content_Transfer(
			plugin_dir_url( __DIR__ ),
			GRAPHIC_DATA_PLUGIN_VERSION
		);

		// The class that adds the Graphic Data fields to WordPress revisions.
		require_once plugin_dir_path( __DIR__ ) . 'admin/class-revisions.php';
	}

	/**
	 * Register all of the hooks related to the admin area functionality
	 * of the plugin.
	 *
	 * @since    1.0.0
	 * @access   private
	 */
	public function define_admin_hooks() {

		// Load class and functions of utility functions.
		$plugin_utility = new Graphic_Data_Utility();
		$this->loader->add_action( 'admin_notices', $plugin_utility, 'post_admin_notice' );
		$this->loader->add_filter( 'wp_untrash_post_status', $plugin_utility, 'restore_previous_status', 10, 3 );
		$this->loader->add_filter( 'post_updated_messages', $plugin_utility, 'remove_post_updated_messages' );
		$this->loader->add_action( 'admin_notices', $plugin_utility, 'display_warning_message_if_new_post_impossible', 10 );
		$this->loader->add_action( 'admin_notices', $plugin_utility, 'check_draft_overview_scene', 40 );
		$this->loader->add_action( 'edit_form_after_title', $plugin_utility, 'render_nonce_field' );
		$this->loader->add_action( 'admin_footer', $plugin_utility, 'inject_tinymce_changes' );

		// After a refused save, show what was entered and leave what is stored alone.
		$plugin_refused_save = new Graphic_Data_Refused_Save();
		$this->loader->add_filter( 'wp_insert_post_data', $plugin_refused_save, 'keep_stored_title', 10, 2 );
		$this->loader->add_action( 'edit_form_top', $plugin_refused_save, 'show' );
		$this->loader->add_filter( 'exopite_sof_post_meta', $plugin_refused_save, 'replace_stored_fields' );

		// Load class and functions associated with new user roles.
		$plugin_search = new Graphic_Data_Search();
		$this->loader->add_action( 'init', $plugin_search, 'init' );

		// Load class and functions associated with new user roles.
		$plugin_custom_capabilities = new Graphic_Data_Custom_Capabilities();
		$this->loader->add_action( 'init', $plugin_custom_capabilities, 'add_author_custom_post_type_caps' );
		$this->loader->add_action( 'init', $plugin_custom_capabilities, 'add_admin_editor_custom_post_type_caps' );
		$this->loader->add_action( 'show_user_profile', $plugin_custom_capabilities, 'add_instance_selection_fields' ); // Add meta boxes to the user edit screen.
		$this->loader->add_action( 'edit_user_profile', $plugin_custom_capabilities, 'add_instance_selection_fields' ); // Add meta boxes to the user edit screen.
		$this->loader->add_action( 'personal_options_update', $plugin_custom_capabilities, 'save_instance_selections' ); // Save the selected instances when the user is updated.
		$this->loader->add_action( 'edit_user_profile_update', $plugin_custom_capabilities, 'save_instance_selections' ); // Save the selected instances when the user is updated.
		$this->loader->add_action( 'pre_get_posts', $plugin_custom_capabilities, 'restrict_listing' ); // Filter admin list queries for custom content types.
		$this->loader->add_action( 'current_screen', $plugin_custom_capabilities, 'restrict_editing' ); // For restrict editing access.
		$this->loader->add_filter( 'map_meta_cap', $plugin_custom_capabilities, 'limit_authors_to_assigned_instances', 10, 4 ); // Refuse Authors' changes to other instances, however they are sent.
		$this->loader->add_filter( 'map_meta_cap', $plugin_custom_capabilities, 'refuse_custom_fields', 10, 4 ); // Keep custom fields away from the plugin's content.
		$this->loader->add_filter( 'exopite_sof_save_meta_options', $plugin_custom_capabilities, 'drop_unassigned_fields', 10, 3 ); // Refuse moving content to other instances.
		$this->loader->add_filter( 'admin_bar_menu', $plugin_custom_capabilities, 'restrict_new_post_from_admin_bar', 999 );
		$this->loader->add_filter( 'admin_menu', $plugin_custom_capabilities, 'restrict_author_admin_menu', 999 );

		// Load class and functions to change overall look and function of admin screens.
		$plugin_admin = new Graphic_Data_Admin();
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin, 'enqueue_styles', 10 );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin, 'enqueue_scripts', 10 );
		$this->loader->add_action( 'login_head', $plugin_admin, 'add_favicon' );
		$this->loader->add_filter( 'customize_loaded_components', $plugin_admin, 'remove_customizer_menus', 10, 2 );
		$this->loader->add_action( 'admin_head', $plugin_admin, 'add_favicon' );
		$this->loader->add_filter( 'posts_search', $plugin_admin, 'search_admin_posts_by_id', 10, 2 );
		// Per-user "show post IDs" option (Profile → Personal Options); the callbacks check the current user's choice.
		$this->loader->add_action( 'personal_options', $plugin_admin, 'render_post_ids_profile_option' );
		$this->loader->add_action( 'personal_options_update', $plugin_admin, 'save_post_ids_profile_option' );
		$this->loader->add_action( 'edit_user_profile_update', $plugin_admin, 'save_post_ids_profile_option' );
		$this->loader->add_action( 'admin_head-post.php', $plugin_admin, 'add_post_id_to_edit_heading' );
		foreach ( Graphic_Data_Admin::POST_ID_POST_TYPES as $post_type ) {
			$this->loader->add_filter( "manage_{$post_type}_posts_columns", $plugin_admin, 'add_post_id_column', 20 );
			$this->loader->add_action( "manage_{$post_type}_posts_custom_column", $plugin_admin, 'render_post_id_column', 10, 2 );
		}
		$this->loader->add_action( 'wp_before_admin_bar_render', $plugin_admin, 'change_admin_bar_options' );
		$this->loader->add_action( 'admin_menu', $plugin_admin, 'change_elements_in_menu', 20 );
		$this->loader->add_action( 'wp_dashboard_setup', $plugin_admin, 'remove_dashboard_widgets' );
		$this->loader->add_action( 'admin_menu', $plugin_admin, 'wppversionremove' );
		$this->loader->add_action( 'get_sample_permalink_html', $plugin_admin, 'wppversionremove' );
		$this->loader->add_filter( 'get_sample_permalink_html', $plugin_admin, 'hide_permalink' );
		$this->loader->add_action( 'admin_head', $plugin_admin, 'remove_header_row' );
		$this->loader->add_filter( 'admin_footer_text', $plugin_admin, 'remove_thank_you' );
		$this->loader->add_filter( 'months_dropdown_results', $plugin_admin, 'remove_all_dates' );
		$this->loader->add_filter( 'screen_options_show_screen', $plugin_admin, 'remove_screen_options' );
		$this->loader->add_filter( 'upload_mimes', $plugin_admin, 'allow_svg_uploads' );
		$this->loader->add_filter( 'admin_enqueue_scripts', $plugin_admin, 'enqueue_bootstrap_admin', 5 );
		$this->loader->add_filter( 'gettext', $plugin_admin, 'modify_publish_button_text', 10, 3 );
		add_filter( 'xmlrpc_enabled', '__return_false' );       // Disable Xlmrpc.php file.
		add_filter( 'screen_options_show_screen', '__return_false' ); // Disable Screen Options in admin screens.
		$this->loader->add_filter( 'post_row_actions', $plugin_admin, 'remove_view_link_from_post_type', 10, 2 );
		$this->loader->add_action( 'admin_footer-post.php', $plugin_admin, 'adjust_admin_post_time_display', 10 );
		$this->loader->add_action( 'admin_footer-post-new.php', $plugin_admin, 'adjust_admin_post_time_display', 10 );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin, 'enqueue_tinymce_new_tab_script', 20 );

		// Load  class and functions associated with About custom content type.
		$plugin_admin_about = new Graphic_Data_About();
		$this->loader->add_action( 'init', $plugin_admin_about, 'custom_content_type_about' );
		$this->loader->add_action( 'admin_menu', $plugin_admin_about, 'create_about_fields', 1 );
		$this->loader->add_action( 'admin_head-edit.php', $plugin_admin_about, 'modify_about_add_new_button' ); // restricting number of about posts.
		$this->loader->add_action( 'admin_notices', $plugin_admin_about, 'display_about_limit_notice' );  // restricting number of about posts.
		$this->loader->add_action( 'wp_insert_post_data', $plugin_admin_about, 'prevent_multiple_about_posts', 10, 2 );  // restricting number of about posts.
		$this->loader->add_action( 'template_redirect', $plugin_admin_about, 'handle_about_template' );  // forcing use of single-about.php file for about posts.
		$this->loader->add_filter( 'post_type_link', $plugin_admin_about, 'custom_about_permalink', 10, 2 ); // forcing About permalink structure.

		// Load  class and functions associated with Instance custom content type.
		$plugin_admin_instance = new Graphic_Data_Instance();
		$this->loader->add_action( 'init', $plugin_admin_instance, 'custom_content_type_instance' );
		$this->loader->add_action( 'admin_menu', $plugin_admin_instance, 'create_instance_fields', 1 );
		$this->loader->add_action( 'manage_instance_posts_columns', $plugin_admin_instance, 'change_instance_columns' );
		$this->loader->add_action( 'manage_instance_posts_custom_column', $plugin_admin_instance, 'custom_instance_column', 10, 2 );
		$this->loader->add_filter( 'bulk_actions-edit-instance', $plugin_admin_instance, 'remove_bulk_actions' );
		$this->loader->add_filter( 'post_row_actions', $plugin_admin_instance, 'custom_content_remove_quick_edit_link', 10, 2 );
		$this->loader->add_filter( 'rest_api_init', $plugin_admin_instance, 'register_instance_rest_fields' );

		// Load class and functions that add the required Instance section to the Gutenberg page editor.
		$plugin_page_options = new Graphic_Data_Page_Options();
		$this->loader->add_action( 'init', $plugin_page_options, 'register_page_instance_meta' );
		$this->loader->add_action( 'add_meta_boxes', $plugin_page_options, 'add_instance_meta_box' );
		$this->loader->add_action( 'save_post_page', $plugin_page_options, 'save_instance_meta_box' );
		$this->loader->add_filter( 'page_link', $plugin_page_options, 'filter_instance_page_link', 10, 3 ); // Prefix page permalinks with the assigned Instance slug.
		$this->loader->add_filter( 'request', $plugin_page_options, 'resolve_instance_page_request' ); // Route {instance-slug}/{page-slug} URLs to the page.
		$this->loader->add_action( 'manage_page_posts_columns', $plugin_page_options, 'change_page_columns' );
		$this->loader->add_action( 'manage_page_posts_custom_column', $plugin_page_options, 'custom_page_column', 10, 2 );
		$this->loader->add_action( 'admin_notices', $plugin_page_options, 'overview_scene_editor_notice' );
		$this->loader->add_action( 'enqueue_block_editor_assets', $plugin_page_options, 'enqueue_overview_scene_notice' );

		// Load class and functions associated with media manager.
		$plugin_media_manager = new Graphic_Data_Media_Manager();
		$this->loader->add_filter( 'attachment_fields_to_save', $plugin_media_manager, 'save_instance_field_to_media', 10, 2 );
		$this->loader->add_filter( 'attachment_fields_to_edit', $plugin_media_manager, 'add_instance_field_to_media', 10, 2 );
		$this->loader->add_action( 'restrict_manage_posts', $plugin_media_manager, 'render_instance_filter_dropdown' );
		$this->loader->add_action( 'parse_query', $plugin_media_manager, 'filter_media_by_instance' );
		$this->loader->add_filter( 'ajax_query_attachments_args', $plugin_media_manager, 'filter_ajax_media_by_instance' );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_media_manager, 'enqueue_instance_filter_script' );

		// Load class and functions associated with the Settings Page.
		$plugin_admin_settings_page = new Graphic_Data_Settings_Page();
		$this->loader->add_action( 'wp_head', $plugin_admin_settings_page, 'print_modal_tab_styles' );
		$this->loader->add_action( 'admin_head', $plugin_admin_settings_page, 'print_modal_tab_styles' );
		$this->loader->add_action( 'wp_head', $plugin_admin_settings_page, 'print_figure_resource_links_setting' );
		$this->loader->add_action( 'admin_head', $plugin_admin_settings_page, 'print_figure_resource_links_setting' );
		$this->loader->add_filter( 'script_module_data_@graphic-data/figure-render', $plugin_admin_settings_page, 'add_figure_render_settings' );
		$this->loader->add_action( 'admin_init', $plugin_admin_settings_page, 'settings_init' );
		$plugin = plugin_basename( __FILE__ ); // Used in the next line.
		$this->loader->add_filter( "plugin_action_links_$plugin", $plugin_admin_settings_page, 'add_settings_link' );
		$this->loader->add_action( 'rest_api_init', $plugin_admin_settings_page, 'register_rest_settings' );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin_settings_page, 'enqueue_admin_interactive_default_line_styles' );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin_settings_page, 'enqueue_admin_interactive_default_bar_styles' );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin_settings_page, 'enqueue_tutorial_figure_build' );
		$this->loader->add_action( 'admin_notices', $plugin_admin_settings_page, 'render_tutorial_figure_notice' );
		$this->loader->add_action( 'admin_post_graphic_data_tutorial_content', $plugin_admin_settings_page, 'handle_tutorial_content_action' );

		// Load class and functions associated with Instance Types.
		$plugin_admin_instance_type = new Graphic_Data_Instance_Type();
		$this->loader->add_action( 'admin_init', $plugin_admin_instance_type, 'instance_settings_init' );
		$this->loader->add_action( 'init', $plugin_admin_instance_type, 'register_instance_type_taxonomy', 0 ); // Priority 0 to run early.
		$this->loader->add_action( 'init', $plugin_admin_instance_type, 'register_instance_type_order_meta' );
		$this->loader->add_action( 'init', $plugin_admin_instance_type, 'register_instance_type_navbar_name_meta' );
		$this->loader->add_action( 'admin_menu', $plugin_admin_instance_type, 'add_instance_type_admin_menu' );

		// Load  class and functions associated with Scene custom content type.
		$plugin_admin_scene = new Graphic_Data_Scene();
		$this->loader->add_action( 'restrict_manage_posts', $plugin_admin_scene, 'scene_filter_dropdowns' );
		$this->loader->add_action( 'pre_get_posts', $plugin_admin_scene, 'scene_location_filter_results' );
		$this->loader->add_action( 'current_screen', $plugin_admin_scene, 'cleanup_expired_scene_filters' );
		$this->loader->add_action( 'admin_menu', $plugin_admin_scene, 'create_scene_fields', 1 );
		$this->loader->add_action( 'manage_scene_posts_columns', $plugin_admin_scene, 'change_scene_columns' );
		$this->loader->add_action( 'manage_scene_posts_custom_column', $plugin_admin_scene, 'custom_scene_column', 10, 2 );
		$this->loader->add_action( 'init', $plugin_admin_scene, 'custom_content_type_scene' );
		$this->loader->add_filter( 'bulk_actions-edit-scene', $plugin_admin_instance, 'remove_bulk_actions' );
		// $this->loader->add_action( 'post_row_actions', $plugin_admin_scene, 'modify_scene_quick_edit_link', 10, 2 );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin_scene, 'enqueue_scene_admin_columns_css' );
		$this->loader->add_action( 'rest_api_init', $plugin_admin_scene, 'register_scene_rest_fields' );
		$this->loader->add_filter( 'rest_scene_query', $plugin_admin_scene, 'filter_scene_by_scene_location', 10, 2 );
		$this->loader->add_filter( 'rewrite_rules_array', $plugin_admin_scene, 'add_scene_rewrite_rules' );
		$this->loader->add_filter( 'option_rewrite_rules', $plugin_admin_scene, 'refresh_scene_rewrite_rule' );
		$this->loader->add_filter( 'query_vars', $plugin_admin_scene, 'add_scene_query_vars' );
		$this->loader->add_filter( 'post_type_link', $plugin_admin_scene, 'remove_scene_slug', 10, 3 );
		$this->loader->add_filter( 'manage_edit-scene_sortable_columns', $plugin_admin_scene, 'register_status_as_sortable_column' );
		$this->loader->add_action( 'pre_get_posts', $plugin_admin_scene, 'orderby_status_column' ); // This action orders by the status column for scene, modal, and figure content types.
		$this->loader->add_action( 'admin_notices', $plugin_admin_scene, 'display_overview_scene_notice' );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin_scene, 'scene_enqueue_quick_edit_validation' );
		$this->loader->add_action( 'wp_ajax_scene_validate_slug', $plugin_admin_scene, 'scene_validate_slug_ajax' );
		$this->loader->add_filter( 'wp_handle_upload', $plugin_admin_scene, 'graphic_data_svg_cleanup_on_upload', 10, 2 );

		// Load  class and functions associated with Modal custom content type.
		$plugin_admin_modal = new Graphic_Data_Modal();
		$this->loader->add_action( 'restrict_manage_posts', $plugin_admin_modal, 'modal_filter_dropdowns' );
		$this->loader->add_action( 'pre_get_posts', $plugin_admin_modal, 'modal_location_filter_results' );
		$this->loader->add_action( 'current_screen', $plugin_admin_modal, 'cleanup_expired_modal_filters' );
		$this->loader->add_action( 'admin_menu', $plugin_admin_modal, 'create_modal_fields', 1 );
		$this->loader->add_action( 'manage_modal_posts_columns', $plugin_admin_modal, 'change_modal_columns' );
		$this->loader->add_action( 'manage_modal_posts_custom_column', $plugin_admin_modal, 'custom_modal_column', 10, 2 );
		$this->loader->add_action( 'init', $plugin_admin_modal, 'custom_content_type_modal' );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin_modal, 'enqueue_modal_admin_columns_css' );
		$this->loader->add_filter( 'bulk_actions-edit-modal', $plugin_admin_instance, 'remove_bulk_actions' );
		$this->loader->add_action( 'rest_api_init', $plugin_admin_modal, 'register_modal_rest_fields' );
		$this->loader->add_filter( 'rest_modal_query', $plugin_admin_modal, 'filter_modal_by_modal_scene', 10, 2 );
		$this->loader->add_filter( 'manage_edit-modal_sortable_columns', $plugin_admin_scene, 'register_status_as_sortable_column' );
		$this->loader->add_action( 'admin_notices', $plugin_admin_modal, 'modal_warning_notice_tabs' );

		// Load class and functions associated with Figure custom content type.
		$plugin_admin_figure = new Graphic_Data_Figure();
		$this->loader->add_action( 'init', $plugin_admin_figure, 'custom_content_type_figure' );
		$this->loader->add_action( 'admin_menu', $plugin_admin_figure, 'create_figure_fields', 1 );
		$this->loader->add_action( 'manage_figure_posts_columns', $plugin_admin_figure, 'change_figure_columns' );
		$this->loader->add_action( 'manage_figure_posts_custom_column', $plugin_admin_figure, 'custom_figure_column', 10, 2 );
		$this->loader->add_action( 'restrict_manage_posts', $plugin_admin_figure, 'figure_filter_dropdowns' );
		$this->loader->add_action( 'pre_get_posts', $plugin_admin_figure, 'figure_location_filter_results' );
		$this->loader->add_action( 'current_screen', $plugin_admin_figure, 'cleanup_expired_figure_filters' );
		$this->loader->add_filter( 'bulk_actions-edit-figure', $plugin_admin_instance, 'remove_bulk_actions' );
		$this->loader->add_action( 'rest_api_init', $plugin_admin_figure, 'register_figure_rest_fields' );
		$this->loader->add_filter( 'rest_figure_query', $plugin_admin_figure, 'filter_figure_by_figure_modal', 10, 2 );
		$this->loader->add_filter( 'manage_edit-figure_sortable_columns', $plugin_admin_scene, 'register_status_as_sortable_column' );
		$this->loader->add_action( 'rest_api_init', $plugin_admin_figure, 'register_get_alt_text_by_url_route' );
		$this->loader->add_action( 'wp_ajax_custom_file_upload', $plugin_admin_figure, 'custom_file_upload_handler' );
		$this->loader->add_action( 'wp_ajax_custom_file_delete', $plugin_admin_figure, 'custom_file_delete_handler' );
		$this->loader->add_action( 'wp_ajax_proxy_external_image', $plugin_admin_figure, 'proxy_external_image_handler' );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin_figure, 'enqueue_admin_interactive_graph_script', 20 );
		$this->loader->add_filter( 'exopite_sof_save_meta_options', $plugin_admin_figure, 'restrict_figure_code_save', 10, 3 );
		$this->loader->add_action( 'admin_action_duplicate_figure', $plugin_admin_figure, 'graphic_data_duplicate_figure' );
		$this->loader->add_filter( 'post_row_actions', $plugin_admin_figure, 'graphic_data_figure_duplicate_row_action', 10, 2 );

		// Load class and functions connected to login screen customization.
		$plugin_admin_logo = new Graphic_Data_Login();
		$this->loader->add_action( 'login_enqueue_scripts', $plugin_admin_logo, 'login_logo' );
		$this->loader->add_action( 'login_headerurl', $plugin_admin_logo, 'logo_url' );

		// Load class and functions connected with Create SVG Tool.
		$plugin_admin_create_svg = new Graphic_Data_Create_SVG();
		$this->loader->add_action( 'admin_menu', $plugin_admin_create_svg, 'add_create_svg_menu' );
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_admin_create_svg, 'enqueue_admin_svg_script' );

		// Load class and functions associated with Plugin only class.
		$plugin_admin_plugin_only = new Graphic_Data_Plugin_Only_Content();
		$this->loader->add_action( 'init', $plugin_admin_plugin_only, 'placeholder_content_director' );
		$this->loader->add_action( 'before_delete_post', $plugin_admin_plugin_only, 'reset_placeholders_on_post_delete' );
		$this->loader->add_action( 'pre_delete_term', $plugin_admin_plugin_only, 'reset_placeholders_on_term_delete' );

		// Load class and functions that add the Graphic Data fields to WordPress revisions.
		$plugin_revisions = new Graphic_Data_Revisions();
		$this->loader->add_filter( 'wp_post_revision_meta_keys', $plugin_revisions, 'add_revisioned_meta_keys', 10, 2 );
		$this->loader->add_filter( '_wp_post_revision_fields', $plugin_revisions, 'add_revision_fields', 10, 2 );
		$this->loader->add_action( '_wp_put_post_revision', $plugin_revisions, 'record_saved_revision', 20, 2 );
		$this->loader->add_action( 'wp_restore_post_revision', $plugin_revisions, 'finish_restore', 20, 2 );
		$this->loader->add_action( 'before_delete_post', $plugin_revisions, 'remember_revision_data_files' );
		$this->loader->add_action( 'deleted_post', $plugin_revisions, 'remove_revision_data_files' );
		$this->loader->add_action( 'add_meta_boxes', $plugin_revisions, 'wrap_revisions_meta_box', 20 );
		$this->loader->add_filter( 'hidden_meta_boxes', $plugin_revisions, 'show_revisions_meta_box', 10, 2 );

		// Write a figure's own pages from its saved fields whenever it is saved.
		$plugin_figure_pages = new Graphic_Data_Figure_Html_Rebuild();
		$this->loader->add_action( 'wp_after_insert_post', $plugin_figure_pages, 'sync', 20 );

		// Load class and functions associated with the optional data wipe on uninstall.
		$plugin_deactivation_cleanup = new Graphic_Data_Deactivation_Cleanup();
		$this->loader->add_action( 'admin_enqueue_scripts', $plugin_deactivation_cleanup, 'enqueue_deactivation_script' );
		$this->loader->add_action( 'wp_ajax_graphic_data_set_uninstall_preference', $plugin_deactivation_cleanup, 'ajax_set_uninstall_preference' );
	}

	/**
	 * Run the loader to execute all of the hooks with WordPress.
	 *
	 * @since    1.0.0
	 */
	public function run() {
		$this->loader->run();
	}


	/**
	 * The reference to the class that orchestrates the hooks with the plugin.
	 *
	 * @since     1.0.0
	 * @return    Graphic_Data_Loader    Orchestrates the hooks of the plugin.
	 */
	public function get_loader() {
		return $this->loader;
	}
}
