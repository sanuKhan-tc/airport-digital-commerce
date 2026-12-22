import { access, mkdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const pluginDirectory = new URL('../plugins/airport-commerce/', import.meta.url);
await access(new URL('../plugins/airport-commerce/admin/browser/index.html', import.meta.url));
const composer = spawnSync('composer', ['install', '--no-dev', '--no-interaction', '--prefer-dist', '--optimize-autoloader'], {
  cwd: fileURLToPath(pluginDirectory), stdio: 'inherit'
});
if (composer.error) throw composer.error;
if (composer.status !== 0) process.exit(composer.status ?? 1);
await mkdir(new URL('../releases/', import.meta.url), { recursive: true });
const result = spawnSync('tar', ['-czf', '../releases/airport-commerce.tar.gz', '--exclude=airport-commerce/tests', '--exclude=airport-commerce/phpunit.xml.dist', '--exclude=airport-commerce/phpcs.xml.dist', '--exclude=airport-commerce/AGENTS.md', 'airport-commerce'], {
  cwd: root + 'plugins', stdio: 'inherit'
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
