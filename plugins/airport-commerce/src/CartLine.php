<?php
namespace AirportCommerce;

final class CartLine {
	public function __construct( public readonly int $airport_site_id, public readonly string $type, public readonly string $reference, public readonly int $quantity, public readonly CartPriceSnapshot $price, public readonly ?string $hold_reference = null, public readonly ?\DateTimeImmutable $hold_expires_at = null ) {
		if ( $airport_site_id < 1 || ! in_array( $type, array( 'product', 'shuttle', 'lounge' ), true ) || '' === trim( $reference ) || $quantity < 1 ) {
			throw new \InvalidArgumentException( 'Invalid cart line.' );
		}
		if ( 'product' !== $type && ( null === $hold_reference || '' === trim( $hold_reference ) || null === $hold_expires_at ) ) {
			throw new \InvalidArgumentException( 'Service cart lines require a booking hold.' );
		}
	}
}
