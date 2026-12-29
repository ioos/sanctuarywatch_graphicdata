<?php
/**
 * A figure's own page.
 *
 * Every published Figure has two pages in wp-content/data/figure_<ID>/, which are
 * opened directly or shown in an iframe on other sites: figure-<ID>.html, with its
 * title, links and captions, and figure-<ID>_figure_only.html. The server writes
 * them from the Figure's saved, cleaned fields (see Graphic_Data_Figure_Html_Rebuild
 * for when). Browsers never send a page: whoever could upload one could put any
 * script on the site's own address.
 *
 * What people enter goes into the page as escaped text, as captions cleaned with
 * wp_kses_post(), or as JSON that includes/figures/page/src/index.js draws the
 * figure from. The code of a Code figure is part of that JSON; only administrators
 * can enter it.
 *
 * @package GraphicData_Plugin
 */

// Prevent direct access.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Class Graphic_Data_Figure_Page.
 *
 * @since 1.12.0
 */
class Graphic_Data_Figure_Page {

	/**
	 * How values are written as JSON in a page: without characters that HTML is made of.
	 */
	const JSON_FLAGS = JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE;

	/**
	 * The modules that draw some kinds of Interactive figures, by the type in
	 * their saved figure. The page loads them from the plugin.
	 */
	const MODULES = array(
		'image-comparison' => 'image-comparison.js',
		'image-carousel'   => 'image-carousel.js',
		'tabulator'        => 'tabulator-table.js',
		'leaflet-map'      => 'leaflet-map.js',
	);

	/**
	 * The HTML of a Figure's page.
	 *
	 * @param int  $figure_id   Figure ID.
	 * @param bool $figure_only Whether to leave out the links and captions.
	 * @return string|WP_Error
	 */
	public static function get_html( $figure_id, $figure_only ) {
		$type  = self::get_text( $figure_id, 'figure_path' );
		$title = self::get_text( $figure_id, 'figure_title' );

		// Read before anything is written, so an incomplete plugin can't leave half a page.
		$folder = plugin_dir_path( __DIR__ ) . 'includes/figures/page/';
		$styles = is_readable( $folder . 'page.css' ) ? file_get_contents( $folder . 'page.css' ) : ''; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		$script = is_readable( $folder . 'build/index.js' ) ? file_get_contents( $folder . 'build/index.js' ) : ''; // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		if ( ! $styles || ! $script ) {
			return new WP_Error( 'graphic_data_figure_html', 'A file of the plugin that every figure page needs is missing.' );
		}

		$saved_figure = '';
		if ( 'Interactive' === $type ) {
			$saved_figure = self::get_saved_figure( $figure_id );
			if ( '' === $saved_figure ) {
				return new WP_Error( 'graphic_data_figure_html', 'The saved interactive figure could not be read.' );
			}
		}

		$target_id = 'figure-content-' . $figure_id;
		if ( 'Code' === $type ) {
			$target_id = 'code-display-window-' . $figure_id;
		}

		$title_classes = array( 'figureTitle' );
		$alignment     = self::get_text( $figure_id, 'figure_title_alignment' );
		if ( in_array( $alignment, array( 'left', 'right' ), true ) ) {
			$title_classes[] = 'is-' . $alignment;
		}
		foreach ( array( 'bold', 'large' ) as $style ) {
			if ( 'yes' === self::get_text( $figure_id, 'figure_title_' . $style ) ) {
				$title_classes[] = 'is-' . $style;
			}
		}

		$short_caption = $figure_only ? '' : self::get_caption( $figure_id, 'figure_caption_short' );
		$long_caption  = $figure_only ? '' : self::get_caption( $figure_id, 'figure_caption_long' );

		// As the admin bar shows it.
		$site_title = wp_html_excerpt( wp_specialchars_decode( get_bloginfo( 'name' ), ENT_QUOTES ), 40, '…' );

		// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- escape() escapes text, get_json() writes no characters of HTML, and the captions are cleaned in get_caption(). The styles and the script are the plugin's own files.
		ob_start();
		?>
<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8">
		<meta name="viewport" content="width=device-width, initial-scale=1">
		<title><?php echo self::escape( $title ); ?></title>
		<style>
			<?php echo $styles; ?>
		</style>
	</head>
	<body>
		<main class="figure-embed-document" data-figure-id="<?php echo (int) $figure_id; ?>" data-figure-type="<?php echo self::escape( $type ); ?>">
			<div class="figure-footer">
				<nav class="figure-footer-links" aria-label="Figure resources">
					<a href="https://ioos.github.io/sanctuarywatch_graphicdata/" target="_blank" rel="noopener noreferrer" class="figure-footer-link">Get GraphicData</a>
					<a href="<?php echo esc_url( home_url( '/f/' . (int) $figure_id ) ); ?>" target="_blank" rel="noopener noreferrer" class="figure-footer-link figure-visit-link">Visit @ <?php echo self::escape( $site_title ); ?></a>
				</nav>
			</div>
			<header>
				<div class="<?php echo self::escape( implode( ' ', $title_classes ) ); ?>"><?php echo self::escape( $title ); ?></div>
				<span class="figure-type"><?php echo self::escape( $type ); ?></span>
			</header>
			<section class="figure-content-wrapper figure-content-<?php echo self::escape( sanitize_html_class( strtolower( $type ) ) ); ?>" aria-label="<?php echo self::escape( $type . ' figure' ); ?>">
				<?php if ( in_array( $type, array( 'Internal', 'External' ), true ) ) : ?>
					<?php echo self::get_image_html( $figure_id, $type ); ?>
				<?php else : ?>
				<div id="<?php echo self::escape( $target_id ); ?>"<?php echo 'Code' === $type ? ' class="code-display-window"' : ''; ?>></div>
				<?php endif; ?>
			</section>
			<div class="figure-short-caption-container">
				<?php if ( $short_caption ) : ?>
				<div class="caption figure-caption-short"><?php echo $short_caption; ?></div>
				<?php endif; ?>
			</div>
			<?php if ( $long_caption ) : ?>
			<details class="figure-long-caption-container">
				<summary class="figure-long-caption-toggle">More Details</summary>
				<div class="figure-long-caption-content">
					<div class="caption figure-caption-long"><?php echo $long_caption; ?></div>
				</div>
			</details>
			<?php endif; ?>
		</main>
		<script type="application/json" id="graphic-data-figure-page"><?php echo self::get_json( self::get_page_data( $figure_id, $type, $title, $target_id, $figure_only ) ); ?></script>
		<?php if ( $saved_figure ) : ?>
		<script type="application/json" id="graphic-data-figure"><?php echo $saved_figure; ?></script>
		<?php endif; ?>
		<script>
			<?php echo str_ireplace( '</script', '<\/script', $script ); ?>

		</script>
	</body>
</html>
		<?php
		// phpcs:enable WordPress.Security.EscapeOutput.OutputNotEscaped
		return (string) ob_get_clean();
	}

	/**
	 * What the page's script needs besides the saved figure.
	 *
	 * @param int    $figure_id   Figure ID.
	 * @param string $type        Figure type.
	 * @param string $title       Figure title.
	 * @param string $target_id   ID of the element that the figure is drawn in.
	 * @param bool   $figure_only Whether to leave out the links.
	 * @return array<string, mixed>
	 */
	private static function get_page_data( $figure_id, $type, $title, $target_id, $figure_only ) {
		$settings = get_option( 'graphic_data_settings', array() );
		$links    = array( 'condensed' => is_array( $settings ) && ! empty( $settings['condense_figure_resource_links'] ) );
		$fields   = array(
			'source' => 'science',
			'data'   => 'data',
		);
		$parts    = array(
			'URL'  => 'url',
			'Text' => 'text',
		);
		foreach ( $fields as $name => $field ) {
			$info = get_post_meta( $figure_id, "figure_{$field}_info", true );
			$info = is_array( $info ) && ! $figure_only ? $info : array();
			foreach ( $parts as $part => $key ) {
				$value                  = $info[ "figure_{$field}_link_{$key}" ] ?? '';
				$links[ $name . $part ] = is_scalar( $value ) ? (string) $value : '';
			}
		}

		$data = array(
			'id'       => (string) $figure_id,
			'type'     => $type,
			'title'    => $title,
			'targetId' => $target_id,
			'siteUrl'  => home_url( '/' ),
			'links'    => $links,
		);
		if ( 'Interactive' === $type ) {
			$data['settings'] = self::get_text( $figure_id, 'figure_interactive_arguments' );
			$data['modules']  = self::get_module_urls();
		} elseif ( 'Code' === $type ) {
			$data['code'] = self::get_text( $figure_id, 'figure_code' );
		} else {
			// An image that is a link can't also open larger.
			$data['imageViewer'] = 'External' === $type || ! self::is_image_link( $figure_id );
			if ( 'Internal' === $type && '' === self::get_text( $figure_id, 'figure_external_alt' ) ) {
				$data['altTextUrl'] = home_url( '/wp-json/graphic_data/v1/media/alt-text-by-url?image_url=' );
			}
		}
		return $data;
	}

	/**
	 * The image of an Internal or External figure.
	 *
	 * @param int    $figure_id Figure ID.
	 * @param string $type      Internal or External.
	 * @return string
	 */
	private static function get_image_html( $figure_id, $type ) {
		$url = esc_url( self::get_text( $figure_id, 'Internal' === $type ? 'figure_image' : 'figure_external_url' ) );
		if ( '' === $url ) {
			return '<div class="figure-error" role="alert">No image URL was supplied for this ' . self::escape( $type ) . ' figure.</div>';
		}

		$id    = 'img_' . $figure_id;
		$image = sprintf(
			'<img id="%s" class="figure-image" src="%s" alt="%s" loading="lazy" decoding="async">',
			self::escape( $id ),
			$url,
			self::escape( self::get_text( $figure_id, 'figure_external_alt' ) )
		);
		$destination = 'Internal' === $type && self::is_image_link( $figure_id ) ? esc_url( trim( self::get_text( $figure_id, 'figure_internal_url' ) ), array( 'http', 'https' ) ) : '';
		if ( preg_match( '#^https?://#i', $destination ) ) {
			$image = '<a href="' . $destination . '" target="_blank" rel="noopener noreferrer" style="display:block;max-width:100%">' . $image . '</a>';
		}
		return '<div class="figure-image-container">' . $image
			. '<p id="' . self::escape( $id ) . '-error" class="figure-error" role="alert" hidden>The figure image could not be loaded.</p></div>';
	}

	/**
	 * Whether an Internal figure's image is a link.
	 *
	 * @param int $figure_id Figure ID.
	 * @return bool
	 */
	private static function is_image_link( $figure_id ) {
		return ! in_array( self::get_text( $figure_id, 'figure_internal_url_checkbox' ), array( '', 'no' ), true );
	}

	/**
	 * The addresses, within the site, of the modules that draw some figures.
	 *
	 * @return array<string, string>
	 */
	private static function get_module_urls() {
		$urls = array();
		foreach ( self::MODULES as $type => $file ) {
			$urls[ $type ] = (string) wp_parse_url( plugins_url( 'includes/figures/js/interactive/' . $file, __DIR__ ), PHP_URL_PATH );
		}
		return $urls;
	}

	/**
	 * An Interactive figure's saved figure, exactly as it was saved: decoding it
	 * in PHP would turn its empty objects into lists.
	 *
	 * @param int $figure_id Figure ID.
	 * @return string JSON without characters that HTML is made of, or '' if it can't be read.
	 */
	private static function get_saved_figure( $figure_id ) {
		$json = self::get_text( $figure_id, 'figure_interactive_args_rendered' );
		return is_array( json_decode( $json, true ) ) ? Graphic_Data_Figure::sanitize_json( $json ) : '';
	}

	/**
	 * A caption, with the paragraphs that the visual editor shows. It was cleaned
	 * when it was saved; cleaning it again also covers fields stored in other ways.
	 *
	 * @param int    $figure_id Figure ID.
	 * @param string $key       Meta key.
	 * @return string HTML.
	 */
	private static function get_caption( $figure_id, $key ) {
		return trim( wp_kses_post( wpautop( self::get_text( $figure_id, $key ) ) ) );
	}

	/**
	 * A field that holds text.
	 *
	 * @param int    $figure_id Figure ID.
	 * @param string $key       Meta key.
	 * @return string
	 */
	private static function get_text( $figure_id, $key ) {
		$value = get_post_meta( $figure_id, $key, true );
		return is_scalar( $value ) ? (string) $value : '';
	}

	/**
	 * Escape text for HTML. Unlike esc_html(), it also escapes what looks like an
	 * entity, so that visitors see the text as it was entered.
	 *
	 * @param string $text Text.
	 * @return string
	 */
	private static function escape( $text ) {
		return htmlspecialchars( $text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8' );
	}

	/**
	 * JSON for a script element.
	 *
	 * @param mixed $value Value.
	 * @return string
	 */
	private static function get_json( $value ) {
		return (string) wp_json_encode( $value, self::JSON_FLAGS );
	}
}
