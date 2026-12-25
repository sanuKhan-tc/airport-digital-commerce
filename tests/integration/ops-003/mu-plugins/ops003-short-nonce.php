<?php
/**
 * Test-only nonce lifetime override for the isolated OPS-003 environment.
 */
add_filter(
	'nonce_life',
	static function ( $seconds ) {
		return isset( $_GET['ops003_short_nonce'] ) && current_user_can( 'manage_airport_staff' ) ? 4 : $seconds;
	}
);
