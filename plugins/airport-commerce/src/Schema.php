<?php
namespace AirportCommerce;

final class Schema {
	const VERSION = '1';

	public static function maybe_upgrade() {
		$current = (string) get_option( 'airport_commerce_db_version', '0' );
		if ( version_compare( $current, self::VERSION, '>=' ) ) {
			return;
		}

		global $wpdb;
		$table = $wpdb->prefix . 'airport_commerce_audit';
		require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		$charset_collate = $wpdb->get_charset_collate();
		$sql             = "CREATE TABLE {$table} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			site_id bigint(20) unsigned NOT NULL,
			actor_user_id bigint(20) unsigned NOT NULL DEFAULT 0,
			event varchar(64) NOT NULL,
			object_type varchar(64) NOT NULL DEFAULT '',
			object_id bigint(20) unsigned NOT NULL DEFAULT 0,
			occurred_at datetime NOT NULL,
			PRIMARY KEY  (id),
			KEY site_event_time (site_id,event,occurred_at),
			KEY object_lookup (object_type,object_id)
		) {$charset_collate};";
		dbDelta( $sql );
		$columns          = $wpdb->get_col( $wpdb->prepare( 'SHOW COLUMNS FROM %i', $table ), 0 );
		$required_columns = array( 'id', 'site_id', 'actor_user_id', 'event', 'object_type', 'object_id', 'occurred_at' );
		if ( ! is_array( $columns ) || array_diff( $required_columns, $columns ) ) {
			return;
		}
		update_option( 'airport_commerce_db_version', self::VERSION, false );
	}
}
