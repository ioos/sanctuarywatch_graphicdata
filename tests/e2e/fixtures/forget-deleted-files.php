<?php
/**
 * Test sites only: works around a flaw of WordPress Playground.
 *
 * Playground runs PHP in several workers, and each remembers which files exist.
 * When one deletes a file, the others still have it in their list. Such a worker
 * can't write that file again: it looks for the old one and fails with "No such
 * file or directory", as if the folder were missing. Saving a figure does this:
 * a draft deletes the figure's pages, and publishing writes them again.
 *
 * Renaming an empty file to that name puts a new entry before the old one. It has
 * to stay there for the upload to replace: deleting it brings the old entry back.
 * This does so for the page of a figure that a request uploads. It does nothing
 * if the folder doesn't exist or the file does, so it hides no mistake of the plugin.
 *
 * @param string $path The file.
 */
function gd_test_forget_deleted_file( $path ) {
	// Such a worker's file_exists() says that the file is there; the list of the folder is right.
	if ( ! is_dir( dirname( $path ) ) || in_array( basename( $path ), scandir( dirname( $path ) ), true ) ) {
		return;
	}
	$other = $path . '.' . uniqid( '', true );
	file_put_contents( $other, '' );
	rename( $other, $path );
}

add_action(
	'init',
	function () {
		$id = (int) ( $_POST['post_id'] ?? 0 );
		// Only the file of this request: another one may be writing the others right now.
		$name = basename( sanitize_text_field( wp_unslash( $_FILES['uploaded_file']['name'] ?? '' ) ) );
		if ( in_array( $name, array( "figure-$id.html", "figure-{$id}_figure_only.html" ), true ) && current_user_can( 'edit_post', $id ) ) {
			gd_test_forget_deleted_file( WP_CONTENT_DIR . "/data/figure_$id/$name" );
		}
	},
	0
);
