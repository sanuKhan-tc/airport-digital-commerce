<?php
namespace AirportCommerce;

interface CheckoutIdempotencyStore {
	/** Claim atomically by airport, server-derived scope, operation and key; compare request fingerprints on reuse. */
	public function claim( int $airport_site_id, string $scope_reference, string $operation, string $idempotency_key, string $request_fingerprint, \DateTimeImmutable $now ): CheckoutIdempotencyDecision;

	/** Persist a safe outcome reference for same-request replay; never store credentials or raw customer data. */
	public function complete( int $airport_site_id, string $scope_reference, string $operation, string $idempotency_key, string $request_fingerprint, string $outcome_reference, \DateTimeImmutable $completed_at ): void;

	/** Release an uncompleted claim only when the caller knows no external side effect occurred. */
	public function release( int $airport_site_id, string $scope_reference, string $operation, string $idempotency_key, string $request_fingerprint ): void;
}
