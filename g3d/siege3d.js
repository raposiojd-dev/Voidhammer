// Voidhammer: The Shattered Realms. Sieges, used by battle3d.js when B.siegeId is set. (Rebuilt 23 Dec.)
// A curtain wall more than eight metres high runs east-west at wallZ, with a gatehouse in the middle, drum towers along it
// and stairs inside. The attackers come from +Z and have to bring the way in with them:
//   Ladders are carried up by crews and raised under fire. Climbing is slow. Stones come down on you, a man waits at the top,
//   and the defenders can shove the whole ladder off the wall with everyone on it. Fallen ladders are raised again.
//   Siege towers are pushed to the wall, drop a bridge, and send men up under cover.
//   The ram works on the gate, then on the portcullis behind it, while oil comes down on its crew.
//   Catapults knock a stretch of wall into a ramp of rubble.
// It ends when the attackers stand in the yard, when they hold the wall walk, or when one side breaks.
// Either side can be the player's: the bridge sets info.defend when the hold under siege is the player's own.
import * as THREE from "./three.module.min.js";
import { Merge } from "./art.js";
import { recoloured, pack } from "./models.js";
import { K3 } from "./scene3d.js";

export function buildSiege(st, kit, art, P, info, H0, defendP) {
  const scene = st.scene, mStone = art.mat("stone"), mPlank = art.mat("planks", { roughness: 0.85 }), mBeam = art.mat("beam", { roughness: 0.85 }), mRoof = art.mat("slate", { roughness: 0.7 }), mCloth = art.mat("cloth"), mDirt = art.mat("dirt");
  const wallZ = -22, WH = 8.6, TH = 3.4, X0 = -36, X1 = 36, GATE = 3, innerZ = wallZ - 7, OUT = wallZ + TH / 2, IN = wallZ - TH / 2;
  const sc = P.stone || 0x7c7870, tone = (k) => new THREE.Color(sc).multiplyScalar(k).getHex(), dark = tone(0.78), lite = tone(1.12), rnd = K3.rng("siege" + (info.title || "") + (info.realm || ""));
  const E = info.eng || {}, attacker = defendP ? "e" : "p", nL = info.camp ? 1 : defendP ? 4 : Math.min(6, 2 + Math.ceil((E.lad || 0) / 2)), nT = info.camp ? 1 : defendP ? 1 : Math.min(2, E.twr || 0), nC = info.camp ? 1 : defendP ? 0 : Math.min(3, E.cat || 0), goodRam = defendP || (E.ram || 0) > 0;
  const flagC = (() => { try { const C = window.VH_CANON, r = C && C.realm(info.realm); return r && r.id === info.realm ? r.look.cloth : null; } catch (e) { return null; } })() || P.accent || 0x9e2b25;
  const M = new Merge(), box = (m, x, y, z, w, h, d, ry, c, o) => M.box(m, x, y, z, w, h, d, ry || 0, c, o);

  // ---------- the curtain wall, in stretches so a stretch can come down ----------
  const secs = [[X0, -22.4], [-17.6, -7.6], [7.6, 17.6], [22.4, X1]].map(([a, b], si) => {
    const g = new THREE.Group(), S = new Merge(), w = b - a, cx = (a + b) / 2;
    S.box(mStone, cx, WH / 2, wallZ, w, WH, TH, 0, sc);
    for (let k = 0; k < 4; k++) S.box(mStone, cx, 0.45 + k * 0.62, OUT + 0.42 - k * 0.11, w, 0.62, 0.9 - k * 0.2, 0, tone(0.72 + k * 0.05)); // the sloped foot
    S.box(mStone, cx, WH - 1.15, OUT + 0.12, w, 0.24, 0.3, 0, lite); S.box(mStone, cx, WH * 0.5, OUT + 0.06, w, 0.16, 0.14, 0, tone(0.95));
    for (let x = a + 0.5; x < b - 0.3; x += 1.0) S.box(mStone, x, WH - 0.75, OUT + 0.24, 0.34, 0.55, 0.5, 0, dark); // corbels under the parapet
    S.box(mStone, cx, WH - 0.2, OUT + 0.22, w, 0.5, 0.62, 0, sc);
    for (let x = a + 0.75; x < b - 0.4; x += 1.75) { S.box(mStone, x, WH + 0.62, OUT + 0.3, 1.02, 1.24, 0.42, 0, sc); S.box(mStone, x, WH + 1.3, OUT + 0.3, 1.14, 0.14, 0.54, 0, lite); S.box(mBeam, x, WH + 0.62, OUT + 0.52, 0.1, 0.7, 0.03, 0, 0x0c0a08); S.box(mStone, x + 0.87, WH + 0.22, OUT + 0.3, 0.75, 0.44, 0.4, 0, dark); }
    for (let x = a + 0.8; x < b - 0.4; x += 2.4) { S.box(mBeam, x, WH + 0.55, IN + 0.1, 0.12, 1.1, 0.12, 0, 0x5a4028); } S.box(mBeam, cx, WH + 1.0, IN + 0.1, w, 0.1, 0.1, 0, 0x6a4c30);
    // odd courses, dark arrow loops, streaks under the drains and a banner down the face
    for (let k = 0; k < w * 1.5; k++) S.box(mStone, a + 0.7 + rnd() * (w - 1.4), 2.6 + rnd() * (WH - 4.4), OUT + 0.015, 0.7 + rnd() * 0.7, 0.36, 0.07, 0, tone(0.72 + rnd() * 0.55));
    for (let x = a + 2.6; x < b - 1; x += 4.2) { S.box(mBeam, x, WH * 0.52 + 0.7, OUT + 0.03, 0.14, 1.15, 0.06, 0, 0x080706); S.box(mBeam, x, WH * 0.52 + 0.7, OUT + 0.03, 0.44, 0.13, 0.06, 0, 0x080706); }
    { const bx = si < 2 ? b - 2.2 : a + 2.2; S.box(mCloth, bx, WH - 3.1, OUT + 0.2, 1.7, 3.6, 0.05, 0, flagC); S.box(mBeam, bx, WH - 1.25, OUT + 0.24, 2.0, 0.1, 0.1, 0, 0x4a3422); S.add("cyl", mCloth, bx, WH - 3.0, OUT + 0.22, 0.75, 0.06, 0.75, 0, 0xe6c67a, Math.PI / 2); }
    // a timber hoarding hung out over the outer stretches
    if (si === 0 || si === 3) { const hx = cx + (si ? 2 : -2); S.box(mPlank, hx, WH + 1.0, OUT + 1.0, 5.4, 1.5, 0.1, 0, 0x7a5a38); S.box(mPlank, hx, WH + 0.2, OUT + 0.6, 5.4, 0.12, 0.95, 0, 0x6a4c30); S.add("prism", mPlank, hx, WH + 2.6, OUT + 0.1, 3.2, 1.1, 5.8, Math.PI / 2, 0x5c4630); for (const q of [-2.5, 0, 2.5]) S.box(mBeam, hx + q, WH + 1.2, OUT + 0.95, 0.16, 2.8, 0.16, 0, 0x4a3422); }
    S.build(g, (q) => st.track(q)); scene.add(g);
    const rub = new THREE.Group(), R = new Merge(); for (let k = 0; k < 70; k++) { const s = 0.5 + rnd() * 1.1, x = (rnd() - 0.5) * 7.4, z = (rnd() - 0.5) * 9, h = 1.7 * Math.max(0, 1 - Math.abs(z) / 5) * (0.6 + rnd() * 0.5); R.box(mStone, x, h * 0.6, z, s * 1.3, s * 0.8, s, rnd() * 3, tone(0.65 + rnd() * 0.5)); } R.box(mDirt, 0, 0.35, 0, 7, 0.9, 6.5, 0, 0x5a4c3e); for (const q of [-1, 1]) for (let k = 0; k < 6; k++) R.box(mStone, q * (3.9 + k * 0.32), 0.8 + k * 1.25, (rnd() - 0.5) * 0.5, 1.5, 1.35, TH * (0.95 - k * 0.05), rnd() * 0.3, tone(0.8 + rnd() * 0.2)); R.build(rub, (q) => st.track(q)); rub.visible = false; scene.add(rub);
    return { a, b, cx, g, rub, hp: 100, down: false, ox: cx };
  });

  // ---------- towers, gatehouse, stairs, the hold behind ----------
  const drum = (x, z, r, h, roof) => { M.add("cyl", mStone, x, h / 2, z, r * 2, h, r * 2, 0, sc); for (let k = 0; k < 4; k++) M.add("cyl", mStone, x, 0.4 + k * 0.6, z, r * 2 + 0.9 - k * 0.22, 0.6, r * 2 + 0.9 - k * 0.22, 0, tone(0.74 + k * 0.05)); M.add("cyl", mStone, x, h - 0.2, z, r * 2 + 0.8, 0.9, r * 2 + 0.8, 0, dark); M.add("cyl", mStone, x, h * 0.55, z, r * 2 + 0.16, 0.2, r * 2 + 0.16, 0, lite);
    const n = Math.round(r * 5); for (let i = 0; i < n; i++) { const a = i / n * 6.283; M.box(mStone, x + Math.sin(a) * (r + 0.2), h + 0.7, z + Math.cos(a) * (r + 0.2), 0.72, 1.0, 0.4, a, sc); } for (let i = 0; i < 5; i++) { const a = -1.1 + i * 0.55; for (const y of [h * 0.36, h * 0.72]) M.box(mBeam, x + Math.sin(a) * (r + 0.02), y, z + Math.cos(a) * (r + 0.02), 0.15, 1.1, 0.1, a, 0x080706); }
    if (roof) { M.add("cone", mRoof, x, h + 3.0, z, r * 2 + 1.1, 3.6, r * 2 + 1.1, 0, P.roof || 0x3a3a44); for (let i = 0; i < 6; i++) { const a = i * 1.047; M.box(mBeam, x + Math.sin(a) * r * 0.85, h + 1, z + Math.cos(a) * r * 0.85, 0.16, 1.6, 0.16, a, 0x4a3422); } M.box(mBeam, x, h + 5.6, z, 0.08, 2.2, 0.08, 0, 0x3a2a1a); M.box(mCloth, x + 0.75, h + 6.2, z, 1.4, 0.8, 0.04, 0, flagC); } };
  for (const x of [-20, 20]) drum(x, wallZ + 0.7, 2.5, WH + 3, true); for (const x of [X0, X1]) drum(x, wallZ, 3.2, WH + 4.4, true);
  for (const s of [-1, 1]) drum(s * (GATE + 2.3), wallZ + 0.9, 2.3, WH + 3.6, false);
  // over the gate: the gatehouse block with its murder holes, set back so the passage reads dark and deep
  box(mStone, 0, WH + 0.1, wallZ, GATE * 2 + 1.4, WH - 5.0, TH + 1.6, 0, sc); box(mStone, 0, 5.5, OUT + 0.55, GATE * 2 + 0.6, 0.6, 0.7, 0, lite); for (let i = -3; i <= 3; i++) { box(mStone, i * 0.95, WH + 2.45, OUT + 1.0, 0.6, 1.0, 0.4, 0, sc); box(mStone, i * 0.95, WH + 0.9, OUT + 1.05, 0.34, 0.6, 0.5, 0, dark); }
  box(mCloth, 0, WH + 0.1, OUT + 0.85, 2.2, 3.4, 0.05, 0, flagC); M.add("cyl", mCloth, 0, WH + 0.2, OUT + 0.88, 1.0, 0.06, 1.0, 0, 0xe6c67a, Math.PI / 2);
  for (const s of [-1, 1]) box(mStone, s * (GATE + 0.35), 2.6, wallZ - 0.6, 0.7, 5.2, TH + 2, 0, tone(0.6)); box(mStone, 0, 5.15, wallZ - 0.6, GATE * 2, 0.2, TH + 2, 0, tone(0.5));
  const stairs = [-9.5, 9.5], ST = IN - 8.6;
  for (const x of stairs) { for (let i = 0; i < 14; i++) box(mStone, x, (i + 0.5) * WH / 28, IN - 0.4 - (13 - i) * 0.6, 2.1, WH / 14 * (i + 1), 0.6, 0, tone(0.7 + (i % 2) * 0.06)); box(mBeam, x + 1.05, WH * 0.62, IN - 4.2, 0.1, 0.1, 9.6, 0, 0x5a4028); }
  // the hold beyond: a keep with corner towers, roofs and a yard
  box(mDirt, 0, 0.03, wallZ - 14, 60, 0.05, 22, 0, 0x6a5a48); box(mStone, 0, 9, wallZ - 42, 20, 18, 16, 0, tone(0.92)); box(mStone, 0, 18.4, wallZ - 42, 21, 1, 17, 0, dark); for (let i = -5; i <= 5; i++) box(mStone, i * 1.9, 19.4, wallZ - 33.7, 1.1, 1.2, 0.5, 0, sc); for (const y of [6, 11, 15]) for (const x of [-6, -2, 2, 6]) box(mBeam, x, y, wallZ - 33.95, 0.5, 1.3, 0.1, 0, 0x120c08); for (const s of [-1, 1]) drum(s * 10, wallZ - 34, 2.6, 21, true);
  const CP = kit.mm ? pack("castle") : null, VP = kit.mm ? pack("village") : null, MB = kit.mm ? new K3.Batch(kit) : null; void CP;
  const hk = ["house1", "house2", "house3", "inn", "house1", "smithy", "house2"];
  for (let i = 0; i < 9; i++) { const x = -32 + i * 8, z = wallZ - 20 - (i % 3) * 4; if (Math.abs(x) < 9) continue; const key = hk[i % hk.length], g = VP && recoloured("village", key, { 2: P.wall || 0xb8a890, 3: P.roof || 0x3a3a44, 4: sc }, "siege" + info.realm);
    if (g) { kit.g["s:" + key] = g; const inf = g.userData.info || {}, k = Math.min(7 / (inf.w || 1), 6 / (inf.d || 1)); MB.add("s:" + key, kit.mm.solid, x, 0, z, k, k, k, 0, 0xffffff); } else { box(art.mat("plaster"), x, 1.8, z, 5, 3.6, 4.2, 0, P.wall || 0xb8a890); M.add("prism", mRoof, x, 3.6, z, 4.2, 1.8, 5.4, Math.PI / 2, P.roof || 0x3a3a44); } }
  // the ground in front: sharpened stakes with gaps, mantlets for the archers, spent arrows, a churned road
  for (let x = -33; x <= 33; x += 0.62) { if (Math.abs(x) < 4.4 || [-28, -24.6, -13, -9.6, 9.6, 13, 24.6, 28].some((q) => Math.abs(x - q) < 2.1)) continue; M.add("cyl", mBeam, x + rnd() * 0.2, 0.75, OUT + 7.2 + rnd() * 0.4, 0.13, 2.0, 0.13, 0, 0x7a5a3a, 0.75); }
  const mant = []; for (const x of [-22, -12, 12, 22]) { const z = wallZ + 25; box(mPlank, x, 1.1, z, 3.2, 2.1, 0.12, 0, 0x7a5c3c); box(mBeam, x - 1.2, 0.9, z + 0.6, 0.1, 2.0, 0.1, 0, 0x4a3422); box(mBeam, x + 1.2, 0.9, z + 0.6, 0.1, 2.0, 0.1, 0, 0x4a3422); box(mPlank, x, 1.6, z - 0.07, 3.2, 0.14, 0.05, 0, 0x4a3828); mant.push([x, z]); }
  for (let i = 0; i < 70; i++) { const x = (rnd() - 0.5) * 60, z = OUT + 2 + rnd() * 26; M.add("cyl", mBeam, x, 0.28, z, 0.03, 0.75, 0.03, 0, 0x9a8a6a, -0.5 + rnd() * 0.3); M.box(mCloth, x, 0.58, z + 0.16, 0.09, 0.16, 0.03, 0, 0xd8ccb0); }
  box(mDirt, 0, 0.02, wallZ + 24, 5.4, 0.04, 46, 0, 0x5e4c3a);
  M.build(scene, (g) => st.track(g)); if (MB) MB.build(scene);

  const mesh = (g, m, x, y, z, w, h, d, par) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.scale.set(w, h, d); q.castShadow = true; q.receiveShadow = true; par.add(q); return q; };
  // ---------- the gate: two oak leaves, then a portcullis ----------
  const leaves = [-1, 1].map((s) => { const g = new THREE.Group(); mesh(kit.g.box, mPlank, -s * GATE / 2, 2.55, 0, GATE, 5.1, 0.34, g); for (const y of [0.9, 2.5, 4.2]) mesh(kit.g.box, kit.mat(0x26262c, { metalness: 0.6, roughness: 0.5 }), -s * GATE / 2, y, 0, GATE, 0.2, 0.42, g); g.position.set(s * GATE, 0, OUT - 0.3); scene.add(g); return g; });
  const port = new THREE.Group(); { const im = kit.mat(0x2c2c32, { metalness: 0.7, roughness: 0.45 }); for (let i = -4; i <= 4; i++) mesh(kit.g.box, im, i * 0.7, 2.6, 0, 0.12, 5.2, 0.12, port); for (let y = 0.6; y < 5; y += 0.8) mesh(kit.g.box, im, 0, y, 0, GATE * 2, 0.1, 0.1, port); } port.position.set(0, 0, IN + 0.4); scene.add(port);

  // ---------- ladders ----------
  const LEN = 9.6, LEAN = Math.asin(2.5 / LEN), FOOT = OUT + 2.6, TOP = OUT - 0.5;
  const ladders = [-9.6, 9.6, -24.6, 24.6, -28, 28].slice(0, nL).map((x, i) => {
    const g = new THREE.Group(), L = new Merge(); for (const s of [-1, 1]) L.box(mBeam, s * 0.42, LEN / 2, 0, 0.13, LEN, 0.13, 0, 0x8a6640); for (let k = 1; k < 17; k++) L.box(mBeam, 0, k * LEN / 17, 0, 0.86, 0.075, 0.09, 0, 0xa07a4c); for (const s of [-1, 1]) L.box(mBeam, s * 0.42, LEN + 0.1, -0.2, 0.1, 0.12, 0.5, 0, 0x3a3a40); L.build(g, (q) => st.track(q)); scene.add(g);
    return { i, x, z: wallZ + 34 + (i % 3) * 1.6, st: "carry", t: 0, push: 0, falls: 0, next: 0, rock: 3 + rnd() * 3, g, crew: 0, footZ: FOOT, on: [] };
  });
  // ---------- siege towers ----------
  const towers = [13, -13].slice(0, nT).map((x) => {
    const g = new THREE.Group(), B = new Merge(), HT = WH + 1.2; for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(mBeam, sx * 1.9, HT / 2 + 0.4, sz * 1.7, 0.28, HT, 0.28, 0, 0x5a4028); for (let y = 0.8; y < HT + 0.4; y += 0.52) { B.box(mPlank, 0, y, -1.86, 4.1, 0.48, 0.1, 0, 0x6e5236 + ((y * 7) | 0) % 3 * 0x040302); for (const s of [-1, 1]) B.box(mPlank, s * 2.02, y, 0, 0.1, 0.48, 3.6, 0, 0x664c32); } for (const y of [3.2, 6.0, WH]) B.box(mPlank, 0, y, 0, 3.8, 0.14, 3.5, 0, 0x7a5c3c); for (const s of [-1, 1]) for (let y = 1.4; y < WH; y += 3) B.box(mCloth, s * 2.1, y + 0.6, 0.2, 0.05, 2.0, 2.4, 0, 0x7a4a32); for (let k = 1; k < 18; k++) B.box(mBeam, 0, k * 0.5, 1.5, 1.4, 0.08, 0.1, 0, 0xa07a4c); B.box(mPlank, 0, HT + 1.6, 0.2, 4.4, 0.14, 4, 0, 0x5c4630); for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.box(mBeam, sx * 1.9, HT + 0.9, sz * 1.7, 0.2, 1.6, 0.2, 0, 0x5a4028); B.build(g, (q) => st.track(q));
    for (const sx of [-1, 1]) for (const sz of [-1.3, 1.3]) { const w = mesh(kit.g.cyl, mBeam, sx * 2.25, 0.62, sz, 1.25, 0.28, 1.25, g); w.rotation.z = Math.PI / 2; }
    const br = new THREE.Group(); mesh(kit.g.box, mPlank, 0, 1.3, 0, 3.2, 2.6, 0.14, br); br.position.set(0, WH + 0.1, -1.95); g.add(br); scene.add(g); return { x, z: wallZ + 46, st: "roll", t: 0, g, br, crew: 0, next: 0, dockZ: OUT + 2.9 };
  });
  // ---------- the ram ----------
  const ram = { x: 0, z: wallZ + (goodRam ? 38 : 34), hit: 0, swing: 0, crew: 0 }, rg = new THREE.Group();
  { const f = new Merge(); f.box(mBeam, 0, 1.0, 0, 2.6, 0.22, 5.2, 0, 0x4a3422); for (const sx of [-1, 1]) for (const sz of [-2.2, 0, 2.2]) f.box(mBeam, sx * 1.2, 1.4, sz, 0.2, 2.8, 0.2, 0, 0x4a3422); if (goodRam) { f.add("prism", mPlank, 0, 2.8, 0, 3.4, 1.5, 5.8, 0, 0x6a5038); f.add("prism", mCloth, 0, 2.95, 0, 3.0, 1.45, 5.5, 0, 0x6a4a3a); } f.build(rg, (g) => st.track(g)); for (const sx of [-1, 1]) for (const sz of [-1.8, 1.8]) { const w = mesh(kit.g.cyl, mBeam, sx * 1.4, 0.5, sz, 1.0, 0.24, 1.0, rg); w.rotation.z = Math.PI / 2; } const log = mesh(kit.g.cyl, mBeam, 0, 1.6, 0, 0.62, 5.8, 0.62, rg); log.rotation.x = Math.PI / 2; const cap = mesh(kit.g.cone, kit.mat(0x3a3a40, { metalness: 0.7, roughness: 0.4 }), 0, 1.6, -3.1, 0.8, 0.8, 0.8, rg); cap.rotation.x = -Math.PI / 2; ram.log = log; ram.cap = cap; } scene.add(rg);
  // ---------- catapults ----------
  const cats = []; for (let i = 0; i < nC; i++) { const g = new THREE.Group(), C = new Merge(), x = [-17, 17, -30][i], z = wallZ + 50; for (const s of [-1, 1]) { C.box(mBeam, s * 0.9, 0.7, 0, 0.26, 0.3, 4.2, 0, 0x5a4028); C.box(mBeam, s * 0.9, 1.6, -0.3, 0.24, 2.0, 0.26, 0, 0x5a4028); } C.box(mBeam, 0, 2.6, -0.3, 2.2, 0.26, 0.26, 0, 0x4a3422); C.box(mBeam, 0, 0.8, 1.7, 2.0, 0.24, 0.24, 0, 0x4a3422); C.build(g, (q) => st.track(q)); const arm = new THREE.Group(); mesh(kit.g.box, mBeam, 0, 0, 1.4, 0.2, 0.2, 3.4, arm); mesh(kit.g.cyl, mPlank, 0, 0.1, 3.0, 0.8, 0.3, 0.8, arm); arm.position.set(0, 1.0, -0.3); arm.rotation.x = 0; g.add(arm); g.position.set(x, 0, z); scene.add(g); cats.push({ x, z, g, arm, cd: 4 + i * 2.4 }); }
  // ---------- things in the air: stones, oil ----------
  const rockG = st.track(new THREE.DodecahedronGeometry(0.42, 0)), rocks = []; for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(rockG, mStone); m.visible = false; m.castShadow = true; scene.add(m); rocks.push({ m, on: false }); }
  const throwRock = (x, y, z, vx, vy, vz, s, fn) => { const r = rocks.find((q) => !q.on); if (!r) return; Object.assign(r, { on: true, x, y, z, vx, vy, vz, fn, s }); r.m.scale.setScalar(s); r.m.visible = true; };
  const oil = new THREE.Mesh(kit.g.cyl, kit.glow(0x6a2c08)); oil.scale.set(0.8, 6, 0.8); oil.position.set(0, 6, OUT + 1.7); oil.visible = false; scene.add(oil);
  // light in the passage, the yard and along the walk
  const glows = []; for (const [x, y, z] of [[-4.6, 3, IN - 1.4], [4.6, 3, IN - 1.4], [-30, WH + 1.2, IN + 0.4], [-13, WH + 1.2, IN + 0.4], [13, WH + 1.2, IN + 0.4], [30, WH + 1.2, IN + 0.4], [-3.4, 3.4, OUT + 1.9], [3.4, 3.4, OUT + 1.9]]) { const f = new THREE.Mesh(kit.g.flame, kit.flame()); f.scale.set(0.9, 1.0, 0.9); f.position.set(x, y, z); scene.add(f); glows.push(f); }
  { const pl = new THREE.PointLight(0xffa860, 90, 34, 1.6); pl.position.set(0, 4.5, IN - 4); scene.add(pl); const p2 = new THREE.PointLight(0xff9a50, 40, 18, 1.7); p2.position.set(0, 4, OUT + 3); scene.add(p2); }

  let gateHP = 170, breached = false, breachT = 0, wallTaken = false, wallT = 0, inT = 0, jobT = 0, oilT = 7, oilOn = 0, balT = 5, frame = 0;
  const holes = []; // ways through the wall: the gate once it falls, and any stretch the catapults bring down
  const ok = (u) => !u.dead && !u.gone && !u.rout, say = (t, s) => SG.msg && SG.msg(t, s || 1.8), snd = (n) => SG.sfx && SG.sfx(n), sparks = (x, y, z, c, b) => SG.spark && SG.spark(x, y, z, c, b);
  const hole = (x, z) => holes.find((h) => Math.abs(x - h.x) < h.w);
  const near = (list, x) => { let b = null; for (const v of list) if (!b || Math.abs((v.x === undefined ? v : v.x) - x) < Math.abs((b.x === undefined ? b : b.x) - x)) b = v; return b; };
  const ladPos = (k, push) => { const y = WH * k, z = FOOT + 0.34 - y * Math.tan(LEAN - (push || 0) * 0.3), e = Math.max(0, (k - 0.88) / 0.12); return [y, z + (TOP - z) * e * e]; }; // height and z at a share of the way up: on the rungs, then over the top
  function dropOff(L, why) { L.st = "fallen"; L.t = 0; L.push = 0; L.falls++; for (const u of L.on.slice()) { const k = u.climb ? u.climb.k || 0 : 0; u.climb = null; u.onWall = false; u.z = FOOT + 1.4 + Math.random(); u.x += (Math.random() - 0.5) * 2; u.stag = u.hero ? 0 : 0.9; u.kx = 0; u.kz = 2; if (SG.hurt) SG.hurt(u, u.hero ? 1 : (u.hpm || 1) * (0.25 + k * 0.75), u._pusher || null, "fall"); if (u.hero) { u.downT = -1; say("The ladder goes over!", 2.4); } } L.on.length = 0; snd("hit"); for (let i = 0; i < 4; i++) sparks(L.x + (Math.random() - 0.5) * 2, 0.6, FOOT + 3 + Math.random() * 4, 0xc8a878, true); }

  const SG = {
    parts: info.camp ? { lad: ladders[0].g, twr: towers[0].g, ram: rg, cat: cats[0].g, glows } : null, // the siege camp (camp3d.js) copies these
    wallZ, innerZ, wallW: (X1 - X0) - 10, WH, front: wallZ + 40,
    get breached() { return breached; }, get wallTaken() { return wallTaken; },
    height: (x, z, h) => h,
    yAt(x, z, u) { if (u && u.onWall) return WH + 0.05; const h = hole(x, z); if (h && h.rub) return Math.max(H0(x, z) * 0.35, 1.45 * Math.max(0, 1 - Math.abs(z - wallZ) / 5)); return H0(x, z) * 0.35; },
    inBand: (z) => z > IN - 0.35 && z < OUT + 1.0,
    canStand(x, z, u) {
      if (u && u.onWall) { if (secs.some((s) => s.down && Math.abs(x - s.ox) < 3.6)) return false; return Math.abs(z - wallZ) < 1.25 && x > X0 + 3.4 && x < X1 - 3.4; }
      if (SG.inBand(z)) return !!hole(x, z); if (z < IN && (x < X0 || x > X1)) return false;
      for (const t of towers) if (Math.abs(x - t.x) < 2.3 && Math.abs(z - t.z) < 2.0) return false; return true; },
    // a move the wall refuses slides along it instead of stopping dead; near an opening it funnels in
    slide(u, nx, nz) {
      if (SG.canStand(nx, nz, u)) return [nx, nz];
      const h = !u.onWall && Math.abs(u.z - wallZ) < TH / 2 + 3.4 && holes.find((q) => Math.abs(u.x - q.x) < q.w + 3.5);
      if (h) { const step = Math.hypot(nx - u.x, nz - u.z), o = h.x - u.x, tx = u.x + Math.sign(o) * Math.min(Math.abs(o), step); if (SG.canStand(tx, nz, u)) return [tx, nz]; if (SG.canStand(tx, u.z, u)) return [tx, u.z]; }
      if (SG.canStand(nx, u.z, u)) return [nx, u.z]; if (SG.canStand(u.x, nz, u)) return [u.x, nz]; return null; },
    blocks(a) { if (a.y > 0 && a.y < 2.1 && a.side === (defendP ? "p" : "e")) for (const m of mant) if (Math.abs(a.x - m[0]) < 1.6 && Math.abs(a.z - m[1]) < 0.35) return true; if (a.z > IN && a.z < OUT + 0.3 && a.y < WH + 0.3 && a.y > 0 && a.x > X0 && a.x < X1) { const h = hole(a.x, a.z); return !(h && a.y < 4.6); } if (a.y < WH + 1.6) for (const t of towers) if (Math.abs(a.x - t.x) < 2.0 && Math.abs(a.z - t.z) < 1.8) return true; return false; },

    // ---------- climbing ----------
    climb(u, dt) {
      const c = u.climb; if (!c) return;
      if (!c.L) { c.t += dt; const k = Math.min(1, c.t / c.T); u.x = c.x0 + (c.x1 - c.x0) * k; u.y = c.y0 + (c.y1 - c.y0) * k; u.z = c.z0 + (c.z1 - c.z0) * k; u.yaw = c.yaw; if (k >= 1) { u.onWall = c.end === "wall"; u.climb = null; } return; }
      // a ladder: the hero climbs with the stick, the men climb at their own pace; nobody passes the man above
      const L = c.L; let v = u.hero ? (SG.heroIn ? SG.heroIn.fwd * (SG.heroIn.run ? 1.5 : 1.0) : 0)   : 0.86 * (u.climbK || (u.climbK = 0.85 + Math.random() * 0.3)); if (u.hero && SG.heroIn && SG.heroIn.block) v *= 0.45; if (c.slow > 0) { c.slow -= dt; v *= 0.2; }
      let cap = 1.02; for (const o of L.on) if (o !== u && o.climb && o.climb.k > c.k) cap = Math.min(cap, o.climb.k - 0.15);
      const guard = topGuard(L, u); if (guard) cap = Math.min(cap, 0.87); c.k = Math.max(0, Math.min(Math.max(c.k, 0) + (v / WH) * dt, Math.max(cap, 0.02))); if (v > 0 && cap < c.k) c.k = Math.max(0, cap);
      const p = ladPos(c.k, L.push); u.x += (L.x - u.x) * Math.min(1, dt * 8); u.y = p[0]; u.z = p[1]; u.yaw = Math.PI;
      if (guard && c.k > 0.8 && !u.hero) { c.f = (c.f || 0.6) - dt; if (c.f <= 0) { c.f = 0.9 + Math.random() * 0.4; u.atk = 1; if (Math.random() < 0.5) SG.hurt(guard, (u.w || 1) * 0.8, u); else { guard.atk = 1; SG.hurt(u, (guard.w || 1) * 0.8, guard); } } }
      if (guard && u.hero && c.k > 0.8) { c.f = (c.f === undefined ? 1.1 : c.f) - dt; if (!c.told) { c.told = 1; say("A man at the top! Strike him off or you won't get over."); } if (c.f <= 0) { c.f = 1.3 + Math.random() * 0.5; guard.atk = 1; SG.hurt(u, guard.w || 1, guard); } }
      if (c.k >= 0.995 && !guard) { L.on.splice(L.on.indexOf(u), 1); u.climb = null; u.onWall = true; u.z = wallZ + 0.9; u.y = WH; if (u.hero) { u.downT = -0.8; say("You're over the wall."); snd("horn"); } }
      else if (c.k <= 0 && u.hero && v < 0) { L.on.splice(L.on.indexOf(u), 1); u.climb = null; u.z = FOOT + 1.0; } },
    startClimb(u, x0, z0, x1, z1, up, T) { u.climb = { x0, z0, x1, z1, y0: up ? 0 : WH, y1: up ? WH + 0.05 : 0, t: 0, T, end: up ? "wall" : "ground", yaw: Math.atan2(x1 - x0, z1 - z0) }; },
    mount(u, L) { u.climb = { L, k: 0 }; L.on.push(u); L.next = 2.0; },
    // true when the unit has somewhere to be other than straight at its foe (sets u.rx, u.rz)
    route(u, foe, ord) {
      if (u.climb) return false; const att = u.side === attacker, J = u.job;
      if (att && J && !u.onWall) { const o = J.o; if (J.k === "ram" && !breached) { u.rx = ram.x + J.off; u.rz = ram.z + 3.4 + (J.row || 0); return true; } if (J.k === "lad" && (o.st === "carry" || o.st === "raise")) { u.rx = o.x + J.off * 0.7; u.rz = Math.max(FOOT + 0.9, o.z + (J.row ? 2.2 : -1.6)); return true; } if (J.k === "twr" && o.st === "roll") { u.rx = o.x + J.off * 1.1; u.rz = o.z + 2.7; return true; } }
      if (!foe) return false; const beyond = att && (foe.onWall || foe.z < IN);
      if (u.cls === "arch") { if (u.onWall && ord !== "charge") return false; if (!u.onWall && !att) return false; if (att && !u.onWall && ord !== "charge") return false; }
      if (u.onWall) { if (!foe.onWall && foe.z < wallZ && (!att || wallTaken || ord === "charge")) { const sx = near(stairs, u.x); if (Math.abs(u.x - sx) < 0.9) { SG.startClimb(u, sx, wallZ - 0.9, sx, ST, false, 3.2); return false; } u.rx = sx; u.rz = wallZ; return true; } return false; }
      if (att && beyond && !u.hero) {
        if (holes.length) { const h = near(holes, u.x); if (u.z > IN - 0.5) { u.rx = Math.abs(u.x - h.x) > h.w - 0.7 ? h.x : u.x; u.rz = u.z > OUT + 2.2 && Math.abs(u.x - h.x) > h.w - 0.7 ? OUT + 2.4 : IN - 3; return true; } if (!foe.onWall) return false; }
        if (ord !== "charge" && ord !== "advance" && u.side === "p") return false;
        const T9 = towers.filter((t) => t.st === "up"), Lu = ladders.filter((l) => l.st === "up" && l.on.length < 5), way = near(T9.concat(Lu, Lu.length + T9.length ? [] : ladders.filter((l) => l.st !== "broken")), u.x); if (!way) { u.rx = u.x; u.rz = OUT + 12; return true; }
        if (way.dockZ) { if (Math.hypot(u.x - way.x, u.z - (way.z + 2.7)) < 1.1) { if (way.next <= 0) { way.next = 0.75; SG.startClimb(u, way.x, way.z + 2.2, way.x, wallZ + 0.6, true, 5.2); u.climb.cover = 1; return false; } u.rx = u.x; u.rz = u.z; return true; } u.rx = way.x; u.rz = way.z + 2.7; return true; }
        if (way.st === "up" && Math.hypot(u.x - way.x, u.z - FOOT) < 1.2) { if (way.next <= 0) { SG.mount(u, way); return false; } u.rx = u.x; u.rz = u.z; return true; } u.rx = way.x + ((u.id || 0) % 3 - 1) * (way.st === "up" ? 0.3 : 2); u.rz = way.st === "up" ? FOOT + 0.3 : FOOT + 9 + (u.id || 0) % 4; return true; }
      // defenders below climb to the walk to meet men coming over it
      if (!att && !u.onWall && foe.onWall && u.cls !== "arch") { const sx = near(stairs, u.x); if (Math.hypot(u.x - sx, u.z - ST) < 1.1) { SG.startClimb(u, sx, ST, sx, wallZ - 0.8, true, 3.2); return false; } u.rx = sx; u.rz = ST; return true; }
      return false; },
    // the hero takes a ladder, a siege tower or the stairs by walking into the foot of it
    heroClimb(h, mv) {
      if (h.climb || h.onWall) return; const mz = mv ? mv.z : 0;
      if (mz < -0.3) { for (const L of ladders) if (L.st === "up" && Math.abs(h.x - L.x) < 1.1 && Math.abs(h.z - FOOT) < 1.2) { SG.mount(h, L); say("Push forward to climb. Block to shrug off the stones.", 2.4); return; } for (const t of towers) if (t.st === "up" && Math.abs(h.x - t.x) < 1.6 && Math.abs(h.z - (t.z + 2.4)) < 0.9) { SG.startClimb(h, h.x, h.z, t.x, wallZ + 0.6, true, 4.2); return; } }
      if (mz > 0.3) for (const sx of stairs) if (Math.abs(h.x - sx) < 1.4 && Math.abs(h.z - ST) < 1.3) { SG.startClimb(h, h.x, h.z, sx, wallZ - 0.8, true, 2.6); return; } },
    // off the walk: the stairs or a ladder. There is no jumping down eight metres
    heroDown(h, dir) {
      if (!h.onWall || h.climb) return; if (dir < 0) { const sx = near(stairs, h.x); if (Math.abs(h.x - sx) < 1.8) SG.startClimb(h, sx, wallZ - 0.9, sx, ST, false, 2.4); else if (!h.tipT || performance.now() - h.tipT > 5000) { h.tipT = performance.now(); say("Too high to jump. The stairs are " + (sx > h.x ? "east" : "west") + " along the wall."); } return; }
      const L = near(ladders.filter((l) => l.st === "up"), h.x); if (attacker === "p" && L && Math.abs(h.x - L.x) < 1.2) { L.on.push(h); h.climb = { L, k: 0.9 }; h.onWall = false; } },
    // E / Use on the wall: shove a ladder off, or tip the oil on the ram
    use(h) { if (!h.onWall || attacker === "p") return false; const L = near(ladders.filter((l) => l.st === "up"), h.x); if (L && Math.abs(L.x - h.x) < 1.7) { L.push += 0.3; h.atk = 1; snd("hit"); if (L.push < 1) say("Heave!", 0.7); return true; } if (Math.abs(h.x) < 7 && oilT < 14 && ram.z < OUT + 9) { oilT = 0; return true; } return false; },
    useLabel(h) { if (!h || !h.onWall || attacker === "p") return ""; const L = near(ladders.filter((l) => l.st === "up"), h.x); if (L && Math.abs(L.x - h.x) < 1.7) return "Push the ladder"; return Math.abs(h.x) < 7 && ram.z < OUT + 9 && !breached ? "Tip the oil" : ""; },

    tick(dt) {
      const U = SG.units; if (!U) return; frame++; const A = [], D = []; for (const u of U) if (ok(u)) (u.side === attacker ? A : D).push(u); const Dw = D.filter((u) => u.onWall);
      // crews: every engine keeps its hands full while there are men to give it
      jobT -= dt; if (jobT <= 0) { jobT = 2; for (const u of U) if (u.job && !ok(u)) u.job = null; const inf = A.filter((u) => u.cls === "inf" && !u.hero && !u.kael && !u.onWall && !u.climb && !u.job); const fill = (k, o, n, x, z) => { let have = 0; for (const u of A) if (u.job && u.job.o === o) have++; while (have < n && inf.length) { inf.sort((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z)); const u = inf.pop(); u.job = { k, o, off: ((have % 2) - 0.5) * 2 * (k === "ram" ? 0.7 : 0.9), row: have > 1 ? 1 : 0 }; have++; } };
        if (!breached) fill("ram", ram, 4, ram.x, ram.z); for (const L of ladders) if (L.st === "carry" || L.st === "raise") fill("lad", L, 3, L.x, L.z); for (const t of towers) if (t.st === "roll") fill("twr", t, 4, t.x, t.z); for (const u of A) if (u.job && ((u.job.k === "lad" && u.job.o.st !== "carry" && u.job.o.st !== "raise") || (u.job.k === "twr" && u.job.o.st !== "roll") || (u.job.k === "ram" && breached))) u.job = null; }
      const crew = (o, x, z, r) => { let n = 0; for (const u of A) if ((u.job && u.job.o === o || u.hero) && Math.hypot(u.x - x, u.z - z) < r) n++; return n; };
      // ladders
      for (const L of ladders) {
        L.next -= dt; L.on = L.on.filter((u) => u.climb && u.climb.L === L && !u.dead);
        if (L.st === "carry") { const n = crew(L, L.x, L.z, 4.2); if (n >= 2) L.z -= Math.min(1, n / 3) * 1.5 * dt; if (L.z <= FOOT + 0.5) { L.z = FOOT; L.st = "raise"; L.t = 0; } L.g.position.set(L.x, 1.1, L.z + 4); L.g.rotation.x = -Math.PI / 2; }
        else if (L.st === "raise") { if (crew(L, L.x, FOOT + 1.5, 5) >= 1) L.t += dt / 4.5; const k = Math.min(1, L.t), e = k * k * (3 - 2 * k); L.g.position.set(L.x, 0, FOOT); L.g.rotation.x = -(Math.PI / 2) * (1 - e) - LEAN * 0 + (-0.0) + e * -LEAN; if (k >= 1) { L.st = "up"; L.rock = 2 + Math.random() * 2; snd("hit"); if (attacker === "e") say("A ladder goes up " + (L.x < -15 ? "on the far left" : L.x > 15 ? "on the far right" : "by the gate") + "!"); } }
        else if (L.st === "up") {
          // men at the top shove; every climber's weight holds it, and nobody can shove with an attacker beside him
          let sh = 0, mine = 0; for (const u of Dw) if (Math.abs(u.x - L.x) < 1.7) { if (!u.hero) sh++; L.who = u; } for (const u of A) if (u.onWall && Math.abs(u.x - L.x) < 2.6) mine++; const top = L.on.some((u) => u.climb.k > 0.8);
          if (sh && !mine) L.push += dt * Math.min(3, sh) * (top ? 0.03 : 0.085) / (1 + 0.45 * L.on.length); else if (L.push > 0) L.push = Math.max(0, L.push - dt * 0.12);
          if (L.push > 0.55 && L.on.some((u) => u.hero) && !L.warn) { L.warn = 1; say("They're pushing the ladder! Climb!", 1.6); } if (L.push < 0.3) L.warn = 0;
          L.g.position.set(L.x, 0, FOOT); L.g.rotation.x = -LEAN + L.push * 0.3 + (L.push > 0.1 ? Math.sin(frame * 0.5) * 0.012 : 0); if (L.push >= 1) dropOff(L);
          L.rock -= dt; if (L.rock <= 0 && sh && L.on.length) { L.rock = 2.6 + Math.random() * 2.4; const v = L.on.reduce((a, b) => (a.climb.k > b.climb.k ? a : b)); if (v.hero) say("Stones! Block!", 0.9); throwRock(L.x, WH + 1.4, TOP + 0.9, 0, 0.5, 0.55, 1, (x, y, z) => { for (const u of L.on) if (Math.abs(u.y + 1.4 - y) < 0.9) { if (u.hero && SG.heroIn && SG.heroIn.block) { sparks(x, y, z, 0xfff0c0); u.climb.slow = 0.4; return true; } SG.hurt(u, u.hero ? 1 : (u.hpm || 1) * 0.55, L.who, "rock"); if (u.climb) { u.climb.slow = 0.9; u.climb.k = Math.max(0, u.climb.k - 0.06); } return true; } return false; }); } else if (L.rock <= 0) L.rock = 1.2; }
        else if (L.st === "fallen") { L.t += dt; L.g.rotation.x = Math.min(Math.PI / 2, -LEAN + 0.3 + L.t * L.t * 2.4); L.g.position.y = 0.08; if (L.t > 9) { if (L.falls >= 6) L.st = "broken"; else { L.st = "raise"; L.t = 0; jobT = 0; } } } }
      // siege towers
      for (const t of towers) { t.next -= dt; if (t.st === "roll") { const n = crew(t, t.x, t.z + 2.6, 2.6); if (n >= 2) t.z -= 0.62 * dt * Math.min(1.25, n / 4 + 0.25); if (t.z <= t.dockZ) { t.z = t.dockZ; t.st = "drop"; t.t = 0; snd("horn"); say(attacker === "p" ? "The tower is at the wall. Send them up!" : "Their tower is at the wall!", 2.6); } } else if (t.st === "drop") { t.t += dt / 1.6; t.br.rotation.x = -Math.min(1, t.t * t.t) * Math.PI / 2; if (t.t >= 1) { t.st = "up"; sparks(t.x, WH + 0.5, OUT, 0xd8c8a8, true); } } t.g.position.set(t.x, 0, t.z); }
      // the ram, and the oil over it
      ram.crew = crew(ram, ram.x, ram.z + 3.4, 2.6); if (!breached) { if (ram.z > OUT + 4.0) { if (ram.crew >= 2) ram.z -= 0.85 * dt * Math.min(1, ram.crew / 3); } else if (ram.crew >= 1) { ram.hit -= dt; ram.swing += dt * 3.2; if (ram.hit <= 0) { ram.hit = 2.3; const was = gateHP; gateHP -= (goodRam ? 7 : 4) * Math.min(1.5, ram.crew / 2.6); SG.onHit && SG.onHit(); leaves.forEach((l, i) => { l.rotation.y = (i ? 1 : -1) * 0.05; }); if (was > 70 && gateHP <= 70) { say("The oak is through. The portcullis is behind it.", 2.6); leaves.forEach((l, i) => { l.userData.open = 1; }); } if (gateHP <= 0) { breached = true; holes.push({ x: 0, w: GATE - 0.4 }); SG.onBreach && SG.onBreach(); } } } } else { breachT += dt; port.rotation.x = Math.max(-1.5, port.rotation.x - dt * 2.4); if (port.rotation.x <= -1.5) port.position.y = -0.1; }
      leaves.forEach((l, i) => { const w = l.userData.open ? (i ? 1 : -1) * 1.45 : 0; l.rotation.y += (w - l.rotation.y) * Math.min(1, dt * 3); }); rg.position.set(ram.x, 0, breached ? Math.min(ram.z + breachT * 1.2, OUT + 14) : ram.z); ram.log.position.z = Math.sin(ram.swing) * 0.7; ram.cap.position.z = -3.1 + Math.sin(ram.swing) * 0.7;
      const gm = Dw.filter((u) => Math.abs(u.x) < 7).length; if (ram.z < OUT + 6 && !breached) oilT -= dt * (gm ? 1 : 0); if (oilT <= 0) { oilT = 15; oilOn = 1.3; let n = goodRam ? 1 : 2; if (attacker === "p") say("Oil!", 1); for (const u of A) if (n && Math.hypot(u.x - ram.x, u.z - (ram.z + 2.2)) < 3) { if (u.hero && Math.random() < 0.5) continue; n--; const uu = u, by = Dw[0] || null; SG.later && SG.later(0.45, () => { if (ok(uu)) SG.hurt(uu, uu.hero ? 1.4 : (uu.hpm || 1) * 0.75, by, "oil"); }); } } if (oilOn > 0) { oilOn -= dt; oil.visible = true; oil.scale.x = oil.scale.z = 0.5 + Math.random() * 0.5; if (frame % 3 === 0) sparks((Math.random() - 0.5) * 3, 0.5, OUT + 1.5 + Math.random() * 2, 0xff9a40, true); } else oil.visible = false;
      // bolt-throwers on the two drum towers
      balT -= dt; if (balT <= 0 && A.length && SG.shoot) { balT = 5 + Math.random() * 3; const s = Math.random() < 0.5 ? -20 : 20, tg = A[Math.floor(Math.random() * A.length)]; if (tg && !tg.climb) SG.shoot({ x: s, y: WH + 3, z: wallZ + 1.6, side: attacker === "p" ? "e" : "p", w: 1 }, tg.x, tg.y || 0, tg.z, (tg.w || 1) * 1.6); }
      // catapults: a stone every few seconds until a stretch gives way
      for (const c of cats) { c.cd -= dt; c.arm.rotation.x += ((c.cd > 6.4 ? -1.5 : 0) - c.arm.rotation.x) * Math.min(1, dt * (c.cd > 6.4 ? 14 : 1.6)); if (c.cd <= 0) { c.cd = 7.4; const s = secs.filter((q) => !q.down && !(nT && Math.abs(q.cx - 13) < 2) && !(nT > 1 && Math.abs(q.cx + 13) < 2)).sort((a, b) => a.hp - b.hp || Math.abs(a.cx - c.x) - Math.abs(b.cx - c.x))[0]; if (!s || holes.some((h) => h.rub)) continue; const tx = s.cx + (Math.random() - 0.5) * 4, ty = 3 + Math.random() * 5, T = 2.3, dz = OUT - (c.z - 2); throwRock(c.x, 3.4, c.z - 2, (tx - c.x) / T, (ty - 3.4 + 0.5 * 9.8 * T * T) / T, dz / T, 1.9, (x, y, z) => { if (z > OUT + 0.4) return false; s.hp -= 4 + Math.random() * 2.5; for (let i = 0; i < 5; i++) sparks(x + (Math.random() - 0.5) * 2, y + (Math.random() - 0.5) * 2, OUT + 0.6, 0xd0c0a8, true); snd("hit"); SG.shake && SG.shake(0.12); if (y > WH - 2) for (const u of Dw) if (Math.abs(u.x - x) < 1.4) SG.hurt(u, (u.hpm || 1) * 0.9, null, "rock"); if (s.hp <= 0 && !s.down) { s.down = true; s.g.visible = false; s.rub.position.set(s.ox, 0, wallZ); s.rub.visible = true; // the stretch: the two ends stay standing as stumps
              for (const q of [s.a, s.b]) { const w = Math.abs(s.ox - q) - 3.7; if (w > 0.3) { const m9 = mesh(kit.g.box, mStone, q + Math.sign(s.ox - q) * w / 2, WH / 2, wallZ, w, WH, TH, scene); m9.material = kit.mat(sc, { roughness: 0.95 }); } } holes.push({ x: s.ox, w: 3.2, rub: 1 }); for (const u of U) if (u.onWall && ok(u) && Math.abs(u.x - s.ox) < 3.8) { u.onWall = false; SG.hurt(u, (u.hpm || 1) * 2, null, "fall"); } for (const L of ladders) if (Math.abs(L.x - s.ox) < 4.4) { if (L.st === "up") dropOff(L); L.st = "broken"; L.g.visible = false; } say("The wall is down! Through the breach!", 3); snd("horn"); SG.shake && SG.shake(0.35); for (let i = 0; i < 16; i++) sparks(s.ox + (Math.random() - 0.5) * 8, Math.random() * 6, wallZ + (Math.random() - 0.5) * 6, 0xcabba0, true); } return true; }); } }
      for (const r of rocks) { if (!r.on) continue; r.vy -= 9.8 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; r.m.position.set(r.x, r.y, r.z); r.m.rotation.x += dt * 5; r.m.rotation.y += dt * 3; if ((r.fn && r.fn(r.x, r.y, r.z)) || r.y < 0.2) { r.on = false; r.m.visible = false; } }
      for (const f of glows) f.scale.y = 0.85 + Math.random() * 0.4;
      // the wall walk is taken when the attackers stand on it and nobody disputes it
      let aOn = 0; for (const u of A) if (u.onWall) aOn++; if (aOn >= 6 && Dw.length === 0 && (aOn > D.length || D.length < 6)) wallT += dt; else wallT = Math.max(0, wallT - dt * 0.5); if (wallT > 9) wallTaken = true;
      if (holes.length) { if (!breached) breachT += dt; let n = 0, d9 = 0; for (const u of A) if (!u.onWall && u.z < IN - 1.5) n++; for (const u of D) if (!u.onWall) d9++; if (n >= 6 && n > d9 * 1.6) inT += dt; else inT = Math.max(0, inT - dt * 0.5); } },
    outcome() { if (!((holes.length && inT > 6) || wallTaken)) return null; return attacker === "p" ? "win" : "lose"; },
    state: () => ({ gate: Math.max(0, Math.round(gateHP / 1.7)), breached, holes: holes.length, wallTaken, ramDist: Math.max(0, ram.z - OUT - 4), onWall: SG.units ? SG.units.filter((u) => u.onWall && ok(u)).length : 0, ladders: ladders.map((l) => l.st + ":" + l.on.length + ":" + l.falls), towers: towers.map((t) => t.st + ":" + t.z.toFixed(0)), secs: secs.map((s) => Math.round(s.hp)), attacker, inside: inT }),
    _ram: ram, _lad: ladders, _twr: towers
  };
  // a defender standing over the ladder's head
  function topGuard(L, u) { for (const o of SG.units) if (o.side !== u.side && ok(o) && o.onWall && Math.abs(o.x - L.x) < 1.15) return o; return null; }
  return SG;
}
