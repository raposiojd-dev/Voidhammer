// People with minds of their own (John, 2 Jan: "wave if they like you, hide if they're scared, walk natural paths, stay by their work
// stations, go home and eat, sleep at night, work the fields"). Each passer-by has a temper, a trade and a front door. The clock says what
// they ought to be doing; what you do in front of them can change that. Looks and footsteps only: no roll, price or save is touched here.
import * as THREE from "./three.module.min.js";
import { PLAN, makeHands } from "./hands.js";
const TEMPER = ["warm", "warm", "shy", "gruff", "curious", "bold", "plain", "plain"];
const box = (w, h, d, x, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), n = g.attributes.position.count, a = new Float32Array(n * 3), q = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g; };
function glue(L) { const P = [], N = [], C = []; for (const g of L) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); C.push(...g.attributes.color.array); } const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); o.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); o.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); return o; }
const STROKE = { hoe: "dig", pick: "dig", axe: "chop" }, AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v1 = new THREE.Vector3();
// both hands on the handle and the back bent over it, the same strokes your own hands make (hands.js)
function labour(f, geo, mat) {
  const H = makeHands(f), B = ["Torso", "UpperArmL", "LowerArmL", "WristL", "UpperArmR", "LowerArmR", "WristR"].map((n) => f.getObjectByName(n)); if (!H || B.some((b) => !b)) return null;
  const kept = B.map((b) => b.quaternion.clone()), tool = new THREE.Mesh(geo, mat); let on = false; tool.castShadow = true; tool.frustumCulled = false; tool.visible = false; f.add(tool);
  const turn = (b, ax, a) => { f.getWorldQuaternion(q1); v1.copy(ax).applyQuaternion(q1); b.getWorldQuaternion(q2); q2.premultiply(q1.setFromAxisAngle(v1, a)); b.parent.getWorldQuaternion(q1); b.quaternion.copy(q1.invert().multiply(q2)); b.updateMatrixWorld(true); };
  return { tool, back() { if (!on) return; B.forEach((b, i) => b.quaternion.copy(kept[i])); on = false; }, off() { this.back(); H.free(); tool.visible = false; }, lay(pl, t) { B.forEach((b, i) => kept[i].copy(b.quaternion)); on = true; tool.visible = true; const g = H.look(pl, t); f.updateMatrixWorld(true); turn(B[0], AX, g.ln); turn(B[0], AY, -g.tw); H.lay(pl, g, tool, null); } };
}
const TOOLS = { // along +X from the fist, like every tool in the game
  hoe: () => glue([box(1.25, 0.034, 0.034, 0.4, 0, 0, 0x6a4a28), box(0.03, 0.17, 0.13, 1.0, -0.08, 0, 0x6a7076)]), axe: () => glue([box(0.85, 0.036, 0.036, 0.26, 0, 0, 0x6a4a28), box(0.12, 0.17, 0.03, 0.62, 0.08, 0, 0x7a8086)]), pick: () => glue([box(0.9, 0.038, 0.038, 0.28, 0, 0, 0x6a4a28), box(0.05, 0.5, 0.04, 0.7, 0, 0, 0x6a7076)]), loaf: () => glue([box(0.17, 0.07, 0.09, 0.05, 0, 0, 0xb07a3c), box(0.13, 0.03, 0.06, 0.05, 0.045, 0, 0xc8924c)])
};
const JOBT = { farmer: "hoe", woodcutter: "axe", miner: "pick" };
// o: W, H, T, tile(tx, tz) can it be walked on, line(x0, z0, x1, z1) open between, doors(tw) -> [{x, z}], yards(tw) -> [{x, z, job, fx, fz}], tod(), feel(sid) -> { like, wanted }, danger(x, z) -> 0..1, hero() -> { x, z, v, strike }, track
export function makeMinds(o) {
  const mat = o.track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })), geo = {}; let waves = 0, feelT = 0, feel = { like: 0, wanted: 0 }, budget = 0;
  const gOf = (k) => geo[k] || (geo[k] = o.track(TOOLS[k]()));
  // ---- the way there: along open ground, streets first, corners rounded off by always making for the furthest point in plain sight
  function path(x0, z0, x1, z1) {
    const { W, H, T } = o, sx = Math.floor(x0 / T), sz = Math.floor(z0 / T), ex = Math.floor(x1 / T), ez = Math.floor(z1 / T), R = 34; if (Math.abs(ex - sx) > R || Math.abs(ez - sz) > R) return null;
    const N = R * 2 + 1, came = new Int32Array(N * N).fill(-2), cost = new Float32Array(N * N).fill(1e9), id = (x, z) => (z - sz + R) * N + (x - sx + R), open = [[]], put = (c, q) => { const b = Math.min(260, c | 0); (open[b] = open[b] || []).push(q); }; cost[id(sx, sz)] = 0; came[id(sx, sz)] = -1; put(0, [sx, sz, 0]); let hit = false;
    for (let b = 0; b < open.length && !hit; b++) { const L = open[b]; if (!L) continue; for (let i = 0; i < L.length; i++) { const [x, z, c] = L[i]; if (c > cost[id(x, z)]) continue; if (Math.abs(x - ex) + Math.abs(z - ez) <= 1) { hit = true; came[id(ex, ez)] = id(x, z); if (x === ex && z === ez) came[id(ex, ez)] = came[id(x, z)]; break; }
      for (const [a, d, k] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]) { const nx = x + a, nz = z + d; if (nx < 0 || nz < 0 || nx >= W || nz >= H || Math.abs(nx - sx) > R || Math.abs(nz - sz) > R) continue; const t = o.tile(nx, nz); if (!t || a && d && (!o.tile(x + a, z) || !o.tile(x, z + d))) continue; const nc = c + k * (t === 2 ? 1 : 2.1), q = id(nx, nz); if (nc < cost[q] - 0.001) { cost[q] = nc; came[q] = id(x, z); put(nc, [nx, nz, nc]); } } } }
    if (!hit) return null; const P = [[x1, z1]]; let q = came[id(ex, ez)], n = 0; while (q >= 0 && n++ < 400) { P.push([((q % N) + sx - R + 0.5) * T, (Math.floor(q / N) + sz - R + 0.5) * T]); q = came[q]; } return P.reverse();
  }
  function go(c, x, z, why, pace) { if (budget <= 0) return false; budget--; const p = path(c.x, c.z, x, z); if (!p) return false; c.way = p; c.wi = 1; c.why = why; c.pace = pace; c.wait = 0; return true; }
  const near = (L, x, z, far) => { let b = null, bd = far; for (const q of L) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; b = q; } } return b; };
  function hold(c, k) { // what is in the hand
    if (c.held === k) return; if (c.lab) { c.lab.off(); c.f.remove(c.lab.tool); c.lab = null; } c.held = k; if (c.hm && c.hm.parent) c.hm.parent.remove(c.hm); c.hm = null; if (!k) return; const b = c.f.getObjectByName("WristR"); if (!b) return; const s = b.getWorldScale(new THREE.Vector3()).x || 1, m = new THREE.Mesh(gOf(k), mat), w = c.f.getWorldScale(new THREE.Vector3()).x || 1; m.scale.setScalar(w / s); m.position.set(0, 0.085 * w / s, 0); m.rotation.y = Math.PI; m.castShadow = true; b.add(m); c.hm = m; }
  const ch = (c) => c.f.userData.ch;
  function wave(c) { const h = ch(c); if (!h || h.lock > 0) return; h.set("cheer", 0.25, { restart: true, once: true }); h.lock = 1.9; c.still = 2; c.waved = o.now() + 45 + Math.random() * 40; waves++; }
  // called round the walk cycle: before() gives the clip its bones back, after() lays the work over them
  const before = (c) => { if (c.lab) c.lab.back(); };
  function after(c, dt, near) {
    const go = near && c.why === "work" && !(c.still > 0) && STROKE[c.held]; if (!go) { if (c.lab && c.lab.tool.visible) { c.lab.off(); if (c.hm) c.hm.visible = true; } return; }
    if (c.lab === undefined || c.lab === null && !c.nolab) { c.lab = labour(c.f, gOf(c.held), mat); if (!c.lab) c.nolab = 1; } if (!c.lab) return; if (c.hm) c.hm.visible = false;
    c.st = (c.st || 0) + dt * 0.8; if (c.st > 0.66 + (c.rest || 0.5)) { c.st = 0; c.n = (c.n || 0) + 1; c.rest = c.n % 7 === 0 ? 3 + Math.random() * 3 : 0.35 + Math.random() * 0.4; } c.lab.lay(PLAN[STROKE[c.held]], Math.min(0.66, c.st)); }
  function birth(c, i) { const h = (i * 7919 + ((c.x * 13) | 0) * 31) >>> 0; c.m = TEMPER[h % TEMPER.length]; c.guard = !!(ch(c) && ch(c).armed); const r = (h >> 5) % 100; c.trade = c.guard ? "watch" : r < 42 ? "field" : r < 58 ? "errand" : "street"; c.fh = c.trade === "field"; c.waved = 0; c.why = ""; c.way = null; c.in = 0; c.owl = (h >> 3) % 9 === 0; }
  // somewhere along the row with room to swing: nobody within two metres, and the row an arm and a handle away
  function spotAt(c, y, all) {
    let ux = y.fx - y.x, uz = y.fz - y.z; const L = Math.hypot(ux, uz) || 1, far = y.job === "farmer" ? 1.45 : 1.3; ux /= L; uz /= L; if (y.job !== "farmer") { for (let k = 0; k < 9; k++) { const q = Math.atan2(ux, uz) + 0.7 * (k % 2 ? 1 : -1) * Math.ceil(k / 2), x = y.fx + Math.sin(q) * far, z = y.fz + Math.cos(q) * far; if (o.tile(Math.floor(x / o.T), Math.floor(z / o.T)) && Math.hypot(x - y.x, z - y.z) > 1.8 && !(all && all.some((w) => w !== c && Math.hypot((w.spot || w).x - x, (w.spot || w).z - z) < 2.4))) return { x, z, fx: y.fx, fz: y.fz, y }; } return null; }
    for (let k = 0; k < 14; k++) { const a = (k % 2 ? 1 : -1) * (1 + Math.floor((k + (c.i || 0) % 3) / 2)) * 1.25, fx = y.fx - uz * a, fz = y.fz + ux * a, x = fx - ux * far, z = fz - uz * far; if (!o.tile(Math.floor(x / o.T), Math.floor(z / o.T)) || Math.hypot(x - y.x, z - y.z) < 2 || all && all.some((q) => q !== c && Math.hypot((q.spot || q).x - x, (q.spot || q).z - z) < 2.3)) continue; return { x, z, fx, fz, y }; } return null; }
  // out of your sight, a field hand turns up where the day has put them: bent over the rows, not wandering in to start
  function place(c, hx, hz, first, all) {
    if (c.m === undefined) birth(c, c.i || 0); if (c.trade === "errand" && c.fh) c.trade = "field"; const h = o.tod(); if (c.trade !== "field" || h < 6 || h >= 18 || h >= 12 && h < 13) return false;
    const Y = o.yards(c.tw).filter((y) => { const d = Math.hypot(y.x - hx, y.z - hz); return d < 54 && d > (first ? 5 : 22) && all.filter((q) => q !== c && q.spot && q.spot.y === y).length < 3; }); if (!Y.length) return false;
const y = Y[(c.i || 0) % Y.length], q = spotAt(c, y, all); if (!q) return false; c.x = q.x; c.z = q.z; c.spot = q; c.why = "work"; c.way = null; c.mv = 0; c.yaw = Math.atan2(q.fx - q.x, q.fz - q.z); hold(c, JOBT[y.job] || null); return true; }
  const want = (c, h) => (c.guard ? "street" : h >= 21.5 && !c.owl || h < 5.5 ? "sleep" : h >= 12 && h < 13 ? "eat" : h >= 18.5 && h < 19.6 ? "eat" : c.trade === "field" && h >= 6 && h < 18 ? "work" : "street");
  function enter(c, t, n) { c.in = t + n; c.f.visible = false; c.way = null; c.why = ""; hold(c, null); if (ch(c) && ch(c).pose) ch(c).pose.low(0); }
  // one person, one frame. Returns false when the street walk (area3d.js) should carry on as it always has
  function tick(c, dt, t, hx, hz) {
    if (c.m === undefined) birth(c, c.i || 0); const h = o.tod(), H = ch(c), d = Math.hypot(c.x - hx, c.z - hz), P = H && H.pose;
    if (c.in) { // behind a door
      const w = want(c, h), stay = c.fear > 0 ? o.danger(c.x, c.z) > 0 : w === "sleep" || w === "eat"; if (t > c.in && !stay) { c.in = 0; c.fear = 0; c.f.visible = true; c.ate = Math.floor(h); } else return { mv: 0, in: true }; }
    if (c.still > 0) { c.still -= dt; c.yaw = Math.atan2(Math.sin(c.yaw), Math.cos(c.yaw)); const a = Math.atan2(hx - c.x, hz - c.z), q = Math.atan2(Math.sin(a - c.yaw), Math.cos(a - c.yaw)); c.yaw += q * (1 - Math.exp(-dt * 6)); return { mv: 0 }; }
    // ---- fright: steel drawn in the street, a beast, a horse at the gallop
    const dg = d < 45 ? o.danger(c.x, c.z) : 0, brave = c.guard || c.m === "bold"; if (dg > 0 && !brave && c.why !== "flee") {
      c.fear = 8 + Math.random() * 8; const L = o.doors(c.tw).filter((q) => Math.hypot(q.x - hx, q.z - hz) > 5), q = near(L, c.x, c.z, 34); hold(c, null); if (!(q && go(c, q.x, q.z, "flee", 3.5))) { c.why = "cower"; c.way = null; } }
    if (c.why === "cower") { if (P) P.low(1); c.fear -= dt; const a = Math.atan2(c.x - hx, c.z - hz); c.yaw += Math.atan2(Math.sin(a - c.yaw), Math.cos(a - c.yaw)) * (1 - Math.exp(-dt * 5)); if (c.fear <= 0 && !dg) { c.why = ""; if (P) P.low(0); } return { mv: 0 }; }
    // ---- you: a wave, a nod, or a wide berth
    if (c.why !== "flee" && d < 7 && d > 1.2 && t > c.waved && waves < 2 && !dg) {
      const f = feel.like - feel.wanted * 1.5, ease = { warm: 20, curious: 10, plain: 0, bold: 5, shy: -15, gruff: -30 }[c.m]; if (f + ease >= 12 && o.hero().v < 7) { wave(c); return { mv: 0 }; } if (f + ease < -25 && d < 4) { c.waved = t + 20; const a = Math.atan2(c.x - hx, c.z - hz); c.still = 0; c.hurry = 3; c.yaw = a; } else c.waved = t + 6; }
    // ---- where they should be by the clock
    c.think = (c.think || Math.random() * 2) - dt; const w = want(c, h);
    if (c.think <= 0 && c.why !== "flee") { c.think = 1.5 + Math.random() * 2;
      if (w === "sleep" && c.why !== "home" || w === "eat" && c.ate !== Math.floor(h) && c.why !== "home" && c.why !== "lunch") { hold(c, null); if (!c.home) c.home = near(o.doors(c.tw), c.x, c.z, 40); if (w === "eat" && (c.m === "curious" && c.trade === "field" || !c.home)) { c.why = "lunch"; c.way = null; c.lt = 14 + Math.random() * 12; hold(c, "loaf"); } else if (c.home) go(c, c.home.x, c.home.z, "home", 1.25); }
      else if (w === "work" && c.why !== "work" && c.why !== "towork") { const Y = o.yards(c.tw), y = Y.length ? Y[(c.i || 0) % Y.length] : null; if (y && Math.hypot(y.x - c.x, y.z - c.z) < 42) { c.spot = spotAt(c, y, o.all ? o.all() : null); if (!c.spot) c.trade = "errand"; else if (!go(c, c.spot.x, c.spot.z, "towork", 1.2)) c.trade = "errand"; else hold(c, JOBT[y.job] || null); } }
      else if (w === "street" && (c.why === "work" || c.why === "towork")) { c.why = ""; c.way = null; hold(c, null); }
      else if (c.trade === "errand" && !c.why && Math.random() < 0.25) { const D = o.doors(c.tw), q = D[Math.floor(Math.random() * D.length)]; if (q && Math.hypot(q.x - c.x, q.z - c.z) < 30) go(c, q.x, q.z, "errand", 1.25); } }
    if (c.why === "lunch") { c.lt -= dt; if (c.lt <= 0) { c.why = ""; c.ate = Math.floor(h); hold(c, null); } else if (H && H.lock <= 0 && Math.sin(t * 0.9 + (c.i || 0)) > 0.93) { H.set("use", 0.2, { restart: true, once: true }); H.lock = 1.3; } return { mv: 0 }; }
    if (c.why === "work") { const y = c.spot, a = Math.atan2(y.fx - c.x, y.fz - c.z); c.yaw += Math.atan2(Math.sin(a - c.yaw), Math.cos(a - c.yaw)) * (1 - Math.exp(-dt * 5)); if (c.lab && c.lab.tool.visible) { if (H) H.armed = false; c.atk = 0; return { mv: 0, atk: 0 }; } c.wt = (c.wt === undefined ? Math.random() * 2 : c.wt) - dt; c.atk = Math.max(0, (c.atk || 0) - dt * 1.5); if (c.wt <= 0) { c.n = (c.n || 0) + 1; c.wt = c.n % 7 === 0 ? 3.5 + Math.random() * 3 : 1.25 + Math.random() * 0.35; if (c.n % 7 !== 0 && H) { H.armed = true; H.sw = 2; c.atk = 1; } } return { mv: 0, atk: c.atk }; }
    if (H && H.armed && !c.guard) { H.armed = false; c.atk = 0; }
    // ---- walking there
    if (c.way) {
      const L = c.way; let i = c.wi; if (i >= L.length) { const y = c.why; c.way = null; c.why = ""; if (y === "home") enter(c, t, 12 + Math.random() * 10); else if (y === "flee") enter(c, t, 10 + Math.random() * 10); else if (y === "errand") enter(c, t, 6 + Math.random() * 14); else if (y === "towork") c.why = "work"; return { mv: 0 }; }
      c.look = (c.look || 0) - dt; if (c.look <= 0) { c.look = 0.3; for (let k = Math.min(L.length - 1, i + 7); k > i; k--) if (o.line(c.x, c.z, L[k][0], L[k][1])) { c.wi = i = k; break; } }
      const dx = L[i][0] - c.x, dz = L[i][1] - c.z, D = Math.hypot(dx, dz); if (D < 0.45) { c.wi++; return { mv: c.mv }; }
      // nobody walks like a compass: a slow drift either side of the line, easing out for the last few steps
      const sw = c.why === "flee" ? 0 : Math.sin(t * 0.5 + (c.i || 0) * 1.7) * 0.16 * Math.min(1, D / 3), ux = (dx * Math.cos(sw) - dz * Math.sin(sw)) / D, uz = (dx * Math.sin(sw) + dz * Math.cos(sw)) / D, v = c.pace * (c.why === "flee" ? 1 : 0.9 + 0.2 * ((c.i || 0) % 5) / 5);
      c.stk = (c.stk || 0) + dt; if (c.stk > 2.5) { if (c.lx !== undefined && Math.hypot(c.x - c.lx, c.z - c.lz) < 0.5) { c.way = null; c.why = ""; } c.stk = 0; c.lx = c.x; c.lz = c.z; }
      return { ux, uz, v: Math.min(v, D / dt), mv: c.why === "flee" ? 1.5 : 0.6 * v };
    }
    if (c.hurry > 0) { c.hurry -= dt; } return null;
  }
  return { tick, place, before, after, wave, hold, near, frame(dt, sid) { budget = 2; waves = Math.max(0, waves - dt * 0.35); feelT -= dt; if (feelT <= 0) { feelT = 3; feel = o.feel(sid) || feel; } }, feel: () => feel, path, go: (c, x, z, w, p) => { budget = Math.max(budget, 1); return go(c, x, z, w, p); } };
}
