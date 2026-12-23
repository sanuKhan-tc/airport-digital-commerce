<?php
use AirportCommerce\AuditLogger;
use AirportCommerce\AirportCart;
use AirportCommerce\CartLine;
use AirportCommerce\CartPriceSnapshot;
use AirportCommerce\CheckoutAttempt;
use AirportCommerce\CheckoutIdempotencyDecision;
use AirportCommerce\CheckoutIdempotencyStore;
use AirportCommerce\CheckoutTransition;
use AirportCommerce\BookingAvailabilitySnapshot;
use AirportCommerce\BookingPriceSnapshot;
use AirportCommerce\CatalogService;
use AirportCommerce\OrderService;
use AirportCommerce\ProductMetadata;
use AirportCommerce\Plugin;
use AirportCommerce\Requirements;
use AirportCommerce\REST\StaffController;
use AirportCommerce\REST\CatalogController;
use AirportCommerce\REST\OrderController;
use AirportCommerce\Schema;
use PHPUnit\Framework\TestCase;

final class FoundationTest extends TestCase {
	public function test_cart_rejects_cross_airport_bad_quantity_expired_hold_and_currency_mismatch() {
		$now   = new DateTimeImmutable( '2026-12-23T10:00:00+04:00' );
		$price = new CartPriceSnapshot( '25.00', 'AED', $now );
		$cart  = new AirportCart( 7, 'AED' );
		self::assertCount( 1, $cart->with_line( new CartLine( 7, 'product', '42', 1, $price ), $now )->lines );
		self::assertInvalidCartOperation( static function () use ( $cart, $price, $now ) { $cart->with_line( new CartLine( 8, 'product', '42', 1, $price ), $now ); } );
		self::assertInvalidCartOperation( static function () use ( $price ) { new CartLine( 7, 'product', '42', 0, $price ); } );
		self::assertInvalidCartOperation( static function () use ( $cart, $price, $now ) { $cart->with_line( new CartLine( 7, 'shuttle', 'trip-1', 1, $price, 'hold-1', $now ), $now ); } );
		self::assertInvalidCartOperation( static function () use ( $cart, $now ) { $cart->with_line( new CartLine( 7, 'product', '43', 1, new CartPriceSnapshot( '10.00', 'USD', $now ) ), $now ); } );
	}

	public function test_cart_uses_one_clock_for_existing_and_new_service_holds() {
		$now   = new DateTimeImmutable( '2030-01-01T10:00:00+04:00' );
		$price = new CartPriceSnapshot( '25.00', 'AED', $now );
		$line  = new CartLine( 7, 'shuttle', 'trip-1', 1, $price, 'hold-1', new DateTimeImmutable( '2030-01-01T10:05:00+04:00' ) );
		$cart  = new AirportCart( 7, 'AED', array( $line ), $now );
		self::assertCount( 2, $cart->with_line( new CartLine( 7, 'lounge', 'lounge-1', 1, $price, 'hold-2', new DateTimeImmutable( '2030-01-01T10:05:00+04:00' ) ), $now )->lines );
		self::assertInvalidCartOperation( static function () use ( $line, $price, $now ) { new AirportCart( 7, 'AED', array( new CartLine( 7, 'shuttle', 'trip-1', 1, $price, 'hold-1', new DateTimeImmutable( '2030-01-01T09:59:59+04:00' ) ) ), $now ); } );
		self::assertInvalidCartOperation( static function () use ( $price ) { new CartLine( 7, 'shuttle', 'trip-1', 1, $price, '', new DateTimeImmutable( '2030-01-01T10:05:00+04:00' ) ); } );
		self::assertInvalidCartOperation( static function () use ( $price ) { new CartLine( 7, 'lounge', 'lounge-1', 1, $price, " \t ", new DateTimeImmutable( '2030-01-01T10:05:00+04:00' ) ); } );
	}

	public function test_checkout_attempt_validates_airport_idempotency_and_hold_expiry() {
		$now  = new DateTimeImmutable( '2030-01-01T10:00:00+04:00' );
		$cart = new AirportCart( 7, 'AED', array( new CartLine( 7, 'shuttle', 'trip-1', 1, new CartPriceSnapshot( '25.00', 'AED', $now ), 'hold-1', new DateTimeImmutable( '2030-01-01T10:05:00+04:00' ) ) ), $now );
		self::assertInvalidCartOperation( static function () use ( $now ) { new CheckoutAttempt( 7, new AirportCart( 7, 'AED' ), 'checkout-request-0001', $now ); } );
		self::assertSame( 'AED', ( new CheckoutAttempt( 7, $cart, 'checkout-request-0001', $now ) )->cart->currency );
		self::assertInvalidCartOperation( static function () use ( $cart, $now ) { new CheckoutAttempt( 8, $cart, 'checkout-request-0001', $now ); } );
		self::assertInvalidCartOperation( static function () use ( $cart, $now ) { new CheckoutAttempt( 7, $cart, 'short', $now ); } );
		$expired = new AirportCart( 7, 'AED', array( new CartLine( 7, 'lounge', 'lounge-1', 1, new CartPriceSnapshot( '10.00', 'AED', $now ), 'hold-2', new DateTimeImmutable( '2030-01-01T10:00:00+04:00' ) ) ), new DateTimeImmutable( '2030-01-01T09:59:00+04:00' ) );
		self::assertInvalidCartOperation( static function () use ( $expired, $now ) { new CheckoutAttempt( 7, $expired, 'checkout-request-0001', $now ); } );
	}

	public function test_checkout_transition_revalidates_server_prices_currency_airport_and_holds() {
		$now   = new DateTimeImmutable( '2031-02-03T10:00:00+04:00' );
		$price = new CartPriceSnapshot( '25.00', 'AED', $now );
		$cart  = new AirportCart( 7, 'AED', array( new CartLine( 7, 'product', 'sku-1', 1, $price ) ), $now );
		$transition = new CheckoutTransition();
		$attempt = $transition->prepare( $cart, 7, array( new CartPriceSnapshot( '25.00', 'AED', $now ) ), 'checkout-key-0000001', $now );
		self::assertSame( 7, $attempt->airport_site_id );
		self::assertInvalidCartOperation( static function () use ( $transition, $cart, $now ) { $transition->prepare( $cart, 8, array( new CartPriceSnapshot( '25.00', 'AED', $now ) ), 'checkout-key-0000001', $now ); } );
		self::assertInvalidCartOperation( static function () use ( $transition, $cart, $now ) { $transition->prepare( $cart, 7, array( new CartPriceSnapshot( '26.00', 'AED', $now ) ), 'checkout-key-0000001', $now ); } );
		self::assertInvalidCartOperation( static function () use ( $transition, $cart, $now ) { $transition->prepare( $cart, 7, array( new CartPriceSnapshot( '25.00', 'USD', $now ) ), 'checkout-key-0000001', $now ); } );
		self::assertInvalidCartOperation( static function () use ( $price, $now ) { new AirportCart( 7, 'AED', array( new CartLine( 7, 'product', 'sku-aed', 1, $price ), new CartLine( 7, 'product', 'sku-usd', 1, new CartPriceSnapshot( '10.00', 'USD', $now ) ) ), $now ); } );
		$expired_cart = new AirportCart( 7, 'AED', array( new CartLine( 7, 'shuttle', 'trip-1', 1, $price, 'hold-1', new DateTimeImmutable( '2031-02-03T10:00:00+04:00' ) ) ), new DateTimeImmutable( '2031-02-03T09:59:00+04:00' ) );
		self::assertInvalidCartOperation( static function () use ( $transition, $expired_cart, $price, $now ) { $transition->prepare( $expired_cart, 7, array( $price ), 'checkout-key-0000001', $now ); } );
	}

	public function test_checkout_idempotency_contract_replays_same_attempt_and_conflicts_on_changed_fingerprint() {
		$now   = new DateTimeImmutable( '2031-02-03T10:00:00+04:00' );
		$price = new CartPriceSnapshot( '25.00', 'AED', $now );
		$cart  = new AirportCart( 7, 'AED', array( new CartLine( 7, 'product', 'sku-1', 1, $price ) ), $now );
		$transition = new CheckoutTransition();
		$attempt = $transition->prepare( $cart, 7, array( $price ), 'checkout-key-0000001', $now );
		$fingerprint = $transition->fingerprint( $cart );
		$fresh_quote = new CartPriceSnapshot( '25.00', 'AED', new DateTimeImmutable( '2031-02-03T10:01:00+04:00' ) );
		$fresh_cart = new AirportCart( 7, 'AED', array( new CartLine( 7, 'product', 'sku-1', 1, $fresh_quote ) ), $now );
		$fresh_fingerprint = $transition->fingerprint( $fresh_cart );
		self::assertSame( $fingerprint, $fresh_fingerprint );
		self::assertSame( $fingerprint, $transition->fingerprint( $cart ) );
		$fresh_quote = new CartPriceSnapshot( '25.00', 'AED', new DateTimeImmutable( '2031-02-03T10:01:00+04:00' ) );
		self::assertSame( $fingerprint, $transition->fingerprint( new AirportCart( 7, 'AED', array( new CartLine( 7, 'product', 'sku-1', 1, $fresh_quote ) ), $now ) ) );
		self::assertSame( 7, $transition->prepare( $cart, 7, array( $fresh_quote ), 'checkout-key-0000001', $now )->airport_site_id );
		$store = new class implements CheckoutIdempotencyStore {
			public $records = array();
			private function index( $site, $scope, $operation, $key ) { return implode( '|', array( $site, $scope, $operation, $key ) ); }
			public function claim( int $airport_site_id, string $scope_reference, string $operation, string $idempotency_key, string $request_fingerprint, DateTimeImmutable $now ): CheckoutIdempotencyDecision {
				$index = $this->index( $airport_site_id, $scope_reference, $operation, $idempotency_key );
				if ( isset( $this->records[ $index ] ) ) {
					if ( $this->records[ $index ]['fingerprint'] !== $request_fingerprint ) { return new CheckoutIdempotencyDecision( CheckoutIdempotencyDecision::CONFLICT ); }
					return isset( $this->records[ $index ]['outcome'] ) ? new CheckoutIdempotencyDecision( CheckoutIdempotencyDecision::REPLAY, $this->records[ $index ]['outcome'] ) : new CheckoutIdempotencyDecision( CheckoutIdempotencyDecision::IN_PROGRESS );
				}
				$this->records[ $index ] = array( 'fingerprint' => $request_fingerprint );
				return new CheckoutIdempotencyDecision( CheckoutIdempotencyDecision::CLAIMED );
			}
			public function complete( int $airport_site_id, string $scope_reference, string $operation, string $idempotency_key, string $request_fingerprint, string $outcome_reference, DateTimeImmutable $completed_at ): void {
				$this->records[ $this->index( $airport_site_id, $scope_reference, $operation, $idempotency_key ) ]['outcome'] = $outcome_reference;
			}
			public function release( int $airport_site_id, string $scope_reference, string $operation, string $idempotency_key, string $request_fingerprint ): void {
				unset( $this->records[ $this->index( $airport_site_id, $scope_reference, $operation, $idempotency_key ) ] );
			}
		};
		$claim = $store->claim( 7, 'session-ref', 'checkout', $attempt->idempotency_key, $fingerprint, $now );
		self::assertSame( CheckoutIdempotencyDecision::CLAIMED, $claim->status );
		self::assertSame( CheckoutIdempotencyDecision::IN_PROGRESS, $store->claim( 7, 'session-ref', 'checkout', $attempt->idempotency_key, $fingerprint, $now )->status );
		$store->complete( 7, 'session-ref', 'checkout', $attempt->idempotency_key, $fingerprint, 'order-ref-1', $now );
		$replay = $store->claim( 7, 'session-ref', 'checkout', $attempt->idempotency_key, $fresh_fingerprint, $now );
		self::assertSame( CheckoutIdempotencyDecision::REPLAY, $replay->status );
		self::assertSame( 'order-ref-1', $replay->outcome_reference );
		$changed_quantity = new AirportCart( 7, 'AED', array( new CartLine( 7, 'product', 'sku-1', 2, $price ) ), $now );
		self::assertSame( CheckoutIdempotencyDecision::CONFLICT, $store->claim( 7, 'session-ref', 'checkout', $attempt->idempotency_key, $transition->fingerprint( $changed_quantity ), $now )->status );
		$changed_price = new AirportCart( 7, 'AED', array( new CartLine( 7, 'product', 'sku-1', 1, new CartPriceSnapshot( '26.00', 'AED', $now ) ) ), $now );
		$changed_currency = new AirportCart( 7, 'USD', array( new CartLine( 7, 'product', 'sku-1', 1, new CartPriceSnapshot( '25.00', 'USD', $now ) ) ), $now );
		$changed_airport = new AirportCart( 8, 'AED', array( new CartLine( 8, 'product', 'sku-1', 1, $price ) ), $now );
		self::assertNotSame( $fingerprint, $transition->fingerprint( $changed_quantity ) );
		self::assertNotSame( $fingerprint, $transition->fingerprint( $changed_price ) );
		self::assertNotSame( $fingerprint, $transition->fingerprint( $changed_currency ) );
		self::assertNotSame( $fingerprint, $transition->fingerprint( $changed_airport ) );
		$held_cart = new AirportCart( 7, 'AED', array( new CartLine( 7, 'shuttle', 'trip-1', 1, $price, 'hold-1', new DateTimeImmutable( '2031-02-03T10:05:00+04:00' ) ) ), $now );
		$other_hold = new AirportCart( 7, 'AED', array( new CartLine( 7, 'shuttle', 'trip-1', 1, $price, 'hold-2', new DateTimeImmutable( '2031-02-03T10:05:00+04:00' ) ) ), $now );
		$other_expiry = new AirportCart( 7, 'AED', array( new CartLine( 7, 'shuttle', 'trip-1', 1, $price, 'hold-1', new DateTimeImmutable( '2031-02-03T10:06:00+04:00' ) ) ), $now );
		self::assertNotSame( $transition->fingerprint( $held_cart ), $transition->fingerprint( $other_hold ) );
		self::assertNotSame( $transition->fingerprint( $held_cart ), $transition->fingerprint( $other_expiry ) );
	}

	private static function assertInvalidCartOperation( $operation ) {
		try {
			$operation();
		} catch ( InvalidArgumentException $error ) {
			self::assertNotSame( '', $error->getMessage() );
			return;
		}
		self::fail( 'Invalid cart operation was accepted.' );
	}

	public function test_booking_snapshots_validate_only_shared_shape_and_server_price_fields() {
		$quoted = new DateTimeImmutable( '2026-12-23T10:00:00+04:00' );
		$price  = new BookingPriceSnapshot( '125.00', 'AED', $quoted );
		$snapshot = new BookingAvailabilitySnapshot( 7, 'shuttle', 'provider-ref', new DateTimeImmutable( '2026-12-24T10:00:00+04:00' ), new DateTimeImmutable( '2026-12-23T10:05:00+04:00' ), $price );
		self::assertSame( 7, $snapshot->airport_site_id );
		self::assertSame( 'AED', $snapshot->price->currency );
		$this->expectException( InvalidArgumentException::class );
		new BookingAvailabilitySnapshot( 0, 'lounge', 'ref', $snapshot->starts_at, $snapshot->expires_at, $price );
	}

	protected function setUp(): void {
		$_POST = array( 'airport_commerce_product_metadata_nonce' => 'valid-nonce' );
		$GLOBALS['airport_test_options'] = array();
		$GLOBALS['airport_test_dbdelta_succeeds'] = true;
		$GLOBALS['airport_test_site_id'] = 7;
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
		$GLOBALS['airport_test_wc_products'] = array();
		$GLOBALS['airport_test_wc_product_by_id'] = array();
		$GLOBALS['airport_test_wc_products_by_site'] = array();
		$GLOBALS['airport_test_orders_by_site'] = array();
		$GLOBALS['airport_test_order_result'] = null;
		$GLOBALS['airport_test_order_query_error'] = false;
		$GLOBALS['airport_test_order_args'] = array();
		$GLOBALS['airport_test_order_query_calls'] = array();
		$GLOBALS['airport_test_terms'] = array();
		$GLOBALS['airport_test_taxonomies'] = array( 'product_cat', 'product_brand' );
		$GLOBALS['wpdb']->columns = array();
		$GLOBALS['wpdb']->inserted = array();
	}

	public function test_product_metadata_is_bound_to_the_current_site_and_validated() {
		$product = new WC_Product();
		$_POST[ ProductMetadata::OWNER_META ] = '  Retail Ops  ';
		$_POST[ ProductMetadata::PICKUP_META ] = 'Gate-A_2';

		( new ProductMetadata() )->save( $product );

		self::assertSame( 7, $product->meta[ ProductMetadata::SITE_META ] );
		self::assertSame( 'Retail Ops', $product->meta[ ProductMetadata::OWNER_META ] );
		self::assertSame( 'gate-a_2', $product->meta[ ProductMetadata::PICKUP_META ] );
		self::assertSame( array( 'edit_post', 42 ), $GLOBALS['airport_test_capability_calls'][0] );
		self::assertSame( array(), $GLOBALS['wpdb']->inserted );
		self::assertTrue( ( new ProductMetadata() )->after_save( 42, $product ) );
		self::assertSame( 'product_saved', $GLOBALS['wpdb']->inserted[1]['event'] );
	}

	public function test_new_product_metadata_uses_product_creation_capability() {
		$product = new WC_Product( 0 );
		$_POST[ ProductMetadata::OWNER_META ] = 'Retail Ops';
		$_POST[ ProductMetadata::PICKUP_META ] = 'gate-a';

		( new ProductMetadata() )->save( $product );

		self::assertSame( 'Retail Ops', $product->meta[ ProductMetadata::OWNER_META ] );
		self::assertSame( 'gate-a', $product->meta[ ProductMetadata::PICKUP_META ] );
		self::assertSame( array( 'edit_products', 0 ), $GLOBALS['airport_test_capability_calls'][0] );
	}

	public function test_empty_pickup_reference_allows_product_save_and_clears_old_value() {
		$product = new WC_Product();
		$product->meta[ ProductMetadata::PICKUP_META ] = 'gate-a';
		$_POST[ ProductMetadata::PICKUP_META ] = '';

		( new ProductMetadata() )->save( $product );

		self::assertSame( 7, $product->meta[ ProductMetadata::SITE_META ] );
		self::assertArrayNotHasKey( ProductMetadata::PICKUP_META, $product->meta );
	}

	public function test_invalid_pickup_reference_is_rejected_before_product_changes() {
		$product = new WC_Product();
		$product->meta[ ProductMetadata::SITE_META ] = 7;
		$_POST[ ProductMetadata::PICKUP_META ] = 'gate one';

		$this->expectException( RuntimeException::class );
		( new ProductMetadata() )->save( $product );
	}

	public function test_after_save_ignores_invalid_product_ids() {
		$product_metadata = new ProductMetadata();
		$product = new WC_Product();

		self::assertFalse( $product_metadata->after_save( 0, $product ) );
		self::assertFalse( $product_metadata->after_save( 41, $product ) );
		self::assertSame( array(), $GLOBALS['wpdb']->inserted );
	}

	public function test_malformed_nonce_and_missing_edit_capability_fail_closed() {
		$product = new WC_Product();
		$_POST['airport_commerce_product_metadata_nonce'] = array( 'invalid' );
		( new ProductMetadata() )->save( $product );
		self::assertArrayNotHasKey( ProductMetadata::SITE_META, $product->meta );

		$_POST['airport_commerce_product_metadata_nonce'] = 'valid-nonce';
		$GLOBALS['airport_test_capability'] = false;
		( new ProductMetadata() )->save( $product );
		self::assertArrayNotHasKey( ProductMetadata::SITE_META, $product->meta );
	}

	public function test_staff_route_requires_capability_and_disables_caching() {
		$controller = new StaffController();
		$controller->register();
		$route = $GLOBALS['airport_test_routes'][0][2];

		$GLOBALS['airport_test_capability'] = false;
		self::assertFalse( $route['permission_callback']() );
		$GLOBALS['airport_test_capability'] = true;
		$response = $route['callback']();
		self::assertSame( 'private, no-store', $response->headers['Cache-Control'] );
		self::assertSame( array( 'id' => 19, 'displayName' => 'Airport Staff' ), $response->data );
	}

	public function test_all_staff_rest_errors_receive_private_no_store_headers() {
		foreach ( array( '/airport-commerce/v1/staff/me', '/airport-commerce/v1/staff/catalog/products', '/airport-commerce/v1/staff/orders' ) as $route ) {
			$request = new class( $route ) {
				private $route;
				public function __construct( $route ) { $this->route = $route; }
				public function get_route() { return $this->route; }
			};
			$response = Plugin::private_staff_rest_response( new WP_Error( 'rest_forbidden' ), null, $request );
			self::assertSame( 'private, no-store', $response->headers['Cache-Control'] );
		}
		foreach ( array( '/AIRPORT-COMMERCE/v1/staff/me', '/airport-commerce/V1/STAFF/orders' ) as $route ) {
			$request = new class( $route ) {
				private $route;
				public function __construct( $route ) { $this->route = $route; }
				public function get_route() { return $this->route; }
			};
			$response = Plugin::private_staff_rest_response( new WP_Error( 'rest_forbidden' ), null, $request );
			self::assertSame( 'private, no-store', $response->headers['Cache-Control'] );
		}

		$request = new class {
			public function get_route() { return '/airport-commerce/v1/staff/me'; }
		};
		$success = rest_ensure_response( array( 'id' => 19 ) );
		self::assertSame( 'private, no-store', Plugin::private_staff_rest_response( $success, null, $request )->headers['Cache-Control'] );

		$request = new class {
			public function get_route() { return '/wp/v2/posts'; }
		};
		self::assertInstanceOf( WP_Error::class, Plugin::private_staff_rest_response( new WP_Error( 'other_error' ), null, $request ) );
	}

	public function test_staff_catalog_routes_require_product_capability_and_no_store() {
		( new CatalogController() )->register();
		$routes = array_column( $GLOBALS['airport_test_routes'], 1 );
		self::assertContains( '/staff/catalog/products', $routes );
		self::assertContains( '/staff/catalog/products/(?P<product_id>\\d+)', $routes );
		$GLOBALS['airport_test_capability_results'] = array( 'manage_airport_staff' => false, 'edit_products' => true );
		self::assertFalse( $GLOBALS['airport_test_routes'][0][2]['permission_callback']() );
		self::assertSame( array( 'manage_airport_staff', null ), end( $GLOBALS['airport_test_capability_calls'] ) );

		$GLOBALS['airport_test_capability_calls'] = array();
		$GLOBALS['airport_test_capability_results'] = array( 'manage_airport_staff' => true, 'edit_products' => false );
		self::assertFalse( $GLOBALS['airport_test_routes'][0][2]['permission_callback']() );
		self::assertSame( array( 'edit_products', null ), end( $GLOBALS['airport_test_capability_calls'] ) );

		$GLOBALS['airport_test_capability_results'] = array( 'manage_airport_staff' => true, 'edit_products' => true );
		foreach ( array( 0, 2, 3 ) as $route_index ) {
			self::assertTrue( $GLOBALS['airport_test_routes'][ $route_index ][2]['permission_callback']() );
		}
		$request = new class {
			public function get_param( $name ) { return 52; }
		};
		$GLOBALS['airport_test_capability_results'] = array( 'manage_airport_staff' => false, 'edit_post:52' => true );
		self::assertFalse( $GLOBALS['airport_test_routes'][1][2]['permission_callback']( $request ) );
		$GLOBALS['airport_test_capability_results']['manage_airport_staff'] = true;
		$GLOBALS['airport_test_capability_results']['edit_post:52'] = false;
		self::assertFalse( $GLOBALS['airport_test_routes'][1][2]['permission_callback']( $request ) );
		$GLOBALS['airport_test_capability_results']['edit_post:52'] = true;
		self::assertTrue( $GLOBALS['airport_test_routes'][1][2]['permission_callback']( $request ) );
		self::assertSame( array( 'edit_post', 52 ), end( $GLOBALS['airport_test_capability_calls'] ) );

		$request = new class {
			public function get_param( $name ) { return array( 'page' => 1, 'per_page' => 20, 'search' => '', 'category_id' => 0 )[ $name ]; }
		};
		$response = ( new CatalogController() )->products( $request );
		self::assertSame( 'private, no-store', $response->headers['Cache-Control'] );
		$args = $GLOBALS['airport_test_routes'][0][2]['args'];
		self::assertFalse( $args['page']['validate_callback']( 0 ) );
		self::assertFalse( $args['page']['validate_callback']( 10001 ) );
		self::assertFalse( $args['per_page']['validate_callback']( 101 ) );
		self::assertFalse( $args['category_id']['validate_callback']( -1 ) );
	}

	public function test_catalog_products_use_current_site_and_woocommerce_values() {
		$product = new WC_Product();
		$GLOBALS['airport_test_wc_products'] = array( $product );
		$GLOBALS['airport_test_terms']['product_cat'] = array( (object) array( 'term_id' => 4, 'name' => 'Fragrance', 'slug' => 'fragrance' ) );
		$GLOBALS['airport_test_terms']['product_brand'] = array( (object) array( 'term_id' => 9, 'name' => 'Brand', 'slug' => 'brand' ) );

		$result = ( new CatalogService() )->products( 2, 10, 'perfume', 4 );

		self::assertSame( 7, $result['items'][0]['airportSiteId'] );
		self::assertSame( '12.50', $result['items'][0]['price']['current'] );
		self::assertSame( 'AED', $result['items'][0]['price']['currency'] );
		self::assertSame( 3.0, $result['items'][0]['inventory']['quantity'] );
		self::assertSame( 'Fragrance', $result['items'][0]['categories'][0]['name'] );
		self::assertSame( 'Brand', $result['items'][0]['brands'][0]['name'] );
		self::assertSame( 10, $GLOBALS['airport_test_wc_product_args']['limit'] );
		self::assertSame( 10, $GLOBALS['airport_test_wc_product_args']['offset'] );
		self::assertSame( 4, $GLOBALS['airport_test_wc_product_args']['product_category_id'] );
		self::assertArrayNotHasKey( 'category', $GLOBALS['airport_test_wc_product_args'] );
		self::assertTrue( $GLOBALS['airport_test_wc_product_args']['paginate'] );
	}

	public function test_catalog_detail_returns_not_found_for_missing_site_local_product() {
		$result = ( new CatalogService() )->product( false );
		self::assertInstanceOf( WP_Error::class, $result );
		self::assertSame( 'catalog_product_not_found', $result->code );
	}

	public function test_product_ids_resolve_only_inside_the_active_child_site() {
		$GLOBALS['airport_test_wc_products_by_site'] = array(
			7 => array( 42 => new WC_Product() ),
			8 => array(),
		);
		self::assertInstanceOf( WC_Product::class, wc_get_product( 42 ) );
		$GLOBALS['airport_test_site_id'] = 8;
		self::assertFalse( wc_get_product( 42 ) );
		self::assertSame( 8, ( new CatalogService() )->product( new WC_Product() )['airportSiteId'] );
	}

	public function test_variable_product_returns_woocommerce_variations() {
		$GLOBALS['airport_test_wc_product_by_id'][43] = new WC_Product_Variation( 43 );
		$product = ( new CatalogService() )->product( new WC_Product_Variable() );
		self::assertSame( 43, $product['variations'][0]['id'] );
		self::assertSame( array( 'attribute_pa_size' => '50ml' ), $product['variations'][0]['attributes'] );
		self::assertSame( '12.50', $product['variations'][0]['price']['current'] );
	}

	public function test_catalog_omits_brand_terms_when_taxonomy_is_not_installed() {
		$GLOBALS['airport_test_taxonomies'] = array( 'product_cat' );
		self::assertSame( array(), ( new CatalogService() )->product( new WC_Product() )['brands'] );
	}

	public function test_catalog_term_errors_return_a_safe_server_error() {
		$GLOBALS['airport_test_terms']['product_cat'] = new WP_Error( 'database_detail' );
		( new CatalogController() )->register();
		$result = $GLOBALS['airport_test_routes'][2][2]['callback']();
		self::assertInstanceOf( WP_Error::class, $result );
		self::assertSame( 'catalog_terms_unavailable', $result->code );
	}

	public function test_staff_order_routes_require_staff_and_woocommerce_order_capabilities() {
		$controller = new OrderController();
		$controller->register();
		$routes = array_column( $GLOBALS['airport_test_routes'], 1 );
		self::assertContains( '/staff/orders', $routes );
		self::assertContains( '/staff/orders/(?P<order_id>\\d+)', $routes );
		$list_route = $GLOBALS['airport_test_routes'][0][2];
		$GLOBALS['airport_test_capability_results'] = array( 'manage_airport_staff' => false, 'edit_shop_orders' => true );
		self::assertFalse( $list_route['permission_callback']() );
		self::assertSame( array( 'manage_airport_staff', null ), end( $GLOBALS['airport_test_capability_calls'] ) );
		$GLOBALS['airport_test_capability_results'] = array( 'manage_airport_staff' => true, 'edit_shop_orders' => false );
		self::assertFalse( $list_route['permission_callback']() );
		self::assertSame( array( 'edit_shop_orders', null ), end( $GLOBALS['airport_test_capability_calls'] ) );
		$GLOBALS['airport_test_capability_results'] = array( 'manage_airport_staff' => true, 'edit_shop_orders' => true );
		self::assertTrue( $list_route['permission_callback']() );

		$detail_request = new class {
			public function get_param( $name ) { return 91; }
		};
		$GLOBALS['airport_test_orders_by_site'][7][91] = new WC_Order();
		$GLOBALS['airport_test_capability_results']['edit_shop_order:91'] = false;
		$denied = $controller->order( $detail_request );
		self::assertInstanceOf( WP_Error::class, $denied );
		self::assertSame( 'staff_order_forbidden', $denied->code );
		$cached_denial = Plugin::private_staff_rest_response( $denied, null, new class { public function get_route() { return '/airport-commerce/v1/staff/orders/91'; } } );
		self::assertSame( 'private, no-store', $cached_denial->headers['Cache-Control'] );
		$GLOBALS['airport_test_capability_results']['edit_shop_order:91'] = true;
		self::assertSame( 'A-0091', $controller->order( $detail_request )->data['number'] );
		self::assertSame( array( 'edit_shop_order', 91 ), end( $GLOBALS['airport_test_capability_calls'] ) );
	}

	public function test_order_list_uses_scoped_hpos_query_and_supported_filters() {
		$order = new WC_Order();
		$order->items = array( new WC_Order_Item_Product() );
		$GLOBALS['airport_test_orders_by_site'] = array(
			7 => array( 91 => $order ),
			8 => array(),
		);
		$request = new class {
			public function get_param( $name ) {
				return array( 'page' => 1, 'per_page' => 10, 'search' => 'A-0091', 'status' => 'processing', 'fulfillment_status' => 'fulfilled' )[ $name ];
			}
		};

		$controller = new OrderController();
		$controller->register();
		$result = $controller->orders( $request );

		self::assertSame( 1, count( $result->data['items'] ) );
		self::assertSame( 1, $result->data['page'] );
		self::assertSame( 7, get_current_blog_id() );
		self::assertSame( 'shop_order', $GLOBALS['airport_test_order_args']['type'] );
		self::assertSame( 100, $GLOBALS['airport_test_order_args']['limit'] );
		self::assertSame( 0, $GLOBALS['airport_test_order_args']['offset'] );
		self::assertSame( 'A-0091', $GLOBALS['airport_test_order_args']['s'] );
		self::assertSame( array( 'wc-processing' ), $GLOBALS['airport_test_order_args']['status'] );
		self::assertSame( 'fulfilled', $GLOBALS['airport_test_order_args']['fulfillment_status'] );
		$cached = Plugin::private_staff_rest_response( $result, null, new class { public function get_route() { return '/airport-commerce/v1/staff/orders'; } } );
		self::assertSame( 'private, no-store', $cached->headers['Cache-Control'] );
		$GLOBALS['airport_test_site_id'] = 8;
		self::assertSame( array(), $controller->orders( $request )->data['items'] );
	}

	public function test_order_collection_filters_unauthorized_orders_and_counts_only_authorized_records() {
		$order_91 = new WC_Order();
		$order_92 = new WC_Order();
		$order_92->id = 92;
		$order_93 = new WC_Order();
		$order_93->id = 93;
		$GLOBALS['airport_test_orders_by_site'][7] = array( 91 => $order_91, 92 => $order_92, 93 => $order_93 );
		$GLOBALS['airport_test_capability_results']['edit_shop_order:92'] = false;
		$request = new class {
			public function get_param( $name ) { return array( 'page' => 2, 'per_page' => 1, 'search' => '', 'status' => '', 'fulfillment_status' => '' )[ $name ]; }
		};

		$result = ( new OrderController() )->orders( $request );

		self::assertSame( 2, $result->data['total'] );
		self::assertSame( 2, $result->data['totalPages'] );
		self::assertSame( 93, $result->data['items'][0]['id'] );
		self::assertSame( array( 'edit_shop_order', 93 ), end( $GLOBALS['airport_test_capability_calls'] ) );
	}

	public function test_order_contract_contains_minimal_line_items_and_no_customer_or_payment_data() {
		$order = new WC_Order();
		$order->items = array( new WC_Order_Item_Product() );
		$result = ( new OrderService() )->order( $order );

		self::assertSame( array( 'id', 'number', 'createdAt', 'status', 'fulfillmentStatus', 'currency', 'total', 'lineItems' ), array_keys( $result ) );
		self::assertSame( 'processing', $result['status'] );
		self::assertSame( 'AED', $result['currency'] );
		self::assertSame( '24.50', $result['total'] );
		self::assertSame( 'no_fulfillments', $result['fulfillmentStatus'] );
		self::assertSame(
			array( 'id' => 7, 'productId' => 42, 'name' => 'Test perfume', 'quantity' => 2, 'total' => '24.50' ),
			$result['lineItems'][0]
		);
		self::assertArrayNotHasKey( 'customer', $result );
		self::assertArrayNotHasKey( 'billing', $result );
		self::assertArrayNotHasKey( 'paymentMethod', $result );
	}

	public function test_order_detail_is_site_local_and_missing_order_is_not_found() {
		$GLOBALS['airport_test_orders_by_site'] = array( 7 => array(), 8 => array( 91 => new WC_Order() ) );
		$result = ( new OrderService() )->order( wc_get_order( 91 ) );
		self::assertInstanceOf( WP_Error::class, $result );
		self::assertSame( 'staff_order_not_found', $result->code );
		$GLOBALS['airport_test_site_id'] = 8;
		self::assertSame( 91, ( new OrderService() )->order( wc_get_order( 91 ) )['id'] );
	}

	public function test_order_query_errors_are_safe_and_order_status_is_validated() {
		$controller = new OrderController();
		$controller->register();
		$list_args = $GLOBALS['airport_test_routes'][0][2]['args'];
		self::assertTrue( $list_args['status']['validate_callback']( 'processing' ) );
		self::assertFalse( $list_args['status']['validate_callback']( 'not-a-status' ) );
		self::assertTrue( $list_args['fulfillment_status']['validate_callback']( 'fulfilled' ) );
		self::assertFalse( $list_args['fulfillment_status']['validate_callback']( 'unsupported' ) );
		self::assertFalse( $list_args['page']['validate_callback']( 0 ) );
		self::assertFalse( $list_args['per_page']['validate_callback']( 101 ) );
		self::assertFalse( $list_args['search']['validate_callback']( str_repeat( 'x', 101 ) ) );
		$error = ( new OrderService() )->orders( 1, 20, '', '', 'unsupported' );
		self::assertInstanceOf( WP_Error::class, $error );
		self::assertSame( 'staff_fulfillment_filter_unsupported', $error->code );
		self::assertSame( array(), $GLOBALS['airport_test_order_args'] );
		$GLOBALS['airport_test_order_query_error'] = true;
		$request = new class {
			public function get_param( $name ) { return array( 'page' => 1, 'per_page' => 20, 'search' => '', 'status' => '', 'fulfillment_status' => '' )[ $name ]; }
		};
		$error = $controller->orders( $request );
		self::assertInstanceOf( WP_Error::class, $error );
		self::assertSame( 'staff_orders_unavailable', $error->code );
		self::assertSame( 'private, no-store', Plugin::private_staff_rest_response( $error, null, new class { public function get_route() { return '/airport-commerce/v1/staff/orders'; } } )->headers['Cache-Control'] );
		$GLOBALS['airport_test_order_query_error'] = false;
		$GLOBALS['airport_test_order_result'] = new WP_Error( 'private_database_detail' );
		self::assertSame( 'staff_orders_unavailable', $controller->orders( $request )->code );
	}

	public function test_non_order_types_are_not_returned() {
		$order = new WC_Order();
		$order->type = 'shop_order_refund';
		$result = ( new OrderService() )->order( $order );
		self::assertInstanceOf( WP_Error::class, $result );
		self::assertSame( 'staff_order_not_found', $result->code );
	}

	public function test_audit_events_store_only_scoped_identifiers() {
		self::assertTrue( ( new AuditLogger() )->record( 'product_saved', 'product', 91 ) );
		list( $table, $data ) = $GLOBALS['wpdb']->inserted;
		self::assertSame( 'wp_7_airport_commerce_audit', $table );
		self::assertSame( 7, $data['site_id'] );
		self::assertSame( 19, $data['actor_user_id'] );
		self::assertArrayNotHasKey( 'customer_email', $data );
		self::assertFalse( ( new AuditLogger() )->record( 'order updated', 'order', 91 ) );
		self::assertFalse( ( new AuditLogger() )->record( 'customer_email_jane', 'product', 91 ) );
	}

	public function test_requirements_detect_missing_woocommerce() {
		self::assertSame( array(), Requirements::errors() );
		self::assertFalse( Requirements::woocommerce_available() );
	}

	public function test_activation_is_safe_without_woocommerce() {
		Plugin::activate();
		self::assertSame( '0.2.0', $GLOBALS['airport_test_options']['airport_commerce_version'] );
		self::assertFalse( Requirements::woocommerce_available() );
	}

	public function test_network_activation_schedules_rewrite_refresh_for_each_site() {
		$GLOBALS['airport_test_is_multisite'] = true;
		$GLOBALS['airport_test_site_ids'] = array( 7, 8 );

		Plugin::activate( true );

		self::assertTrue( $GLOBALS['airport_test_site_options'][7]['airport_commerce_rewrite_flush_pending'] );
		self::assertTrue( $GLOBALS['airport_test_site_options'][8]['airport_commerce_rewrite_flush_pending'] );
		self::assertSame( array(), $GLOBALS['airport_test_flushes'] );
		self::assertSame( 7, $GLOBALS['airport_test_site_id'] );
	}

	public function test_new_site_flushes_rewrites_once_after_registering_route() {
		$GLOBALS['airport_test_is_multisite'] = true;
		Plugin::initialize_site( (object) array( 'blog_id' => 8 ) );

		self::assertTrue( $GLOBALS['airport_test_site_options'][8]['airport_commerce_rewrite_flush_pending'] );
		self::assertSame( 7, $GLOBALS['airport_test_site_id'] );

		$GLOBALS['airport_test_site_id'] = 8;
		Plugin::register_routes();
		Plugin::register_routes();

		self::assertSame( array( array( 8, false, true ) ), $GLOBALS['airport_test_flushes'] );
		self::assertFalse( get_option( 'airport_commerce_rewrite_flush_pending', false ) );
	}

	public function test_schema_version_advances_only_after_table_creation() {
		Schema::maybe_upgrade();
		self::assertSame( '1', $GLOBALS['airport_test_options']['airport_commerce_db_version'] );
		self::assertContains( 'site_id', $GLOBALS['wpdb']->columns );
	}

	public function test_schema_failure_leaves_version_ready_for_retry() {
		$GLOBALS['airport_test_dbdelta_succeeds'] = false;

		Schema::maybe_upgrade();

		self::assertArrayNotHasKey( 'airport_commerce_db_version', $GLOBALS['airport_test_options'] );
	}
}
