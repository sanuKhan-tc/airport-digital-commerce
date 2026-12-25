#!/usr/bin/env node
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import { introspectSchema, queryProductSkus, requiredPluginVersions } from './graphql-schema.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const composeFile = path.join(root, 'tests/integration/ops-003/compose.yaml');
const project = `airport-ops003-${process.pid}-${randomBytes(4).toString('hex')}`;
const port = process.env.OPS003_PORT || '8183';
const baseUrl = `http://localhost:${port}`;
const env = {
	...process.env,
	OPS003_PORT: port,
	OPS003_DB_PASSWORD: randomBytes(24).toString('hex'),
	OPS003_ADMIN_PASSWORD: randomBytes(24).toString('base64url'),
	OPS003_LIMITED_PASSWORD: randomBytes(24).toString('base64url'),
};
const failures = [];
const graphqlVersions = process.env.OPS005_GRAPHQL_SCHEMA_VERIFY === '1' ? requiredPluginVersions(process.env) : null;
let passed = 0;

function run(command, args, { capture = false, timeout = 180_000, extraEnv = {} } = {}) {
	return new Promise((resolve, reject) => {
		const child = spawn(command, args, { cwd: root, env: { ...env, ...extraEnv }, stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit', windowsHide: true });
		let stdout = '';
		let stderr = '';
		if (capture) {
			child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
			child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
		}
		const timer = setTimeout(() => {
			child.kill();
			reject(new Error(`${command} timed out after ${timeout}ms`));
		}, timeout);
		child.on('error', (error) => { clearTimeout(timer); reject(error); });
		child.on('close', (code) => {
			clearTimeout(timer);
			if (code !== 0) {
				reject(new Error(`${command} exited with status ${code}${stderr ? `: ${stderr.trim()}` : ''}`));
				return;
			}
			resolve(`${stdout}\n${stderr}`.trim());
		});
	});
}

function compose(...args) {
	return run('docker', ['compose', '--project-name', project, '--file', composeFile, ...args]);
}

function wp(...args) {
	return compose('run', '--rm', '--no-deps', '-T', 'cli', 'wp', '--allow-root', ...args);
}

function wpOutput(...args) {
	return run('docker', ['compose', '--project-name', project, '--file', composeFile, 'run', '--rm', '--no-deps', '-T', 'cli', 'wp', '--allow-root', ...args], { capture: true });
}

function siteWp(siteUrl, ...args) {
	return wp(`--url=${siteUrl}`, ...args);
}

function siteWpOutput(siteUrl, ...args) {
	return wpOutput(`--url=${siteUrl}`, ...args);
}

function cleanOutput(output) {
	return output.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !/^(Container|Network|Volume)\s/.test(line)).join('\n');
}

function lastLine(output) {
	return cleanOutput(output).split(/\r?\n/).map((line) => line.trim()).filter(Boolean).at(-1);
}

async function check(label, operation) {
	try {
		await operation();
		passed += 1;
		console.log(`PASS ${label}`);
	} catch (error) {
		failures.push(label);
		console.error(`FAIL ${label}: ${error.message}`);
	}
}

async function waitForWordPress() {
	const deadline = Date.now() + 90_000;
	while (Date.now() < deadline) {
		try {
			const response = await fetch(`${baseUrl}/wp-login.php`, { signal: AbortSignal.timeout(3000) });
			if (response.ok) return;
		} catch {}
		await new Promise((resolve) => setTimeout(resolve, 1000));
	}
	throw new Error('WordPress did not become healthy on the loopback test port.');
}


async function nonceFor(siteUrl, cookie, userId, short = false) {
	const shortFilter = short ? 'add_filter("nonce_life", static fn() => 4);' : '';
	const loggedInCookie = cookie.split('; ').find((part) => part.startsWith('wordpress_logged_in_'))?.slice('wordpress_logged_in_'.length).split('=')[1];
	assert.ok(loggedInCookie, 'Seeded WordPress login cookie was not found');
	const nonceArgs = ['compose', '--project-name', project, '--file', composeFile, 'run', '--rm', '--no-deps', '-T', 'cli', 'wp', '--allow-root', `--url=${siteUrl}`, 'eval', `$_COOKIE[LOGGED_IN_COOKIE] = getenv("OPS003_NONCE_COOKIE"); wp_set_current_user(${userId}); ${shortFilter} echo wp_create_nonce("wp_rest");`];
	const nonce = lastLine(await run('docker', nonceArgs, { capture: true, extraEnv: { OPS003_NONCE_COOKIE: loggedInCookie } }));
	assert.match(nonce, /^[a-f0-9]+$/i, 'WordPress core did not return a REST nonce');
	return nonce;
}

async function rest(siteUrl, endpoint, cookie = '', nonce = '') {
	const headers = {};
	if (cookie) headers.Cookie = cookie;
	if (nonce) headers['X-WP-Nonce'] = nonce;
	const response = await fetch(`${siteUrl}/wp-json/airport-commerce/v1/${endpoint}`, { headers, redirect: 'manual' });
	const body = await response.json();
	return { response, body };
}

function assertPrivate(response) {
	const value = response.headers.get('cache-control') ?? '';
	assert.match(value, /private/i);
	assert.match(value, /no-store/i);
}

function parseSeed(output) {
	const json = cleanOutput(output).split(/\r?\n/).filter((line) => line.startsWith('{')).at(-1);
	assert.ok(json, 'Synthetic fixture command did not return a JSON result');
	return JSON.parse(json);
}

try {
	await compose('up', '--detach', '--wait', 'database', 'wordpress');
	await waitForWordPress();
	await wp(
		'core', 'multisite-install',
		`--url=${baseUrl}`,
		'--title=OPS-003 Disposable Airport Test',
		'--admin_user=ops003-admin',
		`--admin_password=${env.OPS003_ADMIN_PASSWORD}`,
		'--admin_email=ops003-admin@example.invalid',
		'--skip-email',
	);
	await wp('plugin', 'install', 'woocommerce', '--version=11.4.1', '--activate-network');
	if (graphqlVersions) {
		for (const [slug, version] of [
			['wp-graphql', graphqlVersions.wpgraphql],
			['faustwp', graphqlVersions.faustwp],
			['wp-graphql-woocommerce', graphqlVersions.woographql],
		]) {
			await wp('plugin', 'install', slug, `--version=${version}`, '--activate-network');
			const installedVersion = lastLine(await siteWpOutput(baseUrl, 'plugin', 'get', slug, '--field=version'));
			assert.equal(installedVersion, version, `${slug} installed version`);
		}
		console.log(`INFO OPS-005 plugin versions: WPGraphQL ${graphqlVersions.wpgraphql}, FaustWP ${graphqlVersions.faustwp}, WooGraphQL ${graphqlVersions.woographql}`);
	}
	const availablePlugins = cleanOutput(await siteWpOutput(baseUrl, 'plugin', 'list', '--field=name'));
	console.log(`INFO available plugin slugs: ${availablePlugins.replace(/\r?\n/g, ', ')}`);
	await siteWp(baseUrl, 'eval', 'require_once ABSPATH . "wp-admin/includes/plugin.php"; $result = activate_plugin("airport-commerce/airport-commerce.php", "", true); if (is_wp_error($result)) { WP_CLI::error($result->get_error_message()); }');
	const activeNetworkPlugins = cleanOutput(await siteWpOutput(baseUrl, 'eval', 'echo implode("\\n", array_keys((array) get_site_option("active_sitewide_plugins", array())));'));
	assert.match(activeNetworkPlugins, /airport-commerce\/airport-commerce\.php/, 'Airport Commerce should be network active before child-site creation');
	await wp('site', 'create', '--slug=airport-test', '--title=OPS-003 Synthetic Airport', '--email=ops003-admin@example.invalid');
	const childIds = (await siteWpOutput(baseUrl, 'site', 'list', '--field=blog_id')).split(/\r?\n/).map((line) => line.trim()).filter((line) => /^\d+$/.test(line)).map(Number);
	const childId = childIds.at(-1);
	assert.ok(childId > 1, 'Child site should be provisioned');
	const childUrl = `${baseUrl}/airport-test`;
	await check('new child site provisions rewrite state and /app/staff/ route', async () => {
		const pending = lastLine(await siteWpOutput(baseUrl, 'eval', `echo get_blog_option(${childId}, "airport_commerce_rewrite_flush_pending", false) ? "1" : "0";`));
		console.log(`INFO child-site rewrite refresh pending before first request: ${pending}`);
		const response = await fetch(`${childUrl}/app/staff/`, { redirect: 'manual' });
		assert.equal(response.status, 302);
		assert.match(response.headers.get('location') ?? '', /wp-login\.php/);
		const after = lastLine(await siteWpOutput(childUrl, 'eval', 'echo get_option("airport_commerce_rewrite_flush_pending", false) ? "1" : "0";'));
		assert.equal(after, '0');
		const hasRule = lastLine(await siteWpOutput(childUrl, 'eval', 'echo (bool) array_filter(array_keys(get_option("rewrite_rules", array())), static fn($rule) => str_contains($rule, "app/staff")) ? "yes" : "no";'));
		assert.equal(hasRule, 'yes');
	});
	await siteWp(baseUrl, 'option', 'update', 'woocommerce_custom_orders_table_enabled', 'yes');
	await siteWp(childUrl, 'option', 'update', 'woocommerce_custom_orders_table_enabled', 'no');
	const main = parseSeed(await siteWpOutput(baseUrl, 'eval-file', '/opt/ops003/seed.php'));
	const mainMaxId = Math.max(main.productId, main.variableId, main.orderId);
	let gapId = 0;
	while (gapId <= mainMaxId) {
		gapId = Number(lastLine(await siteWpOutput(childUrl, 'post', 'create', '--post_type=page', '--post_status=draft', '--post_title=OPS-003 Synthetic ID Gap', '--porcelain')));
	}
	const child = parseSeed(await siteWpOutput(childUrl, 'eval-file', '/opt/ops003/seed.php'));
	if (graphqlVersions) {
		await check('GraphQL schema exposes catalog capabilities on isolated main and child site endpoints', async () => {
			const sites = [];
			const skusBySite = [];
			for (const [label, sitePath] of [['main', '/graphql'], ['airport-test', '/airport-test/graphql']]) {
				const endpoint = new URL(sitePath, `${baseUrl}/`).toString();
				const schema = await introspectSchema(endpoint);
				for (const capability of ['products', 'categories', 'prices', 'inventory', 'pagination']) {
					assert.equal(schema.capabilities[capability], true, `${label} schema capability: ${capability}`);
				}
				const skus = await queryProductSkus(endpoint, schema);
				skusBySite.push(skus);
				console.log(`INFO ${label} brand query: ${schema.capabilities.brands ? 'exposed by schema' : 'not exposed by schema'}`);
				sites.push({ path: sitePath, syntheticProductCount: skus.length, ...schema });
			}
			assert.ok(skusBySite[0].includes(main.productSku), 'main GraphQL endpoint returns its synthetic product');
			assert.ok(!skusBySite[0].includes(child.productSku), 'main GraphQL endpoint excludes the child-site synthetic product');
			assert.ok(skusBySite[1].includes(child.productSku), 'child GraphQL endpoint returns its synthetic product');
			assert.ok(!skusBySite[1].includes(main.productSku), 'child GraphQL endpoint excludes the main-site synthetic product');
			const evidence = {
				format: 'ops-005-schema-summary-v1',
				wordpress: '7.2',
				woocommerce: '11.4.1',
				plugins: { wpgraphql: graphqlVersions.wpgraphql, faustwp: graphqlVersions.faustwp, woographql: graphqlVersions.woographql },
				sites,
			};
			if (process.env.OPS005_EVIDENCE_PATH) await writeFile(process.env.OPS005_EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`, { flag: 'wx' });
			console.log(`OPS-005 sanitized schema evidence: ${JSON.stringify(evidence)}`);
		});
	}

	await check('WordPress, WooCommerce and Multisite install in isolated containers', async () => {
		assert.equal(lastLine(await wpOutput('core', 'version')), '7.2');
		assert.equal(lastLine(await siteWpOutput(baseUrl, 'eval', 'echo WC()->version;')), '11.4.1');
		assert.equal(lastLine(await siteWpOutput(childUrl, 'eval', 'echo get_current_blog_id();')), String(childId));
	});
	await check('HPOS-enabled and legacy order stores both read synthetic orders', async () => {
		assert.match(main.orderStore, /OrdersTableDataStore/);
		assert.match(child.orderStore, /WC_Order_Data_Store_CPT/);
		assert.equal(main.orderLoaded, true);
		assert.equal(child.orderLoaded, true);
	});
	await check('plugin schema and stored version upgrade on request', async () => {
		await siteWp(baseUrl, 'option', 'update', 'airport_commerce_version', '0.1.0');
		await siteWp(baseUrl, 'option', 'update', 'airport_commerce_db_version', '0');
		const response = await fetch(`${baseUrl}/wp-json/airport-commerce/v1/staff/me`);
		assert.ok([401, 403].includes(response.status));
		assert.equal(lastLine(await siteWpOutput(baseUrl, 'option', 'get', 'airport_commerce_version')), '0.2.0');
		assert.equal(lastLine(await siteWpOutput(baseUrl, 'option', 'get', 'airport_commerce_db_version')), '1');
	});

	const adminCookie = main.adminCookie;
	const limitedCookie = main.limitedCookie;
	const adminNonce = await nonceFor(baseUrl, adminCookie, main.adminId);
	const childNonce = await nonceFor(childUrl, adminCookie, main.adminId);
	await check('valid nonce authenticates staff identity with private no-store response', async () => {
		const { response, body } = await rest(baseUrl, 'staff/me', adminCookie, adminNonce);
		assert.equal(response.status, 200);
		assert.equal(typeof body.id, 'number');
		assertPrivate(response);
	});
	await check('missing and invalid REST nonces are denied and private', async () => {
		for (const [cookie, nonce] of [['', ''], ['', 'invalid-ops003-nonce'], [adminCookie, ''], [adminCookie, 'invalid-ops003-nonce']]) {
			const { response } = await rest(baseUrl, 'staff/me', cookie, nonce);
			assert.ok([401, 403].includes(response.status));
			assertPrivate(response);
		}
	});
	await check('expired REST nonce is rejected and private', async () => {
		const nonce = await nonceFor(baseUrl, adminCookie, main.adminId, true);
		await new Promise((resolve) => setTimeout(resolve, 5000));
		const { response } = await rest(baseUrl, 'staff/me?ops003_short_nonce=1', adminCookie, nonce);
		assert.ok([401, 403].includes(response.status));
		assertPrivate(response);
	});
	await check('protected catalog reads return CRUD price, stock, taxonomy and variations', async () => {
		const product = await rest(baseUrl, `staff/catalog/products/${main.productId}`, adminCookie, adminNonce);
		assert.equal(product.response.status, 200);
		assert.equal(product.body.id, main.productId);
		assert.equal(product.body.price.current, '13.50');
		assert.equal(product.body.inventory.quantity, 15);
		assert.ok(product.body.categories.some((term) => term.id === main.categoryId));
		assertPrivate(product.response);
		const variable = await rest(baseUrl, `staff/catalog/products/${main.variableId}`, adminCookie, adminNonce);
		assert.equal(variable.response.status, 200);
		assert.equal(variable.body.variations.length, 1);
		const collection = await rest(baseUrl, `staff/catalog/products?category_id=${main.categoryId}`, adminCookie, adminNonce);
		assert.equal(collection.response.status, 200);
		assert.ok(collection.body.items.some((item) => item.id === main.productId));
		assertPrivate(collection.response);
		for (const endpoint of ['staff/catalog/categories', 'staff/catalog/brands']) {
			const result = await rest(baseUrl, endpoint, adminCookie, adminNonce);
			assert.equal(result.response.status, 200);
			assert.ok(Array.isArray(result.body));
			assertPrivate(result.response);
		}
	});
	await check('protected orders return HPOS and legacy CRUD data without customer/payment fields', async () => {
		for (const [siteUrl, fixture, nonce] of [[baseUrl, main, adminNonce], [childUrl, child, childNonce]]) {
			const collection = await rest(siteUrl, 'staff/orders?per_page=20', adminCookie, nonce);
			assert.equal(collection.response.status, 200);
			assert.ok(collection.body.items.some((item) => item.id === fixture.orderId));
			assertPrivate(collection.response);
			const detail = await rest(siteUrl, `staff/orders/${fixture.orderId}`, adminCookie, nonce);
			assert.equal(detail.response.status, 200);
			assert.deepEqual(Object.keys(detail.body).sort(), ['createdAt', 'currency', 'fulfillmentStatus', 'id', 'lineItems', 'number', 'status', 'total'].sort());
			assertPrivate(detail.response);
		}
	});
	await check('synthetic staff user is denied collection and object permissions', async () => {
		const limitedNonce = await nonceFor(baseUrl, limitedCookie, main.limitedId);
		for (const endpoint of ['staff/catalog/products', `staff/catalog/products/${main.productId}`, 'staff/orders', `staff/orders/${main.orderId}`]) {
			const { response } = await rest(baseUrl, endpoint, limitedCookie, limitedNonce);
			assert.equal(response.status, 403, endpoint);
			assertPrivate(response);
		}
	});
	await check('product and order identifiers cannot cross child-site boundaries', async () => {
		const product = await rest(childUrl, `staff/catalog/products/${main.productId}`, adminCookie, childNonce);
		assert.equal(product.response.status, 404);
		assertPrivate(product.response);
		const order = await rest(childUrl, `staff/orders/${main.orderId}`, adminCookie, childNonce);
		assert.equal(order.response.status, 404);
		assertPrivate(order.response);
		assert.ok(child.productId > main.productId);
		assert.ok(child.orderId > main.orderId);
	});
	await check('staff shell serves the packaged Angular application and its asset', async () => {
		const response = await fetch(`${baseUrl}/app/staff/`, { headers: { Cookie: adminCookie }, redirect: 'manual' });
		assert.equal(response.status, 200);
		assertPrivate(response);
		const html = await response.text();
		const script = html.match(/<script[^>]+src="([^"]+\.js)"/i);
		assert.ok(script, 'Angular bundle URL not present in staff shell');
		const asset = await fetch(new URL(script[1], `${baseUrl}/`));
		assert.equal(asset.status, 200);
		assert.match(asset.headers.get('content-type') ?? '', /javascript/i);
	});
	if (!graphqlVersions) {
		await check('no GraphQL plugins or schema are installed by the OPS-003 harness', async () => {
			for (const slug of ['wp-graphql', 'wp-graphql-woocommerce', 'faustwp']) {
				const installed = await wp('plugin', 'is-installed', slug).then(() => true, () => false);
				assert.equal(installed, false, slug);
			}
		});
	}
} finally {
	await compose('down', '--volumes', '--remove-orphans').catch((error) => {
		failures.push('dispose isolated Docker volumes');
		console.error(`FAIL cleanup: ${error.message}`);
	});
}

console.log(`\n${passed} integration checks passed; ${failures.length} failed.`);
if (failures.length > 0) process.exitCode = 1;
