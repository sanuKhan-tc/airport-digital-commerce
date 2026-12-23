<?php
namespace AirportCommerce;

final class CheckoutTransition {
	/** Accept only server-resolved current prices; browser-supplied snapshots are not a valid source. */
	public function prepare( AirportCart $cart, int $trusted_airport_site_id, array $current_prices, string $idempotency_key, \DateTimeImmutable $now ): CheckoutAttempt {
		$attempt = new CheckoutAttempt( $trusted_airport_site_id, $cart, $idempotency_key, $now );
		$lines   = array_values( $cart->lines );
		$prices  = array_values( $current_prices );
		if ( count( $lines ) !== count( $prices ) ) {
			throw new \InvalidArgumentException( 'Checkout prices do not match cart lines.' );
		}
		foreach ( $lines as $index => $line ) {
			if ( ! ( $prices[ $index ] instanceof CartPriceSnapshot ) || $line->price->amount !== $prices[ $index ]->amount || $line->price->currency !== $prices[ $index ]->currency ) {
				throw new \InvalidArgumentException( 'Cart price changed or currency does not match.' );
			}
		}
		return $attempt;
	}

	public function fingerprint( AirportCart $cart ): string {
		$parts  = array();
		$append = static function ( $value ) use ( &$parts ) {
			$part    = null === $value ? 'N' : 'S' . (string) $value;
			$parts[] = strlen( $part ) . ':' . $part;
		};
		$append( $cart->airport_site_id );
		$append( $cart->currency );
		foreach ( $cart->lines as $line ) {
			foreach ( array( $line->type, $line->reference, $line->quantity, $line->price->amount, $line->price->currency, $line->price->quoted_at->format( 'Y-m-d\\TH:i:s.uP' ), $line->hold_reference, null === $line->hold_expires_at ? null : $line->hold_expires_at->format( 'Y-m-d\\TH:i:s.uP' ) ) as $value ) {
				$append( $value );
			}
		}
		return hash( 'sha256', implode( '', $parts ) );
	}
}
