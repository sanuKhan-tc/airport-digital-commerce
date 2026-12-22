<?php
namespace AirportCommerce\REST;

use AirportCommerce\CatalogService;

final class CatalogController {
	private $catalog;

	public function __construct( ?CatalogService $catalog = null ) {
		$this->catalog = null === $catalog ? new CatalogService() : $catalog;
	}

	public function register() {
		$permission = static function () {
			return self::can_manage_catalog();
		};
		register_rest_route(
			'airport-commerce/v1',
			'/staff/catalog/products',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'permission_callback' => $permission,
				'callback'            => array( $this, 'products' ),
				'args'                => array(
					'page'        => array(
						'default'           => 1,
						'sanitize_callback' => 'absint',
						'validate_callback' => static function ( $value ) {
							return self::is_bounded_integer( $value, 1, 10000 );
						},
					),
					'per_page'    => array(
						'default'           => 20,
						'sanitize_callback' => 'absint',
						'validate_callback' => static function ( $value ) {
							return self::is_bounded_integer( $value, 1, 100 );
						},
					),
					'search'      => array(
						'default'           => '',
						'sanitize_callback' => 'sanitize_text_field',
						'validate_callback' => static function ( $value ) {
							return is_string( $value ) && strlen( $value ) <= 100;
						},
					),
					'category_id' => array(
						'default'           => 0,
						'sanitize_callback' => 'absint',
						'validate_callback' => static function ( $value ) {
							return self::is_bounded_integer( $value, 0, 2147483647 );
						},
					),
				),
			)
		);
		register_rest_route(
			'airport-commerce/v1',
			'/staff/catalog/products/(?P<product_id>\\d+)',
			array(
				'methods'             => \WP_REST_Server::READABLE,
				'permission_callback' => static function ( $request ) {
					$product_id = absint( $request->get_param( 'product_id' ) );
					return current_user_can( 'manage_airport_staff' ) && $product_id > 0 && current_user_can( 'edit_post', $product_id );
				},
				'callback'            => array( $this, 'product' ),
				'args'                => array( 'product_id' => array( 'sanitize_callback' => 'absint' ) ),
			)
		);
		foreach ( array(
			'categories' => 'product_cat',
			'brands'     => CatalogService::BRAND_TAXONOMY,
		) as $route => $taxonomy ) {
			register_rest_route(
				'airport-commerce/v1',
				'/staff/catalog/' . $route,
				array(
					'methods'             => \WP_REST_Server::READABLE,
					'permission_callback' => $permission,
					'callback'            => function () use ( $taxonomy ) {
						if ( ! taxonomy_exists( $taxonomy ) ) {
							return $this->response( array() );
						}
						$terms = get_terms(
							array(
								'taxonomy'   => $taxonomy,
								'hide_empty' => false,
							)
						);
						if ( is_wp_error( $terms ) ) {
							return new \WP_Error( 'catalog_terms_unavailable', __( 'Catalog terms are temporarily unavailable.', 'airport-commerce' ), array( 'status' => 500 ) );
						}
						return $this->response(
							array_map(
								static function ( $term ) {
									return array(
										'id'   => (int) $term->term_id,
										'name' => (string) $term->name,
										'slug' => (string) $term->slug,
									);
								},
								$terms
							)
						);
					},
				)
			);
		}
	}

	public function products( $request ) {
		$result = $this->catalog->products( (int) $request->get_param( 'page' ), (int) $request->get_param( 'per_page' ), (string) $request->get_param( 'search' ), (int) $request->get_param( 'category_id' ) );
		return $this->response( $result );
	}

	public function product( $request ) {
		$product = wc_get_product( (int) $request->get_param( 'product_id' ) );
		$result  = $this->catalog->product( $product );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		return $this->response( $result );
	}

	private function response( $data ) {
		$response = rest_ensure_response( $data );
		$response->header( 'Cache-Control', 'private, no-store' );
		return $response;
	}

	private static function is_bounded_integer( $value, $minimum, $maximum ) {
		return ( is_string( $value ) || is_int( $value ) ) && preg_match( '/^(0|[1-9][0-9]*)$/', (string) $value ) && (int) $value >= $minimum && (int) $value <= $maximum;
	}

	private static function can_manage_catalog() {
		return current_user_can( 'manage_airport_staff' ) && current_user_can( 'edit_products' );
	}
}
