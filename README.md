# PokéTracker

A habit and task tracker played as a daily quest. Choose a map, walk it by finishing real tasks, and befriend the Pokémon you meet along the way. The landscapes are live 3D, generated in code.

## Run it

No build step. From this folder:

```sh
python3 -m http.server 4173
```

Then open <http://localhost:4173>.

## Install on iPhone and share

This is an installable web app (PWA), so it doesn't need an App Store release or a native iOS build. Publish the repository to GitHub on the `main` branch, then in **Settings → Pages**, choose **GitHub Actions** as the build and deployment source. The included workflow publishes the site; its URL appears in the **Deploy to GitHub Pages** workflow run.

Open that HTTPS URL in Safari on each iPhone, tap **Share → Add to Home Screen**, turn on **Open as Web App** if Safari offers it, then tap **Add**. It launches from its own PokéTracker icon in a standalone app-style window, without Safari's address bar.

The app shell and previously opened same-site assets are cached for offline use. The first visit needs an internet connection to load the site and sprites. Each device keeps its own data in local storage; use **Me → Backup / Restore** to move a save manually. There is no account or automatic sync.

## The loop

- **Trail**: your current map in 3D. Finished tasks move you: 0.5 km for easy, 1 km for medium, 1.5 km for hard, up to 3 km a day. Reopening a task walks you back the distance it gave. There is a Pokémon at every 1.5 km stop. Trails are 24 to 36 km and zigzag back and forth across one landscape, so a map lasts 8 to 12 full days.
- **Befriending**: read its mood and answer it (wait, offer food, or step closer). Three good reads earn its trust. If it wanders off, it comes back the next day.
- **Maps**: six places, each home to its own evolution families. Three are open from the start and finishing maps opens the rest. Switch any time; each map keeps its progress. Walking a finished map again brings out rarer Pokémon.
- **Tasks**: a to-do list with due dates. Each task has a priority (P1 to P3) and an effort. The checkbox shows both: ring colour is urgency (red, yellow, green) and ring count is effort (one to three).
- **Habits**: daily habits feed the daily egg and nothing else. Finish all of them for an Epic egg; every seventh egg is buffed.
- **Me**: trainer card, Pokédex, friend battles via trainer codes, scenery detail, and backup / restore.

## Code

| File | What it does |
|---|---|
| `quest.js` | Map list and all quest rules. No DOM. |
| `terrain.js` | The shape of each landscape, used by the 3D view and the drawn map |
| `scene.js` | The 3D world ([three.js](https://threejs.org), MIT, vendored in `vendor/`) |
| `app.js` | State, screens and events |

Run the rule tests with `node --test tests/*.cjs`.

## Sprites

All 1025 Pokémon use the 128×128 HOME sprites (normal + shiny) from [PokémonDB](https://pokemondb.net/sprites), listed in `scripts/pokemon-list.json` and downloaded locally by `scripts/fetch-sprites.mjs`. Both normal and shiny variants are included in `sprites/` (2050 PNGs). The generic egg icon is adapted from the [PokeAPI sprite archive](https://github.com/PokeAPI/sprites). Re-run the script to refresh the sprite set:

```sh
node scripts/fetch-sprites.mjs
```

Pokémon and Pokémon character names are trademarks of Nintendo / Creatures Inc. / GAME FREAK inc. This is an internal concept prototype, not a commercial release.
