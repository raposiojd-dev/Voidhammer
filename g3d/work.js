// Working with your hands (John, 25 Dec): the trees that fall, the barley that's cut, the rock that breaks, your swing and the tool in
// your fist, the work card, and the horse and cart you drive between towns. The rules and pay live in index.html; this only shows them.
import * as THREE from "./three.module.min.js";
import { mergeGeometries } from "./lib/BufferGeometryUtils.js";
import { PLAN, makeHands } from "./hands.js";
const V = THREE.Vector3, UPX = new V(1, 0, 0), UPY = new V(0, 1, 0), FWD = new V(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), va = new V();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mixN = (a, b, k) => a + (b - a) * k, sm = (k) => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k));
const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), q = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g; };
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c), rod = (r, l, x, c) => paint(new THREE.CylinderGeometry(r, r * 1.1, l, 7).rotateZ(-Math.PI / 2).translate(x, 0, 0), c);
// tools run along +X from the fist, like the swords
const TOOL = {
  axe: () => [rod(0.02, 0.95, 0.34, 0x6a4a28), box(0.13, 0.2, 0.035, 0.74, 0.1, 0, 0x7a8086), box(0.19, 0.05, 0.012, 0.74, 0.215, 0, 0xd4dade)],
  pick: () => [rod(0.022, 0.95, 0.34, 0x6a4a28), box(0.07, 0.62, 0.045, 0.77, 0, 0, 0x6a7076), box(0.045, 0.12, 0.03, 0.75, 0.34, 0, 0xb8bec4), box(0.045, 0.12, 0.03, 0.75, -0.34, 0, 0xb8bec4)],
  hammer: () => [rod(0.02, 0.55, 0.2, 0x6a4a28), box(0.11, 0.24, 0.11, 0.46, 0, 0, 0x5a6066)],
  tongs: () => [rod(0.015, 0.8, 0.36, 0x80868e), box(0.3, 0.05, 0.05, 0.84, 0, 0, 0xffb050)],
  grips: () => [rod(0.014, 0.44, 0.18, 0x80868e), box(0.07, 0.05, 0.05, 0.38, 0, 0, 0x6a7076)],
  sickle: () => [rod(0.02, 0.2, 0.04, 0x6a4a28), paint(new THREE.TorusGeometry(0.2, 0.014, 4, 14, Math.PI * 1.15).scale(1, 1, 0.6).rotateZ(-1.2).translate(0.27, 0.16, 0), 0xc8ced4)],
  peel: () => [rod(0.018, 1.25, 0.5, 0x8a6a40), box(0.36, 0.025, 0.3, 1.26, 0, 0, 0xb08a58)]
};
const CSS = `
.v3-work{position:absolute;inset:0;z-index:7;pointer-events:none;font-family:'Cinzel',Georgia,serif;color:#f2e2bc}.v3-work[hidden]{display:none}
.v3-work .hit{pointer-events:auto;position:absolute;right:calc(1.1rem + var(--vh-sr,env(safe-area-inset-right,0px)));bottom:calc(1rem + env(safe-area-inset-bottom,0px));width:116px;height:116px;border-radius:50%;border:2px solid #e3b45a!important;background:radial-gradient(circle at 50% 28%,#a85a20,#5a2a10 62%,#2a1208)!important;box-shadow:0 0 0 5px #1a0f08cc,0 0 0 6px #7a5a2c,0 6px 22px #000a;color:#fff0c8!important;font:700 .92rem/1.15 'Cinzel',Georgia,serif;padding:.5rem;touch-action:manipulation;transition:transform .08s}
.v3-work .hit:active{transform:scale(.93)}.v3-work .hit.w{filter:brightness(.82)}
.v3-work .card{position:absolute;left:50%;top:calc(.7rem + env(safe-area-inset-top,0px));transform:translateX(-50%);min-width:15.5rem;padding:.55rem 1rem .6rem;background:linear-gradient(#1c120af0,#120b06f0);border:1px solid #7a5a2c;border-radius:4px;text-align:center}
.v3-work .nm{font-size:.92rem;font-weight:700;color:#e9c274}.v3-work .py{font:500 .98rem 'Cormorant Garamond',Georgia,serif;color:#e8dcc0;margin-top:.1rem}
.v3-work .pp{display:flex;gap:.34rem;justify-content:center;margin:.42rem 0 .1rem}.v3-work .pp i{width:26px;height:6px;border-radius:1px;background:#3a2a1a;box-shadow:inset 0 0 0 1px #5a4326}.v3-work .pp i.on{background:linear-gradient(#ffd888,#c8873a);box-shadow:none}
.v3-work .end{pointer-events:auto;position:absolute;right:calc(9.3rem + var(--vh-sr,env(safe-area-inset-right,0px)));bottom:calc(1.5rem + env(safe-area-inset-bottom,0px));min-width:64px;min-height:48px;padding:0 .8rem;border-radius:4px;border:1px solid #7a5a2c;background:#1a110ae8;color:#e8d8b0;font:600 .82rem 'Cinzel',Georgia,serif;touch-action:manipulation}
@media (max-width:760px) and (orientation:landscape){.v3-work .card{left:53%;min-width:12rem}}
@media (orientation:portrait){.v3-work .card{top:auto;bottom:calc(10rem + env(safe-area-inset-bottom,0px))}}
${["work", "drive"].map((k) => ["#aatk", "#acast", ".v3-dodge", ".v3-crouch", ".v3-horse", "#abread"].concat(k === "work" ? ["#abow"] : []).map((q) => "body.vh" + k + " " + q).join(",")).join(",")}{visibility:hidden!important;pointer-events:none!important}html body.vhdrive #vh3d.v3-area .v3-use{left:auto!important;min-width:7rem!important;padding:.6rem .9rem!important;right:calc(8rem + var(--vh-sr,env(safe-area-inset-right,0px)))!important;bottom:calc(1.2rem + env(safe-area-inset-bottom,0px))!important;transform:none!important}body.vhwork .v3-use{visibility:hidden!important;pointer-events:none!important}`;

export function makeWork(c) {
  const { T, PX, kit, art, scene, me, A, api, root, st } = c, JOBS = window.VHTOWNS.JOBS, yards = new Map(), track = (g) => { st.track(g); return g; };
  const mt = (hex, o) => track(new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: 0.85 }, o || {}))), tex = (n, col) => { const m = track(art.mat(n).clone()); m.vertexColors = false; m.color.set(col); return m; };
  const M = { dough: mt(0xd8c294), loaf: mt(0xc98a3c), wood: tex("beam", 0x8a6644), pale: tex("planks", 0xd8b07a), plank: tex("planks", 0xa87c4c), straw: tex("thatch", 0xdcb95c), iron: mt(0x6a7076, { metalness: 0.5, roughness: 0.45 }), cloth: mt(0xb0402c), stone: mt(0x8a867e, { flatShading: true }), ore: mt(0xd8945a, { metalness: 0.5, roughness: 0.4 }), leafA: mt(0x3f5e2c, { flatShading: true }), leafB: mt(0x55773a, { flatShading: true }) }, vc = kit.ck ? kit.ck.vcMat(0xffffff, true) : mt(0xffffff, { vertexColors: true });
  const G = { box: kit.g.box, cyl: kit.g.cyl, cone: kit.g.cone || kit.g.cyl, ball: track(new THREE.SphereGeometry(0.5, 14, 10)), rock: track(new THREE.IcosahedronGeometry(0.5, 1)) };
  { const p = G.rock.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.18 * Math.sin(p.getX(i) * 9 + p.getY(i) * 13) * Math.cos(p.getZ(i) * 11); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } G.rock.computeVertexNormals(); }
  const mesh = (g, m, par, x, y, z, sx, sy, sz) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
  const down = (n) => !!(n.vis && !n.vis());
  // ---- one working place: a tree, a row of barley, a rock, a bench. Built as you come near ----
  function yard(n) {
    const J = JOBS[n.job], g = new THREE.Group(); g.position.set(Math.floor(n.px / 16) * T, 0, Math.floor(n.py / 16) * T); scene.add(g); // the north-west corner of the tile you stand on
    const at = (f) => [f[0] * T, f[1] * T], y = { n, J, g, at, own: [], out: false }, F = J.f, k = n.job; let p;
    if (k === "baker") { p = at(F.table); y.dough = mesh(G.ball, M.dough, g, p[0] - 0.55, 1.02, p[1], 0.42, 0.24, 0.36); y.loaves = []; for (let i = 0; i < 12; i++) { const o = mesh(G.ball, M.loaf, g, p[0] + 0.1 + (i % 4) * 0.24, 1.0 + (i > 7 ? 0.14 : 0), p[1] - 0.26 + ((i / 4) % 2 | 0) * 0.32, 0.23, 0.18, 0.3); o.visible = false; y.loaves.push(o); } }
    else if (k === "farmer") { p = at(F.row); y.row = []; for (let i = 0; i < 3; i++) { const w = new THREE.Group(); w.position.set(p[0] - 1.35 + i * 1.35, 0.04, p[1]); const L = []; for (let q = 0; q < 15; q++) L.push([(Math.random() - 0.5) * 1.25, -Math.random() * 1.9 + 0.35]); const im = new THREE.InstancedMesh(c.stalks(), c.stalkMat(), L.length), m4 = new THREE.Matrix4(), cc = new THREE.Color(), e = new THREE.Euler(); L.forEach((q, j) => { q1.setFromEuler(e.set((Math.random() - 0.5) * 0.3, Math.random() * 6, (Math.random() - 0.5) * 0.3)); m4.compose(new V(q[0], 0, q[1]), q1, new V(0.32, 0.95 + Math.random() * 0.35, 0.32)); im.setMatrixAt(j, m4); im.setColorAt(j, cc.set(j % 2 ? 0xd8b048 : 0xe6c868).multiplyScalar(0.85 + Math.random() * 0.3)); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; w.add(im); y.own.push(im); g.add(w); y.row.push(w); } y.sheaf = new THREE.Group(); mesh(G.cone, M.straw, y.sheaf, 0, 0.5, 0, 0.55, 1.0, 0.55); mesh(G.cone, M.straw, y.sheaf, 0, 0.98, 0, 0.6, 0.55, 0.6).rotation.x = Math.PI; y.sheaf.position.set(p[0], 0, p[1]); y.sheaf.visible = false; g.add(y.sheaf); }
    else if (k === "woodcutter") { p = at(F.tree); mesh(G.cyl, M.wood, g, p[0], 0.18, p[1], 0.44, 0.36, 0.44); mesh(G.cyl, M.pale, g, p[0], 0.365, p[1], 0.4, 0.02, 0.4); y.tree = new THREE.Group(); y.tree.position.set(p[0], 0.3, p[1]); y.tree.rotation.order = "YXZ"; const t = c.prop && c.prop("broad" + (1 + n.node % 3), 6.2); if (t) { t.position.y = -0.3; t.rotation.y = n.node * 1.7; y.tree.add(t); } else { mesh(G.cyl, M.wood, y.tree, 0, 1.6, 0, 0.36, 3.8, 0.36); [[0, 4.0, 0, 2.5], [0.9, 3.4, 0.3, 1.7], [-0.8, 3.5, -0.4, 1.8], [0.2, 4.9, 0.1, 1.6], [-0.3, 3.3, 0.9, 1.4]].forEach((q, i) => mesh(G.rock, i % 2 ? M.leafB : M.leafA, y.tree, q[0], q[1], q[2], q[3], q[3] * 0.85, q[3])); } y.notch = mesh(G.box, M.pale, y.tree, 0, 0.65, 0.14, 0.3, 0.001, 0.14); g.add(y.tree); y.logs = [0, 1].map((i) => { const o = mesh(G.cyl, M.wood, g, p[0] + (i ? 0.35 : -0.35), 0.2, p[1] - 1.1 - i * 0.5, 0.36, 1.9, 0.36); o.rotation.z = Math.PI / 2; o.visible = false; return o; }); }
    else if (k === "miner") { p = at(F.rock); y.rock = new THREE.Group(); y.rock.position.set(p[0], 0, p[1]); mesh(G.rock, M.stone, y.rock, 0, 0.45, 0, 1.4, 1.25, 1.2); for (let i = 0; i < 7; i++) { const a = i * 0.9 + n.node; mesh(G.rock, M.ore, y.rock, Math.cos(a) * 0.54, 0.35 + (i % 3) * 0.25, Math.sin(a) * 0.46 + 0.08, 0.2); } g.add(y.rock); y.rub = [0, 1, 2, 3].map((i) => { const o = mesh(G.rock, i % 2 ? M.ore : M.stone, g, p[0] + (i - 1.5) * 0.3, 0.12, p[1] + (i % 2) * 0.3 - 0.1, 0.3); o.visible = false; return o; }); }
    else if (k === "smith") { p = at(F.anvil); y.bar = mesh(G.box, track(M.iron.clone()), g, p[0] - 0.02, 0.97, p[1] + 0.1, 0.09, 0.07, 0.5); y.bar.visible = false; }
    else if (k === "weaver") { p = at(F.loom); y.cloth = mesh(G.box, M.cloth, g, p[0] - 0.3, 1.0, p[1], 0.12, 0.02, 1.0); y.lp = p; y.shut = mesh(G.box, M.plank, g, p[0] + 0.15, 1.03, p[1], 0.07, 0.05, 0.24); }
    else if (k === "cart") { y.crate = mesh(G.box, M.plank, g, 0, 0, 0, 0.62, 0.5, 0.62); y.crate.visible = false; }
    if (down(n)) gone(y); return y;
  }
  function gone(y) { y.out = true; if (y.row) { y.row.forEach((w) => { w.visible = false; }); y.sheaf.visible = true; } if (y.tree) { y.tree.visible = false; y.logs.forEach((o) => { o.visible = true; }); } if (y.rock) { y.rock.visible = false; y.rub.forEach((o) => { o.visible = true; }); } }
  function back(y) { y.out = false; y.cut = 0; if (y.row) { y.row.forEach((w) => { w.visible = true; w.scale.y = 0.05; w.rotation.x = 0; w.grow = 1; }); y.sheaf.visible = false; } if (y.tree) { y.tree.visible = true; y.tree.rotation.x = 0; y.fall = 0; y.ch = 0; y.tree.scale.setScalar(0.05); y.grow = 1; y.notch.scale.y = 0.001; y.logs.forEach((o) => { o.visible = false; }); } if (y.rock) { y.rs = 1; y.rock.visible = true; y.rock.scale.setScalar(0.05); y.grow = 1; y.rub.forEach((o) => { o.visible = false; }); } }
  function drop(y) { scene.remove(y.g); y.own.forEach((o) => o.dispose()); }
  // ---- chips, sparks, flour and steam ----
  const bits = [], puffs = []; for (let i = 0; i < 26; i++) { const o = new THREE.Mesh(G.box, track(new THREE.MeshStandardMaterial({ roughness: 0.8 }))); o.visible = false; o.userData.hillBaked = 1; scene.add(o); bits.push({ o, t: 0, v: new V(), s: new V() }); }
  for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: c.soft, transparent: true, depthWrite: false, opacity: 0 }))); s.visible = false; s.userData.hillBaked = 1; scene.add(s); puffs.push({ s, t: 0, l: 1 }); }
  let bi = 0, pi = 0; const gy = (x, z) => (c.hgt ? c.hgt(x, z) : 0), wp = (y, x, h, z) => { const X = y.g.position.x + x, Z = y.g.position.z + z; return new V(X, h + gy(X, Z), Z); };
  function chips(p, col, n, pw, sz, glow) { for (let i = 0; i < n; i++) { const b = bits[bi++ % bits.length]; b.t = 0.7 + Math.random() * 0.4; b.o.visible = true; b.o.material.color.set(Array.isArray(col) ? col[i % col.length] : col); b.o.material.emissive.set(glow ? 0xff9a30 : 0); b.o.material.emissiveIntensity = glow ? 2.2 : 0; b.o.position.copy(p); b.o.scale.set(sz * (0.6 + Math.random()), sz * 0.45, sz * (0.5 + Math.random() * 0.6)); b.v.set((Math.random() - 0.5) * pw, 1.2 + Math.random() * pw * 0.7, (Math.random() - 0.5) * pw); b.s.set(Math.random() * 12, Math.random() * 12, 0); b.g = gy(p.x, p.z) + 0.03; } }
  function puff(p, col, n, big, life) { for (let i = 0; i < n; i++) { const q = puffs[pi++ % puffs.length]; q.t = 0; q.l = life || 0.9; q.big = big; q.s.material.color.set(col); q.s.position.set(p.x + (Math.random() - 0.5) * 0.4, p.y + Math.random() * 0.2, p.z + (Math.random() - 0.5) * 0.4); q.s.visible = true; } }
  // what each stroke does to the thing in front of you
  function stroke(y, fx) {
    const F = y.J.f; let p;
    if (fx === "dough") { if (!y.dough.visible) { y.dough.visible = true; y.dough.scale.set(0.42, 0.24, 0.36); } y.sq = 1; puff(wp(y, y.dough.position.x, 1.1, y.dough.position.z), 0xf4ecd8, 2, 0.6); } else if (fx === "loaf") { y.dough.scale.set(0.36, 0.2, 0.23); y.sq = 0; } else if (fx === "bake") { y.dough.visible = false; p = y.at(F.oven); puff(wp(y, p[0] + 0.6, 1.2, p[1]), 0xffb060, 2, 0.5); } else if (fx === "bread") { p = y.at(F.oven); puff(wp(y, p[0] + 0.7, 1.2, p[1]), 0xe8e0d8, 3, 0.7); }
    else if (fx === "cut") { const w = y.row[Math.min(2, y.cut || 0)]; y.cut = (y.cut || 0) + 1; w.cutT = 0.45; chips(wp(y, w.position.x, 0.5, w.position.z), [0xe6c868, 0xc8a040], 9, 2, 0.07); } else if (fx === "sheaf") { y.sheaf.visible = true; y.pop = 1; }
    else if (fx === "chop" || fx === "fell") { y.shake = 1; y.ch = (y.ch || 0) + 1; y.notch.scale.y = Math.min(0.26, y.ch * 0.08); p = y.at(F.tree); chips(wp(y, p[0], 1.0, p[1] + 0.25), [0xd8b07a, 0xb88a58, 0x5a3e28], 9, 3, 0.08); if (fx === "fell") y.fall = 0.001; }
    else if (fx === "dig" || fx === "crack") { y.shake = 1; y.rs = Math.max(0.6, (y.rs || 1) - 0.12); p = y.at(F.rock); chips(wp(y, p[0], 0.7, p[1] + 0.3), [0x8a867e, 0x6a665e, 0xd8945a], fx === "crack" ? 18 : 9, 3, 0.1); puff(wp(y, p[0], 0.6, p[1] + 0.3), 0xb8b0a4, fx === "crack" ? 4 : 2, 0.8); if (fx === "crack") { y.rock.visible = false; y.rub.forEach((o) => { o.visible = true; }); } }
    else if (fx === "heat") { p = y.at(F.fire); chips(wp(y, p[0] + 0.6, 1.1, p[1]), 0xffb050, 8, 2, 0.04, 1); y.bar.visible = true; y.hot = 1; y.bar.scale.set(0.09, 0.08, 0.42); } else if (fx === "forge") { p = y.at(F.anvil); chips(wp(y, p[0], 1.05, p[1] + 0.1), 0xffc060, 12, 3.4, 0.035, 1); y.bar.scale.y = Math.max(0.03, y.bar.scale.y - 0.015); y.bar.scale.z += 0.09; } else if (fx === "quench") { y.bar.visible = false; p = y.at(F.tub); puff(wp(y, p[0], 1.1, p[1]), 0xf0f4f8, 6, 1.1, 1.3); }
    else if (fx === "weave") { y.cw = Math.min(0.8, (y.cw || 0.12) + 0.17); y.sh = 1; } else if (fx === "bolt") { y.cw = 0.12; M.cloth.color.set([0x3a5a7a, 0xe0c070, 0x5a7a4a, 0x7a4a6a, 0xb0402c][(y.bolts = (y.bolts || 0) + 1) % 5]); p = y.at(F.loom); puff(wp(y, p[0] - 0.3, 1.2, p[1]), 0xe8e0d0, 2, 0.5); }
    else if (fx === "crate" || fx === "uncrate") { y.fly = 0.001; y.un = fx === "uncrate"; y.hf = y.held ? y.crate.position.clone() : null; y.held = false; }
  }
  function tickYard(y, dt) {
    const d = down(y.n); if (d && !y.out) { y.out = true; y.late = y.tree ? 1.5 : 0.7; } else if (!d && y.out) back(y); if (y.late > 0) { y.late -= dt; if (y.late <= 0 && y.out) gone(y); }
    if (y.dough && y.sq > 0) { y.sq -= dt * 2.4; const s = Math.sin(Math.max(0, y.sq) * 9) * 0.1 * Math.max(0, y.sq); y.dough.scale.y = Math.max(0.12, 0.22 - s); y.dough.scale.x = 0.42 + s; }
    if (y.loaves) { const k = api.job.task(), n = k && k.t === "baker" ? k.have : 0; if (n !== y.nl) { y.nl = n; y.loaves.forEach((o, i) => { o.visible = i < n; }); } }
    if (y.row) y.row.forEach((w) => { if (w.cutT > 0) { w.cutT -= dt; w.rotation.x = -(1 - Math.max(0, w.cutT) / 0.45) * 1.4; if (w.cutT <= 0) w.visible = false; } if (w.grow) { w.scale.y = Math.min(1, w.scale.y + dt * 2.2); if (w.scale.y >= 1) w.grow = 0; } });
    if (y.pop > 0) { y.pop -= dt * 3; y.sheaf.scale.setScalar(1 + Math.sin(Math.max(0, y.pop) * 3.14) * 0.18); }
    if (y.shake > 0) { y.shake = Math.max(0, y.shake - dt * 3.2); const o = y.tree || y.rock; if (o) o.rotation.z = Math.sin(y.shake * 22) * 0.028 * y.shake; }
    if (y.fall > 0) { const f0 = y.fall; y.fall += dt; const k = Math.min(1, y.fall / 0.95); y.tree.rotation.x = -k * k * 1.5; if (k >= 1 && f0 < 0.95) { const p = y.at(y.J.f.tree); for (const q of [1.5, 3, 4.5]) puff(wp(y, p[0], 0.3, p[1] - q), 0xb8a888, 2, 1.8, 1.2); chips(wp(y, p[0], 0.4, p[1] - 3), [0x55773a, 0x3f5e2c], 12, 3, 0.12); try { api.sfx("kill"); } catch (e) {} } if (y.fall > 1.5) y.fall = 0; }
    if (y.grow) { const o = y.tree || y.rock, s = Math.min(1, o.scale.x + dt * 1.6); o.scale.setScalar(s); if (s >= 1) y.grow = 0; } else if (y.rock) y.rock.scale.setScalar(mixN(y.rock.scale.x, y.rs || 1, 1 - Math.exp(-dt * 9)));
    if (y.bar && y.bar.visible) { y.hot = Math.max(0.25, (y.hot || 0) - dt * 0.09); y.bar.material.emissive.set(0xff6a18); y.bar.material.emissiveIntensity = y.hot * 2.2; }
    if (y.cloth) { y.cloth.scale.x = mixN(y.cloth.scale.x, y.cw || 0.12, 1 - Math.exp(-dt * 8)); y.cloth.position.x = y.lp[0] - 0.62 + y.cloth.scale.x / 2; if (y.sh > 0) { y.sh = Math.max(0, y.sh - dt * 2.6); y.shut.position.z = y.lp[1] + Math.sin(y.sh * Math.PI * 2) * 0.45; } }
    if (y.fly > 0) { y.fly += dt; const k = Math.min(1, y.fly / 0.55), a = y.at(y.J.f.pile), b = wag ? [wag.position.x - y.g.position.x, wag.position.z - y.g.position.z] : y.at(y.J.f.cart), f = y.hf ? [y.hf.x, y.hf.z] : y.un ? b : a, t = y.un ? a : b, y0 = y.hf ? y.hf.y : 1.2; y.crate.visible = true; y.crate.position.set(mixN(f[0], t[0], k), mixN(y0, y.un ? 0.5 : 1.25, k) + Math.sin(k * Math.PI) * 0.35, mixN(f[1], t[1], k)); y.crate.rotation.y = k * 0.8; if (k >= 1) { y.fly = 0; y.crate.visible = false; } }
  }

  // ---- you at work ----
  const bone = {}; for (const n of ["UpperArmL", "UpperArmR", "LowerArmL", "LowerArmR", "Torso", "WristR", "WristL", "UpperLegL", "UpperLegR", "LowerLegL", "LowerLegR"]) bone[n] = me.getObjectByName(n);
  let cur = null, cy0 = null, yaw0 = 0, tool = null, aid = null, toolK = "", hid = [], wasArmed = false, evN = 0; const tools = {}; let hands, now = null, nowPl = null, off = [0, 0], walk9 = 0;
  function turn(b, axis, ang) { if (!b || !ang) return; b.parent.getWorldQuaternion(q1); me.getWorldQuaternion(q2); va.copy(axis).applyQuaternion(q2); q3.setFromAxisAngle(va, ang); b.quaternion.premultiply(q1.clone().invert().multiply(q3).multiply(q1)); b.updateMatrixWorld(true); }
  // the clips only write a bone when its own keys change, so a still bone would keep last frame's bend and gather it, frame on frame
  // (John, 25 Dec: "the whole body rotates weirdly"). Put each bone back to where the clip had it before bending it again
  const rest = new Map(); function reset() { for (const n in bone) { const b = bone[n]; if (!b) continue; let r = rest.get(b); if (!r) rest.set(b, r = { was: b.quaternion.clone(), left: null }); if (r.left && b.quaternion.equals(r.left)) b.quaternion.copy(r.was); else r.was.copy(b.quaternion); r.left = null; } }
  function posed() { for (const [b, r] of rest) r.left = b.quaternion.clone(); }
  function mesh9(k) { if (!k) return null; if (!tools[k]) { const o = new THREE.Mesh(track(mergeGeometries(TOOL[k]())), vc); o.castShadow = true; o.frustumCulled = false; o.visible = false; me.add(o); tools[k] = o; } return tools[k]; }
  function hold(k, k2) { const key = (k || "") + "+" + (k2 || ""); if (key === toolK) return; toolK = key; for (const n in tools) tools[n].visible = false; tool = mesh9(k); aid = mesh9(k2); if (tool) tool.visible = true; if (aid) aid.visible = true; }
  function bare(on) { // sword and shield stay out of the way while you work
    const ch = me.userData.ch; if (on) { hid = []; for (const w of [bone.WristR, bone.WristL, bone.LowerArmL]) if (w) for (const o of w.children) if (!o.isBone && o.visible && !Object.values(tools).includes(o) && (o.isGroup || (o.isMesh && w !== bone.LowerArmL))) { o.visible = false; hid.push(o); } if (ch) { wasArmed = ch.armed; ch.armed = false; ch.state = ""; } } else { hid.forEach((o) => { o.visible = true; }); hid = []; hold(""); now = nowPl = null; if (hands) hands.free(); if (ch) { ch.armed = wasArmed; ch.state = ""; } } }
  let gap9 = 0; function stepTo(x, z, dt) { const dx = x - off[0], dz = z - off[1], d = Math.hypot(dx, dz), m = Math.min(d, 3.4 * dt); if (d < 0.004) { off[0] = x; off[1] = z; walk9 = 0; return; } off[0] += dx / d * m; off[1] += dz / d * m; walk9 = d > 0.06 ? 0.75 : 0; }

  // ---- the work card ----
  if (!document.getElementById("vhwork-css")) { const s = document.createElement("style"); s.id = "vhwork-css"; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement("div"); el.className = "v3-work"; el.hidden = true; el.innerHTML = '<div class="card" role="status"><div class="nm"></div><div class="pp"></div><div class="py"></div></div><button class="end">Stop</button><button class="hit"></button>'; root.appendChild(el);
  const $ = (q) => el.querySelector(q), hitB = $(".hit"); st.listen(hitB, "pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); api.job.hit(); }); st.listen($(".end"), "pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); api.job.stop(); }); let hk = "";
  function hud() { const I = api.job.info(); if (!I) return; const j = I.j, k = [I.name, j.k, I.pay, j.busy > 0.05].join("|"); if (k === hk) return; hk = k; $(".nm").textContent = I.name; $(".pp").innerHTML = I.steps.map((_, i) => "<i" + (i < j.k || j.over ? ' class="on"' : "") + "></i>").join(""); $(".py").textContent = I.pay; hitB.textContent = I.steps[j.k][0]; hitB.classList.toggle("w", j.busy > 0.05); }

  // ---- the horse and cart ----
  let rk = 0, wag = null, mw = 0, lastP = null, driving = false;
  function cart(dt) {
    const H = api.job.haul() || (A.job && A.job.t === "cart" ? api.job.load() : null);
    if (!H) { if (wag) { scene.remove(wag); wag = null; } if (driving) { driving = false; bare(false); document.body.classList.remove("vhdrive"); } return; }
    if (!wag) { wag = c.wagon("#b8743a", 1, true); scene.add(wag); mw = 0; }
    const h = A.drive ? A.drive.h : H.h || 0, x = H.x * PX, z = H.y * PX, bx = x - Math.sin(h) * 1.5, bz = z - Math.cos(h) * 1.5, mv = lastP ? Math.hypot(x - lastP[0], z - lastP[1]) : 0; lastP = [x, z]; wag.visible = Math.hypot(x - me.position.x, z - me.position.z) < 160; wag.position.set(bx, 0, bz); wag.rotation.order = "YXZ"; wag.rotation.y = h;
    if (c.hgt) wag.rotation.x = -Math.atan2(c.hgt(bx + Math.sin(h) * 2.4, bz + Math.cos(h) * 2.4) - c.hgt(bx - Math.sin(h) * 1.6, bz - Math.cos(h) * 1.6), 4);
    const U = wag.userData, on = mv > 0.004 && mv < 2 ? 1 : 0; U.roll(mv < 2 ? mv : 0); mw = mixN(mw, on, 0.12); for (const q of U.mix) { if (q.walk) { q.walk.setEffectiveWeight(mw); q.walk.timeScale = 0.8 + Math.min(1.6, mv / Math.max(dt, 0.001) * 0.2); } if (q.idle) q.idle.setEffectiveWeight(1 - mw); q.mx.update(dt); }
    if (!!A.drive !== driving) { driving = !!A.drive; document.body.classList.toggle("vhdrive", driving); bare(driving); }
  }
  return {
    stepping: () => walk9, gap: () => gap9,
    // the stick steers: the cart swings round to where you point, and slows for a hard turn
    drive(mv, dt) { const d = A.drive; let tv = 0; if (mv.amt > 0.08) { const df = wrap(Math.atan2(mv.x, mv.z) - d.h); d.h = wrap(d.h + Math.max(-1, Math.min(1, df * 2)) * 1.7 * dt * (0.45 + d.v * 0.55)); tv = mv.amt * Math.max(0.34, Math.cos(df)); } d.v = mixN(d.v, tv, 1 - Math.exp(-dt * (tv > d.v ? 1.8 : 4))); if (d.v > 0.03) api.move(Math.sin(d.h), Math.cos(d.h), d.v * 2.3); else api.move(0, 0, 1); return d.h; },
    tick(dt, t, hx, hz, frame) {
      if (frame % 20 === 3) for (const n of A.npcs) { if (!n.job) continue; const d = Math.hypot(n.px * PX - hx, n.py * PX - hz), y = yards.get(n); if (d < 46 && !y) yards.set(n, yard(n)); else if (d > 60 && y) { drop(y); yards.delete(n); } }
      const j = A.job; if (j !== cur) { if (cur) { bare(false); el.hidden = true; document.body.classList.remove("vhwork"); } cur = j; if (j) { if (driving) { driving = false; bare(false); document.body.classList.remove("vhdrive"); } bare(true); evN = j.ev; hk = ""; el.hidden = false; document.body.classList.add("vhwork"); const n = A.npcs.find((q) => q.id === j.id); if (n && !yards.get(n)) yards.set(n, yard(n)); cy0 = n ? yards.get(n) : null; if (cy0) { cy0.cut = 0; if (cy0.row) cy0.row.forEach((w) => { w.visible = true; w.rotation.x = 0; }); } } }
      if (cur && cy0) { if (cur.ev !== evN) { evN = cur.ev; stroke(cy0, cur.fx); } hud(); }
      for (const y of yards.values()) tickYard(y, dt);
      for (const b of bits) if (b.t > 0) { b.t -= dt; b.v.y -= 9 * dt; b.o.position.addScaledVector(b.v, dt); if (b.o.position.y < b.g) { b.o.position.y = b.g; b.v.set(0, 0, 0); } b.o.rotation.x += b.s.x * dt; b.o.rotation.y += b.s.y * dt; if (b.t <= 0) b.o.visible = false; }
      for (const q of puffs) if (q.s.visible) { q.t += dt; const k = q.t / q.l; if (k >= 1) { q.s.visible = false; continue; } q.s.position.y += dt * 0.7; q.s.scale.setScalar(q.big * (0.5 + k)); q.s.material.opacity = 0.42 * (1 - k); }
      cart(dt);
    },
    // called after the walk cycle has set the skeleton: lay the working pose over it
    pose(dt, yawNow) {
      reset();
      if (cur && cy0) {
        if (hands === undefined) hands = makeHands(me); const I = cur.act, J9 = api.job.info(), st9 = I ? I.s : J9 && J9.steps[cur.k], f = st9 && cy0.J.f[st9[1]], pl = st9 && PLAN[st9[3]], hx = me.position.x, hz = me.position.z; let yw = yawNow, tx = 0, tz = 0;
        // step up to the work, or back from it, so the tool meets it
        if (f) { const p = cy0.at(f), w = st9[3] === "cut" && cy0.row && cy0.row[Math.min(2, (cy0.cut || 0) - (I && I.hit ? 1 : 0))]; if (w) { p[0] = w.position.x; p[1] = w.position.z + 0.1; } const X9 = cy0.g.position.x + p[0], Z9 = cy0.g.position.z + p[1], a9 = w ? Math.PI + wrap(Math.atan2(cy0.g.position.x + cy0.at(f)[0] - hx, cy0.g.position.z + cy0.at(f)[1] - hz) - Math.PI) : Math.atan2(X9 - hx, Z9 - hz); if (pl) { tx = X9 - Math.sin(a9) * pl.far - hx; tz = Z9 - Math.cos(a9) * pl.far - hz; } yw = Math.atan2(X9 - hx - (pl ? tx : 0), Z9 - hz - (pl ? tz : 0)); }
        if (cy0.crate && pl === PLAN.lift && I && I.t > 0.27) { const un = st9[3] === "uncrate", pp = cy0.at(cy0.J.f.pile), cc = wag ? [wag.position.x - cy0.g.position.x, wag.position.z - cy0.g.position.z] : cy0.at(cy0.J.f.cart), to = un ? pp : cc; yw = Math.atan2(cy0.g.position.x + to[0] - hx - off[0], cy0.g.position.z + to[1] - hz - off[1]); } // picked up: turn round with it
        stepTo(tx, tz, dt); me.position.x += off[0]; me.position.z += off[1]; yaw0 = yawNow + wrap(yw - yawNow) * (1 - Math.exp(-dt * 12)); me.rotation.y = yaw0;
        if (!hands || !pl) { hold(""); return yaw0; } hold(pl.tool, pl.aid); const g = hands.look(pl, I ? I.t : 0); if (!now || nowPl !== pl) { now = g; nowPl = pl; } else hands.toward(now, g, 1 - Math.exp(-dt * (I ? 45 : 12)));
        me.updateMatrixWorld(true); turn(bone.Torso, UPX, now.ln); turn(bone.Torso, UPY, -now.tw); posed(); gap9 = hands.lay(pl, now, tool, aid); posed();
        if (cy0.crate && pl === PLAN.lift) { const up = !!(I && !I.hit && I.t > 0.22 && I.t < 0.6); if (up) { va.set((now.p[0] + now.lp[0]) / 2, (now.p[1] + now.lp[1]) / 2, (now.p[2] + now.lp[2]) / 2 + 0.06).applyMatrix4(me.matrixWorld).sub(cy0.g.position); cy0.crate.position.copy(va); cy0.crate.rotation.y = yaw0; cy0.crate.visible = true; cy0.fly = 0; } else if (cy0.held && !cy0.fly) cy0.crate.visible = false; cy0.held = up; }
        return yaw0;
      }
      if (off[0] || off[1]) { stepTo(0, 0, dt); me.position.x += off[0]; me.position.z += off[1]; } else walk9 = 0;
      if (A.drive && wag) { const s = wag.userData.seat; va.set(s[0], s[1] - 0.5, s[2]).applyQuaternion(wag.quaternion); me.position.set(wag.position.x + va.x, va.y, wag.position.z + va.z); me.rotation.y = A.drive.h; me.updateMatrixWorld(true); for (const n of ["L", "R"]) { turn(bone["UpperLeg" + n], UPX, -1.45); turn(bone["LowerLeg" + n], UPX, 1.35); turn(bone["UpperArm" + n], UPX, -0.85); } posed(); return A.drive.h; }
      return null;
    },
    // in the saddle: knees out, hands low on the reins (an arm that's busy with a blade or a bow is left alone)
    ride() { me.updateMatrixWorld(true); const busy = (A.p.atk || 0) > 0 || (A.p.atk2 || 0) > 0; for (const [n, z] of [["L", 0.42], ["R", -0.42]]) { turn(bone["UpperLeg" + n], UPX, -1.05); turn(bone["UpperLeg" + n], FWD, z); turn(bone["LowerLeg" + n], UPX, 1.2); if (!busy) turn(bone["UpperArm" + n], UPX, -0.5); } posed(); },
    cam() { return cur && cy0 ? { yaw: 0.34, dist: cy0.tree ? 6.2 : 4.9, pt: cy0.tree ? 0.2 : 0.3 } : A.drive ? (() => { let near = 0; for (const e of A.en) if (e.raid && !e.dead && !e.gone && Math.hypot(e.x - A.p.x, e.y - A.p.y) < 34 * 16) near = 1; rk += (near - rk) * 0.04; return { yaw: A.drive.h + Math.PI, dist: 9.2 + rk * 11, pt: 0.34 + rk * 0.2, soft: 1 }; })() : null; },
    dispose() { for (const y of yards.values()) drop(y); if (wag) scene.remove(wag); el.remove(); document.body.classList.remove("vhwork", "vhdrive"); }
  };
}
