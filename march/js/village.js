// Voidhammer: The Ember March. The hold as a place you walk about in: seen from above and at an angle, in real time.
// Tap the ground to walk. Tap a building or a person to go to them. When raiders come, tap one to fight.
"use strict";
const V = { cv: null, ctx: null, raf: 0, t: 0, last: 0, W: 16, w: 0, h: 0, tw: 68, th: 34, hits: [], labels: [], fx: [], ents: [], hero: null, raid: null, cam: [8, 8] };
// the palisade encloses the middle of the ground; the gate is at the front corner
V.IN = [4, 12];
V.GATE = [11.55, 11.55];
// where each building stands inside the wall (x, y, size)
V.PLOTS = {
  fire:  [5.4, 5.4, 0.9],   store: [8.5, 5.1, 0.95],  long: [5.1, 8.5, 1.0],   hall: [7.7, 7.7, 1.2],
  coal:  [10.4, 6.7, 0.92], field: [6.6, 10.5, 1.0],  forge: [10.6, 9.2, 0.95], wall: [11.5, 11.5, 0.9]
};
V.scr = (gx, gy) => [V.w / 2 + ((gx - V.cam[0]) - (gy - V.cam[1])) * V.tw / 2, V.h / 2 + ((gx - V.cam[0]) + (gy - V.cam[1])) * V.th / 2];
V.world = (px, py) => { const a = (px - V.w / 2) / (V.tw / 2), b = (py - V.h / 2) / (V.th / 2); return [V.cam[0] + (a + b) / 2, V.cam[1] + (b - a) / 2]; };
V.inside = p => p[0] > V.IN[0] && p[0] < V.IN[1] && p[1] > V.IN[0] && p[1] < V.IN[1];
V.dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------- setting the scene ----------
V.mount = function (el) {
  cancelAnimationFrame(V.raf); V.cv = el; V.ctx = el.getContext("2d"); V.resize();
  const s = G.s, rnd = rngFrom(s.seed + 99);
  if (!V.rocks || V.rocksSeed !== s.seed) { V.rocksSeed = s.seed; V.rocks = []; for (let i = 0; i < 26; i++) { const p = [0.6 + rnd() * (V.W - 1.2), 0.6 + rnd() * (V.W - 1.2)]; if (p[0] > V.IN[0] - 0.8 && p[0] < V.IN[1] + 0.8 && p[1] > V.IN[0] - 0.8 && p[1] < V.IN[1] + 0.8) continue; if (V.dist(p, [13, 13]) < 2.2) continue; V.rocks.push({ x: p[0], y: p[1], art: rnd() < 0.5 ? "rock1" : "rock2", z: 0.7 + rnd() * 0.7 }); } }
  if (!V.hero || V.heroSave !== s.seed) { V.heroSave = s.seed; V.hero = { k: "hero", x: V.PLOTS.hall[0] + 1.0, y: V.PLOTS.hall[1] + 0.9, path: [], sp: 3.4 }; }
  V.hero.goal = null; if (!V.raid) V.muster();
  V.cam = [V.hero.x, V.hero.y];
  let down = null;
  el.onpointerdown = e => { down = [e.clientX, e.clientY]; };
  el.onpointerup = e => { if (!down) return; const r = el.getBoundingClientRect(); V.tap(e.clientX - r.left, e.clientY - r.top); down = null; };
  V.last = performance.now(); V.t = 0;
  const loop = now => { if (!V.cv || !V.cv.isConnected || $("screen").hidden) { V.cv = null; return; } const dt = Math.min(0.05, (now - V.last) / 1000); V.last = now; V.step(dt); V.draw(); V.raf = requestAnimationFrame(loop); };
  V.draw(); if (!UI.fast) V.raf = requestAnimationFrame(loop);
};
V.resize = function () { const cv = V.cv, box = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); V.w = box.width; V.h = box.height; cv.width = Math.round(V.w * dpr); cv.height = Math.round(V.h * dpr); V.dpr = dpr; V.tw = Math.max(58, Math.min(84, V.w / 12)); V.th = V.tw / 2; };
// everyone who is at the hold today and can stand: your people, as things that walk about
V.muster = function () {
  const s = G.s, old = {}; V.ents.forEach(e => { if (e.key) old[e.key] = e; }); V.ents = [];
  const keep = (key, make) => { const e = old[key] || make(); e.key = key; V.ents.push(e); return e; };
  s.units.forEach((u, i) => { if (u.type === "hero" || u.down || u.wounded > 0) return; const f = u.folk ? G.folkById(u.folk) : null; if (f && !G.folkActive(f)) return;
    const d = D.UNITS[u.type], e = keep("u" + u.id, () => ({ x: V.PLOTS.hall[0] + 1.3 + (i % 3) * 0.5, y: V.PLOTS.hall[1] + 0.2 + (i % 2) * 0.6 }));
    Object.assign(e, { k: "ally", u, f, art: G.uArt(u), name: G.uName(u), hp: Math.max(1, Math.min(u.hp, G.maxHp(u))), max: G.maxHp(u), atk: d.atk + G.atkBonus(u), def: d.def, rng: d.rng > 1 ? 3.6 : 0.95, every: d.rng > 1 ? 1.9 : 1.3, sp: 3.0, cd: 0, side: 0 }); });
  s.folk.forEach(f => { if (f.uid || !G.folkActive(f)) return; const e = keep("f" + f.id, () => { const p = V.folkSpot(f, f.id); return { x: p[0], y: p[1] }; }); Object.assign(e, { k: "folk", f, name: f.first, sp: 1.5 }); });
};
// ---------- walking ----------
// the way from here to there: through the gate if the wall stands between
V.route = function (from, to) { const wall = G.s.b.wall > 0; if (!wall || V.inside(from) === V.inside(to)) return [to]; const a = [V.GATE[0] - 0.7, V.GATE[1] - 0.7], b = [V.GATE[0] + 0.7, V.GATE[1] + 0.7]; return V.inside(from) ? [a, b, to] : [b, a, to]; };
V.walk = function (e, dt) {
  if (!e.path || !e.path.length) return false; const p = e.path[0], d = V.dist([e.x, e.y], p), stepLen = e.sp * dt;
  if (d <= stepLen) { e.x = p[0]; e.y = p[1]; e.path.shift(); return true; }
  e.x += (p[0] - e.x) / d * stepLen; e.y += (p[1] - e.y) / d * stepLen; e.face = p[0] - e.x - (p[1] - e.y);
  // nobody walks through a building
  Object.keys(V.PLOTS).forEach(id => { if (id === "wall" || !G.s.b[id]) return; const pl = V.PLOTS[id], r = 0.62 * pl[2], dd = V.dist([e.x, e.y], pl); if (dd < r && dd > 0.001) { e.x = pl[0] + (e.x - pl[0]) / dd * r; e.y = pl[1] + (e.y - pl[1]) / dd * r; } });
  e.x = Math.max(0.3, Math.min(V.W - 0.3, e.x)); e.y = Math.max(0.3, Math.min(V.W - 0.3, e.y)); return true;
};
V.goTo = function (e, to) { e.path = V.route([e.x, e.y], to); };
V.folkSpot = function (f, i) {
  const hall = V.PLOTS.hall, s = G.s, ph = V.t / 9 + f.id * 1.7;
  if (V.raid) return [hall[0] + 0.3 + (i % 3) * 0.35, hall[1] - 0.5 + (i % 2) * 0.4];
  if (f.job && s.b[f.job]) { const j = V.PLOTS[f.job], home = Math.sin(ph) > 0.55; return home ? [hall[0] + 0.7, hall[1] + 0.7 + (i % 3) * 0.3] : [j[0] + (j[0] < hall[0] ? 0.6 : -0.5) + Math.sin(ph * 3 + i) * 0.25, j[1] + (j[1] < hall[1] ? 0.6 : -0.5) + Math.cos(ph * 2 + i) * 0.25]; }
  const site = s.build ? V.PLOTS[s.build.id] : hall; return [site[0] + Math.cos(ph * 0.6 + i * 2) * 0.9, site[1] + 0.5 + Math.sin(ph * 0.8 + i) * 0.7];
};
// ---------- one moment of the day ----------
V.step = function (dt) {
  V.t += dt; const h = V.hero, s = G.s;
  // you
  if (h.goal && h.goal.e && h.goal.e.dead) h.goal = null;
  if (h.goal && h.goal.k === "foe") { const e = h.goal.e, d = V.dist([h.x, h.y], [e.x, e.y]); if (d > 1.0) { if (!h.path.length || V.dist(h.path[h.path.length - 1], [e.x, e.y]) > 0.5) V.goTo(h, [e.x, e.y]); } else h.path = []; }
  V.walk(h, dt);
  if (h.goal && h.goal.k !== "foe" && !h.path.length) { const g = h.goal; h.goal = null; if (g.k === "b") UI.building(g.id); else if (g.k === "f") UI.folk(g.id); else if (g.k === "u") UI.soldier(g.id); }
  if (V.raid) V.fight(dt); else V.ents.forEach((e, i) => {
    if (e.k === "folk" || (e.k === "ally" && e.f && e.u.home)) { const to = V.folkSpot(e.f, i); if (!e.path || !e.path.length) { if (V.dist([e.x, e.y], to) > 0.5) V.goTo(e, to); } e.sp = 1.5; V.walk(e, dt); }
    else if (e.k === "ally") { const d = V.dist([e.x, e.y], [h.x, h.y]); if (d > 2.4 && (!e.path || !e.path.length)) V.goTo(e, [h.x + Math.cos(i * 2.1) * 1.2, h.y + Math.sin(i * 2.1) * 1.2]); e.sp = d > 4 ? 3.6 : 2.6; V.walk(e, dt); }
  });
  V.fx = V.fx.filter(f => (f.t -= dt) > 0);
  V.cam[0] += (h.x - V.cam[0]) * Math.min(1, dt * 5); V.cam[1] += (h.y - V.cam[1]) * Math.min(1, dt * 5);
};
// ---------- raiders at the hold: fought here, in real time ----------
V.startRaid = function () {
  const s = G.s, foes = G.foeList("raid"); V.muster();
  const hero = G.hero(), h = V.hero; Object.assign(h, { hp: Math.max(1, Math.min(hero.hp, G.maxHp(hero))), max: G.maxHp(hero), atk: D.UNITS.hero.atk + G.atkBonus(hero), def: D.UNITS.hero.def, rng: 0.95, every: 0.9, cd: 0, side: 0 });
  V.raid = { foes: foes.length, kills: {}, downed: [], casts: 0, fought: V.ents.filter(e => e.k === "ally").map(e => e.u.id), over: false, t: 0, heat: 0, wave: foes.slice(), waveAt: 9 };
  V.spawn(foes);
  MUS.play("fight"); V.say("Raiders at the gate. Tap one to fight it."); UI.holdChrome();
  // with no clock running (tests), play the fight out at once
  if (UI.fast) for (let i = 0; i < 4000 && V.raid && !V.raid.over; i++) V.step(0.05);
};
V.spawn = function (foes) {
  foes.forEach((t, i) => { const d = D.UNITS[t]; V.ents.push({ k: "foe", side: 1, type: t, art: d.art, name: d.name, x: 14.4 + (i % 3) * 0.6, y: 14.6 + Math.floor(i / 3) * 0.6 - (i % 3) * 0.3, hp: d.hp * 2, max: d.hp * 2, atk: d.atk, def: d.def, rng: d.rng > 1 ? 3.4 : 0.95, every: d.rng > 1 ? 2.0 : 1.4, sp: d.mv >= 3 ? 2.3 : 1.8, cd: 0.6 + i * 0.2, path: [] }); });
};
V.say = function (t) { V.note = { t, ttl: 4 }; };
V.hit = function (a, b, bonus) {
  const n = Math.max(1, a.atk + (bonus || 0) + ri(3) - (b.def || 0)); b.hp -= n; b.flash = 0.18;
  V.fx.push({ k: "num", x: b.x, y: b.y, n, col: b.side ? "#ffd9a8" : "#ff8f7a", t: 0.7 });
  if (a.rng > 1.5) V.fx.push({ k: "bolt", a: [a.x, a.y], b: [b.x, b.y], col: "#d8c9b4", t: 0.14 });
  if (b.hp > 0) return; b.dead = true;
  if (b.side) { const id = a === V.hero ? G.hero().id : a.u ? a.u.id : 0; if (id) V.raid.kills[id] = (V.raid.kills[id] || 0) + 1; }
  else if (b === V.hero) V.raid.heroDown = true; else if (b.u) V.raid.downed.push(b.u.id);
};
V.fight = function (dt) {
  const R = V.raid, h = V.hero; if (R.over) return; R.t += dt;
  // the second lot were waiting down the track to see how the first got on
  if (R.wave && R.t >= R.waveAt) { V.spawn(R.wave); R.wave = null; V.say("More of them, coming up the track."); }
  const mine = [h].concat(V.ents.filter(e => e.k === "ally" && !e.dead)), foes = V.ents.filter(e => e.k === "foe" && !e.dead);
  const nearest = (e, list) => { let best = null, bd = 1e9; list.forEach(o => { const d = V.dist([e.x, e.y], [o.x, o.y]); if (d < bd) { bd = d; best = o; } }); return best ? [best, bd] : null; };
  // you strike whoever you tapped; if you tapped nobody, whoever is in reach
  h.cd -= dt; { const tgt = h.goal && h.goal.k === "foe" ? h.goal.e : null, n = tgt ? [tgt, V.dist([h.x, h.y], [tgt.x, tgt.y])] : (h.path.length ? null : nearest(h, foes)); if (n && n[1] <= h.rng + 0.15 && h.cd <= 0) { h.cd = h.every; h.swing = 0.2; V.hit(h, n[0], Math.floor(R.heat / 4)); R.heat = Math.min(10, R.heat + 1); } }
  V.ents.forEach((e, i) => {
    if (e.dead) return; if (e.k === "folk") { const to = V.folkSpot(e.f, i); if ((!e.path || !e.path.length) && V.dist([e.x, e.y], to) > 0.4) V.goTo(e, to); e.sp = 2.6; V.walk(e, dt); return; }
    const n = nearest(e, e.side ? mine.filter(m => !m.dead && !(m === h && R.heroDown)) : foes); e.cd -= dt; e.swing = Math.max(0, (e.swing || 0) - dt); e.flash = Math.max(0, (e.flash || 0) - dt);
    if (!n) { if (e.side && (!e.path || !e.path.length)) V.goTo(e, V.PLOTS.hall); V.walk(e, dt); return; }
    const t = n[0], d = n[1];
    // your people hold near the hearth until raiders are close; raiders come straight in
    if (!e.side && d > 6.5) { V.walk(e, dt); return; }
    if (d > e.rng) { if (!e.path || !e.path.length || V.dist(e.path[e.path.length - 1], [t.x, t.y]) > 0.6) V.goTo(e, [t.x, t.y]); V.walk(e, dt); }
    else { e.path = []; if (e.cd <= 0) { e.cd = e.every; e.swing = 0.2; V.hit(e, t); } }
  });
  h.flash = Math.max(0, (h.flash || 0) - dt); h.swing = Math.max(0, (h.swing || 0) - dt);
  V.ents = V.ents.filter(e => !(e.dead && e.k === "foe" && (e.gone = (e.gone || 0) + dt) > 0.5));
  const left = V.ents.filter(e => e.k === "foe" && !e.dead).length;
  if (!left && R.wave) R.waveAt = Math.min(R.waveAt, R.t + 1.5);
  if (R.heroDown || (!left && !R.wave)) V.endRaid(!R.heroDown);
};
V.cast = function (k) {
  const R = V.raid, h = V.hero, s = G.s; if (!R || R.over) return; if ((h.spell || 0) > V.t) return;
  const foes = V.ents.filter(e => e.k === "foe" && !e.dead); let did = false;
  if (k === "lance") { const t = h.goal && h.goal.k === "foe" ? h.goal.e : foes.slice().sort((a, b) => V.dist([a.x, a.y], [h.x, h.y]) - V.dist([b.x, b.y], [h.x, h.y]))[0]; if (!t || V.dist([t.x, t.y], [h.x, h.y]) > 6) return V.say("Nobody close enough to burn."); V.fx.push({ k: "bolt", a: [h.x, h.y], b: [t.x, t.y], col: "#ff9a3c", t: 0.28, w: 4 }); V.hit({ atk: 8 + Math.floor(R.heat / 2), rng: 0, u: null, side: 0, x: h.x, y: h.y, hero: 1 }, t); if (t.dead) R.kills[G.hero().id] = (R.kills[G.hero().id] || 0) + 1; did = true; }
  if (k === "flare") { V.fx.push({ k: "ring", x: h.x, y: h.y, t: 0.45 }); V.ents.forEach(e => { if (e.dead || e.k === "folk") return; if (V.dist([e.x, e.y], [h.x, h.y]) <= 1.9) { V.hit({ atk: 6 + Math.floor(R.heat / 3), rng: 0, side: 0, x: h.x, y: h.y }, e); if (e.dead && e.side) R.kills[G.hero().id] = (R.kills[G.hero().id] || 0) + 1; } }); did = true; }
  if (!did) return; h.spell = V.t + 1.2; R.casts++; const entered = G.spend(B.spCost(k)); if (G.stage().id !== "toll") G.approve("dilys", -1); if (entered) UI.stageNote(entered); UI.holdChrome();
};
V.endRaid = function (won) {
  const R = V.raid; R.over = true; const h = V.hero, hero = G.hero(); if (won) hero.hp = Math.max(1, Math.round(h.hp));
  V.ents.forEach(e => { if (e.k === "ally" && !e.dead) e.u.hp = Math.max(1, Math.round(e.hp)); });
  const res = { won, fled: false, heroDown: !!R.heroDown, downed: R.downed.concat(R.heroDown ? [hero.id] : []), kills: R.kills, fought: R.fought, casts: R.casts };
  setTimeout(() => { V.raid = null; V.ents = V.ents.filter(e => e.k !== "foe"); UI.afterFight("raid", res); if (V.cv && V.cv.isConnected) { V.muster(); UI.holdChrome(); } }, UI.fast ? 0 : 900);
};
// ---------- taps ----------
V.tap = function (x, y) {
  const h = V.hero, near = o => Math.hypot(o.x - x, o.y - y); if (V.raid && V.raid.over) return;
  const pick = k => V.hits.filter(o => o.k === k && near(o) < o.r).sort((a, b) => near(a) - near(b))[0];
  const foe = pick("foe"); if (foe) { h.goal = { k: "foe", e: foe.e }; return; }
  const w = V.world(x, y); if (!V.raid) {
    const f = pick("f"); if (f) { h.goal = { k: f.unit ? "u" : "f", id: f.id }; const e = f.e, d = V.dist([h.x, h.y], [e.x, e.y]); V.goTo(h, [e.x + (h.x - e.x) / (d || 1) * 0.7, e.y + (h.y - e.y) / (d || 1) * 0.7]); return; }
    const b = pick("b"); if (b) { const pl = V.PLOTS[b.id], d = V.dist([h.x, h.y], pl), r = 0.95 * pl[2]; h.goal = { k: "b", id: b.id }; V.goTo(h, d < r + 0.3 ? [h.x, h.y] : [pl[0] + (h.x - pl[0]) / d * r, pl[1] + (h.y - pl[1]) / d * r]); if (!h.path.length) h.path = [[h.x, h.y]]; return; }
  }
  h.goal = null; V.goTo(h, [Math.max(0.4, Math.min(V.W - 0.4, w[0])), Math.max(0.4, Math.min(V.W - 0.4, w[1]))]); V.fx.push({ k: "mark", x: w[0], y: w[1], t: 0.5 });
};
// ---------- drawing ----------
V.stakes = function (c, a, b, lvl, gate) {
  const n = Math.round(V.dist(a, b) * 4.5), hgt = 11 + lvl * 5;
  for (let i = 0; i <= n; i++) { const gx = a[0] + (b[0] - a[0]) * i / n, gy = a[1] + (b[1] - a[1]) * i / n; if (gate && V.dist([gx, gy], [V.IN[1], V.IN[1]]) < 1.25) continue; const p = V.scr(gx, gy); if (p[0] < -10 || p[0] > V.w + 10 || p[1] < -10 || p[1] > V.h + 40) continue;
    c.fillStyle = i % 2 ? "#2b211b" : "#3a2c21"; c.beginPath(); c.moveTo(p[0] - 3.2, p[1] + 1); c.lineTo(p[0] - 3.2, p[1] - hgt + 4); c.lineTo(p[0], p[1] - hgt - 1); c.lineTo(p[0] + 3.2, p[1] - hgt + 4); c.lineTo(p[0] + 3.2, p[1] + 1); c.closePath(); c.fill(); c.fillStyle = "rgba(224,162,90,.18)"; c.fillRect(p[0] - 3.2, p[1] - hgt + 4, 1.3, hgt - 3); }
};
V.text = function (c, t, x, y, col, font) { c.font = font || "700 11px Cinzel, serif"; c.textAlign = "center"; c.lineWidth = 3; c.strokeStyle = "rgba(10,7,5,.92)"; c.strokeText(t, x, y); c.fillStyle = col || "#f3d2b4"; c.fillText(t, x, y); };
V.draw = function () {
  const c = V.ctx, s = G.s, W = V.W, h = V.hero; if (!c || !s) return;
  c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); c.fillStyle = "#0b0807"; c.fillRect(0, 0, V.w, V.h); V.hits = []; V.labels = [];
  const o = V.scr(0, 0); c.save(); c.transform(V.tw / 2, V.th / 2, -V.tw / 2, V.th / 2, o[0], o[1]); c.beginPath(); c.rect(-12, -12, W + 24, W + 24); c.clip();
  const rock = IMG.t_basalt, ash = IMG.t_ash, tile = (im, x0, x1) => { if (!im || !im.width) { c.fillStyle = "#2b2523"; c.fillRect(x0, x0, x1 - x0, x1 - x0); return; } for (let x = x0; x < x1; x += 4) for (let y = x0; y < x1; y += 4) c.drawImage(im, x, y, 4.03, 4.03); };
  tile(rock, -12, W + 12); c.save(); c.beginPath(); c.rect(V.IN[0] - 0.4, V.IN[0] - 0.4, V.IN[1] - V.IN[0] + 0.8, V.IN[1] - V.IN[0] + 0.8); c.clip(); tile(s.b.hall ? ash : rock, V.IN[0] - 0.4 - ((V.IN[0] - 0.4) % 4), W); c.restore();
  // the track out of the gate, and trodden paths from the hearth
  c.lineCap = "round"; c.strokeStyle = "rgba(20,14,10,.5)"; c.lineWidth = 0.7; c.beginPath(); c.moveTo(V.PLOTS.hall[0] + 0.8, V.PLOTS.hall[1] + 0.8); c.lineTo(W + 12, W + 12); c.stroke();
  if (s.b.hall) { c.lineWidth = 0.36; c.strokeStyle = "rgba(20,14,10,.4)"; Object.keys(V.PLOTS).forEach(id => { if (id === "hall" || id === "wall" || !s.b[id]) return; const p = V.PLOTS[id], hl = V.PLOTS.hall; c.beginPath(); c.moveTo(hl[0] + 0.6, hl[1] + 0.6); c.lineTo(p[0] + 0.2, p[1] + 0.2); c.stroke(); }); }
  // light: dark away from the fires, the way a Diablo camp sits in the night
  const dark = c.createRadialGradient(V.PLOTS.hall[0], V.PLOTS.hall[1], 2.5, V.PLOTS.hall[0], V.PLOTS.hall[1], 10.5); dark.addColorStop(0, "rgba(8,6,5,0)"); dark.addColorStop(1, "rgba(8,6,5,.78)"); c.fillStyle = dark; c.fillRect(-12, -12, W + 24, W + 24);
  const flick = 0.5 + 0.5 * Math.sin(V.t * 6.3) * Math.sin(V.t * 2.6), glow = (p, R, a) => { const gr = c.createRadialGradient(p[0], p[1], 0.1, p[0], p[1], R); gr.addColorStop(0, "rgba(255,150,60," + a + ")"); gr.addColorStop(1, "rgba(255,122,26,0)"); c.fillStyle = gr; c.beginPath(); c.arc(p[0], p[1], R, 0, 7); c.fill(); };
  if (s.b.hall) glow([V.PLOTS.hall[0] + 0.5, V.PLOTS.hall[1] + 0.5], 2.6, 0.2 + 0.06 * flick);
  if (G.fireRadius()) glow(V.PLOTS.fire, 2.4 + s.b.fire * 0.7, 0.26 + 0.1 * flick);
  if (s.b.forge && G.working("forge").length) glow([V.PLOTS.forge[0] + 0.2, V.PLOTS.forge[1] + 0.3], 1.4, 0.22 + 0.1 * flick);
  V.fx.forEach(f => { if (f.k === "mark") { c.strokeStyle = "rgba(255,217,168," + f.t * 1.6 + ")"; c.lineWidth = 0.06; c.beginPath(); c.arc(f.x, f.y, 0.5 - f.t * 0.5, 0, 7); c.stroke(); } if (f.k === "ring") { c.strokeStyle = "rgba(255,140,50," + f.t * 2 + ")"; c.lineWidth = 0.3; c.beginPath(); c.arc(f.x, f.y, 1.9 * (1 - f.t / 0.45), 0, 7); c.stroke(); c.fillStyle = "rgba(255,120,30," + f.t * 0.6 + ")"; c.fill(); } });
  c.restore();
  const a = V.IN[0], b = V.IN[1]; if (s.b.wall) { V.stakes(c, [a, a], [a, b], s.b.wall); V.stakes(c, [a, a], [b, a], s.b.wall); }
  const things = [];
  V.rocks.forEach(r => things.push({ k: "rock", x: r.x, y: r.y, r }));
  Object.keys(V.PLOTS).forEach(id => { if (id !== "wall") things.push({ k: "b", id, x: V.PLOTS[id][0], y: V.PLOTS[id][1] }); });
  V.ents.forEach(e => things.push({ k: "e", x: e.x, y: e.y, e })); things.push({ k: "e", x: h.x, y: h.y, e: h });
  if (s.b.wall) { things.push({ k: "wl", x: (a + b) / 2 - 0.01, y: b }); things.push({ k: "wr", x: b, y: (a + b) / 2 - 0.01 }); }
  things.push({ k: "b", id: "wall", x: V.PLOTS.wall[0] + 0.3, y: V.PLOTS.wall[1] + 0.3 });
  // a wall is a line, not a point: people stand behind it or in front of it by which side of it they are on
  const depth = th => th.k === "wl" ? b * 2 - 0.02 + 0 : th.k === "wr" ? b * 2 - 0.01 : th.k === "e" || th.k === "rock" ? th.x + th.y + (th.y > b || th.x > b ? 100 : 0) - (th.x < a || th.y < a ? 100 : 0) : th.x + th.y + (th.id === "wall" ? 100 : 0);
  things.sort((p, q) => depth(p) - depth(q));
  things.forEach(th => {
    if (th.k === "b") V.building(c, th.id); else if (th.k === "e") V.person(c, th.e);
    else if (th.k === "wl") V.stakes(c, [a, b], [b, b], s.b.wall, 1); else if (th.k === "wr") V.stakes(c, [b, a], [b, b], s.b.wall, 1);
    else { const p = V.scr(th.x, th.y), z = V.tw * th.r.z, im = IMG[th.r.art]; if (im && im.width && p[0] > -z && p[0] < V.w + z) { c.globalAlpha = 0.8; c.drawImage(im, p[0] - z / 2, p[1] - z * 0.7, z, z); c.globalAlpha = 1; } }
  });
  V.fx.forEach(f => { if (f.k === "bolt") { const p = V.scr(f.a[0], f.a[1]), q = V.scr(f.b[0], f.b[1]); c.strokeStyle = f.col; c.lineWidth = f.w || 2; c.globalAlpha = Math.min(1, f.t * 8); c.beginPath(); c.moveTo(p[0], p[1] - 16); c.lineTo(q[0], q[1] - 14); c.stroke(); c.globalAlpha = 1; } if (f.k === "num") { const p = V.scr(f.x, f.y); V.text(c, "-" + f.n, p[0], p[1] - 34 - (0.7 - f.t) * 26, f.col, "700 14px Cinzel, serif"); } });
  if (V.nearName) { V.labels.push({ t: V.nearName.t, x: V.nearName.x, y: V.nearName.y, col: "#ffd9a8" }); V.nearName = null; }
  V.labels.forEach(L => { V.text(c, L.t, L.x, L.y, L.col); if (L.sub) V.text(c, L.sub, L.x, L.y + 12, L.subCol, "italic 11px 'IM Fell English', serif"); });
  // edge of sight
  const vg = c.createRadialGradient(V.w / 2, V.h / 2, V.h * 0.42, V.w / 2, V.h / 2, V.w * 0.62); vg.addColorStop(0, "rgba(6,4,3,0)"); vg.addColorStop(1, "rgba(6,4,3,.82)"); c.fillStyle = vg; c.fillRect(0, 0, V.w, V.h);
  if (V.note && (V.note.ttl -= 1 / 60) > 0) { c.globalAlpha = Math.min(1, V.note.ttl); V.text(c, V.note.t, V.w / 2, 74, "#ffd9a8", "italic 15px 'IM Fell English', serif"); c.globalAlpha = 1; }
  if (!s.b.hall && !s.build) V.text(c, "Tap the ruin to walk to it", V.w / 2, V.h - 66, "#ffd9a8", "italic 15px 'IM Fell English', serif");
  V.orbs(c);
};
V.building = function (c, id) {
  const s = G.s, b = D.BUILDINGS[id], pl = V.PLOTS[id], l = s.b[id], busy = s.build && s.build.id === id, p = V.scr(pl[0], pl[1]), im = IMG[b.art];
  const z = V.tw * 1.75 * pl[2] * (l ? 0.9 + 0.07 * l : 0.86); if (p[0] < -z || p[0] > V.w + z || p[1] < -z || p[1] > V.h + z) return;
  c.save(); c.translate(p[0], p[1] + z * 0.06); c.scale(1, 0.5); c.beginPath(); c.arc(0, 0, z * 0.4, 0, 7); c.fillStyle = l ? "rgba(0,0,0,.42)" : "rgba(0,0,0,.2)"; c.fill(); if (!l) { c.setLineDash([6, 6]); c.lineWidth = 1.8; c.strokeStyle = busy ? "#e0a25a" : "rgba(224,162,90,.5)"; c.stroke(); } c.restore();
  if (im && im.width) { c.globalAlpha = l ? 1 : busy ? 0.5 : 0.18; c.drawImage(im, p[0] - z / 2, p[1] - z * 0.66, z, z); c.globalAlpha = 1; }
  const job = D.JOBS[id], on = job && l ? G.working(id).length : 0, ly = p[1] + z * 0.33; let sub = "", col = "#b89e88";
  if (busy) { const d = Math.ceil(s.build.left / (1 + Math.min(2, G.idle().length))); sub = "Building, " + d + (d === 1 ? " day" : " days"); col = "#e0a25a"; }
  else if (!l) sub = id === "hall" ? "A ruin" : ""; else if (job && !on) { sub = "Nobody working"; col = "#e08a78"; } else if (id === "fire" && !G.fireRadius()) { sub = "Dark: no coal"; col = "#e08a78"; }
  V.labels.push({ t: b.name + (l > 1 ? " " + ["", "", "II", "III"][l] : ""), x: p[0], y: ly, col: l ? "#f3d2b4" : "#8f7b69", sub, subCol: col });
  V.hits.push({ k: "b", id, x: p[0], y: p[1] - z * 0.14, r: z * 0.4 });
};
V.person = function (c, e) {
  const p = V.scr(e.x, e.y); if (p[0] < -30 || p[0] > V.w + 30 || p[1] < -10 || p[1] > V.h + 50) return;
  const hero = e === V.hero, moving = e.path && e.path.length, r = hero ? 15 : e.k === "folk" ? 11 : 13, bob = moving ? Math.abs(Math.sin(V.t * 11 + (e.x + e.y))) * 2.4 : 0, lunge = (e.swing || 0) * 22, y = p[1] - r - 5 - bob;
  if (e.dead) { c.globalAlpha = e.k === "foe" ? Math.max(0, 1 - (e.gone || 0) * 2) * 0.6 : 0.45; }
  c.fillStyle = "rgba(0,0,0,.5)"; c.beginPath(); c.ellipse(p[0], p[1], r * 0.85, r * 0.32, 0, 0, 7); c.fill();
  // a body under the face, so they read as people standing on the ground
  const art = hero ? G.s.art : e.art, body = e.k === "foe" ? "#3d4a52" : hero ? "#9e2b25" : e.k === "ally" ? "#6e3a22" : { grower: "#5a5226", collier: "#34302d", carter: "#5c3f26", smith: "#6e3222", sentry: "#37454d" }[e.f.trade];
  c.fillStyle = body; c.beginPath(); c.moveTo(p[0] - r * 0.62, p[1] - 2 - bob); c.quadraticCurveTo(p[0], p[1] - r * 1.5 - bob, p[0] + r * 0.62, p[1] - 2 - bob); c.closePath(); c.fill();
  const hx = p[0] + (e.face > 0 ? 1 : -1) * lunge * 0.4, hy = y - r * 0.55 - lunge * 0.2;
  if (art) { c.drawImage(B.token(art, 40), hx - r, hy - r, r * 2, r * 2); c.strokeStyle = e.k === "foe" ? "#8fa3ad" : hero ? "#ffb061" : "#e0a25a"; c.lineWidth = hero ? 2.4 : 1.6; c.beginPath(); c.arc(hx, hy, r, 0, 7); c.stroke(); }
  else { c.fillStyle = body; c.beginPath(); c.arc(hx, hy, r * 0.8, 0, 7); c.fill(); c.strokeStyle = e.f.job ? "#e0a25a" : "#b89e88"; c.lineWidth = 1.4; c.stroke(); c.fillStyle = "#f3d2b4"; c.font = "700 11px Cinzel, serif"; c.textAlign = "center"; c.fillText(e.f.first[0], hx, hy + 4); }
  if ((e.flash || 0) > 0) { c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.arc(hx, hy, r, 0, 7); c.fill(); }
  c.globalAlpha = 1; if (e.dead) return;
  if (V.raid && e.max && (e.k === "foe" || e.hp < e.max)) { const w = 26; c.fillStyle = "rgba(10,7,5,.85)"; c.fillRect(hx - w / 2, hy - r - 8, w, 4); c.fillStyle = e.side ? "#b9c7ce" : "#e0a25a"; c.fillRect(hx - w / 2, hy - r - 8, w * Math.max(0, e.hp / e.max), 4); }
  if (V.hero.goal && V.hero.goal.e === e) { c.strokeStyle = "#e2553f"; c.lineWidth = 2; c.beginPath(); c.ellipse(p[0], p[1], r, r * 0.4, 0, 0, 7); c.stroke(); }
  // names, the way Diablo shows them: only for whoever is close to you
  if (!hero && !V.raid && e.name) { const d = V.dist([e.x, e.y], [V.hero.x, V.hero.y]); if (d < 2.2 && (!V.nearName || d < V.nearName.d)) V.nearName = { d, t: e.name, x: p[0], y: hy - r - 6 }; }
  if (e.k === "foe") V.hits.push({ k: "foe", e, x: hx, y: hy + 4, r: 30 }); else if (!hero && e.k === "folk") V.hits.push({ k: "f", id: e.f.id, e, x: hx, y: hy + 4, r: 22 }); else if (!hero && e.f) V.hits.push({ k: "f", id: e.f.id, e, x: hx, y: hy + 4, r: 22 }); else if (!hero) V.hits.push({ k: "f", unit: 1, id: e.u.id, e, x: hx, y: hy + 4, r: 22 });
};
// health on the left, self-control on the right: the two things you can run out of
V.orbs = function (c) {
  const s = G.s, hero = G.hero(), hp = V.raid ? Math.max(0, V.hero.hp) / V.hero.max : hero.hp / G.maxHp(hero), R = 30, y = V.h - R - 10;
  const orb = (x, frac, c1, c2, cap) => { c.save(); c.beginPath(); c.arc(x, y, R, 0, 7); c.fillStyle = "#140f0c"; c.fill(); c.clip(); const g = c.createLinearGradient(0, y - R, 0, y + R); g.addColorStop(0, c1); g.addColorStop(1, c2); c.fillStyle = g; c.fillRect(x - R, y + R - 2 * R * frac, 2 * R, 2 * R * frac); if (cap < 1) { c.fillStyle = "rgba(10,7,5,.8)"; c.fillRect(x - R, y - R, 2 * R, 2 * R * (1 - cap)); c.strokeStyle = "rgba(224,162,90,.6)"; c.lineWidth = 1; for (let i = -R; i < R; i += 6) { c.beginPath(); c.moveTo(x + i, y - R); c.lineTo(x + i + 2 * R * (1 - cap), y - R + 2 * R * (1 - cap)); c.stroke(); } } c.restore(); c.beginPath(); c.arc(x, y, R, 0, 7); c.strokeStyle = "#7a5a1c"; c.lineWidth = 3; c.stroke(); c.strokeStyle = "#e0a25a"; c.lineWidth = 1; c.stroke(); };
  orb(R + 12, hp, "#e2553f", "#7a1d18", 1); V.text(c, "Health", R + 12, y - R - 6, "#b89e88", "700 9.5px Cinzel, serif");
  if (V.raid) { const x = V.w - R - 12; orb(x, s.control / 100, "#ffb061", "#c2410c", s.ceiling / 100); V.text(c, G.stage().name, x, y - R - 6, "#b89e88", "700 9.5px Cinzel, serif"); }
};
