/* Hatchday — retro task + habit tracker with hatchable Pokémon. No server: all data lives on this device. */
const KEY = 'hatchday.v2';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const dkey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dkey(new Date(y, m - 1, d + n)); };
const today = () => dkey();

/* ---------- state ---------- */
const blank = () => ({ name: 'Trainer', tasks: [], habits: [], log: {}, eggs: {}, eggCount: 0, critters: [], seen: [], buddy: null, xp: 0, rival: null, record: { w: 0, l: 0 }, lastBattle: null });
let S = blank();
try {
  const saved = localStorage.getItem(KEY);
  if (saved) S = Object.assign(blank(), JSON.parse(saved));
  else {
    const old = JSON.parse(localStorage.getItem('hatchday.v1') || 'null');
    if (old) S = Object.assign(blank(), { name: old.name || 'Trainer', tasks: old.tasks || [], habits: old.habits || [], log: old.log || {}, xp: old.xp || 0 });
  }
} catch (e) { /* start fresh */ }
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
let tab = 'tasks', showDone = false;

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

/* ---------- Pokémon model ---------- */
const stageOf = (lvl) => (lvl >= 30 ? 3 : lvl >= 15 ? 2 : 1);
const species = (fam, lvl) => fam * 3 + stageOf(lvl) - 1;       // 0..119
const nameOf = (c) => FAMILIES[c.fam].n[stageOf(c.lvl) - 1];
const dexOf = (c) => FAMILIES[c.fam].d[stageOf(c.lvl) - 1];
const typesOf = (c) => FAMILIES[c.fam].t[stageOf(c.lvl) - 1];
const xpNeed = (lvl) => 40 + lvl * 10;
function statsOf(c) {
  const r = FAMILIES[c.fam].r, st = stageOf(c.lvl);
  const base = (i) => 40 + Math.floor(hash(c.fam, i, 77) * 30) + r * 8;
  const mul = (1 + 0.5 * (st - 1)) * (1 + c.lvl / 20) * (c.shiny ? 1.05 : 1);
  const hp = Math.floor(base(1) * mul * 1.5), atk = Math.floor(base(2) * mul), spd = Math.floor(base(3) * mul);
  return { hp, atk, spd, power: hp + atk + spd };
}
const byPower = (list) => [...list].sort((a, b) => statsOf(b).power - statsOf(a).power);
function markSeen(c) { const sp = species(c.fam, c.lvl); if (!S.seen.includes(sp)) { S.seen.push(sp); return true; } return false; }
const DEX = FAMILIES.flatMap((f, fam) => f.d.map((dex, i) => ({ sp: fam * 3 + i, fam, st: i + 1, dex }))).sort((a, b) => a.dex - b.dex);

/* ---------- sprites ---------- */
const slug = (name) => name.toLowerCase().replace('♀', '-f').replace('♂', '-m').replace(/[^a-z0-9-]/g, '');
function sprite(fam, stage, shiny) {
  return `sprites/${shiny ? 'shiny' : 'normal'}/${slug(FAMILIES[fam].n[stage - 1])}.png`;
}
const cache = {};
function paint(key, fn) {
  if (cache[key]) return cache[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = 16;
  const g = cv.getContext('2d'); fn((x, y, col) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); });
  return (cache[key] = cv.toDataURL());
}
function trainerSprite() {
  return paint('trainer', (px) => {
    const skin = '#f2c9a0', hair = '#6b4a2f', red = '#d9541e', white = '#f7efd9',
      blue = '#3b6fd4', ink = '#2b2540', pants = '#3a3f5c', shoe = '#7a2e1e';
    const box = (x1, y1, x2, y2, col) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) px(x, y, col); };
    box(4, 3, 11, 5, hair);                       // hair
    box(5, 4, 10, 7, skin);                       // face
    box(5, 1, 10, 3, red);                        // cap crown
    box(4, 4, 11, 4, red);                        // brim
    box(7, 2, 8, 3, white);                       // cap front
    px(6, 5, ink); px(9, 5, ink);                 // eyes
    px(7, 7, '#b06a5a'); px(8, 7, '#b06a5a');     // mouth
    box(6, 8, 9, 8, skin);                        // neck
    box(4, 8, 11, 12, blue);                      // jacket
    box(7, 8, 8, 9, white);                       // collar
    box(3, 9, 3, 11, blue); box(12, 9, 12, 11, blue); // sleeves
    px(3, 12, skin); px(12, 12, skin);            // hands
    box(4, 12, 11, 12, ink);                      // belt
    box(5, 13, 6, 14, pants); box(9, 13, 10, 14, pants);
    box(4, 15, 6, 15, shoe); box(9, 15, 11, 15, shoe);
  });
}
const sprImg = (c, cls = '') => `<img class="spr ${cls}" src="${sprite(c.fam, stageOf(c.lvl), c.shiny)}" alt="">`;
const typeTags = (c) => typesOf(c).map((t) => `<span class="ty" style="background:${TYPES[t].c}">${t.toUpperCase()}</span>`).join('');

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
  const pool = FAMILIES.map((f, i) => i).filter((i) => FAMILIES[i].r === rar);
  const fam = pool[Math.floor(Math.random() * pool.length)];
  const avgDiff = p.done.reduce((s, h) => s + h.diff, 0) / p.done.length;       // harder habits => higher level
  const lvl = EGG_LEVEL[tier] + Math.round((avgDiff - 1) * 3) + (buffed ? 5 : 0);
  let chance = 0.02 + p.done.reduce((s, h) => s + (h.prio - 1) * 0.015, 0);     // higher priority => shinier
  if (buffed) chance *= 2;
  const c = { id: uid(), fam, lvl, xp: 0, shiny: Math.random() < Math.min(0.3, chance), date };
  S.critters.push(c); const isNew = markSeen(c);
  if (!S.buddy) S.buddy = c.id;
  S.eggs[date] = { tier, buffed, id: c.id }; S.eggCount++; save();
  return { c, tier, buffed, isNew };
}
function gainXp(n) {
  S.xp += n;
  const b = S.critters.find((c) => c.id === S.buddy); if (!b) return;
  const before = stageOf(b.lvl), old = nameOf(b);
  b.xp += n; while (b.xp >= xpNeed(b.lvl) && b.lvl < 60) { b.xp -= xpNeed(b.lvl); b.lvl++; }
  markSeen(b);
  toast(stageOf(b.lvl) > before ? `${old} evolved into ${nameOf(b)}!` : `+${n} XP → ${nameOf(b)} Lv${b.lvl}`);
}
function streak(h) {
  let d = today(), n = 0; if (!(S.log[d] || {})[h.id]) d = addDays(d, -1);
  while ((S.log[d] || {})[h.id]) { n++; d = addDays(d, -1); }
  return n;
}
const trainerLevel = () => Math.floor(Math.sqrt(S.xp / 50)) + 1;

/* ---------- rendering ---------- */
function renderTop() {
  const date = eggDate(), p = progress(date), hatched = S.eggs[today()], isY = date !== today();
  const nb = nextBuffed(), buffed = nb === 1 && !(hatched && !isY);
  const tier = Math.min(4, tierOf(p.pct) + (buffed ? 1 : 0));
  let h;
  if (hatched && !isY) {
    const c = S.critters.find((x) => x.id === hatched.id);
    h = `<div class="egg">${c ? sprImg(c) : ''}<div class="info"><div class="ttl"><span>TODAY'S EGG HATCHED</span></div>
      <small>${c ? esc(nameOf(c)) + ' joined you. ' : ''}${nb === 1 ? 'Tomorrow: BUFFED egg!' : `Buffed egg in ${nb} eggs.`}</small></div></div>`;
  } else {
    const segs = Array.from({ length: Math.max(p.total, 1) }, (_, i) => `<i class="${i < p.done.length ? 'on' : ''}"></i>`).join('');
    h = `<div class="egg"><img class="spr eggimg t${tier} ${buffed ? 'buffed' : ''} ${p.done.length ? 'wob' : ''}" src="sprites/egg.png" alt="">
      <div class="info"><div class="ttl"><span>${isY ? "YESTERDAY'S" : "TODAY'S"} EGG</span><span class="r${tier}">${p.total ? RARITY[tier].toUpperCase() : ''}</span></div>
      <div class="bar">${segs}</div>
      <small>${p.total ? `${p.done.length}/${p.total} habits · ${buffed ? '★ buffed now!' : `buffed in ${nb} eggs`}` : 'Add habits to earn a daily egg.'}</small></div>
      <button data-a="hatch" ${p.done.length ? '' : 'disabled'}>HATCH</button></div>`;
  }
  $('#top').innerHTML = h;
}

const PR = ['', 'P1', 'P2', 'P3', 'P4'], TASK_XP = [0, 40, 30, 20, 10];
function dueLabel(d) {
  const t = today(); if (d === t) return 'Today'; if (d === addDays(t, 1)) return 'Tomorrow'; if (d === addDays(t, -1)) return 'Yesterday';
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(y, m - 1, dd).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
function taskRow(t) {
  const late = t.due && t.due < today() && !t.done;
  return `<div class="row ${t.done ? 'done' : ''}"><button class="chk p${t.prio} ${t.done ? 'on' : ''}" data-a="tdone" data-id="${t.id}">${t.done ? '✓' : ''}</button>
    <div class="body" data-a="tedit" data-id="${t.id}"><div class="t">${esc(t.title)}</div>
    <div class="m"><span class="tag">${PR[t.prio]}</span>${t.due ? `<span class="${late ? 'late' : ''}">▸ ${dueLabel(t.due)}</span>` : ''}<span>+${TASK_XP[t.prio]}xp</span></div></div></div>`;
}
function viewTasks() {
  const t = today(), open = S.tasks.filter((x) => !x.done).sort((a, b) => a.prio - b.prio || (a.due || '9').localeCompare(b.due || '9'));
  const groups = [['OVERDUE', open.filter((x) => x.due && x.due < t)], ['TODAY', open.filter((x) => x.due === t)],
    ['UPCOMING', open.filter((x) => x.due && x.due > t).sort((a, b) => a.due.localeCompare(b.due))], ['INBOX', open.filter((x) => !x.due)]];
  const done = S.tasks.filter((x) => x.done);
  let h = `<form class="add" data-f="quick"><input name="title" placeholder="Add a task…" autocomplete="off" maxlength="120"><button>ADD</button></form>`;
  if (!S.tasks.length) h += `<div class="box empty">No tasks yet. Finishing tasks gives XP to your buddy Pokémon.</div>`;
  for (const [name, list] of groups) if (list.length) h += `<h2 class="${name === 'OVERDUE' ? 'late' : ''}">${name} · ${list.length}</h2><div class="box">${list.map(taskRow).join('')}</div>`;
  if (done.length) h += `<button class="link" data-a="toggledone">${showDone ? 'Hide' : 'Show'} completed (${done.length})</button>${showDone ? `<div class="box">${done.slice(-30).reverse().map(taskRow).join('')}</div><button class="link" data-a="cleardone">Clear completed</button>` : ''}`;
  return h;
}
const LV3 = ['', 'LOW', 'MED', 'HIGH'], DF3 = ['', 'EASY', 'MED', 'HARD'];
function viewHabits() {
  const log = S.log[today()] || {};
  let h = `<h2>TODAY'S HABITS</h2>`;
  if (!S.habits.length) h += `<div class="box empty">Create your daily habits. Finish them all for an Epic egg.<br>High priority → better shiny odds.<br>High difficulty → higher-level Pokémon.</div>`;
  else h += `<div class="box">${S.habits.map((x) => { const on = !!log[x.id], s = streak(x); return `<div class="row ${on ? 'done' : ''}">
    <button class="chk ${on ? 'on' : ''}" data-a="hdone" data-id="${x.id}">${on ? '✓' : ''}</button>
    <div class="body" data-a="hedit" data-id="${x.id}"><div class="t">${esc(x.name)}</div>
    <div class="m"><span class="tag">✦ ${LV3[x.prio]}</span><span class="tag">⚔ ${DF3[x.diff]}</span>${s ? `<span>🔥${s}d</span>` : ''}</div></div></div>`; }).join('')}</div>`;
  h += `<button data-a="hnew">+ NEW HABIT</button>
    <h2>EGG RULES</h2><div class="box"><div class="m" style="font-size:18px;line-height:1.3">
    <span class="r3" style="color:#8b3fc0">100% → Epic</span> · 80% → Rare · 50% → Uncommon · any → Common.<br>
    Every 7th egg is buffed: +1 rarity tier, +5 levels, double shiny odds.<br>✦ priority raises shiny chance. ⚔ difficulty raises hatch level.</div></div>`;
  return h;
}
function critterCard(c, action = 'cview') {
  return `<div class="card" data-a="${action}" data-id="${c.id || ''}">${c.shiny ? '<span class="star" style="position:absolute;right:4px;top:2px;color:#d19a00">★</span>' : ''}${sprImg(c)}<b>${esc(nameOf(c))}</b>Lv${c.lvl} · ${statsOf(c).power}</div>`;
}
function battleTeam(team, label) {
  return `<div class="side"><div class="px">${esc(label)}</div>${team.map((f) => {
    const c = f.c, pct = f.max ? Math.max(0, Math.min(100, Math.round((f.hp / f.max) * 100))) : 100;
    const col = pct > 50 ? 'var(--green)' : pct > 20 ? '#e0b01a' : 'var(--red)';
    return `<div class="fighter ${pct <= 0 ? 'faint' : ''}">${sprImg(c)}<div style="flex:1;min-width:0"><div class="fname">${esc(nameOf(c))}</div><div class="hp"><i style="width:${pct}%;background:${col}"></i></div></div></div>`;
  }).join('')}</div>`;
}
function viewMe() {
  const buddy = S.critters.find((c) => c.id === S.buddy), top = byPower(S.critters).slice(0, 6);
  const shinies = S.critters.filter((c) => c.shiny).length;
  let h = `<div class="box"><div class="prof"><img class="spr avatar" src="${trainerSprite()}" alt="">
    <div style="flex:1;min-width:0"><div class="nm">${esc(S.name)}</div>Trainer Lv ${trainerLevel()} · ${S.xp} XP<br>
    ${buddy ? `<span class="buddy">${sprImg(buddy)} Buddy: ${esc(nameOf(buddy))} Lv${buddy.lvl}</span><div class="xp"><i style="width:${Math.round((buddy.xp / xpNeed(buddy.lvl)) * 100)}%"></i></div>` : 'No buddy yet — hatch an egg!'}</div></div>
    <div class="stats"><div><b>${S.seen.length}/120</b>DEX</div><div><b>${S.eggCount}</b>EGGS</div><div><b>${shinies}</b>SHINY</div></div>
    <div class="btns"><button class="sec" data-a="rename">RENAME</button></div></div>`;
  h += `<h2>TOP POKÉMON</h2>${top.length ? `<div class="team">${top.map((c) => critterCard(c)).join('')}</div>` : `<div class="box empty">Your strongest Pokémon show up here.</div>`}`;
  // friend / rival
  h += `<h2>FRIEND LINK</h2><div class="box">`;
  if (S.rival) {
    const r = S.rival, rt = byPower(r.c.map(([fam, lvl, shiny]) => ({ fam, lvl, shiny: !!shiny }))).slice(0, 3);
    h += `<div class="nm px" style="font-size:10px;margin-bottom:6px">${esc(r.n)} · Lv ${Math.floor(Math.sqrt(r.xp / 50)) + 1}</div>
      Dex ${r.seen.length}/120 · ${r.eggs} eggs · ${r.c.length} Pokémon · synced ${dueLabel(r.at)}<br>You: ${S.record.w}W – ${S.record.l}L
      <div class="team" style="margin-top:8px">${rt.map((c) => critterCard(c, 'none')).join('')}</div>
      <div class="btns"><button class="red" data-a="battle" ${S.critters.length && r.c.length ? '' : 'disabled'}>BATTLE</button><button class="sec" data-a="rivaldex">THEIR DEX</button></div>`;
  } else h += `<div class="m" style="font-size:18px">Send your code to a friend and paste theirs here to compare Pokémon and battle.</div>`;
  h += `<div class="btns"><button data-a="share">SHARE MY CODE</button><button class="sec" data-a="import">PASTE CODE</button></div></div>`;
  // dex
  h += `<h2>POKÉDEX · ${S.seen.length}/120</h2><div class="grid">${dexGrid(S.seen, S.critters)}</div>
    <h2>DATA</h2><div class="btns"><button class="sec" data-a="backup">BACKUP</button><button class="sec" data-a="restore">RESTORE</button></div>`;
  return h;
}
function dexGrid(seen, critters) {
  let h = '';
  for (const e of DEX) {
    const { sp, fam, st, dex } = e, got = seen.includes(sp);
    const sh = got && critters.some((c) => c.shiny && species(c.fam, c.lvl) === sp);
    h += `<div class="cell ${got ? '' : 'un'}" ${got ? `data-a="dview" data-sp="${sp}"` : ''}>${sh ? '<span class="star">★</span>' : ''}<img class="spr" src="${sprite(fam, st, sh)}" alt="">#${String(dex).padStart(3, '0')}</div>`;
  }
  return h;
}
function render() {
  renderTop();
  $('#view').innerHTML = tab === 'tasks' ? viewTasks() : tab === 'habits' ? viewHabits() : viewMe();
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
}

/* ---------- modal / toast ---------- */
function modal(html) { $('#toast').hidden = true; $('#modal').innerHTML = `<div class="box">${html}</div>`; $('#modal').hidden = false; }
function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 2600); }
const seg = (name, labels, val) => `<div class="seg" data-seg="${name}">${labels.map((l, i) => `<button type="button" data-a="seg" data-v="${i + 1}" class="${val === i + 1 ? 'on' : ''}">${l}</button>`).join('')}</div><input type="hidden" name="${name}" value="${val}">`;

function taskForm(t) {
  modal(`<form data-f="task" data-id="${t ? t.id : ''}"><h2 style="margin-top:0">${t ? 'EDIT' : 'NEW'} TASK</h2>
    <label>TITLE</label><input name="title" value="${t ? esc(t.title) : ''}" maxlength="120" required>
    <label>PRIORITY</label>${seg('prio', ['P1', 'P2', 'P3', 'P4'], t ? t.prio : 4)}
    <label>DUE</label><input type="date" name="due" value="${t && t.due ? t.due : ''}">
    <div class="btns"><button>SAVE</button><button type="button" class="sec" data-a="close">CANCEL</button>${t ? `<button type="button" class="red" data-a="tdel" data-id="${t.id}">DELETE</button>` : ''}</div></form>`);
}
function habitForm(h) {
  modal(`<form data-f="habit" data-id="${h ? h.id : ''}"><h2 style="margin-top:0">${h ? 'EDIT' : 'NEW'} HABIT</h2>
    <label>NAME</label><input name="name" value="${h ? esc(h.name) : ''}" maxlength="60" required placeholder="e.g. Read 20 pages">
    <label>✦ PRIORITY (SHINY ODDS)</label>${seg('prio', ['LOW', 'MED', 'HIGH'], h ? h.prio : 2)}
    <label>⚔ DIFFICULTY (HATCH LEVEL)</label>${seg('diff', ['EASY', 'MED', 'HARD'], h ? h.diff : 2)}
    <div class="btns"><button>SAVE</button><button type="button" class="sec" data-a="close">CANCEL</button>${h ? `<button type="button" class="red" data-a="hdel" data-id="${h.id}">DELETE</button>` : ''}</div></form>`);
}
function critterModal(c, owned) {
  const s = statsOf(c), f = FAMILIES[c.fam];
  modal(`<div class="center"><div class="px" style="font-size:8px">#${String(dexOf(c)).padStart(3, '0')} · ${RARITY[f.r].toUpperCase()}</div>
    ${sprImg(c, 'big')}<div class="px" style="font-size:12px;margin-bottom:6px">${c.shiny ? '★ ' : ''}${esc(nameOf(c))}</div>${typeTags(c)}
    <div style="margin-top:8px">${owned ? `Lv ${c.lvl} · hatched ${dueLabel(c.date)}` : `Line: ${f.n.join(' → ')}`}</div>
    ${owned ? `<div class="stats"><div><b>${s.hp}</b>HP</div><div><b>${s.atk}</b>ATK</div><div><b>${s.spd}</b>SPD</div></div>
    <div style="margin-top:8px">Evolves at Lv 15 and Lv 30. Buddies earn XP from your tasks and habits.</div>` : ''}</div>
    <div class="btns">${owned && S.buddy !== c.id ? `<button data-a="buddy" data-id="${c.id}">MAKE BUDDY</button>` : ''}${owned && S.critters.length > 1 ? `<button class="red" data-a="release" data-id="${c.id}">RELEASE</button>` : ''}<button class="sec" data-a="close">CLOSE</button></div>`);
}
function hatchModal(res) {
  modal(`<div class="center"><div class="px" style="font-size:10px">THE EGG IS HATCHING…</div><img class="spr big eggimg t${res.tier} ${res.buffed ? 'buffed' : ''} shake" src="sprites/egg.png" alt=""></div>`);
  setTimeout(() => {
    const c = res.c;
    modal(`<div class="center"><div class="px r${res.tier}" style="font-size:9px;text-shadow:1px 1px 0 #2b2540">${res.buffed ? '★ BUFFED ' : ''}${RARITY[res.tier].toUpperCase()} EGG</div>
      ${sprImg(c, 'big pop')}<div class="px" style="font-size:12px;margin-bottom:6px">${c.shiny ? '★ SHINY ' : ''}${esc(nameOf(c))}</div>${typeTags(c)}
      <div style="margin-top:8px"><span class="r${FAMILIES[c.fam].r}"><b>${RARITY[FAMILIES[c.fam].r].toUpperCase()}</b></span> · Lv ${c.lvl} · Power ${statsOf(c).power}${res.isNew ? ' · <b>NEW DEX ENTRY!</b>' : ''}</div></div>
      <div class="btns"><button data-a="close">NICE!</button></div>`);
  }, 1400);
}

/* ---------- friend code (no server: copy/paste or link) ---------- */
function b64(s) { return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64(s) { return decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))); }
function myCode() {
  const c = byPower(S.critters).slice(0, 60).map((x) => [x.fam, x.lvl, x.shiny ? 1 : 0]);
  return 'HD2.' + b64(JSON.stringify({ n: S.name, xp: S.xp, eggs: S.eggCount, seen: S.seen, c, at: today() }));
}
function parseCode(raw) {
  const m = String(raw).match(/HD2\.([A-Za-z0-9_-]+)/); if (!m) throw new Error('bad');
  const o = JSON.parse(unb64(m[1]));
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  if (typeof o.n !== 'string' || !Array.isArray(o.c) || !Array.isArray(o.seen)) throw new Error('bad');
  return { n: o.n.slice(0, 20), xp: Math.max(0, +o.xp || 0), eggs: Math.max(0, +o.eggs || 0), at: /^\d{4}-\d\d-\d\d$/.test(o.at) ? o.at : today(),
    seen: o.seen.filter((v) => int(v, 0, 119)), c: o.c.filter((x) => Array.isArray(x) && int(x[0], 0, 39) && int(x[1], 1, 60)).slice(0, 60).map((x) => [x[0], x[1], x[2] ? 1 : 0]) };
}
function importCode(raw) {
  try { S.rival = parseCode(raw); save(); closeModal(); render(); toast(`Linked with ${S.rival.n}!`); } catch (e) { toast("That code doesn't look right."); }
}
function typeMult(a, d) {
  const A = typesOf(a), D = typesOf(d);
  let m = 1;
  for (const t of A) for (const u of D) {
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

/* ---------- events ---------- */
document.addEventListener('click', (e) => {
  if (e.target.id === 'modal') return closeModal();
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, id = el.dataset.id;
  if (a === 'tab') { tab = el.dataset.tab; render(); $('#view').scrollTop = 0; }
  else if (a === 'close') closeModal();
  else if (a === 'seg') { const box = el.parentElement; box.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === el)); box.nextElementSibling.value = el.dataset.v; }
  else if (a === 'tdone') { const t = S.tasks.find((x) => x.id === id); t.done = !t.done; if (t.done && !t.paid) { t.paid = true; gainXp(TASK_XP[t.prio]); } save(); render(); }
  else if (a === 'tedit') taskForm(S.tasks.find((x) => x.id === id));
  else if (a === 'tdel') { S.tasks = S.tasks.filter((x) => x.id !== id); save(); closeModal(); render(); }
  else if (a === 'toggledone') { showDone = !showDone; render(); }
  else if (a === 'cleardone') { S.tasks = S.tasks.filter((x) => !x.done); save(); render(); }
  else if (a === 'hnew') habitForm();
  else if (a === 'hedit') habitForm(S.habits.find((x) => x.id === id));
  else if (a === 'hdel') { S.habits = S.habits.filter((x) => x.id !== id); save(); closeModal(); render(); }
  else if (a === 'hdone') {
    const t = today(), h = S.habits.find((x) => x.id === id), log = (S.log[t] = S.log[t] || {});
    if (S.eggs[t] && log[id]) return toast("Today's egg already hatched — locked in.");
    if (log[id]) delete log[id]; else { log[id] = 1; const k = 'paid:' + id; if (!log[k]) { log[k] = 1; gainXp(10 * h.diff); } }
    save(); render();
  }
  else if (a === 'hatch') {
    const date = eggDate(), p = progress(date);
    if (date === today() && p.pct < 1) return modal(`<h2 style="margin-top:0">HATCH NOW?</h2>You've done ${p.done.length}/${p.total} habits. Hatching now locks in a <b>${RARITY[tierOf(p.pct)]}</b>-grade egg for today. Finish them all for Epic.
      <div class="btns"><button data-a="hatchgo">HATCH NOW</button><button class="sec" data-a="close">KEEP GOING</button></div>`);
    const r = hatch(date); if (r) { render(); hatchModal(r); }
  }
  else if (a === 'hatchgo') { const r = hatch(eggDate()); if (r) { render(); hatchModal(r); } }
  else if (a === 'cview') critterModal(S.critters.find((x) => x.id === id), true);
  else if (a === 'dview') { const sp = +el.dataset.sp, fam = Math.floor(sp / 3); const own = byPower(S.critters.filter((c) => species(c.fam, c.lvl) === sp))[0]; own ? critterModal(own, true) : critterModal({ fam, lvl: [1, 15, 30][sp % 3], shiny: false }, false); }
  else if (a === 'buddy') { S.buddy = id; save(); closeModal(); render(); toast('New buddy set!'); }
  else if (a === 'release') { S.critters = S.critters.filter((x) => x.id !== id); if (S.buddy === id) S.buddy = byPower(S.critters)[0].id; save(); closeModal(); render(); }
  else if (a === 'rename') modal(`<form data-f="rename"><h2 style="margin-top:0">TRAINER NAME</h2><input name="name" value="${esc(S.name)}" maxlength="20" required><div class="btns"><button>SAVE</button><button type="button" class="sec" data-a="close">CANCEL</button></div></form>`);
  else if (a === 'share') {
    const code = myCode(), link = location.href.split('#')[0] + '#' + code;
    modal(`<h2 style="margin-top:0">MY TRAINER CODE</h2>Send this to a friend. Re-send whenever you hatch something new.<div class="code" style="margin-top:8px">${code}</div>
      <div class="btns"><button data-a="copy" data-v="${code}">COPY CODE</button><button class="sec" data-a="copy" data-v="${esc(link)}">COPY LINK</button><button class="sec" data-a="close">CLOSE</button></div>`);
  }
  else if (a === 'copy') { (navigator.clipboard ? navigator.clipboard.writeText(el.dataset.v) : Promise.reject()).then(() => toast('Copied!'), () => toast('Select the code and copy it manually.')); }
  else if (a === 'import') modal(`<form data-f="import"><h2 style="margin-top:0">PASTE FRIEND'S CODE</h2><input name="code" placeholder="HD2.…" required autocomplete="off"><div class="btns"><button>LINK</button><button type="button" class="sec" data-a="close">CANCEL</button></div></form>`);
  else if (a === 'rivaldex') { const r = S.rival; modal(`<h2 style="margin-top:0">${esc(r.n)}'S DEX · ${r.seen.length}/120</h2><div class="grid">${dexGrid(r.seen, r.c.map(([fam, lvl, shiny]) => ({ fam, lvl, shiny: !!shiny }))).replace(/data-a="dview"/g, '')}</div><div class="btns"><button class="sec" data-a="close">CLOSE</button></div>`); }
  else if (a === 'battle') {
    const r = S.rival, theirList = r.c.map(([fam, lvl, shiny]) => ({ fam, lvl, shiny: !!shiny }));
    const res = simulate({ name: S.name, list: S.critters }, { name: r.n === S.name ? r.n + ' (friend)' : r.n, list: theirList });
    const counted = S.lastBattle !== today(); if (counted) { S.lastBattle = today(); res.win ? S.record.w++ : S.record.l++; save(); render(); }
    modal(`<h2 style="margin-top:0" class="${res.win ? '' : 'late'}">${res.win ? 'YOU WIN!' : 'YOU LOSE…'}</h2>
      <div class="battle">${battleTeam(res.A, 'YOU')}<div class="vs">VS</div>${battleTeam(res.B, r.n)}</div>
      <div class="log">${res.log.map((l) => `<p>${l}</p>`).join('')}</div>
      <div style="margin-top:8px">${counted ? 'Result recorded.' : 'Already battled today — one counted battle per day.'} Swap fresh codes to battle with updated teams.</div><div class="btns"><button data-a="close">OK</button></div>`);
  }
  else if (a === 'backup') { const blob = new Blob([JSON.stringify(S)], { type: 'application/json' }), u = URL.createObjectURL(blob), l = document.createElement('a'); l.href = u; l.download = `hatchday-${today()}.json`; l.click(); URL.revokeObjectURL(u); }
  else if (a === 'restore') modal(`<h2 style="margin-top:0">RESTORE BACKUP</h2>This replaces everything on this device.<input type="file" id="rfile" accept="application/json" style="margin-top:8px"><div class="btns"><button class="sec" data-a="close">CANCEL</button></div>`);
});
document.addEventListener('change', (e) => {
  if (e.target.id !== 'rfile' || !e.target.files[0]) return;
  e.target.files[0].text().then((txt) => { const o = JSON.parse(txt); if (!Array.isArray(o.tasks) || !Array.isArray(o.critters)) throw 0; S = Object.assign(blank(), o); save(); closeModal(); render(); toast('Backup restored.'); }).catch(() => toast('Not a Hatchday backup.'));
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f)), id = f.dataset.id;
  if (f.dataset.f === 'quick') { const title = d.title.trim(); if (!title) return; S.tasks.push({ id: uid(), title, prio: 4, due: today(), done: false }); }
  else if (f.dataset.f === 'task') { const v = { title: d.title.trim(), prio: +d.prio, due: d.due || null }; if (!v.title) return; const t = S.tasks.find((x) => x.id === id); t ? Object.assign(t, v) : S.tasks.push({ id: uid(), done: false, ...v }); }
  else if (f.dataset.f === 'habit') { const v = { name: d.name.trim(), prio: +d.prio, diff: +d.diff }; if (!v.name) return; const h = S.habits.find((x) => x.id === id); h ? Object.assign(h, v) : S.habits.push({ id: uid(), ...v }); }
  else if (f.dataset.f === 'rename') S.name = d.name.trim().slice(0, 20) || 'Trainer';
  else if (f.dataset.f === 'import') return importCode(d.code);
  save(); closeModal(); render();
});

/* ---------- boot ---------- */
if (location.hash.includes('HD2.')) {
  const raw = location.hash; history.replaceState(null, '', location.pathname);
  try { const r = parseCode(raw); tab = 'me'; setTimeout(() => modal(`<h2 style="margin-top:0">LINK WITH ${esc(r.n)}?</h2>This saves their latest Pokémon on this device.<div class="btns"><button data-a="linkgo">LINK</button><button class="sec" data-a="close">NO</button></div>`), 0);
    document.addEventListener('click', (e) => { if (e.target.dataset && e.target.dataset.a === 'linkgo') importCode(raw); }); } catch (e) { /* ignore bad links */ }
}
render();
setInterval(() => { if ($('#modal').hidden && document.activeElement.tagName !== 'INPUT') render(); }, 60000);   // roll over at midnight
