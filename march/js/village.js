// Voidhammer: The Ember March. The hold, seen from above and at an angle: what is built, who is working, who is home.
"use strict";
const V = { cv: null, ctx: null, raf: 0, t: 0, N: 6, hits: [], w: 0, h: 0 };
// where each building stands on the hold's ground, in grid units (0..N). Back of the hold is small x + y.
V.PLOTS = {
  fire:  [1.0, 1.0, 0.9],  store: [3.4, 0.85, 0.95], long: [0.85, 3.4, 1.0],  hall: [2.7, 2.7, 1.2],
  coal:  [4.7, 1.9, 0.92], field: [1.9, 4.9, 1.0],   forge: [5.0, 3.9, 0.95], wall: [5.6, 5.6, 0.9]
};
V.pt = (gx, gy) => [V.cx + (gx - gy) * V.tw / 2, V.top + (gx + gy) * V.th / 2];

V.mount = function (el) {
  cancelAnimationFrame(V.raf); V.cv = el; V.ctx = el.getContext("2d"); V.resize();
  el.onpointerup = e => { const r = el.getBoundingClientRect(); V.tap(e.clientX - r.left, e.clientY - r.top); };
  const loop = () => { if (!V.cv || !V.cv.isConnected || $("screen").hidden) { V.cv = null; return; } V.t++; if (V.t % 2 === 0 || V.t < 3) V.draw(); V.raf = requestAnimationFrame(loop); };
  V.t = 0; V.draw(); if (!UI.fast) V.raf = requestAnimationFrame(loop);
};
V.resize = function () {
  const cv = V.cv, box = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  V.w = box.width; V.h = box.height; cv.width = Math.round(V.w * dpr); cv.height = Math.round(V.h * dpr); V.dpr = dpr;
  // the ground is a diamond N wide; leave headroom for roofs at the back and labels at the front
  V.tw = Math.min((V.w - 20) / V.N, (V.h - 96) / V.N * 2); V.th = V.tw / 2; V.cx = V.w / 2; V.top = 56 + Math.max(0, (V.h - 96 - V.N * V.th) / 2);
};
// where one of your folk is standing right now: on the path between the hearth and their work, or about the hall
V.folkAt = function (f, i) {
  const hall = V.PLOTS.hall, job = f.job && G.s.b[f.job] ? V.PLOTS[f.job] : null, ph = V.t / 260 + f.id * 1.7;
  if (job) { const k = 0.5 - 0.5 * Math.cos(ph), a = [hall[0] + 0.55, hall[1] + 0.55], b = [job[0] + (job[0] < hall[0] ? 0.5 : -0.35), job[1] + (job[1] < hall[1] ? 0.5 : -0.35)]; const e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k); return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e]; }
  const site = G.s.build ? V.PLOTS[G.s.build.id] : hall, rad = G.s.build ? 0.75 : 0.95;
  return [site[0] + Math.cos(ph * 0.7 + i) * rad, site[1] + 0.35 + Math.sin(ph * 0.9 + i * 2) * rad * 0.8];
};
V.stakes = function (c, a, b, lvl, skipNear) {
  const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * 5), hgt = 9 + lvl * 4;
  for (let i = 0; i <= n; i++) { const gx = a[0] + (b[0] - a[0]) * i / n, gy = a[1] + (b[1] - a[1]) * i / n; if (skipNear && Math.hypot(gx - skipNear[0], gy - skipNear[1]) < 0.75) continue; const p = V.pt(gx, gy);
    c.fillStyle = i % 2 ? "#2b211b" : "#35291f"; c.beginPath(); c.moveTo(p[0] - 2.6, p[1] + 1); c.lineTo(p[0] - 2.6, p[1] - hgt + 3); c.lineTo(p[0], p[1] - hgt - 1); c.lineTo(p[0] + 2.6, p[1] - hgt + 3); c.lineTo(p[0] + 2.6, p[1] + 1); c.closePath(); c.fill();
    c.fillStyle = "rgba(224,162,90,.16)"; c.fillRect(p[0] - 2.6, p[1] - hgt + 3, 1.2, hgt - 2); }
};
V.labels = [];
V.label = function (c, t, x, y, col, size) { c.font = "700 " + (size || 10.5) + "px Cinzel, serif"; c.textAlign = "center"; c.lineWidth = 3; c.strokeStyle = "rgba(10,7,5,.92)"; c.strokeText(t, x, y); c.fillStyle = col || "#f3d2b4"; c.fillText(t, x, y); };
V.draw = function () {
  const c = V.ctx, s = G.s, N = V.N; if (!c || !s) return;
  c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); c.clearRect(0, 0, V.w, V.h); V.hits = [];
  // ground: the ash and black rock the hold stands on
  const o = V.pt(0, 0); c.save(); c.transform(V.tw / 2, V.th / 2, -V.tw / 2, V.th / 2, o[0], o[1]);
  c.beginPath(); c.rect(0, 0, N, N); c.clip();
  const g = IMG[s.b.hall ? "t_ash" : "t_basalt"]; if (g && g.width) for (let x = 0; x < N; x += 3) for (let y = 0; y < N; y += 3) c.drawImage(g, x, y, 3.02, 3.02); else { c.fillStyle = "#2b2523"; c.fillRect(0, 0, N, N); }
  // trodden paths from the hearth to wherever anyone works
  if (s.b.hall) { c.strokeStyle = "rgba(20,14,10,.42)"; c.lineWidth = 0.34; c.lineCap = "round"; Object.keys(V.PLOTS).forEach(id => { if (id === "hall" || !s.b[id]) return; const p = V.PLOTS[id], h = V.PLOTS.hall; c.beginPath(); c.moveTo(h[0] + 0.5, h[1] + 0.5); c.lineTo(p[0] + 0.2, p[1] + 0.2); c.stroke(); }); }
  const eg = c.createRadialGradient(N / 2, N / 2, N * 0.25, N / 2, N / 2, N * 0.75); eg.addColorStop(0, "rgba(13,10,8,0)"); eg.addColorStop(1, "rgba(13,10,8,.62)"); c.fillStyle = eg; c.fillRect(0, 0, N, N);
  c.restore();
  // the lip of the ground
  const A = V.pt(0, N), Bp = V.pt(N, N), Cc = V.pt(N, 0); c.fillStyle = "rgba(8,6,5,.75)"; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(Bp[0], Bp[1]); c.lineTo(Cc[0], Cc[1]); c.lineTo(Cc[0], Cc[1] + 9); c.lineTo(Bp[0], Bp[1] + 9); c.lineTo(A[0], A[1] + 9); c.closePath(); c.fill();
  // firelight
  const flick = 0.5 + 0.5 * Math.sin(V.t / 9) * Math.sin(V.t / 23);
  const glow = (p, R, a) => { const q = V.pt(p[0], p[1]), gr = c.createRadialGradient(q[0], q[1], 2, q[0], q[1], R); gr.addColorStop(0, "rgba(255,150,60," + a + ")"); gr.addColorStop(1, "rgba(255,122,26,0)"); c.fillStyle = gr; c.save(); c.translate(q[0], q[1]); c.scale(1, 0.55); c.translate(-q[0], -q[1]); c.beginPath(); c.arc(q[0], q[1], R, 0, 7); c.fill(); c.restore(); };
  if (s.b.hall) glow([V.PLOTS.hall[0] + 0.4, V.PLOTS.hall[1] + 0.4], V.tw * 1.5, 0.16 + 0.05 * flick);
  if (G.fireRadius()) glow(V.PLOTS.fire, V.tw * (1.6 + s.b.fire * 0.5), 0.22 + 0.1 * flick);
  if (s.b.wall) { V.stakes(c, [0, 0], [0, N], s.b.wall); V.stakes(c, [0, 0], [N, 0], s.b.wall); }
  // everything that stands on the ground, back to front
  const things = [];
  Object.keys(V.PLOTS).forEach(id => { if (id !== "wall") things.push({ k: "b", id, gx: V.PLOTS[id][0], gy: V.PLOTS[id][1] }); });
  if (G.atHold()) { things.push({ k: "p", hero: 1, gx: V.PLOTS.hall[0] + 0.95, gy: V.PLOTS.hall[1] + 0.75, art: s.art }); s.units.forEach((u, i) => { if (D.UNITS[u.type].comp && !u.down) things.push({ k: "p", gx: V.PLOTS.hall[0] + 1.25 + i * 0.28, gy: V.PLOTS.hall[1] + 0.3 + (i % 2) * 0.5, art: G.uArt(u) }); }); }
  s.folk.forEach((f, i) => { if (!G.folkActive(f)) return; const p = V.folkAt(f, i); things.push({ k: "f", f, gx: Math.max(0.2, Math.min(N - 0.2, p[0])), gy: Math.max(0.2, Math.min(N - 0.2, p[1])) }); });
  things.sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy));
  V.labels = []; things.forEach(th => { if (th.k === "b") V.building(c, th.id); else V.person(c, th); });
  if (s.b.wall) { const gate = [V.PLOTS.wall[0], V.PLOTS.wall[1]]; V.stakes(c, [0, N], [N, N], s.b.wall, gate); V.stakes(c, [N, 0], [N, N], s.b.wall, gate); }
  V.building(c, "wall");
  // names go on last, so no roof ever hides one
  V.labels.forEach(L => { V.label(c, L.t, L.x, L.y, L.col); if (L.sub) { c.font = "italic 11px 'IM Fell English', serif"; c.lineWidth = 3; c.strokeStyle = "rgba(10,7,5,.92)"; c.strokeText(L.sub, L.x, L.y + 12); c.fillStyle = L.subCol; c.fillText(L.sub, L.x, L.y + 12); } });
  if (!s.b.hall && !s.build) V.label(c, "Tap the ruin to begin", V.cx, V.top + N * V.th + 30, "#ffd9a8", 12);
};
V.building = function (c, id) {
  const s = G.s, b = D.BUILDINGS[id], pl = V.PLOTS[id], l = s.b[id], busy = s.build && s.build.id === id, p = V.pt(pl[0], pl[1]), im = IMG[b.art];
  const z = V.tw * 1.2 * pl[2] * (l ? 0.9 + 0.07 * l : 0.86), x = p[0] - z / 2, y = p[1] - z * 0.66;
  // the footing: every plot shows where it will stand, built or not
  c.save(); c.translate(p[0], p[1] + z * 0.06); c.scale(1, 0.5); c.beginPath(); c.arc(0, 0, z * 0.4, 0, 7); c.fillStyle = l ? "rgba(0,0,0,.4)" : "rgba(0,0,0,.2)"; c.fill(); if (!l) { c.setLineDash([5, 5]); c.lineWidth = 1.6; c.strokeStyle = busy ? "#e0a25a" : "rgba(224,162,90,.5)"; c.stroke(); } c.restore();
  if (im && im.width) { c.globalAlpha = l ? 1 : busy ? 0.5 : 0.2; c.drawImage(im, x, y, z, z); c.globalAlpha = 1; }
  const job = D.JOBS[id], on = job && l ? G.working(id).length : 0, ly = p[1] + z * 0.34;
  let sub = "", col = "#b89e88";
  if (busy) { const d = Math.ceil(s.build.left / (1 + Math.min(2, G.idle().length))); sub = "Building, " + d + (d === 1 ? " day" : " days"); col = "#e0a25a"; }
  else if (!l) sub = id === "hall" ? "A ruin" : "";
  else if (job && !on) { sub = "Nobody working"; col = "#e08a78"; }
  else if (id === "fire" && !G.fireRadius()) { sub = "Dark: no coal"; col = "#e08a78"; }
  V.labels.push({ t: b.name + (l > 1 ? " " + ["", "", "II", "III"][l] : ""), x: p[0], y: ly, col: l ? "#f3d2b4" : "#b89e88", sub, subCol: col });
  V.hits.push({ k: "b", id, x: p[0], y: p[1] - z * 0.12, r: z * 0.42 });
};
V.person = function (c, th) {
  const p = V.pt(th.gx, th.gy), bob = th.k === "f" ? Math.abs(Math.sin(V.t / 7 + th.f.id)) * 1.6 : 0, r = th.hero ? 10 : 8, y = p[1] - r - 3 - bob;
  c.fillStyle = "rgba(0,0,0,.5)"; c.beginPath(); c.ellipse(p[0], p[1], r * 0.8, r * 0.3, 0, 0, 7); c.fill();
  const u = th.k === "f" ? G.folkUnit(th.f) : null, art = th.art || (u ? G.uArt(u) : null);
  if (art) { c.drawImage(B.token(art, 40), p[0] - r, y - r, r * 2, r * 2); c.strokeStyle = th.hero ? "#ffb061" : "#e0a25a"; c.lineWidth = th.hero ? 2 : 1.4; c.beginPath(); c.arc(p[0], y, r, 0, 7); c.stroke(); }
  else { c.fillStyle = { grower: "#5a5226", collier: "#34302d", carter: "#5c3f26", smith: "#6e3222", sentry: "#37454d" }[th.f.trade]; c.beginPath(); c.arc(p[0], y, r, 0, 7); c.fill(); c.strokeStyle = th.f.job ? "#e0a25a" : "#b89e88"; c.lineWidth = 1.3; c.stroke(); c.fillStyle = "#f3d2b4"; c.font = "700 9.5px Cinzel, serif"; c.textAlign = "center"; c.fillText(th.f.first[0], p[0], y + 3.4); }
  if (th.k === "f") V.hits.push({ k: "f", id: th.f.id, x: p[0], y, r: 15 });
};
V.tap = function (x, y) {
  const near = (h) => Math.hypot(h.x - x, h.y - y);
  const f = V.hits.filter(h => h.k === "f" && near(h) < h.r).sort((a, b) => near(a) - near(b))[0]; if (f) return UI.folk(f.id);
  const b = V.hits.filter(h => h.k === "b" && near(h) < h.r).sort((a, b) => near(a) - near(b))[0]; if (b) UI.building(b.id);
};
