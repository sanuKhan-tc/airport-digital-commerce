<?php
namespace AirportCommerce;

final class BookingAvailabilitySnapshot {
	public function __construct( public readonly int $airport_site_id, public readonly string $service_type, public readonly string $service_ref, public readonly \DateTimeImmutable $starts_at, public readonly \DateTimeImmutable $expires_at, public readonly BookingPriceSnapshot $price ) {
		if ( $airport_site_id < 1 || ! in_array( $service_type, array( 'shuttle', 'lounge' ), true ) || '' === trim( $service_ref ) || $expires_at <= $price->quoted_at ) {
			throw new \InvalidArgumentException( 'Invalid airport booking availability snapshot.' );
		}
	}
}
