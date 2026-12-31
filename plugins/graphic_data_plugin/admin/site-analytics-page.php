<?php
/**
 * Admin-only Site Analytics view, included by Graphic_Data_Site_Analytics::page().
 *
 * @package GraphicData_Plugin
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}
?>
<div class="wrap gd-analytics">
	<h1>Site Analytics</h1>
	<p class="gd-intro">Explore scene views, figure views, and content interactions using Google Analytics and your Graphic Data content.</p>
	<?php if ( $notice ) : ?>
		<div class="notice <?php echo $notice['error'] ? 'notice-error' : 'notice-success'; ?>"><p><?php echo esc_html( $notice['message'] ); ?></p></div>
	<?php endif; ?>
	<details class="gd-panel" <?php echo empty( $settings['credential'] ) ? 'open' : ''; ?>>
		<summary>Google Analytics connection</summary>
		<div class="gd-connection">
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" enctype="multipart/form-data">
				<input type="hidden" name="action" value="gd_analytics_save">
				<?php wp_nonce_field( Graphic_Data_Site_Analytics::PAGE ); ?>
				<h2>Connect a GA4 property</h2>
				<p>Use a service account with Viewer access. Your existing tags and tracking settings stay in place.</p>
				<p><label for="gd-property">GA4 Property ID</label><input id="gd-property" name="property" type="text" inputmode="numeric" pattern="[1-9][0-9]*" required value="<?php echo esc_attr( $settings['property'] ); ?>" placeholder="123456789"><span class="description">Numeric Property ID from GA4 Admin → Property details. Not a G- or GTM- ID.</span></p>
				<p><label for="gd-hostname">Reported hostname</label><input id="gd-hostname" name="hostname" type="text" required value="<?php echo esc_attr( $settings['hostname'] ); ?>" placeholder="www.example.org"><span class="description">Exactly one hostname as recorded by GA4, without https:// or a path. The content IDs must match this WordPress installation.</span></p>
				<p><label for="gd-credential">Service-account JSON key</label><input id="gd-credential" name="credential" type="file" accept=".json,application/json" <?php echo empty( $settings['credential'] ) ? 'required' : ''; ?>><span class="description">The key is encrypted in a non-autoloaded WordPress option, never placed in the media library or returned to the browser. Leave blank to keep the current key. Upload again if WordPress security salts change.</span></p>
				<?php if ( $settings['email'] ) : ?>
					<p><strong>Saved service account:</strong> <code><?php echo esc_html( $settings['email'] ); ?></code></p>
				<?php endif; ?>
				<fieldset><legend><strong>Post-ID event parameters</strong></legend><p class="description">Case-sensitive parameter names registered as event-scoped custom dimensions in GA4.</p>
				<?php foreach ( array( 'scene', 'figure', 'modal' ) as $graphic_data_type ) : ?>
					<p><label for="gd-<?php echo esc_attr( $graphic_data_type ); ?>-dimension"><?php echo esc_html( ucfirst( $graphic_data_type ) ); ?> ID parameter</label><input id="gd-<?php echo esc_attr( $graphic_data_type ); ?>-dimension" name="<?php echo esc_attr( $graphic_data_type ); ?>_dimension" value="<?php echo esc_attr( $settings[ $graphic_data_type . '_dimension' ] ); ?>" required pattern="[A-Za-z][A-Za-z0-9_]{0,39}"></p>
				<?php endforeach; ?>
				</fieldset>
				<p class="gd-actions"><button type="submit" class="button button-primary">Save connection</button> <button type="button" class="button" id="gd-test">Test connection</button> <?php if ( $settings['credential'] ) : ?>
					<button type="submit" class="button" name="disconnect" value="1" formnovalidate>Disconnect</button>
				<?php endif; ?></p>
				<p id="gd-test-result" role="status" aria-live="polite">Save changes before testing. Saving alone does not verify access.</p>
			</form>
			<div class="gd-instructions">
				<h2>One-time setup</h2>
				<ol>
					<li>In <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer">Google Cloud Console</a>, select or create a project. Enable the <strong>Google Analytics Data API</strong> under APIs &amp; Services → Library.</li>
					<li>Under IAM &amp; Admin → Service Accounts, create a service account. It does not need a Google Cloud project role for reading GA4 reports.</li>
					<li>Open the service account → Keys → Add key → Create new key → JSON. Keep the downloaded key private. If your organization blocks key creation, ask your Google Cloud administrator about an approved credential method.</li>
					<li>In GA4 Admin → Property access management, add the service-account email with the <strong>Viewer</strong> role.</li>
					<li>Copy the numeric ID from GA4 Admin → Property details, enter the hostname you want to report on, upload the JSON key here, and save.</li>
					<li>In GA4 Admin → Data display → Custom definitions, register <code>sceneID</code>, <code>figureID</code>, and <code>modalID</code> as <strong>Event</strong>-scoped dimensions, using the exact event parameter names. If they already exist, use their parameter names in the fields here.</li>
					<li>Select <strong>Test connection</strong>, then <strong>Generate reports</strong>. New custom dimensions can take 24–48 hours to become useful in reports and do not backfill previously unregistered data.</li>
				</ol>
				<p><a href="https://developers.google.com/analytics/devguides/reporting/data/v1/quickstart" target="_blank" rel="noopener noreferrer">Google’s service-account setup guide</a> · <a href="https://support.google.com/analytics/answer/14239696" target="_blank" rel="noopener noreferrer">Custom dimension instructions</a></p>
				<p>Disconnect removes this site’s saved connection. Revoke the service-account key in Google Cloud if it should no longer be usable. Cached reports expire after one hour.</p>
			</div>
		</div>
	</details>
	<section class="gd-panel" aria-labelledby="gd-report-heading">
		<h2 id="gd-report-heading">Usage reports</h2>
		<form id="gd-filters" class="gd-filters">
			<p><label for="gd-start">Start date</label><input type="date" id="gd-start" name="start" required value="<?php echo esc_attr( (string) wp_date( 'Y-m-d', strtotime( '-30 days' ) ) ); ?>"></p>
			<p><label for="gd-end">End date</label><input type="date" id="gd-end" name="end" required value="<?php echo esc_attr( (string) wp_date( 'Y-m-d', strtotime( '-1 day' ) ) ); ?>" max="<?php echo esc_attr( (string) wp_date( 'Y-m-d' ) ); ?>"></p>
			<p><label for="gd-instance">Current instance</label><select id="gd-instance"><option value="all">All instances</option><option value="0">Unmapped content</option>
				<?php foreach ( $instances as $graphic_data_instance ) : ?>
					<option value="<?php echo esc_attr( (string) $graphic_data_instance->ID ); ?>"><?php echo esc_html( get_the_title( $graphic_data_instance->ID ) ); ?></option>
				<?php endforeach; ?>
			</select></p>
			<p><button type="submit" class="button button-primary" id="gd-generate">Generate reports</button></p>
			<p><label class="gd-inline"><input type="checkbox" id="gd-fresh"> Refresh from Google</label></p>
		</form>
		<p class="description">Reports use this installation’s <strong>current content ownership</strong> to group usage by instance. Shared or moved content is attributed to its current owner, not its historical viewing location. Missing or deleted IDs appear as Unmapped. Dates follow the GA4 property timezone; recent data may still be processing.</p>
		<p id="gd-status" role="status" aria-live="polite">Configure the connection, then generate reports. No sample usage data is shown.</p>
		<div id="gd-errors" aria-live="polite"></div>
	</section>
	<div id="gd-results" hidden>
		<?php
		$graphic_data_sections = array(
			'scenes'       => 'Scene usage',
			'figures'      => 'Figure usage',
			'interactions' => 'Content interactions',
		);
		foreach ( $graphic_data_sections as $graphic_data_section => $graphic_data_title ) :
			?>
		<section class="gd-panel gd-report" id="gd-<?php echo esc_attr( $graphic_data_section ); ?>" data-section="<?php echo esc_attr( $graphic_data_section ); ?>">
			<div class="gd-report-heading"><h2><?php echo esc_html( $graphic_data_title ); ?></h2><span class="gd-total"></span></div>
			<p class="gd-report-note"></p>
			<div class="gd-chart" role="group" aria-label="Daily event counts"></div>
			<h3>Most-used content</h3><div class="gd-bars"></div>
			<div class="gd-table-wrap"><table class="widefat striped"><caption>Counts for each content and event combination in the selected period. Users overlap between rows and are not additive.</caption><thead><tr><th scope="col">Content</th><th scope="col">Current instance</th><th scope="col">Event</th><th scope="col">Events</th><th scope="col">Users</th></tr></thead><tbody></tbody></table></div>
			<div class="gd-pagination"><button type="button" class="button gd-prev">Previous</button><span class="gd-page"></span><button type="button" class="button gd-next">Next</button></div>
		</section>
		<?php endforeach; ?>
	</div>
</div>
