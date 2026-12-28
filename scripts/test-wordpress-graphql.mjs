import { requiredPluginVersions } from './graphql-schema.mjs';

let versions;
try {
	versions = requiredPluginVersions(process.env);
} catch (error) {
	console.error(`OPS-005 BLOCKED: ${error.message}`);
	process.exitCode = 2;
}

if (versions) {
	process.env.OPS005_GRAPHQL_SCHEMA_VERIFY = '1';
	await import('./test-wordpress-integration.mjs');
}
