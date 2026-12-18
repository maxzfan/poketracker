const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const src = ['data.js', 'quest.js'].map((f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/^if \(typeof module.*$/m, '')).join('\n');
const { QUEST, MAPS, POKEMON, STOP_KM } = new Function(src + ';return {QUEST,MAPS,POKEMON,STOP_KM}')();
const ctx = () => ({ seen: new Set(), shiny: 0.02 }), D = '2026-01-01';

test('every map has its own Pokémon, at every rarity used there', () => {
  const all = MAPS.flatMap((m) => QUEST.rootsOf(m.id)); assert.equal(new Set(all).size, all.length);
  const reach = new Set(all.flatMap((r) => QUEST.familyOf(r))); assert.equal(reach.size, POKEMON.length);
  for (const m of MAPS) for (let r = 0; r < 5; r++) assert.ok(QUEST.rootsOf(m.id).some((i) => POKEMON[i][6] === r), m.id + r);
});
test('tasks move you by effort, up to 3 km a day, and reset the next', () => {
  const q = QUEST.normalize(null);
  assert.equal(QUEST.taskDone(q, 1, D, ctx()).km, 0.5); assert.equal(QUEST.taskDone(q, 2, D, ctx()).km, 1); assert.equal(QUEST.taskDone(q, 3, D, ctx()).km, 1.5);
  assert.equal(q.prog.forest, 3); assert.deepEqual(q.pending.map((e) => e.stop), [0, 1, 2]);
  assert.equal(QUEST.taskDone(q, 3, D, ctx()), null); assert.equal(QUEST.taskKm(q, 3, '2026-01-02'), 1.5);
});
const KM = Object.fromEntries(MAPS.map((m) => [m.id, m.km]));
test('finishing a map opens another, banks the overflow, and spends it on arrival', () => {
  const q = QUEST.normalize(null); const r = QUEST.travel(q, KM.forest + 1, ctx());
  assert.equal(r.completed.id, 'forest'); assert.deepEqual(r.opened.map((m) => m.id), ['alpine']); assert.equal(q.bank, 1);
  const last = q.pending.at(-1); assert.equal(last.stop, KM.forest / STOP_KM); assert.equal(POKEMON[last.sp][6], 3); assert.equal(q.pending.length, KM.forest / STOP_KM + 1);
  assert.equal(QUEST.travel(q, 1, ctx()).banked, 1);
  assert.equal(QUEST.choose(q, 'volcano', ctx()), null);
  QUEST.choose(q, 'alpine', ctx()); assert.equal(q.prog.alpine, 2); assert.equal(q.bank, 0);
});
test('switching maps keeps progress; re-walking widens the pool', () => {
  const q = QUEST.normalize(null); QUEST.travel(q, 4, ctx()); QUEST.choose(q, 'coast', ctx()); QUEST.travel(q, 2, ctx()); QUEST.choose(q, 'forest', ctx());
  assert.equal(q.prog.forest, 4); assert.equal(q.prog.coast, 2);
  QUEST.travel(q, KM.forest - 4, ctx()); QUEST.choose(q, 'forest', ctx()); assert.equal(q.prog.forest, 0);
  assert.ok(QUEST.poolOf('forest', 1).length > QUEST.poolOf('forest', 0).length);
  assert.equal(q.pending.filter((e) => e.stop === 0 && e.map === 'forest').length, 2);
});
test('un-finishing a task walks you back without duplicating or losing Pokémon', () => {
  const q = QUEST.normalize(null); QUEST.taskDone(q, 3, D, ctx()); const r = QUEST.taskDone(q, 3, D, ctx());
  assert.equal(q.prog.forest, 3); assert.equal(QUEST.ready(q, D).length, 3);
  assert.equal(QUEST.untravel(q, 'forest', r.km, D).back, 1.5); assert.equal(q.prog.forest, 1.5); assert.equal(q.day.km, 1.5);
  assert.equal(QUEST.ready(q, D).length, 2); assert.equal(q.pending.length, 3);
  q.pending = q.pending.filter((e) => e.stop !== 1);                       // befriend the one at stop 1, then go back and forth over it
  QUEST.untravel(q, 'forest', 1.5, D); QUEST.taskDone(q, 3, D, ctx()); QUEST.taskDone(q, 3, D, ctx());
  assert.equal(q.prog.forest, 3); assert.deepEqual(q.pending.map((e) => e.stop).sort(), [0, 2]);
  QUEST.untravel(q, 'forest', 99, D); assert.equal(q.prog.forest, 0); assert.equal(q.day.km, 0);
});
test('walking back never leaves a finished map, but returns saved distance', () => {
  const q = QUEST.normalize(null); QUEST.travel(q, KM.forest + 1, ctx());
  assert.equal(QUEST.untravel(q, 'forest', 1.5, D).back, 0); assert.equal(q.bank, 0); assert.equal(q.prog.forest, KM.forest);
});
test('befriending: reading it right three times wins, misreading too often ends it', () => {
  let m = QUEST.meet(); while (m.state === 'on') QUEST.respond(m, m.mood.act); assert.equal(m.state, 'won'); assert.equal(m.turns, 2);
  m = QUEST.meet(); while (m.state === 'on') QUEST.respond(m, 'x'); assert.equal(m.state, 'left'); assert.equal(m.turns, 2);
});
test('damaged saves are repaired', () => {
  const q = QUEST.normalize({ map: 'volcano', prog: { forest: 999 }, pending: [{ sp: 99999, map: 'forest' }, { sp: 3, map: 'volcano', id: '"><x', stop: 1, lvl: 4 }], bank: 'x' });
  assert.equal(q.map, 'forest'); assert.equal(q.prog.forest, KM.forest); assert.equal(q.pending.length, 1); assert.equal(q.pending[0].id, 'x'); assert.equal(q.bank, 0);
});
