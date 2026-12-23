<?php
namespace AirportCommerce;

final class CartPriceSnapshot {
	public function __construct( public readonly string $amount, public readonly string $currency, public readonly \DateTimeImmutable $quoted_at ) {
		if ( ! preg_match( '/^[0-9]+(?:\.[0-9]+)?$/', $amount ) || ! preg_match( '/^[A-Z]{3}$/', $currency ) ) {
			throw new \InvalidArgumentException( 'Invalid server price snapshot.' );
		}
	}
}
