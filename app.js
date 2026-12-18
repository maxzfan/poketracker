/* PokéTracker: real habits and tasks carry you along wild trails. No server: all data lives on this device. */
const KEY = 'poketracker.v1';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const dkey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dkey(new Date(y, m - 1, d + n)); };
const today = () => dkey();

/* ---------- Pokémon model ---------- */
const validSp = (sp) => Number.isInteger(sp) && sp >= 0 && sp < POKEMON.length;
const CHILDREN = Array.from({ length: POKEMON.length }, () => []);
const PARENT = new Array(POKEMON.length).fill(-1);
for (const [a, b] of EVOLUTIONS) { CHILDREN[a].push(b); PARENT[b] = a; }
const DEPTH = new Array(POKEMON.length).fill(0);
for (let i = 0; i < POKEMON.length; i++) { let p = i, d = 0; while (PARENT[p] >= 0) { d++; p = PARENT[p]; } DEPTH[i] = d; }
const EVO_LEVEL = [15, 30];
const EGG_ROOTS = [0, 1, 2, 3, 4].map((r) => POKEMON.map((p, i) => i).filter((i) => PARENT[i] < 0 && POKEMON[i][6] === r));
const GEN_MAX = [151, 251, 386, 493, 649, 721, 809, 905, 1025];
const genOf = (dex) => 1 + GEN_MAX.findIndex((m) => dex <= m);

// Species ids from the earlier 120-slot roster, used to migrate hatchday.v2 saves.
const V2_SPECIES = [0,1,2,3,4,5,6,7,8,9,10,11,15,16,17,28,29,30,31,32,33,42,43,44,59,60,61,62,63,64,65,66,67,73,74,75,80,81,461,91,92,93,110,111,463,115,116,229,146,147,148,151,152,153,154,155,156,157,158,159,178,179,180,186,187,188,219,220,472,245,246,247,251,252,253,254,255,256,257,258,259,269,270,271,279,280,281,303,304,305,327,328,329,370,371,372,373,374,375,386,387,388,389,390,391,392,393,394,395,396,397,402,403,404,442,443,444,632,633,634];

/* ---------- state ---------- */
const blank = () => ({ name: 'Trainer', tasks: [], habits: [], log: {}, eggs: {}, eggCount: 0, critters: [], seen: [], buddy: null, xp: 0, rival: null, record: { w: 0, l: 0 }, lastBattle: null, quest: QUEST.blank() });

function normalizeCritter(c) {
  if (!c || typeof c !== 'object' || !validSp(c.sp)) return null;
  return {
    id: c.id || uid(), sp: c.sp,
    lvl: Math.max(1, Math.min(60, Math.floor(+c.lvl) || 1)),
    xp: Math.max(0, +c.xp || 0), shiny: !!c.shiny,
    date: /^\d{4}-\d\d-\d\d$/.test(c.date) ? c.date : today(),
    ...(MAPS.some((m) => m.id === c.from) ? { from: c.from } : {}),
  };
}
function normalizeRival(r) {
  if (!r || typeof r !== 'object') return null;
  return {
    ...r,
    seen: [...new Set((Array.isArray(r.seen) ? r.seen : []).filter(validSp))],
    c: (Array.isArray(r.c) ? r.c : []).filter((x) => Array.isArray(x) && validSp(x[0]) && Number.isInteger(x[1]) && x[1] >= 1 && x[1] <= 60).slice(0, 60)
      .map((x) => [x[0], x[1], x[2] ? 1 : 0]),
  };
}
function normalizeCurrent(raw) {
  const s = Object.assign(blank(), raw);
  s.critters = (Array.isArray(raw.critters) ? raw.critters : []).map(normalizeCritter).filter(Boolean);
  s.seen = [...new Set((Array.isArray(raw.seen) ? raw.seen : []).filter(validSp))];
  s.rival = normalizeRival(raw.rival);
  s.quest = QUEST.normalize(raw.quest);
  return s;
}
function migrateV2(raw) {
  const s = Object.assign(blank(), raw);
  const mapSeen = (sp) => (Number.isInteger(sp) && sp >= 0 && sp < 120 ? V2_SPECIES[sp] : sp);
  s.critters = (Array.isArray(raw.critters) ? raw.critters : []).map((c) => {
    if (!c) return null;
    if (validSp(c.sp)) return normalizeCritter(c);
    if (!Number.isInteger(c.fam) || c.fam < 0 || c.fam >= 40) return null;
    const stage = c.lvl >= 30 ? 3 : c.lvl >= 15 ? 2 : 1;
    return normalizeCritter({ ...c, sp: V2_SPECIES[c.fam * 3 + stage - 1] });
  }).filter(Boolean);
  s.seen = [...new Set((Array.isArray(raw.seen) ? raw.seen : []).map(mapSeen).filter(validSp))];
  if (raw.rival) {
    const r = raw.rival;
    const oldCode = (x) => {
      if (!Array.isArray(x) || !Number.isInteger(x[0]) || x[0] < 0 || x[0] >= 40) return x;
      const lvl = Math.max(1, Math.min(60, +x[1] || 1));
      const stage = lvl >= 30 ? 3 : lvl >= 15 ? 2 : 1;
      return [V2_SPECIES[x[0] * 3 + stage - 1], lvl, x[2] ? 1 : 0];
    };
    s.rival = normalizeRival({
      ...r,
      seen: (Array.isArray(r.seen) ? r.seen : []).map(mapSeen),
      c: (Array.isArray(r.c) ? r.c : []).map(oldCode),
    });
  }
  return s;
}

let S = blank();
try {
  const saved = localStorage.getItem(KEY);
  if (saved) S = normalizeCurrent(JSON.parse(saved));
  else {
    const old2 = JSON.parse(localStorage.getItem('hatchday.v2') || 'null');
    if (old2) { S = migrateV2(old2); localStorage.setItem(KEY, JSON.stringify(S)); }
    else {
      const old = JSON.parse(localStorage.getItem('hatchday.v1') || 'null');
      if (old) S = Object.assign(blank(), { name: old.name || 'Trainer', tasks: old.tasks || [], habits: old.habits || [], log: old.log || {}, xp: old.xp || 0 });
    }
  }
} catch (e) { /* start fresh */ }
S.quest = QUEST.normalize(S.quest);
const normalizeTask = (t) => ({ ...t, gave: t.gave && MAPS.some((m) => m.id === t.gave.map) && +t.gave.km > 0 ? { km: Math.min(1.5, +t.gave.km), map: t.gave.map, date: String(t.gave.date).slice(0, 10) } : undefined, prio: Math.max(1, Math.min(3, +t.prio || 3)), effort: Math.max(1, Math.min(3, +t.effort || 1)) });
S.tasks = S.tasks.filter((t) => t && typeof t === 'object').map(normalizeTask);
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
let tab = 'quest', showDone = false, dexQuery = '', dexGen = 0;

/* ---------- rng / hash ---------- */
function hash(a, b, c) {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function seeded(str) {
  let s = 2166136261;
  for (const ch of str) s = Math.imul(s ^ ch.charCodeAt(0), 16777619);
  return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------- stats / evolution ---------- */
const xpNeed = (lvl) => 40 + lvl * 10;
function statsOf(c) {
  const row = POKEMON[c.sp];
  const mul = (1 + c.lvl / 40) * (c.shiny ? 1.05 : 1);
  const hp = Math.round(row[3] * 1.5 * mul), atk = Math.round(row[4] * mul), spd = Math.round(row[5] * mul);
  return { hp, atk, spd, power: hp + atk + spd };
}
const byPower = (list) => [...list].sort((a, b) => statsOf(b).power - statsOf(a).power);
const nameOf = (c) => POKEMON[c.sp][0];
const typesOf = (c) => POKEMON[c.sp][2];
const dexOf = (c) => c.sp + 1;
function markSeen(c) { if (!S.seen.includes(c.sp)) { S.seen.push(c.sp); return true; } return false; }
function pickChild(c, kids) {
  if (kids.length === 1) return kids[0];
  let h = 0; for (const ch of String(c.id || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return kids[(h + c.sp * 7 + c.lvl) % kids.length];
}
function autoEvolve(c) {
  for (let guard = 0; guard < 4; guard++) {
    const need = EVO_LEVEL[DEPTH[c.sp]]; if (need === undefined || c.lvl < need) break;
    const kids = CHILDREN[c.sp]; if (!kids.length) break;
    c.sp = pickChild(c, kids);
  }
}
function evoInfo(sp) {
  const parent = PARENT[sp], kids = CHILDREN[sp], parts = [];
  if (parent >= 0) parts.push(`Evolves from ${POKEMON[parent][0]} at Lv ${EVO_LEVEL[DEPTH[parent]]}.`);
  if (kids.length) parts.push(`Evolves into ${kids.map((k) => POKEMON[k][0]).join(' / ')} at Lv ${EVO_LEVEL[DEPTH[sp]]}.`);
  return parts.length ? parts.join(' ') : 'Does not evolve.';
}

/* ---------- sprites ---------- */
const spriteFor = (sp, shiny) => `sprites/${shiny ? 'shiny' : 'normal'}/${POKEMON[sp][1]}.png`;
const avatar = () => `<div class="avatar" aria-hidden="true">${esc([...S.name][0] || 'T').toUpperCase()}</div>`;
const sprImg = (c, cls = '') => `<img class="spr ${cls}" src="${spriteFor(c.sp, c.shiny)}" alt="">`;
const typeTags = (c) => typesOf(c).map((t) => `<span class="ty" style="background:${TYPES[t].c}">${t}</span>`).join('');

/* ---------- habits / eggs ---------- */
function progress(date) {
  const log = S.log[date] || {}, done = S.habits.filter((h) => log[h.id]);
  return { done, total: S.habits.length, pct: S.habits.length ? done.length / S.habits.length : 0 };
}
const tierOf = (pct) => (pct >= 1 ? 3 : pct >= 0.8 ? 2 : pct >= 0.5 ? 1 : 0);
const nextBuffed = () => 7 - (S.eggCount % 7);                 // 1 => the next egg is buffed
function eggDate() {                                            // yesterday's unhatched egg comes first
  const y = addDays(today(), -1);
  return !S.eggs[y] && progress(y).done.length ? y : today();
}
function hatch(date) {
  const p = progress(date); if (!p.done.length || S.eggs[date]) return null;
  const buffed = nextBuffed() === 1;
  const tier = Math.min(4, tierOf(p.pct) + (buffed ? 1 : 0));
  const w = EGG_POOL[tier]; let roll = Math.random() * 100, rar = 0;
  for (let i = 0; i < 5; i++) { if (roll < w[i]) { rar = i; break; } roll -= w[i]; }
  const pool = EGG_ROOTS[rar];
  const root = pool[Math.floor(Math.random() * pool.length)];
  const lvl = Math.max(1, EGG_LEVEL[tier] + (buffed ? 5 : 0));
  let chance = 0.02;
  if (buffed) chance *= 2;
  const c = { id: uid(), sp: root, lvl, xp: 0, shiny: Math.random() < Math.min(0.3, chance), date };
  autoEvolve(c);
  S.critters.push(c); const isNew = markSeen(c);
  if (!S.buddy) S.buddy = c.id;
  S.eggs[date] = { tier, buffed, id: c.id }; S.eggCount++; save();
  return { c, tier, buffed, isNew };
}
function gainXp(n) {
  S.xp += n;
  const b = S.critters.find((c) => c.id === S.buddy); if (!b) return '';
  const before = b.sp, old = nameOf(b);
  b.xp += n; while (b.xp >= xpNeed(b.lvl) && b.lvl < 60) { b.xp -= xpNeed(b.lvl); b.lvl++; }
  autoEvolve(b);
  const evolved = b.sp !== before;
  if (evolved) markSeen(b);
  return evolved ? `${old} evolved into ${nameOf(b)}!` : `${nameOf(b)} +${n} XP`;
}
function streak(h) {
  let d = today(), n = 0; if (!(S.log[d] || {})[h.id]) d = addDays(d, -1);
  while ((S.log[d] || {})[h.id]) { n++; d = addDays(d, -1); }
  return n;
}
const trainerLevel = () => Math.floor(Math.sqrt(S.xp / 50)) + 1;

/* ---------- rendering ---------- */
function eggCard() {
  const date = eggDate(), p = progress(date), hatched = S.eggs[today()], isY = date !== today();
  const nb = nextBuffed(), buffed = nb === 1 && !(hatched && !isY);
  const tier = Math.min(4, tierOf(p.pct) + (buffed ? 1 : 0));
  let h;
  if (hatched && !isY) {
    const c = S.critters.find((x) => x.id === hatched.id);
    h = `<div class="egg">${c ? sprImg(c) : ''}<div class="info"><div class="ttl"><span>Today's egg hatched</span></div>
      <small>${c ? esc(nameOf(c)) + ' joined you. ' : ''}${nb === 1 ? 'The next egg is buffed.' : `Buffed egg in ${nb} eggs.`}</small></div></div>`;
  } else {
    const segs = Array.from({ length: Math.max(p.total, 1) }, (_, i) => `<i class="${i < p.done.length ? 'on' : ''}"></i>`).join('');
    h = `<div class="egg"><span class="eggimg t${tier} ${buffed ? 'buffed' : ''} ${p.done.length ? 'wob' : ''}"></span>
      <div class="info"><div class="ttl"><span>${isY ? "Yesterday's" : "Today's"} egg</span><span class="r${tier}">${p.total ? RARITY[tier] : ''}</span></div>
      <div class="bar">${segs}</div>
      <small>${p.total ? `${p.done.length}/${p.total} habits · ${buffed ? 'buffed now' : `buffed in ${nb} eggs`}` : 'Add habits to earn a daily egg.'}</small></div>
      <button data-a="hatch" ${p.done.length ? '' : 'disabled'}>Hatch</button></div>`;
  }
  return `<div class="box">${h}</div>`;
}

const PR = ['', 'P1', 'P2', 'P3'], URGENCY = ['', 'urgent', 'soon', 'not urgent'], EFFORT = ['', 'Easy', 'Medium', 'Hard'], TASK_XP = [0, 40, 30, 20];
/* Task checkbox: ring colour is urgency (red, yellow, green), ring count is effort (1 to 3). */
const taskChk = (t) => `<button class="chk tk p${t.prio} e${t.effort} ${t.done ? 'on' : ''}" data-a="tdone" data-id="${t.id}" aria-label="${t.done ? 'Reopen' : 'Finish'} ${esc(t.title)}: ${PR[t.prio]} ${URGENCY[t.prio]}, ${EFFORT[t.effort].toLowerCase()}">${t.done ? svg('check') : ''}</button>`;
function dueLabel(d) {
  const t = today(); if (d === t) return 'Today'; if (d === addDays(t, 1)) return 'Tomorrow'; if (d === addDays(t, -1)) return 'Yesterday';
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(y, m - 1, dd).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function taskRow(t) {
  const late = t.due && t.due < today() && !t.done;
  return `<div class="row ${t.done ? 'done' : ''}">${taskChk(t)}
    <div class="body" data-a="tedit" data-id="${t.id}"><div class="t">${esc(t.title)}</div>
    <div class="m"><span>${PR[t.prio]}</span><span>${EFFORT[t.effort]}</span>${t.due ? `<span class="${late ? 'late' : ''}">${dueLabel(t.due)}</span>` : ''}${t.done ? '' : `<span>${fmt(TASK_KM[t.effort])} km</span>`}</div></div></div>`;
}
function viewTasks() {
  const t = today(), open = S.tasks.filter((x) => !x.done).sort((a, b) => a.prio - b.prio || (a.due || '9').localeCompare(b.due || '9'));
  const groups = [['Overdue', open.filter((x) => x.due && x.due < t)], ['Today', open.filter((x) => x.due === t)],
    ['Upcoming', open.filter((x) => x.due && x.due > t).sort((a, b) => a.due.localeCompare(b.due))], ['Inbox', open.filter((x) => !x.due)]];
  const done = S.tasks.filter((x) => x.done);
  let h = `<form class="add" data-f="quick"><input name="title" placeholder="Add a task" aria-label="New task" autocomplete="off" maxlength="120"><button>Add</button></form>`;
  if (!S.tasks.length) h += `<div class="box empty">No tasks yet. Finishing them is what moves you along the trail: 0.5 km for an easy one, 1 km for medium, 1.5 km for hard, up to 3 km a day.</div>`;
  for (const [name, list] of groups) if (list.length) h += `<h2 class="${name === 'Overdue' ? 'late' : ''}">${name} (${list.length})</h2><div class="box">${list.map(taskRow).join('')}</div>`;
  if (done.length) h += `<button class="link" data-a="toggledone">${showDone ? 'Hide' : 'Show'} completed (${done.length})</button>${showDone ? `<div class="box">${done.slice(-30).reverse().map(taskRow).join('')}</div><button class="link" data-a="cleardone">Clear completed</button>` : ''}`;
  return h;
}
function viewHabits() {
  const log = S.log[today()] || {};
  let h = eggCard() + `<h2>Today's habits</h2>`;
  if (!S.habits.length) h += `<div class="box empty">Add the things you want to do every day. The more of them you finish, the better today's egg.</div>`;
  else h += `<div class="box">${S.habits.map((x) => { const on = !!log[x.id], s = streak(x); return `<div class="row ${on ? 'done' : ''}">
    <button class="chk ${on ? 'on' : ''}" data-a="hdone" data-id="${x.id}">${on ? '✓' : ''}</button>
    <div class="body" data-a="hedit" data-id="${x.id}"><div class="t">${esc(x.name)}</div>
    ${s ? `<div class="m"><span>${s}-day streak</span></div>` : ''}</div></div>`; }).join('')}</div>`;
  h += `<button data-a="hnew">New habit</button>
    <h2>How it adds up</h2><div class="box note">Habits fill today's egg. Finish all of them for an Epic egg, 80% for Rare, half for Uncommon. Every seventh egg is buffed: a rarer Pokémon, five levels higher, with double the shiny odds.<br><br>Tasks are what move you along the trail.</div>`;
  return h;
}
function critterCard(c, action = 'cview') {
  return `<div class="card" data-a="${action}" data-id="${c.id || ''}">${c.shiny ? '<span class="star">★</span>' : ''}${sprImg(c)}<b>${esc(nameOf(c))}</b>Lv${c.lvl} · ${statsOf(c).power}</div>`;
}
function battleTeam(team, label) {
  return `<div class="side"><div class="who">${esc(label)}</div>${team.map((f) => {
    const c = f.c, pct = f.max ? Math.max(0, Math.min(100, Math.round((f.hp / f.max) * 100))) : 100;
    const col = pct > 50 ? 'var(--good)' : pct > 20 ? '#e2b64a' : 'var(--bad)';
    return `<div class="fighter ${pct <= 0 ? 'faint' : ''}">${sprImg(c)}<div style="flex:1;min-width:0"><div class="fname">${esc(nameOf(c))}</div><div class="hp"><i style="width:${pct}%;background:${col}"></i></div></div></div>`;
  }).join('')}</div>`;
}
function viewMe() {
  const buddy = S.critters.find((c) => c.id === S.buddy), top = byPower(S.critters).slice(0, 6);
  const shinies = S.critters.filter((c) => c.shiny).length;
  let h = `<div class="box"><div class="prof">${avatar()}
    <div style="flex:1;min-width:0"><div class="nm">${esc(S.name)}</div>Trainer Lv ${trainerLevel()} · ${S.xp} XP<br>
    ${buddy ? `<span class="buddy">${sprImg(buddy)} Buddy: ${esc(nameOf(buddy))} Lv${buddy.lvl}</span><div class="xp"><i style="width:${Math.round((buddy.xp / xpNeed(buddy.lvl)) * 100)}%"></i></div>` : 'No buddy yet — hatch an egg!'}</div></div>
    <div class="stats"><div><b>${S.seen.length}/${POKEMON.length}</b>Pokédex</div><div><b>${S.eggCount}</b>eggs</div><div><b>${shinies}</b>shiny</div></div>
    <div class="btns"><button class="sec" data-a="rename">Rename</button></div></div>`;
  h += `<h2>Strongest Pokémon</h2>${top.length ? `<div class="team">${top.map((c) => critterCard(c)).join('')}</div>` : `<div class="box empty">Your strongest Pokémon show up here.</div>`}`;
  // friend / rival
  h += `<h2>Friend</h2><div class="box">`;
  if (S.rival) {
    const r = S.rival, rt = byPower(r.c.map(([sp, lvl, shiny]) => ({ sp, lvl, shiny: !!shiny }))).slice(0, 3);
    h += `<div class="nm">${esc(r.n)} · Lv ${Math.floor(Math.sqrt(r.xp / 50)) + 1}</div>
      Dex ${r.seen.length}/${POKEMON.length} · ${r.eggs} eggs · ${r.c.length} Pokémon · synced ${dueLabel(r.at)}<br>You: ${S.record.w}W – ${S.record.l}L
      <div class="team" style="margin-top:8px">${rt.map((c) => critterCard(c, 'none')).join('')}</div>
      <div class="btns"><button class="red" data-a="battle" ${S.critters.length && r.c.length ? '' : 'disabled'}>Battle</button><button class="sec" data-a="rivaldex">Their Pokédex</button></div>`;
  } else h += `<div class="note">Send your code to a friend and paste theirs here to compare Pokémon and battle.</div>`;
  h += `<div class="btns"><button data-a="share">Share my code</button><button class="sec" data-a="import">Paste a code</button></div></div>`;
  // dex
  const genOpts = Array.from({ length: 9 }, (_, i) => `<option value="${i + 1}" ${dexGen === i + 1 ? 'selected' : ''}>Gen ${i + 1}</option>`).join('');
  h += `<h2>Pokédex, ${S.seen.length} of ${POKEMON.length}</h2>
    <div class="dexctrl"><input id="dexq" placeholder="Search name or #…" autocomplete="off" value="${esc(dexQuery)}"><select id="dexgen" aria-label="Filter by generation"><option value="0" ${dexGen === 0 ? 'selected' : ''}>All gens</option>${genOpts}</select></div>
    <div class="grid" id="dexgrid">${dexGrid(S.seen, S.critters, dexQuery, dexGen)}</div>
    <h2>Scenery detail</h2><div class="seg">${[['auto', 'Automatic'], ['high', 'Full'], ['light', 'Light']].map(([k, l]) => `<button data-a="quality" data-v="${k}" class="${S.quest.quality === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <h2>Data</h2><div class="btns"><button class="sec" data-a="backup">Back up</button><button class="sec" data-a="restore">Restore</button></div>`;
  return h;
}
function dexGrid(seen, critters, query = '', gen = 0) {
  const seenSet = new Set(seen), shinySet = new Set(critters.filter((c) => c.shiny).map((c) => c.sp));
  const q = String(query || '').trim().toLowerCase().replace(/^#/, '');
  const numeric = /^\d+$/.test(q) ? Number(q) : null;
  let h = '';
  for (let sp = 0; sp < POKEMON.length; sp++) {
    const dex = sp + 1;
    if (gen && genOf(dex) !== gen) continue;
    if (q) {
      const name = POKEMON[sp][0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (numeric !== null ? dex !== numeric : !name.includes(q)) continue;
    }
    const got = seenSet.has(sp), sh = got && shinySet.has(sp);
    h += `<div class="cell ${got ? '' : 'un'}" title="${esc(POKEMON[sp][0])}" ${got ? `data-a="dview" data-sp="${sp}"` : ''}>${sh ? '<span class="star">★</span>' : ''}<img class="spr" loading="lazy" decoding="async" src="${spriteFor(sp, sh)}" alt="">#${String(dex).padStart(3, '0')}</div>`;
  }
  return h || `<div class="box empty" style="grid-column:1/-1">No Pokémon match that search.</div>`;
}
function refreshDexGrid() {
  const g = $('#dexgrid');
  if (g) g.innerHTML = dexGrid(S.seen, S.critters, dexQuery, dexGen);
}
function render() {
  const m = mapById(S.quest.map); document.documentElement.style.setProperty('--acc', m.accent);
  document.body.dataset.tab = tab; document.body.classList.toggle('meeting', !!meeting && tab === 'quest');
  $('#view').innerHTML = tab === 'quest' ? viewQuest() : tab === 'tasks' ? viewTasks() : tab === 'habits' ? viewHabits() : viewMe();
  document.querySelectorAll('#tabs button').forEach((b) => { b.classList.toggle('on', b.dataset.tab === tab); b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false'); });
  syncTrail();
}

/* ---------- modal / toast ---------- */
function modal(html) { $('#toast').hidden = true; $('#modal').classList.remove('tall'); $('#modal').innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; $('#modal').hidden = false; }
function closeModal() { $('#modal').hidden = true; $('#modal').classList.remove('tall'); $('#modal').innerHTML = ''; }
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2600); }
const seg = (name, labels, val) => `<div class="seg" data-seg="${name}">${labels.map((l, i) => `<button type="button" data-a="seg" data-v="${i + 1}" class="${val === i + 1 ? 'on' : ''}">${l}</button>`).join('')}</div><input type="hidden" name="${name}" value="${val}">`;

function taskForm(t) {
  modal(`<form data-f="task" data-id="${t ? t.id : ''}"><h2 style="margin-top:0">${t ? 'Edit' : 'New'} task</h2>
    <label>Title</label><input name="title" value="${t ? esc(t.title) : ''}" maxlength="120" required>
    <label>Priority</label>${seg('prio', ['P1 urgent', 'P2 soon', 'P3 can wait'], t ? t.prio : 3)}
    <label>Effort</label>${seg('effort', ['Easy', 'Medium', 'Hard'], t ? t.effort : 1)}
    <label>Due</label><input type="date" name="due" value="${t && t.due ? t.due : ''}">
    <div class="btns"><button>Save</button><button type="button" class="sec" data-a="close">Cancel</button>${t ? `<button type="button" class="red" data-a="tdel" data-id="${t.id}">Delete</button>` : ''}</div></form>`);
}
function habitForm(h) {
  modal(`<form data-f="habit" data-id="${h ? h.id : ''}"><h2 style="margin-top:0">${h ? 'Edit' : 'New'} habit</h2>
    <label>Name</label><input name="name" value="${h ? esc(h.name) : ''}" maxlength="60" required placeholder="e.g. Read 20 pages">
    <div class="btns"><button>Save</button><button type="button" class="sec" data-a="close">Cancel</button>${h ? `<button type="button" class="red" data-a="hdel" data-id="${h.id}">Delete</button>` : ''}</div></form>`);
}
function critterModal(c, owned) {
  const s = statsOf(c), row = POKEMON[c.sp];
  modal(`<div class="center"><div class="sub">#${String(dexOf(c)).padStart(3, '0')} · Gen ${genOf(dexOf(c))} · ${RARITY[row[6]]}</div>
    ${sprImg(c, 'big')}<div class="big-name">${c.shiny ? '★ ' : ''}${esc(nameOf(c))}</div>${typeTags(c)}
    <div style="margin-top:8px">${owned ? `Level ${c.lvl} · ${c.from ? `met in ${mapById(c.from).name}` : 'hatched'}, ${dueLabel(c.date)}` : evoInfo(c.sp)}</div>
    ${owned ? `<div class="stats"><div><b>${s.hp}</b>health</div><div><b>${s.atk}</b>attack</div><div><b>${s.spd}</b>speed</div></div>
    <div style="margin-top:8px">${evoInfo(c.sp)} Your buddy earns XP from finished tasks.</div>` : ''}</div>
    <div class="btns">${owned && S.buddy !== c.id ? `<button data-a="buddy" data-id="${c.id}">Make buddy</button>` : ''}${owned && S.critters.length > 1 ? `<button class="red" data-a="release" data-id="${c.id}">Release</button>` : ''}<button class="sec" data-a="close">Close</button></div>`);
}
function hatchModal(res) {
  modal(`<div class="center"><div class="sub">The egg is hatching</div><span class="big eggimg t${res.tier} ${res.buffed ? 'buffed' : ''} shake"></span></div>`);
  setTimeout(() => {
    const c = res.c;
    modal(`<div class="center"><div class="sub r${res.tier}">${res.buffed ? 'Buffed ' : ''}${RARITY[res.tier]} egg</div>
      ${sprImg(c, 'big pop')}<div class="big-name">${c.shiny ? 'Shiny ' : ''}${esc(nameOf(c))}</div>${typeTags(c)}
      <div style="margin-top:8px"><span class="r${POKEMON[c.sp][6]}"><b>${RARITY[POKEMON[c.sp][6]]}</b></span> · Lv ${c.lvl} · Power ${statsOf(c).power}${res.isNew ? ' · <b>new to your Pokédex</b>' : ''}</div></div>
      <div class="btns"><button data-a="close">Continue</button></div>`);
  }, 1400);
}

/* ---------- friend code (no server: copy/paste or link) ---------- */
function b64(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64(s) { return decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))); }
function packSeen(seen) {
  const bytes = new Uint8Array(Math.ceil(POKEMON.length / 8));
  for (const sp of seen) if (validSp(sp)) bytes[sp >> 3] |= 1 << (sp & 7);
  let raw = ''; for (const b of bytes) raw += String.fromCharCode(b);
  return btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unpackSeen(s) {
  const t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(t + '='.repeat((4 - t.length % 4) % 4));
  if (raw.length < Math.ceil(POKEMON.length / 8)) throw new Error('bad');
  const out = [];
  for (let sp = 0; sp < POKEMON.length; sp++) if (raw.charCodeAt(sp >> 3) & (1 << (sp & 7))) out.push(sp);
  return out;
}
function myCode() {
  const c = byPower(S.critters).slice(0, 60).map((x) => [x.sp, x.lvl, x.shiny ? 1 : 0]);
  return 'PT1.' + b64(JSON.stringify({ n: S.name, xp: S.xp, eggs: S.eggCount, s: packSeen(S.seen), c, at: today() }));
}
function parseCode(raw) {
  const m = String(raw).match(/PT1\.([A-Za-z0-9_-]+)/); if (!m) throw new Error('bad');
  const o = JSON.parse(unb64(m[1]));
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (typeof o.n !== 'string' || !Array.isArray(o.c) || typeof o.s !== 'string') throw new Error('bad');
  return { n: o.n.slice(0, 20), xp: Math.max(0, +o.xp || 0), eggs: Math.max(0, +o.eggs || 0), at: /^\d{4}-\d\d-\d\d$/.test(o.at) ? o.at : today(),
    seen: unpackSeen(o.s), c: o.c.filter((x) => Array.isArray(x) && int(x[0], 0, POKEMON.length - 1) && int(x[1], 1, 60)).slice(0, 60).map((x) => [x[0], x[1], x[2] ? 1 : 0]) };
}
function importCode(raw) {
  try { S.rival = parseCode(raw); save(); closeModal(); render(); toast(`Linked with ${S.rival.n}!`); } catch (e) { toast("That code doesn't look right."); }
}
function typeMult(a, d) {
  const t = POKEMON[a.sp][2][0], D = POKEMON[d.sp][2];
  let m = 1;
  for (const u of D) {
    const row = TYPE_CHART[t];
    if (row.imm.includes(u)) m *= 0;
    else if (row.se.includes(u)) m *= 2;
    else if (row.nve.includes(u)) m *= 0.5;
  }
  return m;
}
function simulate(me, them) {                                   // auto-battle, 3v3, same result all day for the same teams
  const rnd = seeded(today() + [me.name, them.name].sort().join('|'));
  const mk = (t) => byPower(t.list).slice(0, 3).map((c) => { const s = statsOf(c); return { c, s, hp: s.hp, max: s.hp, o: t.name }; });
  const A0 = mk(me), B0 = mk(them), A = [...A0], B = [...B0], log = [];
  let rounds = 0;
  while (A.length && B.length && rounds++ < 100) {
    const a = A[0], b = B[0], order = a.s.spd === b.s.spd ? (rnd() < 0.5 ? [a, b] : [b, a]) : a.s.spd > b.s.spd ? [a, b] : [b, a];
    for (const x of order) {
      const y = x === a ? b : a; if (x.hp <= 0 || y.hp <= 0) continue;
      const m = typeMult(x.c, y.c), dmg = m === 0 ? 0 : Math.max(1, Math.round(x.s.atk * 0.45 * m * (0.85 + rnd() * 0.15)));
      y.hp -= dmg;
      if (m === 0) log.push(`${esc(x.o)}'s ${esc(nameOf(x.c))} attacks ${esc(nameOf(y.c))}, but it had no effect!`);
      else log.push(`${esc(x.o)}'s ${esc(nameOf(x.c))} hits ${esc(nameOf(y.c))} for ${dmg}${m > 1 ? ' — super effective!' : m < 1 ? ' — resisted.' : '.'}`);
      if (y.hp <= 0) log.push(`<b>${esc(y.o)}'s ${esc(nameOf(y.c))} fainted!</b>`);
    }
    if (a.hp <= 0) A.shift(); if (b.hp <= 0) B.shift();
  }
  if (A.length && B.length) {
    const hp = (t) => t.reduce((s, x) => s + Math.max(0, x.hp), 0);
    const win = hp(A) >= hp(B);
    log.push(`<b>Time! ${win ? 'You win' : 'You lose'} on remaining HP.</b>`);
    return { win, log, A: A0, B: B0 };
  }
  return { win: A.length > 0, log, A: A0, B: B0 };
}

/* ---------- quest: trail, map, encounters ---------- */
let meeting = null, trailOn = false, trailFailed = false;
const fmt = (n) => String(Math.round(n * 10) / 10);
const trailCtx = () => ({ seen: new Set(S.seen), shiny: 0.02 });
const wildFor = (e) => { const c = { id: e.id, sp: e.sp, lvl: e.lvl, shiny: e.shiny }; autoEvolve(c); return c; };
const icon = { map: '<path d="M9 4 3 6.5v13L9 17l6 3 6-2.500v-13L15 7 9 4Zm0 0v13m6-10v13"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', back: '<path d="M15 5l-7 7 7 7"/>' };
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icon[k]}</svg>`;

function moved(xpText, r) {                                     // one message for everything a finished habit or task did
  const bits = []; if (r && r.km) bits.push(r.banked ? `${fmt(r.km)} km saved for your next map` : `Walked ${fmt(r.km)} km`);
  if (r && r.met.length) bits.push(r.met.length > 1 ? `${r.met.length} Pokémon ahead` : 'a Pokémon is ahead'); if (xpText) bits.push(xpText);
  if (bits.length) toast(bits.join(' · '));
  if (r && r.completed) setTimeout(() => arrived(r), tab === 'quest' && trailOn ? 5200 : 700);
}
function arrived(r) {
  if (!$('#modal').hidden) return void setTimeout(() => arrived(r), 1500);
  const m = r.completed, trek = S.quest.done[m.id], more = QUEST.poolOf(m.id, trek).length - QUEST.poolOf(m.id, trek - 1).length;
  modal(`<h2>You finished ${m.name}</h2><p class="note">${m.km} km, walked one task at a time. Something rare is waiting at the end of the trail.</p>
    ${r.opened.map((o) => `<button class="place" data-a="map" data-id="${o.id}"><canvas data-chart="${o.id}" width="640" height="256"></canvas><b>${o.name} is open</b><span>${QUEST.rootsOf(o.id).length} families of Pokémon you can't meet anywhere else</span></button>`).join('')}
    ${more > 0 ? `<p class="note">Walk ${m.name} again and ${more} rarer Pokémon can appear.</p>` : ''}
    <div class="btns"><button data-a="map" data-id="${(r.opened[0] || m).id}">Pick a map</button><button class="sec" data-a="close">Stay a while</button></div>`);
  drawCharts();
}
function viewQuest() {
  const q = S.quest, m = mapById(q.map), at = q.prog[m.id] || 0, end = QUEST.finished(q);
  if (meeting) return viewMeeting();
  const ready = QUEST.ready(q, today()), next = ready[ready.length - 1], n = QUEST.stops(m);
  const ticks = Array.from({ length: n + 1 }, (_, i) => { const here = QUEST.waiting(q).some((e) => e.stop === i); return `<i class="${here ? 'wild' : i * STOP_KM <= at + 0.01 ? 'past' : ''}" style="left:${(i / n) * 100}%"></i>`; }).join('');
  const toGo = Math.ceil((at + 0.011) / STOP_KM) * STOP_KM - at, left = KM_DAY - (q.day.date === today() ? q.day.km : 0);
  const todo = S.tasks.filter((x) => !x.done).sort((a, b) => a.prio - b.prio || (a.due || '9').localeCompare(b.due || '9'));
  let card = '';
  if (next) { const c = wildFor(next); card = `<button class="wild-card" data-a="approach" data-id="${next.id}">${sprImg(c)}<span><b>${esc(nameOf(c))}</b>${S.seen.includes(c.sp) ? 'is by the trail' : 'is new to you'}${ready.length > 1 ? `, and ${ready.length - 1} more nearby` : ''}</span><em>Approach</em></button>`; }
  if (end) card += `<button class="wide" data-a="map">Choose your next map${q.bank ? ` (${fmt(q.bank)} km saved)` : ''}</button>`;
  const rows = todo.slice(0, 3).map((t) => `<div class="step">${taskChk(t)}<span>${esc(t.title)}</span>${left > 0 ? `<small>${fmt(QUEST.taskKm(q, t.effort, today()))} km</small>` : ''}</div>`).join('');
  const foot = (left > 0 ? '' : `<p class="note">You've walked today's ${KM_DAY} km. The trail picks up again tomorrow.</p>`)
    + (todo.length ? rows + (todo.length > 3 ? `<button class="link" data-a="tab" data-tab="tasks">${todo.length - 3} more ${todo.length - 3 === 1 ? 'task' : 'tasks'}</button>` : '')
      : left > 0 ? `<p class="note">${S.tasks.length ? 'Nothing left on your list. Add a task to keep walking.' : 'Finishing real tasks moves you down this trail. Add the first one to start walking.'}</p><button class="wide" data-a="tab" data-tab="tasks">Add a task</button>` : '');
  return `<header class="place-head"><div><h1>${m.name}</h1><p>${end ? 'You reached the end' : `${fmt(at)} of ${m.km} km, next stop in ${fmt(toGo)} km`}</p></div><button class="round" data-a="map" aria-label="Open the map">${svg('map')}</button></header>
    ${trailFailed ? '<p class="note fallback">This device can\'t show the 3D trail. Everything else still works.</p>' : ''}
    <section class="dock"><div class="line" role="img" aria-label="${fmt(at)} of ${m.km} kilometres"><u style="width:${(at / m.km) * 100}%"></u>${ticks}<s style="left:${(at / m.km) * 100}%"></s></div>${card}${foot}</section>`;
}
function viewMeeting() {
  const e = S.quest.pending.find((x) => x.id === meeting.id); if (!e) { meeting = null; return viewQuest(); }
  const c = wildFor(e), pips = Array.from({ length: TRUST_NEEDED }, (_, i) => `<i class="${i < meeting.trust ? 'on' : ''}"></i>`).join('');
  return `<header class="place-head"><button class="round" data-a="leave" aria-label="Back to the trail">${svg('back')}</button><div class="who-is"><h1>${c.shiny ? 'Shiny ' : ''}${esc(nameOf(c))}</h1><p>Level ${c.lvl} ${typeTags(c)}</p></div></header>
    <section class="dock"><div class="trust"><span>Trust</span><div class="pips" role="img" aria-label="${meeting.trust} of ${TRUST_NEEDED}">${pips}</div><small>${meeting.turns} ${meeting.turns === 1 ? 'try' : 'tries'} left</small></div>
    <p class="mood" aria-live="polite">${meeting.good === undefined ? '' : meeting.good ? 'It relaxes. ' : 'That unsettled it. '}${meeting.mood.text}</p>
    <div class="acts"><button data-a="respond" data-v="wait">Wait quietly</button><button data-a="respond" data-v="food">Offer food</button><button data-a="respond" data-v="near">Step closer</button></div></section>`;
}
function respondTo(act) {
  const e = meeting && S.quest.pending.find((x) => x.id === meeting.id); if (!e || meeting.state !== 'on') return;
  QUEST.respond(meeting, act);
  if (meeting.state === 'on') return render();
  const c = normalizeCritter({ ...wildFor(e), id: uid(), xp: 0, date: today(), from: e.map }), won = meeting.state === 'won'; meeting = null;
  if (won) {
    S.quest.pending = S.quest.pending.filter((x) => x !== e); S.critters.push(c); const isNew = markSeen(c); if (!S.buddy) S.buddy = c.id; save(); render();
    modal(`<div class="center">${sprImg(c, 'big pop')}<div class="big-name">${c.shiny ? 'Shiny ' : ''}${esc(nameOf(c))} trusts you</div>${typeTags(c)}<p class="note">Level ${c.lvl} · ${RARITY[POKEMON[c.sp][6]]}${isNew ? ' · <b>new to your Pokédex</b>' : ''}</p></div>
      <div class="btns"><button data-a="close">Continue</button>${S.buddy === c.id ? '' : `<button class="sec" data-a="buddy" data-id="${c.id}">Make buddy</button>`}</div>`);
  } else { e.rest = today(); save(); render(); toast(`${nameOf(c)} wandered off. It will be back tomorrow.`); }
}
/* the drawn map */
const charts = {};
function drawCharts() {
  document.querySelectorAll('canvas[data-chart]').forEach((cv, n) => { const id = cv.dataset.chart; setTimeout(() => { if (!cv.isConnected) return; const c = charts[id] = charts[id] || TERRAIN.chart(id, mapById(id).km * TERRAIN.UNIT, 420), k = Math.min(c.width / cv.width, c.height / cv.height), w = cv.width * k, h = cv.height * k; cv.getContext('2d').drawImage(c, (c.width - w) / 2, (c.height - h) / 2, w, h, 0, 0, cv.width, cv.height); cv.classList.add('in'); }, 30 + n * 60); });
}
function mapSheet(id) {
  const q = S.quest, m = mapById(id), open = QUEST.unlocked(q, m), here = q.map === m.id, at = q.prog[m.id] || 0, end = QUEST.finished(q, m.id), len = m.km * TERRAIN.UNIT, A = TERRAIN.aspect(m.id, len), pt = (km) => { const [x, y] = TERRAIN.onChart(m.id, len, km); return [x, y * A]; };
  const path = (a, b) => { const o = []; for (let k = a; k <= b + 0.001; k += 0.15) o.push(pt(Math.min(k, b)).map((n) => n.toFixed(2)).join(' ')); return o.length ? 'M' + o.join('L') : ''; };
  const dots = Array.from({ length: QUEST.stops(m) + 1 }, (_, i) => { const [x, y] = pt(i * STOP_KM), w = QUEST.waiting(q, m.id).some((e) => e.stop === i); return `<circle cx="${x}" cy="${y}" r="${w ? 1.15 : 0.7}" class="${w ? 'wild' : i * STOP_KM <= at + 0.01 && q.started[m.id] ? 'past' : ''}"/>`; }).join('');
  const [mx, my] = pt(at), pool = QUEST.poolOf(m.id, q.done[m.id] || 0), met = pool.filter((r) => QUEST.familyOf(r).some((i) => S.seen.includes(i))), need = m.need - QUEST.completed(q);
  const order = [...pool].sort((a, b) => met.includes(b) - met.includes(a) || a - b);
  modal(`<div class="sheet-map" style="aspect-ratio:${(1 / A).toFixed(3)}"><canvas data-chart="${m.id}" width="800" height="${Math.round(800 * A)}"></canvas><svg viewBox="0 0 100 ${(100 * A).toFixed(2)}" aria-hidden="true"><path class="way" d="${path(0, m.km)}"/><path class="walked" d="${path(0, at)}"/>${dots}${open ? `<circle class="me" cx="${mx}" cy="${my}" r="1.7"/>` : ''}</svg></div>
    <h2>${m.name}</h2><p class="note">${m.blurb} ${m.km} km.${q.done[m.id] ? ` Finished ${q.done[m.id] === 1 ? 'once' : q.done[m.id] + ' times'}.` : at ? ` You're ${fmt(at)} km in.` : ''}</p>
    ${open ? `<button class="wide" data-a="go" data-id="${m.id}" ${here && !end ? 'disabled' : ''}>${end ? 'Walk it again' : here ? "You're here" : at ? `Return to kilometre ${fmt(at)}` : 'Set off'}</button>` : `<p class="locked">Finish ${need} more ${need === 1 ? 'map' : 'maps'} to open this one.</p>`}
    <div class="places">${MAPS.map((x) => `<button class="place ${x.id === m.id ? 'on' : ''} ${QUEST.unlocked(q, x) ? '' : 'shut'}" data-a="map" data-id="${x.id}"><canvas data-chart="${x.id}" width="320" height="128"></canvas><b>${x.name}</b><span>${QUEST.unlocked(q, x) ? (q.done[x.id] && QUEST.finished(q, x.id) ? 'Finished' : `${fmt(q.prog[x.id] || 0)} of ${x.km} km`) : `Opens after ${x.need} ${x.need === 1 ? 'map' : 'maps'}`}</span></button>`).join('')}</div>
    <h3>Lives here</h3><p class="note">${met.length} of ${pool.length} families met${(q.done[m.id] || 0) < 2 ? '. Finishing this map brings out rarer ones' : ''}.</p>
    <div class="grid">${order.slice(0, 20).map((r) => { const got = met.includes(r), sp = got ? QUEST.familyOf(r).find((i) => S.seen.includes(i)) : r; return `<div class="cell ${got ? '' : 'un'}"><img class="spr" loading="lazy" src="${spriteFor(sp, false)}" alt="${got ? esc(POKEMON[sp][0]) : 'Not met yet'}"></div>`; }).join('')}</div>${pool.length > 20 ? `<p class="note">and ${pool.length - 20} more</p>` : ''}
    <div class="btns"><button class="sec" data-a="close">Close</button></div>`);
  $('#modal').classList.add('tall'); drawCharts();
}
/* keep the 3D trail in step with the save */
function syncTrail() {
  if (!trailOn) return; if (tab !== 'quest') return Trail.run(false);
  const q = S.quest, m = mapById(q.map), at = q.prog[m.id] || 0, e = meeting && q.pending.find((x) => x.id === meeting.id);
  const guests = QUEST.ready(q, today()).filter((g, i, all) => !all.slice(i + 1).some((o) => o.stop === g.stop) || (e && g.id === e.id)).filter((g) => !e || g.stop !== e.stop || g.id === e.id).map((g) => { const c = wildFor(g); return { id: g.id, km: g.stop * STOP_KM, url: spriteFor(c.sp, c.shiny), size: 1.7 + DEPTH[c.sp] * 0.35 }; });
  const dock = $('.dock'); if (dock) Trail.inset($('#world').clientHeight - dock.getBoundingClientRect().top);
  Trail.show({ map: m.id, len: m.km, km: at, fromKm: q.shown[m.id] || 0, guests, focusKm: e ? e.stop * STOP_KM : null });
  if (q.shown[m.id] !== at) { q.shown[m.id] = at; save(); }
}
function startTrail() {
  if (trailOn || trailFailed) return;
  try { Trail.start($('#world')); trailOn = true; Trail.quality(S.quest.quality); Trail.onSlow = () => toast('Switched to lighter scenery to keep things smooth.'); document.body.classList.add('live'); syncTrail(); }
  catch (err) { console.error('3D trail could not start.', err); trailFailed = true; render(); }
}

/* ---------- events ---------- */
document.addEventListener('click', (e) => {
  if (e.target.id === 'modal') return closeModal();
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, id = el.dataset.id;
  if (a === 'tab') { tab = el.dataset.tab; meeting = null; render(); $('#view').scrollTop = 0; }
  else if (a === 'close') closeModal();
  else if (a === 'seg') { const box = el.parentElement; box.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el)); box.nextElementSibling.value = el.dataset.v; }
  else if (a === 'tdone') { const t = S.tasks.find((x) => x.id === id); t.done = !t.done; 
    if (t.done) {                                               // distance is given back if the task is reopened; XP is only ever paid once
      const r = QUEST.taskDone(S.quest, t.effort, today(), trailCtx()), xp = t.paid ? '' : gainXp(TASK_XP[t.prio]); t.paid = true;
      if (r) t.gave = { km: r.km, map: S.quest.map, date: today() }; moved(xp, r);
    } else if (t.gave) { const u = QUEST.untravel(S.quest, t.gave.map, t.gave.km, t.gave.date); delete t.gave; meeting = null; toast(u.back ? `Walked back ${fmt(u.back)} km` : 'Task reopened'); }
    save(); render(); }
  else if (a === 'tedit') taskForm(S.tasks.find((x) => x.id === id));
  else if (a === 'tdel') { S.tasks = S.tasks.filter((x) => x.id !== id); save(); closeModal(); render(); }
  else if (a === 'toggledone') { showDone = !showDone; render(); }
  else if (a === 'cleardone') { S.tasks = S.tasks.filter((x) => !x.done); save(); render(); }
  else if (a === 'hnew') habitForm();
  else if (a === 'hedit') habitForm(S.habits.find((x) => x.id === id));
  else if (a === 'hdel') { S.habits = S.habits.filter((x) => x.id !== id); save(); closeModal(); render(); }
  else if (a === 'hdone') {
    const t = today(), log = (S.log[t] = S.log[t] || {});
    if (S.eggs[t] && log[id]) return toast("Today's egg already hatched — locked in.");
    if (log[id]) delete log[id]; else log[id] = 1;
    save(); render();
  }
  else if (a === 'map') mapSheet(id || S.quest.map);
  else if (a === 'go') { closeModal(); meeting = null; const r = QUEST.choose(S.quest, id, trailCtx()); if (r) { tab = 'quest'; if (r.km) moved('', r); } save(); render(); }
  else if (a === 'approach') { const en = S.quest.pending.find((x) => x.id === id); if (en) { meeting = { ...QUEST.meet(), id }; tab = 'quest'; render(); } }
  else if (a === 'respond') respondTo(el.dataset.v);
  else if (a === 'leave') { meeting = null; render(); }
  else if (a === 'quality') { S.quest.quality = el.dataset.v; save(); if (trailOn) Trail.quality(el.dataset.v); render(); }
  else if (a === 'hatch') {
    const date = eggDate(), p = progress(date);
    if (date === today()) {                                     // hatching is final for the day, so always ask first
      const tier = Math.min(4, tierOf(p.pct) + (nextBuffed() === 1 ? 1 : 0)), all = p.pct >= 1;
      return modal(`<h2>Hatch today's egg?</h2><p class="note">You've done ${all ? (p.total === 1 ? 'your one habit' : `all ${p.total} habits`) : `${p.done.length} of ${p.total} habits`}, so this will be ${/^[AEIOU]/.test(RARITY[tier]) ? 'an' : 'a'} <b>${RARITY[tier]}</b> egg.</p>
        <p class="note" style="margin-top:10px">Hatching locks today in. Finishing more habits afterwards won't change it, and there's no second egg until tomorrow.</p>
        <p class="note" style="margin-top:10px"><b>Be honest with yourself:</b> only count what you really did.</p>
        <div class="btns"><button data-a="hatchgo">Hatch now</button><button class="sec" data-a="close">${all ? 'Not yet' : 'Keep going'}</button></div>`);
    }
    const r = hatch(date); if (r) { render(); hatchModal(r); }
  }
  else if (a === 'hatchgo') { const r = hatch(eggDate()); if (r) { render(); hatchModal(r); } }
  else if (a === 'cview') critterModal(S.critters.find((x) => x.id === id), true);
  else if (a === 'dview') { const sp = +el.dataset.sp; const own = byPower(S.critters.filter((c) => c.sp === sp))[0]; own ? critterModal(own, true) : critterModal({ sp, lvl: 1, shiny: false }, false); }
  else if (a === 'buddy') { S.buddy = id; save(); closeModal(); render(); toast('New buddy set!'); }
  else if (a === 'release') { S.critters = S.critters.filter((x) => x.id !== id); if (S.buddy === id) S.buddy = (byPower(S.critters)[0] || {}).id || null; save(); closeModal(); render(); }
  else if (a === 'rename') modal(`<form data-f="rename"><h2 style="margin-top:0">Trainer name</h2><input name="name" value="${esc(S.name)}" maxlength="20" required><div class="btns"><button>Save</button><button type="button" class="sec" data-a="close">Cancel</button></div></form>`);
  else if (a === 'share') {
    const code = myCode(), link = location.href.split('#')[0] + '#' + code;
    modal(`<h2 style="margin-top:0">My trainer code</h2>Send this to a friend. Re-send whenever you hatch something new.<div class="code" style="margin-top:8px">${code}</div>
      <div class="btns"><button data-a="copy" data-v="${code}">Copy code</button><button class="sec" data-a="copy" data-v="${esc(link)}">Copy link</button><button class="sec" data-a="close">Close</button></div>`);
  }
  else if (a === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(el.dataset.v) : Promise.reject()).then(() => toast('Copied!'), () => toast('Select the code and copy it manually.')); }
  else if (a === 'import') modal(`<form data-f="import"><h2 style="margin-top:0">Paste a friend's code</h2><input name="code" placeholder="PT1.…" required autocomplete="off"><div class="btns"><button>Link</button><button type="button" class="sec" data-a="close">Cancel</button></div></form>`);
  else if (a === 'rivaldex') { const r = S.rival; modal(`<h2 style="margin-top:0">${esc(r.n)}'s Pokédex, ${r.seen.length} of ${POKEMON.length}</h2><div class="grid">${dexGrid(r.seen, r.c.map(([sp, lvl, shiny]) => ({ sp, lvl, shiny: !!shiny }))).replace(/data-a="dview"/g, '')}</div><div class="btns"><button class="sec" data-a="close">Close</button></div>`); }
  else if (a === 'battle') {
    const r = S.rival, theirList = r.c.map(([sp, lvl, shiny]) => ({ sp, lvl, shiny: !!shiny }));
    const res = simulate({ name: S.name, list: S.critters }, { name: r.n === S.name ? r.n + ' (friend)' : r.n, list: theirList });
    const counted = S.lastBattle !== today(); if (counted) { S.lastBattle = today(); res.win ? S.record.w++ : S.record.l++; save(); render(); }
    modal(`<h2 style="margin-top:0" class="${res.win ? '' : 'late'}">${res.win ? 'You win' : 'You lose'}</h2>
      <div class="battle">${battleTeam(res.A, 'You')}<div class="vs">vs</div>${battleTeam(res.B, r.n)}</div>
      <div class="log">${res.log.map((l) => `<p>${l}</p>`).join('')}</div>
      <div style="margin-top:8px">${counted ? 'Result recorded.' : 'Already battled today — one counted battle per day.'} Swap fresh codes to battle with updated teams.</div><div class="btns"><button data-a="close">OK</button></div>`);
  }
  else if (a === 'backup') { const blob = new Blob([JSON.stringify(S)], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = `poketracker-${today()}.json`; l.click(); URL.revokeObjectURL(u); }
  else if (a === 'restore') modal(`<h2 style="margin-top:0">Restore a backup</h2>This replaces everything on this device.<input type="file" id="rfile" accept="application/json" style="margin-top:8px"><div class="btns"><button class="sec" data-a="close">Cancel</button></div>`);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'dexq') { dexQuery = e.target.value; refreshDexGrid(); }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'dexgen') { dexGen = +e.target.value || 0; refreshDexGrid(); return; }
  if (e.target.id !== 'rfile' || !e.target.files[0]) return;
  e.target.files[0].text().then((txt) => {
    const o = JSON.parse(txt); if (!Array.isArray(o.tasks) || !Array.isArray(o.critters)) throw 0;
    const legacy = o.critters.some((c) => c && Number.isInteger(c.fam) && !Number.isInteger(c.sp));
    S = legacy ? migrateV2(o) : normalizeCurrent(o); S.tasks = S.tasks.filter((t) => t && typeof t === 'object').map(normalizeTask); S.quest = QUEST.normalize(S.quest); QUEST.enter(S.quest, trailCtx()); meeting = null; save(); closeModal(); render(); toast('Backup restored.');
  }).catch(() => toast('Not a PokéTracker backup.'));
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f)), id = f.dataset.id;
  if (f.dataset.f === 'quick') { const title = d.title.trim(); if (!title) return; S.tasks.push({ id: uid(), title, prio: 3, effort: 1, due: today(), done: false }); }
  else if (f.dataset.f === 'task') { const v = normalizeTask({ title: d.title.trim(), prio: +d.prio, effort: +d.effort, due: d.due || null }); if (!v.title) return; const t = S.tasks.find((x) => x.id === id); t ? Object.assign(t, v) : S.tasks.push({ id: uid(), done: false, ...v }); }
  else if (f.dataset.f === 'habit') { const v = { name: d.name.trim() }; if (!v.name) return; const h = S.habits.find((x) => x.id === id); h ? Object.assign(h, v) : S.habits.push({ id: uid(), ...v }); }
  else if (f.dataset.f === 'rename') S.name = d.name.trim().slice(0, 20) || 'Trainer';
  else if (f.dataset.f === 'import') return importCode(d.code);
  save(); closeModal(); render();
});

/* ---------- boot ---------- */
if (location.hash.includes('PT1.')) {
  const raw = location.hash; history.replaceState(null, '', location.pathname);
  try { const r = parseCode(raw); tab = 'me'; setTimeout(() => modal(`<h2 style="margin-top:0">Link with ${esc(r.n)}?</h2>This saves their latest Pokémon on this device.<div class="btns"><button data-a="linkgo">Link</button><button class="sec" data-a="close">NO</button></div>`), 0);
    document.addEventListener('click', (e) => { if (e.target.dataset && e.target.dataset.a === 'linkgo') importCode(raw); }); } catch (e) { /* ignore bad links */ }
}
QUEST.enter(S.quest, trailCtx()); save();
render();
window.Trail ? startTrail() : window.addEventListener('trail-ready', startTrail);
setInterval(() => { if ($('#modal').hidden && document.activeElement.tagName !== 'INPUT' && !meeting) render(); }, 60000);   // roll over at midnight
