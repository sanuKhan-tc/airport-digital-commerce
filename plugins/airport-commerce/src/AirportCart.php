<?php
namespace AirportCommerce;

final class AirportCart {
	public function __construct( public readonly int $airport_site_id, public readonly string $currency, public readonly array $lines = array(), ?\DateTimeImmutable $now = null ) {
		if ( $airport_site_id < 1 || ! preg_match( '/^[A-Z]{3}$/', $currency ) ) {
			throw new \InvalidArgumentException( 'Invalid airport cart scope.' );
		}
		$now = $now ?? new \DateTimeImmutable();
		foreach ( $lines as $line ) {
			$this->assert_line( $line, $now );
		}
	}

	public function with_line( CartLine $line, \DateTimeImmutable $now ) {
		$this->assert_line( $line, $now );
		return new self( $this->airport_site_id, $this->currency, array_merge( $this->lines, array( $line ) ), $now );
	}

	private function assert_line( $line, \DateTimeImmutable $now ) {
		if ( ! $line instanceof CartLine || $line->airport_site_id !== $this->airport_site_id ) {
			throw new \InvalidArgumentException( 'Cart line belongs to a different airport.' );
		}
		if ( $line->price->currency !== $this->currency ) {
			throw new \InvalidArgumentException( 'Cart line currency does not match cart currency.' );
		}
		if ( null !== $line->hold_expires_at && $line->hold_expires_at <= $now ) {
			throw new \InvalidArgumentException( 'Booking hold has expired.' );
		}
	}
}
