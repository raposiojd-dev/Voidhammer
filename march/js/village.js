// Voidhammer: The Ember March. Your hold and the wild country round it, walked through in real time, seen from above and at an angle.
// Tap the ground to walk. Tap a building, a person, a raider, or something worth gathering to go to it.
"use strict";
const V = { cv: null, ctx: null, raf: 0, t: 0, last: 0, W: 72, w: 0, h: 0, tw: 68, th: 34, hits: [], labels: [], lights: [], fx: [], ents: [], loot: [], hero: null, raid: null, cam: [36, 36], kills: {}, casts: 0, danger: false };
const VC = 36; // the hearth sits in the middle of the country
V.IN = [VC - 4, VC + 4];
V.GATE = [VC + 3.55, VC + 3.55];
V.PLOTS = {};
(function () { const p = { fire: [-2.6, -2.6, 0.9], store: [0.5, -2.9, 0.95], long: [-2.9, 0.5, 1.0], hall: [-0.3, -0.3, 1.2], coal: [2.4, -1.3, 0.92], field: [-1.4, 2.5, 1.0], forge: [2.6, 1.2, 0.95], wall: [3.5, 3.5, 0.9] }; Object.keys(p).forEach(k => { V.PLOTS[k] = [VC + p[k][0], VC + p[k][1], p[k][2]]; }); })();
V.scr = (gx, gy) => [V.w / 2 + ((gx - V.cam[0]) - (gy - V.cam[1])) * V.tw / 2, V.h / 2 + ((gx - V.cam[0]) + (gy - V.cam[1])) * V.th / 2];
V.world = (px, py) => { const a = (px - V.w / 2) / (V.tw / 2), b = (py - V.h / 2) / (V.th / 2); return [V.cam[0] + (a + b) / 2, V.cam[1] + (b - a) / 2]; };
V.inside = p => p[0] > V.IN[0] && p[0] < V.IN[1] && p[1] > V.IN[0] && p[1] < V.IN[1];
V.dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
V.at = e => [e.x, e.y];
// what you carry and what the country remembers: kept in the save
V.ws = function () { const s = G.s; if (!s.w) s.w = { used: {}, dead: {}, out: {}, bag: [], eq: {}, iid: 1 }; return s.w; };

// ---------- the country, made the same way every time from the save's seed ----------
V.gen = function () {
  const s = G.s; if (V.genSeed === s.seed) return; V.genSeed = s.seed; const rnd = rngFrom(s.seed + 4242), W = V.W;
  const far = (p, d) => V.dist(p, [VC, VC]) > d, free = (p, list, d) => list.every(o => V.dist(p, [o.x, o.y]) > d);
  const spot = (min, max) => { for (let i = 0; i < 60; i++) { const a = rnd() * 6.283, d = min + rnd() * (max - min), p = [VC + Math.cos(a) * d, VC + Math.sin(a) * d]; if (p[0] > 2 && p[1] > 2 && p[0] < W - 2 && p[1] < W - 2) return p; } return [VC + min, VC]; };
  V.biomeGrid = []; for (let i = 0; i < 400; i++) V.biomeGrid.push(rnd());
  V.outposts = []; [0, 1, 2].forEach(i => { const a = 0.9 + i * 2.1 + rnd() * 0.5, d = 19 + i * 4 + rnd() * 3; V.outposts.push({ id: "o" + i, x: VC + Math.cos(a) * d, y: VC + Math.sin(a) * d, foes: i === 0 ? ["r_brute", "r_axe", "r_axe", "r_archer"] : i === 1 ? ["r_brute", "r_axe", "r_axe", "r_axe", "r_archer", "r_archer"] : ["r_brute", "r_brute", "r_axe", "r_axe", "r_axe", "r_archer", "r_archer"], frees: i === 2 ? 2 : 1, tier: i + 1 }); });
  V.packs = []; for (let i = 0; i < 12; i++) { const p = spot(10, 32); if (!free(p, V.packs, 6) || !free(p, V.outposts, 6)) continue; const d = V.dist(p, [VC, VC]); V.packs.push({ id: "p" + i, x: p[0], y: p[1], foes: d < 15 ? ["r_axe", "r_archer"] : d < 23 ? ["r_axe", "r_axe", "r_archer"] : ["r_axe", "r_axe", "r_brute", "r_archer"], tier: d < 15 ? 1 : d < 23 ? 2 : 3 }); }
  V.nodes = []; for (let i = 0; i < 90; i++) { const p = spot(6.5, 33); if (!free(p, V.nodes, 2.2) || !free(p, V.outposts, 3)) continue; const b = V.biome(p[0], p[1]); V.nodes.push({ id: "n" + i, x: p[0], y: p[1], kind: b === "t_wood" ? "stump" : b === "t_hills" || b === "t_granite" ? "vein" : rnd() < 0.5 ? "bush" : rnd() < 0.5 ? "stump" : "vein", art: rnd() < 0.5 ? "rock1" : "rock2" }); }
  V.decor = []; for (let i = 0; i < 260; i++) { const p = [1 + rnd() * (W - 2), 1 + rnd() * (W - 2)]; if (!far(p, 6.2) || V.dist(p, [VC + 6, VC + 6]) < 2.5) continue; if (!free(p, V.nodes, 1.2)) continue; const b = V.biome(p[0], p[1]); V.decor.push({ x: p[0], y: p[1], kind: b === "t_wood" || rnd() < 0.25 ? "tree" : "rock", art: rnd() < 0.5 ? "rock1" : "rock2", z: 0.6 + rnd() * 0.8, lean: rnd() - 0.5 }); }
};
V.biome = function (gx, gy) { const d = V.dist([gx, gy], [VC, VC]); if (d < 6.5) return G.s.b.hall ? "t_ash" : "t_basalt"; const cx = Math.floor(gx / 4), cy = Math.floor(gy / 4), n = V.biomeGrid[(cx * 7 + cy * 13) % 400], m = V.biomeGrid[(cx * 3 + cy * 5 + 11) % 400]; if (gx + gy > VC * 2 + 30 && n > 0.3) return "t_granite"; return n < 0.3 ? "t_wood" : n < 0.55 ? "t_basalt" : n < 0.75 ? "t_ash" : m < 0.5 ? "t_hills" : "t_basalt"; };
V.blobs = {};
V.blob = function (name) { if (V.blobs[name]) return V.blobs[name]; const cv = document.createElement("canvas"); cv.width = cv.height = 256; const x = cv.getContext("2d"), im = IMG[name]; if (im && im.width) { x.drawImage(im, 0, 0, 128, 128); x.drawImage(im, 128, 0, 128, 128); x.drawImage(im, 0, 128, 128, 128); x.drawImage(im, 128, 128, 128, 128); } x.globalCompositeOperation = "destination-in"; const g = x.createRadialGradient(128, 128, 50, 128, 128, 126); g.addColorStop(0, "rgba(0,0,0,.92)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); V.blobs[name] = cv; return cv; };
V.NODE = { stump: { name: "Charwood", get: { coal: 2 } }, vein: { name: "Slag vein", get: { iron: 1 } }, bush: { name: "Wild emberseed", get: { food: 3 } } };

// ---------- setting the scene ----------
V.mount = function (el) {
  cancelAnimationFrame(V.raf); V.cv = el; V.ctx = el.getContext("2d"); V.resize(); V.gen(); V.ws();
  const s = G.s, hu = G.hero();
  if (!V.hero || V.heroSave !== s.seed) { V.heroSave = s.seed; V.hero = { k: "hero", x: V.PLOTS.hall[0] + 1.0, y: V.PLOTS.hall[1] + 0.9, path: [], sp: 3.5, side: 0 }; V.ents = []; V.loot = []; V.raid = null; V.cam = [V.hero.x, V.hero.y]; V.packs.concat(V.outposts).forEach(p => { p.live = 0; p.woke = 0; }); }
  const h = V.hero; h.goal = null; h.dead = false; h.max = G.maxHp(hu); h.hp = Math.max(1, Math.min(hu.hp, h.max)); h.atk = D.UNITS.hero.atk + G.atkBonus(hu); h.def = D.UNITS.hero.def + V.gear("def"); h.rng = 0.95; h.every = 0.9; h.cd = h.cd || 0;
  if (!V.raid) V.muster();
  V.danger = V.ents.some(e => e.k === "foe" && !e.dead && V.dist(V.at(e), V.at(h)) < 9);
  let down = null; el.onpointerdown = e => { down = [e.clientX, e.clientY]; };
  el.onpointerup = e => { if (!down) return; const r = el.getBoundingClientRect(); V.tap(e.clientX - r.left, e.clientY - r.top); down = null; };
  V.last = performance.now(); V.mode = null;
  const loop = now => { if (!V.cv || !V.cv.isConnected || $("screen").hidden) { V.cv = null; return; } const dt = Math.min(0.05, (now - V.last) / 1000); V.last = now; V.step(dt); V.draw(); V.raf = requestAnimationFrame(loop); };
  V.draw(); if (!UI.fast) V.raf = requestAnimationFrame(loop);
};
V.resize = function () { const cv = V.cv, box = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); V.w = box.width; V.h = box.height; cv.width = Math.round(V.w * dpr); cv.height = Math.round(V.h * dpr); V.dpr = dpr; V.tw = Math.max(58, Math.min(84, V.w / 12)); V.th = V.tw / 2; V.darkCv = null; };
V.gear = k => { const eq = V.ws().eq; return Object.keys(eq).reduce((n, sl) => n + ((eq[sl] && eq[sl][k]) || 0), 0); };
// everyone at the hold today who can stand, as people who walk about. Raiders already on the ground stay where they are.
V.muster = function () {
  const s = G.s, old = {}; V.ents.forEach(e => { if (e.key) old[e.key] = e; }); V.ents = V.ents.filter(e => e.k === "foe");
  const keep = (key, make) => { const e = old[key] || make(); e.key = key; e.dead = false; e.gone = 0; V.ents.push(e); return e; };
  s.units.forEach((u, i) => { if (u.type === "hero" || u.down || u.wounded > 0) return; const f = u.folk ? G.folkById(u.folk) : null; if (f && !G.folkActive(f)) return;
    const d = D.UNITS[u.type], e = keep("u" + u.id, () => ({ x: V.hero.x + 0.6 + (i % 3) * 0.5, y: V.hero.y - 0.4 + (i % 2) * 0.6 }));
    Object.assign(e, { k: "ally", u, f, type: u.type, name: G.uName(u), hp: Math.max(1, Math.min(u.hp, G.maxHp(u))), max: G.maxHp(u), atk: d.atk + G.atkBonus(u), def: d.def, rng: d.rng > 1 ? 3.6 : 0.95, every: d.rng > 1 ? 1.9 : 1.3, sp: 3.0, cd: 0, side: 0, home: !!u.home }); });
  s.folk.forEach(f => { if (f.uid || !G.folkActive(f)) return; const e = keep("f" + f.id, () => { const p = V.folkSpot(f, f.id); return { x: p[0], y: p[1] }; }); Object.assign(e, { k: "folk", f, name: f.first, sp: 1.5, side: 0 }); });
};
// ---------- walking ----------
V.route = function (from, to) { const wall = G.s.b.wall > 0; if (!wall || V.inside(from) === V.inside(to)) return [to]; const a = [V.GATE[0] - 0.7, V.GATE[1] - 0.7], b = [V.GATE[0] + 0.7, V.GATE[1] + 0.7]; return V.inside(from) ? [a, b, to] : [b, a, to]; };
V.walk = function (e, dt) {
  if (!e.path || !e.path.length) { e.moving = false; return false; } const p = e.path[0], d = V.dist(V.at(e), p), stepLen = e.sp * dt; e.moving = true;
  if (d <= stepLen) { e.x = p[0]; e.y = p[1]; e.path.shift(); return true; }
  const dx = (p[0] - e.x) / d, dy = (p[1] - e.y) / d; e.x += dx * stepLen; e.y += dy * stepLen; if (Math.abs(dx - dy) > 0.2) e.face = dx - dy > 0 ? 1 : -1; e.stride = (e.stride || 0) + stepLen * 2.6;
  if (V.dist(V.at(e), [VC, VC]) < 7) Object.keys(V.PLOTS).forEach(id => { if (id === "wall" || !G.s.b[id]) return; const pl = V.PLOTS[id], r = 0.62 * pl[2], dd = V.dist(V.at(e), pl); if (dd < r && dd > 0.001) { e.x = pl[0] + (e.x - pl[0]) / dd * r; e.y = pl[1] + (e.y - pl[1]) / dd * r; } });
  e.x = Math.max(0.5, Math.min(V.W - 0.5, e.x)); e.y = Math.max(0.5, Math.min(V.W - 0.5, e.y)); return true;
};
V.goTo = function (e, to) { e.path = V.route(V.at(e), to); };
V.folkSpot = function (f, i) {
  const hall = V.PLOTS.hall, s = G.s, ph = V.t / 9 + f.id * 1.7;
  if (V.threat) return [hall[0] + 0.3 + (i % 3) * 0.35, hall[1] - 0.5 + (i % 2) * 0.4];
  if (f.job && s.b[f.job]) { const j = V.PLOTS[f.job], home = Math.sin(ph) > 0.55; return home ? [hall[0] + 0.7, hall[1] + 0.7 + (i % 3) * 0.3] : [j[0] + (j[0] < hall[0] ? 0.6 : -0.5) + Math.sin(ph * 3 + i) * 0.25, j[1] + (j[1] < hall[1] ? 0.6 : -0.5) + Math.cos(ph * 2 + i) * 0.25]; }
  const site = s.build ? V.PLOTS[s.build.id] : hall; return [site[0] + Math.cos(ph * 0.6 + i * 2) * 0.9, site[1] + 0.5 + Math.sin(ph * 0.8 + i) * 0.7];
};
// ---------- one moment ----------
V.step = function (dt) {
  V.t += dt; const h = V.hero, s = G.s, w = V.ws();
  // raiders in the wild only exist while you are near enough to meet them
  V.packs.concat(V.outposts).forEach(pk => { const out = pk.id[0] === "o"; if (pk.live || (out ? w.out[pk.id] : w.dead[pk.id] === s.day)) return; if (V.dist(V.at(h), [pk.x, pk.y]) < 13) { pk.live = pk.foes.length; pk.woke = 0; pk.foes.forEach((t, i) => V.ents.push(V.mkFoe(t, pk.x + Math.cos(i * 2.3) * 1.1, pk.y + Math.sin(i * 2.3) * 1.1, { pack: pk, hx: pk.x, hy: pk.y, boss: out && i === 0 }))); } });
  if (h.goal && h.goal.e && h.goal.e.dead) h.goal = null;
  if (h.goal && h.goal.k === "foe") { const e = h.goal.e, d = V.dist(V.at(h), V.at(e)); if (d > 1.0) { if (!h.path.length || V.dist(h.path[h.path.length - 1], V.at(e)) > 0.5) V.goTo(h, V.at(e)); } else h.path = []; }
  if (!h.work) V.walk(h, dt); else { h.moving = false; h.work.t -= dt; if (h.work.t <= 0) { const n = h.work.n, get = V.NODE[n.kind].get; h.work = null; w.used[n.id] = s.day; G.gain(get); V.fx.push({ k: "say", x: n.x, y: n.y, s: "+" + Object.keys(get).map(k => get[k] + " " + k).join(""), col: "#ffd9a8", t: 1.4 }); G.save(); UI.holdPurse(); } }
  if (h.goal && h.goal.k !== "foe" && !h.path.length && !h.work) { const g = h.goal; h.goal = null; if (g.k === "b") UI.building(g.id); else if (g.k === "f") UI.folk(g.id); else if (g.k === "u") UI.soldier(g.id); else if (g.k === "n") h.work = { n: g.n, t: 1.3 }; }
  V.fight(dt);
  // what is lying on the ground is yours if you walk over it
  V.loot = V.loot.filter(L => { L.age = (L.age || 0) + dt; if (L.age < 0.5 || V.dist(V.at(h), [L.x, L.y]) > 0.75) return true; if (L.item) { if (w.bag.length >= 12) { if (!L.told) { L.told = 1; V.say("Your pack is full."); } return true; } w.bag.push(L.item); V.fx.push({ k: "say", x: L.x, y: L.y, s: L.item.name, col: V.TIER[L.item.tier], t: 1.6 }); V.mode = null; } else { G.gain(L.res); V.fx.push({ k: "say", x: L.x, y: L.y, s: "+" + Object.keys(L.res).map(k => L.res[k] + " " + k).join(", "), col: "#ffd9a8", t: 1.2 }); UI.holdPurse(); } G.save(); return false; });
  V.fx = V.fx.filter(f => (f.t -= dt) > 0);
  V.cam[0] += (h.x - V.cam[0]) * Math.min(1, dt * 5); V.cam[1] += (h.y - V.cam[1]) * Math.min(1, dt * 5);
  // the buttons along the bottom follow where you are and what is near you
  const danger = V.ents.some(e => e.k === "foe" && !e.dead && V.dist(V.at(e), V.at(h)) < 9), mode = (danger ? "d" : "") + (V.inside(V.at(h)) ? "i" : "o") + (V.raid ? "r" : ""); V.danger = danger; if (mode !== V.mode) { V.mode = mode; UI.holdChrome(); }
};
V.mkFoe = function (t, x, y, more) { const d = D.UNITS[t]; return Object.assign({ k: "foe", side: 1, type: t, name: d.name, x, y, hp: d.hp * 2, max: d.hp * 2, atk: d.atk, def: d.def, rng: d.rng > 1 ? 3.4 : 0.95, every: d.rng > 1 ? 2.0 : 1.4, sp: d.mv >= 3 ? 2.3 : 1.8, cd: 0.6 + Math.random() * 0.6, path: [], face: -1 }, more || {}); };
// ---------- raiders at the hold ----------
V.startRaid = function () {
  const foes = G.foeList("raid"); V.muster(); const h = V.hero; if (!V.inside(V.at(h))) { h.x = V.PLOTS.hall[0] + 1; h.y = V.PLOTS.hall[1] + 0.9; h.path = []; V.cam = [h.x, h.y]; }
  V.raid = { downed: [], over: false, t: 0, wave: foes.slice(), waveAt: 9, fought: V.ents.filter(e => e.k === "ally").map(e => e.u.id) }; V.kills = {}; V.casts = 0;
  V.spawn(foes); MUS.play("fight"); V.say("Raiders at the gate. Tap one to fight it."); V.mode = null; UI.holdChrome();
  if (UI.fast) for (let i = 0; i < 5000 && V.raid && !V.raid.over; i++) V.step(0.05);
};
V.spawn = function (foes) { foes.forEach((t, i) => V.ents.push(V.mkFoe(t, VC + 6.6 + (i % 3) * 0.6, VC + 6.8 + Math.floor(i / 3) * 0.6 - (i % 3) * 0.3, { raid: 1, cd: 0.6 + i * 0.2 }))); };
V.say = function (t) { V.note = { t, ttl: 4 }; };
V.TIER = ["", "#e8dccb", "#8fc2e6", "#ffcf6b"];
// ---------- things raiders drop ----------
V.ITEMS = {
  weapon: [null, { name: "Raider's hatchet", atk: 1 }, { name: "Slag-iron sword", atk: 2 }, { name: "Kiln-forged blade", atk: 3 }],
  armour: [null, { name: "Boiled leather", hp: 4 }, { name: "Ring shirt", hp: 8 }, { name: "Hearth-captain's plate", hp: 12, def: 1 }],
  charm:  [null, { name: "Hearth-stone", hp: 2 }, { name: "Banked coal", hp: 3, atk: 1 }, { name: "Kept coal pot", hp: 5, atk: 1, def: 1 }]
};
V.mkItem = function (tier) { const w = V.ws(), slot = ["weapon", "armour", "charm"][ri(3)], t = Math.max(1, Math.min(3, tier)); return Object.assign({ id: w.iid++, slot, tier: t }, V.ITEMS[slot][t]); };
V.drop = function (e) {
  const tier = e.pack ? e.pack.tier : 1, r = Math.random();
  if (e.boss) V.loot.push({ x: e.x + 0.3, y: e.y, item: V.mkItem(tier) });
  else if (r < 0.16) V.loot.push({ x: e.x, y: e.y, item: V.mkItem(Math.random() < 0.25 ? tier : Math.max(1, tier - 1)) });
  if (r > 0.45) V.loot.push({ x: e.x - 0.3, y: e.y + 0.2, res: Math.random() < 0.6 ? { crowns: 2 + ri(4) + tier } : Math.random() < 0.5 ? { food: 2 + ri(2) } : { iron: 1 } });
};
V.hit = function (a, b, bonus) {
  if (b.dead) return; // two blows can land on the same raider in one moment; only the first one kills
  const n = Math.max(1, a.atk + (bonus || 0) + ri(3) - (b.def || 0)); b.hp -= n; b.flash = 0.18; b.woke = 1;
  V.fx.push({ k: "num", x: b.x, y: b.y, n, col: b.side ? "#ffd9a8" : "#ff6a55", t: 0.7 });
  if (a.rng > 1.5) V.fx.push({ k: "bolt", a: V.at(a), b: V.at(b), col: "#d8c9b4", t: 0.14 });
  if (b.hp > 0) return; b.dead = true; b.path = [];
  if (b.side) { const id = a === V.hero || a.hero ? G.hero().id : a.u ? a.u.id : 0; if (id) V.kills[id] = (V.kills[id] || 0) + 1; V.drop(b); if (b.pack && --b.pack.live <= 0) V.packCleared(b.pack); }
  else if (b === V.hero) V.heroFalls(); else if (b.u) { b.u.down = 1; b.u.wounded = 1; b.u.hp = 0; if (V.raid) V.raid.downed.push(b.u.id); UI.toast(b.name + " is down. A night at your hearth will get them up."); }
};
V.party = () => V.ents.filter(e => e.k === "ally" && !e.dead && !e.home).map(e => e.u.id);
V.packCleared = function (pk) {
  const s = G.s, w = V.ws(), out = pk.id[0] === "o"; if (out) w.out[pk.id] = 1; else w.dead[pk.id] = s.day; pk.live = 0;
  const res = G.afterBattle("patrol", { won: true, fled: false, downed: [], kills: V.kills, fought: V.party(), casts: V.casts }); V.kills = {}; V.casts = 0;
  let line = out ? "The outpost is broken." : "That band won't trouble the road today.";
  if (out) { const freed = G.addFolk(pk.frees); if (freed.length) line += " " + freed.map(f => f.name + ", " + D.TRADES[f.trade].name.toLowerCase()).join(" and ") + (freed.length > 1 ? " were" : " was") + " held here and will walk home to your hearth."; else line += " Whoever they held here has gone on to Ashford: you have no bed for them."; G.gain({ favour: 1 }); V.muster(); }
  UI.toast(line + " +" + D.LOOT.patrol.crowns + " crowns, +" + D.LOOT.patrol.food + " food." + (res.levelled && res.levelled.length ? " Up a level: " + res.levelled.join(", ") + "." : ""), out ? 7000 : 4000); V.syncHp(); G.save(); UI.holdPurse(); V.mode = null;
};
V.syncHp = function () { const hu = G.hero(); hu.hp = Math.max(1, Math.round(V.hero.hp)); V.ents.forEach(e => { if (e.k === "ally" && !e.dead) { e.max = G.maxHp(e.u); e.u.hp = Math.max(1, Math.min(e.max, Math.round(e.hp))); } }); V.hero.max = G.maxHp(hu); };
V.heroFalls = function () {
  const h = V.hero; h.dead = true; if (V.raid) { V.raid.heroDown = true; return; }
  // down in the wild: carried home, the same as losing any fight on the road
  setTimeout(() => {
    V.ents = V.ents.filter(e => e.k !== "foe"); V.packs.concat(V.outposts).forEach(p => { p.live = 0; p.woke = 0; });
    h.x = V.PLOTS.hall[0] + 1; h.y = V.PLOTS.hall[1] + 0.9; h.path = []; h.goal = null; V.cam = [h.x, h.y];
    UI.afterFight("patrol", { won: false, fled: false, heroDown: true, downed: [G.hero().id], kills: {}, fought: [], casts: V.casts }); V.kills = {}; V.casts = 0;
    h.hp = Math.max(1, G.hero().hp); h.dead = false; if (V.cv && V.cv.isConnected) { V.muster(); V.mode = null; }
  }, UI.fast ? 0 : 900);
};
V.fight = function (dt) {
  const R = V.raid, h = V.hero; if (R && R.over) return;
  if (R) { R.t += dt; if (R.wave && R.t >= R.waveAt) { V.spawn(R.wave); R.wave = null; V.say("More of them, coming up the track."); } }
  const allies = V.ents.filter(e => e.k === "ally" && !e.dead), foes = V.ents.filter(e => e.k === "foe" && !e.dead), mine = (h.dead ? [] : [h]).concat(allies);
  V.threat = foes.some(f => V.dist(V.at(f), [VC, VC]) < 9);
  const nearest = (e, list) => { let best = null, bd = 1e9; list.forEach(o => { const d = V.dist(V.at(e), V.at(o)); if (d < bd) { bd = d; best = o; } }); return best ? [best, bd] : null; };
  h.cd -= dt; h.flash = Math.max(0, (h.flash || 0) - dt); h.swing = Math.max(0, (h.swing || 0) - dt);
  // standing still with raiders on you, you turn on the nearest one without being told
  if (!h.goal && !h.path.length && !h.work && !h.dead) { const n = nearest(h, foes.filter(f => f.woke || f.raid)); if (n && n[1] < 6) h.goal = { k: "foe", e: n[0] }; }
  if (!h.work && !h.dead) { const tgt = h.goal && h.goal.k === "foe" ? h.goal.e : null, n = tgt ? [tgt, V.dist(V.at(h), V.at(tgt))] : (h.path.length ? null : nearest(h, foes)); if (n && n[1] <= h.rng + 0.15 && h.cd <= 0) { h.cd = h.every; h.swing = 0.22; h.face = n[0].x - n[0].y > h.x - h.y ? 1 : -1; V.hit(h, n[0]); } }
  V.ents.forEach((e, i) => {
    if (e.dead) return; e.cd = (e.cd || 0) - dt; e.swing = Math.max(0, (e.swing || 0) - dt); e.flash = Math.max(0, (e.flash || 0) - dt);
    if (e.k === "folk" || (e.k === "ally" && e.home && !V.threat)) { const to = V.folkSpot(e.f, i); if ((!e.path || !e.path.length) && V.dist(V.at(e), to) > 0.5) V.goTo(e, to); e.sp = V.threat ? 2.6 : 1.5; V.walk(e, dt); return; }
    if (e.k === "ally") {
      const n = nearest(e, foes), near = n && (e.home ? V.dist(V.at(n[0]), [VC, VC]) < 9 : (n[1] < 6.5 || V.dist(V.at(n[0]), V.at(h)) < 7));
      if (!near) { const d = V.dist(V.at(e), V.at(h)); if (!e.home && d > 2.4 && (!e.path || !e.path.length || V.dist(e.path[e.path.length - 1], V.at(h)) > 3)) V.goTo(e, [h.x + Math.cos(i * 2.1) * 1.2, h.y + Math.sin(i * 2.1) * 1.2]); e.sp = d > 4 ? 3.9 : 2.8; V.walk(e, dt); return; }
      e.sp = 3.0; V.strike(e, n[0], n[1], dt); return;
    }
    // raiders: a band in the wild keeps to its fire until someone comes close or hurts one of them
    const n = nearest(e, mine);
    if (!e.raid) { const pk = e.pack; if (n && n[1] < 5.5 && pk && !pk.woke) { pk.woke = 1; V.ents.forEach(o => { if (o.pack === pk) o.woke = 1; }); } if (e.woke && pk && !pk.woke) pk.woke = 1; if (pk && pk.woke) e.woke = 1; if (e.woke && (!n || n[1] > 15)) { e.woke = 0; if (pk) pk.woke = 0; e.path = [[e.hx, e.hy]]; }
      if (!e.woke) { const ph = V.t / 3 + i, to = [e.hx + Math.cos(ph) * 1.2, e.hy + Math.sin(ph * 1.3) * 1.0]; if (!e.path.length && V.dist(V.at(e), to) > 0.6) e.path = [to]; e.sp = 0.9; V.walk(e, dt); return; } }
    if (!n) { if (e.raid && !e.path.length) V.goTo(e, V.PLOTS.hall); V.walk(e, dt); return; }
    e.sp = D.UNITS[e.type].mv >= 3 ? 2.3 : 1.8; V.strike(e, n[0], n[1], dt);
  });
  V.ents = V.ents.filter(e => !(e.dead && (e.gone = (e.gone || 0) + dt) > 0.6));
  if (R) { const left = V.ents.filter(e => e.raid && !e.dead).length; if (!left && R.wave) R.waveAt = Math.min(R.waveAt, R.t + 1.5); if (R.heroDown || (!left && !R.wave)) V.endRaid(!R.heroDown); }
};
V.strike = function (e, t, d, dt) {
  if (d > e.rng) { if (!e.path || !e.path.length || V.dist(e.path[e.path.length - 1], V.at(t)) > 0.6) V.goTo(e, V.at(t)); V.walk(e, dt); }
  else { e.path = []; e.moving = false; e.face = t.x - t.y > e.x - e.y ? 1 : -1; if (e.cd <= 0) { e.cd = e.every; e.swing = 0.22; V.hit(e, t); } }
};
V.cast = function (k) {
  const h = V.hero; if ((V.raid && V.raid.over) || h.dead || (h.spell || 0) > V.t) return;
  const foes = V.ents.filter(e => e.k === "foe" && !e.dead), fire = { atk: 0, rng: 0, side: 0, x: h.x, y: h.y, hero: 1 }; let did = false;
  if (k === "lance") { const t = h.goal && h.goal.k === "foe" ? h.goal.e : foes.slice().sort((a, b) => V.dist(V.at(a), V.at(h)) - V.dist(V.at(b), V.at(h)))[0]; if (!t || V.dist(V.at(t), V.at(h)) > 6.5) return V.say("Nobody close enough to burn."); V.fx.push({ k: "bolt", a: V.at(h), b: V.at(t), col: "#ff9a3c", t: 0.3, w: 5 }); fire.atk = 10; V.hit(fire, t); did = true; }
  if (k === "flare") { V.fx.push({ k: "ring", x: h.x, y: h.y, t: 0.45 }); fire.atk = 7; V.ents.slice().forEach(e => { if (!e.dead && e.k !== "folk" && V.dist(V.at(e), V.at(h)) <= 1.9) V.hit(fire, e); }); did = true; }
  if (!did) return; h.spell = V.t + 1.2; h.swing = 0.3; V.casts++; const entered = G.spend(B.spCost(k)); if (G.stage().id !== "toll") G.approve("dilys", -1); if (entered) UI.stageNote(entered); G.save();
};
V.endRaid = function (won) {
  const R = V.raid; R.over = true; V.syncHp(); const hero = G.hero();
  const res = { won, fled: false, heroDown: !!R.heroDown, downed: R.downed.concat(R.heroDown ? [hero.id] : []), kills: V.kills, fought: R.fought, casts: V.casts };
  const done = () => { V.raid = null; V.kills = {}; V.casts = 0; V.ents = V.ents.filter(e => !e.raid); UI.afterFight("raid", res); V.hero.dead = false; V.hero.hp = Math.max(1, G.hero().hp); if (V.cv && V.cv.isConnected) { V.muster(); V.mode = null; UI.holdChrome(); } };
  if (UI.fast) done(); else setTimeout(done, 900);
};
// ---------- taps ----------
V.tap = function (x, y) {
  const h = V.hero, near = o => Math.hypot(o.x - x, o.y - y); if ((V.raid && V.raid.over) || h.dead) return; h.work = null;
  const pick = k => V.hits.filter(o => o.k === k && near(o) < o.r).sort((a, b) => near(a) - near(b))[0];
  const foe = pick("foe"); if (foe) { h.goal = { k: "foe", e: foe.e }; return; }
  const w = V.world(x, y), stand = (p, r) => { const d = V.dist(V.at(h), p) || 1; return d < r + 0.25 ? [h.x, h.y] : [p[0] + (h.x - p[0]) / d * r, p[1] + (h.y - p[1]) / d * r]; };
  const go = (goal, to) => { h.goal = goal; V.goTo(h, to); if (!h.path.length) h.path = [[h.x, h.y]]; };
  // whatever is nearest your finger: something to gather first, then a person, then a building
  const n = pick("n"), f = V.danger ? null : pick("f"), b = V.danger ? null : pick("b");
  if (n && (!f || near(n) <= near(f) + 6)) return go({ k: "n", n: n.n }, stand([n.n.x, n.n.y], 0.7));
  if (f) return go({ k: f.unit ? "u" : "f", id: f.id }, stand(V.at(f.e), 0.7));
  if (b) return go({ k: "b", id: b.id }, stand(V.PLOTS[b.id], 0.95 * V.PLOTS[b.id][2]));
  h.goal = null; V.goTo(h, [Math.max(0.6, Math.min(V.W - 0.6, w[0])), Math.max(0.6, Math.min(V.W - 0.6, w[1]))]); V.fx.push({ k: "mark", x: w[0], y: w[1], t: 0.5 });
};
// ---------- drawing ----------
V.stakes = function (c, a, b, lvl, gate) {
  const n = Math.round(V.dist(a, b) * 4.5), hgt = 11 + lvl * 5;
  for (let i = 0; i <= n; i++) { const gx = a[0] + (b[0] - a[0]) * i / n, gy = a[1] + (b[1] - a[1]) * i / n; if (gate && V.dist([gx, gy], [V.IN[1], V.IN[1]]) < 1.25) continue; const p = V.scr(gx, gy); if (p[0] < -10 || p[0] > V.w + 10 || p[1] < -10 || p[1] > V.h + 40) continue;
    c.fillStyle = i % 2 ? "#2b211b" : "#3a2c21"; c.beginPath(); c.moveTo(p[0] - 3.2, p[1] + 1); c.lineTo(p[0] - 3.2, p[1] - hgt + 4); c.lineTo(p[0], p[1] - hgt - 1); c.lineTo(p[0] + 3.2, p[1] - hgt + 4); c.lineTo(p[0] + 3.2, p[1] + 1); c.closePath(); c.fill(); c.fillStyle = "rgba(224,162,90,.18)"; c.fillRect(p[0] - 3.2, p[1] - hgt + 4, 1.3, hgt - 3); }
};
V.text = function (c, t, x, y, col, font) { c.font = font || "700 11px Cinzel, serif"; c.textAlign = "center"; c.lineWidth = 3; c.strokeStyle = "rgba(10,7,5,.92)"; c.strokeText(t, x, y); c.fillStyle = col || "#f3d2b4"; c.fillText(t, x, y); };
V.onScreen = (p, m) => p[0] > -m && p[0] < V.w + m && p[1] > -m && p[1] < V.h + m;
V.draw = function () {
  const c = V.ctx, s = G.s, h = V.hero, w = V.ws(); if (!c || !s) return;
  c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); c.fillStyle = "#070505"; c.fillRect(0, 0, V.w, V.h); V.hits = []; V.labels = []; V.lights = [];
  const o = V.scr(0, 0); c.save(); c.transform(V.tw / 2, V.th / 2, -V.tw / 2, V.th / 2, o[0], o[1]);
  // ground: only the patches you can see
  const span = Math.ceil((V.w / V.tw + V.h / V.th) / 2) + 4, x0 = Math.floor((V.cam[0] - span) / 4) * 4, y0 = Math.floor((V.cam[1] - span) / 4) * 4;
  // black rock everywhere, then each kind of ground laid over it as a soft-edged patch so nothing ends on a straight line
  const base = IMG.t_basalt; for (let x = x0; x < V.cam[0] + span; x += 4) for (let y = y0; y < V.cam[1] + span; y += 4) if (base && base.width) c.drawImage(base, x, y, 4.03, 4.03);
  for (let x = x0 - 4; x < V.cam[0] + span + 4; x += 4) for (let y = y0 - 4; y < V.cam[1] + span + 4; y += 4) { const bm = V.biome(Math.max(0, Math.min(V.W - 1, x + 2)), Math.max(0, Math.min(V.W - 1, y + 2))); if (bm === "t_basalt" || V.dist([x + 2, y + 2], [VC, VC]) < 6.5) continue; const bl = V.blob(bm), j = V.biomeGrid[((x >> 2) * 5 + (y >> 2) * 11 + 400) % 400]; c.drawImage(bl, x - 2.2 + j, y - 2.2 + (1 - j), 8.4, 8.4); }
  if (s.b.hall) c.drawImage(V.blob("t_ash"), VC - 9.5, VC - 9.5, 19, 19);
  c.lineCap = "round"; c.strokeStyle = "rgba(20,14,10,.5)"; c.lineWidth = 0.7; c.beginPath(); c.moveTo(V.PLOTS.hall[0] + 0.8, V.PLOTS.hall[1] + 0.8); c.lineTo(VC + 16, VC + 16); c.stroke();
  if (s.b.hall) { c.lineWidth = 0.36; c.strokeStyle = "rgba(20,14,10,.4)"; Object.keys(V.PLOTS).forEach(id => { if (id === "hall" || id === "wall" || !s.b[id]) return; const p = V.PLOTS[id], hl = V.PLOTS.hall; c.beginPath(); c.moveTo(hl[0] + 0.6, hl[1] + 0.6); c.lineTo(p[0] + 0.2, p[1] + 0.2); c.stroke(); }); }
  const flick = 0.5 + 0.5 * Math.sin(V.t * 6.3) * Math.sin(V.t * 2.6), glow = (p, R, a) => { const gr = c.createRadialGradient(p[0], p[1], 0.1, p[0], p[1], R); gr.addColorStop(0, "rgba(255,150,60," + a + ")"); gr.addColorStop(1, "rgba(255,122,26,0)"); c.fillStyle = gr; c.beginPath(); c.arc(p[0], p[1], R, 0, 7); c.fill(); V.lights.push([p[0], p[1], R * 1.5]); };
  if (s.b.hall) glow([V.PLOTS.hall[0] + 0.5, V.PLOTS.hall[1] + 0.5], 2.8, 0.2 + 0.06 * flick);
  if (G.fireRadius()) glow(V.PLOTS.fire, 2.6 + s.b.fire * 0.8, 0.26 + 0.1 * flick);
  if (s.b.forge && G.working("forge").length) glow([V.PLOTS.forge[0] + 0.2, V.PLOTS.forge[1] + 0.3], 1.4, 0.22 + 0.1 * flick);
  V.packs.concat(V.outposts).forEach(pk => { if (pk.live) glow([pk.x, pk.y], 1.6, 0.2 + 0.08 * flick); });
  V.fx.forEach(f => { if (f.k === "mark") { c.strokeStyle = "rgba(255,217,168," + f.t * 1.6 + ")"; c.lineWidth = 0.06; c.beginPath(); c.arc(f.x, f.y, 0.5 - f.t * 0.5, 0, 7); c.stroke(); } if (f.k === "ring") { c.strokeStyle = "rgba(255,140,50," + f.t * 2 + ")"; c.lineWidth = 0.3; c.beginPath(); c.arc(f.x, f.y, 1.9 * (1 - f.t / 0.45), 0, 7); c.stroke(); c.fillStyle = "rgba(255,120,30," + f.t * 0.6 + ")"; c.fill(); } });
  c.restore();
  const a = V.IN[0], b = V.IN[1], hold = V.dist(V.cam, [VC, VC]) < 22; if (hold && s.b.wall) { V.stakes(c, [a, a], [a, b], s.b.wall); V.stakes(c, [a, a], [b, a], s.b.wall); }
  const things = [], vis = (x, y) => Math.abs(x - V.cam[0]) + Math.abs(y - V.cam[1]) < span + 2;
  V.decor.forEach(d => { if (vis(d.x, d.y)) things.push({ k: "dec", x: d.x, y: d.y, d }); });
  V.nodes.forEach(n => { if (vis(n.x, n.y)) things.push({ k: "node", x: n.x, y: n.y, n }); });
  V.outposts.forEach(p => { if (vis(p.x, p.y)) things.push({ k: "out", x: p.x, y: p.y - 0.01, p }); });
  V.loot.forEach(L => { if (vis(L.x, L.y)) things.push({ k: "loot", x: L.x, y: L.y, L }); });
  if (hold) Object.keys(V.PLOTS).forEach(id => { if (id !== "wall") things.push({ k: "b", id, x: V.PLOTS[id][0], y: V.PLOTS[id][1] }); });
  V.ents.forEach(e => { if (vis(e.x, e.y)) things.push({ k: "e", x: e.x, y: e.y, e }); }); things.push({ k: "e", x: h.x, y: h.y, e: h });
  if (hold && s.b.wall) { things.push({ k: "wl", x: 0, y: 0 }); things.push({ k: "wr", x: 0, y: 0 }); }
  if (hold) things.push({ k: "b", id: "wall", x: V.PLOTS.wall[0] + 0.3, y: V.PLOTS.wall[1] + 0.3 });
  // a wall is a line: who stands behind it or before it depends on which side of it they are on
  const near = th => Math.abs(th.x - VC) < 8 && Math.abs(th.y - VC) < 8, depth = th => th.k === "wl" ? b * 2 - 0.02 : th.k === "wr" ? b * 2 - 0.01 : th.k === "b" ? th.x + th.y + (th.id === "wall" ? 0.4 : 0) : th.x + th.y + (near(th) && (th.y > b || th.x > b) && th.x + th.y < b * 2 ? b * 2 - th.x - th.y + 0.1 : 0) - (near(th) && (th.x < a || th.y < a) && th.x + th.y > a * 2 ? th.x + th.y - a * 2 + 0.1 : 0);
  things.sort((p, q) => depth(p) - depth(q));
  things.forEach(th => {
    if (th.k === "b") V.building(c, th.id); else if (th.k === "e") V.person(c, th.e);
    else if (th.k === "wl") V.stakes(c, [a, b], [b, b], s.b.wall, 1); else if (th.k === "wr") V.stakes(c, [b, a], [b, b], s.b.wall, 1);
    else if (th.k === "dec") V.decorDraw(c, th.d); else if (th.k === "node") V.nodeDraw(c, th.n, w); else if (th.k === "out") V.outDraw(c, th.p, w); else V.lootDraw(c, th.L);
  });
  V.fx.forEach(f => { if (f.k === "bolt") { const p = V.scr(f.a[0], f.a[1]), q = V.scr(f.b[0], f.b[1]); c.strokeStyle = f.col; c.lineWidth = f.w || 2; c.globalAlpha = Math.min(1, f.t * 8); c.beginPath(); c.moveTo(p[0], p[1] - 22); c.lineTo(q[0], q[1] - 18); c.stroke(); c.globalAlpha = 1; } });
  V.darkness(c);
  V.fx.forEach(f => { if (f.k === "num") { const p = V.scr(f.x, f.y); V.text(c, "-" + f.n, p[0], p[1] - 44 - (0.7 - f.t) * 26, f.col, "700 15px Cinzel, serif"); } if (f.k === "say") { const p = V.scr(f.x, f.y); c.globalAlpha = Math.min(1, f.t * 2); V.text(c, f.s, p[0], p[1] - 30 - (1.4 - f.t) * 16, f.col, "700 12.5px Cinzel, serif"); c.globalAlpha = 1; } });
  if (V.nearName) { V.labels.push({ t: V.nearName.t, x: V.nearName.x, y: V.nearName.y, col: "#ffd9a8" }); V.nearName = null; }
  V.labels.forEach(L => { V.text(c, L.t, L.x, L.y, L.col); if (L.sub) V.text(c, L.sub, L.x, L.y + 12, L.subCol, "italic 11px 'IM Fell English', serif"); });
  if (V.note && (V.note.ttl -= 1 / 60) > 0) { c.globalAlpha = Math.min(1, V.note.ttl); V.text(c, V.note.t, V.w / 2, 74, "#ffd9a8", "italic 15px 'IM Fell English', serif"); c.globalAlpha = 1; }
  if (!s.b.hall && !s.build) V.text(c, "Tap the ruin to walk to it", V.w / 2, V.h - 66, "#ffd9a8", "italic 15px 'IM Fell English', serif");
  // which way is home, once the hold is out of sight
  const hp = V.scr(VC, VC); if (!V.onScreen(hp, -40)) { const ang = Math.atan2(hp[1] - V.h / 2, hp[0] - V.w / 2), ex = Math.max(60, Math.min(V.w - 60, V.w / 2 + Math.cos(ang) * (V.w / 2 - 70))), ey = Math.max(70, Math.min(V.h - 90, V.h / 2 + Math.sin(ang) * (V.h / 2 - 80))); c.save(); c.translate(ex, ey); c.rotate(ang); c.fillStyle = "#ffb061"; c.beginPath(); c.moveTo(12, 0); c.lineTo(-6, -7); c.lineTo(-6, 7); c.closePath(); c.fill(); c.restore(); V.text(c, s.holdName, ex, ey + 20, "#ffd9a8", "700 10.5px Cinzel, serif"); }
  V.orbs(c);
};
// the dark, and the light you carry: nothing shows far from a fire
V.darkness = function (c) {
  if (!V.darkCv) { V.darkCv = document.createElement("canvas"); V.darkCv.width = Math.max(2, Math.round(V.w / 2)); V.darkCv.height = Math.max(2, Math.round(V.h / 2)); }
  const d = V.darkCv.getContext("2d"), sc = 0.5; d.globalCompositeOperation = "source-over"; d.clearRect(0, 0, V.darkCv.width, V.darkCv.height); d.fillStyle = "rgba(5,3,2,.9)"; d.fillRect(0, 0, V.darkCv.width, V.darkCv.height); d.globalCompositeOperation = "destination-out";
  const hole = (p, R, k) => { const g = d.createRadialGradient(p[0] * sc, p[1] * sc, R * 0.15 * sc, p[0] * sc, p[1] * sc, R * sc); g.addColorStop(0, "rgba(0,0,0," + (k || 1) + ")"); g.addColorStop(1, "rgba(0,0,0,0)"); d.fillStyle = g; d.save(); d.translate(p[0] * sc, p[1] * sc); d.scale(1, 0.62); d.translate(-p[0] * sc, -p[1] * sc); d.beginPath(); d.arc(p[0] * sc, p[1] * sc, R * sc, 0, 7); d.fill(); d.restore(); };
  hole(V.scr(V.hero.x, V.hero.y), V.tw * 5.4); V.lights.forEach(L => hole(V.scr(L[0], L[1]), V.tw * L[2], 0.9));
  c.drawImage(V.darkCv, 0, 0, V.w, V.h);
};
V.decorDraw = function (c, d) {
  const p = V.scr(d.x, d.y); if (!V.onScreen(p, 80)) return;
  if (d.kind === "rock") { const z = V.tw * d.z, im = IMG[d.art]; if (im && im.width) c.drawImage(im, p[0] - z / 2, p[1] - z * 0.7, z, z); return; }
  // a burnt tree: the charwood is what is left of a forest
  const hgt = 46 * d.z + 20; c.fillStyle = "rgba(0,0,0,.4)"; c.beginPath(); c.ellipse(p[0], p[1], 12, 4, 0, 0, 7); c.fill();
  c.strokeStyle = "#17110e"; c.lineCap = "round"; c.lineWidth = 6; c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[0] + d.lean * 10, p[1] - hgt * 0.5, p[0] + d.lean * 16, p[1] - hgt); c.stroke();
  c.lineWidth = 3; [[0.45, -1, 0.3], [0.62, 1, 0.34], [0.8, -1, 0.22]].forEach(br => { const bx = p[0] + d.lean * 16 * br[0], by = p[1] - hgt * br[0]; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + br[1] * hgt * br[2], by - hgt * br[2] * 0.7); c.stroke(); });
  c.strokeStyle = "rgba(120,60,30,.35)"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(p[0] - 1, p[1] - 3); c.lineTo(p[0] + d.lean * 8 - 1, p[1] - hgt * 0.45); c.stroke();
};
V.nodeDraw = function (c, n, w) {
  const p = V.scr(n.x, n.y); if (!V.onScreen(p, 60)) return; const used = w.used[n.id] === G.s.day, def = V.NODE[n.kind]; c.globalAlpha = used ? 0.4 : 1;
  c.fillStyle = "rgba(0,0,0,.4)"; c.beginPath(); c.ellipse(p[0], p[1], 14, 5, 0, 0, 7); c.fill();
  if (n.kind === "vein") { const z = V.tw * 0.62, im = IMG[n.art]; if (im && im.width) c.drawImage(im, p[0] - z / 2, p[1] - z * 0.72, z, z); if (!used) { c.fillStyle = "#ff9a3c"; [[-6, -10], [4, -16], [8, -6]].forEach(q => { c.beginPath(); c.arc(p[0] + q[0], p[1] + q[1], 1.8 + Math.sin(V.t * 3 + q[0]) * 0.6, 0, 7); c.fill(); }); } }
  else if (n.kind === "stump") { c.fillStyle = "#1a1310"; c.beginPath(); c.moveTo(p[0] - 8, p[1]); c.lineTo(p[0] - 6, p[1] - 16); c.lineTo(p[0] - 1, p[1] - 21); c.lineTo(p[0] + 5, p[1] - 15); c.lineTo(p[0] + 8, p[1]); c.closePath(); c.fill(); c.strokeStyle = "#4a3324"; c.lineWidth = 1.2; c.stroke(); if (!used) { c.fillStyle = "rgba(255,122,26,.75)"; c.fillRect(p[0] - 3, p[1] - 12, 2, 5); c.fillRect(p[0] + 2, p[1] - 8, 2, 4); } }
  else { c.strokeStyle = "#3c2a1c"; c.lineWidth = 1.6; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + i * 5, p[1] - 14 - (2 - Math.abs(i)) * 3); c.stroke(); if (!used) { c.fillStyle = i % 2 ? "#c7352b" : "#e2553f"; c.beginPath(); c.arc(p[0] + i * 5, p[1] - 15 - (2 - Math.abs(i)) * 3, 3, 0, 7); c.fill(); } } }
  c.globalAlpha = 1; if (used) return;
  if (V.dist([n.x, n.y], V.at(V.hero)) < 3) V.labels.push({ t: def.name, x: p[0], y: p[1] - 30, col: "#d8c9b4" });
  if (V.hero.work && V.hero.work.n === n) { c.fillStyle = "rgba(10,7,5,.85)"; c.fillRect(p[0] - 16, p[1] + 8, 32, 4); c.fillStyle = "#e0a25a"; c.fillRect(p[0] - 16, p[1] + 8, 32 * (1 - V.hero.work.t / 1.3), 4); }
  V.hits.push({ k: "n", n, x: p[0], y: p[1] - 10, r: 26 });
};
V.outDraw = function (c, pk, w) {
  const p = V.scr(pk.x, pk.y); if (!V.onScreen(p, 120)) return; const z = V.tw * 1.9, im = IMG.s_camp, done = w.out[pk.id]; c.globalAlpha = done ? 0.4 : 1; if (im && im.width) c.drawImage(im, p[0] - z / 2, p[1] - z * 0.72, z, z); c.globalAlpha = 1;
  V.labels.push({ t: "Raider outpost", x: p[0], y: p[1] + z * 0.2, col: done ? "#8f7b69" : "#c7d3d9", sub: done ? "Broken" : "They are holding someone here", subCol: done ? "#8f7b69" : "#e08a78" });
};
V.lootDraw = function (c, L) {
  const p = V.scr(L.x, L.y); if (!V.onScreen(p, 40)) return; const col = L.item ? V.TIER[L.item.tier] : "#d9a441", pulse = 0.6 + 0.4 * Math.sin(V.t * 5 + L.x);
  const g = c.createRadialGradient(p[0], p[1] - 4, 1, p[0], p[1] - 4, 16); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.globalAlpha = 0.5 * pulse; c.fillStyle = g; c.beginPath(); c.arc(p[0], p[1] - 4, 16, 0, 7); c.fill(); c.globalAlpha = 1;
  if (L.item) { c.fillStyle = "#2b211b"; c.strokeStyle = col; c.lineWidth = 1.5; c.beginPath(); c.moveTo(p[0] - 7, p[1]); c.lineTo(p[0] - 5, p[1] - 9); c.lineTo(p[0] + 5, p[1] - 9); c.lineTo(p[0] + 7, p[1]); c.closePath(); c.fill(); c.stroke(); V.labels.push({ t: L.item.name, x: p[0], y: p[1] - 16, col }); V.lights.push([L.x, L.y, 1.2]); }
  else { c.fillStyle = "#d9a441"; c.strokeStyle = "#7a5a1c"; c.lineWidth = 1; [[-3, -2], [3, -3], [0, -6]].forEach(q => { c.beginPath(); c.ellipse(p[0] + q[0], p[1] + q[1], 3.5, 2, 0, 0, 7); c.fill(); c.stroke(); }); }
};
V.building = function (c, id) {
  const s = G.s, b = D.BUILDINGS[id], pl = V.PLOTS[id], l = s.b[id], busy = s.build && s.build.id === id, p = V.scr(pl[0], pl[1]), im = IMG[b.art];
  const z = V.tw * 1.75 * pl[2] * (l ? 0.9 + 0.07 * l : 0.86); if (!V.onScreen(p, z)) return;
  c.save(); c.translate(p[0], p[1] + z * 0.06); c.scale(1, 0.5); c.beginPath(); c.arc(0, 0, z * 0.4, 0, 7); c.fillStyle = l ? "rgba(0,0,0,.42)" : "rgba(0,0,0,.2)"; c.fill(); if (!l) { c.setLineDash([6, 6]); c.lineWidth = 1.8; c.strokeStyle = busy ? "#e0a25a" : "rgba(224,162,90,.5)"; c.stroke(); } c.restore();
  if (im && im.width) { c.globalAlpha = l ? 1 : busy ? 0.5 : 0.18; c.drawImage(im, p[0] - z / 2, p[1] - z * 0.66, z, z); c.globalAlpha = 1; }
  const job = D.JOBS[id], on = job && l ? G.working(id).length : 0, ly = p[1] + z * 0.33; let sub = "", col = "#b89e88";
  if (busy) { const d = Math.ceil(s.build.left / (1 + Math.min(2, G.idle().length))); sub = "Building, " + d + (d === 1 ? " day" : " days"); col = "#e0a25a"; }
  else if (!l) sub = id === "hall" ? "A ruin" : ""; else if (job && !on) { sub = "Nobody working"; col = "#e08a78"; } else if (id === "fire" && !G.fireRadius()) { sub = "Dark: no coal"; col = "#e08a78"; }
  V.lights.push([pl[0], pl[1], l ? 1.6 : 1.2]);
  V.labels.push({ t: b.name + (l > 1 ? " " + ["", "", "II", "III"][l] : ""), x: p[0], y: ly, col: l ? "#f3d2b4" : "#8f7b69", sub, subCol: col });
  V.hits.push({ k: "b", id, x: p[0], y: p[1] - z * 0.14, r: z * 0.4 });
};
// a person on the ground: legs that walk, a body, a head, and whatever they carry
V.LOOK = {
  hero: { tunic: "#9e2b25", cloak: "#5c1612", hair: "#2a1a12", wp: "fire", sz: 1.12 },
  cadoc: { tunic: "#5a4636", hair: "#8a8076", helm: "#6d6259", wp: "sword", shield: "#7a2a22", sz: 1.12 }, tavish: { tunic: "#6b5a2e", hair: "#a8632a", wp: "jav" }, dilys: { tunic: "#4a2f3a", cloak: "#2c1b22", hair: "#d8d0c8", wp: "fire" },
  levy: { tunic: "#6e4a2c", hair: "#3a2a1c", wp: "spear" }, shieldaxe: { tunic: "#5a3a2a", helm: "#7a6e62", wp: "axe", shield: "#7a2a22" }, emberclad: { tunic: "#3d3632", helm: "#8a7d70", wp: "sword", shield: "#9e2b25", sz: 1.1 },
  thrower: { tunic: "#6b5a2e", hair: "#4a3320", wp: "jav" }, firejav: { tunic: "#7a3a1e", hair: "#4a3320", wp: "jav" }, adept: { tunic: "#6a2620", cloak: "#3a1612", hair: "#2a1a12", wp: "fire" },
  r_axe: { tunic: "#3d4a52", helm: "#59636a", wp: "axe" }, r_archer: { tunic: "#39453f", hood: "#2a332e", wp: "bow" }, r_brute: { tunic: "#2e3338", helm: "#4a5258", wp: "club", sz: 1.38 },
  grower: { tunic: "#6a6230", hair: "#5a3a22", wp: "hoe" }, collier: { tunic: "#2e2a28", hair: "#1a1614", wp: "pick" }, carter: { tunic: "#6e4c2e", hair: "#7a5a3a" }, smith: { tunic: "#3a2f2a", apron: "#6e3222", hair: "#2a1a12", wp: "hammer" }, sentry: { tunic: "#3f4d55", hood: "#2c383f", wp: "spear" }
};
// painted figures: one picture each, turned to face the way they walk, rocked as they step and thrown forward as they strike
V.fig = function (e) { const k = e === V.hero ? G.s.art : e.k === "folk" ? e.f.trade + (e.f.id % 2 ? "2" : "") : e.type; let im = IMG["f_" + k]; if ((!im || !im.width) && e.k === "folk") im = IMG["f_" + e.f.trade]; return im && im.width ? im : null; };
// each painting is cut once into a body and two legs, so the legs can swing from the hip while the feet stay on the ground
V.GAIT = { dilys: 0.45, adept: 0.45, grower2: 0.45, carter2: 0.45, r_captain: 0.6, hero_f: 0.85, hero_m: 0.85, r_brute: 0.8 };
V.cuts = {};
V.cut = function (im, key) {
  if (V.cuts[key]) return V.cuts[key];
  const w = im.width, h = im.height, big = key === "f_r_brute" ? 1.15 : 1, leg = Math.round(60 * big), half = Math.round(31 * big), hip = h - leg, cx = w / 2;
  const mk = fn => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const x = cv.getContext("2d"); fn(x); x.globalCompositeOperation = "lighter"; x.globalAlpha = 0.22; x.drawImage(cv, 0, 0); return cv; };
  const part = (x0, x1) => mk(x => { x.save(); x.beginPath(); x.rect(x0, hip - 4, x1 - x0, leg + 4); x.clip(); x.drawImage(im, 0, 0); x.restore(); const g = x.createLinearGradient(0, hip - 4, 0, hip - 1); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)"); x.globalCompositeOperation = "destination-in"; x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "source-over"; });
  const body = mk(x => { x.drawImage(im, 0, 0); x.globalCompositeOperation = "destination-out"; const g = x.createLinearGradient(0, hip, 0, hip + 7); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)"); x.fillStyle = g; x.fillRect(cx - half, hip, half * 2, leg); x.globalCompositeOperation = "source-over"; });
  return V.cuts[key] = { body, a: part(cx - half, cx), b: part(cx, cx + half), leg, w, h, whole: mk(x => x.drawImage(im, 0, 0)) };
};
V.sprite = function (c, e, im, p, S, bob, st, sw, work) {
  const H = 62 * S * (im.height / 150) * (e.boss ? 1.12 : 1), W = H * im.width / im.height, f = e.face || 1, bw = 15 * S, key = im.src.replace(/^.*\/|\.webp.*$/g, "");
  if (e.dead) { const a = Math.max(0, 1 - (e.gone || 0) / 0.6); c.globalAlpha = a; c.fillStyle = "rgba(60,8,6,.6)"; c.beginPath(); c.ellipse(p[0], p[1], bw * 1.3, bw * 0.45, 0, 0, 7); c.fill(); c.save(); c.translate(p[0], p[1] - 3); c.scale(f, 0.55); c.rotate(-1.45); c.drawImage(im, -W / 2, -H * 0.5, W, H); c.restore(); c.globalAlpha = 1; return H; }
  // ease in and out of a walk rather than snapping
  const now = V.t, dt = Math.min(0.1, Math.max(0, now - (e.gt === undefined ? now : e.gt))); e.gt = now; e.gait = Math.max(0, Math.min(1, (e.gait || 0) + (e.moving ? dt * 7 : -dt * 6)));
  const C = V.cut(im, key), g = e.gait, amp = (V.GAIT[key.slice(2)] || 1) * g, ph = (e.stride || 0) * 3.1, k = H / C.h;
  const swing = Math.sin(ph) * 0.36 * amp, rise = Math.abs(Math.sin(ph)) * 2.4 * g, breathe = Math.sin(now * 1.9 + e.x * 3) * 0.5 * (1 - g);
  c.fillStyle = "rgba(0,0,0,.5)"; c.beginPath(); c.ellipse(p[0], p[1], bw * (1 + Math.abs(swing) * 0.5), bw * 0.38, 0, 0, 7); c.fill();
  c.save(); c.translate(p[0] + f * sw * 5 * S, p[1] + 2 * S); c.scale(f * k, k); c.rotate(sw * 0.3);
  const legDraw = (cv, px, ang, lift) => { c.save(); c.translate(px, -C.leg); c.rotate(ang); c.scale(1, 1 - lift); c.translate(-px, C.leg); c.drawImage(cv, -C.w / 2, -C.h); c.restore(); };
  if (g > 0.02) {
    legDraw(C.a, -7, swing, Math.max(0, Math.cos(ph)) * 0.1 * amp); legDraw(C.b, 7, -swing, Math.max(0, -Math.cos(ph)) * 0.1 * amp);
    c.save(); c.translate(0, -C.leg); c.rotate(0.05 * g + Math.sin(ph) * 0.022 * g + work * 0.08); c.translate(0, C.leg - rise); c.drawImage(C.body, -C.w / 2, -C.h); c.restore();
  } else { c.save(); c.translate(0, -C.leg); c.rotate(work * 0.08); c.translate(0, C.leg - breathe); c.drawImage(C.whole, -C.w / 2, -C.h); c.restore(); }
  if ((e.flash || 0) > 0) { c.globalCompositeOperation = "lighter"; c.globalAlpha = 0.75; c.drawImage(im, -C.w / 2, -C.h); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; }
  c.restore();
  if (e === V.hero || e.type === "adept" || e.type === "dilys") { const fl = (5 + Math.sin(V.t * 11 + e.x) * 1.4 + sw * 6) * S, gx = p[0] + f * 20 * S, gy = p[1] - rise * k - 40 * S, gr = c.createRadialGradient(gx, gy, 0.5, gx, gy, fl * 2.2); gr.addColorStop(0, "rgba(255,220,150,.85)"); gr.addColorStop(0.4, "rgba(255,122,26,.5)"); gr.addColorStop(1, "rgba(255,122,26,0)"); c.fillStyle = gr; c.beginPath(); c.arc(gx, gy, fl * 2.2, 0, 7); c.fill(); }
  return H + 2;
};
V.person = function (c, e) {
  const p = V.scr(e.x, e.y); if (!V.onScreen(p, 50)) return;
  const hero = e === V.hero, L = V.LOOK[hero ? "hero" : e.k === "folk" ? e.f.trade : e.type] || V.LOOK.levy, S = (L.sz || 1) * (V.tw / 68), f = e.face || 1;
  const st = e.moving ? Math.sin((e.stride || 0) * 3.1) : 0, bob = e.moving ? Math.abs(Math.cos((e.stride || 0) * 3.1)) * 1.5 : Math.sin(V.t * 2 + e.x) * 0.4, sw = (e.swing || 0) / 0.22, work = (hero && e.work) || (e.k === "folk" && !e.moving && e.f.job) ? Math.sin(V.t * (hero ? 14 : 5) + e.x * 3) : 0;
  const im = V.fig(e); let tall = 40 * S;
  if (im) { tall = V.sprite(c, e, im, p, S, bob, st, sw, work); if (e.dead) return; } else {
  if (e.dead) { c.globalAlpha = Math.max(0, 1 - (e.gone || 0) / 0.6); c.fillStyle = "rgba(60,8,6,.6)"; c.beginPath(); c.ellipse(p[0], p[1], 15 * S, 5 * S, 0, 0, 7); c.fill(); c.fillStyle = L.tunic; c.beginPath(); c.ellipse(p[0], p[1] - 3, 13 * S, 4.5 * S, 0.2 * f, 0, 7); c.fill(); c.fillStyle = "#c9a07a"; c.beginPath(); c.arc(p[0] + 12 * S * f, p[1] - 4, 3.6 * S, 0, 7); c.fill(); c.globalAlpha = 1; return; }
  c.fillStyle = "rgba(0,0,0,.5)"; c.beginPath(); c.ellipse(p[0], p[1], 10 * S, 3.6 * S, 0, 0, 7); c.fill();
  c.save(); c.translate(p[0], p[1] - bob); c.scale(f * S, S); c.lineCap = "round"; c.lineJoin = "round";
  c.strokeStyle = "#1c1512"; c.lineWidth = 4.2; c.beginPath(); c.moveTo(-2.2, -13); c.lineTo(-2.2 + st * 4.5, -1); c.moveTo(2.2, -13); c.lineTo(2.2 - st * 4.5, -1); c.stroke();
  if (L.cloak) { c.fillStyle = L.cloak; c.beginPath(); c.moveTo(-5, -27); c.quadraticCurveTo(-11 - st * 1.5, -14, -8, -5); c.lineTo(-2, -8); c.lineTo(2, -27); c.closePath(); c.fill(); }
  c.fillStyle = L.tunic; c.strokeStyle = "rgba(10,7,5,.85)"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-5.5, -27); c.lineTo(5.5, -27); c.lineTo(6.2, -11); c.lineTo(-6.2, -11); c.closePath(); c.fill(); c.stroke();
  if (L.apron) { c.fillStyle = L.apron; c.fillRect(-3.5, -24, 7, 13); } c.fillStyle = "rgba(20,14,10,.55)"; c.fillRect(-6, -17.5, 12, 1.8);
  if (L.shield) { c.fillStyle = L.shield; c.strokeStyle = "#e0a25a"; c.lineWidth = 1.2; c.beginPath(); c.ellipse(-6.5, -19, 5, 6.5, 0, 0, 7); c.fill(); c.stroke(); }
  const ang = -0.5 + sw * 1.5 + work * 0.6, ax = 5.5 + Math.cos(ang) * 8, ay = -19 + Math.sin(ang) * 8;
  c.strokeStyle = L.tunic; c.lineWidth = 3.6; c.beginPath(); c.moveTo(5, -25); c.lineTo(ax, ay); c.stroke(); c.fillStyle = "#c9a07a"; c.beginPath(); c.arc(ax, ay, 2, 0, 7); c.fill();
  c.save(); c.translate(ax, ay); c.rotate(sw * 1.4 + work * 0.7); const wp = L.wp;
  if (wp === "spear" || wp === "jav") { const top = wp === "jav" ? -20 : -27; c.strokeStyle = "#5a4230"; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, 12); c.lineTo(0, top); c.stroke(); c.fillStyle = "#b9c7ce"; c.beginPath(); c.moveTo(-2.2, top + 1); c.lineTo(0, top - 7); c.lineTo(2.2, top + 1); c.closePath(); c.fill(); }
  else if (wp === "sword") { c.strokeStyle = "#c7d3d9"; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, -1); c.lineTo(0, -19); c.stroke(); c.strokeStyle = "#7a5a1c"; c.lineWidth = 2; c.beginPath(); c.moveTo(-3.5, -1); c.lineTo(3.5, -1); c.stroke(); }
  else if (wp === "axe" || wp === "pick" || wp === "hoe" || wp === "hammer" || wp === "club") { c.strokeStyle = "#5a4230"; c.lineWidth = wp === "club" ? 3.6 : 2; c.beginPath(); c.moveTo(0, 5); c.lineTo(0, -16); c.stroke(); c.fillStyle = wp === "club" ? "#3a2c21" : "#9aa7ad"; c.beginPath(); if (wp === "axe") { c.moveTo(0, -17); c.lineTo(7, -20); c.lineTo(7, -10); c.lineTo(0, -12); } else if (wp === "pick") { c.moveTo(-7, -13); c.quadraticCurveTo(0, -20, 7, -13); c.lineTo(0, -15); } else if (wp === "hoe") c.rect(0, -17, 6, 2.6); else if (wp === "hammer") c.rect(-4, -19, 8, 5); else c.ellipse(0, -17, 4.5, 6.5, 0, 0, 7); c.closePath(); c.fill(); }
  else if (wp === "bow") { c.strokeStyle = "#6e4c2e"; c.lineWidth = 2; c.beginPath(); c.arc(-2, -4, 12, -1.2, 1.2); c.stroke(); c.strokeStyle = "rgba(220,210,190,.7)"; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-2 + Math.cos(-1.2) * 12, -4 + Math.sin(-1.2) * 12); c.lineTo(-2 + Math.cos(1.2) * 12, -4 + Math.sin(1.2) * 12); c.stroke(); }
  else if (wp === "fire") { const fl = 2.6 + Math.sin(V.t * 11 + e.x) * 0.9 + sw * 3, g = c.createRadialGradient(0, -2, 0.5, 0, -2, fl * 2.4); g.addColorStop(0, "rgba(255,220,150,.95)"); g.addColorStop(0.4, "rgba(255,122,26,.7)"); g.addColorStop(1, "rgba(255,122,26,0)"); c.fillStyle = g; c.beginPath(); c.arc(0, -2, fl * 2.4, 0, 7); c.fill(); }
  c.restore();
  c.fillStyle = "#c9a07a"; c.strokeStyle = "rgba(10,7,5,.85)"; c.lineWidth = 1.1; c.beginPath(); c.arc(0.6, -32, 4.6, 0, 7); c.fill(); c.stroke();
  if (L.helm) { c.fillStyle = L.helm; c.beginPath(); c.arc(0.6, -33, 5, Math.PI, 0); c.lineTo(5.6, -31.5); c.lineTo(-4.4, -31.5); c.closePath(); c.fill(); c.fillRect(2.4, -32, 1.4, 4); }
  else if (L.hood) { c.fillStyle = L.hood; c.beginPath(); c.arc(0, -32.5, 5.8, Math.PI * 0.85, Math.PI * 2.1); c.lineTo(-4, -26); c.closePath(); c.fill(); }
  else { c.fillStyle = L.hair; c.beginPath(); c.arc(0, -33.4, 4.9, Math.PI * 0.95, Math.PI * 2.02); c.lineTo(-4.6, -29); c.closePath(); c.fill(); }
  if ((e.flash || 0) > 0) { c.globalAlpha = 0.6; c.fillStyle = "#fff"; c.beginPath(); c.arc(0, -20, 15, 0, 7); c.fill(); c.globalAlpha = 1; }
  c.restore();
  }
  const top = p[1] - bob - tall;
  if (e.max && (e.k === "foe" ? e.hp < e.max || e.woke || e.raid : e.hp < e.max)) { const bw = 28; c.fillStyle = "rgba(10,7,5,.85)"; c.fillRect(p[0] - bw / 2, top - 4, bw, 4); c.fillStyle = e.side ? "#c7352b" : "#e0a25a"; c.fillRect(p[0] - bw / 2, top - 4, bw * Math.max(0, e.hp / e.max), 4); }
  if (V.hero.goal && V.hero.goal.e === e) { c.strokeStyle = "#e2553f"; c.lineWidth = 2; c.beginPath(); c.ellipse(p[0], p[1], 13 * S, 5 * S, 0, 0, 7); c.stroke(); }
  if (e.boss) V.labels.push({ t: "Outpost chief", x: p[0], y: top - 9, col: "#ffcf6b" });
  if (!hero && e.k !== "foe" && !V.danger && e.name) { const d = V.dist(V.at(e), V.at(V.hero)); if (d < 2.2 && (!V.nearName || d < V.nearName.d)) V.nearName = { d, t: e.name, x: p[0], y: top - 3 }; }
  if (e.k === "foe") V.hits.push({ k: "foe", e, x: p[0], y: p[1] - 20 * S, r: 32 }); else if (!hero && e.f) V.hits.push({ k: "f", id: e.f.id, e, x: p[0], y: p[1] - 20 * S, r: 24 }); else if (!hero) V.hits.push({ k: "f", unit: 1, id: e.u.id, e, x: p[0], y: p[1] - 20 * S, r: 24 });
};
// health on the left, self-control on the right: the two things you can run out of
V.orbs = function (c) {
  const s = G.s, hp = Math.max(0, V.hero.hp) / V.hero.max, R = 30, y = V.h - R - 10;
  const orb = (x, frac, c1, c2, cap) => { c.save(); c.beginPath(); c.arc(x, y, R, 0, 7); c.fillStyle = "#140f0c"; c.fill(); c.clip(); const g = c.createLinearGradient(0, y - R, 0, y + R); g.addColorStop(0, c1); g.addColorStop(1, c2); c.fillStyle = g; c.fillRect(x - R, y + R - 2 * R * frac, 2 * R, 2 * R * frac); c.fillStyle = "rgba(255,255,255,.14)"; c.beginPath(); c.ellipse(x - 8, y - 12, 10, 6, -0.5, 0, 7); c.fill(); if (cap < 1) { c.fillStyle = "rgba(10,7,5,.8)"; c.fillRect(x - R, y - R, 2 * R, 2 * R * (1 - cap)); } c.restore(); c.beginPath(); c.arc(x, y, R, 0, 7); c.strokeStyle = "#7a5a1c"; c.lineWidth = 3; c.stroke(); c.strokeStyle = "#e0a25a"; c.lineWidth = 1; c.stroke(); };
  orb(R + 12, hp, "#e2553f", "#7a1d18", 1); V.text(c, Math.max(0, Math.round(V.hero.hp)) + " / " + V.hero.max, R + 12, y + 4, "#f3d2b4", "700 10.5px Cinzel, serif");
  const x = V.w - R - 12; orb(x, s.control / 100, "#ffb061", "#c2410c", s.ceiling / 100); V.text(c, G.stage().name, x, y + 4, "#f3d2b4", "700 10.5px Cinzel, serif");
};
