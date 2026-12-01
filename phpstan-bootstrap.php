<?php
/**
 * Constants of the Graphic Data plugin, for PHPStan only.
 *
 * They are defined in graphic_data_plugin.php, which cannot be used as the
 * bootstrap file: it exits when WordPress is not loaded, which ends PHPStan
 * with exit code 0 and nothing analysed.
 *
 * @package Graphic_Data_Plugin
 */

define( 'GRAPHIC_DATA_PLUGIN_VERSION', '0.0.0' );
define( 'GRAPHIC_DATA_PLUGIN_DIR', __DIR__ . '/plugins/graphic_data_plugin/' );
define( 'GRAPHIC_DATA_DATA_DIR', __DIR__ . '/data' );
define( 'GRAPHIC_DATA_DATA_URL', 'https://example.org/wp-content/data' );
define( 'GRAPHIC_DATA_IS_ACTIVE_THEME', true );
