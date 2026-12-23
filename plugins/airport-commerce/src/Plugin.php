<?php
namespace AirportCommerce;

use AirportCommerce\REST\StaffController;
use AirportCommerce\REST\CatalogController;
use AirportCommerce\REST\OrderController;

final class Plugin {
	public static function boot() {
		add_action( 'plugins_loaded', array( __CLASS__, 'load' ) );
		add_action( 'wp_initialize_site', array( __CLASS__, 'initialize_site' ) );
	}

	public static function load() {
		$errors = Requirements::errors();
		if ( $errors ) {
			add_action(
				'admin_notices',
				static function () use ( $errors ) {
					if ( current_user_can( 'activate_plugins' ) ) {
						echo '<div class="notice notice-error"><p>' . esc_html( implode( ' ', $errors ) ) . '</p></div>';
					}
				}
			);
			return;
		}

		add_action( 'init', array( __CLASS__, 'register_routes' ) );
		add_filter( 'rest_post_dispatch', array( __CLASS__, 'private_staff_rest_response' ), 10, 3 );
		add_filter(
			'query_vars',
			static function ( $vars ) {
				$vars[] = 'airport_staff_app';
				return $vars;
			}
		);
		add_action( 'template_redirect', 'airport_commerce_render_staff', 0 );
		add_action( 'rest_api_init', array( new StaffController(), 'register' ) );
		add_action( 'admin_notices', array( __CLASS__, 'woocommerce_notice' ) );

		Schema::maybe_upgrade();
		update_option( 'airport_commerce_version', AIRPORT_COMMERCE_VERSION, false );

		if ( Requirements::woocommerce_available() ) {
			( new ProductMetadata() )->register();
			add_action( 'rest_api_init', array( new CatalogController(), 'register' ) );
			add_action( 'rest_api_init', array( new OrderController(), 'register' ) );
		}
	}

	public static function activate( $network_wide = false ) {
		$errors = Requirements::errors();
		if ( $errors ) {
			wp_die( esc_html( implode( ' ', $errors ) ), esc_html__( 'Airport Commerce requirements', 'airport-commerce' ), array( 'response' => 500 ) );
		}
		$site_ids = $network_wide && is_multisite()
			? get_sites(
				array(
					'fields' => 'ids',
					'number' => 0,
				)
			)
			: array( get_current_blog_id() );
		foreach ( $site_ids as $site_id ) {
			if ( is_multisite() ) {
				switch_to_blog( (int) $site_id );
			}
			try {
				self::prepare_site();
			} finally {
				if ( is_multisite() ) {
					restore_current_blog();
				}
			}
		}
	}

	public static function register_routes() {
		airport_commerce_register_staff_route();
		if ( get_option( 'airport_commerce_rewrite_flush_pending', false ) ) {
			flush_rewrite_rules( false );
			delete_option( 'airport_commerce_rewrite_flush_pending' );
		}
	}

	public static function initialize_site( $site ) {
		if ( ! is_multisite() || empty( $site->blog_id ) ) {
			return;
		}
		switch_to_blog( (int) $site->blog_id );
		try {
			self::prepare_site();
		} finally {
			restore_current_blog();
		}
	}

	public static function deactivate() {
		flush_rewrite_rules();
	}

	public static function private_staff_rest_response( $response, $server, $request ) {
		if ( 0 !== stripos( $request->get_route(), '/airport-commerce/v1/staff/' ) ) {
			return $response;
		}
		if ( is_wp_error( $response ) ) {
			$response = rest_convert_error_to_response( $response );
		}
		$response->header( 'Cache-Control', 'private, no-store' );
		return $response;
	}

	public static function woocommerce_notice() {
		if ( current_user_can( 'activate_plugins' ) && ! Requirements::woocommerce_available() ) {
			echo '<div class="notice notice-error"><p>' . esc_html__( 'Airport Commerce product features are disabled because WooCommerce is inactive.', 'airport-commerce' ) . '</p></div>';
		}
	}

	private static function prepare_site() {
		$role = get_role( 'administrator' );
		if ( $role ) {
			$role->add_cap( 'manage_airport_staff' );
		}
		Schema::maybe_upgrade();
		update_option( 'airport_commerce_version', AIRPORT_COMMERCE_VERSION, false );
		update_option( 'airport_commerce_rewrite_flush_pending', true, false );
	}
}
