<?php
/**
 * Plugin Name: Airport Commerce Foundation
 * Description: Airport-scoped commerce and staff REST foundations.
 * Version: 0.2.0
 * Requires at least: 6.4
 * Requires PHP: 8.1
 * Text Domain: airport-commerce
 */

defined( 'ABSPATH' ) || exit;

define( 'AIRPORT_COMMERCE_VERSION', '0.2.0' );

if ( ! is_readable( __DIR__ . '/vendor/autoload.php' ) ) {
	add_action(
		'admin_notices',
		static function () {
			if ( current_user_can( 'activate_plugins' ) ) {
				echo '<div class="notice notice-error"><p>' . esc_html__( 'Airport Commerce is missing its Composer autoloader. Reinstall the complete plugin package.', 'airport-commerce' ) . '</p></div>';
			}
		}
	);
	return;
}

require_once __DIR__ . '/vendor/autoload.php';
require_once __DIR__ . '/includes/staff.php';

register_activation_hook( __FILE__, array( 'AirportCommerce\\Plugin', 'activate' ) );
register_deactivation_hook( __FILE__, array( 'AirportCommerce\\Plugin', 'deactivate' ) );

AirportCommerce\Plugin::boot();
