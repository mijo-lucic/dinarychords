import { spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { catalogPath, listPublicSongs, publicUrl, songPath } from '../src/features/catalog/catalog.ts';

const args = process.argv.slice(2);
const { values } = parseArgs({
  args,
  options: { 'output-dir': { type: 'string' }, help: { type: 'boolean', short: 'h' } },
  strict: false,
  allowPositionals: true,
});

const packageManager = process.env.npm_execpath;
if (!packageManager) throw new Error('Run the web export with pnpm build:web.');

const expo = spawnSync(
  process.execPath,
  [packageManager, 'run', 'export:web', ...args],
  { stdio: 'inherit' },
);

if (expo.error) throw expo.error;
if (expo.status !== 0) process.exit(expo.status ?? 1);
if (values.help) process.exit(0);

const paths = [catalogPath, ...listPublicSongs().map(songPath)];
const locations = paths.map((path) => `  <url><loc>${publicUrl(path)}</loc></url>`).join('\n');
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${locations}\n</urlset>\n`;
await writeFile(join(values['output-dir'] ?? 'dist', 'sitemap.xml'), sitemap);
