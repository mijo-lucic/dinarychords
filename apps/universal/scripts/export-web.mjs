import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rmdir, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import demoSongs from '../../../packages/catalog-data/demo-songs.json' with { type: 'json' };
import { artistPath, artistsPath, catalogPath, publicUrl, songPath } from '../src/features/catalog/catalog-paths.ts';
import { fetchCatalogSnapshot } from './catalog-snapshot.mjs';

const args = process.argv.slice(2);
const { values } = parseArgs({
  args,
  options: { 'output-dir': { type: 'string' }, help: { type: 'boolean', short: 'h' } },
  strict: false,
  allowPositionals: true,
});

const packageManager = process.env.npm_execpath;
if (!packageManager) throw new Error('Run the web export with pnpm build:web.');

const apiUrl = process.env.CATALOG_API_URL;
if (!values.help && process.env.REQUIRE_CATALOG_API === '1' && !apiUrl) {
  throw new Error('Set CATALOG_API_URL for a deployment web export.');
}
const songs = apiUrl && !values.help ? await fetchCatalogSnapshot(apiUrl) : demoSongs;
const env = { ...process.env };
delete env.DINARICCHORDS_CATALOG_SNAPSHOT;
let snapshotDirectory;
try {
  if (apiUrl && !values.help) {
    const expoStateDirectory = resolve('.expo');
    await mkdir(expoStateDirectory, { recursive: true });
    snapshotDirectory = await mkdtemp(join(expoStateDirectory, 'catalog-'));
    env.DINARICCHORDS_CATALOG_SNAPSHOT = join(snapshotDirectory, 'snapshot.json');
    await writeFile(env.DINARICCHORDS_CATALOG_SNAPSHOT, JSON.stringify(songs));
  }

  const expo = spawnSync(process.execPath, [packageManager, 'run', 'export:web', ...args], {
    env,
    stdio: 'inherit',
  });
  if (expo.error) throw expo.error;
  if (expo.status !== 0) {
    process.exitCode = expo.status ?? 1;
  } else if (!values.help) {
    const profiles = new Set(songs.map(({ artistSlug }) => artistPath(artistSlug)));
    const chordPages = apiUrl ? [] : songs.map(songPath);
    const paths = ['/', catalogPath, artistsPath, ...profiles, ...chordPages];
    const locations = paths.map((path) => `  <url><loc>${publicUrl(path)}</loc></url>`).join('\n');
    const header = '<?xml version="1.0" encoding="UTF-8"?>';
    const namespace = 'http://www.sitemaps.org/schemas/sitemap/0.9';
    const sitemap = `${header}\n<urlset xmlns="${namespace}">\n${locations}\n</urlset>\n`;
    const output = values['output-dir'] ?? 'dist';
    if (apiUrl) {
      await writeFile(join(output, 'sitemap-katalog.xml'), sitemap);
      const files = ['/sitemap-katalog.xml', '/sitemap-akordi.xml']
        .map((path) => `  <sitemap><loc>${publicUrl(path)}</loc></sitemap>`).join('\n');
      await writeFile(join(output, 'sitemap.xml'), `${header}\n<sitemapindex xmlns="${namespace}">\n${files}\n</sitemapindex>\n`);
    } else {
      await writeFile(join(output, 'sitemap.xml'), sitemap);
    }
  }
} finally {
  if (snapshotDirectory) {
    await unlink(env.DINARICCHORDS_CATALOG_SNAPSHOT).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
    await rmdir(snapshotDirectory);
  }
}
