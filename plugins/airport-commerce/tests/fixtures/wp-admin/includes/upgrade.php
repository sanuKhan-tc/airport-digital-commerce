<?php
function dbDelta( $sql ) {
	if ( $GLOBALS['airport_test_dbdelta_succeeds'] ) {
		$GLOBALS['wpdb']->columns = array( 'id', 'site_id', 'actor_user_id', 'event', 'object_type', 'object_id', 'occurred_at' );
	}
	return array();
}
