// Voidhammer: The Shattered Realms. The siege camp (28 Dec): your tents and fires in front of the real wall you are about to
// attack, with the engines you order going up in the grass. The wall and the engines are the same ones the assault uses
// (siege3d.js), so what you see here is what you fight at. Looks only: index.html keeps the days, crowns and garrison.
import { makeDaylight } from "./daylight.js";
import { makeWeather } from "./weather.js";
import { K3 } from "./scene3d.js";
import { setBiome, modelProp, biomeOf, pickW } from "./models.js";
import { skyline, landReady } from "./land.js";
import { Merge, paintedSky, grassField, groundMat, horizonBand, loadArt, useSkyEnv } from "./art.js";
import { buildSiege } from "./siege3d.js";
const { THREE, REALMS, VOIDC, GROUND_TEX, GRASS_TINT, GRASS_N, PUD, CLOUD, COLD, tree, rng, vnoise, clamp, shade, mix, makeStage, makeKit, whenChars, heroLook, canonPal, figure, animFigure, Batch, lights, particles, torch } = K3;

export function camp(api, info) {
  let st; const ctl = { ready: false, off: false, s: null, set(s) { ctl.s = s; if (ctl.w) ctl.w.set(s); }, stop() { if (ctl.off) return; ctl.off = true; st.dispose(); } };
  st = makeStage("Pitching camp…", { host: info.host, cls: "v3-camp", lock: false, keys: [] });
  loadArt(st, info.realm);
  whenChars(() => { if (ctl.off) return; try { ctl.w = build(st, info); if (ctl.s) ctl.w.set(ctl.s); ctl.ready = true; } catch (e) { api.fail(e); ctl.stop(); info.failed(); } }, ["nature", "castle", "village"]);
  return ctl;
}

function build(st, info) {
  setBiome(info.realm);
  const P = REALMS[info.realm] || REALMS.ember, kit = makeKit(st), art = kit.art, { scene, camera, inp } = st, white = kit.mat(0xffffff), rnd = rng("camp" + info.title), low = st.gfx === "low";
  const fogC = new THREE.Color(P.fog); scene.fog = new THREE.FogExp2(fogC, 0.0095);
  const L = lights(st, P, new THREE.Vector3(2, 0, 4), 40, { cold: COLD[info.realm], sun: [32, 27, 26] });
  const sky = paintedSky(P.sky, mix(fogC, 0xffffff, 0.1), L.sun.position.clone(), L.sun.color, info.voidNear || 0, VOIDC, CLOUD[info.realm]); scene.add(sky);
  const band = horizonBand(info.realm, fogC, (x) => st.track(x), { amt: 0.42 }); if (band) scene.add(band);
  st.setGrade(info.realm); st.track(useSkyEnv(st, scene, sky)); st.lampMax = 3;
  // ---------- the ground ----------
  const H0 = (x, z) => { const e = clamp(Math.max(Math.abs(x) - 34, z - 44, 0) / 30, 0, 1); return (vnoise(x * 0.05, z * 0.05) - 0.5) * (1 + e * 10) + (vnoise(x * 0.18 + 9, z * 0.18) - 0.5) * 0.3 + e * e * 6; };
  const H = (x, z) => H0(x, z) * 0.35, trod = (x, z) => clamp(1 - Math.hypot((x - 3) / 19, (z - 24) / 11), 0, 1);
  const tg = new THREE.PlaneGeometry(260, 260, 96, 96); tg.rotateX(-Math.PI / 2);
  { const p = tg.attributes.position, uv = tg.attributes.uv, col = [], c0 = new THREE.Color(P.ground), cd = shade(P.path, 0.9), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = H(x, z); p.setY(i, y); uv.setXY(i, x / 6, z / 6); c.copy(c0).multiplyScalar(0.8 + vnoise(x * 0.1, z * 0.1) * 0.32); if (vnoise(x * 0.06 + 7, z * 0.06) > 0.66) c.lerp(cd, 0.45); c.lerp(cd, trod(x, z) * 0.75); col.push(c.r, c.g, c.b); }
    tg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); tg.setAttribute("aBlend", new THREE.BufferAttribute(new Float32Array(p.count), 1)); tg.computeVertexNormals(); st.track(tg); }
  const BGT = GROUND_TEX[info.realm] || "grass", terr = new THREE.Mesh(tg, groundMat(art, BGT, BGT === "grass" || BGT === "plaster" ? "dirt" : "grass", PUD(info.realm), null, info.realm === "frost")); terr.receiveShadow = true; scene.add(terr);
  scene.userData.vhWet = !!PUD(info.realm);
  // ---------- the wall, and one of each engine to copy ----------
  const SG = buildSiege(st, kit, art, P, { title: info.title, realm: info.realm, camp: true, eng: { ram: 1 } }, H0, false), parts = SG.parts;
  // ---------- trees and stones round the edges ----------
  const B = new Batch(kit), M = new Merge(), tc = info.realm === "frost" ? 0x3a5048 : info.realm === "light" ? 0x7a8a3a : 0x2e4a2a;
  for (let i = 0; i < 90; i++) { const x = (rnd() - 0.5) * 220, z = -10 + rnd() * 110; if (Math.abs(x) < 40 && z < 62) continue; tree(B, white, x, H(x, z), z, 7 + rnd() * 9, tc, rnd); }
  if (kit.mm) for (let i = 0; i < 46; i++) { const x = (rnd() - 0.5) * 100, z = -12 + rnd() * 62; if (trod(x, z) > 0.05) continue; const b = biomeOf(); if (rnd() < 0.4) modelProp(B, pickW(b.rock, null, rnd()), kit.mm.solid, x, H(x, z) - 0.1, z, 0.8 + rnd() * 1.4, rnd() * 6, shade(P.stone, 1.6)); else modelProp(B, pickW(b.bush, null, rnd()), kit.mm.sway, x, H(x, z), z, 0.8 + rnd() * 0.8, rnd() * 6, shade(b.tint, 0.9)); }
  const range = skyline((x) => st.track(x), info.realm, P, fogC, L.sun.position, 11, { q: st.tier }); scene.add(range);
  // the same sun, moon and weather as everywhere else
  const dl = makeDaylight({ L, sky, range, realm: info.realm, scene, fight: 1, hour: () => (window.__vhHour ? window.__vhHour() : 12), day: () => (window.__vhDay ? window.__vhDay() : 14) }); let wx = null;
  // ---------- the camp ----------
  const mPlank = art.mat("planks", { roughness: 0.85 }), mBeam = art.mat("beam", { roughness: 0.85 }), mCloth = art.mat("cloth"), RP = canonPal(), mine = RP ? RP.a : info.banner, canvas = [0xc2b08a, 0xb09c76, 0xcabb98];
  // ridge tents, open at the end that faces the fires
  const tent = (x, z, ry, k, col) => { const y = H(x, z), s = Math.sin(ry), c = Math.cos(ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c]; M.add("prism", mCloth, x, y + 0.02, z, 2.9 * k, 2.0 * k, 3.5 * k, ry, col); M.add("prism", mCloth, ...((q) => [q[0], y + 0.01, q[1]])(at(0, 1.66 * k)), 1.25 * k, 1.5 * k, 0.24, ry, 0x1c1510);
    for (const e of [-1.85, 1.85]) { const q = at(0, e * k); M.add("cyl", mBeam, q[0], y + 1.1 * k, q[1], 0.09, 2.3 * k, 0.09, 0, 0x5a4028); } for (const a of [-1, 1]) for (const e of [-1.5, 1.5]) { const q = at(a * 1.95 * k, e * k); M.add("cyl", mBeam, q[0], y + 0.14, q[1], 0.06, 0.4, 0.06, 0, 0x4a3422); } };
  const spots = [[-17, 27, 1.2], [-15.5, 32, 0.9], [-10.5, 34.5, 0.3], [21, 27, -1.2], [20.5, 22, -1.5], [-19, 21.5, 1.5], [16, 33, -0.6], [25, 31, -1], [-22.5, 30, 1.2], [-24, 25, 1.4], [27, 25.5, -1.3], [10.5, 36, -0.2]];
  spots.slice(0, clamp(Math.round(info.men / 8), 3, spots.length)).forEach((q, i) => tent(q[0], q[1], q[2] + Math.PI, 1 + (i % 3) * 0.1, canvas[i % 3]));
  tent(-5.4, 35, Math.PI + 0.25, 1.35, shade(mine, 0.85).getHex()); // yours, in your colours
  // timber for the engines, tools, a cart of stone, racks of spears, barrels
  for (let i = 0; i < 9; i++) M.add("cyl", mBeam, 11.6 + (i % 4) * 0.46 + (i > 3 ? 0.23 : 0) + (i > 6 ? 0.23 : 0), H(12, 22) + 0.24 + (i > 6 ? 0.8 : i > 3 ? 0.4 : 0), 22, 0.44, 5.4, 0.44, 0, 0x7a5a3a, Math.PI / 2);
  for (let i = 0; i < 6; i++) M.box(mPlank, -9.6 + (i % 2) * 0.1, H(-9.6, 25) + 0.08 + i * 0.12, 25 + (i % 3) * 0.08, 4.2, 0.1, 0.9, 0.2, 0x8a6a44);
  for (const x of [-6.4, 14.4]) { const z = 28.6, y = H(x, z); M.box(mBeam, x, y + 1.0, z, 2.6, 0.1, 0.1, 0, 0x5a4028); for (const a of [-1.2, 1.2]) M.box(mBeam, x + a, y + 0.5, z, 0.1, 1.1, 0.1, 0, 0x5a4028); for (let i = 0; i < 6; i++) { M.add("cyl", mBeam, x - 1 + i * 0.4, y + 1.05, z + 0.2, 0.05, 2.2, 0.05, 0, 0x8a6a44, -0.18); M.add("cone", mBeam, x - 1 + i * 0.4, y + 2.2, z, 0.1, 0.3, 0.1, 0, 0xc8ccd0); } }
  for (const [x, z] of [[7.6, 34.2], [8.4, 33.6], [7.9, 33.2], [-4.4, 33.4]]) { M.add("cyl", mPlank, x, H(x, z) + 0.45, z, 0.66, 0.9, 0.66, 0, 0x6e4e30); for (const h of [0.2, 0.7]) M.add("cyl", mBeam, x, H(x, z) + h, z, 0.7, 0.06, 0.7, 0, 0x2a2a2e); }
  for (let i = 0; i < 12; i++) M.add("sph", art.mat("stone"), 17.5 + rnd() * 2, H(18, 17) + 0.15 + rnd() * 0.3, 16.5 + rnd() * 1.6, 0.6, 0.55, 0.6, rnd() * 6, shade(P.stone, 1.1).getHex());
  // banners: a staff with a cross-arm, so the cloth hangs and stirs
  const flags = [], banner = (x, z, h, col, w) => { const y = H(x, z); M.add("cyl", mBeam, x, y + h / 2, z, 0.12, h, 0.12, 0, 0x4a3422); M.box(mBeam, x, y + h - 0.2, z + 0.1, w + 0.2, 0.08, 0.08, 0, 0x4a3422); M.box(mBeam, x, y + h + 0.1, z, 0.12, 0.3, 0.12, 0.78, 0xe3b866); const g = st.track(new THREE.PlaneGeometry(w, w * 1.9, 4, 7).translate(0, -w * 0.95, 0)), f = new THREE.Mesh(g, kit.mat(col, { side: THREE.DoubleSide })); f.position.set(x, y + h - 0.24, z + 0.16); f.castShadow = true; scene.add(f); for (const [a, b9] of [[0.12, 0.09], [0.86, 0.14]]) { const t9 = new THREE.Mesh(st.track(new THREE.PlaneGeometry(w, w * 1.9 * b9)), kit.mat(RP ? RP.c : 0xe3b866, { side: THREE.DoubleSide })); t9.position.set(0, -w * 1.9 * a, 0.02); f.add(t9); } flags.push({ g, o: g.attributes.position.array.slice(), ph: rnd() * 6 }); };
  banner(-3.6, 25.4, 5.0, mine, 1.0); banner(-12.6, 22, 4.4, mine, 0.9); banner(16.4, 25.4, 4.4, mine, 0.9);
  // fires: logs in a ring of stones
  const fires = []; for (const [x, z] of [[-11, 29.5], [6, 29.6], [17.6, 29.2]]) { const y = H(x, z); for (let i = 0; i < 9; i++) { const a = i * 0.7; M.add("sph", art.mat("stone"), x + Math.cos(a) * 0.75, y + 0.08, z + Math.sin(a) * 0.75, 0.32, 0.28, 0.32, a, 0x6a645c); } for (let i = 0; i < 4; i++) M.add("cyl", mBeam, x, y + 0.2, z, 0.14, 1.1, 0.14, i * 0.8, 0x2e2018, 1.25);
    fires.push(torch(kit, scene, x, y + 0.5, z, 0xff8a3a, true)); const f = new THREE.Mesh(kit.g.flame, kit.flame()); f.position.set(x, y + 0.45, z); scene.add(f); fires.push({ tick: (t) => { const k = 1 + 0.18 * Math.sin(t * 13 + x); f.scale.set(3.2, 2.6 * k, 3.2); f.rotation.y = t * 2; } }); }
  // smoke off the fires
  const SM = []; const smk = st.track(new THREE.SpriteMaterial({ map: kit.glowTex, color: 0x8a8480, transparent: true, opacity: 0.1, depthWrite: false })); for (let i = 0; i < (low ? 0 : 18); i++) { const s = new THREE.Sprite(smk); scene.add(s); SM.push({ s, k: i / 18, f: [[-11, 29.5], [6, 29.6], [17.6, 29.2]][i % 3] }); }
  B.build(scene); M.build(scene, (g) => st.track(g));
  if (!low) { const t = GRASS_TINT[info.realm] || [0x6a8a3a, 0x9aa84a], gf = grassField((x) => st.track(x), Math.round((st.coarse ? 5200 : 8000) * (GRASS_N[info.realm] || 1)), () => { const x = (rnd() - 0.5) * 80, z = -12 + rnd() * 56; return rnd() < trod(x, z) * 2.2 ? null : [x, H(x, z), z]; }, t[0], t[1]); if (gf) scene.add(gf); }
  const fx = particles(st, P.fx, info.realm === "frost" ? 300 : 120, 70, 14, P.fxc); scene.add(fx);

  // ---------- the engines ----------
  // where each one stands once it is built; the next one of its kind goes up on its own spot
  const SPOT = { twr: [[-7.5, 15, 0.12], [15.5, 11, -0.1]], ram: [[2.4, 15.5, -0.08], [7.2, 12.5, 0.1]], cat: [[-13, 12, 0.2], [20.5, 14, -0.2], [-21, 11.5, 0.3]], lad: [[9.8, 20.4], [10.7, 20.7], [11.6, 21.0], [12.5, 21.2]] };
  const HT = { twr: 12.4, ram: 4.6, cat: 4.8, lad: 1.2 }, src = { twr: parts.twr, ram: parts.ram, cat: parts.cat, lad: parts.lad }, cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1), cutM = new Map(), have = {};
  Object.values(src).forEach((g) => scene.remove(g)); st.renderer.localClippingEnabled = true;
  const place = (k, i) => { const g = src[k].clone(true), q = SPOT[k][i], y = H(q[0], q[1]); g.visible = false; if (k === "lad") { // pairs, laid flat on the grass
      const w = new THREE.Group(), g2 = src[k].clone(true); for (const [m, a] of [[g, 0], [g2, 0.16]]) { m.visible = true; m.position.set(a * 6, 0.12 + a, 0); m.rotation.set(-Math.PI / 2, 0, a, "YXZ"); w.add(m); } w.rotation.y = -0.5; w.visible = false; w.position.set(q[0] - 14.2, y, q[1] + 5.4); scene.add(w); return w; }
    g.position.set(q[0], y, q[1]); g.rotation.set(0, q[2], 0); scene.add(g); return g; };
  for (const k in SPOT) have[k] = SPOT[k].map((q, i) => place(k, i));
  const wrap = (g, on) => g.traverse((m) => { if (!m.isMesh) return; if (!m.userData.m0) m.userData.m0 = m.material; if (!on) { m.material = m.userData.m0; return; } let c = cutM.get(m.userData.m0); if (!c) { const o = m.userData.m0; c = st.track(o.clone()); c.onBeforeCompile = o.onBeforeCompile; c.customProgramCacheKey = o.customProgramCacheKey; c.userData = o.userData; c.clippingPlanes = [cut]; c.clipShadows = true; cutM.set(o, c); } m.material = c; });
  // scaffold poles round whatever is going up
  const scaf = {}; for (const k of ["twr", "ram", "cat"]) { const g = new THREE.Group(), S = new Merge(), w = k === "twr" ? 3.1 : 2.3, d = k === "twr" ? 2.9 : 3.4, h = HT[k] + 0.3; for (const a of [-1, 1]) for (const b of [-1, 1]) S.add("cyl", mBeam, a * w, h / 2, b * d, 0.13, h, 0.13, 0, 0x8a6a44); for (let y = 1.6; y < h; y += 2.2) for (const a of [-1, 1]) { S.box(mBeam, 0, y, a * d, w * 2.2, 0.1, 0.1, 0, 0x7a5a3a); S.box(mBeam, a * w, y, 0, 0.1, 0.1, d * 2.2, 0, 0x7a5a3a); S.box(mPlank, a * (w - 0.2), y + 0.08, 0, 0.7, 0.07, d * 2, 0, 0x8a6a44); } S.build(g, (q) => st.track(q)); g.visible = false; scene.add(g); scaf[k] = g; }

  // ---------- people ----------
  const men = [], ownLook = (i, bare) => { const wp = bare ? null : i % 3 === 0 ? "spear" : i % 3 === 1 ? "bow" : "sword"; if (RP) { const k = RP.look; return { cloth: k.cloth, cloth2: k.legs, armour: !bare && i % 3 !== 1, tabard: k.cloth, metal: k.metal, helm: bare || i % 4 === 0 ? "bare" : "cap", weapon: wp, shield: wp === "sword" ? info.banner : null }; } return { cloth: 0x4a3e30, cloth2: 0x2a2420, armour: !bare && i % 3 !== 1, tabard: info.banner, helm: bare || i % 4 === 0 ? "bare" : "cap", weapon: wp, shield: wp === "sword" ? info.banner : null }; };
  const man = (look, x, z, yaw, o) => { const f = figure(kit, look); f.rotation.order = "YXZ"; f.position.set(x, H(x, z), z); f.rotation.y = yaw; scene.add(f); const m = Object.assign({ f, x, z, yaw, atk: 0, mv: 0, t: rnd() * 3, ph: rnd() * 9 }, o || {}); men.push(m); return m; };
  const lots = low ? 0.5 : 1, nIdle = clamp(Math.round(info.men / 5 * lots), 2, low ? 5 : 11), ring = [[-11, 29.5], [6, 29.6], [17.6, 29.2]];
  for (let i = 0; i < nIdle; i++) { const f = ring[i % 3], a = 0.5 + Math.floor(i / 3) * 1.45 + (i % 3) * 0.7, x = f[0] + Math.cos(a) * 1.8, z = f[1] + Math.sin(a) * 1.8; man(ownLook(i), x, z, Math.atan2(f[0] - x, f[1] - z)); }
  [[-13, 8.5], [6, 7.5], [13.5, 16.5]].slice(0, info.men > 9 ? 3 : 1).forEach((q, i) => man(ownLook(i * 3), q[0], q[1], Math.PI + (i - 1) * 0.2, { sentry: 1 }));
  const crew = []; for (let i = 0; i < Math.min(low ? 2 : 4, info.men); i++) crew.push(man(Object.assign(ownLook(i, true), { ch: { base: i % 2 ? "man" : "man", cloth: [0x7a5a3a, 0x5a4a3a, 0x8a7a5a, 0x4a4a44][i], cloth2: 0x3a2e24, legs: 0x3a3028, boots: 0x2a201a, leather: 0x5a3e28, skin: [0xc89a78, 0x8a5a3a, 0xd8b090, 0xa87858][i], hair: 0x2a1e18, apron: i % 2 ? 0x6a4a2a : undefined, weapon: "hammer" } }), 9 + i * 1.6, 23.6, Math.PI, { crew: i })); 
  man({ ch: heroLook(info.banner, true) }, 1.4, 31.6, Math.PI + 0.12, { me: 1 });
  // theirs on the wall walk, fewer as the garrison shrinks
  const R9 = REALMS[info.fac] || P, foeLook = (i) => info.voidHeld ? { cloth: 0x1e1828, cloth2: 0x141018, skin: 0x3a2a4a, helm: "hood", hoodc: 0x16121e, eyes: VOIDC, weapon: "sword" } : { cloth: R9.cloth[0], cloth2: R9.cloth[3] || 0x2a2420, armour: i % 2 === 0, metal: info.fac === "metal" ? 0x2c2c30 : 0x8a8e94, tabard: info.ecol, helm: "cap", weapon: i % 2 ? "bow" : "spear" };
  const wall = []; for (let i = 0; i < (low ? 5 : 11); i++) { const x = [-3.4, 9, -12, 14.5, -28, 26, 2.6, -8.6, 30, -25, 11.6][i], m = man(foeLook(i), x, SG.wallZ + 0.5, 0, { foe: 1 }); m.f.position.y = SG.WH + 0.05; wall.push(m); }
  const sparks = []; for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTex, color: 0xffc070, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); sparks.push({ s, t: 0 }); } let si = 0;

  // ---------- what the game says ----------
  let S = { eng: {}, cur: null, gar: 1, gar0: 1 }, site = null, bk = null;
  function set(s) {
    S = s; const kc = s.cur && s.cur.k, n = (k) => (k === "lad" ? Math.ceil((s.eng.lad || 0) / 2) : s.eng[k] || 0), next = kc ? Math.min(n(kc), SPOT[kc].length - 1) : -1, key = kc ? kc + next : "";
    for (const k in have) have[k].forEach((g, i) => { g.visible = i < n(k) || (k === kc && i === next); });
    if (key !== bk) { if (site) wrap(site.g, false); bk = key; site = null; for (const k in scaf) scaf[k].visible = false; if (kc) { const g = have[kc][next]; wrap(g, true); site = { g, k: kc, x: g.position.x, z: g.position.z, y: g.position.y }; if (scaf[kc]) { scaf[kc].visible = true; scaf[kc].position.copy(g.position); scaf[kc].rotation.copy(g.rotation); } } }
    const w = Math.max(s.gar > 0 ? 1 : 0, Math.round(wall.length * clamp(s.gar / Math.max(24, s.gar0), 0, 1))); wall.forEach((m, i) => { m.f.visible = i < w; });
  }
  // ---------- each frame ----------
  let yaw = 0, pit = 0; const eye = new THREE.Vector3(), aim = new THREE.Vector3();
  function tick(dt, t) {
    // drag to look about the camp; it eases back when you let go
    yaw = clamp(yaw + inp.turn * 0.0032, -0.75, 0.75); pit = clamp(pit + inp.pitch * 0.002, -0.16, 0.2); if (inp.stick.on) yaw = clamp(yaw + inp.stick.x * dt * 0.8, -0.75, 0.75); inp.turn = inp.pitch = 0; inp.click = 0;
    const wide = camera.aspect > 1, side = wide ? 0.3 : 0, sway = Math.sin(t * 0.11) * 0.05, a = yaw + sway;
    eye.set(wide ? 1.5 : 1, wide ? 8.4 : 10, wide ? 45 : 54); aim.set(eye.x + Math.sin(a + side) * 40, (wide ? 3.6 : -7) - pit * 40, eye.z - Math.cos(a + side) * 40); camera.position.copy(eye); camera.position.x += Math.sin(t * 0.09) * 0.8; camera.lookAt(aim);
    if (sky.position) sky.position.set(eye.x, 0, eye.z);
    fires.forEach((f) => f.tick(t)); parts.glows.forEach((f, i) => { f.scale.y = 0.95 + 0.25 * Math.sin(t * 12 + i * 2); });
    for (const q of SM) { q.k = (q.k + dt * 0.14) % 1; q.s.position.set(q.f[0] + q.k * 2.4, 1 + q.k * 6.5, q.f[1] - q.k); q.s.scale.setScalar(0.8 + q.k * 3.2); }
    for (const f of flags) { const p = f.g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, f.o[i * 3 + 2] + Math.sin(t * 2.6 + f.ph + f.o[i * 3 + 1] * 2.2) * 0.05 * -f.o[i * 3 + 1] * 0.6); p.needsUpdate = true; }
    if (site) cut.constant = site.y + 0.3 + HT[site.k] * clamp(S.cur ? S.cur.p : 1, 0, 1);
    dl.tick(); if (!wx) wx = makeWeather({ st, scene, camera, realm: info.realm, L, sky, range, fx, fxKind: P.fx, base: dl.base }); wx.tick(dt); dl.place(2, 0, 4); sky.material.uniforms.t.value += dt;
    fx.userData.tick(dt, 2, 26);
    let n = 0; for (const m of men) {
      if (!m.f.visible) continue; m.atk = Math.max(0, m.atk - dt * 1.7); m.t -= dt; m.mv = 0;
      if (m.crew !== undefined) { // the carpenters walk over to the job and get on with it
        const a9 = m.crew * 1.6 + 0.7, rr = site ? (site.k === "twr" ? 3.9 : site.k === "lad" ? 2.2 : 4.1) : 0, tx = site ? site.x + Math.cos(a9) * rr + (site.k === "lad" ? 1 : 0) : 9.4 + m.crew * 1.5, tz = site ? site.z + Math.sin(a9) * rr : 25.2, dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
        if (d > 0.15) { const v = Math.min(d, 3.2 * dt); m.x += dx / d * v; m.z += dz / d * v; m.mv = 0.9; m.yaw = Math.atan2(dx, dz); }
        else if (site) { m.yaw = Math.atan2(site.x - m.x, site.z - m.z); if (m.t <= 0) { m.t = 0.8 + rnd() * 0.5; m.atk = 1; const q = sparks[si++ % sparks.length]; q.t = 0.28; q.s.position.set(m.x + Math.sin(m.yaw) * 0.9, 1.1, m.z + Math.cos(m.yaw) * 0.9); q.s.visible = true; } } else m.yaw = Math.PI + (m.crew - 1.5) * 0.4;
        m.f.position.set(m.x, H(m.x, m.z), m.z);
      } else if (m.foe) { m.yaw = Math.sin(t * 0.3 + m.ph) * 0.6; }
      else if (m.sentry) m.yaw = Math.PI + Math.sin(t * 0.25 + m.ph) * 0.5;
      m.f.rotation.y += Math.atan2(Math.sin(m.yaw - m.f.rotation.y), Math.cos(m.yaw - m.f.rotation.y)) * Math.min(1, dt * 7);
      animFigure(m.f, t + m.ph, m.mv, m.atk, false, dt, m.foe ? 3 : 0); n++; }
    for (const q of sparks) if (q.t > 0) { q.t -= dt; q.s.scale.setScalar(0.3 + q.t * 1.8); q.s.material.opacity = q.t * 3; if (q.t <= 0) q.s.visible = false; }
  }
  tick(0.016, 0); st.start(tick);
  return { set, tick };
}
