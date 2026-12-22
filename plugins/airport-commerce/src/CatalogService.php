<?php
namespace AirportCommerce;

final class CatalogService {
	const BRAND_TAXONOMY = 'product_brand';

	public function products( $page, $per_page, $search = '', $category_id = 0 ) {
		$args = array(
			'limit'    => $per_page,
			'page'     => $page,
			'offset'   => ( $page - 1 ) * $per_page,
			'orderby'  => 'ID',
			'order'    => 'ASC',
			'paginate' => true,
			'return'   => 'objects',
		);
		if ( '' !== $search ) {
			$args['search'] = $search;
		}
		if ( $category_id > 0 ) {
			$args['category'] = array( (string) $category_id );
		}

		$result   = wc_get_products( $args );
		$products = isset( $result->products ) && is_array( $result->products ) ? $result->products : array();
		return array(
			'items'      => array_map( array( $this, 'product' ), $products ),
			'page'       => $page,
			'perPage'    => $per_page,
			'total'      => isset( $result->total ) ? (int) $result->total : count( $products ),
			'totalPages' => isset( $result->max_num_pages ) ? (int) $result->max_num_pages : 1,
		);
	}

	public function product( $product ) {
		if ( ! is_a( $product, 'WC_Product' ) || $product->get_id() < 1 ) {
			return new \WP_Error( 'catalog_product_not_found', 'Product not found.', array( 'status' => 404 ) );
		}

		$site_id    = (int) get_current_blog_id();
		$variations = array();
		if ( $product->is_type( 'variable' ) ) {
			foreach ( $product->get_children() as $variation_id ) {
				$variation = wc_get_product( $variation_id );
				if ( is_a( $variation, 'WC_Product_Variation' ) ) {
					$variations[] = $this->variation( $variation );
				}
			}
		}

		return array(
			'id'            => (int) $product->get_id(),
			'type'          => (string) $product->get_type(),
			'name'          => (string) $product->get_name(),
			'sku'           => (string) $product->get_sku(),
			'airportSiteId' => $site_id,
			'categories'    => $this->terms( $product->get_id(), 'product_cat' ),
			'brands'        => taxonomy_exists( self::BRAND_TAXONOMY ) ? $this->terms( $product->get_id(), self::BRAND_TAXONOMY ) : array(),
			'price'         => $this->price( $product ),
			'inventory'     => $this->inventory( $product ),
			'variations'    => $variations,
		);
	}

	public function terms( $object_id, $taxonomy ) {
		if ( ! taxonomy_exists( $taxonomy ) ) {
			return array();
		}
		$terms = get_the_terms( $object_id, $taxonomy );
		if ( ! is_array( $terms ) ) {
			return array();
		}

		return array_map(
			static function ( $term ) {
				return array(
					'id'   => (int) $term->term_id,
					'name' => (string) $term->name,
					'slug' => (string) $term->slug,
				);
			},
			$terms
		);
	}

	public function price( $product ) {
		return array(
			'currency' => (string) get_woocommerce_currency(),
			'current'  => (string) $product->get_price(),
			'regular'  => (string) $product->get_regular_price(),
			'sale'     => (string) $product->get_sale_price(),
		);
	}

	public function inventory( $product ) {
		$quantity = $product->get_stock_quantity();
		return array(
			'status'      => (string) $product->get_stock_status(),
			'quantity'    => null === $quantity ? null : (float) $quantity,
			'managed'     => (bool) $product->managing_stock(),
			'backorders'  => (string) $product->get_backorders(),
			'purchasable' => (bool) $product->is_purchasable(),
		);
	}

	private function variation( $variation ) {
		return array(
			'id'         => (int) $variation->get_id(),
			'attributes' => (array) $variation->get_attributes(),
			'sku'        => (string) $variation->get_sku(),
			'price'      => $this->price( $variation ),
			'inventory'  => $this->inventory( $variation ),
		);
	}
}
