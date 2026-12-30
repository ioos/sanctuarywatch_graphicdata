<?php
/**
 * Register class that defines the functions used to create the Graphic Data Settings page in the admin dashboard.
 *
 * @package GraphicData_Plugin
 */

/**
 * Handles the admin settings page for the Graphic Data plugin.
 *
 * This class registers the settings page in the WordPress admin menu,
 * initializes all settings fields and sections, enqueues necessary scripts,
 * and provides callback functions for rendering each settings field.
 *
 * @since 1.0.0
 */
class Graphic_Data_Settings_Page {

	private const DEFAULT_MODAL_FIGURE_BACKGROUND = '#f1f4fa';

	/**
	 * Tabs of the settings page, in display order. Every tab but "tutorial" is a part of
	 * the one settings form (its sections are registered on the settings page
	 * "theme_settings_{tab}"), so saving always submits every setting. The tutorial tab
	 * holds its own install and remove actions outside that form.
	 */
	private const TABS = [
		'site'     => 'Site',
		'modals'   => 'Modals & Figures',
		'advanced' => 'Advanced',
		'tutorial' => 'Tutorial',
	];

	/**
	 * Nonce action and admin-post action of the tutorial content install / remove form.
	 */
	private const TUTORIAL_ACTION = 'graphic_data_tutorial_content';

	private const DESKTOP_MODAL_TAB_SIZES = [
		'large'  => [ '10px', 'clamp(8px, 1.4vw, 22px)', 'calc(2lh + 24px)', '98%' ],
		'medium' => [ '7px', 'clamp(7px, 1.2vw, 16px)', 'calc(2lh + 12px)', '88%' ],
		'small'  => [ '4px', 'clamp(6px, 1vw, 12px)', '2lh', '76%' ],
	];

	private const MODAL_TAB_CHOICES = [
		'modal_tab_alignment' => [ 'center' => 'Center', 'left' => 'Left', 'right' => 'Right' ],
		'modal_tab_shape'     => [ 'auto' => 'Layout default', 'slight' => 'Slightly rounded square', 'rounded' => 'Rounded square', 'pill' => 'Pill' ],
		'modal_tab_layout'    => [
			'grid'        => 'Standard grid',
			'compact'     => 'Compact wrap',
			'folder'      => 'Folder tabs',
			'grid_folder' => 'Standard grid folder tabs',
			'classic'     => 'Classic mode',
		],
		'modal_tab_prompt'    => [ 'none' => 'No display', 'left' => 'Left', 'center' => 'Center', 'right' => 'Right' ],
	];

	private const MODAL_TAB_COLOR_FIELDS = [
		'modal_tab_highlight'       => [ '#03386c', 'modal_tab_use_theme_highlight', 'Use theme color' ],
		'modal_tab_selected_text'   => [ '#ffffff', 'modal_tab_use_auto_selected_text', 'Automatic text color' ],
		'modal_tab_selected_border' => [ '#c2cfdb', 'modal_tab_use_auto_selected_border', 'Automatic border color' ],
	];

	private const CLASSIC_MODAL_TAB_SETTINGS = [
		'desktop_modal_tab_size'    => 'large',
		'modal_tab_layout'          => 'compact',
		'modal_tab_gap'             => '',
		'modal_tab_alignment'       => 'left',
		'modal_tab_shape'           => 'pill',
		'modal_tab_highlight'       => '',
		'modal_tab_selected_text'   => '',
		'modal_tab_selected_border' => '',
		'modal_tab_prompt'          => 'none',
		'modal_tab_prompt_text'     => 'Select a Topic:',
		'modal_tab_show_arrow'      => true,
	];

	/**
	 * Enqueues the Plotly time series line chart settings script.
	 *
	 * Loads the JavaScript file required for configuring default line chart
	 * styles on the plugin settings page. Only enqueues on the settings page.
	 *
	 * @since 1.0.0
	 * @param string $hook The current admin page hook suffix.
	 * @return void
	 */
	public function enqueue_admin_interactive_default_line_styles( $hook = '' ) {

		if ( empty( $_GET['page'] ) || 'graphic-data-settings' !== $_GET['page'] ) {
			return;
		}
		wp_enqueue_script(
			'load_default_line_styles',
			plugin_dir_url( __DIR__ ) . 'includes/figures/js/interactive/settings-plotly-timeseries-line.js',
			[],
			GRAPHIC_DATA_PLUGIN_VERSION,
			true
		);
	}

	/**
	 * Enqueues the Plotly time series line chart settings script.
	 *
	 * Loads the JavaScript file required for configuring default line chart
	 * styles on the plugin settings page. Only enqueues on the settings page.
	 *
	 * @since 1.0.0
	 * @param string $hook The current admin page hook suffix.
	 * @return void
	 */
	public function enqueue_admin_interactive_default_bar_styles( $hook = '' ) {

		if ( empty( $_GET['page'] ) || 'graphic-data-settings' !== $_GET['page'] ) {
			return;
		}
		wp_enqueue_script(
			'load_default_bar_styles',
			plugin_dir_url( __DIR__ ) . 'includes/figures/js/interactive/settings-plotly-bar.js',
			[],
			GRAPHIC_DATA_PLUGIN_VERSION,
			true
		);
	}

	/**
	 * The tutorial figures still waiting for their saved interactive figure and standalone
	 * HTML files, which the settings page builds in the browser after it creates the
	 * tutorial content (see admin/js/tutorial-figures.js).
	 *
	 * @since 1.10.0
	 * @return array<int, array{id: int, title: string}> The figures, or none if the current user cannot build them.
	 */
	private function get_pending_tutorial_figures() {
		if ( empty( $_GET['page'] ) || 'graphic-data-settings' !== $_GET['page'] || ! current_user_can( Graphic_Data_Content_Transfer::CAPABILITY ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Only chooses the page.
			return array();
		}
		$figures = array();
		foreach ( Graphic_Data_Figure_Html_Rebuild::get_queue() as $figure_id ) {
			if ( '' !== (string) get_post_meta( $figure_id, 'tutorial_id', true ) && current_user_can( 'edit_post', $figure_id ) ) {
				$figures[] = array(
					'id'    => $figure_id,
					'title' => get_the_title( $figure_id ),
				);
			}
		}
		return $figures;
	}

	/**
	 * Enqueues the module that builds the tutorial figures with the Figure edit screen's
	 * own code, on the settings page while tutorial figures are waiting to be built.
	 *
	 * @since 1.10.0
	 * @return void
	 */
	public function enqueue_tutorial_figure_build() {
		if ( ! $this->get_pending_tutorial_figures() ) {
			return;
		}
		$plugin_url = plugin_dir_url( __DIR__ );
		Graphic_Data_Figure_Html_Rebuild::register_build_modules( $plugin_url, GRAPHIC_DATA_PLUGIN_VERSION );
		wp_register_script_module(
			'@graphic-data/tutorial-figures',
			$plugin_url . 'admin/js/tutorial-figures.js',
			array( '@graphic-data/figure-html-build' ),
			GRAPHIC_DATA_PLUGIN_VERSION
		);
		wp_enqueue_script_module( '@graphic-data/tutorial-figures' );
	}

	/**
	 * Shows the progress of the tutorial figure build on the settings page.
	 *
	 * @since 1.10.0
	 * @return void
	 */
	public function render_tutorial_figure_notice() {
		$figures = $this->get_pending_tutorial_figures();
		if ( ! $figures ) {
			return;
		}
		?>
		<div id="graphic-data-tutorial-figures" class="notice notice-info"
			data-nonce="<?php echo esc_attr( wp_create_nonce( Graphic_Data_Content_Transfer::NONCE_ACTION ) ); ?>"
			data-figures="<?php echo esc_attr( wp_json_encode( $figures ) ); ?>">
			<p class="graphic-data-tutorial-figures__status">
				<?php echo esc_html( sprintf( 'Finishing the tutorial figures (0 of %d). Keep this page open until they are done.', count( $figures ) ) ); ?>
			</p>
			<p><progress max="<?php echo esc_attr( count( $figures ) ); ?>" value="0" style="width: 100%; max-width: 30rem;"></progress></p>
		</div>
		<?php
	}

	/**
	 * Initializes the plugin settings, sections, and fields.
	 *
	 * Registers the main settings group and creates all settings sections
	 * including Theme Display, Google Analytics/Tags, and Interactive Figure
	 * Defaults. Also registers individual fields and configures REST API
	 * access for specific settings.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function settings_init() {
		// Register a graphic data settings group.
		register_setting(
			'theme_settings_group',
			'graphic_data_settings',
			[ 'sanitize_callback' => [ $this, 'sanitize_graphic_data_settings' ] ]
		);

		// Site tab.
		add_settings_section( 'front_page_section', 'Front Page', null, 'theme_settings_site' );

		add_settings_field(
			'intro_text',
			'Front Page Introduction',
			[ $this, 'intro_text_field_callback' ],
			'theme_settings_site',
			'front_page_section'
		);

		add_settings_field(
			'front_page_break_text',
			'Front Page Break Text',
			[ $this, 'front_page_break_text_field_callback' ],
			'theme_settings_site',
			'front_page_section'
		);

		add_settings_section( 'settings_section', 'Site-wide Footer', null, 'theme_settings_site' );

		add_settings_field(
			'sitewide_footer_title',
			'Site-wide footer title',
			[ $this, 'sitewide_footer_title_field_callback' ],
			'theme_settings_site',
			'settings_section'
		);

		add_settings_field(
			'sitewide_footer',
			'Site-wide footer',
			[ $this, 'sitewide_footer_field_callback' ],
			'theme_settings_site',
			'settings_section'
		);

		add_settings_section( 'link_behavior_default_section', 'Link Behavior Defaults', null, 'theme_settings_site' );

		add_settings_field(
			'link_behavior_checkbox',
			'Should all links open in a new tab by default?',
			[ $this, 'link_behavior_checkbox_callback' ],
			'theme_settings_site',
			'link_behavior_default_section'
		);

		// Modals & Figures tab.
		// Modal tab styles section.
		add_settings_section( 'modal_tab_styles', 'Modal Tab Styles', null, 'theme_settings_modals' );

		add_settings_field(
			'modal_tab_layout',
			'Layout',
			[ $this, 'modal_tab_style_field_callback' ],
			'theme_settings_modals',
			'modal_tab_styles',
			[ 'label_for' => 'modal_tab_layout' ]
		);

		add_settings_field(
			'desktop_modal_tab_size',
			'Desktop tab size',
			[ $this, 'desktop_modal_tab_size_field_callback' ],
			'theme_settings_modals',
			'modal_tab_styles',
			[ 'label_for' => 'desktop-modal-tab-size' ]
		);

		foreach ( [
			'modal_tab_gap'             => 'Spacing between tabs',
			'modal_tab_alignment'       => 'Justification',
			'modal_tab_shape'           => 'Button corners',
			'modal_tab_highlight'       => 'Selected tab highlight',
			'modal_tab_selected_text'   => 'Selected tab text color',
			'modal_tab_selected_border' => 'Selected tab border color',
			'modal_tab_prompt'          => 'Topic prompt',
			'modal_tab_prompt_text'     => 'Topic prompt text',
			'modal_tab_show_arrow'      => 'Selected tab arrow',
		] as $key => $label ) {
			add_settings_field(
				$key,
				$label,
				[ $this, 'modal_tab_style_field_callback' ],
				'theme_settings_modals',
				'modal_tab_styles',
				[ 'label_for' => $key ]
			);
		}

		add_settings_section( 'modal_figures_section', 'Figures in Modals', null, 'theme_settings_modals' );

		add_settings_field(
			'modal_figure_backgrounds',
			'Modal figure backgrounds',
			[ $this, 'modal_figure_backgrounds_field_callback' ],
			'theme_settings_modals',
			'modal_figures_section',
			[ 'label_for' => 'modal-figure-alternate-backgrounds' ]
		);

		add_settings_field(
			'condense_figure_resource_links',
			'Figure resource links',
			[ $this, 'figure_resource_links_field_callback' ],
			'theme_settings_modals',
			'modal_figures_section',
			[ 'label_for' => 'condense-figure-resource-links' ]
		);

		// Advanced tab.
		add_settings_section( 'interactive_figures_defaults_section', 'Interactive Figure Defaults', null, 'theme_settings_advanced' );

		add_settings_field(
			'interactive_line_arguments',
			'Line Graph (Time Series) Arguments',
			[ $this, 'interactive_line_arguments_callback' ],
			'theme_settings_advanced',
			'interactive_figures_defaults_section'
		);

		add_settings_field(
			'interactive_line_defaults',
			'Line Graph, Time Series, & Scatter Plot Custom Style Settings',
			[ $this, 'interactive_line_defaults_callback' ],
			'theme_settings_advanced',
			'interactive_figures_defaults_section'
		);

		add_settings_field(
			'interactive_bar_arguments',
			'Bar Graph Arguments',
			[ $this, 'interactive_bar_arguments_callback' ],
			'theme_settings_advanced',
			'interactive_figures_defaults_section'
		);

		add_settings_field(
			'interactive_bar_defaults',
			'Bar Graph Custom Style Settings',
			[ $this, 'interactive_bar_defaults_callback' ],
			'theme_settings_advanced',
			'interactive_figures_defaults_section'
		);

		add_settings_section( 'google_settings_section', 'Google Analytics/Tags', null, 'theme_settings_advanced' );

		add_settings_field(
			'google_analytics_measurement_id',
			'Google Analytics Measurement ID',
			[ $this, 'google_analytics_measurement_id_field_callback' ],
			'theme_settings_advanced',
			'google_settings_section'
		);

		add_settings_field(
			'google_tags_container_id',
			'Google Tags Container ID',
			[ $this, 'google_tags_container_id_field_callback' ],
			'theme_settings_advanced',
			'google_settings_section'
		);

		add_settings_section( 'front_page_code_section', 'Front Page Code Block', null, 'theme_settings_advanced' );

		add_settings_field(
			'front_page_code_block',
			'Front Page Code Block',
			[ $this, 'front_page_code_block_field_callback' ],
			'theme_settings_advanced',
			'front_page_code_section'
		);
	}

	/**
	 * Sanitize all plugin settings before saving.
	 *
	 * Validates and sanitizes each field in the graphic data settings array to ensure
	 * data integrity and security before saving to the database. Tutorial content is
	 * installed and removed separately, by handle_tutorial_content_action().
	 *
	 * @since 1.0.0
	 * @param array $input The raw input values from the settings form.
	 * @return array The sanitized settings array.
	 */
	public function sanitize_graphic_data_settings( $input ) {
		$sanitized = [];

		if ( isset( $input['front_page_code_block'] ) ) {
			$sanitized['front_page_code_block'] = $input['front_page_code_block'];
		}

		if ( isset( $input['intro_text'] ) ) {
			$sanitized['intro_text'] = wp_kses_post( $input['intro_text'] );
		}

		if ( isset( $input['sitewide_footer_title'] ) ) {
			$sanitized['sitewide_footer_title'] = sanitize_text_field( $input['sitewide_footer_title'] );
		}

		if ( isset( $input['site_footer'] ) ) {
			$sanitized['site_footer'] = wp_kses_post( $input['site_footer'] );
		}

		if ( isset( $input['front_page_break_text'] ) ) {
			$sanitized['front_page_break_text'] = sanitize_text_field( $input['front_page_break_text'] );
		}

		if ( isset( $input['google_analytics_measurement_id'] ) ) {
			$sanitized['google_analytics_measurement_id'] = sanitize_text_field( $input['google_analytics_measurement_id'] );
		}

		if ( isset( $input['google_tags_container_id'] ) ) {
			$sanitized['google_tags_container_id'] = sanitize_text_field( $input['google_tags_container_id'] );
		}

		// Sanitize editor fields (allow safe HTML).
		if ( isset( $input['interactive_line_arguments'] ) ) {
			$sanitized['interactive_line_arguments'] = wp_kses_post( $input['interactive_line_arguments'] );
		}

		if ( isset( $input['interactive_line_defaults'] ) ) {
			$sanitized['interactive_line_defaults'] = wp_kses_post( $input['interactive_line_defaults'] );
		}

		if ( isset( $input['interactive_bar_arguments'] ) ) {
			$sanitized['interactive_bar_arguments'] = wp_kses_post( $input['interactive_bar_arguments'] );
		}

		if ( isset( $input['interactive_bar_defaults'] ) ) {
			$sanitized['interactive_bar_defaults'] = wp_kses_post( $input['interactive_bar_defaults'] );
		}

		// Sanitize boolean toggles - handles both checked and unchecked states.
		$sanitized['links_new_tab_by_default'] = isset( $input['links_new_tab_by_default'] ) ? (bool) $input['links_new_tab_by_default'] : false;
		$sanitized['desktop_modal_tab_size'] = $this->normalize_desktop_modal_tab_size( $input['desktop_modal_tab_size'] ?? $this->get_desktop_modal_tab_size() );
		foreach ( self::MODAL_TAB_COLOR_FIELDS as $key => [ , $default_toggle ] ) {
			if ( ! empty( $input[ $default_toggle ] ) ) {
				$input[ $key ] = '';
			}
		}
		$sanitized += $this->normalize_modal_tab_styles( $input + $this->get_graphic_data_settings() );
		$sanitized['modal_figure_alternate_backgrounds'] = ! empty( $input['modal_figure_alternate_backgrounds'] );
		$sanitized['modal_figure_background_color'] = $this->sanitize_modal_figure_background_color( $input['modal_figure_background_color'] ?? '' );
		$sanitized['condense_figure_resource_links'] = ! empty( $input['condense_figure_resource_links'] );

		return $sanitized;
	}

	/**
	 * Return a valid #rrggbb color, falling back to the default modal figure background.
	 *
	 * @param mixed $color The stored or submitted color value.
	 * @return string A 7-character hex color.
	 */
	private function sanitize_modal_figure_background_color( $color ): string {
		if ( is_string( $color ) && strlen( $color ) === 7 ) {
			$sanitized = sanitize_hex_color( $color );
			return $sanitized ? $sanitized : self::DEFAULT_MODAL_FIGURE_BACKGROUND;
		}

		return self::DEFAULT_MODAL_FIGURE_BACKGROUND;
	}

	/**
	 * Get the plugin settings option as an array.
	 *
	 * @return array<mixed> The saved settings, or an empty array if none are saved.
	 */
	private function get_graphic_data_settings(): array {
		$options = get_option( 'graphic_data_settings', [] );
		return is_array( $options ) ? $options : [];
	}

	private function normalize_desktop_modal_tab_size( $size ): string {
		return is_string( $size ) && isset( self::DESKTOP_MODAL_TAB_SIZES[ $size ] ) ? $size : 'large';
	}

	private function get_desktop_modal_tab_size(): string {
		return $this->normalize_desktop_modal_tab_size( $this->get_graphic_data_settings()['desktop_modal_tab_size'] ?? 'large' );
	}

	public function desktop_modal_tab_size_field_callback(): void {
		$size = $this->get_desktop_modal_tab_size();
		?>
		<select id="desktop-modal-tab-size" name="graphic_data_settings[desktop_modal_tab_size]" aria-describedby="desktop-modal-tab-size-description">
			<option value="large" <?php selected( $size, 'large' ); ?>>Large</option>
			<option value="medium" <?php selected( $size, 'medium' ); ?>>Medium</option>
			<option value="small" <?php selected( $size, 'small' ); ?>>Small</option>
		</select>
		<p class="description" id="desktop-modal-tab-size-description">Controls the width, padding, and minimum height of desktop modal topic buttons. Large is the default.</p>
		<?php
	}

	private function normalize_modal_tab_styles( array $options ): array {
		$styles = [];
		foreach ( self::MODAL_TAB_CHOICES as $key => $choices ) {
			$value = $options[ $key ] ?? '';
			$styles[ $key ] = is_string( $value ) && isset( $choices[ $value ] ) ? $value : array_key_first( $choices );
		}

		$gap = $options['modal_tab_gap'] ?? '';
		$styles['modal_tab_gap'] = is_scalar( $gap ) && is_numeric( $gap ) ? (string) max( 0, min( 48, (int) $gap ) ) : '';
		foreach ( self::MODAL_TAB_COLOR_FIELDS as $key => $field ) {
			$color = $options[ $key ] ?? '';
			$styles[ $key ] = is_string( $color ) ? sanitize_hex_color( $color ) ?: '' : '';
		}
		$prompt_text = $options['modal_tab_prompt_text'] ?? '';
		$prompt_text = is_string( $prompt_text ) ? sanitize_text_field( $prompt_text ) : '';
		$styles['modal_tab_prompt_text'] = '' === $prompt_text ? 'Select a Topic:' : $prompt_text;
		$styles['modal_tab_show_arrow'] = ! empty( $options['modal_tab_show_arrow'] );
		return $styles;
	}

	public function modal_tab_style_field_callback( array $args ): void {
		$key = $args['label_for'];
		$value = $this->normalize_modal_tab_styles( $this->get_graphic_data_settings() )[ $key ];
		$name = 'graphic_data_settings[' . $key . ']';

		if ( isset( self::MODAL_TAB_CHOICES[ $key ] ) ) {
			?>
			<select id="<?php echo esc_attr( $key ); ?>" name="<?php echo esc_attr( $name ); ?>">
				<?php foreach ( self::MODAL_TAB_CHOICES[ $key ] as $option => $label ) : ?>
					<option value="<?php echo esc_attr( $option ); ?>" <?php selected( $value, $option ); ?>><?php echo esc_html( $label ); ?></option>
				<?php endforeach; ?>
			</select>
			<?php if ( 'modal_tab_layout' === $key ) : ?>
				<p class="description">Standard grid uses equal-width buttons. Compact wrap fits each label. Folder tabs fit each label and use a classic tab outline. Standard grid folder tabs use that outline with equal-width buttons. Classic mode uses the original folder-style tabs with a white selected tab and disables the custom style controls.</p>
			<?php elseif ( 'modal_tab_prompt' === $key ) : ?>
				<p class="description">Controls the desktop prompt. The mobile topic picker always shows a prompt.</p>
			<?php endif; ?>
			<?php
		} elseif ( 'modal_tab_gap' === $key ) {
			?>
			<input type="number" id="<?php echo esc_attr( $key ); ?>" name="<?php echo esc_attr( $name ); ?>" min="0" max="48" step="1" value="<?php echo esc_attr( $value ); ?>"> px
			<p class="description">Leave blank to use the default spacing.</p>
			<?php
		} elseif ( isset( self::MODAL_TAB_COLOR_FIELDS[ $key ] ) ) {
			[ $fallback, $default_toggle, $default_label ] = self::MODAL_TAB_COLOR_FIELDS[ $key ];
			$color = strlen( $value ) === 4 ? preg_replace( '/([0-9a-fA-F])/', '$1$1', $value ) : $value;
			?>
			<input type="color" id="<?php echo esc_attr( $key ); ?>" name="<?php echo esc_attr( $name ); ?>" value="<?php echo esc_attr( $color ?: $fallback ); ?>" data-default-toggle="<?php echo esc_attr( $default_toggle ); ?>">
			<label><input type="checkbox" name="graphic_data_settings[<?php echo esc_attr( $default_toggle ); ?>]" value="1" <?php checked( '' === $value ); ?>> <?php echo esc_html( $default_label ); ?></label>
			<?php
		} elseif ( 'modal_tab_show_arrow' === $key ) {
			?>
			<input type="hidden" name="<?php echo esc_attr( $name ); ?>" value="0">
			<label><input type="checkbox" id="<?php echo esc_attr( $key ); ?>" name="<?php echo esc_attr( $name ); ?>" value="1" <?php checked( $value ); ?>> Show down arrow next to the selected tab title</label>
			<?php
		} else {
			?>
			<input type="text" class="regular-text" id="<?php echo esc_attr( $key ); ?>" name="<?php echo esc_attr( $name ); ?>" value="<?php echo esc_attr( $value ); ?>">
			<p class="description">Used on mobile and whenever the desktop prompt is displayed.</p>
			<?php
		}
	}

	private function print_classic_modal_tab_rules(): void {
		?>
		:root:has(> head > #graphic-data-desktop-modal-tab-size[data-gd-classic-tabs])
		.modal-content:not(.gd-mobile-modal-preview) :is(#myTab, .graphic-data-modal-tabs).nav-tabs:not(.gd-modal-topic-mode) {
			gap: 0;
			width: 98%;
			padding: 0;
			margin-inline: auto !important;
			margin-block-end: 0;
			border-bottom: 2px solid #dee2e6;

			& > .nav-item {
				flex: 0 0 auto;
				margin: 0;
			}

			& > .nav-item > .nav-link {
				height: auto;
				min-height: 0;
				margin: 0 0 -2px;
				padding: 20px 22px;
				border: 2px solid #dee2e6;
				border-radius: 6px 6px 0 0;
				background-color: #f2f2f3;
				color: #024880;
				font-size: 1.15rem;
				font-weight: 400;
				line-height: 1.5;
				opacity: 1;
			}

			& > .nav-item > .nav-link.active {
				border-color: #ced4da !important;
				background-color: #fff !important;
				color: #024880 !important;
				font-weight: 700;
			}
		}
		<?php
	}

	public function print_modal_tab_styles(): void {
		$styles = $this->normalize_modal_tab_styles( $this->get_graphic_data_settings() );
		$size = $this->get_desktop_modal_tab_size();
		$classic = 'classic' === $styles['modal_tab_layout'];
		if ( $classic ) {
			$styles = self::CLASSIC_MODAL_TAB_SETTINGS;
			$size = $styles['desktop_modal_tab_size'];
		}
		[ $padding_block, $padding_inline, $min_height, $row_width ] = self::DESKTOP_MODAL_TAB_SIZES[ $size ];
		$layout = $styles['modal_tab_layout'];
		$use_grid = in_array( $layout, [ 'grid', 'grid_folder' ], true );
		$use_folder = in_array( $layout, [ 'folder', 'grid_folder' ], true );
		$alignment = $styles['modal_tab_alignment'];
		$highlight = $styles['modal_tab_highlight'];
		$selected_text = $styles['modal_tab_selected_text'] ?: ( $highlight ? $this->modal_tab_highlight_text( $highlight ) : '' );
		$selected_border = $styles['modal_tab_selected_border'];
		$prompt_alignment = $styles['modal_tab_prompt'];
		$show_prompt = 'none' !== $prompt_alignment;
		$prompt_text = $styles['modal_tab_prompt_text'];
		// Escape a CSS string and prevent markup from closing the style element.
		$css_prompt = strtr( $prompt_text, [ '\\' => '\\\\', '"' => '\\"', '<' => '\\3c ' ] );
		$radius = [
			'auto'    => $use_folder ? '8px' : '999px',
			'slight'  => '4px',
			'rounded' => '12px',
			'pill'    => '999px',
		][ $styles['modal_tab_shape'] ];
		?>
		<style id="graphic-data-desktop-modal-tab-size"<?php echo $classic ? ' data-gd-classic-tabs' : ''; ?> data-topic-prompt="<?php echo esc_attr( $prompt_text ); ?>">
			:root {
				--gd-desktop-modal-tab-padding-block: <?php echo esc_html( $padding_block ); ?>;
				--gd-desktop-modal-tab-padding-inline: <?php echo esc_html( $padding_inline ); ?>;
				--gd-desktop-modal-tab-min-height: <?php echo esc_html( $min_height ); ?>;
				--gd-desktop-modal-tab-row-width: <?php echo esc_html( $row_width ); ?>;
				--gd-modal-tab-radius: <?php echo esc_html( $radius ); ?>;
				--gd-modal-tab-align: <?php echo esc_html( $alignment ); ?>;
				<?php if ( ! $use_grid ) : ?>
					--gd-modal-tab-basis: auto;
					--gd-modal-tab-pair-basis: auto;
				<?php endif; ?>
				--gd-modal-tab-height: var(--gd-desktop-modal-tab-min-height);
				<?php if ( '' !== $styles['modal_tab_gap'] ) : ?>
					--gd-modal-tab-gap: <?php echo esc_html( $styles['modal_tab_gap'] ); ?>px;
				<?php endif; ?>
				<?php if ( $highlight ) : ?>
					--gd-modal-tab-highlight: <?php echo esc_html( $highlight ); ?>;
				<?php endif; ?>
				<?php if ( $selected_text ) : ?>
					--gd-modal-tab-highlight-text: <?php echo esc_html( $selected_text ); ?>;
				<?php endif; ?>
				--gd-mobile-modal-tab-cue: "<?php echo $css_prompt; ?>";
				--gd-modal-tab-cue: <?php echo $show_prompt ? 'var(--gd-mobile-modal-tab-cue)' : 'none'; ?>;
				--gd-modal-tab-cue-align: <?php echo esc_html( $show_prompt ? $prompt_alignment : 'center' ); ?>;
			}
			.gd-mobile-modal-preview :is(#myTab, .graphic-data-modal-tabs).nav-tabs > .nav-item {
				display: none !important;
			}

			:root:has(> head > #graphic-data-desktop-modal-tab-size)
			.modal-content :is(#myTab, .graphic-data-modal-tabs).nav-tabs.gd-modal-topic-mode {
				width: auto !important;
				margin: 0 var(--bs-modal-padding, 1rem) !important;
				padding: 0 !important;
				border-block-start: 0;
			}

			:root:has(> head > #graphic-data-desktop-modal-tab-size)
			.modal-content .modal-body > :is(#myTab, .graphic-data-modal-tabs).nav-tabs.gd-modal-topic-mode {
				margin-inline: 0 !important;
			}

			.modal-content > .modal-body:has(+ .nav-tabs.gd-modal-topic-mode) {
				padding-block-end: 0 !important;
			}

			:root:has(> head > #graphic-data-desktop-modal-tab-size)
			.modal-content:has(:is(#accordion-container, .graphic-data-modal-accordion) .accordion-button)
			:is(#myTab, .graphic-data-modal-tabs).nav-tabs.gd-modal-topic-mode {
				border-block-start: 2px solid rgba(0, 0, 0, 0.12);
			}

			:root:has(> head > #graphic-data-desktop-modal-tab-size)
			.modal-content .modal-body:has(:is(#accordion-container, .graphic-data-modal-accordion) .accordion-button)
			> :is(#myTab, .graphic-data-modal-tabs).nav-tabs.gd-modal-topic-mode {
				margin-block-start: var(--bs-modal-padding, 1rem) !important;
			}

			.modal-content > .modal-body:has(:is(#accordion-container, .graphic-data-modal-accordion) .accordion-button):has(+ .nav-tabs.gd-modal-topic-mode) {
				padding-block-end: var(--bs-modal-padding, 1rem) !important;
			}

			.nav-tabs.gd-modal-topic-mode > .gd-modal-topic-picker {
				margin: 2rem 0;
			}

			.nav-tabs .gd-modal-topic-picker label {
				grid-template-columns: minmax(0, 1fr) auto;
				padding: 0 1rem;
				border-radius: 0;
				background-color: #fff;
				color: <?php echo $styles['modal_tab_selected_text'] ? esc_html( $styles['modal_tab_selected_text'] ) : 'var(--gd-modal-control-background, #03386c)'; ?>;
			}
			.nav-tabs .gd-modal-topic-picker label > select {
				grid-area: 2 / 1 / 3 / -1;
				min-height: 3.5rem;
				font-size: 1.125rem;
				background-color: #fff;
				color: inherit;
				border-color: currentColor;
			}
			<?php if ( $classic ) : ?>
				.nav-tabs .gd-modal-topic-picker label,
				.nav-tabs .gd-modal-topic-picker label > select {
					background-color: #fff;
					color: #024880;
				}
				.nav-tabs .gd-modal-topic-picker label > select {
					border: 2px solid currentColor;
				}
			<?php endif; ?>
			<?php if ( $highlight || $selected_text ) : ?>
				.modal-content :is(#myTab, .graphic-data-modal-tabs).nav-tabs > .nav-item > .nav-link.active {
					<?php if ( $highlight ) : ?>
						background-color: var(--gd-modal-tab-highlight) !important;
					<?php endif; ?>
					color: var(--gd-modal-tab-highlight-text) !important;
				}
			<?php endif; ?>
			<?php if ( $selected_border ) : ?>
				.modal-content :is(#myTab, .graphic-data-modal-tabs).nav-tabs > .nav-item > .nav-link.active {
					border-color: <?php echo esc_html( $selected_border ); ?> !important;
				}
			<?php endif; ?>
			<?php if ( $styles['modal_tab_show_arrow'] ) : ?>
				.modal-content :is(#myTab, .graphic-data-modal-tabs).nav-tabs > .nav-item > .nav-link.active::after {
					content: "▼" / "" !important;
					margin-left: 0.3rem;
					font-size: <?php echo $classic ? '0.9em' : '0.65em'; ?>;
					<?php if ( ! $classic ) : ?>
						display: inline-block;
						line-height: 1;
						vertical-align: middle;
						transform: translateY(-1px);
					<?php endif; ?>
				}
			<?php endif; ?>
			.gd-modal-topic-picker label > strong {
				position: absolute;
				width: 1px;
				height: 1px;
				overflow: hidden;
				clip-path: inset(50%);
			}
			.gd-modal-topic-picker label::before {
				grid-area: 1 / 1;
				content: var(--gd-mobile-modal-tab-cue) / "";
				text-align: left;
				font-weight: 550;
				overflow-wrap: anywhere;
			}
			.gd-modal-topic-picker label::after {
				grid-area: 1 / 2;
				align-self: center;
				font-size: 0.75em;
				font-weight: 400;
			}
			<?php // A modal supports up to six topics. Count only the options in the rendered picker. ?>
			.gd-modal-topic-picker label:has(> select > option:only-child)::after {
				content: "1 topic";
			}
			<?php for ( $topic_count = 2; $topic_count <= 6; ++$topic_count ) : ?>
				.gd-modal-topic-picker label:has(> select > option:nth-child(<?php echo (int) $topic_count; ?>):last-child)::after {
					content: "<?php echo (int) $topic_count; ?> topics";
				}
			<?php endfor; ?>
			<?php if ( $classic ) : ?>
				<?php $this->print_classic_modal_tab_rules(); ?>
			<?php endif; ?>
			<?php if ( 'left' === $alignment || 'left' === $prompt_alignment ) : ?>
				.modal-body > :is(#myTab, .graphic-data-modal-tabs).nav-tabs {
					--gd-left-tab-inset: 0px;
				}
			<?php endif; ?>
			<?php if ( 'left' === $alignment ) : ?>
				:root:has(> head > #graphic-data-desktop-modal-tab-size)
				.modal-content:not(.gd-mobile-modal-preview) :is(#myTab, .graphic-data-modal-tabs).nav-tabs:not(.gd-modal-topic-mode) {
					box-sizing: border-box;
					width: calc(100% - 2 * var(--gd-left-tab-inset, 1rem));
					margin-inline: var(--gd-left-tab-inset, 1rem) !important;
					padding-inline: 0 calc(98% - var(--gd-desktop-modal-tab-row-width, 98%));
				}
			<?php endif; ?>
			<?php if ( 'left' === $prompt_alignment && 'left' !== $alignment ) : ?>
				.modal-content:not(.gd-mobile-modal-preview) :is(#myTab, .graphic-data-modal-tabs).nav-tabs:not(.gd-modal-topic-mode):has(> .nav-item > .nav-link:not([style*="display: none"])) {
					&::before,
					&::after {
						overflow-wrap: anywhere;
						font-size: 0.8em;
						line-height: 1.5;
					}

					&::before {
						position: absolute;
						inset-block-start: 0;
						/* The centered tab list takes up 98% of its parent. */
						inset-inline: calc(var(--gd-left-tab-inset, 1rem) - 100% / 98);
					}

					&::after {
						/* Keep room for the prompt even when it wraps. */
						content: var(--gd-modal-tab-cue) / "";
						order: -1;
						flex: 0 0 100%;
						visibility: hidden;
					}
				}
			<?php endif; ?>
		</style>
		<?php
	}

	private function modal_tab_highlight_text( string $color ): string {
		$channels = str_split( substr( $color, 1 ), strlen( $color ) === 4 ? 1 : 2 );
		$linear = array_map( static function ( $channel ) {
			$value = hexdec( strlen( $channel ) === 1 ? $channel . $channel : $channel ) / 255;
			return $value <= 0.04045 ? $value / 12.92 : ( ( $value + 0.055 ) / 1.055 ) ** 2.4;
		}, $channels );
		$luminance = $linear[0] * 0.2126 + $linear[1] * 0.7152 + $linear[2] * 0.0722;
		return $luminance > 0.179 ? '#000' : '#fff';
	}

	public function print_figure_resource_links_setting(): void {
		if ( ! empty( $this->get_graphic_data_settings()['condense_figure_resource_links'] ) ) {
			echo '<meta name="graphic-data-condense-figure-resource-links" content="1">' . "\n";
		}
	}

	public function figure_resource_links_field_callback(): void {
		$options = $this->get_graphic_data_settings();
		?>
		<label>
			<input type="checkbox" id="condense-figure-resource-links" name="graphic_data_settings[condense_figure_resource_links]" value="1" aria-describedby="condense-figure-resource-links-description" <?php checked( ! empty( $options['condense_figure_resource_links'] ) ); ?>>
			Condense Monitoring Program and Data links into the figure info bar.
		</label>
		<p class="description" id="condense-figure-resource-links-description">
			Leave unchecked to keep the separate gray bar (default).
			After turning this setting on or off, save your changes and go to
			<a href="<?php echo esc_url( admin_url( 'admin.php?page=graphic-data-content-transfer#graphic-data-transfer-rebuild' ) ); ?>">Graphic Data &gt; Content Transfer &gt; Standalone figure HTML</a>.
			Select <strong>every Figure</strong> and click <strong>Rebuild</strong> to update existing standalone HTML files.
		</p>
		<?php
	}

	/**
	 * Pass the alternating modal figure background color to the figure-render script module.
	 *
	 * Hooked to the `script_module_data_@graphic-data/figure-render` filter.
	 *
	 * @param array<string, mixed> $data Data passed to the script module.
	 * @return array<string, mixed> The data, with modalFigureBackgroundColor added when alternating backgrounds are on.
	 */
	public function add_figure_render_settings( array $data ): array {
		$options = $this->get_graphic_data_settings();
		if ( ! empty( $options['modal_figure_alternate_backgrounds'] ) ) {
			$data['modalFigureBackgroundColor'] = $this->sanitize_modal_figure_background_color( $options['modal_figure_background_color'] ?? '' );
		}

		return $data;
	}

	/**
	 * Render the "Modal figure backgrounds" settings field: the alternate-backgrounds checkbox and its color.
	 *
	 * @return void
	 */
	public function modal_figure_backgrounds_field_callback(): void {
		$options = $this->get_graphic_data_settings();
		$color = $this->sanitize_modal_figure_background_color( $options['modal_figure_background_color'] ?? '' );
		?>
		<label>
			<input type="checkbox" id="modal-figure-alternate-backgrounds" name="graphic_data_settings[modal_figure_alternate_backgrounds]" value="1" <?php checked( ! empty( $options['modal_figure_alternate_backgrounds'] ) ); ?>>
			Alternate figure backgrounds, starting with white in each tab.
		</label>
		<p>
			<label>
				<input type="color" name="graphic_data_settings[modal_figure_background_color]" value="<?php echo esc_attr( $color ); ?>">
				Background for every second figure
			</label>
		</p>
		<?php
	}

	/**
	 * Callback function to render the link behavior toggle switch.
	 *
	 * Displays a checkbox toggle for whether links should open by default in a new tab.
	 * The value is saved to wp_options as links_new_tab_by_default.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function link_behavior_checkbox_callback() {
		$options = get_option( 'graphic_data_settings' );
		$value = isset( $options['links_new_tab_by_default'] ) ? $options['links_new_tab_by_default'] : false;
		$checked = $value ? 'checked' : '';
		?>
		<label class="switch">
			<input type="checkbox" name="graphic_data_settings[links_new_tab_by_default]" value="1" <?php echo esc_attr( $checked ); ?>>
			<span class="slider"></span>
		</label>
		<br>
		<p>If checked, all Info and Photo links will open in a new tab. Additionally, if checked, links within taglines and figure captions will open by default in a new tab.<br>For the latter, individual links can still be individually selected to open in the same tab. </p>
		<style>
			/* Toggle switch styling */
			.switch {
				position: relative;
				display: inline-block;
				width: 60px;
				height: 34px;
			}

			.switch input {
				opacity: 0;
				width: 0;
				height: 0;
			}

			.slider {
				position: absolute;
				cursor: pointer;
				top: 0;
				left: 0;
				right: 0;
				bottom: 0;
				background-color: #ccc;
				transition: .4s;
				border-radius: 34px;
			}

			.slider:before {
				position: absolute;
				content: "";
				height: 26px;
				width: 26px;
				left: 4px;
				bottom: 4px;
				background-color: white;
				transition: .4s;
				border-radius: 50%;
			}

			input:checked + .slider {
				background-color: #2196F3;
			}

			input:focus + .slider {
				box-shadow: 0 0 1px #2196F3;
			}

			input:checked + .slider:before {
				transform: translateX(26px);
			}
		</style>
		<?php
	}

	/**
	 * Registers custom REST API routes for plugin settings.
	 *
	 * Creates a public GET endpoint at 'graphic_data/v1/footer-settings'
	 * that provides read-only access to footer settings data.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function register_rest_settings() {
		// Register custom REST route for read-only access.
		register_rest_route(
			'graphic_data/v1',
			'/footer-settings',
			[
				'methods' => 'GET',
				'callback' => [ $this, 'get_footer_settings' ],
				'get_footer_settings',
				'permission_callback' => '__return_true', // Public access.
				'args' => [],
			]
		);
	}

	/**
	 * Retrieves footer settings for the REST API endpoint.
	 *
	 * Returns the sitewide footer title and content from the plugin settings
	 * as a JSON response for use by external applications or themes.
	 *
	 * @since 1.0.0
	 * @param WP_REST_Request $request The REST API request object.
	 * @return WP_REST_Response The response containing footer settings data.
	 */
	public function get_footer_settings( $request ) {
		$settings = get_option( 'graphic_data_settings', [] );
		return rest_ensure_response(
			[
				'sitewide_footer_title' => isset( $settings['sitewide_footer_title'] ) ? $settings['sitewide_footer_title'] : '',
				'sitewide_footer' => isset( $settings['site_footer'] ) ? $settings['site_footer'] : '',  // Changed to 'site_footer'.
			]
		);
	}

	/**
	 * Callback function to render the "Site footer title" field.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function sitewide_footer_title_field_callback() {
		$options = get_option( 'graphic_data_settings' );
		// Ensure the correct option key is used, assuming it's 'sitewide_footer_title'.
		$value = isset( $options['sitewide_footer_title'] ) ? $options['sitewide_footer_title'] : '';
		?>
		<input type="text" name="graphic_data_settings[sitewide_footer_title]" value="<?php echo esc_attr( $value ); ?>" class="regular-text">


		<p class="description">Enter the title for the site-wide footer. This will appear as the heading for the first column in the footer across all pages. If you don't want a site-wide footer, leave this field blank.</p>
		<?php
	}

	/**
	 * Callback function to render the "Site footer" rich text editor field.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function sitewide_footer_field_callback() {
		$options = get_option( 'graphic_data_settings' );
		$value = isset( $options['site_footer'] ) ? $options['site_footer'] : '';
		$editor_id = 'site_footer_editor'; // Unique ID for the editor.
		$settings = array(
			'textarea_name' => 'graphic_data_settings[site_footer]', // Important for saving.
			'media_buttons' => true, // Set to false if you don't want media buttons.
			'textarea_rows' => 10, // Number of rows.
			'tinymce'       => array(
				'paste_as_text' => true,  // Force plain-text paste.
			),
			'quicktags'     => true,  // Enable quicktags.
		);
		wp_editor( wp_kses_post( $value ), $editor_id, $settings );
		?>
		<p class="description">The content in this field will appear as the first column in the footer across all pages. If you don't want a site-wide footer, then leave this field blank.</p>
		<?php
	}

	/**
	 * Callback function to render the "Front Page Break Text" field.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function front_page_break_text_field_callback() {
		$options = get_option( 'graphic_data_settings' );
		$value = isset( $options['front_page_break_text'] ) ? $options['front_page_break_text'] : '';
		?>
		<input type="text" name="graphic_data_settings[front_page_break_text]" value="<?php echo esc_attr( $value ); ?>" class="regular-text">
		<p class="description">For the front page tiles, what word or phrase should be on its own line? If no such behavior is wanted, leave this field blank.</p>
		<?php
	}

	/**
	 * Callback function to render the "Front Page Code Block" textarea field.
	 *
	 * Displays a code block textarea for entering custom code on the front page.
	 * Only visible to users with the manage_options capability.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function front_page_code_block_field_callback() {
		if ( ! current_user_can( 'manage_options' ) ) {
			?>
			<p class="description">
				This field is only available to site administrators.
			</p>
			<?php
			return;
		}
		$options = get_option( 'graphic_data_settings' );
		$value = isset( $options['front_page_code_block'] ) ? $options['front_page_code_block'] : '';
		?>
		<p class="description">
			Enter HTML or embed code for the front page code block. This will appear as the first element below the navigation bar on the front page.
			<br><strong>Warning:</strong> Content entered here will be rendered without security checks or sanitization. Ensure that any code you enter is safe and from a trusted source.
		</p>
		<textarea name="graphic_data_settings[front_page_code_block]" rows="10" cols="80" class="large-text code"><?php echo esc_textarea( $value ); ?></textarea>
		<?php
	}

	/**
	 * Callback function to render the "Intro Text" rich text editor field.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function intro_text_field_callback() {
		$options = get_option( 'graphic_data_settings' );
		$value = isset( $options['intro_text'] ) ? $options['intro_text'] : '';
		$editor_id = 'graphic_data_intro_text_editor'; // Unique ID for the editor.
		$settings = array(
			'textarea_name' => 'graphic_data_settings[intro_text]', // Important for saving.
			'media_buttons' => true, // Set to false if you don't want media buttons.
			'textarea_rows' => 10, // Number of rows.
			'tinymce'       => array(
				'paste_as_text' => true,  // Force plain-text paste.
			),
			'quicktags'     => true,  // Enable quicktags.
		);
		wp_editor( wp_kses_post( $value ), $editor_id, $settings );
		?>
		<p class="description">This text will appear on your site's front page. If you have a single instance site, with "single instance" selected in the theme, this field does not apply.</p>
		<?php
	}

	/**
	 * Callback function for rendering the Google Analytics Measurement ID field in the settings page.
	 *
	 * This function generates an input field for the Google Analytics Measurement ID and provides
	 * additional instructions and links for users to configure their Google Analytics setup.
	 *
	 * @return void
	 */
	public function google_analytics_measurement_id_field_callback() {
		$options = get_option( 'graphic_data_settings' );
		$value = isset( $options['google_analytics_measurement_id'] ) ? $options['google_analytics_measurement_id'] : '';
		?>
		<input type="text" name="graphic_data_settings[google_analytics_measurement_id]" value="<?php echo esc_attr( $value ); ?>" class="regular-text" placeholder="G-XXXXXXXXXXXX">
		<p class="description">
			Enter the Google Analytics Measurement ID for your site.
			<br>
			<a href="https://support.google.com/analytics/answer/9539598" target="_blank" rel="noopener noreferrer">Learn how to find your Measurement ID</a>.
		</p>
		<?php
	}

	/**
	 * Callback function to render the line graph arguments text editor field.
	 *
	 * Displays a plain text editor for configuring default arguments
	 * used when generating interactive time series line charts.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function interactive_line_arguments_callback() {
		$options = get_option( 'graphic_data_settings' );
		$value = isset( $options['interactive_line_arguments'] ) ? $options['interactive_line_arguments'] : '';
		$editor_id = 'interactive_line_arguments_editor'; // Unique ID for the editor.
		$settings = array(
			'textarea_name' => 'graphic_data_settings[interactive_line_arguments]', // Important for saving.
			'media_buttons' => false, // Set to false if you don't want media buttons.
			'textarea_rows' => 10, // Number of rows.
			'tinymce'       => false, // Use TinyMCE.
			'quicktags'     => false,  // Enable quicktags.
		);
		wp_editor( wp_kses_post( $value ), $editor_id, $settings );
	}

	/**
	 * Callback function to render the line graph custom style settings field.
	 *
	 * Displays a collapsible options panel for configuring custom style
	 * defaults for interactive time series line charts.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function interactive_line_defaults_callback() {
		$options = get_option( 'graphic_data_settings' );
		$interactive_line_arguments_value = isset( $options['interactive_line_arguments'] ) ? $options['interactive_line_arguments'] : '';
		$value   = isset( $options['interactive_line_defaults'] ) ? $options['interactive_line_defaults'] : '';
		?>
		<div id="interactive_line_arguments_value" data-value="<?php echo esc_attr( $interactive_line_arguments_value ); ?>"></div>
		<details>
		<summary style="cursor:pointer; font-weight:bold;">
			Expand/Collapse Options
		</summary>
		<div id="lineDefaultSelector" style="margin-top:10px;"></div>
		
		</details> 
		<?php
	}
	/**
	 * Callback function to render the bar chart arguments text editor field.
	 *
	 * Displays a plain text editor for configuring default arguments
	 * used when generating interactive bar charts.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function interactive_bar_arguments_callback() {
		$options = get_option( 'graphic_data_settings' );
		$value = isset( $options['interactive_bar_arguments'] ) ? $options['interactive_bar_arguments'] : '';
		$editor_id = 'interactive_bar_arguments_editor'; // Unique ID for the editor.
		$settings = array(
			'textarea_name' => 'graphic_data_settings[interactive_bar_arguments]', // Important for saving.
			'media_buttons' => false, // Set to false if you don't want media buttons.
			'textarea_rows' => 10, // Number of rows.
			'tinymce'       => false, // Use TinyMCE.
			'quicktags'     => false,  // Enable quicktags.
		);
		wp_editor( wp_kses_post( $value ), $editor_id, $settings );
	}

	/**
	 * Callback function to render the bar chart custom style settings field.
	 *
	 * Displays a collapsible options panel for configuring custom style
	 * defaults for interactive time series bar charts.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function interactive_bar_defaults_callback() {
		$options = get_option( 'graphic_data_settings' );
		$interactive_bar_arguments_value = isset( $options['interactive_bar_arguments'] ) ? $options['interactive_bar_arguments'] : '';
		$value   = isset( $options['interactive_bar_defaults'] ) ? $options['interactive_bar_defaults'] : '';
		?>
		<div id="interactive_bar_arguments_value" data-value="<?php echo esc_attr( $interactive_bar_arguments_value ); ?>"></div>
		<details>
		<summary style="cursor:pointer; font-weight:bold;">
			Expand/Collapse Options
		</summary>
		<div id="barDefaultSelector" style="margin-top:10px;"></div>
		
		</details>

		<p class="description">
			<br>
			<br>
			Be sure to click the "Save Changes" below when complete.
			<br>
		</p>   
		<?php
	}

	/**
	 * Callback function for rendering the Google Tags Container ID field in the settings page.
	 *
	 * This function generates an input field for the Google Tags Container ID and provides
	 * additional instructions and links for users to configure their Google Tag Manager setup.
	 * It also includes a JavaScript implementation to dynamically modify and download a JSON
	 * container file with user-provided IDs.
	 *
	 * @return void
	 */
	public function google_tags_container_id_field_callback() {
		// Retrieve the plugin settings from the WordPress options table.
		$options = get_option( 'graphic_data_settings' );
		// Get the Google Tags Container ID from the settings, or set a default empty value.
		$value = isset( $options['google_tags_container_id'] ) ? $options['google_tags_container_id'] : '';
		// Get the Google Analytics Measurement ID from the settings, or set a default empty value.
		$value_gtm_container = isset( $options['google_analytics_measurement_id'] ) ? $options['google_analytics_measurement_id'] : '';
		// Define the example JSON file name and its folder path.
		$example_container_json = 'example_google_container_tags.json';
		$example_folder = get_site_url() . '/wp-content/plugins/graphic_data_plugin/example_files/';
		// Generate the full URL for the example JSON file.
		$filedownload = esc_url( $example_folder . $example_container_json )

		?>
		<input type="text" name="graphic_data_settings[google_tags_container_id]" value="<?php echo esc_attr( $value ); ?>" class="regular-text" placeholder="GTM-XXXXXXXX">
		<p class="description">
			Enter the Google Tags Container ID for your site.
			<br>
			<a href="https://support.google.com/tagmanager/answer/14847097?hl=en" target="_blank" rel="noopener noreferrer">Learn how to find your Container ID (2. Install a web container > Step 4)</a>.
			<br>
			<br>
			Enter both IDs above, then click below to download, then import this container into your Google Tag Manager instance.
			<br>
			<a href="#" id="downloadLink" target="" rel="noopener noreferrer">Download Container File</a>
			<br>
			<a href="https://support.google.com/tagmanager/answer/6106997" target="_blank" rel="noopener noreferrer">Learn how to import a container into Google Tag Manager</a>
			<br>
			<br>
			Be sure to click the "Save Changes" below when complete.
			<br>
		</p>
		<script>
			/**
			* JavaScript functionality:
			* - Listens for a click event on the "Download Container File" link.
			* - Fetches the example JSON file from the server.
			* - Dynamically replaces placeholder values ("G-EXAMPLE" and "GTM-EXAMPLE") in the JSON
			*   with the user-provided Google Analytics Measurement ID and Google Tags Container ID.
			* - Creates a downloadable JSON file with the modified data.
			* - Triggers the download of the modified file.
			* - Handles errors during the fetch process and logs them to the console.
			*/
			document.getElementById('downloadLink').addEventListener('click', function (event) {
				event.preventDefault();  // Prevent the default link behavior.

				// GA4 Measurement ID passed from PHP.
				var gaMeasurementId = "<?php echo esc_js( $value ); ?>"; 

				// GA4 Measurement ID passed from PHP.
				var gtmContainerId = "<?php echo esc_js( $value_gtm_container ); ?>";


				// Fetch the GTM container JSON from the local server.
				const rootURL = window.location.origin;
				const figureRestCall = `${rootURL}/wp-content/plugins/graphic_data_plugin/example_files/example_google_container_tags.json`;
				fetch( figureRestCall )  // Update with the correct path.
					.then( response => response.json() )  // Parse JSON.
					.then( jsonData => {
						// Loop through the tags and replace "G-EXAMPLE" with the dynamic GA Measurement ID.
						jsonData.containerVersion.tag.forEach(tag => {
							tag.parameter.forEach(param => {
								if ( param.key === "tagId" && param.value === "G-EXAMPLE" ) {
									param.value = gaMeasurementId;  // Replace with the actual GA Measurement ID.
								}
								if ( param.key === "publicId" && param.value === "GTM-EXAMPLE" ) {
									param.value = gtmContainerId;  // Replace with the actual GA Measurement ID.
								}
							});
						});

						// Loop through the tagIds array and replace "GTM-EXAMPLE" with gtmContainerId.
						jsonData.containerVersion.container.tagIds.forEach((tagId, index) => {
							if ( tagId === "GTM-EXAMPLE" ) {
								jsonData.containerVersion.container.tagIds[index] = gtmContainerId;  // Replace with the GTM Container ID.
							}
						});

						// Create a Blob from the modified JSON data.
						const jsonString = JSON.stringify( jsonData, null, 2 );  // Format JSON with indentation.
						const blob = new Blob( [jsonString], { type: 'application/json' } );

						console.log(jsonString);
						console.log(blob);

						// Create a download link for the modified file.
						const url = URL.createObjectURL( blob );
						const a = document.createElement( 'a' );
						a.href = url;
						a.download = 'GTM-EXAMPLE-CONTAINER.json';  // Set the filename for the download.

						// Programmatically click the download link to trigger the download.
						a.click();

						// Clean up the object URL after the download.
						URL.revokeObjectURL( url );
					})
					.catch( error => {
						console.error( "Error fetching the JSON file:", error );
					});
			});
		</script>
		<?php
	}

	/**
	 * The settings page tab to show first: the "tab" query argument, or the first tab.
	 *
	 * @return string A key of self::TABS.
	 */
	private function get_current_tab(): string {
		$tab = isset( $_GET['tab'] ) ? sanitize_key( wp_unslash( $_GET['tab'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Only chooses the tab to show.
		return isset( self::TABS[ $tab ] ) ? $tab : array_key_first( self::TABS );
	}

	/**
	 * URL of a settings page tab.
	 *
	 * @param string               $tab  A key of self::TABS.
	 * @param array<string, mixed> $args Extra query arguments.
	 * @return string The admin URL.
	 */
	private function get_tab_url( string $tab, array $args = [] ): string {
		return add_query_arg(
			[
				'page' => 'graphic-data-settings',
				'tab'  => $tab,
			] + $args,
			admin_url( 'admin.php' )
		);
	}

	/**
	 * Whether the tutorial content is on the site: any post made by the tutorial.
	 *
	 * Looks at the content itself instead of a stored flag, so the answer is right
	 * however the content got there (the settings page, or a WordPress Playground blueprint).
	 *
	 * @return bool
	 */
	public static function is_tutorial_content_present(): bool {
		$posts = get_posts(
			[
				'post_type'              => [ 'instance', 'scene', 'modal', 'figure', 'about', 'page' ],
				'post_status'            => 'any',
				'posts_per_page'         => 1,
				'fields'                 => 'ids',
				'no_found_rows'          => true,
				'update_post_term_cache' => false,
				'meta_query'             => [ // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Runs only on the settings page.
					[
						'key'     => 'tutorial_id',
						'compare' => 'EXISTS',
					],
				],
			]
		);
		return ! empty( $posts );
	}

	/**
	 * Handle the Install / Remove buttons of the Tutorial tab (admin-post.php).
	 *
	 * @return void
	 */
	public function handle_tutorial_content_action() {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( 'Only administrators can install or remove the tutorial content.', '', [ 'response' => 403 ] );
		}
		check_admin_referer( self::TUTORIAL_ACTION );

		$action = isset( $_POST['tutorial_action'] ) ? sanitize_key( wp_unslash( $_POST['tutorial_action'] ) ) : '';
		$present = self::is_tutorial_content_present();

		if ( 'install' === $action ) {
			$result = $present ? 'already-installed' : 'installed';
			if ( ! $present ) {
				$this->install_tutorial_content();
			}
		} elseif ( 'remove' === $action ) {
			if ( empty( $_POST['confirm_remove'] ) ) {
				$result = 'not-confirmed';
			} else {
				$this->remove_tutorial_content();
				$result = 'removed';
			}
		} else {
			$result = 'unknown';
		}

		wp_safe_redirect( $this->get_tab_url( 'tutorial', [ 'gd_tutorial' => $result ] ) );
		exit;
	}

	/**
	 * Create the tutorial content, and put the tutorial's example text in the
	 * front page introduction, site-wide footer and front page code block.
	 *
	 * The figures' saved interactive figures and standalone HTML are then built in the
	 * browser when the settings page opens (see enqueue_tutorial_figure_build()).
	 *
	 * @return void
	 */
	private function install_tutorial_content() {
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-tutorial-content.php';
		$tutorial = new Graphic_Data_Tutorial_Content();
		$user_id  = get_current_user_id();

		$tutorial->create_tutorial_instance_types();
		$tutorial->create_tutorial_instances( $user_id );
		$tutorial->create_tutorial_standard_pages( $user_id );
		$tutorial->create_tutorial_scenes( $user_id );
		$tutorial->create_tutorial_modals( $user_id );
		$tutorial->create_tutorial_figures( $user_id );
		$tutorial->fill_tutorial_pages();
		$tutorial->create_tutorial_about_page( $user_id );

		update_option( 'graphic_data_settings', $tutorial->create_graphic_data_settings_content( $this->get_graphic_data_settings() ) );
	}

	/**
	 * Permanently delete the tutorial content, including any changes made to it, and
	 * clear the front page introduction, site-wide footer and front page code block.
	 *
	 * @return void
	 */
	private function remove_tutorial_content() {
		require_once plugin_dir_path( __DIR__ ) . 'includes/admin-tutorial-content.php';
		$tutorial = new Graphic_Data_Tutorial_Content();

		$tutorial->delete_data_json_files();
		$tutorial->delete_tutorial_instance_types();
		$tutorial->delete_tutorial_images();
		$tutorial->delete_tutorial_posts();

		update_option( 'graphic_data_settings', $tutorial->delete_graphic_data_settings_content( $this->get_graphic_data_settings() ) );
	}

	/**
	 * Show the outcome of a tutorial install or remove.
	 *
	 * @return void
	 */
	private function render_tutorial_result_notice() {
		$result = isset( $_GET['gd_tutorial'] ) ? sanitize_key( wp_unslash( $_GET['gd_tutorial'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- Only chooses a message.
		$notices = [
			'installed'         => [ 'success', 'The tutorial content was installed.' ],
			'already-installed' => [ 'info', 'The tutorial content is already installed.' ],
			'removed'           => [ 'success', 'The tutorial content was removed.' ],
			'not-confirmed'     => [ 'error', 'Nothing was removed. Tick the confirmation box to remove the tutorial content.' ],
		];
		if ( isset( $notices[ $result ] ) ) {
			printf(
				'<div class="notice notice-%s is-dismissible"><p>%s</p></div>',
				esc_attr( $notices[ $result ][0] ),
				esc_html( $notices[ $result ][1] )
			);
		}
	}

	/**
	 * Render the Tutorial tab: what the tutorial content is, and a button to install or remove it.
	 *
	 * @return void
	 */
	private function render_tutorial_panel() {
		$present = self::is_tutorial_content_present();
		?>
		<h2>Tutorial Content</h2>
		<p>New to Graphic Data? The tutorial content adds working examples of everything in action: example Instances, Scenes, Modals, Figures, pages and an About page.</p>
		<p>
			<strong>Status:</strong>
			<?php echo $present ? 'The tutorial content is installed.' : 'The tutorial content is not installed.'; ?>
		</p>
		<?php if ( ! current_user_can( 'manage_options' ) ) : ?>
			<p class="description">Only site administrators can install or remove the tutorial content.</p>
			<?php
			return;
		endif;
		?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" class="gd-tutorial-form">
			<input type="hidden" name="action" value="<?php echo esc_attr( self::TUTORIAL_ACTION ); ?>">
			<?php wp_nonce_field( self::TUTORIAL_ACTION ); ?>
			<?php if ( $present ) : ?>
				<input type="hidden" name="tutorial_action" value="remove">
				<p>Removing the tutorial content <strong>permanently deletes</strong> all of it, including any changes you made to it. It also clears the front page introduction, the site-wide footer and the front page code block.</p>
				<p>
					<label>
						<input type="checkbox" name="confirm_remove" value="1" required>
						Yes, permanently delete the tutorial content
					</label>
				</p>
				<?php submit_button( 'Remove Tutorial Content', 'gd-button-danger', 'submit', false ); ?>
			<?php else : ?>
				<input type="hidden" name="tutorial_action" value="install">
				<p>Installing replaces the front page introduction, the site-wide footer and the front page code block with the tutorial's example text. When you are done with the tutorial, remove it from this tab.</p>
				<?php submit_button( 'Install Tutorial Content', 'primary', 'submit', false ); ?>
			<?php endif; ?>
		</form>
		<?php
	}

	/**
	 * Renders the plugin settings page in the WordPress admin.
	 *
	 * The settings are split over tabs that are parts of one form, so saving always
	 * submits every setting (the sanitizer treats a missing checkbox as off). The
	 * Tutorial tab has its own form. Tab links work without JavaScript; with it, tabs
	 * switch in place so unsaved changes on other tabs are kept.
	 *
	 * @since 1.0.0
	 * @return void
	 */
	public function settings_page() {
		// Check user capabilities.
		$user = wp_get_current_user();
		if ( in_array( 'author', (array) $user->roles, true ) ) {
			return;
		}
		$current = $this->get_current_tab();
		?>
		<div class="wrap gd-settings">
			<h1><?php echo esc_html( get_admin_page_title() ); ?></h1>
			<?php settings_errors(); ?>
			<?php $this->render_tutorial_result_notice(); ?>
			<nav class="nav-tab-wrapper gd-settings-tabs" aria-label="Settings sections">
				<?php foreach ( self::TABS as $tab => $label ) : ?>
					<a href="<?php echo esc_url( $this->get_tab_url( $tab ) ); ?>" data-tab="<?php echo esc_attr( $tab ); ?>"
						class="nav-tab<?php echo $tab === $current ? ' nav-tab-active' : ''; ?>"
						<?php echo $tab === $current ? 'aria-current="page"' : ''; ?>><?php echo esc_html( $label ); ?></a>
				<?php endforeach; ?>
			</nav>
			<form id="gd-settings-form" action="options.php" method="post" <?php echo 'tutorial' === $current ? 'hidden' : ''; ?>>
				<?php settings_fields( 'theme_settings_group' ); ?>
				<div class="gd-settings-save-bar">
					<?php submit_button( 'Save Changes', 'primary', 'submit', false ); ?>
				</div>
				<?php foreach ( array_keys( self::TABS ) as $tab ) : ?>
					<?php
					if ( 'tutorial' === $tab ) {
						continue;
					}
					?>
					<div class="gd-settings-panel" data-tab="<?php echo esc_attr( $tab ); ?>" <?php echo $tab === $current ? '' : 'hidden'; ?>>
						<?php do_settings_sections( 'theme_settings_' . $tab ); ?>
					</div>
				<?php endforeach; ?>
			</form>
			<div class="gd-settings-panel" data-tab="tutorial" <?php echo 'tutorial' === $current ? '' : 'hidden'; ?>>
				<?php $this->render_tutorial_panel(); ?>
			</div>
		</div>
		<script>
			(() => {
				const form = document.getElementById('gd-settings-form');
				const tabs = document.querySelectorAll('.gd-settings-tabs [data-tab]');
				const panels = document.querySelectorAll('.gd-settings-panel');
				function showTab(tab) {
					for (const link of tabs) {
						const active = link.dataset.tab === tab;
						link.classList.toggle('nav-tab-active', active);
						if (active) {
							link.setAttribute('aria-current', 'page');
						} else {
							link.removeAttribute('aria-current');
						}
					}
					for (const panel of panels) {
						panel.hidden = panel.dataset.tab !== tab;
					}
					form.hidden = tab === 'tutorial';
					// Return to this tab after saving.
					const url = new URL(window.location.href);
					url.searchParams.set('tab', tab);
					url.searchParams.delete('gd_tutorial');
					url.searchParams.delete('settings-updated');
					window.history.replaceState(null, '', url);
					const referer = form.elements.namedItem('_wp_http_referer');
					if (referer) {
						referer.value = url.pathname + url.search;
					}
					// Editors and previews that were laid out while hidden.
					window.dispatchEvent(new Event('resize'));
				}
				for (const link of tabs) {
					link.addEventListener('click', event => {
						event.preventDefault();
						showTab(link.dataset.tab);
					});
				}
			})();

			const layout = document.getElementById('modal_tab_layout');
			const styleControls = Array.from(layout.closest('table').querySelectorAll('select, input'))
				.filter(control => control !== layout);
			function updateStyleControlAvailability() {
				const classic = layout.value === 'classic';
				for (const control of styleControls) {
					control.disabled = classic;
				}
			}
			layout.addEventListener('change', updateStyleControlAvailability);
			updateStyleControlAvailability();

			document.querySelectorAll('input[type="color"][data-default-toggle]').forEach(picker => {
				const defaultToggle = picker.form.elements.namedItem(
					`graphic_data_settings[${picker.dataset.defaultToggle}]`
				);
				picker.addEventListener('input', () => {
					defaultToggle.checked = false;
				});
			});
		</script>
		<style>
			/* Section heading styling */
			.gd-settings h2 {
				font-size: 1.3rem;
				font-weight: 400;
				text-decoration: underline;
			}
			.gd-settings .gd-settings-tabs {
				margin-bottom: 0;
			}
			.gd-settings .gd-settings-panel > h2:first-child {
				margin-top: 1.5em;
			}
			.gd-settings .gd-button-danger {
				color: #fff;
				background: #b32d2e;
				border-color: #b32d2e;
			}
			.gd-settings .gd-button-danger:hover,
			.gd-settings .gd-button-danger:focus {
				color: #fff;
				background: #8a2424;
				border-color: #8a2424;
			}
		</style>
		<?php
	}

	/**
	 * Checks the sitewide footer option and initializes it to an empty string if not set.
	 *
	 * For some reason, when sitewide footer isn't set, it produces an error in the log. This function corrects that error.
	 *
	 * @return void
	 */
	public function check_sitewide_footer_status() {
		$options = get_option( 'graphic_data_settings' );
		if ( ! isset( $options['sitewide_footer'] ) ) {
			$options['sitewide_footer'] = '';
			update_option( 'graphic_data_settings', $options );
		}
	}
}
