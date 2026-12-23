<?php
define( 'ABSPATH', __DIR__ . '/fixtures/' );
define( 'AIRPORT_COMMERCE_VERSION', '0.2.0' );
require_once __DIR__ . '/fixtures/FulfillmentUtils.php';
require_once dirname( __DIR__ ) . '/vendor/autoload.php';

class WP_REST_Server {
	const READABLE = 'GET';
}

class WP_Error {
	public $code;
	public function __construct( $code, $message = '', $data = array() ) {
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
	public function is_type( $type ) { return false; }
	public function get_children() { return array(); }
	public function get_type() { return 'simple'; }
	public function get_name() { return 'Test product'; }
	public function get_sku() { return 'TEST-1'; }
	public function get_price() { return '12.50'; }
	public function get_regular_price() { return '15.00'; }
	public function get_sale_price() { return '12.50'; }
	public function get_stock_quantity() { return 3; }
	public function get_stock_status() { return 'instock'; }
	public function managing_stock() { return true; }
	public function get_backorders() { return 'no'; }
	public function is_purchasable() { return true; }
}
class WC_Product_Variation extends WC_Product {
	public function get_attributes() { return array( 'attribute_pa_size' => '50ml' ); }
}
class WC_Product_Variable extends WC_Product {
	public function is_type( $type ) { return 'variable' === $type; }
	public function get_type() { return 'variable'; }
	public function get_children() { return array( 43 ); }
}
class WC_Order {
	public $id = 91;
	public $type = 'shop_order';
	public $items = array();
	public function get_id() { return $this->id; }
	public function get_type() { return $this->type; }
	public function get_items( $type = '' ) { return $this->items; }
	public function get_order_number() { return 'A-0091'; }
	public function get_date_created() { return new DateTimeImmutable( '2026-12-22T12:00:00+04:00' ); }
	public function get_status() { return 'processing'; }
	public function get_currency() { return 'AED'; }
	public function get_total() { return '24.50'; }
}
class WC_Order_Item_Product {
	public function get_id() { return 7; }
	public function get_product_id() { return 42; }
	public function get_name() { return 'Test perfume'; }
	public function get_quantity() { return 2; }
	public function get_total() { return '24.50'; }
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
$GLOBALS['airport_test_capability_results'] = array();
$GLOBALS['airport_test_capability_calls'] = array();
$GLOBALS['airport_test_routes'] = array();
$GLOBALS['airport_test_filters'] = array();
$GLOBALS['airport_test_options'] = array();
$GLOBALS['airport_test_site_options'] = array();
$GLOBALS['airport_test_is_multisite'] = false;
$GLOBALS['airport_test_site_ids'] = array();
$GLOBALS['airport_test_blog_stack'] = array();
$GLOBALS['airport_test_flushes'] = array();
$GLOBALS['airport_test_route_registered'] = false;
$GLOBALS['airport_test_dbdelta_succeeds'] = true;
$GLOBALS['airport_test_wc_products'] = array();
$GLOBALS['airport_test_wc_product_by_id'] = array();
$GLOBALS['airport_test_wc_products_by_site'] = array();
$GLOBALS['airport_test_orders_by_site'] = array();
$GLOBALS['airport_test_order_result'] = null;
$GLOBALS['airport_test_order_query_error'] = false;
$GLOBALS['airport_test_order_args'] = array();
$GLOBALS['airport_test_terms'] = array();
$GLOBALS['airport_test_taxonomies'] = array( 'product_cat', 'product_brand' );

function get_bloginfo( $field ) { return '6.8'; }
function absint( $value ) { return abs( (int) $value ); }
function wc_get_product( $product_id ) { return $GLOBALS['airport_test_wc_products_by_site'][ get_current_blog_id() ][ $product_id ] ?? $GLOBALS['airport_test_wc_product_by_id'][ $product_id ] ?? false; }
function wc_get_products( $args ) { $GLOBALS['airport_test_wc_product_args'] = $args; $products = $GLOBALS['airport_test_wc_products_by_site'][ get_current_blog_id() ] ?? $GLOBALS['airport_test_wc_products']; return (object) array( 'products' => array_values( $products ), 'total' => count( $products ), 'max_num_pages' => 1 ); }
function wc_get_orders( $args ) {
	$GLOBALS['airport_test_order_args'] = $args;
	$GLOBALS['airport_test_order_query_calls'][] = $args;
	if ( $GLOBALS['airport_test_order_query_error'] ) {
		throw new RuntimeException( 'Private database error.' );
	}
	if ( null !== $GLOBALS['airport_test_order_result'] ) {
		return $GLOBALS['airport_test_order_result'];
	}
	$orders = array_values( $GLOBALS['airport_test_orders_by_site'][ get_current_blog_id() ] ?? array() );
	return array_slice( $orders, $args['offset'] ?? 0, $args['limit'] );
}
function wc_get_order( $order_id ) { return $GLOBALS['airport_test_orders_by_site'][ get_current_blog_id() ][ $order_id ] ?? false; }
function wc_get_order_statuses() { return array( 'wc-pending' => 'Pending', 'wc-processing' => 'Processing', 'wc-completed' => 'Completed', 'wc-cancelled' => 'Cancelled' ); }
function get_woocommerce_currency() { return 'AED'; }
function taxonomy_exists( $taxonomy ) { return in_array( $taxonomy, $GLOBALS['airport_test_taxonomies'], true ); }
function get_the_terms( $object_id, $taxonomy ) { return $GLOBALS['airport_test_terms'][ $taxonomy ] ?? array(); }
function get_terms( $args ) { return $GLOBALS['airport_test_terms'][ $args['taxonomy'] ] ?? array(); }
function current_user_can( $capability, $object_id = null ) {
	$GLOBALS['airport_test_capability_calls'][] = array( $capability, $object_id );
	$key = $capability . ':' . ( null === $object_id ? '' : $object_id );
	if ( array_key_exists( $key, $GLOBALS['airport_test_capability_results'] ) ) {
		return $GLOBALS['airport_test_capability_results'][ $key ];
	}
	if ( array_key_exists( $capability, $GLOBALS['airport_test_capability_results'] ) ) {
		return $GLOBALS['airport_test_capability_results'][ $capability ];
	}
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
function add_filter( $tag, $callback, $priority = 10, $accepted_args = 1 ) { $GLOBALS['airport_test_filters'][ $tag ][] = $callback; }
function wp_get_current_user() { return (object) array( 'ID' => 19, 'display_name' => 'Airport Staff' ); }
function rest_ensure_response( $data ) {
	if ( $data instanceof WP_Error ) {
		return $data;
	}
	return new class( $data ) {
		public $data;
		public $headers = array();
		public function __construct( $data ) { $this->data = $data; }
		public function header( $key, $value ) { $this->headers[ $key ] = $value; }
	};
}
function rest_convert_error_to_response( $error ) {
	return new class( $error ) {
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
require_once dirname( __DIR__ ) . '/src/CatalogService.php';
require_once dirname( __DIR__ ) . '/src/OrderService.php';
require_once dirname( __DIR__ ) . '/src/CartPriceSnapshot.php';
require_once dirname( __DIR__ ) . '/src/CartLine.php';
require_once dirname( __DIR__ ) . '/src/AirportCart.php';
require_once dirname( __DIR__ ) . '/src/BookingPriceSnapshot.php';
require_once dirname( __DIR__ ) . '/src/BookingAvailabilitySnapshot.php';
require_once dirname( __DIR__ ) . '/src/REST/StaffController.php';
require_once dirname( __DIR__ ) . '/src/REST/CatalogController.php';
require_once dirname( __DIR__ ) . '/src/REST/OrderController.php';
