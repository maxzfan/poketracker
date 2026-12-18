/* Quest rules: maps, travel, encounters. No DOM in here, so it can be tested in Node. */
const KM_DAY = 3, TASK_KM = [0, 0.5, 1, 1.5], STOP_KM = 1.5, TRUST_NEEDED = 3, TRUST_TURNS = 5;
const MAPS = [
  { id: 'forest', name: 'Mosswater Rainforest', km: 24, need: 0, accent: '#c3d66b', types: ['Grass', 'Bug', 'Normal'], blurb: 'A long wander under old trees, fording the same creeks again and again.' },
  { id: 'coast', name: 'Saltglass Coast', km: 24, need: 0, accent: '#86d3d6', types: ['Water', 'Flying'], blurb: 'Down to the surf and back up into the hills, over and over.' },
  { id: 'canyon', name: 'Ochre Canyon', km: 30, need: 0, accent: '#f2ad6b', types: ['Ground', 'Rock', 'Fighting'], blurb: 'A winding floor between banded walls and long evening shadows.' },
  { id: 'alpine', name: 'Whitehorn Peaks', km: 30, need: 1, accent: '#b5d2f2', types: ['Ice', 'Steel', 'Fairy', 'Psychic'], blurb: 'Switchbacks up through the pines to the snowfields.' },
  { id: 'marsh', name: 'Lanternfen Marsh', km: 36, need: 2, accent: '#a9c9b4', types: ['Ghost', 'Dark', 'Poison'], blurb: 'Causeways across moonlit pools, bare trees and drifting lights.' },
  { id: 'volcano', name: 'Cinderback Volcano', km: 36, need: 3, accent: '#ff9760', types: ['Fire', 'Dragon', 'Electric'], blurb: 'Black rock and slow lava, back and forth under the cone.' },
];
const mapById = (id) => MAPS.find((m) => m.id === id) || MAPS[0];
const HOME_OF = {}; for (const m of MAPS) for (const t of m.types) HOME_OF[t] = m.id;

const QUEST = (() => {
  const isChild = new Set(EVOLUTIONS.map((e) => e[1])), kids = {};
  for (const [a, b] of EVOLUTIONS) (kids[a] = kids[a] || []).push(b);
  const roots = Object.fromEntries(MAPS.map((m) => [m.id, []]));
  POKEMON.forEach((p, i) => { if (!isChild.has(i)) roots[HOME_OF[p[2][0]]].push(i); });
  const WEIGHTS = [[45, 35, 20, 0, 0], [20, 30, 32, 18, 0], [10, 22, 33, 25, 10]];
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const id = () => Math.random().toString(36).slice(2, 9);

  const blank = () => ({ map: 'forest', prog: {}, shown: {}, started: {}, done: {}, spawned: {}, pending: [], bank: 0, day: { date: '', km: 0 }, quality: 'auto' });
  function normalize(raw) {
    const q = blank(); if (!raw || typeof raw !== 'object') return q;
    const num = (v, hi) => Math.max(0, Math.min(hi, +v || 0));
    for (const m of MAPS) {
      q.prog[m.id] = num((raw.prog || {})[m.id], m.km);
      q.shown[m.id] = Math.min(q.prog[m.id], num((raw.shown || {})[m.id], m.km));
      q.started[m.id] = !!(raw.started || {})[m.id];
      q.done[m.id] = Math.floor(num((raw.done || {})[m.id], 9999));
      const sp = (raw.spawned || {})[m.id];                 // highest stop that has already produced its Pokémon on this walk
      q.spawned[m.id] = Number.isInteger(sp) ? Math.max(-1, Math.min(60, sp)) : q.started[m.id] ? Math.floor((q.prog[m.id] + 0.01) / STOP_KM) : -1;
    }
    q.bank = num(raw.bank, 9999);
    if (raw.day && typeof raw.day.date === 'string') q.day = { date: raw.day.date.slice(0, 10), km: num(raw.day.km, KM_DAY) };
    q.pending = (Array.isArray(raw.pending) ? raw.pending : []).filter((e) => e && MAPS.some((m) => m.id === e.map) && POKEMON[e.sp] && Number.isInteger(e.sp)).map((e) => ({
      id: String(e.id || id()).replace(/\W/g, ''), map: e.map, stop: Math.floor(num(e.stop, 60)), sp: e.sp, lvl: Math.max(1, Math.floor(num(e.lvl, 60))), shiny: !!e.shiny, rest: /^\d{4}-\d\d-\d\d$/.test(e.rest) ? e.rest : null }));
    if (['auto', 'high', 'light'].includes(raw.quality)) q.quality = raw.quality;
    if (unlocked(q, mapById(raw.map))) q.map = mapById(raw.map).id;
    return q;
  }
  const completed = (q) => MAPS.filter((m) => q.done[m.id] > 0).length;
  const unlocked = (q, m) => completed(q) >= m.need;
  const finished = (q, mid = q.map) => (q.prog[mid] || 0) >= mapById(mid).km;
  const stops = (m) => Math.round(m.km / STOP_KM);
  const allowed = (trek) => WEIGHTS[Math.min(2, trek)];
  const poolOf = (mid, trek) => roots[mid].filter((i) => allowed(trek)[POKEMON[i][6]] > 0);
  const rootsOf = (mid) => roots[mid];
  function familyOf(root) { const out = [root]; for (let i = 0; i < out.length; i++) out.push(...(kids[out[i]] || [])); return out; }

  function pick(q, mid, last, seen, rnd) {
    const trek = q.done[mid] || 0, w = last ? (trek ? [0, 0, 0, 50, 50] : [0, 0, 0, 100, 0]) : allowed(trek);
    let roll = rnd() * w.reduce((a, b) => a + b, 0), rar = 0;
    for (let i = 0; i < 5; i++) { if (roll < w[i]) { rar = i; break; } roll -= w[i]; }
    let pool = roots[mid].filter((i) => POKEMON[i][6] === rar);
    const waiting = new Set(q.pending.map((e) => e.sp)), fresh = pool.filter((i) => !seen.has(i) && !waiting.has(i));
    if (fresh.length && rnd() < 0.75) pool = fresh;
    return pool[Math.floor(rnd() * pool.length)];
  }
  function spawn(q, mid, stop, ctx) {
    const rnd = ctx.rnd || Math.random, m = mapById(mid), last = stop === stops(m);
    const lvl = 2 + completed(q) * 3 + (q.done[mid] || 0) * 4 + Math.round((stop / stops(m)) * 8) + Math.floor(rnd() * 3) + (last ? 3 : 0);
    const e = { id: id(), map: mid, stop, sp: pick(q, mid, last, ctx.seen || new Set(), rnd), lvl: Math.min(45, lvl), shiny: rnd() < (ctx.shiny || 0.02), rest: null };
    q.pending.push(e); return e;
  }
  /* Arrive on a map for the first time (or for a fresh walk): someone is always waiting at the trailhead. */
  function enter(q, ctx) {
    if (q.started[q.map]) return; q.started[q.map] = true; q.prog[q.map] = q.prog[q.map] || 0; q.spawned[q.map] = 0; spawn(q, q.map, 0, ctx);
  }
  function travel(q, km, ctx) {
    enter(q, ctx);
    const m = mapById(q.map), from = q.prog[m.id], res = { km, met: [], completed: null, opened: [] };
    if (from >= m.km) { q.bank = r3(q.bank + km); res.banked = km; return res; }
    let to = r3(from + km);
    if (to >= m.km - 0.01) { q.bank = r3(q.bank + Math.max(0, to - m.km)); to = m.km; }
    for (let s = 1; s <= stops(m); s++) { const at = s * STOP_KM; if (s > (q.spawned[m.id] ?? -1) && at <= to + 0.01) { q.spawned[m.id] = s; res.met.push(spawn(q, m.id, s, ctx)); } }
    q.prog[m.id] = to;
    if (to === m.km) { const before = MAPS.filter((x) => unlocked(q, x)); q.done[m.id] = (q.done[m.id] || 0) + 1; res.completed = m; res.opened = MAPS.filter((x) => unlocked(q, x) && !before.includes(x)); }
    return res;
  }
  function choose(q, mid, ctx) {
    const m = mapById(mid); if (!unlocked(q, m)) return null;
    q.map = m.id;
    if (finished(q)) { q.prog[m.id] = 0; q.shown[m.id] = 0; q.started[m.id] = false; q.spawned[m.id] = -1; }
    enter(q, ctx);
    if (q.bank > 0) { const b = q.bank; q.bank = 0; return travel(q, b, ctx); }
    return { km: 0, met: [], completed: null, opened: [] };
  }
  function roll(q, date) { if (q.day.date !== date) q.day = { date, km: 0 }; }
  /* Tasks move you: harder ones further, up to KM_DAY a day. */
  function taskKm(q, effort, date) { roll(q, date); return r3(Math.min(Math.max(0, KM_DAY - q.day.km), TASK_KM[effort] || TASK_KM[1])); }
  function taskDone(q, effort, date, ctx) { const km = taskKm(q, effort, date); if (km <= 0) return null; q.day.km = r3(q.day.km + km); return travel(q, km, ctx); }
  /* Un-finishing a task walks you back. Pokémon at stops now ahead of you wait there, hidden, until you return. */
  function untravel(q, mid, km, date) {
    const m = mapById(mid), fromBank = Math.min(q.bank, km); q.bank = r3(q.bank - fromBank);
    const back = finished(q, m.id) ? 0 : Math.min(q.prog[m.id] || 0, r3(km - fromBank)); q.prog[m.id] = r3((q.prog[m.id] || 0) - back);
    if (q.day.date === date) q.day.km = r3(Math.max(0, q.day.km - km));
    return { back, map: m.id };
  }
  const waiting = (q, mid = q.map) => q.pending.filter((e) => e.map === mid && e.stop * STOP_KM <= (q.prog[mid] || 0) + 0.01);
  const ready = (q, date, mid = q.map) => waiting(q, mid).filter((e) => e.rest !== date);

  /* Befriending: read the mood, answer it. */
  const MOODS = [
    { act: 'wait', lines: ['It has gone completely still and is watching your hands.', 'It backs up half a step and holds its ground.', 'It keeps glancing at the undergrowth, ready to bolt.'] },
    { act: 'food', lines: ['It keeps looking at your pack.', 'It sniffs the air, then looks straight at you.', 'It is nosing around the ground and finding nothing.'] },
    { act: 'near', lines: ['It edges toward you, then stops to see what you do.', 'It has settled down and seems happy with the company.', 'It tilts its head and leans your way.'] },
  ];
  function mood(rnd = Math.random, prev) { let k; do k = Math.floor(rnd() * 3); while (prev && MOODS[k].act === prev.act && rnd() < 0.6); const l = MOODS[k].lines; return { act: MOODS[k].act, text: l[Math.floor(rnd() * l.length)] }; }
  const meet = (rnd) => ({ trust: 0, turns: TRUST_TURNS, mood: mood(rnd), state: 'on' });
  function respond(m, act, rnd) {
    const good = act === m.mood.act; m.turns--; m.trust = Math.max(0, m.trust + (good ? 1 : 0)); m.good = good;
    if (m.trust >= TRUST_NEEDED) m.state = 'won'; else if (m.turns < TRUST_NEEDED - m.trust) m.state = 'left'; else m.mood = mood(rnd, m.mood);
    return m;
  }
  return { blank, normalize, completed, unlocked, finished, stops, poolOf, rootsOf, familyOf, enter, travel, untravel, choose, taskKm, taskDone, waiting, ready, meet, respond };
})();
if (typeof module !== 'undefined') module.exports = { QUEST, MAPS, HOME_OF, STOP_KM, KM_DAY, TASK_KM };
