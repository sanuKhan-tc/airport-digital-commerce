import { access, mkdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
await access(new URL('../plugins/airport-commerce/admin/browser/index.html', import.meta.url));
await mkdir(new URL('../releases/', import.meta.url), { recursive: true });
const result = spawnSync('tar', ['-czf', '../releases/airport-commerce.tar.gz', 'airport-commerce'], {
  cwd: root + 'plugins', stdio: 'inherit'
});
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
