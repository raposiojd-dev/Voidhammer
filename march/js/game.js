// Voidhammer: The Ember March. State, world, clock, economy.
"use strict";
const COLS = 26, ROWS = 15, SAVE_KEY = "vh_march_v2";
const G = { s: null };

function rngFrom(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
G.rnd = Math.random;
const ri = n => Math.floor(G.rnd() * n);
const key = (c, r) => c + "," + r;

// ---------- hex helpers (pointy-top, odd rows shifted right) ----------
function nbrs(c, r) {
  const o = r & 1;
  return [[c + 1, r], [c - 1, r], [c + o, r - 1], [c + o - 1, r - 1], [c + o, r + 1], [c + o - 1, r + 1]].filter(p => p[0] >= 0 && p[1] >= 0 && p[0] < COLS && p[1] < ROWS);
}
function cube(c, r) { const x = c - (r - (r & 1)) / 2; return [x, -x - r, r]; }
function hexDist(a, b) { const A = cube(a[0], a[1]), B = cube(b[0], b[1]); return Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), Math.abs(A[2] - B[2])); }

// ---------- world generation ----------
G.genWorld = function (seed) {
  const rnd = rngFrom(seed);
  const grid = (w, h) => { const g = []; for (let y = 0; y <= h; y++) { g.push([]); for (let x = 0; x <= w; x++) g[y].push(rnd()); } return g; };
  const sm = t => t * t * (3 - 2 * t);
  const noise = (g, x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0); const a = g[y0][x0], b = g[y0][x0 + 1], c = g[y0 + 1][x0], d = g[y0 + 1][x0 + 1]; return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  const g1 = grid(7, 5), g2 = grid(13, 8), g3 = grid(9, 6);
  const tiles = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const e = noise(g1, c / COLS * 6, r / ROWS * 4) * 0.65 + noise(g2, c / COLS * 12, r / ROWS * 7) * 0.35;
    const h = noise(g3, c / COLS * 8, r / ROWS * 5);
    const east = c / (COLS - 1);
    let t;
    if (east > 0.74 + (h - 0.5) * 0.16) t = e > 0.68 ? "hills" : "granite";
    else if (h > 0.71 && east < 0.7) t = "lava";
    else if (e > 0.66) t = "hills";
    else if (e < 0.36) t = "wood";
    else t = h > 0.5 ? "basalt" : "ash";
    tiles.push(t);
  }
  const T = (c, r) => tiles[r * COLS + c];
  const sites = D.SITES.map(s => ({ id: s.id, c: s.at[0], r: s.at[1] }));
  // sites sit on walkable ground with walkable neighbours
  sites.forEach(s => { tiles[s.r * COLS + s.c] = s.c > 18 ? "granite" : "ash"; nbrs(s.c, s.r).forEach(p => { if (T(p[0], p[1]) === "lava") tiles[p[1] * COLS + p[0]] = "basalt"; }); });
  // make sure every site can be reached from the hold: carve basalt along a straight line where needed
  const reach = () => { const seen = new Set([key(16, 7)]), q = [[16, 7]]; while (q.length) { const p = q.pop(); nbrs(p[0], p[1]).forEach(n => { const k = key(n[0], n[1]); if (!seen.has(k) && T(n[0], n[1]) !== "lava") { seen.add(k); q.push(n); } }); } return seen; };
  sites.forEach(s => {
    if (reach().has(key(s.c, s.r))) return;
    let c = s.c, r = s.r, guard = 0;
    while ((c !== 16 || r !== 7) && guard++ < 80) { if (T(c, r) === "lava") tiles[r * COLS + c] = "basalt"; const opts = nbrs(c, r); opts.sort((a, b) => hexDist(a, [16, 7]) - hexDist(b, [16, 7])); c = opts[0][0]; r = opts[0][1]; }
  });
  return tiles;
};

// ---------- new game / save ----------
G.newGame = function (opts) {
  const seed = (Date.now() % 100000) + 7;
  let uid = 1;
  const mk = (type, name) => ({ id: uid++, type, name: name || null, xp: 0, hp: D.UNITS[type].hp, wounded: 0 });
  const names = D.TROOP_NAMES.slice().sort(() => G.rnd() - 0.5);
  const s = {
    v: 2, seed, day: 1, q: 0, // q = quarter-days into the day
    name: opts.name, art: opts.art, holdName: opts.holdName || "Your hold",
    pos: [16, 7], res: { food: 16, coal: 6, iron: 5, crowns: 30 }, favour: 0,
    control: 100, ceiling: 100, stageSeen: { toll: 1 }, heroWounded: 0,
    units: [mk("hero", opts.name), mk("cadoc")],
    comp: { cadoc: { ap: 0, with: 1 } }, uid: 10, names: names,
    // you start with a ruin: nothing is built, and nobody lives here yet
    b: { hall: 0, field: 0, coal: 0, fire: 0, wall: 0, long: 0, forge: 0, store: 0 }, build: null,
    folk: [], fid: 1, nextFolk: 0, waiting: 0, ironBit: 0,
    grey: [], greyNext: 8, beacons: {}, quiet: {}, done: {}, flags: {}, visited: { hold: 1 },
    lastFight: 1, nextRaid: 13, log: [], over: null, ch: 1, qs: {}, n: { wins: 0, clean: 0 }
  };
  s.units[0].art = opts.art;
  G.s = s; G.tiles = G.genWorld(seed); G.save(); return s;
};
G.save = function () { try { localStorage.setItem(SAVE_KEY, JSON.stringify(G.s)); } catch (e) {} };
G.load = function () { try { const j = localStorage.getItem(SAVE_KEY); if (!j) return null; const s = JSON.parse(j); if (!s || s.v !== 2) return null; if (s.over === "grey") return null; s.quiet = {}; G.s = s; G.tiles = G.genWorld(s.seed); return s; } catch (e) { return null; } };
G.hasSave = function () { try { const j = localStorage.getItem(SAVE_KEY); return !!j && !JSON.parse(j).over; } catch (e) { return false; } };
G.wipe = function () { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} };

G.tile = (c, r) => G.tiles[r * COLS + c];
G.siteAt = (c, r) => D.SITES.find(s => s.at[0] === c && s.at[1] === r) || null;
G.site = id => D.SITES.find(s => s.id === id);
G.isGrey = (c, r) => G.s.grey.indexOf(key(c, r)) >= 0;
G.siteName = s => s.id === "hold" ? G.s.holdName : s.name;
G.siteLive = s => !G.s.done[s.id] && !G.s.quiet[s.id];

// ---------- pathfinding (Dijkstra over quarter-day costs) ----------
G.stepCost = function (c, r) { const t = D.TERRAIN[G.tile(c, r)]; return t.cost >= 99 ? Infinity : t.cost * (G.isGrey(c, r) ? 2 : 1); };
G.path = function (from, to) {
  if (G.stepCost(to[0], to[1]) === Infinity) return null;
  const dist = {}, prev = {}, open = [[0, from[0], from[1]]]; dist[key(from[0], from[1])] = 0;
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]); const cur = open.shift();
    if (cur[1] === to[0] && cur[2] === to[1]) break;
    if (cur[0] > dist[key(cur[1], cur[2])]) continue;
    nbrs(cur[1], cur[2]).forEach(n => { const sc = G.stepCost(n[0], n[1]); if (sc === Infinity) return; const nd = cur[0] + sc, k = key(n[0], n[1]); if (dist[k] === undefined || nd < dist[k]) { dist[k] = nd; prev[k] = [cur[1], cur[2]]; open.push([nd, n[0], n[1]]); } });
  }
  const tk = key(to[0], to[1]); if (dist[tk] === undefined) return null;
  const out = []; let p = to; while (p && !(p[0] === from[0] && p[1] === from[1])) { out.unshift(p); p = prev[key(p[0], p[1])]; }
  return { steps: out, q: dist[tk] };
};
G.daysText = function (q) { if (q < 4) return q === 1 ? "a few hours" : q === 2 ? "half a day" : "most of a day"; const w = Math.floor(q / 4), f = q % 4; if (f === 0) return w + (w === 1 ? " day" : " days"); if (f === 2) return w + "½ days"; return f === 1 ? "just over " + w + (w === 1 ? " day" : " days") : "nearly " + (w + 1) + " days"; };

// ---------- warband helpers ----------
G.alive = () => G.s.units;
// ---------- folk: the people of the hold ----------
// Everyone who lives at the hold takes a bed: your folk (armed or not) and any fighter you hire. You and your companions don't.
G.room = () => G.s.b.hall * 2 + G.s.b.long * 3;
G.people = () => G.s.folk.length + G.hired();
G.full = () => G.people() >= G.room();
G.cap = () => G.room() + G.s.units.filter(u => u.type === "hero" || D.UNITS[u.type].comp).length;
G.atHold = () => G.s.pos[0] === 16 && G.s.pos[1] === 7;
G.folkById = id => G.s.folk.find(f => f.id === id);
G.folkUnit = f => f.uid ? G.s.units.find(u => u.id === f.uid) : null;
G.mkFolk = function (trade) {
  const s = G.s, used = s.folk.map(f => f.first).concat(s.units.map(u => u.name));
  const free = D.FOLK_NAMES.filter(n => used.indexOf(n) < 0), first = (free.length ? free : D.FOLK_NAMES)[ri((free.length ? free : D.FOLK_NAMES).length)];
  const trades = Object.keys(D.TRADES); trade = trade || trades[ri(trades.length)];
  const pasts = D.PASTS[trade].filter(p => !s.folk.some(f => f.past === p));
  const f = { id: s.fid++, first, name: first + " " + D.HEARTHS[ri(D.HEARTHS.length)], trade, past: (pasts.length ? pasts : D.PASTS[trade])[ri((pasts.length ? pasts : D.PASTS[trade]).length)], job: null, uid: 0, since: s.day };
  s.folk.push(f); return f;
};
// bring n people in; whoever there is no bed for waits at Ashford until there is
G.addFolk = function (n, trade) { const out = []; for (let i = 0; i < n; i++) { if (G.full()) { G.s.waiting++; continue; } out.push(G.mkFolk(i === 0 ? trade : null)); } return out; };
// is this person at the hold and able to work today?
G.folkActive = function (f) { const u = G.folkUnit(f); if (!u) return true; if (u.down || u.wounded > 0) return false; return !!u.home || G.atHold(); };
G.slots = job => G.s.b[job] || 0;
G.onJob = job => G.s.folk.filter(f => f.job === job);
G.working = job => G.onJob(job).filter(G.folkActive);
// how many pairs of hands a job is worth: someone doing their own trade counts double where it matters
G.hands = job => G.working(job).reduce((n, f) => n + 1 + (D.TRADES[f.trade].job === job ? 1 : 0), 0);
G.idle = () => G.s.folk.filter(f => !f.job && G.folkActive(f));
G.setJob = function (f, job) { if (job && G.onJob(job).length >= G.slots(job) && f.job !== job) return false; f.job = job || null; return true; };
G.canTrain = (f, type) => !f.uid && G.s.b.hall >= 1 && G.can(D.TRAIN[type]);
G.train = function (f, type) { if (f.uid || !G.pay(D.TRAIN[type])) return null; const s = G.s; const u = { id: s.uid++, type, name: f.first, xp: 0, hp: D.UNITS[type].hp, wounded: 0, folk: f.id, home: 0 }; s.units.push(u); f.uid = u.id; return u; };
// someone goes for good: the fighter and the person are the same loss
G.dropUnit = function (u) { const s = G.s; s.units = s.units.filter(x => x !== u); if (u.folk) s.folk = s.folk.filter(f => f.id !== u.folk); };
G.raidStr = () => 1 + [1, 2, 3].filter(n => !G.s.done["camp" + n]).length + Math.floor(G.s.day / 18);
G.holdDef = () => G.s.b.wall * 2 + G.hands("wall") + G.s.units.filter(u => u.home && !u.down && !(u.wounded > 0)).length;
G.raidLoss = function () { const s = G.s, str = G.raidStr(), lf = Math.min(s.res.food, 8 + str * 2), lc = Math.min(s.res.coal, 4 + str); s.res.food -= lf; s.res.coal -= lc; s.raided = (s.raided || 0) + 1; if (s.raided >= 3) s.over = "raided"; return { food: lf, coal: lc, n: s.raided }; };
G.hero = () => G.s.units.find(u => u.type === "hero");
G.uName = u => u.type === "hero" ? G.s.name : (u.name || D.UNITS[u.type].name);
G.uArt = u => u.type === "hero" ? G.s.art : D.UNITS[u.type].art;
G.addUnit = function (type) { const s = G.s; const n = D.UNITS[type].comp ? null : (s.names.length ? s.names.shift() : D.TROOP_NAMES[ri(D.TROOP_NAMES.length)]); const u = { id: s.uid++, type, name: n, xp: type === "shieldaxe" || type === "adept" ? 3 : 0, hp: D.UNITS[type].hp, wounded: 0 }; s.units.push(u); return u; };
G.joinCompanion = function (id) { const s = G.s; if (s.comp[id]) return; s.comp[id] = { ap: 0, with: 1 }; G.addUnit(id); };
G.approve = function (id, n) { const c = G.s.comp[id]; if (!c || !c.with) return; c.ap = Math.max(-5, Math.min(5, c.ap + n)); };
G.leaving = function () { // companions whose patience has run out
  const out = []; Object.keys(G.s.comp).forEach(id => { const c = G.s.comp[id]; if (c.with && c.ap <= -4) { c.with = 0; G.s.units = G.s.units.filter(u => u.type !== id); out.push(id); } }); return out;
};
const RES = ["food", "coal", "iron", "crowns"];
G.can = cost => RES.every(k => !(cost && cost[k] > 0) || G.s.res[k] >= cost[k]);
G.short = cost => RES.filter(k => cost && cost[k] > 0 && G.s.res[k] < cost[k]).map(k => (cost[k] - G.s.res[k]) + " " + k);
// the only way anything is ever paid for: all of it or none of it, and never below nothing
G.pay = function (cost) { if (!G.can(cost)) return false; RES.forEach(k => { if (cost && cost[k] > 0) G.s.res[k] -= cost[k]; }); return true; };
G.gain = get => Object.keys(get || {}).forEach(k => { if (k === "favour") G.s.favour += get[k]; else G.s.res[k] += get[k]; });

// ---------- control (the price of Embercraft) ----------
G.stage = function (v) { v = v === undefined ? G.s.control : v; return D.STAGES.find(st => v >= st.min); };
G.yieldLocked = () => G.stage().id !== "toll";
G.spend = function (n) { // returns the stage id if a new stage was entered
  const s = G.s; s.control = Math.max(0, s.control - n); const st = G.stage();
  if (!s.stageSeen[st.id]) { s.stageSeen[st.id] = 1; if (st.id === "debt") s.ceiling -= 5; if (st.id === "arrears") s.ceiling -= 10; if (st.id === "reckoning") s.ceiling -= 15; return st.id; }
  return null;
};
G.rest = function () { // a night at a hearth
  const s = G.s; const before = s.control; const st = G.stage().id;
  const top = (st === "arrears" || st === "reckoning") ? Math.min(s.ceiling, 69) : s.ceiling;
  s.control = Math.max(s.control, top);
  s.units.forEach(u => { if (!u.down) u.hp = G.maxHp(u); });
  // your own hearth gets one fallen fighter back on their feet each night
  const f = G.fallen()[0]; s.lastUp = null; if (f) { G.revive(f); s.lastUp = G.uName(f); }
  G.approve("dilys", 1);
  return s.control - before;
};

// ---------- clock and economy ----------
G.hired = () => G.s.units.filter(u => u.type !== "hero" && !D.UNITS[u.type].comp && !u.folk).length;
G.wages = () => Math.ceil(G.hired() / 2);
// what comes in each day, before mouths and wages
// nothing makes anything unless somebody is working it
G.dues = () => Math.ceil(G.s.folk.length / 2);
G.income = function () { const b = G.s.b, w = j => G.working(j).length, own = j => G.hands(j) - w(j); return { food: w("field") * 3 + own("field"), coal: w("coal") * 2 + own("coal") - b.fire, crowns: G.dues() + w("store") * 3 + own("store") }; };
// what each stock really changes by each day
G.net = function () { const i = G.income(); return { food: i.food - G.eats(), coal: i.coal, crowns: i.crowns - G.wages() }; };
G.mouths = () => G.s.units.length + G.s.folk.filter(f => !f.uid).length;
G.eats = () => Math.ceil(G.mouths() / 2);
G.fireRadius = () => G.s.b.fire && G.s.res.coal > 0 ? G.s.b.fire + 1 : 0;
G.lit = function (c, r) { // is this hex inside firelight?
  const fr = G.fireRadius(); if (fr && hexDist([c, r], [16, 7]) <= fr) return true;
  return Object.keys(G.s.beacons).some(id => { const st = G.site(id); return hexDist([c, r], st.at) <= 1; });
};
// advance one quarter-day; returns a list of things that happened
G.tick = function () {
  const s = G.s, out = []; s.q++;
  if (s.q < 4) return out;
  s.q = 0; s.day++;
  const inc = G.income();
  const hadCoal = s.res.coal > 0;
  s.res.food += inc.food; s.res.crowns += inc.crowns; s.res.coal = Math.max(0, s.res.coal + inc.coal);
  if (s.b.fire && hadCoal && s.res.coal === 0) out.push({ k: "dark" });
  s.res.crowns -= G.wages();
  if (s.res.crowns < 0) { s.res.crowns = 0; s.unpaid = (s.unpaid || 0) + 1; if (s.unpaid === 1) out.push({ k: "unpaid" }); if (s.unpaid % 2 === 0) { const t = s.units.filter(u => !D.UNITS[u.type].comp && u.type !== "hero" && !u.folk); if (t.length) { const u = t[ri(t.length)]; s.units = s.units.filter(x => x !== u); out.push({ k: "quit", who: G.uName(u) }); } } } else s.unpaid = 0;
  s.res.food -= G.eats();
  if (s.res.food < 0) { s.res.food = 0; s.hungry = (s.hungry || 0) + 1; if (s.hungry === 1) G.approve("cadoc", -1); if (s.hungry % 2 === 0) { const plain = s.folk.filter(f => !f.uid), t = s.units.filter(u => !D.UNITS[u.type].comp && u.type !== "hero"); if (plain.length && (!t.length || G.rnd() < 0.5)) { const f = plain[ri(plain.length)]; s.folk = s.folk.filter(x => x !== f); out.push({ k: "desert", who: f.name }); } else if (t.length) { const u = t[ri(t.length)]; G.dropUnit(u); out.push({ k: "desert", who: G.uName(u) }); } } out.push({ k: "hungry" }); } else s.hungry = 0;
  // smiths at the forge turn scrap into iron: a smith by trade makes one a day, anyone else one every second day
  s.ironBit = (s.ironBit || 0) + G.hands("forge"); if (s.ironBit >= 2) { const n = Math.floor(s.ironBit / 2); s.res.iron += n; s.ironBit -= n * 2; }
  // building: you are one pair of hands, and up to two of your folk with no other work make it three
  if (s.build) { s.build.left -= 1 + Math.min(2, G.idle().length); if (s.build.left <= 0) { s.b[s.build.id]++; out.push({ k: "built", id: s.build.id }); if (s.build.id === "hall" && s.b.hall === 1 && !s.nextFolk) s.nextFolk = s.day + 1; s.build = null; } }
  // people come in to a lit hearth while there is a bed and something to eat
  if (s.nextFolk && s.day >= s.nextFolk && s.b.hall >= 1) {
    if (!s.flags.firstFolk) { s.flags.firstFolk = 1; G.mkFolk("grower"); G.mkFolk(["collier", "sentry", "carter"][ri(3)]); s.nextFolk = s.day + 4; out.push({ k: "firstfolk" }); }
    else if (!G.full() && s.res.food > G.eats() * 2) { const f = s.waiting > 0 ? (s.waiting--, G.mkFolk()) : G.mkFolk(); s.nextFolk = s.day + 4 + ri(3); out.push({ k: "folk", who: f }); }
    else s.nextFolk = s.day + 2;
  }
  s.units.forEach(u => { if (u.wounded > 0 && !u.down) u.wounded--; });
  if (s.heroWounded > 0) s.heroWounded--;
  // the grey edge
  if (s.day >= s.greyNext) { s.greyNext = s.day + 8; if (G.spreadGrey()) out.push({ k: "grey" }); }
  // raids on the hold while you are away
  if (s.day >= s.nextRaid) {
    s.nextRaid = s.day + 7 + ri(5);
    const campsLeft = [1, 2, 3].filter(n => !s.done["camp" + n]).length;
    // raiders only bother with a place that has something in it
    if (campsLeft && s.b.hall >= 1 && G.atHold()) out.push({ k: "raidHome" });
    else if (campsLeft && s.b.hall >= 1) {
      if (G.holdDef() >= G.raidStr()) { out.push({ k: "raidHeld" }); G.approve("cadoc", 1); }
      else { const l = G.raidLoss(); out.push({ k: "raid", food: l.food, coal: l.coal, n: l.n }); G.approve("cadoc", -1); }
    }
  }
  if (s.day - s.lastFight === 12) G.approve("tavish", -1);
  if (s.b.wall >= 1 && s.b.field >= 2 && !s.flags.cadocGlad) { s.flags.cadocGlad = 1; G.approve("cadoc", 2); }
  return out;
};
G.spreadGrey = function () {
  const s = G.s; let added = 0;
  if (!s.grey.length) { for (let r = 0; r < ROWS; r++) if (G.tile(COLS - 1, r) !== "lava" && !G.siteAt(COLS - 1, r) && G.rnd() < 0.3) { s.grey.push(key(COLS - 1, r)); added++; } if (!added) { s.grey.push(key(COLS - 1, 7)); added++; } return added; }
  const front = [];
  s.grey.forEach(k => { const p = k.split(",").map(Number); nbrs(p[0], p[1]).forEach(n => { const nk = key(n[0], n[1]); if (s.grey.indexOf(nk) < 0 && front.indexOf(nk) < 0 && G.tile(n[0], n[1]) !== "lava" && !G.lit(n[0], n[1]) && !G.siteAt(n[0], n[1]) && hexDist(n, [16, 7]) > 1) front.push(nk); }); });
  // the grey leans west, towards the hold
  front.sort((a, b) => { const A = a.split(",").map(Number), B = b.split(","). map(Number); return (hexDist(A, [16, 7]) + G.rnd() * 3) - (hexDist(B, [16, 7]) + G.rnd() * 3); });
  const n = Math.min(front.length, 1 + Math.floor(s.day / 40));
  // canon (O23, 21 Nov): grey edges are rare and faint before the Edict, so the grey never takes a named place or the hold
  for (let i = 0; i < n; i++) { s.grey.push(front[i]); added++; }
  return added;
};
G.campsDone = () => [1, 2, 3].filter(n => G.s.done["camp" + n]).length;

// ---------- battles: set-up and aftermath ----------
G.foeList = function (kind) { const f = D.FOES[kind]; return typeof f === "function" ? f(G.s.day) : f.slice(); };
G.afterBattle = function (kind, res) {
  // res: { won, fled, downed: [unit ids], kills: {id: n}, heroDown }
  const s = G.s, out = { lost: [], hurt: [], loot: null, promoted: [] };
  s.lastFight = s.day;
  G.qInit(); out.levelled = []; out.fallen = [];
  s.units.slice().forEach(u => {
    const down = res.downed.indexOf(u.id) >= 0, before = G.lvl(u);
    if (res.won && !down) { u.xp = (u.xp || 0) + 1 + (res.kills[u.id] || 0); if (G.lvl(u) > before) { out.levelled.push(G.uName(u) + " to level " + G.lvl(u)); u.hp = Math.min(G.maxHp(u), u.hp + 2 * (G.lvl(u) - before)); } }
    if (!down) return;
    if (u.type === "hero") { u.hp = Math.ceil(G.maxHp(u) / 2); return; }
    // nobody is buried after a fight: they go down, and stay down until a hearth or a healer gets them up
    u.down = 1; u.wounded = 1; u.hp = 0; out.fallen.push(G.uName(u));
  });
  if (res.won && kind !== "lair") { s.n.wins++; if (!res.casts) s.n.clean++; }
  // canon: "every fight burns a few out". Emberforged troops who fought may not come back from it.
  out.burnt = [];
  s.units.slice().forEach(u => { if (u.type === "adept" && res.downed.indexOf(u.id) < 0 && res.fought && res.fought.indexOf(u.id) >= 0 && G.rnd() < 0.15) { s.units = s.units.filter(x => x !== u); out.burnt.push(G.uName(u)); } });
  if (res.won) {
    out.loot = D.LOOT[kind] || {}; G.gain(out.loot);
    if (kind !== "patrol") G.approve("tavish", kind === "camp3" ? 2 : 1);
    if (kind === "raid") G.approve("cadoc", 1);
    // the people the raiders were holding walk home with you
    if (D.FREED[kind]) { const before = s.waiting; out.freed = G.addFolk(D.FREED[kind]).map(f => f.name + ", " + D.TRADES[f.trade].name.toLowerCase()); out.freedWait = s.waiting - before; }
  } else {
    if (kind === "raid") { out.raid = G.raidLoss(); G.approve("cadoc", -1); }
    if (res.fled) G.approve("tavish", -1);
    if (res.heroDown) { if (s.heroWounded > 0) s.over = "dead"; else if (s.over !== "raided") { s.heroWounded = 8; const lf = Math.floor(s.res.crowns / 3); s.res.crowns -= lf; out.robbed = lf; s.pos = [16, 7]; } }
  }
  if (G.campsDone() === 3) s.over = "won";
  return out;
};
G.canPromote = function (u, where) { // where: "hold" or a site id
  const def = D.UNITS[u.type]; if (!def.up) return null;
  const nt = D.UNITS[def.up].tier, rule = D.PROMOTE[nt];
  const forge = where === "hold" ? G.s.b.forge : (where === "hearthmount" ? 2 : (where === "smeltgate" || where === "slagford") ? 1 : 0);
  return { to: def.up, rule, okXp: u.xp >= rule.xp, okIron: G.can({ iron: rule.iron, coal: rule.coal }), okForge: forge >= rule.forge };
};
G.promote = function (u) { const def = D.UNITS[u.type]; const rule = D.PROMOTE[D.UNITS[def.up].tier]; if (!G.pay({ iron: rule.iron, coal: rule.coal })) return false; u.type = def.up; u.hp = G.maxHp(u); return true; };
