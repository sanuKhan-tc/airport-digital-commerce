<?php
namespace AirportCommerce\REST;

use AirportCommerce\OrderService;

final class OrderController {
	private $orders;

	public function __construct( ?OrderService $orders = null ) {
		$this->orders = null === $orders ? new OrderService() : $orders;
	}

	public function register() {
		add_filter(
			'rest_post_dispatch',
			static function ( $response, $server, $request ) {
				if ( 0 !== strpos( $request->get_route(), '/airport-commerce/v1/staff/orders' ) ) {
					return $response;
				}
				if ( is_wp_error( $response ) ) {
					$response = rest_convert_error_to_response( $response );
				}
				$response->header( 'Cache-Control', 'private, no-store' );
				return $response;
			},
			10,
			3
		);
		$permission = static function () {
			return current_user_can( 'manage_airport_staff' ) && current_user_can( 'edit_shop_orders' );
		};
		register_rest_route(
			'airport-commerce/v1',
			'/staff/orders',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'permission_callback' => $permission,
				'callback'            => array( $this, 'orders' ),
				'args'                => array(
					'page'               => array(
						'default'           => 1,
						'sanitize_callback' => 'absint',
						'validate_callback' => static function ( $value ) {
							return self::is_bounded_integer( $value, 1, 10000 );
						},
					),
					'per_page'           => array(
						'default'           => 20,
						'sanitize_callback' => 'absint',
						'validate_callback' => static function ( $value ) {
							return self::is_bounded_integer( $value, 1, 100 );
						},
					),
					'search'             => array(
						'default'           => '',
						'sanitize_callback' => 'sanitize_text_field',
						'validate_callback' => static function ( $value ) {
							return is_string( $value ) && strlen( $value ) <= 100;
						},
					),
					'status'             => array(
						'default'           => '',
						'sanitize_callback' => 'sanitize_key',
						'validate_callback' => static function ( $value ) {
							return '' === $value || ( is_string( $value ) && isset( wc_get_order_statuses()[ 'wc-' . $value ] ) );
						},
					),
					'fulfillment_status' => array(
						'default'           => '',
						'sanitize_callback' => 'sanitize_key',
						'validate_callback' => static function ( $value ) {
							return '' === $value || OrderService::is_valid_fulfillment_status( $value );
						},
					),
				),
			)
		);
		register_rest_route(
			'airport-commerce/v1',
			'/staff/orders/(?P<order_id>\\d+)',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'permission_callback' => $permission,
				'callback'            => array( $this, 'order' ),
				'args'                => array( 'order_id' => array( 'sanitize_callback' => 'absint' ) ),
			)
		);
	}

	public function orders( $request ) {
		try {
			return rest_ensure_response(
				$this->orders->orders(
					(int) $request->get_param( 'page' ),
					(int) $request->get_param( 'per_page' ),
					(string) $request->get_param( 'search' ),
					(string) $request->get_param( 'status' ),
					(string) $request->get_param( 'fulfillment_status' )
				)
			);
		} catch ( \Throwable $error ) {
			return new \WP_Error( 'staff_orders_unavailable', __( 'Orders are temporarily unavailable.', 'airport-commerce' ), array( 'status' => 500 ) );
		}
	}

	public function order( $request ) {
		try {
			$order_id = (int) $request->get_param( 'order_id' );
			$order    = wc_get_order( $order_id );
			$result   = $this->orders->order( $order );
			if ( is_wp_error( $result ) ) {
				return $result;
			}
			if ( ! current_user_can( 'edit_shop_order', $order_id ) ) {
				return new \WP_Error( 'staff_order_forbidden', __( 'You cannot view this order.', 'airport-commerce' ), array( 'status' => 403 ) );
			}
			return rest_ensure_response( $result );
		} catch ( \Throwable $error ) {
			return new \WP_Error( 'staff_orders_unavailable', __( 'Orders are temporarily unavailable.', 'airport-commerce' ), array( 'status' => 500 ) );
		}
	}

	private static function is_bounded_integer( $value, $minimum, $maximum ) {
		return ( is_string( $value ) || is_int( $value ) ) && preg_match( '/^(0|[1-9][0-9]*)$/', (string) $value ) && (int) $value >= $minimum && (int) $value <= $maximum;
	}
}
