<?php
/**
 * Template for the single About page.
 *
 * @package GraphicData_Theme
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'wp_enqueue_scripts',
	function () {
		wp_enqueue_style( 'graphic-data-about', get_template_directory_uri() . '/assets/css/about.css', array( 'style' ), graphic_data_get_theme_asset_version() );
	}
);

get_header();

// Check if user is not logged in and metavalue for about_published is draft - redirect if so.
$graphic_data_post_id = get_the_ID();
$graphic_data_about_published = get_post_meta( $graphic_data_post_id, 'about_published', true );

if ( ! is_user_logged_in() && 'draft' === $graphic_data_about_published ) {
	wp_redirect( home_url( '/' ) );
	exit;
}

$graphic_data_number_about_boxes = get_post_meta( $graphic_data_post_id, 'numberAboutBoxes', true );
$graphic_data_about_post_title = get_the_title( $graphic_data_post_id );
$graphic_data_about_central_array = get_post_meta( $graphic_data_post_id, 'centralAbout', true );
$graphic_data_about_central_main = $graphic_data_about_central_array['aboutMain'];
$graphic_data_about_central_details = $graphic_data_about_central_array['aboutDetail'];
?>
<div id="entire_thing" role="main">

<div class="page-container-fluid main-container">
	<h2 style="color:black"><?php echo esc_html( $graphic_data_about_post_title ); ?></h2>

	<div class="tagline-content row" style ="text-align:left">
		<?php echo wp_kses_post( wpautop( $graphic_data_about_central_main ) ); ?>
		<?php if ( ! empty( $graphic_data_about_central_details ) ) : ?>
		<details>
			<summary>Learn More...</summary>
			<?php echo wp_kses_post( wpautop( $graphic_data_about_central_details ) ); ?>
		</details>
		<?php endif; ?>
	</div>
</div>

<!-- Loop through all the possible aboutBoxes and populate them dynamically if there is content in any of them content. -->
<!-- Number of boxes needed is grabbed from the database.-->
<div class="about-container page-container-fluid main-container">
	<?php
	for ( $graphic_data_i = 1; $graphic_data_i <= $graphic_data_number_about_boxes; $graphic_data_i++ ) {
		$graphic_data_about_box_array = get_post_meta( $graphic_data_post_id, "aboutBox$graphic_data_i", true );
		$graphic_data_about_box_title = $graphic_data_about_box_array[ "aboutBoxTitle$graphic_data_i" ] ?? '';
		$graphic_data_about_box_main = $graphic_data_about_box_array[ "aboutBoxMain$graphic_data_i" ] ?? '';
		$graphic_data_about_box_details = $graphic_data_about_box_array[ "aboutBoxDetail$graphic_data_i" ] ?? '';

		// If aboutBox_title, aboutBox_main, or aboutBox_details is not empty, then go ahead and create the card.
		if ( ! empty( $graphic_data_about_box_title ) || ! empty( $graphic_data_about_box_main ) || ! empty( $graphic_data_about_box_details ) ) {
			?>
			<div class="about-card">
				<h2><?php echo esc_html( $graphic_data_about_box_title ); ?></h2>
				<div class="card-content">
					<?php echo wp_kses_post( wpautop( $graphic_data_about_box_main ) ); ?>
					<?php if ( ! empty( $graphic_data_about_box_details ) ) : ?>
						<details>
							<summary>Learn More...</summary>
							<?php echo wp_kses_post( wpautop( $graphic_data_about_box_details ) ); ?>
						</details>
					<?php endif; ?>
				</div>
			</div>
			<?php
		}
	}
	?>
</div>
</div>

<?php get_footer(); ?>