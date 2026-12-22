<?php
define( 'ABSPATH', __DIR__ . '/fixtures/' );
define( 'AIRPORT_COMMERCE_VERSION', '0.2.0' );
require_once dirname( __DIR__ ) . '/vendor/autoload.php';

class WP_REST_Server {
	const READABLE = 'GET';
}

class WP_Error {
	public $code;
	public function __construct( $code ) {
		$this->code = $code;
	}
}

class WC_Product {
	public $meta = array();
	private $id;
	public function __construct( $id = 42 ) { $this->id = $id; }
	public function get_id() { return $this->id; }
	public function update_meta_data( $key, $value ) { $this->meta[ $key ] = $value; }
	public function delete_meta_data( $key ) { unset( $this->meta[ $key ] ); }
	public function save_meta_data() {}
}
class AirportCommerceTestDatabase {
	public $prefix = 'wp_7_';
	public $inserted = array();
	public $columns = array();
	public function prepare( $query, $table ) { return array( $query, $table ); }
	public function get_col( $prepared, $column = 0 ) { return $this->columns; }
	public function get_charset_collate() { return 'DEFAULT CHARACTER SET utf8mb4'; }
	public function insert( $table, $data, $formats ) {
		$this->inserted = array( $table, $data, $formats );
		return 1;
	}
}

$GLOBALS['airport_test_database'] = new AirportCommerceTestDatabase();
$GLOBALS['wpdb'] = $GLOBALS['airport_test_database'];
$GLOBALS['airport_test_site_id'] = 7;
$GLOBALS['airport_test_user_id'] = 19;
$GLOBALS['airport_test_capability'] = true;
$GLOBALS['airport_test_capability_calls'] = array();
$GLOBALS['airport_test_routes'] = array();
$GLOBALS['airport_test_options'] = array();
$GLOBALS['airport_test_site_options'] = array();
$GLOBALS['airport_test_is_multisite'] = false;
$GLOBALS['airport_test_site_ids'] = array();
$GLOBALS['airport_test_blog_stack'] = array();
$GLOBALS['airport_test_flushes'] = array();
$GLOBALS['airport_test_route_registered'] = false;
$GLOBALS['airport_test_dbdelta_succeeds'] = true;

function get_bloginfo( $field ) { return '6.8'; }
function wc_get_product() { return true; }
function current_user_can( $capability, $object_id = null ) {
	$GLOBALS['airport_test_capability_calls'][] = array( $capability, $object_id );
	return $GLOBALS['airport_test_capability'];
}
function wp_die( $message ) { throw new RuntimeException( $message ); }
function get_role( $name ) {
	return new class {
		public function add_cap( $capability ) {}
	};
}
function is_multisite() { return $GLOBALS['airport_test_is_multisite']; }
function get_sites( $args ) { return $GLOBALS['airport_test_site_ids']; }
function switch_to_blog( $site_id ) {
	$GLOBALS['airport_test_blog_stack'][] = $GLOBALS['airport_test_site_id'];
	$GLOBALS['airport_test_site_id'] = (int) $site_id;
	$GLOBALS['airport_test_site_options'][ $site_id ] = $GLOBALS['airport_test_site_options'][ $site_id ] ?? array();
}
function restore_current_blog() {
	$GLOBALS['airport_test_site_id'] = array_pop( $GLOBALS['airport_test_blog_stack'] );
}
function airport_commerce_register_staff_route() { $GLOBALS['airport_test_route_registered'] = true; }
function flush_rewrite_rules( $hard = true ) {
	$GLOBALS['airport_test_flushes'][] = array( $GLOBALS['airport_test_site_id'], $hard, $GLOBALS['airport_test_route_registered'] );
}
function is_wp_error( $value ) { return $value instanceof WP_Error; }
function wp_verify_nonce( $nonce, $action ) { return 'valid-nonce' === $nonce && 'airport_commerce_product_metadata' === $action; }
function get_current_blog_id() { return $GLOBALS['airport_test_site_id']; }
function get_current_user_id() { return $GLOBALS['airport_test_user_id']; }
function get_option( $name, $default = false ) {
	$options = $GLOBALS['airport_test_is_multisite'] ? ( $GLOBALS['airport_test_site_options'][ $GLOBALS['airport_test_site_id'] ] ?? array() ) : $GLOBALS['airport_test_options'];
	return isset( $options[ $name ] ) ? $options[ $name ] : $default;
}
function update_option( $name, $value, $autoload = null ) {
	if ( $GLOBALS['airport_test_is_multisite'] ) {
		$GLOBALS['airport_test_site_options'][ $GLOBALS['airport_test_site_id'] ][ $name ] = $value;
	} else {
		$GLOBALS['airport_test_options'][ $name ] = $value;
	}
	return true;
}
function delete_option( $name ) {
	if ( $GLOBALS['airport_test_is_multisite'] ) {
		unset( $GLOBALS['airport_test_site_options'][ $GLOBALS['airport_test_site_id'] ][ $name ] );
	} else {
		unset( $GLOBALS['airport_test_options'][ $name ] );
	}
	return true;
}
function sanitize_text_field( $value ) { return trim( strip_tags( $value ) ); }
function sanitize_key( $value ) { return preg_replace( '/[^a-z0-9_-]/', '', strtolower( $value ) ); }
function wp_nonce_field( $action, $name ) { return ''; }
function wp_unslash( $value ) { return $value; }
function __( $text ) { return $text; }
function esc_html__( $text ) { return $text; }
function esc_html( $text ) { return $text; }
function register_rest_route( $namespace, $route, $args ) { $GLOBALS['airport_test_routes'][] = array( $namespace, $route, $args ); }
function wp_get_current_user() { return (object) array( 'ID' => 19, 'display_name' => 'Airport Staff' ); }
function rest_ensure_response( $data ) {
	return new class( $data ) {
		public $data;
		public $headers = array();
		public function __construct( $data ) { $this->data = $data; }
		public function header( $key, $value ) { $this->headers[ $key ] = $value; }
	};
}

require_once dirname( __DIR__ ) . '/src/Requirements.php';
require_once dirname( __DIR__ ) . '/src/Schema.php';
require_once dirname( __DIR__ ) . '/src/AuditLogger.php';
require_once dirname( __DIR__ ) . '/src/ProductMetadata.php';
require_once dirname( __DIR__ ) . '/src/REST/StaffController.php';
