# PokéTracker

A retro, Pokémon-themed productivity tracker prototype. Three tabs — **Tasks**, **Habits**, and **Me** — with a daily egg that hatches based on how many of today's habits you complete.

## Run it

No build step. From this folder:

```sh
python3 -m http.server 4173
```

Then open <http://localhost:4173>.

The app stores everything in `localStorage` on the device. Use **Me → Backup / Restore** to move data between devices. To install it on a phone, open it in Safari and use **Share → Add to Home Screen**.

## The loop

- **Tasks** — Todoist-style inbox with P1–P4 priority, due dates, and XP for your buddy.
- **Habits** — create daily habits and tag each one with a priority (shiny odds) and difficulty (hatch level). Complete all of them for an **Epic** egg; 80% gives **Rare**, 50% gives **Uncommon**.
- **Daily egg** — lives in the top bar. Every 7th egg is **buffed**: +1 rarity tier, +5 levels, and double shiny odds.
- **Pokédex** — all 1025 National Dex Pokémon are collectable. Eggs hatch evolution-family roots by rarity; buddies evolve at Lv 15 and Lv 30 (branching lines pick one branch per buddy).
- **Me** — trainer card, searchable Pokédex, top Pokémon, and friend battles via trainer codes. Codes are copy/pasted (or shared as a link); the battle is simulated locally with the real type chart, so no server is required.

## Sprites

All 1025 Pokémon use the 128×128 HOME sprites (normal + shiny) from [PokémonDB](https://pokemondb.net/sprites), listed in `scripts/pokemon-list.json` and downloaded locally by `scripts/fetch-sprites.mjs`. Both normal and shiny variants are included in `sprites/` (2050 PNGs). The generic egg icon is adapted from the [PokeAPI sprite archive](https://github.com/PokeAPI/sprites). Re-run the script to refresh the sprite set:

```sh
node scripts/fetch-sprites.mjs
```

Pokémon and Pokémon character names are trademarks of Nintendo / Creatures Inc. / GAME FREAK inc. This is an internal concept prototype, not a commercial release.
