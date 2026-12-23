<?php
namespace AirportCommerce;

final class VerifiedPaymentObservation {
	public function __construct( public readonly int $airport_site_id, public readonly string $order_reference, public readonly string $transaction_reference, public readonly string $amount, public readonly string $currency, public readonly \DateTimeImmutable $observed_at ) {
		new CartPriceSnapshot( $amount, $currency, $observed_at );
		if ( $airport_site_id < 1 || '' === trim( $order_reference ) || '' === trim( $transaction_reference ) ) {
			throw new \InvalidArgumentException( 'Invalid verified payment observation.' );
		}
	}
}
