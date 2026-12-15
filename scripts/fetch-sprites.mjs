// Download the full National Dex (1025 Pokémon) HOME sprites (normal + shiny) from PokémonDB.
// The roster comes from scripts/pokemon-list.json, scraped from https://pokemondb.net/sprites.
// Usage: node scripts/fetch-sprites.mjs [--force]
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const list = JSON.parse(await readFile(join(root, 'scripts', 'pokemon-list.json'), 'utf8'));
const force = process.argv.includes('--force');

for (const folder of ['normal', 'shiny']) {
  await mkdir(join(root, 'sprites', folder), { recursive: true });
}

const isPng128 = (buf) =>
  buf.length > 24 &&
  buf.subarray(1, 4).toString() === 'PNG' &&
  buf.readUInt32BE(16) === 128 &&
  buf.readUInt32BE(20) === 128;

const jobs = [];
for (const p of list) {
  for (const variant of ['normal', 'shiny']) {
    jobs.push({ slug: p.slug, variant });
  }
}

let ok = 0, skipped = 0;
const failed = [];
async function worker() {
  while (jobs.length) {
    const { slug, variant } = jobs.shift();
    const out = join(root, 'sprites', variant, `${slug}.png`);
    if (!force) {
      try {
        if (isPng128(await readFile(out))) { skipped++; continue; }
      } catch { /* not downloaded yet */ }
    }
    const url = `https://img.pokemondb.net/sprites/home/${variant}/1x/${slug}.png`;
    try {
      let lastErr;
      for (let attempt = 0; attempt < 4; attempt++) {
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const buf = Buffer.from(await res.arrayBuffer());
          if (!isPng128(buf)) throw new Error('not a 128x128 PNG');
          await writeFile(out, buf);
          lastErr = null;
          break;
        } catch (err) {
          lastErr = err;
          await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        }
      }
      if (lastErr) throw lastErr;
      ok++;
    } catch (err) {
      failed.push({ url, error: err.message });
    }
  }
}

await Promise.all(Array.from({ length: 16 }, () => worker()));

// Keep the sprite folders in sync with the exact PokémonDB list.
for (const variant of ['normal', 'shiny']) {
  const dir = join(root, 'sprites', variant);
  const wanted = new Set(list.map((p) => `${p.slug}.png`));
  for (const file of await readdir(dir)) {
    if (file.endsWith('.png') && !wanted.has(file)) await unlink(join(dir, file));
  }
}

console.log(`PokémonDB HOME sprites: ${ok} downloaded, ${skipped} already present, ${failed.length} failed (${list.length * 2} total).`);
if (failed.length) {
  console.error('Failed:', failed);
  process.exitCode = 1;
}
