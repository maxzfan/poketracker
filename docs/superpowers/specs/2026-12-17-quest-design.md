# Quest: design

**Intent.** Turn the retro tracker into a realistic-looking daily journey. You choose a map, real habits and tasks carry you along it, and each finished map brings new Pokémon.

**Approved in conversation**
- Encounters use real Pokémon from the existing roster, with the existing sprite files unaltered.
- Tasks move you along the trail. Habits only feed the daily egg, and have no priority or effort.
- Tasks have priority P1 to P3 (ring colour: red, yellow, green) and effort (ring count: one to three).
- Trails are long and winding (zigzags, hairpins) so each landscape lasts longer.
- Six original places. Three open at the start, finishing maps opens the rest, and each keeps its own progress.
- Live 3D landscapes with a lighter mode. Retro styling goes from every screen.

**Approaches considered**
- A. Live 3D (chosen): moving light, fog and water; heavier on old phones.
- B. Photo backdrops: most photographic; static and needs licensed photos.
- C. Layered 2D: light and fast; least realistic.

**Builder's calls**
- Task distance: 0.5 km easy, 1 km medium, 1.5 km hard, capped at 3 km a day so the journey stays daily.
- Habits no longer give buddy XP; tasks do.
- Maps are 24, 24, 30, 30, 36 and 36 km: 8 to 12 full days each. Each is one 2D landscape the trail crosses in rows about 120 m apart.
- A stop every 1.5 km, each with one Pokémon. The last stop is always Epic or better.
- Each evolution family lives on exactly one map, by primary type.
- Re-walking a finished map adds Epic, then Legendary, Pokémon.
- Distance earned after finishing a map is saved for the next one.
- A Pokémon that wanders off can be tried again the next day. Nothing is lost.
- three.js is vendored so the app still works offline with no build step.

**Non-goals.** Accounts, sync, new creature art, or recreating any existing game's regions or story.
