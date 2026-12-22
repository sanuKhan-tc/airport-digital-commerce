import { access, mkdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const pluginDirectory = new URL('../plugins/airport-commerce/', import.meta.url);
await access(new URL('../plugins/airport-commerce/admin/browser/index.html', import.meta.url));
const windows = process.platform === 'win32';
const composerArgs = ['install', '--no-dev', '--no-interaction', '--prefer-dist', '--optimize-autoloader'];
const composer = windows
  ? spawnSync('cmd.exe', ['/d', '/s', '/c', `composer.bat ${composerArgs.join(' ')}`], { cwd: fileURLToPath(pluginDirectory), stdio: 'inherit' })
  : spawnSync('composer', composerArgs, { cwd: fileURLToPath(pluginDirectory), stdio: 'inherit' });
if (composer.error) throw composer.error;
if (composer.status !== 0) process.exit(composer.status ?? 1);
await mkdir(new URL('../releases/', import.meta.url), { recursive: true });
const tar = windows ? `${process.env.SystemRoot ?? 'C:\\Windows'}\\System32\\tar.exe` : 'tar';
const result = spawnSync(tar, ['-czf', '../releases/airport-commerce.tar.gz', '--exclude=airport-commerce/tests', '--exclude=airport-commerce/phpunit.xml.dist', '--exclude=airport-commerce/phpcs.xml.dist', '--exclude=airport-commerce/AGENTS.md', 'airport-commerce'], {
  cwd: root + 'plugins', stdio: 'inherit'
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
