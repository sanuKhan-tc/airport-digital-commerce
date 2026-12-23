#!/usr/bin/env node
import assert from 'node:assert/strict';

const args = Object.fromEntries(process.argv.slice(2).map((arg) => {
  const [key, ...value] = arg.replace(/^--/, '').split('=');
  return [key, value.length ? value.join('=') : true];
}));

if (args.help) {
  console.log('Usage: node scripts/verify-wordpress-integration.mjs --base-url=http://localhost:8080 --child-prefix=/airport-test');
  process.exit(0);
}

if (!args['base-url'] || !args['child-prefix']) {
  console.error('Both --base-url and --child-prefix are required.');
  process.exit(2);
}

const base = new URL(args['base-url']);
assert.ok(['http:', 'https:'].includes(base.protocol), 'Base URL must use HTTP or HTTPS.');
const origin = base.origin;
const rootPrefix = base.pathname.replace(/\/$/, '');
const childPrefix = `${rootPrefix}/${args['child-prefix'].replace(/^\/+|\/+$/g, '')}`;
const endpoints = [
  '/wp-json/airport-commerce/v1/staff/me',
  '/wp-json/airport-commerce/v1/staff/catalog/products',
  '/wp-json/airport-commerce/v1/staff/catalog/categories',
  '/wp-json/airport-commerce/v1/staff/catalog/brands',
  '/wp-json/airport-commerce/v1/staff/orders',
  '/wp-json/airport-commerce/v1/staff/orders/1'
];
const failures = [];
let passed = 0;

async function check(label, run) {
  try {
    await run();
    ++passed;
    console.log(`PASS ${label}`);
  } catch (error) {
    failures.push(label);
    console.error(`FAIL ${label}: ${error.message}`);
  }
}

for (const [site, prefix] of [['main', rootPrefix], ['child', childPrefix]]) {
  const staffUrl = `${origin}${prefix}/app/staff/`;
  await check(`${site} staff route sends anonymous users to login`, async () => {
    const response = await fetch(staffUrl, { redirect: 'follow', signal: AbortSignal.timeout(10000) });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /<title>.*(?:Log In|Login)/i);
  });

  for (const endpoint of endpoints) {
    for (const nonceCase of ['missing', 'invalid']) {
      await check(`${site} ${endpoint} denies no-cookie request with ${nonceCase} X-WP-Nonce and disables caching`, async () => {
        const headers = nonceCase === 'invalid' ? { 'X-WP-Nonce': 'ops-invalid-nonce' } : {};
        const response = await fetch(`${origin}${prefix}${endpoint}`, { headers, signal: AbortSignal.timeout(10000) });
        assert.ok([401, 403].includes(response.status), `Expected 401/403, received ${response.status}`);
        const cacheControl = response.headers.get('cache-control') ?? '';
        assert.match(cacheControl, /private/i);
        assert.match(cacheControl, /no-store/i);
      });
    }
  }
}

console.log(`\n${passed} probes passed; ${failures.length} failed.`);
if (failures.length) process.exitCode = 1;
