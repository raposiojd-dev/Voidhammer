// Heads (30 Dec): sculpted faces in place of the pack's card-cut ones. Twelve were shaped offline from smooth-blended forms (skull, brow, sockets,
// lids, nose, lips, jaw, ears) and stored as a table of radii, so the same face can be drawn with a few thousand points up close or a few hundred
// in a battle line, and as one small sheet: skin tone, the direction of the surface, and where hair, eyes and beard lie. Hair is grown from strips.
import * as THREE from "./three.module.min.js";
export const heads = { done: false, R: null, tex: null };
const NU = 97, NV = 73, NF = 12, CY = 0.115, PI = Math.PI;
const A = (u) => PI * (0.3 * u + 0.7 * u * u * u), E = (w) => PI / 2 * (0.45 * w + 0.55 * w * w * w) - 0.03 * (1 - w * w);
const inv = (f, y) => { let a = -1, b = 1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (f(m) < y) a = m; else b = m; } return (a + b) / 2; };
let job = null;
export function loadHeads() {
  return job || (job = Promise.all([
    fetch(new URL("./assets/people/faces/faces.bin", import.meta.url)).then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }),
    new THREE.TextureLoader().loadAsync(new URL("./assets/people/faces/faces.webp", import.meta.url).href)
  ]).then(([b, t]) => { heads.R = new Uint16Array(b); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.minFilter = THREE.LinearMipmapLinearFilter; heads.tex = t; heads.done = true; }).catch(() => { job = null; }));
}
// how far the skin is from the middle of the head, looking out along (x, y, z)
function radius(f, x, y, z) {
  const l = Math.hypot(x, y, z) || 1, u = (inv(A, Math.atan2(x, z)) + 1) / 2 * (NU - 1), v = (inv(E, Math.asin(y / l)) + 1) / 2 * (NV - 1), i = Math.min(NU - 2, u | 0), j = Math.min(NV - 2, v | 0), a = u - i, b = v - j, o = f * NU * NV + j * NU + i, R = heads.R;
  return ((R[o] * (1 - a) + R[o + 1] * a) * (1 - b) + (R[o + NU] * (1 - a) + R[o + NU + 1] * a) * b) / 200000;
}
const GEO = {}; // skin meshes, shared by everyone with that face
const LOD = [[64, 54], [40, 36], [22, 20]];
function skinGeo(f, lod) {
  const k = f + "|" + lod; if (GEO[k]) return GEO[k]; const [n, m] = LOD[lod], P = [], N = [], U = [], I = [];
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1, w = j / m * 2 - 1, a = A(u), e = E(w), x = Math.sin(a) * Math.cos(e), y = Math.sin(e), z = Math.cos(a) * Math.cos(e), gu = i / n * (NU - 1), gv = j / m * (NV - 1), p = Math.min(NU - 2, gu | 0), q = Math.min(NV - 2, gv | 0), s = gu - p, t = gv - q, o = f * NU * NV + q * NU + p, R = heads.R, r = ((R[o] * (1 - s) + R[o + 1] * s) * (1 - t) + (R[o + NU] * (1 - s) + R[o + NU + 1] * s) * t) / 200000; P.push(x * r, CY + y * r, z * r); N.push(x, y, z); U.push((u * 0.5 + 0.5) * 0.992 + 0.004, 1 - ((w * 0.5 + 0.5) * 0.992 + 0.004)); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
  const uv = new Float32Array(U.length); for (let i = 0; i < U.length; i += 2) { uv[i] = U[i] / 3; uv[i + 1] = (f + U[i + 1]) / NF; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setIndex(I); g.computeBoundingSphere(); return (GEO[k] = g);
}
// skin: the sheet's tone times this person's colour, warmed where light turns away, damp on the lips and eyes, with hair painted under the hair
export function skinMat(o) { // o: skin, hair, beard 0..1, bald 0..1
  const m = new THREE.MeshStandardMaterial({ map: heads.tex, roughness: 0.6, metalness: 0 }); m.defines = { VH_SKIN: "" }; m.userData.vhEnv = 1;
  const u = { skC: { value: new THREE.Color(o.skin) }, haC: { value: new THREE.Color(o.hair) }, hk: { value: new THREE.Vector2(o.beard || 0, o.bald || 0) } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = "varying float vHy;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vHy = position.y;");
    s.fragmentShader = "uniform mat3 normalMatrix;\nuniform vec3 skC, haC; uniform vec2 hk; vec3 mk; float skK; varying float vHy;\n" + s.fragmentShader
      .replace("#include <map_fragment>", `vec4 sampledDiffuseColor = texture2D(map, vMapUv); vec3 tn = pow(sampledDiffuseColor.rgb, vec3(2.2)); mk = texture2D(map, vMapUv + vec2(0.66667, 0.0)).rgb; mk.r *= 1.0 - hk.y * smoothstep(0.142, 0.178, vHy + (mk.b - 0.5) * 0.004 + (tn.g - 0.4) * 0.05);
        float bd = clamp(mk.b * hk.x, 0.0, 1.0), hh = clamp(max(mk.r, bd), 0.0, 1.0) * (1.0 - mk.g); skK = 1.0 - max(hh, mk.g); vec3 sk = tn / 0.62 * skC; sampledDiffuseColor.rgb = mix(mix(sk, haC * 0.34 * (0.5 + tn.r), hh), tn * vec3(0.66, 0.63, 0.6), mk.g); diffuseColor.rgb *= sampledDiffuseColor.rgb;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(0.85, 0.6, skK), 0.09, mk.g);")
      .replace("#include <normal_fragment_maps>", "normal = normalize(normalMatrix * (texture2D(map, vMapUv + vec2(0.33333, 0.0)).xyz * 2.0 - 1.0));")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { float w9 = dot(normal, directionalLights[0].direction); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(0.24, 0.10, 0.065) * smoothstep(-0.45, 0.1, w9) * smoothstep(0.65, 0.05, w9) * skK * 0.14; }
        #endif`); };
  m.customProgramCacheKey = () => "vh-skin"; return m;
}
// one strip of hair: many strands side by side, ragged at the tip
let STR = null;
export function strandTex() {
  if (STR) return STR; const c = document.createElement("canvas"); c.width = 128; c.height = 256; const x = c.getContext("2d"); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 150; i++) { const X = 6 + r() * 116, ed = Math.abs(X - 64) / 64, L = 256 * (1 - Math.pow(r(), 1.6) * 0.42 - ed * ed * 0.26), v = 105 + r() * 150 | 0, dx = (r() - 0.5) * 16; x.strokeStyle = "rgb(" + v + "," + v + "," + v + ")"; x.lineWidth = 1.5 + r() * 2.6; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X + dx * 0.2, L * 0.4, X + dx, L * 0.7, X + dx * 0.7 - (X - 64) * 0.16, L); x.stroke(); }
  STR = new THREE.CanvasTexture(c); STR.flipY = false; STR.colorSpace = THREE.SRGBColorSpace; STR.anisotropy = 4; return STR;
}
export function hairMat(hex) { const m = new THREE.MeshStandardMaterial({ color: hex, map: strandTex(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.62, vertexColors: true });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", THREE.ShaderChunk.normal_fragment_begin.replace(/float faceDirection = [^;]+;/, "float faceDirection = 1.0;")).replace("#include <normal_fragment_maps>", "{ float q9 = fract(vMapUv.x * 9.0) - 0.5; vec3 sd = normalize(dFdx(-vViewPosition) * dFdy(vMapUv.y) - dFdy(-vViewPosition) * dFdx(vMapUv.y) + 1e-6); normal = normalize(normal + sd * q9 * 0.5); float nv = dot(normal, normalize(vViewPosition)); if (nv < 0.4) normal = normalize(normal + normalize(vViewPosition) * (0.4 - nv)); }"); };
  m.customProgramCacheKey = () => "vh-hair"; return m; }

const V = (x, y, z) => new THREE.Vector3(x, y, z), HG = {};
//        flow over the scalp, strip length, lift off the skin, width, rows, how straight it falls
const STYLE = {
  crop: { len: [0.045, 0.06], lift: 0.0065, w: 0.021, n: 92, flow: "fwd", fall: 0.12 }, back: { len: [0.075, 0.11], lift: 0.010, w: 0.021, n: 96, flow: "back", fall: 0.2 }, side: { len: [0.07, 0.10], lift: 0.012, w: 0.022, n: 98, flow: "side", fall: 0.3 },
  shaggy: { len: [0.075, 0.11], lift: 0.013, w: 0.022, n: 112, flow: "rad", fall: 0.45 }, mane: { len: [0.17, 0.24], lift: 0.012, w: 0.024, n: 108, flow: "back", fall: 0.62 }, fringe: { len: [0.04, 0.06], lift: 0.006, w: 0.02, n: 60, flow: "rad", fall: 0.4, top: 0.165 },
  long: { len: [0.27, 0.36], lift: 0.011, w: 0.026, n: 118, flow: "part", fall: 0.85 }, tied: { len: [0.09, 0.12], lift: 0.008, w: 0.022, n: 100, flow: "knot", fall: 0, tail: 1 }, bun: { len: [0.09, 0.12], lift: 0.008, w: 0.022, n: 100, flow: "knot", fall: 0, bun: 1 }, bob: { len: [0.13, 0.17], lift: 0.013, w: 0.025, n: 112, flow: "part", fall: 0.75 }, braid: { len: [0.09, 0.12], lift: 0.008, w: 0.022, n: 100, flow: "knot", fall: 0, braid: 1 }
};
export const STYLES = { m: ["crop", "back", "side", "shaggy", "mane", "fringe"], f: ["long", "tied", "bun", "bob", "braid"] };
export function hairGeo(f, style, beard, lod) {
  const key = [f, style, beard, lod].join("|"); if (HG[key]) return HG[key]; const P = [], N = [], C = [], U = [], I = []; let sd = 7 + f * 31; const r = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; }, rr = (a, b) => a + r() * (b - a), O = V(0, CY, 0), q = V(0, 0, 0), segs = lod === 2 ? 2 : lod ? 3 : 5, dens = lod === 2 ? 0.34 : lod ? 0.62 : 1, fat = lod === 2 ? 1.9 : lod ? 1.22 : 1.06;
  const at = (a, e) => { const d = V(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); return d.multiplyScalar(radius(f, d.x, d.y, d.z)).add(O); };
  let trim = !!STYLE[style] && STYLE[style].fall < 0.6; const sm01 = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }; // short hair ends at the nape: no loose strips under the jaw
  const strip = (p, d, len, lift, w, fall, tone, free) => { // follow the skull, then hang
    const b = P.length / 3, st = len / segs; d = d.clone().normalize(); p = p.clone();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs; q.copy(p).sub(O); const R = q.length(), k = radius(f, q.x, q.y, q.z), up = q.clone().multiplyScalar(1 / R), want = k + lift * (0.25 + 0.75 * Math.min(1, t * 2.4)); if (!free || R < want) { if (R < want || p.y > 0.02 && fall < 0.5) p.copy(O).addScaledVector(up, R < want ? want : Math.min(R, want + lift * t)); }
      const n = up.clone(); if (p.y < 0.03) { n.y *= 0.3; n.normalize(); } const s = d.clone().cross(n).normalize(), W = w * fat * (0.28 + 0.72 * Math.min(1, t * 3)) * (1 - t * t * 0.25) * 0.5 * (trim ? sm01((p.y - 0.002) / 0.07) : 1);
      for (const m of [-1, 1]) { P.push(p.x + s.x * W * m, p.y + s.y * W * m, p.z + s.z * W * m); const nn = n.clone().addScaledVector(s, m * 0.35).normalize(); N.push(nn.x, nn.y, nn.z); const c = tone * (0.62 + 0.38 * Math.min(1, t * 2.2 + 0.1)); C.push(c, c, c); U.push(m > 0 ? 1 : 0, t); }
      if (i < segs) { const v = b + i * 2; I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
      d.addScaledVector(up, -d.dot(up) * 0.9); d.y -= fall * st * 16; if (p.y < 0.06 && fall > 0.5) { d.x *= 0.75; d.z = d.z * 0.7 - (p.z < -0.02 ? 0.0 : 0.05); d.y -= 0.6; } d.normalize(); p.addScaledVector(d, st);
    } };
  const S = STYLE[style];
  if (S && S.flow !== "part" && !S.top) { const m = Math.max(11, Math.round(34 * dens)); for (let i = 0; i < m; i++) { // the hairline itself, so no bare paint shows at the front
    const a = ((i + 0.5) / m - 0.5) * 2.1, hy = 0.1765 + rr(-0.004, 0.012) - 0.004 * Math.exp(-a * a * 40) + 0.007 * Math.exp(-(Math.abs(a) - 0.42) * (Math.abs(a) - 0.42) * 30) - Math.abs(a) * 0.012; let lo = 0.2, hi = 1.4; for (let k = 0; k < 12; k++) { const e = (lo + hi) / 2; if (at(a, e).y < hy) lo = e; else hi = e; } const p = at(a, lo), d = S.flow === "fwd" ? V(p.x * 4 + 0.3, -0.1, 0.55) : S.flow === "side" ? V(p.x > 0.022 ? 1 : -1, 0.35, -0.12) : S.flow === "rad" ? V(p.x * 6, -0.5, 0.6) : V(p.x * 1.2, 0.75, -0.7); strip(p, d, S.flow === "knot" ? 0.12 : rr(S.len[0], S.len[1]) * (S.flow === "fwd" ? 0.55 : S.flow === "rad" ? 0.42 : 0.9), S.lift * 0.8, S.w * 0.85, S.flow === "rad" ? S.fall : S.fall * 0.5, rr(0.82, 1.06), false); } }
  if (S) { const n = Math.round(S.n * dens), kn = V(0, 0.135, -0.112);
    for (let i = 0; i < n; i++) { // roots spread evenly over the scalp, the lowest first so the upper hair lies over them
      const t = (i + 0.5) / n, e0 = -0.28 + 1.78 * Math.pow(t, 0.85), a = i * 2.39996 + r() * 0.3, e = Math.min(1.5, e0), wr = Math.atan2(Math.sin(a), Math.cos(a)), aa = Math.abs(wr); const p = at(wr, e);
      if (p.z > 0.045 && p.y < 0.181 - Math.max(0, Math.abs(p.x) - 0.02) * 0.35 || p.z > -0.004 && p.z <= 0.045 && p.y < 0.142 || p.y < 0.058 && p.z > -0.03 || p.y < 0.045) { if (p.z > 0.03 && e > 0.3 || p.z <= 0.03 && p.y > 0.1) { p.y += 0; } else continue; if (p.z > 0.045) { const q2 = at(wr, Math.min(1.45, e + 0.32)); if (q2.y < 0.178) continue; p.copy(q2); } else if (p.z > -0.004) continue; }
      if (S.top && p.y > S.top - 0.0) continue; const u = p.clone().sub(O).normalize(); let d;
      if (S.flow === "back") d = V(p.x * 1.5, 0.12, -1); else if (S.flow === "fwd") d = p.z > 0.02 ? V(p.x * 5 + 0.25, 0.1, 0.7) : V(p.x * 3, -1, -0.2); else if (S.flow === "side") d = V(p.x > 0.022 ? 1 : -1, p.x > 0.022 ? -0.5 : 0.25, p.z > 0.03 ? 0.35 : -0.5); else if (S.flow === "rad") { const cr = V(0.01, 0.2, -0.045); d = p.clone().sub(cr); d.y -= 0.03; } else if (S.flow === "knot") d = kn.clone().sub(p).addScaledVector(u, 0.02); else d = V(p.x > 0.004 ? 1 : -1, -0.15, p.z > 0 ? -0.35 : -0.7);
      const sh = S.flow === "rad" && p.z > 0.02 ? 0.55 : 1, len = sh * (S.flow === "knot" ? Math.min(0.17, p.distanceTo(kn) * 1.12) : rr(S.len[0], S.len[1]) * (S.flow === "part" ? 1 - Math.max(0, 0.1 - p.y) * 1.2 : 1)); strip(p, d.normalize(), len, S.lift * rr(0.75, 1.35) * (0.55 + 0.6 * t), S.w * rr(0.85, 1.2), S.fall, rr(0.78, 1.1), S.fall > 0.5); }
    const lump = (c, rx, ry, tone, m, tw) => { for (let i = 0; i < m; i++) { const a = i / m * PI * 2, b0 = P.length / 3, sg = lod === 2 ? 2 : 4; for (let j = 0; j <= sg; j++) { const th = j / sg * PI, an = a + th * tw, nx = Math.sin(th) * Math.cos(an), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(an), W = rx * 1.25 * Math.max(0.25, Math.sin(th)) * PI / m; for (const s of [-1, 1]) { P.push(c.x + nx * rx - Math.sin(an) * W * s, c.y + ny * ry, c.z + nz * rx + Math.cos(an) * W * s); N.push(nx, ny, nz); const k = tone * (0.6 + 0.4 * Math.sin(th)); C.push(k, k, k); U.push(s > 0 ? 0.8 : 0.2, 0.1 + j / sg * 0.4); } if (j < sg) { const v = b0 + j * 2; I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); } } } };
    if (S.bun) lump(V(0, 0.142, -0.128), 0.041, 0.036, 1, lod === 2 ? 7 : 14, 1.6);
    if (S.tail) for (let i = 0; i < Math.round(16 * dens); i++) strip(V(rr(-0.012, 0.012), 0.137, -0.115), V(rr(-0.25, 0.25), -0.2, -1), rr(0.24, 0.31), 0.02, 0.022, 0.75, rr(0.8, 1.1), true);
    if (S.braid) { let p = V(0.012, 0.118, -0.118); const n9 = 13; for (let i = 0; i < n9; i++) { const t = i / (n9 - 1); lump(p.clone().add(V((i % 2 ? 1 : -1) * 0.0045, 0, 0)), 0.021 * (1 - t * 0.42), 0.0245, i % 2 ? 0.86 : 1.02, lod === 2 ? 4 : 7, i % 2 ? 0.9 : -0.9); p.y -= 0.022; p.x += 0.0045 * Math.min(1, t * 2); p.z += t < 0.3 ? 0.002 : 0.0005; } } }
  trim = false;
  if (beard > 1) { // 2 trimmed, 3 full, 4 long, 5 moustache alone
    const n = Math.round([0, 0, 96, 120, 120, 0][beard] * Math.max(dens, lod === 1 ? 0.85 : 0.3)), L = [0, 0, 0.026, 0.05, 0.105, 0][beard]; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = (i % 2 ? 1 : -1) * (0.05 + 1.42 * Math.pow(r(), 0.9)), aa = Math.abs(a), e = rr(-0.83, aa > 0.75 ? 0.0 + (aa - 0.75) * 0.25 : -0.5 - (aa < 0.3 ? 0.08 : 0)); const p = at(a, e); if (p.y > 0.107 || p.y > 0.05 && Math.abs(p.x) < 0.03) continue; strip(p, V(p.x * 3, -1, p.z > 0.05 ? 0.42 : 0.1), L * rr(0.7, 1.15) * (aa > 0.9 ? 0.62 : 1), 0.006, lod === 1 ? 0.0095 : 0.0115, 0.35, rr(0.75, 1.08), beard === 4); }
    for (let i = 0; i < Math.round(12 * Math.max(0.6, dens)); i++) { const s = i % 2 ? 1 : -1, x = s * rr(0.001, 0.013); const p = V(x, 0.0755, 0.105); const d = p.clone().sub(O); p.copy(O).addScaledVector(d.normalize(), radius(f, d.x, d.y, d.z)); strip(p, V(s, -0.42, -0.12), beard > 2 ? 0.038 : 0.03, 0.0048, 0.0105, 0.32, rr(0.8, 1.05)); } }
  const g = new THREE.BufferGeometry(); if (!I.length) return (HG[key] = null); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeBoundingSphere(); return (HG[key] = g);
}
// o: face 0..11, skin, hair, style (null under a helm), beard 0..5, lod 0..2
export function buildHead(ck, o) {
  const M = ck.headMats || (ck.headMats = new Map()), get = (k, mk) => { if (!M.has(k)) M.set(k, ck.track(mk())); return M.get(k); }, bald = o.style === "fringe" ? 1 : 0, bk = [0, 0.3, 0.7, 0.85, 0.85, 0.1][o.beard || 0];
  const s = new THREE.Mesh(skinGeo(o.face, o.lod), get("s" + [o.skin, o.hair, bk, bald], () => skinMat({ skin: o.skin, hair: o.hair, beard: bk, bald }))); s.castShadow = true;
  const h = hairGeo(o.face, o.style, o.beard || 0, o.lod); if (h) { const m = new THREE.Mesh(h, get("h" + o.hair, () => hairMat(o.hair))); m.castShadow = o.lod < 2; s.add(m); } return s;
}
