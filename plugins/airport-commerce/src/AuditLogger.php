<?php
namespace AirportCommerce;

final class AuditLogger {
	const ALLOWED_EVENTS = array( 'product_metadata_updated' );

	public function record( $event, $object_type = '', $object_id = 0 ) {
		if ( ! is_string( $event ) || ! in_array( $event, self::ALLOWED_EVENTS, true ) || 'product' !== $object_type ) {
			return false;
		}
		if ( ! is_int( $object_id ) || $object_id < 0 ) {
			return false;
		}

		global $wpdb;
		return false !== $wpdb->insert(
			$wpdb->prefix . 'airport_commerce_audit',
			array(
				'site_id'       => (int) get_current_blog_id(),
				'actor_user_id' => get_current_user_id(),
				'event'         => (string) $event,
				'object_type'   => (string) $object_type,
				'object_id'     => (int) $object_id,
				'occurred_at'   => gmdate( 'Y-m-d H:i:s' ),
			),
			array( '%d', '%d', '%s', '%s', '%d', '%s' )
		);
	}
}
