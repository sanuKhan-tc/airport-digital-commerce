<?php
namespace AirportCommerce;

final class ProductMetadata {
	const OWNER_META  = '_airport_operational_owner';
	const PICKUP_META = '_airport_pickup_location_id';
	const SITE_META   = '_airport_site_id';

	private $audit_logger;

	public function __construct( ?AuditLogger $audit_logger = null ) {
		$this->audit_logger = null === $audit_logger ? new AuditLogger() : $audit_logger;
	}

	public function register() {
		add_action( 'woocommerce_product_options_general_product_data', array( $this, 'fields' ) );
		add_action( 'woocommerce_admin_process_product_object', array( $this, 'save' ) );
		add_action( 'woocommerce_new_product', array( $this, 'after_save' ), 10, 2 );
		add_action( 'woocommerce_update_product', array( $this, 'after_save' ), 10, 2 );
	}

	public function fields() {
		wp_nonce_field( 'airport_commerce_product_metadata', 'airport_commerce_product_metadata_nonce' );
		woocommerce_wp_text_input(
			array(
				'id'          => self::OWNER_META,
				'label'       => __( 'Operational owner', 'airport-commerce' ),
				'description' => __( 'Short operational team or owner reference.', 'airport-commerce' ),
				'desc_tip'    => true,
				'maxlength'   => 100,
			)
		);
		woocommerce_wp_text_input(
			array(
				'id'          => self::PICKUP_META,
				'label'       => __( 'Pickup location reference', 'airport-commerce' ),
				'description' => __( 'Airport-local pickup location key.', 'airport-commerce' ),
				'desc_tip'    => true,
				'maxlength'   => 64,
			)
		);
	}

	public function save( $product ) {
		if ( ! is_a( $product, 'WC_Product' ) ) {
			return;
		}
		$product_id = $product->get_id();
		$capability = $product_id > 0 ? 'edit_post' : 'edit_products';
		if ( ! current_user_can( $capability, $product_id ) ) {
			return;
		}
		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- Verify the extracted nonce immediately below.
		$nonce = isset( $_POST['airport_commerce_product_metadata_nonce'] ) ? wp_unslash( $_POST['airport_commerce_product_metadata_nonce'] ) : '';
		if ( ! is_string( $nonce ) || ! wp_verify_nonce( $nonce, 'airport_commerce_product_metadata' ) ) {
			return;
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- The nonce was verified above.
		$owner_raw = isset( $_POST[ self::OWNER_META ] ) ? wp_unslash( $_POST[ self::OWNER_META ] ) : null;
		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- The nonce was verified above.
		$pickup_raw = isset( $_POST[ self::PICKUP_META ] ) ? wp_unslash( $_POST[ self::PICKUP_META ] ) : null;
		$owner      = $this->posted_text( $owner_raw, 100 );
		$pickup     = $this->posted_key( $pickup_raw );
		if ( is_wp_error( $owner ) || is_wp_error( $pickup ) ) {
			wp_die( esc_html__( 'Product metadata is invalid. Check the owner and pickup location fields.', 'airport-commerce' ), '', array( 'response' => 400 ) );
		}

		$product->update_meta_data( self::SITE_META, (int) get_current_blog_id() );
		$this->set_or_delete( $product, self::OWNER_META, $owner );
		$this->set_or_delete( $product, self::PICKUP_META, $pickup );
	}

	public function after_save( $product_id, $product ) {
		$product_id = (int) $product_id;
		if ( ! is_a( $product, 'WC_Product' ) || $product_id < 1 || $product_id !== (int) $product->get_id() ) {
			return false;
		}

		$product->update_meta_data( self::SITE_META, (int) get_current_blog_id() );
		$product->save_meta_data();
		return $this->audit_logger->record( 'product_saved', 'product', $product_id );
	}

	private function posted_text( $raw, $maximum ) {
		if ( null === $raw ) {
			return '';
		}
		if ( ! is_string( $raw ) ) {
			return new \WP_Error( 'invalid_metadata', 'Invalid metadata.' );
		}
		$value = sanitize_text_field( $raw );
		return strlen( $value ) <= $maximum ? $value : new \WP_Error( 'invalid_metadata', 'Invalid metadata.' );
	}

	private function posted_key( $raw ) {
		if ( null === $raw || '' === $raw ) {
			return '';
		}
		if ( ! is_string( $raw ) || strlen( $raw ) > 64 || ! preg_match( '/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/', $raw ) ) {
			return new \WP_Error( 'invalid_metadata', 'Invalid metadata.' );
		}
		return sanitize_key( $raw );
	}

	private function set_or_delete( $product, $key, $value ) {
		if ( '' === $value ) {
			$product->delete_meta_data( $key );
			return;
		}
		$product->update_meta_data( $key, $value );
	}
}
