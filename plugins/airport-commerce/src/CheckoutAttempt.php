<?php
namespace AirportCommerce;

final class CheckoutAttempt {
	public function __construct( public readonly int $airport_site_id, public readonly AirportCart $cart, public readonly string $idempotency_key, \DateTimeImmutable $now ) {
		if ( $airport_site_id < 1 || $cart->airport_site_id !== $airport_site_id ) {
			throw new \InvalidArgumentException( 'Checkout cart belongs to a different airport.' );
		}
		if ( empty( $cart->lines ) ) {
			throw new \InvalidArgumentException( 'Checkout cart must contain at least one line.' );
		}
		if ( ! preg_match( '/^[A-Za-z0-9._~-]{16,128}$/', $idempotency_key ) ) {
			throw new \InvalidArgumentException( 'Invalid checkout idempotency key.' );
		}
		new AirportCart( $cart->airport_site_id, $cart->currency, $cart->lines, $now );
	}
}
