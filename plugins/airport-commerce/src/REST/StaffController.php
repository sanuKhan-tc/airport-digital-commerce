<?php
namespace AirportCommerce\REST;

final class StaffController {
	public function register() {
		register_rest_route(
			'airport-commerce/v1',
			'/staff/me',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'permission_callback' => static function () {
					return current_user_can( 'manage_airport_staff' );
				},
				'callback'            => static function () {
					$user = wp_get_current_user();
					$response = rest_ensure_response(
						array(
							'id'          => $user->ID,
							'displayName' => $user->display_name,
						)
					);
					$response->header( 'Cache-Control', 'private, no-store' );
					return $response;
				},
			)
		);
	}
}
