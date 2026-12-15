<?php
/**
 * Display derivatives for carousel Media Library selections. Originals are never modified.
 *
 * @package Graphic_Data_Plugin
 */

add_action(
	'after_setup_theme',
	function () {
		add_image_size( 'graphic-data-carousel', 2048, 2048, false );
	}
);

/**
 * The display-size copy of a Media Library image, as the Figure edit screen's
 * image picker uses it for sliders and image galleries: the image at most
 * 2,048 pixels on its longest edge (made now if the image is larger and has no
 * such copy yet), and its responsive candidates up to that size.
 *
 * @param int $id Attachment ID.
 * @return array{src: string, width: int, height: int, srcset: string}|WP_Error The display image,
 *         or an error whose data holds the HTTP status.
 */
function graphic_data_carousel_display_image( $id ) {
	if ( ! wp_attachment_is_image( $id ) ) {
		return new WP_Error( 'graphic_data_carousel_image', 'Choose an image from the Media Library.', array( 'status' => 400 ) );
	}
	$metadata = wp_get_attachment_metadata( $id );
	if ( ! is_array( $metadata ) || empty( $metadata['width'] ) || empty( $metadata['height'] ) ) {
		return new WP_Error( 'graphic_data_carousel_image', 'This image has no usable size information. Choose a raster image such as JPEG, PNG, or WebP.', array( 'status' => 400 ) );
	}
	if ( max( $metadata['width'], $metadata['height'] ) > 2048 && empty( $metadata['sizes']['graphic-data-carousel'] ) ) {
		$editor = wp_get_image_editor( get_attached_file( $id ) );
		if ( is_wp_error( $editor ) ) {
			return new WP_Error( 'graphic_data_carousel_image', 'WordPress could not open this image for resizing.', array( 'status' => 400 ) );
		}
		$resized = $editor->resize( 2048, 2048, false );
		if ( is_wp_error( $resized ) ) {
			return new WP_Error( 'graphic_data_carousel_image', 'WordPress could not resize this image.', array( 'status' => 400 ) );
		}
		$result = $editor->save( $editor->generate_filename( 'carousel-2048' ) );
		if ( is_wp_error( $result ) ) {
			return new WP_Error( 'graphic_data_carousel_image', 'WordPress could not save the display copy.', array( 'status' => 500 ) );
		}
		$metadata['sizes']['graphic-data-carousel'] = array(
			'file' => wp_basename( $result['path'] ),
			'width' => $result['width'],
			'height' => $result['height'],
			'mime-type' => $result['mime-type'],
		);
		wp_update_attachment_metadata( $id, $metadata );
	}
	$image = wp_get_attachment_image_src( $id, 'graphic-data-carousel' );
	if ( ! $image || max( $image[1], $image[2] ) > 2048 ) {
		return new WP_Error( 'graphic_data_carousel_image', 'A display copy within the size limit could not be prepared.', array( 'status' => 500 ) );
	}
	// Limit both dimensions of responsive candidates, including portrait originals.
	$limit_sources = static function ( $sources ) {
		return array_filter(
			$sources,
			static function ( $source ) {
				return $source['value'] <= 2048;
			}
		);
	};
	add_filter( 'wp_calculate_image_srcset', $limit_sources );
	$srcset = wp_get_attachment_image_srcset( $id, 'graphic-data-carousel' );
	remove_filter( 'wp_calculate_image_srcset', $limit_sources );
	// WordPress uses widths in srcset; cap portrait widths to the resized image width too.
	$candidates = array_filter(
		explode( ', ', (string) $srcset ),
		static function ( $candidate ) use ( $image ) {
			return preg_match( '/\s(\d+)w$/', $candidate, $match ) && (int) $match[1] <= $image[1];
		}
	);
	return array(
		'src' => $image[0],
		'width' => $image[1],
		'height' => $image[2],
		'srcset' => implode( ', ', $candidates ),
	);
}

add_action(
	'wp_ajax_graphic_data_carousel_image',
	function () {
		check_ajax_referer( 'graphic_data_carousel_image', 'nonce' );
		$id = absint( $_POST['attachment_id'] ?? 0 );
		if ( ! current_user_can( 'upload_files' ) || ! current_user_can( 'edit_post', $id ) ) {
			wp_send_json_error( array( 'message' => 'You cannot use this attachment.' ), 403 );
		}
		$image = graphic_data_carousel_display_image( $id );
		if ( is_wp_error( $image ) ) {
			$data = $image->get_error_data();
			wp_send_json_error( array( 'message' => $image->get_error_message() ), (int) ( $data['status'] ?? 400 ) );
		}
		wp_send_json_success( $image );
	}
);
