# ADR 0001 — Platform baseline

Status: Accepted for starter

Use a single repository for the customer storefront, Angular staff app and custom WordPress plugins. Deploy the storefront as a Node application and the plugin to WordPress on WP Engine. Build Angular assets into the plugin package.

Faust requires Pages Router and compatible Apollo Client 3. Angular provides the staff application shell. WordPress remains the staff identity boundary for the starter. A future identity decision can replace this through a reviewed ADR.

Consequences include coordinated plugin and frontend releases, explicit schema generation and separate hosting configuration. No WordPress core is committed.
