<?php
namespace AirportCommerce;

interface PaymentReconciliationPort {
	/** Record normalized provider evidence only after provider authentication and event verification. */
	public function record( VerifiedPaymentObservation $observation ): void;
}
