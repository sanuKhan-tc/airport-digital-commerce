<?php
/**
 * Create synthetic product, order and staff fixtures for the disposable OPS-003 site.
 *
 * @package AirportCommerce\Integration
 */

if ( ! class_exists( 'WC_Product_Simple' ) || ! is_multisite() ) {
	WP_CLI::error( 'WordPress Multisite and WooCommerce are required.' );
}

$site_id       = get_current_blog_id();
$category_term = get_term_by( 'slug', 'ops003-synthetic', 'product_cat' );
if ( ! $category_term ) {
	$created_term = wp_insert_term( 'OPS-003 Synthetic', 'product_cat', array( 'slug' => 'ops003-synthetic' ) );
	if ( is_wp_error( $created_term ) ) {
		WP_CLI::error( 'Unable to create synthetic category.' );
	}
	$term_id = (int) $created_term['term_id'];
} else {
	$term_id = (int) $category_term->term_id;
}

$product = new WC_Product_Simple();
$product->set_name( 'OPS-003 Synthetic Fragrance Site ' . $site_id );
$product->set_status( 'publish' );
$product->set_regular_price( '12.50' );
$product->set_price( '12.50' );
$product->set_manage_stock( true );
$product->set_stock_quantity( 17 );
$product->set_sku( 'OPS003-SITE-' . $site_id . '-PRODUCT' );
$product->set_category_ids( array( $term_id ) );
$product_id = $product->save();

$product = wc_get_product( $product_id );
$product->set_regular_price( '13.50' );
$product->set_price( '13.50' );
$product->save();

$variable = new WC_Product_Variable();
$variable->set_name( 'OPS-003 Synthetic Variable Site ' . $site_id );
$variable->set_status( 'publish' );
$variable->set_category_ids( array( $term_id ) );
$variable_id = $variable->save();
$variation   = new WC_Product_Variation();
$variation->set_parent_id( $variable_id );
$variation->set_regular_price( '21.00' );
$variation->set_price( '21.00' );
$variation->save();
$variable = wc_get_product( $variable_id );
$variable->save();

$created_order = wc_create_order();
$created_order->add_product( $product, 2 );
$created_order->set_status( 'processing' );
$created_order->calculate_totals();
$order_id = $created_order->save();

$limited = get_user_by( 'login', 'ops003-limited' );
if ( ! $limited ) {
	$limited_id = wp_create_user( 'ops003-limited', getenv( 'OPS003_LIMITED_PASSWORD' ), 'ops003-limited@example.invalid' );
	if ( is_wp_error( $limited_id ) ) {
		WP_CLI::error( 'Unable to create synthetic limited user.' );
	}
	$limited = get_user_by( 'id', $limited_id );
} else {
	$limited_id = (int) $limited->ID;
}

if ( ! is_user_member_of_blog( $limited_id, $site_id ) ) {
	$membership = add_user_to_blog( $site_id, $limited_id, 'subscriber' );
	if ( is_wp_error( $membership ) ) {
		WP_CLI::error( 'Unable to add synthetic limited user to site.' );
	}
}
$limited = new WP_User( $limited_id, '', $site_id );
$limited->add_cap( 'manage_airport_staff' );

$admin_id  = get_user_by( 'login', getenv( 'OPS003_ADMIN_LOGIN' ) )->ID;
$make_auth = static function ( $user_id ) {
	$expiration = time() + DAY_IN_SECONDS;
	$token      = WP_Session_Tokens::get_instance( $user_id )->create( $expiration );
	$auth       = wp_generate_auth_cookie( $user_id, $expiration, 'auth', $token );
	$logged_in  = wp_generate_auth_cookie( $user_id, $expiration, 'logged_in', $token );
	return AUTH_COOKIE . '=' . $auth . '; ' . LOGGED_IN_COOKIE . '=' . $logged_in;
};

$created_order = wc_get_order( $order_id );
$store         = WC_Data_Store::load( 'order' );
echo wp_json_encode(
	array(
		'siteId'        => $site_id,
		'productId'     => (int) $product_id,
		'productSku'    => 'OPS003-SITE-' . $site_id . '-PRODUCT',
		'variableId'    => (int) $variable_id,
		'orderId'       => (int) $order_id,
		'categoryId'    => $term_id,
		'currency'      => get_woocommerce_currency(),
		'orderStore'    => method_exists( $store, 'get_current_class_name' ) ? $store->get_current_class_name() : get_class( $store ),
		'orderLoaded'   => $created_order instanceof WC_Order,
		'adminId'       => (int) $admin_id,
		'limitedId'     => (int) $limited_id,
		'adminCookie'   => $make_auth( (int) $admin_id ),
		'limitedCookie' => $make_auth( $limited_id ),
	)
);
