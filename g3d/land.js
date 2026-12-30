// The shape of the country (30 Dec): real mountains round the world and rolling hills to walk over.
// Both were sculpted once, offline: layered noise and ridged ranges bent by warping, then one million two hundred thousand
// raindrops run down them to cut gullies, valleys and fans, and rock slumped wherever a face stood too steep. The game only
// reads the finished heights (two small lossless pictures) and draws them, so none of that work happens on the phone.
import * as THREE from "./three.module.min.js";
import { mergeGeometries } from "./lib/BufferGeometryUtils.js";
import { NOISE, mountains } from "./art.js";

const N = 1025, LO = -0.17, HI = 143, SPAN = 800; // the range: 800 across, heights LO..HI
const FORT = [-262, 60], CROWN = [232, -226];
export const land = { h: null, hills: null, M: 512 };
const pic = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = new URL(u, import.meta.url).href; });
const px = (i) => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
let job = null;
// loaded with the models, before a scene is built; if it can't be had the old hills and no range stand in
export function landReady() {
  return job || (job = Promise.all([
    pic("./assets/land/range.webp").then((i) => { const d = px(i), h = new Float32Array(N * N); for (let k = 0; k < h.length; k++) h[k] = LO + ((d[k * 4] << 5) | (d[k * 4 + 1] >> 3)) / 8191 * (HI - LO); land.h = h; }).catch(() => { job = null; }),
    pic("./assets/land/hills.webp").then((i) => { const d = px(i), h = new Float32Array(512 * 512); for (let k = 0; k < h.length; k++) h[k] = ((d[k * 4] << 4) | (d[k * 4 + 1] >> 4)) / 4095; land.hills = h; }).catch(() => { job = null; })
  ]).then(() => { land.done = true; }));
}
export const skyline = (track, realm, P, fog, sun, seed, opt) => land.h ? ranges(track, realm, P, fog, sun, seed, opt) : mountains(track, realm, P, fog, sun, seed);
// height of the rolling country at a tile corner, 0..1; the tile repeats every 512
export function hillAt(i, j) { return land.hills[(j & 511) * 512 + (i & 511)] * 0.74 + land.hills[(j * 3 + 91 & 511) * 512 + (i * 3 + 37 & 511)] * 0.26; }

let tH = null, tN = null; // height and slope pictures, made once and shared by every scene
function maps() {
  if (tH) return; const h = land.h, a = new Uint16Array(N * N), b = new Uint8Array(N * N * 4), c = 2 * SPAN / (N - 1);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i; a[k] = THREE.DataUtils.toHalfFloat(h[k]);
    const x = (h[k - (i ? 1 : 0)] - h[k + (i < N - 1 ? 1 : 0)]) / c, z = (h[k - (j ? N : 0)] - h[k + (j < N - 1 ? N : 0)]) / c, l = 1 / Math.hypot(x, 1, z);
    b[k * 4] = (x * l * 0.5 + 0.5) * 255; b[k * 4 + 1] = l * 255; b[k * 4 + 2] = (z * l * 0.5 + 0.5) * 255; b[k * 4 + 3] = 255;
  }
  tH = new THREE.DataTexture(a, N, N, THREE.RedFormat, THREE.HalfFloatType); tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.needsUpdate = true;
  tN = new THREE.DataTexture(b, N, N); tN.minFilter = THREE.LinearMipmapLinearFilter; tN.magFilter = THREE.LinearFilter; tN.generateMipmaps = true; tN.anisotropy = 4; tN.needsUpdate = true;
}
// where the ranges shade each other and how open each hollow is to the sky, for this sun
function shade(sx, sy, sz, hs) {
  const n = 257, st = 4, h = land.h, o = new Uint8Array(n * n * 4), cell = SPAN / (n - 1), q = Math.hypot(sx, sz) || 1, dx = sx / q, dz = sz / q, up = Math.max(0.42, Math.min(0.85, sy / q)) / hs, lo = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) lo[j * n + i] = h[j * st * N + i * st];
  const sat = new Float64Array((n + 1) * (n + 1)); for (let j = 0; j < n; j++) { let r = 0; for (let i = 0; i < n; i++) { r += lo[j * n + i]; sat[(j + 1) * (n + 1) + i + 1] = sat[j * (n + 1) + i + 1] + r; } }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const y0 = lo[j * n + i]; let lit = 1;
    for (let k = 1; k < 44; k++) { const x = i + dx * k * 1.2, z = j + dz * k * 1.2; if (x < 0 || z < 0 || x >= n - 1 || z >= n - 1) break; const X = x | 0, Z = z | 0, u = x - X, v = z - Z, g = (lo[Z * n + X] * (1 - u) + lo[Z * n + X + 1] * u) * (1 - v) + (lo[(Z + 1) * n + X] * (1 - u) + lo[(Z + 1) * n + X + 1] * u) * v, over = g - (y0 + k * 1.2 * cell * up); if (over > 0) { lit = Math.min(lit, 1 - over / (1 + k * 0.16)); if (lit <= 0) { lit = 0; break; } } }
    const a = Math.max(0, i - 6), b = Math.min(n, i + 7), c = Math.max(0, j - 6), d = Math.min(n, j + 7), m = (sat[d * (n + 1) + b] - sat[c * (n + 1) + b] - sat[d * (n + 1) + a] + sat[c * (n + 1) + a]) / ((b - a) * (d - c));
    o[(j * n + i) * 4] = lit * 255; o[(j * n + i) * 4 + 1] = Math.max(0, Math.min(1, 0.72 + (y0 - m) * 0.022)) * 255; o[(j * n + i) * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(o, n, n); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

// per Realm: how tall, how much snow (0 none, 1 to the foot), grass on the low slopes, rock, high rock, layered strata
const LOOK = {
  ember: [1, 0, 0x5a4a2c, 0x5e3d30, 0x2e2424, 0.5], stone: [1.14, 0.42, 0x56623a, 0x77736b, 0x8d8a86, 0.35], storm: [1.06, 0.3, 0x3f5a42, 0x4c5a66, 0x5d6b78, 0.15], light: [0.72, 0.12, 0xa8903c, 0xc0a878, 0xe2d2a8, 0.4], frost: [1.16, 1, 0x7f96a0, 0x64788a, 0x88a2b4, 0.1],
  spirit: [0.86, 0.2, 0x3e5a4c, 0x68746e, 0x8c9690, 0.1], shadow: [1.02, 0, 0x24232e, 0x2e2c3a, 0x413d54, 0.2], metal: [0.92, 0, 0x4a3a30, 0x54423a, 0x33302f, 0.6], march: [0.84, 0.1, 0x5e5a34, 0x6a5a4c, 0x7a6e62, 0.35]
};
const HAZE = `
uniform vec3 fogC, sunC, sunD; uniform float hz;
vec3 vhAir(vec3 c, float d, float y, vec3 dir){ // distance washes colour out, mist lies in the valleys, and the air glows round the sun
  float a = 1.0 - exp(-d * 0.0021 * hz * hz), m = exp(-max(y, 0.0) / 17.0) * smoothstep(60.0, 190.0, d) * min(0.94, 0.62 * hz); float f = 1.0 - (1.0 - a) * (1.0 - m);
  vec3 air = fogC * (1.0 + 0.16 / (hz * hz) * smoothstep(0.0, 60.0, y)) + sunC * pow(max(dot(dir, sunD), 0.0), 5.0) * 0.16; return mix(c, air, f); }`;
const LIT = `uniform sampler2D tS; uniform vec3 skyC, sunL, grass, rock, high; uniform float snow, strata, hs, fine; uniform highp sampler2D vhNT; varying vec2 vM; varying vec3 vW;
float ns(vec2 p){ vec2 i = floor(p), f = p - i; return texture2D(vhNT, (mod(i, 256.0) + f*f*(3.0-2.0*f) + 0.5) / 256.0).r; }`;

// the ranges on the horizon. Same calls as the old mountains(): tick(x, z) each frame, tint(colour) for night.
export function ranges(track, realm, P, fogCol, sunDir, seed, opt) {
  opt = opt || {}; const grp = new THREE.Group(); grp.userData.tick = (x, z) => { grp.position.x = x; grp.position.z = z; }; grp.userData.tint = () => {};
  if (!land.h) return grp; maps();
  const q = { low: [360, 34], medium: [600, 56], high: [960, 84], ultra: [1920, 150] }[opt.q || "high"], K = LOOK[realm] || LOOK.march, ang = seed * 0.77, ca = Math.cos(ang), sa = Math.sin(ang), hs = K[0], sd = sunDir.clone().normalize(); if (sd.y < 0.35) { sd.y = 0.35; sd.normalize(); }
  const SH = shade(sd.x * ca + sd.z * sa, sd.y, -sd.x * sa + sd.z * ca, hs), sun = new THREE.Color(P.sun), C = (x) => new THREE.Color(x), tn = C(0xffffff), nk = opt.dark || 1;
  const uni = { tH: { value: tH }, tN: { value: tN }, tS: { value: SH }, vhNT: { value: NOISE }, off: { value: new THREE.Vector2() }, rot: { value: new THREE.Vector2(ca, sa) }, hs: { value: hs }, base: { value: opt.base === undefined ? -7 : opt.base }, fogC: { value: C(fogCol) }, sunC: { value: sun }, sunD: { value: sd }, sunL: { value: sun.clone().multiplyScalar((P.sunI || 2) * 0.27 * nk) }, skyC: { value: C(P.hemi === undefined ? 0xffffff : P.hemi).lerp(C(P.sky || 0x8090a0), 0.4).multiplyScalar(0.42 * nk) },
    grass: { value: (opt.ground ? opt.ground.clone() : C(P.ground)).lerp(C(K[2]), opt.ground ? 0.3 : 0.62) }, rock: { value: C(P.stone).lerp(C(K[3]), 0.62) }, high: { value: C(K[4]) }, snow: { value: K[1] }, strata: { value: K[5] }, fine: { value: opt.q === "low" ? 0 : 1 }, hz: { value: opt.haze || 1 }, tint: { value: tn } };
  const VS = `uniform sampler2D tH; uniform vec2 off, rot; uniform float hs, base; varying vec2 vM; varying vec3 vW;
    void main(){ vec2 m = vec2(position.x * rot.x + position.z * rot.y, -position.x * rot.y + position.z * rot.x) + off; vM = m; float h = texture2D(tH, m / ${SPAN}.0 * ${(N - 1) / N} + 0.5).r * hs; vec4 w = modelMatrix * vec4(position.x, base + h + position.y, position.z, 1.0); vW = vec3(position.x, h, position.z); gl_Position = projectionMatrix * viewMatrix * w; }`;
  const m = track(new THREE.ShaderMaterial({ fog: false, uniforms: uni, vertexShader: VS, fragmentShader: `uniform sampler2D tN; uniform vec2 rot; uniform vec3 tint;
    ${LIT} ${HAZE}
    void main(){
      vec2 uv = vM / ${SPAN}.0 * ${(N - 1) / N} + 0.5; vec3 t = texture2D(tN, uv).xyz; vec3 n = normalize(vec3((t.x * 2.0 - 1.0) * hs, t.y, (t.z * 2.0 - 1.0) * hs)); vec2 s = texture2D(tS, uv).rg; float y = vW.y, dist = length(vW.xz);
      float st = 1.0 - n.y, s0 = st, a = ns(vM * 0.05 + 7.0), b = 0.5, c = 0.5;
      if (fine > 0.5) { vec2 p = abs(n.x) > abs(n.z) ? vec2(vM.y, y * 1.3) : vec2(vM.x, y * 1.3); p = mix(vM, p, smoothstep(0.12, 0.4, st)); b = ns(p * vec2(0.62, 0.3)); c = ns(p * vec2(1.7, 0.9) + 31.0); float e = 1.0 - smoothstep(0.4, 1.3, fwidth(p.x) * 1.7);
        float hb = (b * 0.9 + c * 0.36 * e) * smoothstep(0.16, 0.42, st) * 1.5; vec3 pw = vec3(vM.x, y, vM.y), dx = dFdx(pw), dy = dFdy(pw), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); n = normalize(abs(det) * n - sign(det) * (dFdx(hb) * r1 + dFdy(hb) * r2) * 0.75 + n * 1e-5); }
      float hi = y + (a - 0.5) * 26.0 + (b - 0.5) * 9.0, band = ns(vec2(y * 0.42 + (a - 0.5) * 5.0 + vM.x * 0.012, 3.0)); st = s0;
      vec3 rk = mix(rock, high, smoothstep(26.0, 84.0, hi)) * (0.68 + b * 0.42 + c * 0.22); rk *= mix(1.0, 0.66 + band * 0.72, strata * smoothstep(0.1, 0.35, st));
      vec3 gr = grass * (0.72 + a * 0.34 + c * 0.2); vec3 scree = mix(rk, grass, 0.3) * 1.16;
      vec3 k = mix(gr, scree, smoothstep(0.1, 0.24, st + (a - 0.5) * 0.1 + (b - 0.5) * 0.05 + smoothstep(18.0, 60.0, hi) * 0.2)); k = mix(k, rk, smoothstep(0.2, 0.4, st + (b - 0.5) * 0.07 + smoothstep(40.0, 80.0, hi) * 0.12));
      if (snow > 0.0) { float line = mix(96.0, 8.0, snow); k = mix(k, vec3(0.8, 0.86, 0.95), smoothstep(line - 7.0, line + 9.0, hi + s.g * 6.0) * smoothstep(0.52 + snow * 0.1, 0.3 + snow * 0.08, st + (b - 0.5) * 0.16)); }
      vec3 sdm = vec3(sunD.x * rot.x + sunD.z * rot.y, sunD.y, -sunD.x * rot.y + sunD.z * rot.x); float l = max(dot(n, sdm), 0.0) * s.r;
      vec3 col = k * (sunL * l * 1.25 + skyC * (0.45 + 0.55 * n.y) * (0.35 + 0.65 * s.g) + sunL * 0.05); vec3 dir = normalize(vec3(vW.x, y, vW.z));
      gl_FragColor = vec4(vhAir(col, dist, y, dir) * tint, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  const sunL0 = uni.sunL.value.clone();
  // rings that widen with distance, cut into twelve wedges so the ones behind you are never drawn
  const [A, B] = q, S = 12, a1 = A / S, R0 = opt.inner || 96, R1 = 366;
  for (let s = 0; s < S; s++) {
    const pos = new Float32Array((a1 + 1) * (B + 1) * 3), idx = []; let k = 0;
    for (let j = 0; j <= B; j++) { const r = R0 + (R1 - R0) * Math.pow(j / B, 1.12); for (let i = 0; i <= a1; i++) { const a = (s + i / a1) / S * Math.PI * 2; pos[k++] = Math.cos(a) * r; pos[k++] = j ? 0 : -30; pos[k++] = Math.sin(a) * r; } }
    for (let j = 0; j < B; j++) for (let i = 0; i < a1; i++) { const p = j * (a1 + 1) + i; idx.push(p, p + 1, p + a1 + 1, p + 1, p + a1 + 2, p + a1 + 1); }
    const g = track(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); const am = (s + 0.5) / S * Math.PI * 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(Math.cos(am) * 230, 50, Math.sin(am) * 230), 190); g.boundingBox = new THREE.Box3().setFromCenterAndSize(g.boundingSphere.center, new THREE.Vector3(380, 380, 380));
    const o = new THREE.Mesh(g, m); grp.add(o);
  }
  // hand-placed rock: the broken fortress along the western crest, and the horns on the great peak
  const ruin = opt.world ? landmark(track, uni) : null; if (ruin) grp.add(ruin.o);
  grp.userData.tick = (x, z) => {
    grp.position.x = x; grp.position.z = z;
    if (opt.world) { const u = (x - opt.world[0]) / opt.world[0] * 30, v = (z - opt.world[1]) / opt.world[1] * 30; uni.off.value.set(u * ca + v * sa, -u * sa + v * ca); } // walk the Realm and the peaks slide past each other
    if (ruin) { const o = uni.off.value; ruin.o.position.set(-o.x * ca + o.y * sa, uni.base.value, -o.x * sa - o.y * ca); ruin.o.rotation.y = -ang; }
  };
  grp.userData.air = (c, h, dim) => { uni.fogC.value.copy(c); uni.hz.value = (opt.haze || 1) * h; uni.sunL.value.copy(sunL0).multiplyScalar(Math.max(0.1, 1 - (1 - dim) * 1.25)); };
  grp.userData.tint = (c) => tn.copy(c); grp.userData.tris = A * B * 2;
  return grp;
}
const hAt = (x, z) => { const i = Math.round((x / SPAN + 0.5) * (N - 1)), j = Math.round((z / SPAN + 0.5) * (N - 1)); return land.h[Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i))]; };
function landmark(track, uni) {
  const hs = uni.hs.value, geos = []; let sd = 17; const R = () => { sd = (Math.imul(sd, 1103515245) + 12345) & 0x7fffffff; return sd / 0x7fffffff; };
  // rough: push every point about by a steady noise so no wall is straight and no top is level
  const rough = (g, k, brk) => { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position; g.computeBoundingBox(); const top = g.boundingBox.max.y; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 1.7 + z * 2.3) * Math.cos(z * 1.3 - y * 0.9), e = Math.sin(x * 0.61 + 1.3) * Math.cos(z * 0.83) + Math.sin(x * 2.1 + z) * 0.4; p.setXYZ(i, x + n * k, y > top - 0.6 ? y - Math.max(0, e) * brk : y, z + Math.cos(y * 1.9 + x) * k); } g.deleteAttribute("uv"); g.computeVertexNormals(); return g; };
  const put = (g, x, z, dy, ry) => { if (ry) g.rotateY(ry); g.translate(x, hAt(x, z) * hs + (dy || 0), z); geos.push(g); };
  const [fx, fz] = FORT, tower = (z, r, h, b) => { put(rough(new THREE.CylinderGeometry(r, r * 1.22, h + 14, 10, 6), 0.35, b), fx + (R() - 0.5) * 5, z, (h - 14) / 2, R()); };
  tower(fz - 44, 4.4, 15, 5); tower(fz - 19, 3.6, 21, 3); tower(fz + 3, 7.2, 33, 9); tower(fz + 24, 3.8, 13, 8); tower(fz + 47, 5, 19, 5);
  for (let z = fz - 44; z < fz + 46; z += 7.5) if (Math.abs(z - fz - 13) > 5) put(rough(new THREE.BoxGeometry(3.2, 9 + R() * 4 + 12, 8.4, 2, 5, 5), 0.3, 5.5), fx, z + 3.7, -2.4);
  put(rough(new THREE.BoxGeometry(11, 22, 15, 4, 5, 5), 0.4, 6), fx + 2, fz + 5, 1);
  // crags: tall leaning splinters of rock
  const crag = (x, z, r, h) => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = 1 + 0.26 * Math.sin(X * 4.1 + r) * Math.cos(Z * 3.7 + h) + 0.13 * Math.sin(Y * 9 + X * 5); p.setXYZ(i, X * r * n * (1 - Math.max(0, Y) * 0.55), Y * h * n, Z * r * n * (1 - Math.max(0, Y) * 0.4)); } g.deleteAttribute("uv"); g.computeVertexNormals(); g.rotateZ((R() - 0.5) * 0.4); g.deleteAttribute("normal"); const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); put(q, x, z, -h * 0.25, R() * 6); };
  for (const [a, b, r, h] of [[fx - 4, fz - 62, 6, 12], [fx + 7, fz + 66, 8, 13], [fx + 13, fz - 28, 5, 8]]) crag(a, b, r, h);
  const [cx, cz] = CROWN; for (const [a, b, r, h] of [[2, 3, 6, 20], [-9, -7, 5, 15], [13, -4, 4.4, 13], [-16, 11, 5, 12]]) crag(cx + a, cz + b, r, h);
  const g = track(mergeGeometries(geos)); geos.forEach((x) => x.dispose());
  const m = track(new THREE.ShaderMaterial({ fog: false, uniforms: uni, side: THREE.DoubleSide, vertexShader: "varying vec2 vM; varying vec3 vW, vN, vD; void main(){ vM = position.xz; vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vD = w.xyz - cameraPosition; vW = position; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform vec2 rot; uniform vec3 tint; varying vec3 vN, vD; ${LIT} ${HAZE}
    void main(){ vec3 n = normalize(vN), sdm = vec3(sunD.x * rot.x + sunD.z * rot.y, sunD.y, -sunD.x * rot.y + sunD.z * rot.x); float y = vW.y, a = ns(vec2(vM.x + vM.y, y) * vec2(0.5, 1.1)), b = ns(vec2(vM.x + vM.y, y) * 1.9); vec3 k = mix(rock, high, 0.45) * (0.6 + a * 0.4 + b * 0.25); k = mix(k, vec3(0.8, 0.86, 0.95), snow * smoothstep(0.45, 0.8, n.y));
      vec3 c = k * (sunL * max(dot(n, sdm), 0.0) * 1.25 + skyC * (0.6 + 0.4 * n.y)); gl_FragColor = vec4(vhAir(c, length(vD), y, normalize(vD)) * tint, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return { o };
}

// the middle distance on the open world: the real hills, woods, roads and water beyond the pieces that are fully built, drawn
// coarsely (one point every four tiles) so the land runs on to the foot of the mountains
export function farLand(track, W, H, HC, tile, T, step, half) {
  const n = half * 2 + 1, g = track(new THREE.BufferGeometry()), P = new Float32Array(n * n * 3), Nn = new Float32Array(n * n * 3), C = new Float32Array(n * n * 3), W1 = W + 1, idx = [], hole = 44 / (step * T);
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { if (Math.hypot(i + 0.5 - half, j + 0.5 - half) < hole) continue; const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(Nn, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3)); g.setIndex(idx);
  const m = track(new THREE.MeshLambertMaterial({ vertexColors: true })); m.defines = Object.assign(m.defines || {}, { VH_MACRO: "" }); const o = new THREE.Mesh(g, m); o.frustumCulled = false; let at = "";
  const ht = (x, y) => HC[Math.max(0, Math.min(H, y)) * W1 + Math.max(0, Math.min(W, x))];
  o.userData.tick = (hx, hz) => {
    const cx = Math.round(hx / T / 12) * 12, cy = Math.round(hz / T / 12) * 12, k = cx + "," + cy; if (k === at) return; at = k;
    for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q += 3) {
      const x = cx + (i - half) * step, y = cy + (j - half) * step, d = Math.hypot(i - half, j - half) * step * T, a = ht(x - step, y), b = ht(x + step, y), c = ht(x, y - step), e = ht(x, y + step), h = ht(x, y), nx = (a - b) / (2 * step * T), nz = (c - e) / (2 * step * T), l = 1 / Math.hypot(nx, 1, nz);
      P[q] = x * T; P[q + 1] = Math.min(h, (a + b + c + e) / 4 + 0.4) - (d < 104 ? 1.5 : 0.7); P[q + 2] = y * T; Nn[q] = nx * l; Nn[q + 1] = l; Nn[q + 2] = nz * l;
      const t = tile(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y))); C[q] = t.r; C[q + 1] = t.g; C[q + 2] = t.b;
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.color.needsUpdate = true;
  };
  return o;
}
