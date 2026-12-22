# ADR 0003 — WordPress plugin foundation

Status: Accepted for the WP-001 foundation

Use Composer PSR-4 autoloading for namespaced plugin modules. Keep the production plugin dependency-free and generate its optimized autoloader during release packaging. Check PHP, WordPress and WooCommerce availability before registering dependent functionality. Product features fail closed when WooCommerce is unavailable.

Store audit records in a custom table using the active child site's `$wpdb->prefix`. Version the table with a site-local schema option and `dbDelta`. Audit fields are limited to site ID, actor ID, event key, object type, object ID and UTC timestamp. Do not write free-form payloads or customer contact fields. Retention and audit-reader permissions require a separate approved policy.

Save product metadata through WooCommerce CRUD methods. Set airport association from the active site, and validate optional owner and pickup references server-side. Treat pickup keys as references only until an approved airport location registry exists. Do not add alcohol eligibility policy or shuttle reservation behavior to product metadata.

Activation grants `manage_airport_staff` to administrators on each activated site and prepares that site's schema. Deactivation flushes rewrite rules and preserves capabilities and audit records. No destructive uninstall behavior is defined.
