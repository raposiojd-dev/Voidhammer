// Rigged, animated people for the third-person scenes, with realistic proportions.
// Bodies and clips: Quaternius (quaternius.com) CC0 characters: Adventurer, Monarch (body only) and Hooded Adventurer,
// merged by assets/people/build-people.mjs into one file: three bodies on one shared 62-bone rig and one clip set.
// Each body is a single draw call; its parts index a 4 x 4 colour palette, so every look (Realm cloth, banner colours,
// skin, hair, metal) is a recoloured 4 x 4 texture. Helmets, swords, spears and shields are small built meshes on the bones.
import * as THREE from "./three.module.min.js";
import { GLTFLoader } from "./lib/GLTFLoader.js";
import { clone as skClone } from "./lib/SkeletonUtils.js";
import { mergeGeometries } from "./lib/BufferGeometryUtils.js";
import { gearHelm, dress, tickCloak, skull, band, HELMED, hoodPiece, accent, gearStyle, gearSkin } from "./outfit.js";
import { heads, loadHeads, buildHead, STYLES } from "./head.js";
import { readBody, body } from "./folk.js";
import { makeStance, makeBow } from "./stance.js";
import { real, loadReal, dressReal, armGeo, armMat, hasPlate, realHelm } from "./real.js";

// palette cells: 0 skin, 1 hair, 2 eyes, 3 eye-white, 4 cloth, 5 cloth2, 6 legs, 7 legs2, 8 boots, 9 metal, 10 dark metal,
// 11 leather, 12 trim (buttons, buckles), 13 spare, 14 soles, 15 hood and cloak
const DEF = {
  man: [0xb99b78, 0x432d1b, 0x30251e, 0xb3b3b3, 0x403b26, 0x504b34, 0x534830, 0x695a3c, 0x252525, 0x595b5a, 0x484948, 0x453a33, 0x816835, 0, 0x3b3b3b, 0x34322f],
  soldier: [0xb99b78, 0x432d1b, 0x30251e, 0xb3b3b3, 0x3b4250, 0x8c876f, 0x534830, 0x695a3c, 0x252525, 0x6a6c6b, 0x484948, 0x453a33, 0x816835, 0, 0x3b3b3b, 0x34322f],
  woman: [0xcdac85, 0x352921, 0x30251e, 0xb3b3b3, 0x6e4729, 0x504b34, 0x534830, 0x695a3c, 0x252525, 0x737373, 0x505150, 0x4b321e, 0xae864a, 0, 0x3b3b3b, 0x34322f]
};
const SLOT0 = { skin: [0], hair: [1], cloth: [4], cloth2: [5], legs: [6, 7], boots: [8], metal: [9], dark: [10], leather: [11], trim: [12], hood: [15] };
// the hooded woman's parts sit in other cells: eyes and brows 1, hair 3, hood and sleeves 11 (leather), dark under-layers 15
const SLOTS = { man: SLOT0, soldier: SLOT0, woman: Object.assign({}, SLOT0, { hood: [], hair: [3], cloth2: [15] }) };
const MESH = { man: "Man", soldier: "Soldier", woman: "Woman" };
const BONE = { hand: "WristR", handL: "WristL", head: "Head", armL: "UpperArmL", foreL: "LowerArmL" };

let loading = null, LIB = null;
export function loadChars() {
  if (loading) return loading;
  const url = new URL("./assets/people/people.glb", import.meta.url).href;
  loading = Promise.all([new GLTFLoader().loadAsync(url), loadHeads(), loadReal(localStorage.getItem("vh3d-gfx") === "low")]).then(([g]) => {
    const clips = {}; g.animations.forEach((c) => { clips[c.name] = c; });
    g.scene.traverse((m) => { if (!m.isSkinnedMesh) return; smooth(m.geometry, m.name === MESH.woman ? 3 : 1); if (m.name !== MESH.woman) shorn[m.name] = shear(m.geometry); });
    try { g.scene.traverse((m) => { if (m.isSkinnedMesh) readBody(m, g.scene); }); } catch (e) { console.warn("folk", e); }
    try { forgeSwings(g.scene, clips); } catch (e) { console.warn("swings", e); }
    LIB = { clips, root: g.scene };
    return LIB;
  });
  return loading;
}
// The pack has one sword stroke. The other two are built here on the same skeleton: a flat cut from the right, and an overhead
// chop. Each key says where the upper arm, the forearm and the blade point (x: the fighter's left, y: up, z: ahead).
const SWINGS = {
  Swing_Side: [
    [0.09, -40, 0, [-0.85, -0.1, 0.05], [-0.8, 0.4, -0.35], [-0.35, 0.45, -0.8]],
    [0.15, -14, 5, [-0.65, -0.15, 0.75], [-0.6, 0.05, 0.8], [-0.95, 0.1, 0.3]],
    [0.2, 12, 9, [-0.2, -0.2, 0.95], [0, 0, 1], [-0.1, 0, 1]],
    [0.27, 38, 9, [0.3, -0.3, 0.9], [0.75, 0, 0.65], [0.95, 0, 0.3]],
    [0.4, 44, 6, [0.42, -0.4, 0.8], [0.92, -0.1, 0.35], [0.85, -0.1, -0.45]]],
  Swing_Down: [
    [0.1, -8, -14, [-0.4, 0.85, 0.2], [-0.05, 0.8, -0.55], [0.1, 0.1, -1]],
    [0.155, -2, 4, [-0.3, 0.6, 0.75], [-0.05, 0.75, 0.65], [0.05, 0.95, 0.2]],
    [0.2, 6, 18, [-0.2, -0.05, 1], [0.05, -0.1, 1], [0.03, 0.1, 1]],
    [0.26, 10, 30, [-0.12, -0.6, 0.8], [0.12, -0.55, 0.85], [0.08, -0.7, 0.7]],
    [0.4, 10, 26, [-0.12, -0.7, 0.7], [0.15, -0.6, 0.8], [0.08, -0.8, 0.55]]]
};
function forgeSwings(scene, clips) {
  const idle = clips.Idle_Sword, o = skClone(scene), mx = new THREE.AnimationMixer(o); mx.clipAction(idle).play(); mx.update(0); o.updateMatrixWorld(true);
  const bones = []; o.traverse((b) => { if (b.isBone) bones.push([b, b.quaternion.clone()]); });
  const B = (n) => o.getObjectByName(n), torso = [B("Abdomen"), B("Torso"), B("Chest")], up = B("UpperArmR"), fore = B("LowerArmR"), hand = B("WristR"), moved = torso.concat(up, fore, hand);
  const V = (a) => new THREE.Vector3(a[0], a[1], a[2]).normalize(), W = (b) => b.getWorldQuaternion(new THREE.Quaternion());
  const turn = (b, q) => { const p = W(b.parent); b.quaternion.premultiply(p.clone().invert().multiply(q).multiply(p)); b.updateMatrixWorld(true); }; // turn a bone by a rotation given in the body's own space
  const aim = (b, d) => turn(b, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0).applyQuaternion(W(b)), d));
  for (const name in SWINGS) {
    const T = [0], K = new Map(moved.map((b) => [b, b.quaternion.toArray()]));
    for (const [t, yaw, lean, u, f, bl] of SWINGS[name]) {
      bones.forEach((z) => z[0].quaternion.copy(z[1])); o.updateMatrixWorld(true);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(lean / 3 * Math.PI / 180, yaw / 3 * Math.PI / 180, 0, "YXZ")); torso.forEach((b) => turn(b, q));
      aim(up, V(u)); aim(fore, V(f)); const X = V(bl).negate(), Y = V(f); Y.addScaledVector(X, -Y.dot(X)).normalize(); const Z = new THREE.Vector3().crossVectors(X, Y);
      hand.quaternion.copy(W(hand.parent).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z))));
      T.push(t); K.forEach((a, b) => a.push(...b.quaternion.toArray()));
    }
    bones.forEach((z) => z[0].quaternion.copy(z[1])); T.push(0.62); K.forEach((a, b) => a.push(...b.quaternion.toArray()));
    const named = {}; moved.forEach((b) => { named[b.name + ".quaternion"] = b; });
    clips[name] = new THREE.AnimationClip(name, 0.62, idle.tracks.map((k) => { const n = k.getValueSize(), b = named[k.name]; return b ? new THREE.QuaternionKeyframeTrack(k.name, T, K.get(b)) : new k.constructor(k.name, [0], Array.from(k.values.slice(0, n))); }).concat(moved.filter((b) => !idle.tracks.some((k) => k.name === b.name + ".quaternion")).map((b) => new THREE.QuaternionKeyframeTrack(b.name + ".quaternion", T, K.get(b))))); // some bones the idle never moves
  }
}
// under a helm the hair is pressed flat, so the helm can fit the head instead of sitting on it like a pot (bind pose: x across, -y the face, z up)
const shorn = {};
function shear(g) { const h = new THREE.BufferGeometry(), P0 = g.attributes.position, F = new Float32Array(P0.count * 3); for (let i = 0; i < P0.count; i++) { F[i * 3] = P0.getX(i); F[i * 3 + 1] = P0.getY(i); F[i * 3 + 2] = P0.getZ(i); } const P = new THREE.BufferAttribute(F, 3); for (const k in g.attributes) h.setAttribute(k, k === "position" ? P : g.attributes[k]); h.setIndex(g.index); for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (z < 0.4 || Math.abs(x) > 0.2) continue; const up = Math.max(0, Math.min(1, (z - 0.51) / 0.04)), sd = y > -0.05 ? Math.max(0, Math.min(1, (z - 0.42) / 0.06)) : 0, k = 1 - Math.max(0.2 * up, 0.15 * sd); x *= k; y = 0.02 + (y - 0.02) * k; if (z > 0.53) z = 0.53 + (z - 0.53) * 0.72; P.setXYZ(i, x, y, z); } return h; }
// the bodies come without normals and were lit facet by facet, which made heads look cut from card. Round them, but keep the edge between colours
function smooth(g, hair) {
  const P = g.attributes.position, U = g.attributes.uv, I = g.index, n = P.count, key = new Map(), id = new Int32Array(n), N = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3(); let sc = 0; g.computeBoundingSphere(); sc = 4000 / (g.boundingSphere.radius || 1);
  for (let i = 0; i < n; i++) { const k = [Math.round(P.getX(i) * sc), Math.round(P.getY(i) * sc), Math.round(P.getZ(i) * sc), Math.floor(U.getX(i) * 4), Math.floor(U.getY(i) * 4)].join(); let q = key.get(k); if (q === undefined) { q = N.length; key.set(k, q); N.push(new THREE.Vector3()); } id[i] = q; }
  for (let i = 0; i < I.count; i += 3) { const q = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; a.fromBufferAttribute(P, q[0]); b.fromBufferAttribute(P, q[1]); c.fromBufferAttribute(P, q[2]); v.copy(b).sub(a).cross(c.sub(a)); q.forEach((j) => N[id[j]].add(v)); }
  // hair is a shell of locks: lit by its own edges it drew pale lines all over the head, so its light follows the round of the skull
  const cell = (i) => Math.floor(U.getX(i) * 4) + 4 * Math.floor(U.getY(i) * 4), mid = new THREE.Vector3(); let hn = 0; for (let i = 0; i < n; i++) if (cell(i) === hair) { mid.add(a.fromBufferAttribute(P, i)); hn++; } mid.multiplyScalar(1 / (hn || 1));
  const A = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.copy(N[id[i]]).normalize(); if (cell(i) === hair) v.multiplyScalar(0.45).add(a.fromBufferAttribute(P, i).sub(mid).normalize()).normalize(); A[i * 3] = v.x; A[i * 3 + 1] = v.y; A[i * 3 + 2] = v.z; } g.setAttribute("normal", new THREE.BufferAttribute(A, 3));
}
export function charsReady() { return !!LIB; }

function paletteCanvas(base, look) {
  const cv = document.createElement("canvas"); cv.width = cv.height = 4; const x = cv.getContext("2d"), cols = DEF[base].slice();
  const SLOT = SLOTS[base];
  for (const k of Object.keys(SLOT)) if (look[k] !== undefined && look[k] !== null) SLOT[k].forEach((i, j) => { cols[i] = j ? new THREE.Color(look[k]).multiplyScalar(0.8).getHex() : new THREE.Color(look[k]).getHex(); });
  cols.forEach((c, i) => { x.fillStyle = "#" + new THREE.Color(c).getHexString(); x.fillRect(i % 4, Math.floor(i / 4), 1, 1); });
  return { cv, key: base + cols.join(",") };
}
function mrCanvas() { // G roughness, B metalness: metal cells shine a little
  const cv = document.createElement("canvas"); cv.width = cv.height = 4; const x = cv.getContext("2d");
  x.fillStyle = "rgb(0,220,0)"; x.fillRect(0, 0, 4, 4); x.fillStyle = "rgb(0,120,70)"; for (const i of [9, 10, 12]) x.fillRect(i % 4, Math.floor(i / 4), 1, 1);
  x.fillStyle = "rgb(0,140,0)"; x.fillRect(2, 0, 2, 1);
  return cv;
}
function tex4(cv, srgb, track) { const t = track(new THREE.CanvasTexture(cv)); t.flipY = false; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }

export function makeCharKit(track) {
  const mats = new Map(); let mr = null; const geos = {};
  function matFor(base, look) {
    const p = paletteCanvas(base, look);
    if (mats.has(p.key)) return mats.get(p.key);
    if (!mr) mr = tex4(mrCanvas(), false, track);
    const m = track(new THREE.MeshStandardMaterial({ map: tex4(p.cv, true, track), roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1 }));
    m.userData.vhEnv = 1; // High: lit by the painted sky too (art.js useSkyEnv)
    m.defines = { VH_RIM: "", VH_BODY: "" }; if (base === "woman") m.defines.VH_WOMAN = ""; // a warm rim so figures read against the ground and sky (art.js)
    mats.set(p.key, m); return m;
  }
  // props are built along simple axes in metres; attach() puts them into bone space
  function geo(kind) {
    if (geos[kind]) return geos[kind];
    const vc = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), cc = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = cc.r; a[i * 3 + 1] = cc.g; a[i * 3 + 2] = cc.b; } g.setAttribute("color", new THREE.BufferAttribute(a, 3)); g.deleteAttribute("uv"); return g; };
    let g;
    if (kind === "sword") g = mergeGeometries([vc(new THREE.BoxGeometry(0.85, 0.05, 0.012).translate(0.52, 0, 0), 0xc8ccd0), vc(new THREE.ConeGeometry(0.025, 0.08, 4).rotateZ(-Math.PI / 2).translate(0.98, 0, 0), 0xc8ccd0), vc(new THREE.BoxGeometry(0.04, 0.2, 0.04).translate(0.09, 0, 0), 0x6a5028), vc(new THREE.BoxGeometry(0.16, 0.035, 0.035).translate(-0.02, 0, 0), 0x3a2a1a), vc(new THREE.SphereGeometry(0.03, 6, 4).translate(-0.12, 0, 0), 0x6a5028)]);
    else if (kind === "spear") g = mergeGeometries([vc(new THREE.CylinderGeometry(0.02, 0.022, 2.4, 6).rotateZ(-Math.PI / 2).translate(0.5, 0, 0), 0x5a3e24), vc(new THREE.ConeGeometry(0.045, 0.28, 5).rotateZ(-Math.PI / 2).translate(1.84, 0, 0), 0xb8bcc0)]);
    else if (kind === "knife") g = mergeGeometries([vc(new THREE.BoxGeometry(0.3, 0.035, 0.01).translate(0.22, 0, 0), 0xb8bcc0), vc(new THREE.BoxGeometry(0.12, 0.035, 0.035).translate(0.02, 0, 0), 0x3a2a1a)]);
    else if (kind === "axe") g = mergeGeometries([vc(new THREE.CylinderGeometry(0.02, 0.02, 0.75, 6).rotateZ(-Math.PI / 2).translate(0.3, 0, 0), 0x5a3e24), vc(new THREE.BoxGeometry(0.16, 0.2, 0.02).translate(0.62, 0.09, 0), 0xa8acb0)]);
    else if (kind === "shield") g = mergeGeometries([vc(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 14).rotateX(Math.PI / 2), 0xffffff), vc(new THREE.CylinderGeometry(0.335, 0.335, 0.03, 14).rotateX(Math.PI / 2).translate(0, 0, -0.012), 0x707478), vc(new THREE.SphereGeometry(0.06, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0, 0.02), 0x9a9ea2)]);
    else if (kind === "helm") g = mergeGeometries([vc(skull({ r: 0.122, h: 0.142, point: 0.6, ridge: 0.014 }).translate(0, 0.024, 0.004), 0xffffff), vc(band(0.125, 0.02, 0, Math.PI * 2).translate(0, 0.032, 0.004), 0xb8b8b8), vc(band(0.121, 0.115, 1.6, Math.PI * 2 - 1.6, { flare: 0.012 }).translate(0, 0.016, 0.004), 0x8a8a8a), vc(new THREE.BoxGeometry(0.018, 0.075, 0.012).translate(0, -0.008, 0.153), 0xb8b8b8)]);
    else if (kind === "spike") g = mergeGeometries([geo("helm").clone(), vc(new THREE.ConeGeometry(0.05, 0.14, 6).translate(0, 0.21, 0), 0xffffff)]);
    else if (kind === "hammer") g = mergeGeometries([vc(new THREE.CylinderGeometry(0.018, 0.022, 0.5, 6).rotateZ(-Math.PI / 2).translate(0.2, 0, 0), 0x6a4a28), vc(new THREE.BoxGeometry(0.12, 0.24, 0.12).translate(0.45, 0, 0), 0x8a8e94)]);
    else if (kind === "straw") g = mergeGeometries([vc(new THREE.LatheGeometry([[0.112, 0.006], [0.16, -0.004], [0.22, -0.018], [0.275, -0.02], [0.305, -0.008], [0.3, -0.016], [0.22, -0.026], [0.112, -0.004]].map((q) => new THREE.Vector2(q[0], q[1])), 32).scale(1, 1, 1.1).translate(0, -0.052, 0.004), 0xd9bd68), vc(skull({ r: 0.129, h: 0.108 }).translate(0, -0.056, 0.006), 0xe2c878), vc(band(0.1315, 0.024, 0, Math.PI * 2).translate(0, -0.028, 0.006), 0x2f6a3a)]);
    else if (kind === "flat") g = mergeGeometries([vc(puff(), 0xffffff), vc(band(0.108, 0.034, 0, Math.PI * 2, { flare: -0.006 }).scale(1, 1, 0.95).translate(0, -0.03, 0.004), 0xd6d0c6)]); // a soft cap, gathered into a band and pulled a little to one side
    else if (kind === "apron") { // cloth: a bib and a skirt that wrap round the body and hang in folds, a tied waistband, neck straps and a pocket
      const sheet = (w0, w1, y0, y1, bend, out, rip, z, x) => { const N = 14, M = 8, P = [], I = []; for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, v = j / M, w = w0 + (w1 - w0) * v; P.push((x || 0) + u * w * (1 - bend * 0.35 * u * u), y0 + (y1 - y0) * v - (v > 0.98 ? Math.abs(u) * -0.012 : 0), (z || 0) - bend * u * u * 0.2 + out * v + rip * v * Math.sin(u * 8.5 + 0.6)); if (j < M && i < N) { const q = j * (N + 1) + i; I.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); } } const s = new THREE.BufferGeometry(); s.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); s.setIndex(I); s.computeVertexNormals(); return s; };
      const strap = (s) => sheet(0.013, 0.012, 0.0, 0.06, 0, -0.07, 0, 0).rotateZ(0.42 * s).translate(0.098 * s, 0.108, -0.03);
      g = mergeGeometries([vc(sheet(0.112, 0.155, 0.118, -0.1, 0.42, 0.0, 0.002, 0), 0xffffff), vc(sheet(0.19, 0.235, -0.09, -0.56, 0.75, 0.035, 0.013, 0.004), 0xf4f4f4), vc(sheet(0.2, 0.2, -0.07, -0.115, 0.8, 0, 0, 0.012), 0xb4a894), vc(sheet(0.055, 0.05, -0.2, -0.3, 0.05, 0, 0, 0.022, 0.07), 0xd8d8d8), vc(strap(1), 0xe0e0e0), vc(strap(-1), 0xe0e0e0)]); }
    else if (kind === "lantern") g = vc(new THREE.BoxGeometry(0.1, 0.14, 0.1), 0xffffff);
    else if (kind === "bow") g = mergeGeometries([vc(new THREE.TorusGeometry(0.62, 0.018, 4, 14, Math.PI * 0.62).rotateZ(-Math.PI * 0.31 - Math.PI / 2).translate(0.62, 0.42, 0).scale(1, 0.5, 1), 0x6a4a28), vc(new THREE.BoxGeometry(0.008, 0.008, 0.008).translate(0.4, 0, 0), 0xe8e0c8)]);
    geos[kind] = track(g); return g;
  }
  const vcMats = new Map();
  function vcMat(hex, metal) { const key = hex + "|" + metal; if (vcMats.has(key)) return vcMats.get(key); const m = track(new THREE.MeshStandardMaterial({ color: hex, vertexColors: true, roughness: metal ? 0.42 : 0.8, metalness: metal ? 0.4 : 0, flatShading: !metal, side: metal ? THREE.DoubleSide : THREE.FrontSide })); if (metal) m.userData.vhEnv = 1; vcMats.set(key, m); return m; }
  // woven things worn on top (aprons, caps, straw hats): smooth, two-sided, with the cloth detail from art.js
  function clothMat(hex) { const key = hex + "|c"; if (vcMats.has(key)) return vcMats.get(key); const m = track(new THREE.MeshStandardMaterial({ color: hex, vertexColors: true, roughness: 0.94, side: THREE.DoubleSide })); m.defines = { VH_KIT: "2.0", VH_UNIT: "1.0" }; vcMats.set(key, m); return m; }
  return { matFor, geo, vcMat, clothMat, track };
}

function puff() { // the crown of a cloth cap: fuller than the head, folded into its band
  const n = 30, m = 9, P = [], I = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const v = j / m, t = i / n * Math.PI * 2, r = j === m ? 0 : (0.108 + 0.026 * Math.sin(Math.min(1, v * 1.7) * Math.PI * 0.62)) * Math.pow(Math.cos(Math.max(0, v - 0.28) / 0.72 * Math.PI / 2), 0.6), f = 1 + 0.028 * Math.sin(t * 11) * (1 - v) * (j ? 1 : 0), cz = Math.cos(t); P.push(Math.sin(t) * r * f + 0.014 * v, -0.032 + 0.1 * Math.sin(v * Math.PI / 2) - 0.02 * v * v * Math.sin(t + 0.6) * (j === m ? 0 : 1), cz * r * f * 1.14 * (cz < 0 ? 1.06 : 1) + 0.004 - 0.01 * v); if (j < m && i < n) { const q = j * (n + 1) + i; I.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// attach a prop to a bone; offsets are metres along the bone's own axes, whatever the rig's unit scale
function attach(bone, mesh, pos, rot) {
  bone.updateWorldMatrix(true, false);
  const s = new THREE.Vector3(); bone.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
  const k = 1 / (s.x || 1);
  mesh.scale.setScalar(k); mesh.position.set(pos[0] * k, pos[1] * k, pos[2] * k);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.castShadow = true; bone.add(mesh); return mesh;
}

// look: { base: "man"|"soldier"|"woman", cloth, cloth2, legs, boots, metal, dark, leather, trim, hood, skin, hair,
//         helm: bool|"spike", weapon: "sword"|"spear"|"knife"|"axe"|null, shieldKind, shield: hex, lantern: hex, scale }
// Weapons are built along +X. In WristR's space the fingers run along +Y and curl towards -Z, and the thumb sits on the -X side,
// so a normal grip (blade out past the thumb, forward and up from the fist) turns the prop half a turn about the finger axis.
// With no turn the blade came out past the little finger: a reverse grip. Bows keep their own frame.
export const PROP = { sword: [[0, 0.085, 0], [0, Math.PI, 0]], shield: [[0, 0.06, 0.07], [0, 0, 0]], helm: [[0, 0.125, 0.008], [0, 0, 0]] };
// a prop held square to the body (aprons, hats), whichever way the bone itself points
function attachUp(bone, mesh, off) {
  bone.updateWorldMatrix(true, false); const s = new THREE.Vector3(), q = new THREE.Quaternion(); bone.matrixWorld.decompose(new THREE.Vector3(), q, s); q.invert(); const k = 1 / (s.x || 1);
  mesh.scale.setScalar(k); mesh.quaternion.copy(q); mesh.position.set(off[0], off[1], off[2]).applyQuaternion(q).multiplyScalar(k); mesh.castShadow = true; bone.add(mesh); return mesh;
}
export function makeChar(ck, look) {
  let base = look.base; if (!MESH[base]) base = base === "knight" ? "soldier" : base === "mage" || base === "hood" ? "woman" : "man";
  const src = LIB.root;
  const o = skClone(src);
  const mat = ck.matFor(base, look);
  const drop = [], face = heads.done ? faceOf(look, base) : null, helmed = look.kit ? (look.gear ? gearHelm(look.gear, look.kit) : HELMED[look.kit]) : look.helm; let made = null;
  let re = null; if (real.on && face) try { const L0 = look.lod !== undefined ? look.lod : look.gear ? 0 : ck.lod === undefined ? 1 : ck.lod, W0 = realWho(look, base, face, helmed); if (!look.gear && !look.kit && base === "soldier" && look.helm && L0 < 2 && hasPlate(W0.fem ? "f" : "m")) { W0.plate = [[["cuirass"], look.metal || 0x8a8e94]]; W0.wear = W0.wear.map((q) => (q === "mailcoat" ? "mailcoat@-0.03" : q)); } re = dressReal(ck, o, W0, L0); } catch (e) { console.warn("real", e); } look.re = re ? 1 : 0;
  if (face && !re) try { const plain = !look.kit && base !== "soldier"; made = body(MESH[base], plain ? (look.apron ? Object.assign({ apron: 1 }, face.wear) : face.wear) : { pads: !!look.kit }); } catch (e) { console.warn("folk", e); }
  if (!re) o.traverse((m) => { if (m.isSkinnedMesh) { if (m.name !== MESH[base]) drop.push(m); else { if (made) m.geometry = made; else if (shorn[m.name] && (look.kit ? (look.gear ? gearHelm(look.gear, look.kit) : HELMED[look.kit]) : look.helm)) m.geometry = shorn[m.name]; m.material = mat; m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; } } });
  drop.forEach((m) => m.parent.remove(m));
  const wrap = new THREE.Group(); wrap.rotation.order = "YXZ";
  o.scale.multiplyScalar((look.scale || 1) * (re ? (re.who.fem ? 0.925 : 0.975) : base === "woman" ? 0.98 : 1.03)); wrap.add(o);
  o.updateMatrixWorld(true);
  const hand = o.getObjectByName(BONE.hand), handL = o.getObjectByName(BONE.handL), head = o.getObjectByName(BONE.head);
  if (face && look.hat) face.style = face.style && STYLES.f.includes(face.style) ? "bun" : "fringe"; // hair lies flat under a hat
  if (made && head && !re) topKnot(ck, head, look, face, helmed);
  const rest = []; if (look.gear) o.traverse((b) => { if (b.isBone) rest.push([b, b.position.clone(), b.quaternion.clone(), b.scale.clone()]); }); const full = {}; if (look.gear) src.traverse((m) => { if (m.isSkinnedMesh) full[m.name] = made || m.geometry; });
  let kit = null; if (look.kit) { try { kit = dress(ck, o, look.kit, look); } catch (e) { console.warn("outfit", e); } }
  let bow9 = null; if (!kit && look.weapon === "bow" && handL) bow9 = attach(handL, makeBow(), PROP.sword[0], null); else if (!kit && re && hand && { sword: 1, knife: 1, axe: 1, hammer: 1, spear: 1 }[look.weapon] && armGeo("sword", 0)) { const L9 = look.lod !== undefined ? look.lod : ck.lod || 0, an = { sword: "sword", knife: "dagger", axe: "axe", hammer: "hammer", spear: "spear" }[look.weapon]; attach(hand, new THREE.Mesh(armGeo(an, L9), armMat(ck, 0, 0, an)), PROP.sword[0], PROP.sword[1]); }
  else if (!kit && look.weapon && look.weapon !== "mug" && hand) attach(hand, new THREE.Mesh(ck.geo(look.weapon), ck.vcMat(0xffffff, look.weapon !== "spear")), PROP.sword[0], PROP.sword[1]);
  if (!kit && look.shieldKind && handL) attach(handL, re && armGeo("round", 0) ? new THREE.Mesh(armGeo("round", look.lod !== undefined ? look.lod : ck.lod || 0), armMat(ck, new THREE.Color(look.shield || 0x6a4a2a).multiplyScalar(2.2).getHex(), 1, "round")) : new THREE.Mesh(ck.geo("shield"), ck.vcMat(look.shield || 0x6a4a2a, false)), PROP.shield[0], PROP.shield[1]);
  if (look.hat && head) attachUp(head, new THREE.Mesh(ck.geo(look.hat), ck.clothMat(look.hatc || 0xffffff)), [0, re ? 0.215 : 0.19, re ? 0.02 : 0]);
  const chest = look.apron ? o.getObjectByName("Chest") || o.getObjectByName("Torso") : null; if (chest) attachUp(chest, new THREE.Mesh(ck.geo("apron"), ck.clothMat(look.apron)), [0, 0, re ? 0.2 : made ? 0.176 : 0.165]);
  if (!kit && look.helm && head) { const hm = attach(head, new THREE.Mesh(ck.geo(look.helm === "spike" ? "spike" : "helm"), ck.vcMat(look.metal || 0x8a8e94, true)), [PROP.helm[0][0], PROP.helm[0][1] + (re ? 0.016 : 0) - (base === "woman" ? 0.012 : 0), PROP.helm[0][2] + (re ? 0.014 : 0)], PROP.helm[1]); if (re) hm.scale.multiplyScalar(1.06); }
  if (!kit && look.lantern && handL) attach(handL, new THREE.Mesh(ck.geo("lantern"), new THREE.MeshBasicMaterial({ color: look.lantern })), [0, 0.12, 0], null);
  const mixer = new THREE.AnimationMixer(o);
  const ch = new CharAnim(mixer, LIB.clips, look, o);
  wrap.userData.ch = ch; if (kit && kit.cloak) ch.cloak = kit.cloak;
  // changing what you wear: stand still a moment, take the old things off, put the new things on, carry on walking
  if (look.gear) ch.redress = (next) => {
    if (ch.pose) ch.pose.home(); const P = wrap.parent, p = wrap.position.clone(), q = wrap.quaternion.clone(), s = wrap.scale.clone(), now = rest.map((z) => [z[0].position.clone(), z[0].quaternion.clone(), z[0].scale.clone()]);
    if (P) P.remove(wrap); wrap.position.set(0, 0, 0); wrap.quaternion.identity(); wrap.scale.set(1, 1, 1); rest.forEach((z) => { z[0].position.copy(z[1]); z[0].quaternion.copy(z[2]); z[0].scale.copy(z[3]); }); wrap.updateMatrixWorld(true);
    if (kit) { kit.on.forEach((m) => m.parent && m.parent.remove(m)); kit.geos.forEach((g) => g.dispose()); }
    next.re = look.re; if (re) { const w9 = realWho(next, base, face, gearHelm(next.gear, next.kit)); re.who.plate = w9.plate; re.who.glove = w9.glove; re.put(w9.wear, w9.style, w9.tint); } else o.traverse((m) => { if (m.isSkinnedMesh) { m.material = ck.matFor(base, next); m.geometry = !made && shorn[m.name] && gearHelm(next.gear, next.kit) ? shorn[m.name] : full[m.name] || m.geometry; } });
    if (made && head && !re) { if (head.userData.top) head.remove(head.userData.top); topKnot(ck, head, next, face, gearHelm(next.gear, next.kit)); }
    try { kit = dress(ck, o, next.kit, next); } catch (e) { console.warn("outfit", e); } ch.cloak = kit && kit.cloak || null; ch.gearN = (ch.gearN || 0) + 1;
    rest.forEach((z, i) => { z[0].position.copy(now[i][0]); z[0].quaternion.copy(now[i][1]); z[0].scale.copy(now[i][2]); }); wrap.position.copy(p); wrap.quaternion.copy(q); wrap.scale.copy(s); if (P) P.add(wrap); wrap.updateMatrixWorld(true);
  };
  measure(ch, o, wrap);
  try { ch.pose = makeStance(wrap, o, bow9); } catch (e) { console.warn("stance", e); }
  ch.set("idle", 0);
  mixer.update(Math.random() * 1.5);
  return wrap;
}

// what the rider's pose needs to know, read off the body before anything moves it (rider.js)
function measure(ch, o, wrap) {
  o.updateMatrixWorld(true); wrap.updateMatrixWorld(true); const W = (n) => { const b = o.getObjectByName(n); return b && new THREE.Vector3().setFromMatrixPosition(b.matrixWorld); }, Q9 = (n) => { const b = o.getObjectByName(n); return b && b.getWorldQuaternion(new THREE.Quaternion()); };
  ch.calfAx = {}; ch.footQ = {}; for (const s of ["L", "R"]) { const a = W("LowerLeg" + s), b = W("Foot" + s); if (!a || !b) return; b.sub(a); ch.calf = b.length(); ch.calfAx[s] = b.normalize().applyQuaternion(Q9("LowerLeg" + s).invert()); ch.footQ[s] = Q9("Foot" + s); } ch.headQ = Q9("Head");
}
const base9 = (l) => l.kit === "storm" || l.kit === "spirit";
// who this is: a face, hair and beard that stay the same for the same person, and what they wear if they're no soldier
const STEEL = { 0x8b8b88: 0xb98a68, 0x222226: 0xa87a5c };
function faceOf(look, base) {
  let h = 2166136261; const rnd = look.weapon && !look.gear && look.face === undefined, t = rnd ? "" + Math.random() : look.gear ? "hero" + look.kit : JSON.stringify([look.cloth, look.cloth2, look.hood, look.skin, look.hair, look.apron, look.seed]); for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); h = (h ^ (h >>> 13)) >>> 0;
  const c = new THREE.Color(look.hair || 0x3a2414), hi = Math.max(c.r, c.g, c.b), old = hi > 0.2 && hi - Math.min(c.r, c.g, c.b) < hi * 0.25, fem = look.fem !== undefined ? look.fem : base === "woman" && !look.eyes, q = (n, s) => ((h >>> s) % n), S = STYLES[fem ? "f" : "m"];
  const o = { face: look.face !== undefined ? look.face : fem ? old ? 10 : [6, 7, 8, 9, 11][q(5, 3)] : old ? 4 + q(2, 3) : q(4, 3), style: look.style || (fem ? S[q(5, 7)] : S[q(old ? 6 : 5, 7)]), beard: look.beard !== undefined ? look.beard : fem ? 0 : [0, 1, 2, 3, 1, 4, 5, 2, 1, 3][q(old ? 10 : 9, 11)] };
  o.scarf = fem && !look.weapon && q(10, 15) < 3; o.wear = fem || base === "woman" ? { sleeves: 1, wear: look.weapon || look.eyes ? "tunic" : "gown", belt: 1, cowl: look.eyes || look.weapon ? 1 : 0 } : { sleeves: q(4, 17) ? 1 : 0, wear: "tunic", long: q(3, 19) ? 0 : 1, belt: 1, cowl: q(5, 21) < 2 ? 1 : 0 }; o.hood = base === "woman" && !look.kit && (look.eyes || look.weapon) || o.scarf; return o;
}
// what the real body wears: from the same look the old one was painted with
function realWho(look, base, f, helmed) {
  const fem = look.fem !== undefined ? !!look.fem : base === "woman" && !look.eyes, g = look.gear || null, st = g && g.a ? gearStyle(g.a) : "", hoodOn = !(g && g.h && !/hood|cap\b/i.test(g.h.bn)) && (f.hood || base9(look) || look.kit === "shadow" || g && g.h), war = base === "soldier", shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex(); let wear;
  const cloth = g ? st === "leather" ? 0x5a3c22 : st === "cloth" ? 0x8a7856 : accent(look.kit) : look.cloth === undefined ? 0x5a4a38 : look.cloth, hood = look.hood || look.cloth2 || cloth;
  if (war) wear = [st === "cloth" || st === "leather" || g && !g.a ? "coat" : "mailcoat", "pants", "boots"].concat(st === "cloth" || st === "leather" || g && !g.a ? ["belt"] : []).map((q) => (q === "boots" && !fem && g && (g.b && /greave|sabaton/i.test(g.b.bn) || st === "plate") ? "boots2" : q)); else if (fem && !look.weapon && !look.eyes) wear = ["gown", "boots"]; else if (look.eyes || base === "woman") wear = look.weapon ? st === "mail" ? ["mailcoat", "pants", "boots"] : ["coat", "belt", "pants", "boots"] : ["robe", "boots"]; else wear = f.wear && f.wear.long && f.wear.cowl ? ["coat", "belt", "trews", "boots2", "hooddown"] : ["coat", "belt", "trews", "boots2"];
  if (fem) wear = wear.map((q) => (q === "trews" ? "pants" : q === "boots2" ? "boots" : q)); if (hoodOn) wear = wear.filter((q) => q !== "hooddown").concat("hoodup");
  const pale = (c) => { const k = new THREE.Color(c), m = Math.max(k.r, k.g, k.b); return m > 0.26 ? k.multiplyScalar(0.26 / m).getHex() : k.getHex(); };
  // plate over the top: the harness for a suit, the breast and back for half plate, and whatever you wear on your arms and legs
  const plate = [], glove = g && g.g ? (/gauntlet|splint|mail/i.test(g.g.bn) ? shade(gearSkin(g.g).m, 0.3) : 0x4a3222) : st === "plate" ? shade(gearSkin(g.a).m, 0.3) : 0; if (g && hasPlate(fem ? "f" : "m")) { const m = g.a && gearSkin(g.a).m, leg = g.b && /greave|sabaton/i.test(g.b.bn), arm = g.g && /gauntlet|splint/i.test(g.g.bn), add = (t, ...n) => { const q = plate.find((z) => z[1] === t); if (q) q[0].push(...n); else plate.push([n, t]); };
    if (st === "plate" || st === "half") add(m, "cuirass"); if (arm || st === "plate") add(arm ? gearSkin(g.g).m : m, "vambrace"); if (leg || st === "plate") add(leg ? gearSkin(g.b).m : m, "greave", "sabaton"); }
  if (!fem && plate.some((z) => z[0].includes("greave"))) wear = wear.map((q) => (q === "pants" ? "trews" : q === "boots" ? "boots2" : q));
  { const on = (n) => plate.some((z) => z[0].includes(n)), T9 = on("cuirass"), L9 = on("greave"), A9 = on("vambrace"); if (T9 || L9 || A9) wear = wear.filter((q) => !(T9 && q === "belt") && !(L9 && /^boots/.test(q))).map((q) => (/coat|robe|gown/.test(q) && (T9 || A9) ? q + (T9 ? "@-0.03" : "@-0.018") : /trews|pants/.test(q) && L9 ? q + (q === "pants" ? "@-0.03" : "@-0.012") : q)); }
  return { plate, glove, fem, face: fem && (f.face || 0) < 6 ? 6 + (f.face || 0) : f.face || 0, style: helmed || hoodOn ? null : look.hat ? (fem ? null : "crop") : f.style, beard: g && g.h && realHelm(g.h.bn) === "visor" ? 0 : f.beard, wear, tint: { skin: STEEL[look.skin] || look.skin || 0xc89a78, hair: pale(look.hair || 0x3a2414), cloth: pale(cloth), leather: look.leather || 0x4a3222, legs: pale(look.legs || 0x4a4030), boots: look.boots || 0x3a2a1c, hood: pale(hood), glove } };
}
function topKnot(ck, bone, look, f, helmed) { // the head itself, with its hair (none under a helm or a hood)
  const lod = look.lod !== undefined ? look.lod : look.gear ? 0 : ck.lod === undefined ? 1 : ck.lod, cover = helmed || f.hood || base9(look) || look.kit === "shadow" || look.kit === "spirit", skin = STEEL[look.skin] || look.skin || 0xc89a78, hr = look.kit === "stone" && look.hair === 0x2c435c ? 0x4a3222 : look.hair || 0x3a2414;
  const g = new THREE.Group(); attachUp(bone, g, [-0.004, -0.022, 0.012]); g.add(buildHead(ck, { face: f.face, skin, hair: hr, style: cover ? null : f.style, beard: f.beard, lod })); if (f.hood || base9(look)) { const h = new THREE.Mesh(hoodPiece(), ck.clothMat(look.hood || look.cloth || 0x5a4a3a)); h.castShadow = true; g.add(h); }
  bone.userData.top = g;
}
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), AX = new THREE.Vector3(), E = new THREE.Euler();
class CharAnim {
  constructor(mixer, clips, look, root) {
    this.m = mixer; this.clips = clips; this.acts = {}; this.cur = null; this.state = ""; this.prevAtk = 0; this.dead = false; this.lock = 0; this.acc = 0;
    this.armed = !!look.weapon && look.weapon !== "mug" && look.weapon !== "bow"; this.blocking = 0;
    this.sw = Math.floor(Math.random() * 3); this.last = 0; // which of the three strokes comes next, and which one this is
    this.body = root; this.at = root.position.clone(); this.sit = root.quaternion.clone(); this.spine = root.getObjectByName("Torso"); this.jT = 0; this.jq = null; this.hold = 0; this.fl = null;
    this.armL = root.getObjectByName(BONE.armL); this.foreL = root.getObjectByName(BONE.foreL);
  }
  act(name) {
    if (!this.acts[name]) { const c = this.clips[name]; if (!c) return null; this.acts[name] = this.m.clipAction(c); }
    return this.acts[name];
  }
  set(state, fade, opts) {
    if (this.state === state && !(opts && opts.restart)) return;
    const name = { idle: this.armed ? "Idle_Sword" : "Idle", walk: "Walk", run: "Run", block: "Idle_Sword", hit: "HitRecieve", cheer: "Wave", use: "Interact", die: "Death", atk: this.armed ? this.stroke() : "Punch_Right" }[state];
    const a = this.act(name); if (!a) return;
    a.reset(); a.enabled = true; a.setEffectiveWeight(1);
    if (opts && opts.once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(THREE.LoopRepeat, Infinity);
    a.timeScale = (opts && opts.ts) || 1;
    if (this.cur && this.cur !== a) a.crossFadeFrom(this.cur, fade == null ? 0.18 : fade, false);
    a.play();
    this.cur = a; this.state = state;
  }
  stroke() { const n = ["Sword_Slash", "Swing_Side", "Swing_Down"][this.last]; return this.clips[n] ? n : "Sword_Slash"; }
  // a blow lands: the body is thrown the way the blow went (x, z in the world; yaw is where they face), shudders and settles. k: 0.3 a tap, 1 a good hit, 1.8 a horse
  jolt(x, z, yaw, k) {
    if (this.dead) return; const d = Math.hypot(x, z) || 1, c = Math.cos(yaw), s = Math.sin(yaw); x /= d; z /= d; k = Math.min(1.8, k);
    if (this.jT > 0.3 && this.jk > k) return; this.jx = x * c - z * s; this.jz = x * s + z * c; this.jk = k; this.jT = JOLT; this.hold = Math.max(this.hold, k > 0.7 ? 0.07 : 0.03);
    if (k > 0.7 && this.lock <= 0.2) { const h = this.clips.HitRecieve; this.set("hit", 0.04, { once: true, restart: true, ts: h ? h.duration / 0.45 : 1 }); this.lock = 0.36; }
  }
  // the last blow knocks them off their feet: they go down backwards from it, and slide
  fling(x, z, yaw, k) { const d = Math.hypot(x, z) || 1, c = Math.cos(yaw), s = Math.sin(yaw); x /= d; z /= d; this.fl = { x: x * c - z * s, z: x * s + z * c, k: Math.min(1.8, k), t: 0 }; }
  // two bodies meet: both stop dead for a moment, which is what makes a blow feel heavy
  stick(t) { this.hold = Math.max(this.hold, t); }
  unjolt() { if (this.jq) { this.spine.quaternion.copy(this.jq); this.jq = null; } }
  jolting(dt) {
    if (this.jT <= 0) return; this.jT -= dt; const b = this.body; if (this.jT <= 0) { b.position.copy(this.at); b.quaternion.copy(this.sit); return; }
    const t = JOLT - this.jT, k = this.jk, push = Math.min(1, t / 0.04) * Math.pow(this.jT / JOLT, 1.4), sh = Math.sin(t * 80) * Math.exp(-t * 7) * 0.11 * k;
    b.position.set(this.at.x + this.jx * 0.3 * push * k - this.jz * sh, this.at.y - 0.07 * push * k, this.at.z + this.jz * 0.3 * push * k + this.jx * sh);
    const a = AX.set(this.jz, 0, -this.jx); b.quaternion.copy(this.sit).premultiply(Q.setFromAxisAngle(a, 0.24 * push * k));
    if (this.spine) { this.jq = this.spine.quaternion.clone(); this.spine.parent.getWorldQuaternion(Q2); this.spine.quaternion.premultiply(Q.setFromAxisAngle(a.applyQuaternion(b.parent.getWorldQuaternion(Q3)).applyQuaternion(Q2.invert()).normalize(), (0.4 * push + Math.sin(t * 56) * Math.exp(-t * 7) * 0.15) * k)); }
  }
  // move: 0 still, ~1 walk, >1.2 run; atk: 1 at the start of a swing falling to 0; block: bool
  update(dt, move, atk, block, skip) { const P = this.pose; if (P) P.undo(); this.step(dt, move, atk, block, skip); if (P && !this.dead) P.tick(dt, skip, this.onHorse); else if (P) P.home(); }
  step(dt, move, atk, block, skip) {
    if (this.cloak) tickCloak(this.cloak, dt, this.dead ? 0 : move); if (this.onHorse) move = 0; // the horse does the running
    this.unjolt(); if (this.hold > 0) { this.hold -= dt; if (!this.dead) { this.jolting(dt); dt *= 0.06; } } const moved = this.hold > 0;
    if (this.fl && this.dead) { const f = this.fl; f.t += dt; const g = 1 - Math.pow(1 - Math.min(1, f.t / 0.45), 2.2); this.jT = 0; this.body.quaternion.copy(this.sit); this.body.position.set(this.at.x + f.x * 0.95 * f.k * g, this.at.y + Math.sin(Math.min(1, f.t / 0.32) * Math.PI) * 0.16 * f.k, this.at.z + f.z * 0.95 * f.k * g); }
    if (this.dead && this.jT > 0) { this.jT = 0; this.body.position.copy(this.at); this.body.quaternion.copy(this.sit); }
    if (this.dead) { if (this.lock > 0) { this.lock -= dt; this.m.update(dt); if (this.lock <= 0 && this.rising) { this.rising = false; this.dead = false; if (this.fl) { this.fl = null; this.body.position.copy(this.at); } this.set("idle", 0.35); } } return; }
    if (atk > 0 && (this.prevAtk <= 0 || atk > this.prevAtk + 0.05)) { this.last = this.sw; this.sw = (this.sw + 1) % 3; const c = this.clips[this.armed ? this.stroke() : "Punch_Right"]; this.set("atk", 0.06, { once: true, restart: true, ts: c ? c.duration / 0.6 : 1.6 }); this.lock = 0.55; }
    this.prevAtk = atk;
    if (this.lock > 0) this.lock -= dt;
    else if (block) this.set("block", 0.12);
    else if (move > 1.2) { this.set("run", 0.2); this.cur.timeScale = Math.min(1.35, 0.8 + move * 0.2); }
    else if (move > 0.08) { this.set("walk", 0.2); this.cur.timeScale = Math.min(1.7, 0.6 + move * 0.75); }
    else this.set("idle", 0.25);
    this.blocking += ((block ? 1 : 0) - this.blocking) * Math.min(1, dt * 12);
    if (skip) { this.acc += dt; if (Math.random() < 1 / skip) { this.m.update(this.acc); this.acc = 0; } }
    else this.m.update(dt);
    // there is no block clip: raise the shield arm across the chest on top of the idle
    if (this.blocking > 0.02 && this.armL && this.foreL) {
      this.armL.quaternion.multiply(Q.setFromEuler(E.set(BLOCK[0] * this.blocking, BLOCK[1] * this.blocking, BLOCK[2] * this.blocking)));
      this.foreL.quaternion.multiply(Q.setFromEuler(E.set(BLOCK[3] * this.blocking, BLOCK[4] * this.blocking, BLOCK[5] * this.blocking)));
    }
    if (!moved) this.jolting(dt);
  }
  die() { if (this.dead) return; this.set("die", 0.1, { once: true, ts: 1 }); this.dead = true; this.rising = false; this.lock = 2.5; }
  // getting up again: the fall, run backwards
  rise(hold) { if (!this.dead) return; const a = this.act("Death"); if (!a) { this.dead = false; return; } const d = a.getClip().duration; a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = -d / 1.9; a.time = d; a.setEffectiveWeight(1); a.play(); this.cur = a; this.state = "die"; this.rising = true; this.lock = 1.9; }
  cheer() { this.set("cheer", 0.2); }
}
const JOLT = 0.55;
export const BLOCK = [-0.6, 0, -1.25, 0, 0, -1.3];
