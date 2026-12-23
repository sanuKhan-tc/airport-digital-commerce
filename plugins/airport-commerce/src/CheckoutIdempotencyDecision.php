<?php
namespace AirportCommerce;

final class CheckoutIdempotencyDecision {
	public const CLAIMED     = 'claimed';
	public const IN_PROGRESS = 'in_progress';
	public const REPLAY      = 'replay';
	public const CONFLICT    = 'conflict';

	public function __construct( public readonly string $status, public readonly ?string $outcome_reference = null ) {
		if ( ! in_array( $status, array( self::CLAIMED, self::IN_PROGRESS, self::REPLAY, self::CONFLICT ), true ) || ( self::REPLAY === $status ) !== ( null !== $outcome_reference ) ) {
			throw new \InvalidArgumentException( 'Invalid checkout idempotency decision.' );
		}
	}
}
