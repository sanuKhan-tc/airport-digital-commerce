<?php
namespace AirportCommerce;

final class Requirements {
	public static function errors() {
		$errors = array();
		if ( PHP_VERSION_ID < 80100 ) {
			$errors[] = __( 'PHP 8.1 or later is required.', 'airport-commerce' );
		}
		if ( version_compare( get_bloginfo( 'version' ), '6.4', '<' ) ) {
			$errors[] = __( 'WordPress 6.4 or later is required.', 'airport-commerce' );
		}
		return $errors;
	}

	public static function woocommerce_available() {
		return class_exists( 'WooCommerce' ) && function_exists( 'wc_get_product' );
	}
}
