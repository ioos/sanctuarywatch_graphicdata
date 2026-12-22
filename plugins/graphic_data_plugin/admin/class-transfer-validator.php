<?php
/**
 * Validation of imported content for the Content Transfer tool.
 *
 * Makes the checks that the edit screens make when a post is saved
 * (Graphic_Data_Validation), on a package post instead of a submitted form.
 * Left out are the checks that only concern a form (nonces, the server's
 * document root) and the side effects of saving. Required parents (a Scene's
 * Instance, a Modal's Scene and so on) are checked by the importer, because
 * they can be chosen on the import screen.
 *
 * Added are the checks that the edit screens make by only offering valid
 * choices: that a Modal's Scene, or a Figure's Scene and Modal, belong
 * together, and that a Figure's tab exists.
 *
 * Whether web addresses can be reached is checked separately, after the
 * review is shown, because it can take a long time (see check_urls()).
 *
 * @package GraphicData_Plugin
 */

// Prevent direct access.
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

require_once plugin_dir_path( __DIR__ ) . 'admin/class-validation.php';
require_once plugin_dir_path( __DIR__ ) . 'admin/class-graphic-data-SVGValidator.php';

/**
 * Class Graphic_Data_Transfer_Validator.
 *
 * @since 1.10.0
 */
class Graphic_Data_Transfer_Validator {

	/**
	 * Most entries a numbered set of fields (links, tabs, sections) can have.
	 */
	const MAX_ENTRIES = 6;

	/**
	 * Finds the file behind an address: receives the address and returns its
	 * path ('' if there is none) and, for a resized image, its width and
	 * height (otherwise 0).
	 *
	 * @var callable
	 */
	private $find_file;

	/**
	 * Reads a field of a linked post: receives the link's value, the linked
	 * post type and a meta key, and returns the value, or null if the linked
	 * post is not known.
	 *
	 * @var callable
	 */
	private $read_linked;

	/**
	 * Edit screen validation, for its address checks.
	 *
	 * @var Graphic_Data_Validation
	 */
	private $form;

	/**
	 * Fields of the post being checked.
	 *
	 * @var array
	 */
	private $meta = array();

	/**
	 * Problems that the edit screen would refuse to save.
	 *
	 * @var string[]
	 */
	private $errors = array();

	/**
	 * Problems that the edit screen only warns about.
	 *
	 * @var string[]
	 */
	private $warnings = array();

	/**
	 * Valid web addresses found: label => address.
	 *
	 * @var array<string, string>
	 */
	private $urls = array();

	/**
	 * Constructor.
	 *
	 * @param callable $find_file   See $find_file.
	 * @param callable $read_linked See $read_linked.
	 */
	public function __construct( $find_file, $read_linked ) {
		$this->find_file   = $find_file;
		$this->read_linked = $read_linked;
		$this->form        = new Graphic_Data_Validation();
	}

	/**
	 * Check a post.
	 *
	 * @param string $type  Post type.
	 * @param string $title Title.
	 * @param array  $meta  Fields, as they will be after the import.
	 * @return array{errors: string[], warnings: string[], urls: array<string, string>}
	 */
	public function validate( $type, $title, $meta ) {
		$this->meta     = $meta;
		$this->errors   = array();
		$this->warnings = array();
		$this->urls     = array();

		if ( 'about' !== $type && 'page' !== $type && '' === trim( $title ) ) {
			$this->errors[] = sprintf( 'There is no %s title.', $type );
		}
		switch ( $type ) {
			case 'about':
				$this->check_about();
				break;
			case 'instance':
				$this->check_instance();
				break;
			case 'scene':
				$this->check_scene();
				break;
			case 'modal':
				$this->check_modal( $title );
				break;
			case 'figure':
				$this->check_figure();
				break;
		}
		return array(
			'errors'   => $this->errors,
			'warnings' => $this->warnings,
			'urls'     => $this->urls,
		);
	}

	/**
	 * Check whether web addresses can be reached, until time runs out.
	 *
	 * @param string[] $urls   Addresses.
	 * @param int      $offset First one to check.
	 * @param int      $budget Seconds to spend.
	 * @return array{next: int, failed: string[]} Where to continue, and the
	 *               addresses that could not be reached.
	 */
	public static function check_urls( $urls, $offset, $budget ) {
		$form   = new Graphic_Data_Validation();
		$start  = microtime( true );
		$failed = array();
		$count  = count( $urls );
		while ( $offset < $count && microtime( true ) - $start < $budget ) {
			$url = $urls[ $offset ];
			++$offset;
			// Packages come from other sites: never contact addresses on this site's private network.
			$host = trim( (string) wp_parse_url( $url, PHP_URL_HOST ), '[].' );
			$ip   = filter_var( $host, FILTER_VALIDATE_IP ) ? $host : gethostbyname( $host );
			if ( ! filter_var( $ip, FILTER_VALIDATE_IP ) ) {
				$failed[] = $url;
				continue;
			}
			if ( 0 === strpos( $ip, '169.254.' ) || ! wp_http_validate_url( $url ) ) {
				continue;
			}
			add_filter( 'http_request_args', array( __CLASS__, 'reject_unsafe_urls' ) );
			$code = $form->check_url_is_accessible( $url );
			remove_filter( 'http_request_args', array( __CLASS__, 'reject_unsafe_urls' ) );
			if ( 200 !== $code ) {
				$failed[] = $url;
			}
		}
		return array(
			'next'   => $offset,
			'failed' => $failed,
		);
	}

	/**
	 * Also refuse redirects to unsafe addresses. Filter callback for
	 * `http_request_args`.
	 *
	 * @param array $args Request arguments.
	 * @return array
	 */
	public static function reject_unsafe_urls( $args ) {
		$args['reject_unsafe_urls'] = true;
		return $args;
	}

	/**
	 * A field's value, or an item of a fieldset.
	 *
	 * @param string $key Meta key.
	 * @param string $sub Item of the fieldset, if it is one.
	 * @return string
	 */
	private function value( $key, $sub = '' ) {
		$value = $this->meta[ $key ] ?? '';
		if ( '' !== $sub ) {
			$value = is_array( $value ) ? ( $value[ $sub ] ?? '' ) : '';
		}
		return is_scalar( $value ) ? trim( (string) $value ) : '';
	}

	/**
	 * A number of entries, limited to the most there can be.
	 *
	 * @param string $key Meta key.
	 * @param int    $max Limit.
	 * @return int
	 */
	private function entries( $key, $max = self::MAX_ENTRIES ) {
		return min( $max, absint( $this->value( $key ) ) );
	}

	/**
	 * Check a web address, and note it for check_urls().
	 *
	 * @param string $url   Address.
	 * @param string $label Field, for messages.
	 * @return void
	 */
	private function check_url( $url, $label ) {
		if ( ! $this->form->url_check( $url ) ) {
			$this->errors[] = sprintf( '%s is not a valid address: %s', $label, $url );
			return;
		}
		$this->urls[ $label ] = $url;
	}

	/**
	 * Check the About content.
	 *
	 * @return void
	 */
	private function check_about() {
		if ( '' === $this->value( 'centralAbout', 'aboutMain' ) ) {
			$this->errors[] = 'The "Central content: main" field cannot be left blank.';
		}
		$boxes = $this->entries( 'numberAboutBoxes', 10 );
		for ( $i = 1; $i <= $boxes; $i++ ) {
			if ( '' === $this->value( 'aboutBox' . $i, 'aboutBoxTitle' . $i ) || '' === $this->value( 'aboutBox' . $i, 'aboutBoxMain' . $i ) ) {
				$this->errors[] = sprintf( 'In About Box %d, the title and "content: main" fields cannot be left blank.', $i );
			}
		}
	}

	/**
	 * Check an Instance.
	 *
	 * @return void
	 */
	private function check_instance() {
		if ( '' === $this->value( 'instance_short_title' ) ) {
			$this->errors[] = 'The short title field cannot be left blank.';
		}
		if ( '' === $this->value( 'instance_slug' ) ) {
			$this->errors[] = 'The URL component field cannot be left blank.';
		}
		if ( '' === $this->value( 'instance_overview_scene' ) ) {
			$this->warnings[] = 'No overview scene is set. This will cause several issues with the display of the instance until it is corrected.';
		}

		if ( '' === $this->value( 'instance_tile' ) ) {
			$this->warnings[] = 'No tile image is set. This will cause an issue with the display of the front page of the site until it is corrected.';
		} else {
			$this->check_tile( $this->value( 'instance_tile' ) );
		}

		if ( 'yes' === $this->value( 'instance_legacy_content' ) ) {
			if ( '' === $this->value( 'instance_legacy_content_url' ) ) {
				$this->errors[] = "If Legacy content is set to 'yes', then the Legacy content URL field cannot be left blank.";
			} else {
				$this->check_url( $this->value( 'instance_legacy_content_url' ), 'The Legacy content URL' );
			}
		}

		$columns = $this->entries( 'instance_footer_columns', 3 );
		for ( $i = 1; $i <= $columns; $i++ ) {
			if ( '' === $this->value( 'instance_footer_column' . $i, 'instance_footer_column_title' . $i ) || '' === $this->value( 'instance_footer_column' . $i, 'instance_footer_column_content' . $i ) ) {
				$this->errors[] = sprintf( 'The Header and Content fields in Footer column %d cannot be blank.', $i );
			}
		}
	}

	/**
	 * Check an Instance's tile image.
	 *
	 * @param string $url Image address.
	 * @return void
	 */
	private function check_tile( $url ) {
		list( $path, $width, $height ) = call_user_func( $this->find_file, $url );
		if ( '' === $path || ! is_file( $path ) ) {
			$this->errors[] = "The image specified by the 'Tile image' field does not exist.";
			return;
		}
		$file_info = finfo_open( FILEINFO_MIME_TYPE );
		$mime_type = finfo_file( $file_info, $path );
		// PHP before 8.0 calls some SVG files image/svg.
		if ( in_array( $mime_type, array( 'image/svg+xml', 'image/svg' ), true ) ) {
			$this->errors[] = "The image specified by the 'Tile image' field has a SVG format. Only pixel-based formats like jpeg or png are allowed.";
			return;
		}
		if ( ! $width || ! $height ) {
			$size = getimagesize( $path );
			if ( ! $size ) {
				return;
			}
			list( $width, $height ) = $size;
		}
		if ( ! $width || ! $height ) {
			$this->errors[] = "The image specified by the 'Tile image' field has an unreadable height or width.";
		} elseif ( $width * 4 !== $height * 5 ) {
			$this->errors[] = "The image specified by the 'Tile image' field does not have the correct aspect ratio. The image must be exactly 25% wider than it is tall.";
		} elseif ( $width < 250 ) {
			$this->errors[] = "The image specified by the 'Tile image' field is too small. The image must be, at the minimum, 250 pixels wide by 200 pixels tall.";
		} elseif ( $width > 1000 ) {
			$this->errors[] = "The image specified by the 'Tile image' field is too big. The image must be, at the maximum, 1000 pixels wide by 800 pixels tall.";
		}
	}

	/**
	 * Check a Scene.
	 *
	 * @return void
	 */
	private function check_scene() {
		$infographic = $this->value( 'scene_infographic' );
		if ( '' === $infographic ) {
			$this->errors[] = 'The Infographic field cannot be left blank.';
		} else {
			list( $path ) = call_user_func( $this->find_file, $infographic );
			if ( '' === $path ) {
				$this->errors[] = 'The Infographic URL does not appear to reference a file in the import or on this site.';
			} else {
				$svg = Graphic_Data_SVG_Validator::validate_svg_file( $path );
				if ( ! $svg['valid'] ) {
					$this->errors[] = 'Infographic: ' . $svg['error'];
				}
			}
		}

		if ( ! in_array( $this->value( 'scene_toc_style' ), array( '', 'list' ), true ) ) {
			$sections = $this->entries( 'scene_section_number' );
			if ( ! $sections ) {
				$this->errors[] = "If the field 'Table of contents style' is not set to List, then the 'Number of scene sections' field must be greater than 0.";
			}
			for ( $i = 1; $i <= $sections; $i++ ) {
				if ( '' === $this->value( 'scene_section' . $i, 'scene_section_title' . $i ) ) {
					$this->errors[] = sprintf( 'Scene section title %d is blank.', $i );
				}
			}
		}
		$this->check_links( 'scene' );
	}

	/**
	 * Check a Modal.
	 *
	 * @param string $title Title.
	 * @return void
	 */
	private function check_modal( $title ) {
		foreach ( explode( ' ', $title ) as $word ) {
			$word = (string) preg_replace( '/[^\p{L}\p{N}]/u', '', $word );
			if ( self::length( $word ) > 14 ) {
				$this->warnings[] = sprintf( "The word '%s' in the modal title is longer than 14 characters, which may cause issues in mobile view.", $word );
			}
		}
		if ( self::length( $title ) > 70 ) {
			$this->warnings[] = sprintf( 'The title is %d characters long, which exceeds the 70 character limit recommendation for proper layout.', self::length( $title ) );
		}

		if ( '' === $this->value( 'modal_icons' ) ) {
			$this->errors[] = 'The Icons field cannot be left blank.';
		}
		$this->check_parent( 'modal_scene', 'scene', 'scene_location', 'modal_location', 'The Scene does not belong to the Instance.' );

		// A Scene with sections needs every Modal to be in one.
		$toc_style = $this->linked( 'modal_scene', 'scene', 'scene_toc_style' );
		if ( '' === $this->value( 'icon_toc_section' ) && ! in_array( (string) $toc_style, array( '', 'list' ), true ) && absint( $this->linked( 'modal_scene', 'scene', 'scene_section_number' ) ) ) {
			$this->errors[] = 'The Icon Section field cannot be left blank, because the Scene has sections.';
		}

		switch ( $this->value( 'icon_function' ) ) {
			case '':
				$this->errors[] = 'The Icon Function field can not be left blank.';
				break;
			case 'External URL':
				if ( '' === $this->value( 'icon_external_url' ) ) {
					$this->errors[] = 'The Icon External URL field is blank.';
				} else {
					$this->check_url( $this->value( 'icon_external_url' ), 'The Icon External URL' );
				}
				break;
			case 'Modal':
				$tabs = $this->entries( 'modal_tab_number' );
				if ( ! $tabs ) {
					$this->errors[] = 'There must be at least one modal tab if the Icon Action is set to Modal.';
				}
				for ( $i = 1; $i <= $tabs; $i++ ) {
					if ( '' === $this->value( 'modal_tab_title' . $i ) ) {
						$this->errors[] = sprintf( 'The Modal Tab Title %d is blank.', $i );
					}
				}
				break;
			case 'Scene':
				if ( '' === $this->value( 'icon_scene_out' ) ) {
					$this->errors[] = 'The Icon Scene Out field is blank.';
				}
				break;
			case 'Page':
				if ( '' === $this->value( 'icon_page_out' ) ) {
					$this->errors[] = 'The Icon Page Out field is blank.';
				}
				break;
		}
		$this->check_links( 'modal' );
	}

	/**
	 * Check a Figure.
	 *
	 * @return void
	 */
	private function check_figure() {
		$tab = $this->value( 'figure_tab' );
		if ( '' === $tab ) {
			$this->errors[] = 'The Tab field cannot be left blank.';
		} else {
			$tabs = $this->linked( 'figure_modal', 'modal', 'modal_tab_number' );
			if ( null !== $tabs && absint( $tab ) > absint( $tabs ) ) {
				$this->warnings[] = sprintf( 'The Modal has no tab %s, so the Figure will not be shown.', $tab );
			}
		}
		$this->check_parent( 'figure_scene', 'scene', 'scene_location', 'location', 'The Scene does not belong to the Instance.' );
		$this->check_parent( 'figure_modal', 'modal', 'modal_scene', 'figure_scene', 'The Modal does not belong to the Scene.' );

		switch ( $this->value( 'figure_path' ) ) {
			case 'Internal':
				if ( '' === $this->value( 'figure_image' ) ) {
					$this->errors[] = "If the Figure Type is set to 'Internal image', then the 'Figure image' field cannot be left blank.";
				}
				break;
			case 'External':
				if ( '' === $this->value( 'figure_external_url' ) ) {
					$this->errors[] = "If the Figure Type is set to 'External image', then the External URL field cannot be left blank.";
				} else {
					$this->check_url( $this->value( 'figure_external_url' ), 'The External URL' );
				}
				if ( '' === $this->value( 'figure_external_alt' ) ) {
					$this->errors[] = "If the Figure Type is set to 'External image', then the 'Alt text for external image' field cannot be left blank.";
				}
				break;
		}

		$links = array(
			'science' => 'Monitoring program',
			'data'    => 'Data',
		);
		foreach ( $links as $link => $label ) {
			$text = $this->value( 'figure_' . $link . '_info', 'figure_' . $link . '_link_text' );
			$url  = $this->value( 'figure_' . $link . '_info', 'figure_' . $link . '_link_url' );
			if ( ( '' === $text ) !== ( '' === $url ) ) {
				$this->errors[] = sprintf( 'The URL or Text is blank for the %s link.', $label );
			}
			if ( '' !== $url ) {
				$this->check_url( $url, sprintf( 'The URL for the %s link', $label ) );
			}
		}
	}

	/**
	 * Check a Scene's or Modal's info and photo links.
	 *
	 * @param string $type 'scene' or 'modal'.
	 * @return void
	 */
	private function check_links( $type ) {
		foreach ( array( 'info', 'photo' ) as $kind ) {
			$count = $this->entries( $type . '_' . $kind . '_entries' );
			for ( $i = 1; $i <= $count; $i++ ) {
				$set   = $type . '_' . $kind . $i;
				$label = ucfirst( $type ) . ' ' . ucfirst( $kind ) . ' Link ' . $i;
				$text  = $this->value( $set, $type . '_' . $kind . '_text' . $i );
				$url   = $this->value( $set, $type . '_' . $kind . '_url' . $i );
				$image = 'photo' === $kind ? $this->value( $set, $type . '_photo_internal' . $i ) : '';
				if ( '' === $text && '' === $url ) {
					$this->errors[] = sprintf( 'The %s is blank.', $label );
				} elseif ( '' === $text || ( '' === $url && '' === $image ) ) {
					$this->errors[] = sprintf( 'Error in %s: it needs its text and %s.', $label, 'photo' === $kind ? 'either a URL or an image' : 'its URL' );
				}
				if ( '' !== $url ) {
					$this->check_url( $url, 'The URL for ' . $label );
				}
			}
		}
	}

	/**
	 * Read a field of a post that this one links to.
	 *
	 * @param string $key   Meta key holding the link.
	 * @param string $type  Post type linked to.
	 * @param string $field Field of the linked post.
	 * @return string|null Null if the linked post is not known.
	 */
	private function linked( $key, $type, $field ) {
		$value = $this->value( $key );
		return '' === $value ? null : call_user_func( $this->read_linked, $value, $type, $field );
	}

	/**
	 * Warn if a linked post's own parent is not this post's: for example, a
	 * Modal whose Scene is in another Instance.
	 *
	 * @param string $key          Meta key holding the link.
	 * @param string $type         Post type linked to.
	 * @param string $parent_field Field of the linked post holding its parent.
	 * @param string $own_field    Field of this post holding that parent.
	 * @param string $message      Warning.
	 * @return void
	 */
	private function check_parent( $key, $type, $parent_field, $own_field, $message ) {
		$parent = $this->linked( $key, $type, $parent_field );
		if ( null !== $parent && '' !== $parent && '' !== $this->value( $own_field ) && (string) $parent !== $this->value( $own_field ) ) {
			$this->warnings[] = $message;
		}
	}

	/**
	 * Number of characters in a text.
	 *
	 * @param string $text Text.
	 * @return int
	 */
	private static function length( $text ) {
		return function_exists( 'mb_strlen' ) ? mb_strlen( $text ) : strlen( $text );
	}
}
