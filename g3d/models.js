// Detailed models for the third-person scenes (Medium and High; Low keeps the built-in simple shapes).
// Quaternius CC0 packs, rebuilt by assets/models/build-models.mjs into small meshopt-compressed bundles:
//   nature.glb  trees for every biome, bushes, rocks, grass, flowers, ferns, stumps, logs
//   village.glb timber-framed cottages, inn, smithy, stable, mill, sawmill, well, market stalls, cart, barrels, crates,
//               fences, bonfire, hay, benches, sacks, cauldron
//   castle.glb  curtain wall, gatehouse, towers, banner
//   horse.glb   a rigged horse with Idle, Walk, Gallop and Death
// Every static model is ONE vertex-coloured primitive (so a whole tree or cottage is one instanced draw call). A per-vertex
// role (wood, plaster, roof, stone, window, foliage, cloth, fire) lets each Realm recolour roofs, walls and leaves to its
// canon palette. Bundles load lazily, only when a scene needs them; nothing here blocks if a file is missing.
import * as THREE from "./three.module.min.js";
import { GLTFLoader } from "./lib/GLTFLoader.js";
import { MeshoptDecoder } from "./lib/meshopt_decoder.module.js";
import { VH_TIME, VH_WX, GUST, PHOTO, houseTex } from "./art.js";
import { grow, grown } from "./trees.js";
import { UNDER, plant, plantSheet } from "./plants.js";

const LOAD = {}, LIB = {};
let loader = null;
export function loadPack(name) {
  if (LOAD[name]) return LOAD[name];
  if (!loader) { loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); }
  const url = new URL("./assets/models/" + name + ".glb", import.meta.url).href;
  LOAD[name] = loader.loadAsync(url).then((g) => {
    const geo = {}, info = {};
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh) return;
      const s = o.geometry, out = new THREE.BufferGeometry();
      // quantised positions sit in [-1, 1] with the scale on the node: expand to floats before baking the node in
      const p = s.attributes.position, f = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { f[i * 3] = p.getX(i); f[i * 3 + 1] = p.getY(i); f[i * 3 + 2] = p.getZ(i); }
      out.setAttribute("position", new THREE.BufferAttribute(f, 3));
      const c = s.attributes.color, cf = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { cf[i * 3] = c ? c.getX(i) : 1; cf[i * 3 + 1] = c ? c.getY(i) : 1; cf[i * 3 + 2] = c ? c.getZ(i) : 1; }
      out.setAttribute("color", new THREE.BufferAttribute(cf, 3));
      if (s.attributes._role) {
        out.setAttribute("_role", s.attributes._role);
        // flames (the fire role) are white in the source: make them hot, so they glow under the bloom
        // (the autumn trees' leaves carry the same role by mistake: they are leaves, not embers)
        const ro = s.attributes._role; if (name === "nature") for (let i = 0; i < p.count; i++) { if (ro.getX(i) === 8) ro.setX(i, 6); } else for (let i = 0; i < p.count; i++) if (ro.getX(i) === 8) { const k = 0.8 + cf[i * 3] * 0.6; cf[i * 3] = 1.9 * k; cf[i * 3 + 1] = 0.85 * k; cf[i * 3 + 2] = 0.25 * k; }
      }
      out.setIndex(s.index); if (name === "wild") out.setAttribute("normal", s.attributes.normal); out.applyMatrix4(o.matrixWorld); if (name !== "wild") out.computeVertexNormals(); fixNormals(out); out.computeBoundingSphere(); out.computeBoundingBox();
      const k = o.name; geo[k] = out; info[k] = Object.assign({}, o.userData || {});
    });
    LIB[name] = { geo, info, gltf: g };
    return LIB[name];
  });
  LOAD[name].catch((e) => { if (window.console) console.log("vh3d: model pack " + name + " unavailable", e && e.message); });
  return LOAD[name];
}
// smooth shading reads the stored normals: a degenerate corner gives a zero or NaN normal, which turns black under the
// bloom; point those up instead
function fixNormals(g) {
  const n = g.attributes.normal; if (!n) return; const a = n.array;
  for (let i = 0; i < a.length; i += 3) { const L = Math.hypot(a[i], a[i + 1], a[i + 2]); if (!(L > 1e-6) || !isFinite(L)) { a[i] = 0; a[i + 1] = 1; a[i + 2] = 0; } }
  n.needsUpdate = true;
}
export function packReady(name) { return !!LIB[name]; }
export function pack(name) { return LIB[name] || null; }
// wait for several packs (or give up after ms); never rejects
export function loadPacks(names, ms) {
  return new Promise((res) => { let left = names.length; if (!left) { res(); return; } const done = () => { if (--left <= 0) res(); }; names.forEach((n) => loadPack(n).then(done, done)); setTimeout(res, ms || 12000); });
}

// ---------- Realm recolouring ----------
// role: 0 other, 1 wood, 2 plaster, 3 roof, 4 stone, 5 window, 6 foliage, 7 cloth, 8 fire.
// targets: { 1: hex, 2: hex, ... } — each vertex keeps its own light/dark detail relative to its role's average.
const RC = {};
export function recoloured(packName, key, targets, cacheKey) {
  const P = LIB[packName]; if (!P || !P.geo[key]) return null;
  const ck = packName + "|" + key + "|" + cacheKey; if (RC[ck]) return RC[ck];
  const src = P.geo[key], g = src.clone(), col = g.attributes.color, role = g.attributes._role;
  if (role && targets) {
    const sum = new Float32Array(9), n = new Float32Array(9);
    for (let i = 0; i < col.count; i++) { const r = role.getX(i), l = col.getX(i) * 0.3 + col.getY(i) * 0.59 + col.getZ(i) * 0.11; sum[r] += l; n[r]++; }
    const tc = {}, c = new THREE.Color(); for (const r in targets) if (targets[r] !== undefined && targets[r] !== null) tc[r] = c.set(targets[r]).clone();
    for (let i = 0; i < col.count; i++) {
      const r = role.getX(i), t = tc[r]; if (!t) continue;
      const l = col.getX(i) * 0.3 + col.getY(i) * 0.59 + col.getZ(i) * 0.11, k = Math.min(1.45, Math.max(0.55, n[r] ? l / (sum[r] / n[r]) : 1));
      col.setXYZ(i, t.r * k, t.g * k, t.b * k);
    }
    col.needsUpdate = true;
  }
  g.userData.info = P.info[key]; RC[ck] = g; return g;
}
// bake the fire role into a hot colour (it reads as a flame under bloom)
export const FIRE = 0xff8a2a;

// ---------- materials ----------
// one vertex-coloured material per scene; trees and plants get a gentle sway (tips move, roots stay), driven by VH_TIME
// ---------- real foliage (23 Dec): the source trees carry their leaves as solid lumps. Each lump keeps its place and shrinks to a dark
// core, and leaf sprays grow out of its surface, lit as one round crown. One small painted sheet holds bark-white, broad leaves and needles.
let LEAFTEX = null;
function leafSheet() {
  if (LEAFTEX) return LEAFTEX; const c = document.createElement("canvas"); c.width = c.height = 1024; const x = c.getContext("2d"); x.scale(2, 2); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.fillStyle = "#fff"; x.fillRect(0, 256, 256, 256); // uv (0,0) and around it: plain white for everything without its own uv
  const leaf = (px, py, L, a, l) => { x.save(); x.translate(px, py); x.rotate(a); const g = x.createLinearGradient(0, 0, 0, -L), v = (k) => "rgb(" + [255 * l * k | 0, 255 * l * k | 0, 235 * l * k | 0] + ")"; g.addColorStop(0, v(0.62)); g.addColorStop(1, v(1)); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * 0.42, -L * 0.42, 0, -L); x.quadraticCurveTo(-L * 0.42, -L * 0.42, 0, 0); x.fill(); x.strokeStyle = "rgba(60,60,40,.4)"; x.lineWidth = 1.2; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -L * 0.9); x.stroke(); x.restore(); };
  // broad leaves, top left: a round, ragged spray
  x.save(); x.beginPath(); x.rect(0, 0, 256, 256); x.clip(); x.strokeStyle = "#6a5a44"; x.lineWidth = 4; for (let i = 0; i < 7; i++) { const a = r() * 6.283; x.beginPath(); x.moveTo(128, 128); x.quadraticCurveTo(128 + Math.cos(a) * 50, 128 + Math.sin(a) * 40, 128 + Math.cos(a + 0.3) * 96, 128 + Math.sin(a + 0.3) * 96); x.stroke(); }
  for (let i = 0; i < 150; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 98; leaf(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 20 + r() * 16, a + 1.57 + (r() - 0.5) * 1.6, 0.62 + r() * 0.38); } x.restore();
  // needles, top right: one drooping bough
  x.save(); x.beginPath(); x.rect(256, 0, 256, 256); x.clip(); x.lineCap = "round"; for (let b = 0; b < 9; b++) { const bx = 384, y0 = 14 + b * 25, len = 112 - Math.abs(b - 3) * 9; for (const sd of [-1, 1]) { const ex = bx + sd * len, ey = y0 + 34; x.strokeStyle = "#5a4a38"; x.lineWidth = 3; x.beginPath(); x.moveTo(bx, y0); x.quadraticCurveTo(bx + sd * len * 0.5, y0 + 6, ex, ey); x.stroke(); for (let k = 0; k < 26; k++) { const t = k / 26, nx = bx + sd * len * t, ny = y0 + 34 * t * t, l = 0.55 + r() * 0.45; x.strokeStyle = "rgb(" + [240 * l | 0, 255 * l | 0, 235 * l | 0] + ")"; x.lineWidth = 2.6; for (const q of [-1, 1]) { x.beginPath(); x.moveTo(nx, ny); x.lineTo(nx + sd * 9 + (r() - 0.5) * 5, ny + q * (12 + r() * 9)); x.stroke(); } } } } x.restore();
  LEAFTEX = new THREE.CanvasTexture(c); LEAFTEX.colorSpace = THREE.SRGBColorSpace; LEAFTEX.anisotropy = 4; const lt9 = LEAFTEX; plantSheet(x, () => { lt9.needsUpdate = true; }); return LEAFTEX; }
const LEAFY = {};
function leafy(key, g0, coarse) {
  const ck = key + coarse; if (LEAFY[ck]) return LEAFY[ck]; const ro = g0.attributes._role; if (!ro) return g0;
  const P = g0.attributes.position, C = g0.attributes.color, N = g0.attributes.normal, I = g0.index, pine = /pine/.test(key), bush = /bush/.test(key), willow = /willow/.test(key), autumn = /autumn/.test(key); let sd = 11; for (const ch of key) sd = (sd * 31 + ch.charCodeAt(0)) >>> 0; const r = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
  const pos = [], col = [], nor = [], uv = [], role = [], idx = [], leafT = []; let area = 0, cy = 0, cn = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(); let am = [0, 0, 0], an = 0;
  for (let i = 0; i < P.count; i++) { const lf = ro.getX(i) === 6; if (lf) { cy += P.getY(i); cn++; am[0] += C.getX(i); am[1] += C.getY(i); am[2] += C.getZ(i); an++; } } if (cn < 8) return (LEAFY[ck] = g0); cy /= cn; am = am.map((v) => v / an);
  const inset = bush ? 0.1 : pine ? 0.045 : 0.075;
  for (let i = 0; i < P.count; i++) { const lf = ro.getX(i) === 6; pos.push(P.getX(i) - (lf ? N.getX(i) * inset : 0), P.getY(i) - (lf ? N.getY(i) * inset : 0), P.getZ(i) - (lf ? N.getZ(i) * inset : 0)); const k = lf ? 0.34 : 0.8; col.push(C.getX(i) * k, C.getY(i) * k, C.getZ(i) * k); nor.push(N.getX(i), N.getY(i), N.getZ(i)); uv.push(0.02, 0.02); role.push(ro.getX(i)); }
  for (let t = 0; t < I.count; t += 3) { const i0 = I.getX(t), i1 = I.getX(t + 1), i2 = I.getX(t + 2); idx.push(i0, i1, i2); if (ro.getX(i0) !== 6) continue; a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2); const A = e1.subVectors(b, a).cross(e2.subVectors(c, a)).length() / 2; area += A; leafT.push([area, i0, i1, i2]); }
  const n = Math.round((bush ? 34 : pine ? 110 : 150) * (coarse ? 0.66 : 1)), sz = (bush ? 0.52 : pine ? 0.21 : willow ? 0.17 : 0.178) * (coarse ? 1.16 : 1), nn = new THREE.Vector3(), out = new THREE.Vector3(), rt = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Vector3(), base = new THREE.Color(), cc = new THREE.Color();
  for (let k = 0; k < n; k++) {
    const w = (k + r()) / n * area; let lo = 0, hi = leafT.length - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (leafT[md][0] < w) lo = md + 1; else hi = md; } const T = leafT[lo]; let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } a.fromBufferAttribute(P, T[1]); b.fromBufferAttribute(P, T[2]); c.fromBufferAttribute(P, T[3]); q.copy(a).addScaledVector(e1.subVectors(b, a), u).addScaledVector(e2.subVectors(c, a), v); nn.fromBufferAttribute(N, T[1]);
    out.set(q.x, (q.y - cy) * 0.8 + 0.1, q.z).normalize().multiplyScalar(0.75).add(nn.clone().multiplyScalar(0.45)).add(e1.set(0, 0.3, 0)).normalize(); const s = sz * (0.75 + r() * 0.5) * (pine ? 1.15 - q.y * 0.55 : 1); q.addScaledVector(nn, -0.012);
    if (pine) { rt.set(-q.z, 0, q.x); if (rt.lengthSq() < 1e-5) rt.set(1, 0, 0); rt.normalize(); up.set(-q.x, 0, -q.z).normalize().multiplyScalar(0.72).add(e1.set(0, 0.62 + r() * 0.3, 0)).normalize(); rt.applyAxisAngle(up, (r() - 0.5) * 0.9); } else if (willow) { const an9 = r() * 6.283; rt.set(Math.cos(an9), 0, Math.sin(an9)); up.set((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize(); } else { rt.set(r() - 0.5, r() - 0.5, r() - 0.5).normalize(); up.copy(nn).multiplyScalar(0.35).add(e1.set(r() - 0.5, r() - 0.5, r() - 0.5)).normalize(); rt.addScaledVector(up, -rt.dot(up)).normalize(); }
    base.setRGB(C.getX(T[1]) * 0.45 + am[0] * 0.55, C.getY(T[1]) * 0.45 + am[1] * 0.55, C.getZ(T[1]) * 0.45 + am[2] * 0.55); const h = {}; base.getHSL(h); cc.setHSL((h.h + (r() - 0.5) * (autumn ? 0.07 : 0.045) + 1) % 1, Math.min(0.62, h.s * (autumn ? 0.72 : 0.82)), Math.min(0.62, Math.max(0.1, h.l * ((autumn ? 1.15 : 1.0) + r() * 0.55)))); const sh = 0.8 + 0.42 * Math.min(1, Math.max(0, (q.y - cy) * 1.6 + 0.5));
    const v0 = pos.length / 3, hw = s * 0.5, hh = s * (willow ? 0.85 : 0.5), U0 = pine ? 0.505 : 0.004, U1 = pine ? 0.996 : 0.496, V0 = 0.504, V1 = 0.996; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(q.x + rt.x * hw * x + up.x * hh * y, q.y + rt.y * hw * x + up.y * hh * y - (willow ? hh * 0.45 : 0), q.z + rt.z * hw * x + up.z * hh * y); nor.push(out.x, out.y, out.z); const k9 = sh * (y > 0 ? 1.06 : 0.88); col.push(cc.r * k9, cc.g * k9, cc.b * k9); uv.push(x < 0 ? U0 : U1, y < 0 ? V0 : V1); role.push(6); } idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("_role", new THREE.Uint8BufferAttribute(role, 1)); g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox(); g.userData = g0.userData; return (LEAFY[ck] = g); }
// what a wall, a roof or a stone course looks like up close, worked out from where it stands: rows of tiles, courses of stone, stained
// plaster and the grain of timber. No textures to download, and nothing to line up.
// the same walls and roofs in photographed stone, timber, plaster and shingle (art.js houseTex): light in r, relief in g and b
const PSURF = /* glsl */`
  vec2 ph9 = vec2(0.5); vec3 phT = vec3(0.0); float phK = 0.0;
  { float nd9 = length(vViewPosition), R9 = floor(vRole9 + 0.5); vec3 an9 = abs(vVhN9); bool sx9 = an9.x > an9.z; vec2 pq = sx9 ? vec2(vVhW.z * sign(vVhN9.x) * -1.0, vVhW.y) : vec2(vVhW.x * sign(vVhN9.z), vVhW.y); phT = sx9 ? vec3(0.0, 0.0, -sign(vVhN9.x)) : vec3(sign(vVhN9.z), 0.0, 0.0); vec3 ex9 = dFdx(vVhW), ey9 = dFdy(vVhW); vec2 gx9 = sx9 ? ex9.zy : ex9.xy, gy9 = sx9 ? ey9.zy : ey9.xy; // worked out from the place, not the print, so corners draw no line
    float la9 = -1.0, sz9 = 1.0, st9 = 1.0;
    if (R9 == 3.0) { la9 = 0.0; sz9 = 2.7; pq.y *= 1.3; st9 = 1.15; } else if (R9 == 4.0) { la9 = 1.0; sz9 = 2.1; st9 = 1.1; } else if (R9 == 1.0) { la9 = 2.0; sz9 = 1.5; st9 = 1.0; } else if (R9 == 2.0) { la9 = 3.0; sz9 = 2.6; st9 = 1.0; } else if (R9 == 9.0) { la9 = 4.0; sz9 = 2.4; st9 = 1.5; }
    if (R9 == 9.0 || R9 == 4.0) { if (an9.y > 0.75) { pq = vVhW.xz; phT = vec3(1.0, 0.0, 0.0); gx9 = ex9.xz; gy9 = ey9.xz; } }
    if (la9 >= 0.0) { vec2 u9 = pq / sz9; vec3 s9 = textureGrad(vhHT, vec3(u9, la9), gx9 / sz9, gy9 / sz9).rgb; float l9 = s9.r * 2.0; l9 = l9 * l9; // the photo's own light and dark, in linear light
      diffuseColor.rgb *= mix(1.0, l9, st9 > 1.0 ? 1.0 : 0.92) * (R9 == 2.0 ? 1.0 : 1.04); ph9 = s9.gb; phK = (R9 == 2.0 ? 0.8 : 1.25) * exp(-nd9 * 0.03);
      if (R9 == 3.0) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.86, 0.6), smoothstep(0.62, 0.85, vhN(vVhW.xz * 0.7 + 4.0)) * 0.6);
      if (R9 == 2.0) { float rn9 = vhN(vec2(pq.x * 5.0, vVhW.y * 0.35)); diffuseColor.rgb *= vec3(1.05, 0.98, 0.86) * mix(vec3(1.0), vec3(0.62, 0.53, 0.42), (1.0 - smoothstep(0.1, 1.1 + rn9 * 0.7, vVhW.y - vVhB9)) * 0.8); } // grime near the ground
      if (R9 == 4.0) diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.7, 0.55), (1.0 - smoothstep(0.0, 0.9, vVhW.y - vVhB9)) * 0.55); } }`;
const SURFACE = /* glsl */`
#ifdef VH_GRAIN
  { float nd9 = length(vViewPosition), f9 = 1.0 - smoothstep(26.0, 60.0, nd9); vec3 an9 = abs(vVhN9); vec2 pq = an9.x > an9.z ? vec2(vVhW.z, vVhW.y) : vec2(vVhW.x, vVhW.y); float R9 = floor(vRole9 + 0.5);
    if (f9 > 0.01) {
      if (R9 == 3.0) { float rw = vVhW.y / 0.17; float ri = floor(rw), rf = fract(rw); float cx9 = pq.x / 0.26 + mod(ri, 2.0) * 0.5; float ti = floor(cx9), tf = fract(cx9); float id = vhN(vec2(ti * 7.3 + 0.5, ri * 5.1 + 0.5)); float edge = smoothstep(0.0, 0.22, rf) * (0.75 + 0.25 * smoothstep(0.0, 0.1, tf) * smoothstep(1.0, 0.9, tf)); diffuseColor.rgb *= mix(1.0, (0.66 + 0.5 * id) * (0.5 + 0.6 * edge) , f9); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.86, 0.6), f9 * smoothstep(0.62, 0.85, vhN(vVhW.xz * 0.7 + 4.0)) * 0.6); }
      else if (R9 == 4.0) { float rw = vVhW.y / 0.34, ri = floor(rw), rf = fract(rw), cx9 = pq.x / 0.62 + vhN(vec2(ri * 3.7, 1.5)) * 2.0, ti = floor(cx9), tf = fract(cx9); float id = vhN(vec2(ti * 5.3 + 0.5, ri * 9.1 + 0.5)); float jt = smoothstep(0.0, 0.1, rf) * smoothstep(1.0, 0.92, rf) * smoothstep(0.0, 0.055, tf) * smoothstep(1.0, 0.955, tf); diffuseColor.rgb *= mix(1.0, (0.72 + 0.5 * id) * (0.5 + 0.55 * jt), f9 * 0.85); }
      else if (R9 == 2.0) { // limewash: even and warm, trowel marks up close, a few hairline cracks, grime near the ground. No broad blotches: on a shaded wall they read as clouds
        float mn9 = vhN(vVhW.xz * 0.09 + vVhW.y * 0.06) * 0.6 + vhN((vVhW.xz * 0.09 + vVhW.y * 0.06) * 3.7 + 1.7) * 0.4; vec2 gp9 = vec2(vVhW.x + vVhW.z, vVhW.y * 1.7 + vVhW.z * 0.3); diffuseColor.rgb /= (0.86 + 0.28 * mn9) * (0.8 + 0.24 * vhN(gp9 * 5.3) + 0.16 * vhN(gp9 * 19.0));
        float c9 = exp(-nd9 * 0.07), tr9 = vhN(vec2(pq.x * 9.0 + vhN(pq * 2.0) * 3.0, vVhW.y * 21.0)), cr9 = abs(vhN(pq * 1.7 + vhN(pq * 5.0) * 0.5) - 0.5), rn9 = vhN(vec2(pq.x * 5.0, vVhW.y * 0.35));
        diffuseColor.rgb *= vec3(1.06, 0.98, 0.84) * (1.0 - 0.16 * tr9 * c9) * (1.0 - 0.3 * c9 * (1.0 - smoothstep(0.0, 0.02, cr9))) * (0.94 + 0.08 * rn9);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.66, 0.58, 0.48), f9 * (1.0 - smoothstep(0.1, 1.1 + rn9 * 0.7, vVhW.y - vVhB9)) * 0.75); }
      else if (R9 == 9.0) { // bare stone: layered grain, pits, and a few dark cracks running through it
        vec3 p9 = vVhW * 1.0; float l9 = vhN(vec2(p9.x * 1.3 + p9.z * 1.1, p9.y * 7.0)) * 0.5 + vhN(vec2(p9.x * 9.0 - p9.y * 3.0, p9.z * 9.0 + p9.y * 5.0)) * 0.5, g9 = vhN(vec2(p9.x * 31.0 + p9.y * 17.0, p9.z * 31.0 - p9.y * 13.0)); vec2 cq = vec2(p9.x * 1.7 + p9.y * 1.1, p9.z * 1.7 - p9.y * 1.4); float ck9 = abs(vhN(cq + vhN(cq * 3.3) * 0.7) - 0.5); diffuseColor.rgb *= mix(1.0, (0.34 + 0.86 * l9 + 0.5 * g9) * (0.4 + 0.6 * smoothstep(0.0, 0.045, ck9)), f9); }
      else if (R9 == 1.0) { float gr = vhN(vec2((pq.x + vVhW.y * 0.02) * 26.0, vVhW.y * 1.6)) * 0.5 + vhN(vec2(pq.x * 1.8, vVhW.y * 24.0)) * 0.5; diffuseColor.rgb *= mix(1.0, 0.68 + 0.56 * gr, f9); }
    } }
#endif`;
export function modelMats(track, gfx) {
  const hT = gfx !== "low" && PHOTO.on ? houseTex() : null, base = { vertexColors: true, flatShading: false, roughness: 0.9, metalness: 0 };
  const solid = track(new THREE.MeshStandardMaterial(base)); solid.defines = gfx === "low" ? { VH_MACRO: "" } : { VH_MACRO: "", VH_GRAIN: "" };
  if (gfx !== "low") { solid.onBeforeCompile = (sh) => {
      sh.vertexShader = "attribute float _role;\nvarying float vRole9; varying vec3 vVhN9; varying float vVhB9;\n" + sh.vertexShader.replace("#include <fog_vertex>", "#include <fog_vertex>\n  vRole9 = _role; { mat4 im9 = modelMatrix;\n#ifdef USE_INSTANCING\n  im9 = modelMatrix * instanceMatrix;\n#endif\n  vVhN9 = normalize(mat3(im9) * normal); vVhB9 = im9[3].y; }");
      sh.fragmentShader = "varying float vRole9; varying vec3 vVhN9; varying float vVhB9;\n" + sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n" + (hT ? PSURF : SURFACE));
      if (hT) { sh.uniforms.vhHT = { value: hT }; sh.fragmentShader = "uniform highp sampler2DArray vhHT;\n" + sh.fragmentShader.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  if (phK > 0.01) { vec2 n9 = (ph9 * 2.0 - 1.0) * phK; normal = normalize(normal + (viewMatrix * vec4(phT * n9.x + vec3(0.0, 1.0, 0.0) * n9.y, 0.0)).xyz); }"); } };
    solid.customProgramCacheKey = () => "vh-model-surface2" + (hT ? "p" : ""); }
  const sway = track(new THREE.MeshStandardMaterial(Object.assign({}, base, { map: leafSheet(), alphaTest: 0.42, side: THREE.DoubleSide }))); sway.defines = gfx === "low" ? { VH_MACRO: "" } : { VH_MACRO: "", VH_LEAF: "" };
  {
    sway.onBeforeCompile = gfx === "low" ? () => {} : (sh) => {
      sh.uniforms.vhT = VH_TIME; sh.uniforms.vhWX = VH_WX;
      // the same gust that crosses the grass leans the crown over as it passes, and the outer leaves shiver in it
      sh.vertexShader = "uniform float vhT; uniform vec3 vhWX;\n" + GUST + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\n  { vec2 wp = instanceMatrix[3].xz; float ph = wp.x * 0.37 + wp.y * 0.23, k = max(position.y - 0.25, 0.0), gu = vhGust(wp), W9 = 1.0 + min(vhWX.z, 9.0) * 0.16; k *= k; vec2 bd = vec2(0.83, 0.56) * gu * gu * 0.075 * W9 + vec2(sin(vhT * 1.1 + ph) * 0.03, cos(vhT * 0.9 + ph) * 0.022); float sh9 = sin(vhT * 6.5 + ph + position.x * 21.0 + position.z * 17.0) * 0.007 * gu * W9 * step(0.03, length(position.xz)); bd = vec2(dot(bd, normalize(instanceMatrix[0].xz)), dot(bd, normalize(instanceMatrix[2].xz))); transformed.xz += bd * k + sh9; transformed.y += sh9 * 0.7; }\n#endif");
    };
    const f0 = sway.onBeforeCompile; sway.onBeforeCompile = (sh) => { f0(sh);
      // both faces of a leaf take the crown's light; anything right in front of the lens thins out so a tree never hides you
      sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, "float faceDirection = 1.0;"))
        .replace("#include <map_fragment>", "#include <map_fragment>\n  { float nd = length(vViewPosition); if (vMapUv.x > 0.5 && vMapUv.y < 0.5) diffuseColor.a *= smoothstep(1.4, 2.6, nd); if (nd < 8.0 && !(vMapUv.x > 0.5 && vMapUv.y < 0.5)) { float k9 = smoothstep(4.9, 7.6 - 1.8 * smoothstep(0.3, 0.55, length(vViewPosition.xy) / nd), nd); if (vMapUv.x < 0.03 && vMapUv.y < 0.03) { float ig = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (ig >= smoothstep(1.5, 2.0, nd)) discard; } else diffuseColor.a *= k9; } }"); };
    sway.customProgramCacheKey = () => gfx === "low" ? "vh-model-sway-l" : "vh-model-sway6";
  }
  const glow = track(new THREE.MeshStandardMaterial(Object.assign({}, base, { emissive: 0xffffff, emissiveIntensity: 0.0 })));
  return { solid, sway, glow };
}

// ---------- biomes: which trees grow in which Realm ----------
const BIOME = {
  ember: { trees: ["dead1", "dead2", "autumn1", "autumn2"], w: [4, 3, 1, 1], bush: ["bush1", "bush2"], rock: ["rock1", "rock2", "rock3"], tint: 0xe0c0a0 },
  stone: { trees: ["pine1", "pine2", "pine3", "broad2"], w: [3, 3, 2, 1], bush: ["bush1"], rock: ["rock3", "rock2", "rockmoss"], tint: 0xf0f2e8 },
  storm: { trees: ["pine3", "pine2", "dead1"], w: [4, 2, 1], bush: ["bush1", "bush2"], rock: ["rockmoss", "rock2"], tint: 0xe4f0e8 },
  light: { trees: ["birch1", "birch2"], w: [6, 1], bush: ["bush2", "bush1"], rock: ["rock1", "rock2", "rock3"], tint: 0xfff4d0 },
  frost: { trees: ["snowpine1", "snowpine2", "deadsnow"], w: [4, 3, 1], bush: ["bushsnow"], rock: ["rocksnow"], tint: 0xffffff },
  spirit: { trees: ["willow2", "willow1", "memory1"], w: [3, 2, 3], bush: ["bush1"], rock: ["rockmoss"], tint: 0xdce8f0 },
  shadow: { trees: ["fungus1", "fungus2"], w: [3, 2], bush: ["bush1"], rock: ["rock2", "rockmoss"], tint: 0xb8b8d0 },
  metal: { trees: ["dead1", "dead2", "pine3"], w: [4, 3, 1], bush: ["bush1"], rock: ["rock1", "rock2", "rock3"], tint: 0xe8d8cc },
  march: { trees: ["broad1", "broad2", "broad3", "pine1", "pine2"], w: [3, 3, 2, 2, 2], bush: ["bush1", "bush2"], rock: ["rock1", "rockmoss"], tint: 0xffffff }
};
let biome = BIOME.march;
export function setBiome(realm) { biome = BIOME[realm] || BIOME.march; }
export function biomeOf() { return biome; }
export function pickW(list, w, r) { let t = 0; for (let i = 0; i < list.length; i++) t += (w ? w[i] : 1); let x = r * t; for (let i = 0; i < list.length; i++) { x -= (w ? w[i] : 1); if (x <= 0) return list[i]; } return list[list.length - 1]; }

// register the nature models as instanced geometries on a scene kit (kit.g["m:broad1"], ...) so Batch can use them
export function kitModels(kit, gfx, track) {
  let coarse = false; try { coarse = matchMedia("(pointer:coarse)").matches; } catch (e) {}
  // the grown trees need no download, so every setting has them; far ones are a few big sprays (trees.js)
  if (!kit.tt) { const lowT = gfx === "low", lm = (track || ((x) => x))(new THREE.MeshLambertMaterial({ vertexColors: true, map: leafSheet(), alphaTest: 0.36, side: THREE.DoubleSide })); lm.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, "float faceDirection = 1.0;")); if (lowT) sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n  { float nd = length(vViewPosition); if (nd < 7.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= smoothstep(3.2, 7.0, nd)) discard; }"); /* a tree against the lens thins out, as it does on the other settings */ if (lowT) sh.fragmentShader = sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#if NUM_HEMI_LIGHTS > 0\n  totalEmissiveRadiance += (diffuseColor.rgb * 0.42 + vec3(0.012, 0.011, 0.008)) * dot(hemisphereLights[0].skyColor, vec3(0.33));\n#endif"); }; lm.customProgramCacheKey = () => "vh-tree-far" + (lowT ? 2 : 0); // Low draws these right up close, so their shaded side needs some light of its own
     kit.tt = lm; for (const r of Object.values(BIOME)) for (const k of r.trees.concat(r.bush)) if (!kit.g["t:" + k]) kit.g["t:" + k] = grow(k, 2); }
  if (gfx === "low" || kit.mm) return !!kit.mm;
  const N = LIB.nature; if (!N) return false;
  kit.mm = modelMats(track || ((x) => x), gfx);
  for (const pk of ["nature", "village", "castle", "dungeon"]) if (LIB[pk]) for (const k in LIB[pk].geo) kit.g["m:" + k] = pk === "nature" && grown(k) ? grow(k, coarse ? 1 : 0) : pk === "nature" && /broad|autumn|pine|birch|willow|bush/.test(k) ? leafy(k, LIB[pk].geo[k], coarse) : LIB[pk].geo[k];
  if (LIB.wild) for (const k in LIB.wild.geo) kit.g["m:" + k] = LIB.wild.geo[k];
  for (const k of ["ferns", "shrub", "nettle", "spike", "tall", "clump", "tuft"]) kit.g["m:" + k] = plant(k);
  kit.few = coarse; return true;
}

// one model tree (instanced through Batch): h is the height wanted, tc the scene's tree colour (a light tint toward it)
export function modelTree(B, x, y, z, h, tc, rand) {
  // a tree's kind and shape come from where it stands, so the far one and the near one are the same tree. (The scene's own dice are still
  // rolled the same number of times: battles play out as before.)
  const kit = B.kit, far = !kit.mm; if (!far) for (let i = 0; i < 5; i++) rand(); let q = (Math.imul(Math.round(x * 20) | 0, 73856093) ^ Math.imul(Math.round(z * 20) | 0, 19349663)) >>> 0; rand = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return (q >>> 8) / 16777216; }; rand();
  const k = pickW(biome.trees, biome.w, rand()), info = (LIB.nature && LIB.nature.info[k]) || {}, s = h * (0.85 + rand() * 0.3);
  const c = new THREE.Color(biome.tint); if (tc !== undefined && tc !== null) c.lerp(new THREE.Color(tc).multiplyScalar(2.2), 0.18);
  c.multiplyScalar(0.88 + rand() * 0.24);
  const wk = 0.86 + rand() * 0.24; B.add((far ? "t:" : "m:") + k, far ? kit.tt : kit.mm.sway, x, y, z, s * wk, s, s * wk, rand() * Math.PI * 2, c.getHex());
  return info;
}
// small plants never cast shadows (they would cost a second pass for specks nobody sees)
// one plant of this Realm's undergrowth, chosen by where it stands. A phone keeps to two kinds a Realm, so a wood costs two more draws and not five
export function undergrowth(B, x, z, s, n, lit) { const nm = Object.keys(BIOME).find((k) => BIOME[k] === biome) || "march", U = UNDER[nm], m = B.kit.few ? Math.min(2, U.k.length) : U.k.length, h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453), i = Math.floor(Math.abs(Math.sin(Math.floor(x / 7) * 3.1 + Math.floor(z / 7) * 7.7 + n) * 999)) % m, j = h % 1 < 0.7 ? i : (i + 1) % m, c = new THREE.Color(U.t[j]).multiplyScalar((lit || 1) * (0.82 + ((h * 7) % 1) * 0.3)); B.add("m:" + U.k[j], B.kit.mm.sway, x, 0, z, s, s * (0.85 + ((h * 3) % 1) * 0.3), s, (h % 1) * 6.283, c.getHex(), { noShadow: true }); }
const NOSH = {  grass: 1, flowers: 1, fern: 1, bush1: 1, bush2: 1, bushsnow: 1 };
export function modelProp(B, key, mat, x, y, z, s, ry, col) { B.add("m:" + key, mat || B.kit.mm.solid, x, y, z, s, s, s, ry || 0, col, NOSH[key] ? { noShadow: true } : undefined); }
