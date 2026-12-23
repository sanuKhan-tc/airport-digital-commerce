<?php
namespace Automattic\WooCommerce\Admin\Features\Fulfillments;

final class FulfillmentUtils {
	public static function get_order_fulfillment_status_meta_query( $status ) {
		return array( 'key' => '_fulfillment_status', 'value' => $status );
	}

	public static function is_valid_order_fulfillment_status( $status ) {
		return in_array( $status, array( 'fulfilled', 'partially_fulfilled', 'unfulfilled', 'no_fulfillments' ), true );
	}

	public static function get_order_fulfillment_status( $order ) {
		return 'no_fulfillments';
	}
}
