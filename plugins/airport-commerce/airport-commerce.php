<?php
/**
 * Plugin Name: Airport Commerce Foundation
 * Description: Staff application mount and airport commerce integration boundaries.
 * Version: 0.1.0
 * Requires PHP: 8.1
 * Text Domain: airport-commerce
 */

defined( 'ABSPATH' ) || exit;

require_once __DIR__ . '/includes/staff.php';

add_action( 'init', 'airport_commerce_register_staff_route' );
add_filter( 'query_vars', static function ( $vars ) {
    $vars[] = 'airport_staff_app';
    return $vars;
} );
add_action( 'template_redirect', 'airport_commerce_render_staff', 0 );
add_action( 'rest_api_init', 'airport_commerce_register_rest' );

register_activation_hook( __FILE__, static function () {
    $role = get_role( 'administrator' );
    if ( $role ) {
        $role->add_cap( 'manage_airport_staff' );
    }
    airport_commerce_register_staff_route();
    flush_rewrite_rules();
} );
register_deactivation_hook( __FILE__, 'flush_rewrite_rules' );
