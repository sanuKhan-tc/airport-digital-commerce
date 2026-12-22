<?php
use AirportCommerce\AuditLogger;
use AirportCommerce\ProductMetadata;
use AirportCommerce\Plugin;
use AirportCommerce\Requirements;
use AirportCommerce\REST\StaffController;
use AirportCommerce\Schema;
use PHPUnit\Framework\TestCase;

final class FoundationTest extends TestCase {
	protected function setUp(): void {
		$_POST = array( 'airport_commerce_product_metadata_nonce' => 'valid-nonce' );
		$GLOBALS['airport_test_options'] = array();
		$GLOBALS['airport_test_dbdelta_succeeds'] = true;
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
