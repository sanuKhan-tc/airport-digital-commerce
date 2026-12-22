<?php
defined( 'ABSPATH' ) || exit;

function airport_commerce_register_staff_route() {
    add_rewrite_rule( '^app/staff(?:/.*)?/?$', 'index.php?airport_staff_app=1', 'top' );
}

function airport_commerce_render_staff() {
    if ( '1' !== (string) get_query_var( 'airport_staff_app' ) ) {
        return;
    }

    nocache_headers();
    if ( ! is_user_logged_in() ) {
        auth_redirect();
        exit;
    }
    if ( ! current_user_can( 'manage_airport_staff' ) ) {
        wp_die( esc_html__( 'Staff access required.', 'airport-commerce' ), '', array( 'response' => 403 ) );
    }

    $index = dirname( __DIR__ ) . '/admin/browser/index.html';
    if ( ! is_readable( $index ) ) {
        wp_die( esc_html__( 'Staff application is not deployed.', 'airport-commerce' ), '', array( 'response' => 503 ) );
    }
    $html = file_get_contents( $index );
    if ( false === $html ) {
        wp_die( esc_html__( 'Staff application is unavailable.', 'airport-commerce' ), '', array( 'response' => 503 ) );
    }

    $assets = plugins_url( 'admin/browser', dirname( __DIR__ ) . '/airport-commerce.php' );
    $base = home_url( '/app/staff/' );
    $html = str_replace( '__AIRPORT_ADMIN_ASSETS__', esc_url( $assets ), $html );
    $html = str_replace( '<base href="/app/staff/">', '<base href="' . esc_url( $base ) . '">', $html );
    $attributes = ' data-session-url="' . esc_url( rest_url( 'airport-commerce/v1/staff/me' ) ) .
        '" data-rest-nonce="' . esc_attr( wp_create_nonce( 'wp_rest' ) ) . '"';
    $html = str_replace( '<airport-admin>', '<airport-admin' . $attributes . '>', $html );

    header( 'Cache-Control: private, no-store', true );
    header( 'Content-Type: text/html; charset=UTF-8' );
    header( 'X-Robots-Tag: noindex, nofollow', true );
    echo $html; // Trusted build artifact, with server-generated values escaped above.
    exit;
}

function airport_commerce_register_rest() {
    register_rest_route( 'airport-commerce/v1', '/staff/me', array(
        'methods'             => WP_REST_Server::READABLE,
        'permission_callback' => static function () {
            return current_user_can( 'manage_airport_staff' );
        },
        'callback'           => static function () {
            $user = wp_get_current_user();
            $response = rest_ensure_response( array(
                'id' => $user->ID,
                'displayName' => $user->display_name,
            ) );
            $response->header( 'Cache-Control', 'private, no-store' );
            return $response;
        },
    ) );
}
