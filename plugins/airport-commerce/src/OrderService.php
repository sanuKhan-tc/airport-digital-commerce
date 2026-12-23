<?php
namespace AirportCommerce;

final class OrderService {
	public function orders( $page, $per_page, $search = '', $status = '', $fulfillment_status = '' ) {
		if ( '' !== $fulfillment_status && ! self::is_valid_fulfillment_status( $fulfillment_status ) ) {
			return new \WP_Error( 'staff_fulfillment_filter_unsupported', __( 'The fulfillment status filter is unavailable or invalid.', 'airport-commerce' ), array( 'status' => 400 ) );
		}

		$args = array(
			'type'     => 'shop_order',
			'limit'    => 100,
			'orderby'  => 'date',
			'order'    => 'DESC',
			'return'   => 'objects',
		);
		if ( '' !== $search ) {
			$args['s'] = $search;
		}
		if ( '' !== $status ) {
			$args['status'] = array( 'wc-' . $status );
		}
		if ( '' !== $fulfillment_status ) {
			$args['fulfillment_status'] = $fulfillment_status;
		}

		$items           = array();
		$authorized      = 0;
		$requested_start = ( $page - 1 ) * $per_page;
		for ( $offset = 0; ; $offset += 100 ) {
			$args['offset'] = $offset;
			$result         = wc_get_orders( $args );
			if ( is_wp_error( $result ) || ! is_array( $result ) ) {
				return new \WP_Error( 'staff_orders_unavailable', __( 'Orders are temporarily unavailable.', 'airport-commerce' ), array( 'status' => 500 ) );
			}
			foreach ( $result as $order ) {
				if ( ! is_a( $order, 'WC_Order' ) || 'shop_order' !== $order->get_type() || $order->get_id() < 1 || ! current_user_can( 'edit_shop_order', $order->get_id() ) ) {
					continue;
				}
				if ( $authorized >= $requested_start && count( $items ) < $per_page ) {
					$items[] = $this->order( $order );
				}
				++$authorized;
			}
			if ( count( $result ) < 100 ) {
				break;
			}
		}

		return array(
			'items'      => $items,
			'page'       => $page,
			'perPage'    => $per_page,
			'total'      => $authorized,
			'totalPages' => (int) ceil( $authorized / $per_page ),
		);
	}

	public function order( $order ) {
		if ( ! is_a( $order, 'WC_Order' ) || 'shop_order' !== $order->get_type() || $order->get_id() < 1 ) {
			return new \WP_Error( 'staff_order_not_found', __( 'Order not found on this airport site.', 'airport-commerce' ), array( 'status' => 404 ) );
		}

		$line_items = array();
		foreach ( $order->get_items( 'line_item' ) as $item ) {
			$line_items[] = array(
				'id'        => (int) $item->get_id(),
				'productId' => (int) $item->get_product_id(),
				'name'      => (string) $item->get_name(),
				'quantity'  => (int) $item->get_quantity(),
				'total'     => (string) $item->get_total(),
			);
		}

		$date = $order->get_date_created();
		return array(
			'id'                => (int) $order->get_id(),
			'number'            => (string) $order->get_order_number(),
			'createdAt'         => $date ? $date->format( DATE_ATOM ) : null,
			'status'            => (string) $order->get_status(),
			'fulfillmentStatus' => self::fulfillment_status( $order ),
			'currency'          => (string) $order->get_currency(),
			'total'             => (string) $order->get_total(),
			'lineItems'         => $line_items,
		);
	}

	public static function supports_fulfillment_statuses() {
		return class_exists( 'Automattic\\WooCommerce\\Admin\\Features\\Fulfillments\\FulfillmentUtils' );
	}

	public static function is_valid_fulfillment_status( $status ) {
		$class = 'Automattic\\WooCommerce\\Admin\\Features\\Fulfillments\\FulfillmentUtils';
		return self::supports_fulfillment_statuses() && is_string( $status ) && is_callable( array( $class, 'get_order_fulfillment_status_meta_query' ) ) && is_callable( array( $class, 'is_valid_order_fulfillment_status' ) ) && $class::is_valid_order_fulfillment_status( $status );
	}

	private static function fulfillment_status( $order ) {
		$class = 'Automattic\\WooCommerce\\Admin\\Features\\Fulfillments\\FulfillmentUtils';
		return self::supports_fulfillment_statuses() && is_callable( array( $class, 'get_order_fulfillment_status' ) ) ? $class::get_order_fulfillment_status( $order ) : null;
	}
}
