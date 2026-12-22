import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const index = fileURLToPath(new URL('../plugins/airport-commerce/admin/browser/index.html', import.meta.url));
const html = await readFile(index, 'utf8');
// WordPress supplies the plugin URL, including any nonstandard content directory.
const prepared = html.replace(/\b(src|href)="([^"]+)"/g, (match, attr, value) => {
  if (value === '/app/staff/' || /^(?:[a-z]+:|\/|#)/i.test(value)) return match;
  return attr + '="__AIRPORT_ADMIN_ASSETS__/' + value + '"';
});
if (!prepared.includes('__AIRPORT_ADMIN_ASSETS__')) throw new Error('Admin asset references missing');
await writeFile(index, prepared);
