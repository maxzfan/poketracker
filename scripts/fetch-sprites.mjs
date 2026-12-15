// Download the 120 Black/White pixel sprites (normal + shiny) from PokémonDB.
// Usage: node scripts/fetch-sprites.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FAMILIES = [
  ['Bulbasaur', 'Ivysaur', 'Venusaur'],
  ['Charmander', 'Charmeleon', 'Charizard'],
  ['Squirtle', 'Wartortle', 'Blastoise'],
  ['Caterpie', 'Metapod', 'Butterfree'],
  ['Pidgey', 'Pidgeotto', 'Pidgeot'],
  ['Nidoran♀', 'Nidorina', 'Nidoqueen'],
  ['Nidoran♂', 'Nidorino', 'Nidoking'],
  ['Oddish', 'Gloom', 'Vileplume'],
  ['Poliwag', 'Poliwhirl', 'Poliwrath'],
  ['Abra', 'Kadabra', 'Alakazam'],
  ['Machop', 'Machoke', 'Machamp'],
  ['Geodude', 'Graveler', 'Golem'],
  ['Magnemite', 'Magneton', 'Magnezone'],
  ['Gastly', 'Haunter', 'Gengar'],
  ['Rhyhorn', 'Rhydon', 'Rhyperior'],
  ['Horsea', 'Seadra', 'Kingdra'],
  ['Dratini', 'Dragonair', 'Dragonite'],
  ['Chikorita', 'Bayleef', 'Meganium'],
  ['Cyndaquil', 'Quilava', 'Typhlosion'],
  ['Totodile', 'Croconaw', 'Feraligatr'],
  ['Mareep', 'Flaaffy', 'Ampharos'],
  ['Hoppip', 'Skiploom', 'Jumpluff'],
  ['Swinub', 'Piloswine', 'Mamoswine'],
  ['Larvitar', 'Pupitar', 'Tyranitar'],
  ['Treecko', 'Grovyle', 'Sceptile'],
  ['Torchic', 'Combusken', 'Blaziken'],
  ['Mudkip', 'Marshtomp', 'Swampert'],
  ['Lotad', 'Lombre', 'Ludicolo'],
  ['Ralts', 'Kirlia', 'Gardevoir'],
  ['Aron', 'Lairon', 'Aggron'],
  ['Trapinch', 'Vibrava', 'Flygon'],
  ['Bagon', 'Shelgon', 'Salamence'],
  ['Beldum', 'Metang', 'Metagross'],
  ['Turtwig', 'Grotle', 'Torterra'],
  ['Chimchar', 'Monferno', 'Infernape'],
  ['Piplup', 'Prinplup', 'Empoleon'],
  ['Starly', 'Staravia', 'Staraptor'],
  ['Shinx', 'Luxio', 'Luxray'],
  ['Gible', 'Gabite', 'Garchomp'],
  ['Deino', 'Zweilous', 'Hydreigon'],
];

const slug = (name) =>
  name
    .toLowerCase()
    .replace('♀', '-f')
    .replace('♂', '-m')
    .replace(/[^a-z0-9-]/g, '');

const names = FAMILIES.flat();

for (const folder of ['normal', 'shiny']) {
  await mkdir(join(root, 'sprites', folder), { recursive: true });
}

let ok = 0;
const failed = [];
for (const name of names) {
  for (const folder of ['normal', 'shiny']) {
    const url = `https://img.pokemondb.net/sprites/black-white/${folder}/${slug(name)}.png`;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 200 || buf.subarray(1, 4).toString() !== 'PNG') throw new Error('not a PNG');
      await writeFile(join(root, 'sprites', folder, `${slug(name)}.png`), buf);
      ok++;
    } catch (err) {
      failed.push({ url, error: err.message });
    }
  }
}

console.log(`Downloaded ${ok}/${names.length * 2} Pokémon sprites.`);
if (failed.length) {
  console.error('Failed:', failed);
  process.exitCode = 1;
}
