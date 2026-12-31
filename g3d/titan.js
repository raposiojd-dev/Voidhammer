// The Frostbound Titans (30 Dec, John: "add the titans in Frostgrave… make them epic"). Canon: ice giants eighty to a hundred
// feet tall, a dark core deep in the ice, two hollows where light gathers, one step a season, and time runs slow around them.
// They are never fought, ridden or used. This file sculpts, poses and moves them; index.html decides where, when and what is said.
import * as THREE from "./three.module.min.js";
import { VH_TIME } from "./art.js";
import { Lamp } from "./lamps.js";

let DATA = null, wait9 = null;
export function loadTitan() { return wait9 || (wait9 = fetch(new URL("./assets/models/titan.bin", import.meta.url)).then((r) => { if (!r.ok) throw new Error("titan " + r.status); return r.arrayBuffer(); }).then((b) => {
  const n0 = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n0))); let o = 4 + n0; const p = new Int16Array(b, o, h.n * 3), P = new Float32Array(h.n * 3); for (let i = 0; i < P.length; i++) P[i] = p[i] * h.s; o += h.n * 6; o += (4 - o % 4) % 4;
  const N = new Int8Array(b, o, h.n * 4); o += h.n * 4; const I = new Uint8Array(b, o, h.n * 4); o += h.n * 4; const W = new Uint8Array(b, o, h.n * 4); o += h.n * 4; const F = new Uint16Array(b.slice(o, o + h.f * 6));
  const nr = new Float32Array(h.n * 3), ao = new Float32Array(h.n); for (let i = 0; i < h.n; i++) { nr[i * 3] = N[i * 4] / 127; nr[i * 3 + 1] = N[i * 4 + 1] / 127; nr[i * 3 + 2] = N[i * 4 + 2] / 127; ao[i] = N[i * 4 + 3] / 127; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nr, 3)); g.setAttribute("aAO", new THREE.BufferAttribute(ao, 1)); g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(I), 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(W), 4, true)); g.setIndex(new THREE.BufferAttribute(F, 1)); return (DATA = { g, bones: h.bones });
}).catch((e) => { wait9 = null; throw e; })); }

// joints in the rest pose, and what each hangs from
const J = { pel: [0, 11.2, 0, null], che: [0, 14, 0.4, "pel"], hed: [0, 21.8, 1.5, "che"], uaL: [5.6, 20.4, 0.1, "che"], faL: [7.7, 14.2, -0.2, "uaL"], uaR: [-5.6, 20.4, 0.1, "che"], faR: [-7.7, 14.2, -0.2, "uaR"], thL: [2.5, 10.6, 0, "pel"], shL: [3.1, 5.7, 1, "thL"], thR: [-2.5, 10.6, 0, "pel"], shR: [-3.1, 5.7, 1, "thR"] };
// poses: bone -> [x, y, z] turns; y0: how far the hips drop
export const POSE = {
  sleep: { y0: -0.9, che: [0.42, 0.06, 0.03], hed: [0.5, 0.14, 0.1], uaL: [-0.3, 0, 0.05], uaR: [-0.42, 0, -0.03], faL: [-0.16, 0, 0], faR: [-0.3, 0, 0], thL: [-0.42, 0, 0.04], shL: [0.62, 0, 0], thR: [-0.3, 0, -0.05], shR: [0.5, 0, 0], pel: [0.04, 0, 0] },
  still: { y0: -0.15, che: [0.03, -0.1, -0.02], hed: [0.1, 0.32, -0.05], uaL: [0.04, 0, 0.07], uaR: [-0.02, 0, -0.05], faL: [-0.14, 0, 0], faR: [-0.2, 0, 0], thL: [-0.06, 0, 0.03], shL: [0.12, 0, 0], thR: [-0.12, 0, -0.04], shR: [0.2, 0, 0], pel: [0, 0.05, 0.01] },
  walk: { y0: -0.75, che: [0.2, 0.12, 0.02], hed: [0.02, -0.1, 0], uaL: [0.34, 0, 0.06], uaR: [-0.5, 0, -0.06], faL: [-0.2, 0, 0], faR: [-0.45, 0, 0], thL: [-0.5, 0, 0.02], shL: [0.34, 0, 0], thR: [0.34, 0, -0.02], shR: [0.3, 0, 0], pel: [0.03, -0.08, 0] }
};
const HAZE = { value: new THREE.Color(0.7, 0.8, 0.88) }, AIR = { value: 0.0036 };

function iceMat(track, low) {
  const m = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0, fog: false })), u = { uEye: { value: 1 }, uCam: { value: new THREE.Vector3() }, uHaze: HAZE, uAir: AIR, uShim: VH_TIME }; m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = "attribute float aAO; varying float vAO9; varying vec3 vR9; varying vec3 vWN9;\n" + sh.vertexShader.replace("#include <fog_vertex>", "#include <fog_vertex>\n  vAO9 = aAO; vR9 = position; vWN9 = normalize(mat3(modelMatrix) * objectNormal);");
    sh.fragmentShader = "varying float vAO9; varying vec3 vR9; varying vec3 vWN9; uniform float uEye, uAir, uShim; uniform vec3 uCam, uHaze; float snow9, core9, deep9; vec3 rim9;\n" + sh.fragmentShader
      .replace("void main() {", "float n39(vec3 p){ return (vhN(p.xy + p.z * 0.7) + vhN(p.zy * 1.03 + p.x * 0.6 + 7.0)) * 0.5; }\nvoid main() {")
      .replace("#include <map_fragment>", `#include <map_fragment>
  { // old snow banks pressed into ice: pale bands and deep blue ones, clear windows between them, white where it has cracked
    float dv = length(vViewPosition), n1 = n39(vR9 * 0.22), n2 = n39(vR9 * 0.9 + 3.0), n3 = n39(vR9 * 3.1), h = vR9.y * 0.8 + n1 * 3.2 + n2 * 0.5, band = smoothstep(0.25, 0.85, vhN(vec2(h * 1.7, 0.5))), fine = vhN(vec2(h * 9.0 + n2 * 2.0, 4.5));
    vec3 deepC = vec3(0.012, 0.075, 0.14), midC = vec3(0.085, 0.18, 0.235), paleC = vec3(0.4, 0.51, 0.57); deep9 = (1.0 - band) * smoothstep(0.35, 0.75, n1 + 0.15);
    vec3 c = mix(midC, paleC, band * (0.65 + 0.35 * fine)); c = mix(c, deepC, deep9 * 0.75); float ck = 1.0 - smoothstep(0.0, 0.03, abs(n39(vR9 * 0.55 + 11.0) - 0.5)); c = mix(c, vec3(0.8, 0.9, 0.95), ck * 0.45); c *= 0.6 + 0.34 * n3;
    // the dark core, the size of a house, seen the way you see a stone in a glacier
    vec3 rd = normalize(vR9 - uCam), oc = vR9 - vec3(0.0, 17.2, -0.4); float tc = max(-dot(oc, rd), 0.0); vec3 cp = oc + rd * tc; float cr = length(cp / vec3(1.1, 1.45, 1.0)); core9 = (1.0 - smoothstep(1.5, 3.1, cr + (n2 - 0.5) * 0.9)) * (1.0 - band * 0.35); c = mix(c, vec3(0.006, 0.014, 0.026), core9 * 0.9);
    float up = vWN9.y + (n3 - 0.5) * 0.35 + (n2 - 0.5) * 0.3; snow9 = smoothstep(0.4, 0.64, up); float moss = smoothstep(0.62, 0.78, n39(vR9 * 0.4 + 21.0)) * smoothstep(-0.2, 0.4, up) * (1.0 - snow9) * smoothstep(24.0, 12.0, vR9.y); c = mix(c, vec3(0.13, 0.17, 0.09), moss * 0.6);
    c = mix(c, vec3(0.86, 0.91, 0.96), snow9); c *= mix(vec3(0.07, 0.2, 0.3), vec3(1.0), pow(vAO9, 1.5)); diffuseColor.rgb = c; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(0.24 + 0.32 * vhN(vR9.xy * 1.3 + vR9.z), 0.95, snow9);")
      .replace("#include <normal_fragment_maps>", low ? "#include <normal_fragment_maps>" : `#include <normal_fragment_maps>
  { float dv = length(vViewPosition), k = 1.0 - smoothstep(50.0, 140.0, dv), hh = (n39(vR9 * 1.5) * 0.5 + n39(vR9 * 4.7) * 0.16 + abs(n39(vR9 * 0.8 + 5.0) - 0.5) * 0.7) * mix(1.0, 0.35, snow9) * k; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(dt) * normal - clamp(gr, -abs(dt), abs(dt))); }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  { // light gathers in the hollows of the face
    vec2 e = vec2(abs(vR9.x) - 0.86, (vR9.y - 23.62) * 1.35); float ey = exp(-dot(e, e) * 9.0) * smoothstep(3.0, 3.9, vR9.z) * smoothstep(5.2, 4.3, vR9.z); totalEmissiveRadiance += vec3(0.45, 0.85, 1.0) * ey * uEye * (1.5 + 0.25 * sin(uShim * 0.5)); }`)
      .replace("#include <opaque_fragment>", `
  { vec3 V = normalize(vViewPosition); float f = 1.0 - clamp(dot(normal, V), 0.0, 1.0);
  #if NUM_DIR_LIGHTS > 0
    // the sun behind it comes through the thin edges, and a little of it soaks in everywhere
    vec3 sL = directionalLights[0].direction, sC = directionalLights[0].color; float bk = max(dot(-V, sL), 0.0), wrap = clamp(dot(normal, sL) * 0.5 + 0.5, 0.0, 1.0); outgoingLight += sC * vec3(0.28, 0.62, 0.72) * (f * f * bk * bk * 0.5 + wrap * wrap * 0.018) * (1.0 - snow9 * 0.7) * (1.0 - core9 * 0.8) * vAO9;
  #endif
  #if NUM_HEMI_LIGHTS > 0
    outgoingLight += hemisphereLights[0].skyColor * (vec3(0.03, 0.075, 0.1) * (0.2 + deep9 * 0.6) * (1.0 - core9) + vec3(0.45, 0.6, 0.7) * f * f * f * 0.22) * (0.35 + 0.65 * vAO9);
  #endif
    // it stands in far more air than you do: a shape in the haze long before it is a thing
    float dv = length(vViewPosition); outgoingLight = mix(outgoingLight, uHaze, (1.0 - exp(-dv * uAir)) * (1.0 - 0.25 * smoothstep(8.0, 27.0, vR9.y))); }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "vh-titan" + (low ? 0 : 1); return m;
}

export class Titan {
  constructor(track, o) { // o: scene, pose, scale, low, seed
    const B = {}, order = Object.keys(J); for (const k of order) { const b = B[k] = new THREE.Bone(), p = J[k][3] && J[J[k][3]]; b.position.set(J[k][0] - (p ? p[0] : 0), J[k][1] - (p ? p[1] : 0), J[k][2] - (p ? p[2] : 0)); if (p) B[J[k][3]].add(b); }
    this.B = B; this.mat = iceMat(track, o.low); this.mesh = new THREE.SkinnedMesh(DATA.g, this.mat); this.mesh.add(B.pel); const inv = DATA.bones.map(([k]) => new THREE.Matrix4().makeTranslation(-J[k][0], -J[k][1], -J[k][2])); this.sk = track(new THREE.Skeleton(DATA.bones.map(([k]) => B[k]), inv)); this.mesh.bind(this.sk, new THREE.Matrix4()); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.grp = new THREE.Group(); this.grp.add(this.mesh); this.grp.scale.setScalar(o.scale || 1); this.grp.userData.hillBaked = 1; o.scene.add(this.grp); this.base = POSE[o.pose] || POSE.still; this.p = o.seed || 0; this.look = 0; this.lookV = 0; this.eye = 0.6; this.cam = new THREE.Vector3();
  }
  // t: seconds; s: 0..1 through a step, or -1; near: 0..1 how much it has noticed you, yawTo: where you stand from its face
  pose(t, dt, s, near, yawTo) {
    const B = this.B, P = this.base, br = Math.sin(t * 0.22 + this.p), sw = Math.sin(t * 0.13 + this.p * 2), set = (k, x, y, z) => { const q = P[k] || [0, 0, 0]; B[k].rotation.set(q[0] + (x || 0), q[1] + (y || 0), q[2] + (z || 0)); }; this.eye += ((0.55 + near * 1.1 + (s >= 0 ? 1 : 0)) - this.eye) * Math.min(1, dt * 0.5);
    this.look += (near * Math.max(-0.7, Math.min(0.7, yawTo)) - this.look) * Math.min(1, dt * 0.12); this.lookV += (near - this.lookV) * Math.min(1, dt * 0.1);
    let lift = 0, reach = 0, lean = 0, drop = 0, drag = 0, fwd = 0; const S = THREE.MathUtils.smoothstep;
    if (s >= 0) { lean = S(s, 0.02, 0.2) * (1 - S(s, 0.62, 0.72)); lift = S(s, 0.16, 0.4) * (1 - S(s, 0.52, 0.66)); reach = S(s, 0.3, 0.56) * (1 - S(s, 0.72, 0.96)); drag = S(s, 0.7, 0.8) * (1 - S(s, 0.84, 0.97)); drop = S(s, 0.63, 0.67) * (1 - S(s, 0.67, 0.86)); fwd = 0.5 * S(s, 0.36, 0.68) + 0.5 * S(s, 0.7, 0.95); }
    if (P === POSE.still) reach = drag = fwd = 0; // the Stillfoot lifts the one foot and sets it down in the same print
    this.fwd = fwd; B.pel.position.set(lean * 1.5 - drag * 1.0, J.pel[1] + (P.y0 || 0) + br * 0.05 - drop * 0.75 + lift * 0.15, 0); set("pel", reach * 0.05, sw * 0.012 + reach * 0.12, -lean * 0.05 + drag * 0.03);
    set("che", br * 0.014 + lean * 0.05 + drop * 0.14, sw * 0.02 - reach * 0.14 + this.look * 0.18, -lean * 0.06); set("hed", br * 0.01 - this.lookV * 0.12 + drop * 0.12, this.look * 0.55, sw * 0.02);
    set("uaL", sw * 0.02 - reach * 0.42, 0, lean * 0.12); set("uaR", -sw * 0.02 + reach * 0.34, 0, -lift * 0.1); set("faL", -reach * 0.24 + br * 0.015, 0, 0); set("faR", -lift * 0.16, 0, 0);
    set("thR", -lift * 0.62 - reach * 0.42 + drag * 0.1, 0, 0); set("shR", lift * 0.95 + reach * 0.1, 0, 0); set("thL", reach * 0.34 - drag * 0.42, 0, 0); set("shL", drag * 0.72 + reach * 0.12, 0, 0);
    this.mat.userData.u.uEye.value = this.eye;
  }
  sync(camera) { this.grp.updateMatrixWorld(true); this.mat.userData.u.uCam.value.copy(this.mesh.worldToLocal(this.cam.copy(camera.position))); }
  at(k, x, y, z, out) { return out.set(x - J[k][0], y - J[k][1], z - J[k][2]).applyMatrix4(this.B[k].matrixWorld); } // a point given in the rest pose, where it is now
}

// ---------- the three of them, standing in the open world ----------
// list: [{ i, cx, cy (tiles), R (tiles), a0, k() -> which step it is on, pose, sc }]. o: st, scene, kit, camera, hgt(x, z), T, me,
// fog, sun, hemi, shake(amount, seconds), moved(i, x, z): told when one has put its foot down
export const titanAt = (q, k) => { const a = q.a0 + (q.pose === "still" ? 0 : k * 6 / q.R); return [q.cx + Math.cos(a) * q.R, q.cy + Math.sin(a) * q.R, Math.atan2(-Math.sin(a), Math.cos(a))]; }; // tile x, tile y, heading
export function makeTitans(o) {
  const { st, scene, camera, hgt, T } = o, track = (x) => st.track(x), low = st.gfx === "low", L = [], V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S3 = new THREE.Vector3(), E = new THREE.Euler(); let up = null, dead = false, T0 = 0, inside = 0, snd = null; const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  st.track({ dispose() { dead = true; if (snd) snd.stop(); } });
  loadTitan().then(() => { if (dead) return; for (const q of o.list) { const t = new Titan(track, { scene, pose: q.pose, scale: q.sc || 1, low, seed: q.i * 2.1 }); L.push({ q, t, k: q.k(), s: -1, near: 0, d: 1e9, hit: 0, creak: 6 }); } }).catch((e) => console.warn("titan", e));

  // the ring of boundary posts nobody farms inside: a post, a knotted white cord, its two ends hanging
  { const n = 46, pg = track(new THREE.CylinderGeometry(0.07, 0.1, 1.7, 6)), cg = track(new THREE.TorusGeometry(0.105, 0.03, 5, 9)), eg = track(new THREE.BoxGeometry(0.035, 0.42, 0.035)), wm = track(new THREE.MeshStandardMaterial({ color: 0x5a4a3c, roughness: 0.95 })), cm = track(new THREE.MeshStandardMaterial({ color: 0xe8e6de, roughness: 1 })), N = n * o.list.length, A = new THREE.InstancedMesh(pg, wm, N), B = new THREE.InstancedMesh(cg, cm, N), C = new THREE.InstancedMesh(eg, cm, N * 2); let c = 0;
    for (const q of o.list) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + 0.03 * Math.sin(i * 7.7), r = (q.ring + Math.sin(i * 3.1) * 0.5) * T, x = (q.cx + 0.5) * T + Math.cos(a) * r, z = (q.cy + 0.5) * T + Math.sin(a) * r, y = hgt(x, z), tl = Math.sin(i * 5.3) * 0.09; A.setMatrixAt(c, M.compose(V.set(x, y + 0.7, z), Q.setFromEuler(E.set(tl, 0, tl * 0.7)), S3.set(1, 1, 1))); B.setMatrixAt(c, M.compose(V.set(x, y + 1.25, z), Q.setFromEuler(E.set(Math.PI / 2 + tl, 0, 0)), S3)); for (const e of [0, 1]) C.setMatrixAt(c * 2 + e, M.compose(V.set(x + 0.11, y + 1.02 - e * 0.06, z + (e ? 0.05 : -0.04)), Q.setFromEuler(E.set(0.1 - e * 0.25, 0, 0.12)), S3)); c++; }
    for (const m of [A, B, C]) { m.frustumCulled = false; m.castShadow = m === A; m.userData.hillBaked = 1; scene.add(m); } }

  // snow that has stopped falling: it hangs where it was, and parts round you as you walk
  const nS = low ? 260 : st.gfx === "medium" ? 700 : 1300, sg = track(new THREE.BufferGeometry()), sp = new Float32Array(nS * 3); for (let i = 0; i < sp.length; i++) sp[i] = Math.random(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3)); const su = { me: { value: new THREE.Vector3() }, k: { value: 0 }, px: { value: 400 }, t: VH_TIME, lit: { value: 1 } }, sm = track(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: su,
    vertexShader: "uniform vec3 me; uniform float k, px, t; varying float a; void main(){ vec3 S = vec3(34.0, 15.0, 34.0), w = me + (fract(position - me / S) - 0.5) * S; w.y += 5.5; vec3 d = w - (me + vec3(0.0, 1.0, 0.0)); float r = length(d); w += normalize(d + 1e-4) * 0.75 * exp(-r * r * 0.9); w += vec3(sin(t * 0.21 + position.x * 40.0), sin(t * 0.17 + position.z * 50.0), cos(t * 0.19 + position.y * 30.0)) * 0.035; vec4 v = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(px * (0.02 + 0.028 * fract(position.x * 91.7)) / -v.z, 1.2, 9.0); a = k * smoothstep(17.0, 11.0, length(w.xz - me.xz)) * smoothstep(0.6, 1.8, -v.z); }",
    fragmentShader: "varying float a; uniform float lit; void main(){ float e = smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5)); gl_FragColor = vec4(vec3(0.92, 0.97, 1.0) * lit, e * a * 0.9);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" })), snow = new THREE.Points(sg, sm); snow.frustumCulled = false; snow.visible = false; snow.renderOrder = 6; snow.userData.hillBaked = 1; scene.add(snow);

  // what comes off it when it moves: slabs of ice, and the white wave that runs out from the foot
  const nC = low ? 14 : 34, cg2 = track(new THREE.DodecahedronGeometry(0.5, 0)), cm2 = track(new THREE.MeshStandardMaterial({ color: 0x9cc4d8, roughness: 0.4 })), ch = new THREE.InstancedMesh(cg2, cm2, nC); ch.frustumCulled = false; ch.castShadow = !low; ch.visible = false; ch.userData.hillBaked = 1; scene.add(ch); const CK = []; for (let i = 0; i < nC; i++) CK.push({ on: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: Math.random() * 6, s: 0.3 + Math.random() * 1.1 });
  const wc = document.createElement("canvas"); wc.width = wc.height = 64; { const x = wc.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(0.45, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } const wt = track(new THREE.CanvasTexture(wc));
  const pfs = []; for (let i = 0; i < (low ? 10 : 26); i++) { const q = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: wt, color: 0xeaf1f6, transparent: true, opacity: 0, depthWrite: false, fog: true }))); q.visible = false; q.renderOrder = 5; q.userData.hillBaked = 1; scene.add(q); pfs.push({ q, t: 9, l: 1, vx: 0, vz: 0, s: 1 }); } let pi = 0;
  const puff = (x, y, z, vx, vz, s, l) => { const p = pfs[pi++ % pfs.length]; p.q.position.set(x, y, z); p.vx = vx; p.vz = vz; p.s = s; p.l = l; p.t = 0; p.q.visible = true; };
  const drop = (x, y, z) => { const c = CK.find((c) => !c.on); if (!c) return; c.on = 1; c.p.set(x, y, z); c.v.set((Math.random() - 0.5) * 2.4, -Math.random() * 2, (Math.random() - 0.5) * 2.4); ch.visible = true; };

  // sound: ice that groans, and a footfall you feel before you hear it
  const AC = () => { try { return window.__vhAC && window.__vhAC(); } catch (e) { return null; } }, vol = () => { try { return window.__vhSfxVol ? window.__vhSfxVol() : 1; } catch (e) { return 1; } };
  function groan(g, len, f0) { if (window.VHSND) { window.VHSND.play("titan_groan", Math.min(1, g * 3.2), { rate: 0.8 + f0 / 200 }); return; } const c = AC(), v = vol(); if (!c || !v) return; try { const t = c.currentTime, G = c.createGain(), F = c.createBiquadFilter(); F.type = "lowpass"; F.frequency.value = 420; G.connect((window.__vhSfxBus && window.__vhSfxBus()) || c.destination); F.connect(G); G.gain.setValueAtTime(0.0001, t); G.gain.exponentialRampToValueAtTime(Math.max(0.0002, g * v), t + len * 0.3); G.gain.exponentialRampToValueAtTime(0.0001, t + len); for (const k of [1, 1.506, 2.02]) { const q = c.createOscillator(); q.type = "sawtooth"; q.frequency.setValueAtTime(f0 * k, t); q.frequency.linearRampToValueAtTime(f0 * k * (0.72 + Math.random() * 0.2), t + len); const w = c.createOscillator(), wg = c.createGain(); w.frequency.value = 3 + Math.random() * 4; wg.gain.value = f0 * 0.05; w.connect(wg); wg.connect(q.frequency); w.start(t); w.stop(t + len); q.connect(F); q.start(t); q.stop(t + len); } } catch (e) {} }
  function boom(g) { if (window.VHSND) { window.VHSND.play("titan_step", Math.min(1.2, g * 1.2)); return; } const c = AC(), v = vol(); if (!c || !v) return; try { const t = c.currentTime, q = c.createOscillator(), G = c.createGain(); q.frequency.setValueAtTime(58, t); q.frequency.exponentialRampToValueAtTime(24, t + 1.4); G.gain.setValueAtTime(0.0001, t); G.gain.exponentialRampToValueAtTime(0.9 * g * v, t + 0.03); G.gain.exponentialRampToValueAtTime(0.0001, t + 2.6); q.connect(G); G.connect((window.__vhSfxBus && window.__vhSfxBus()) || c.destination); q.start(t); q.stop(t + 2.7); const n = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = n.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * 0.86 + (Math.random() * 2 - 1) * 0.14; d[i] = l * Math.exp(-i / c.sampleRate * 1.5); } const s = c.createBufferSource(), H = c.createGain(), F = c.createBiquadFilter(); s.buffer = n; F.type = "lowpass"; F.frequency.value = 500; H.gain.value = 1.6 * g * v; s.connect(F); F.connect(H); H.connect(c.destination); s.start(t + 0.05); } catch (e) {} }

  const place = (e, f) => { const a = titanAt(e.q, e.k), b = titanAt(e.q, e.k + 1), x = (a[0] + (b[0] - a[0]) * f + 0.5) * T, z = (a[1] + (b[1] - a[1]) * f + 0.5) * T; let y = hgt(x, z); e.t.grp.position.set(x, y - 0.15, z); let da = b[2] - a[2]; da = Math.atan2(Math.sin(da), Math.cos(da)); e.t.grp.rotation.y = a[2] + da * f; e.x = x; e.z = z; };
  function tick(dt, t, hx, hz) {
    if (!L.length) return; T0 += dt; HAZE.value.copy(o.fog().color); AIR.value = Math.min(0.012, 0.0022 + o.fog().density * 0.085); let nk = 0;
    for (const e of L) {
      const k = e.q.k(); if (k !== e.k && e.s < 0) { if (e.d < 380 && k === e.k + 1) { e.s = 0; e.hit = 0; if (o.stepping) o.stepping(e.q.i); groan(0.22 * Math.max(0.15, 1 - e.d / 300), 7, 41); } else { e.k = k; if (o.moved) { place(e, 0); o.moved(e.q.i, e.x, e.z); } } }
      if (e.x === undefined) place(e, 0); e.d = Math.hypot(e.x - hx, e.z - hz); const vis = e.d < 415; e.t.grp.visible = vis; if (!vis) continue; const g = Math.max(0, 1 - e.d / 260);
      if (e.s >= 0) { const s0 = e.s; e.s += dt / 24; const s = e.s, cr = (a) => s0 < a && s >= a;
        for (const [a, b] of [[0.04, 0.3], [0.3, 0.62], [0.72, 0.95]]) if (s > a && s < b && Math.random() < dt * (low ? 1.6 : 4)) { e.t.at(["che", "uaR", "thR", "uaL"][Math.random() * 4 | 0], (Math.random() - 0.5) * 9, 12 + Math.random() * 9, (Math.random() - 0.5) * 4, V); drop(V.x, V.y, V.z); }
        if (cr(0.17) || cr(0.45) || cr(0.78)) groan(0.2 * g, 5, 36 + Math.random() * 16); if (s > 0.06 && s < 0.6 && !calm && g > 0.35 && Math.random() < dt * 5) o.shake(0.05 * g, 0.25);
        if (cr(0.655)) { e.hit = 1; boom(g); if (!calm) o.shake(0.75 * g * g + 0.12 * g, 1.5); e.t.at("shR", -3.7, 0.5, 2, V); for (let i = 0; i < pfs.length; i++) { const a = i / pfs.length * 6.283, r = 3 + Math.random() * 1.5, y = hgt(V.x + Math.cos(a) * r, V.z + Math.sin(a) * r); puff(V.x + Math.cos(a) * r, y + 1.1, V.z + Math.sin(a) * r, Math.cos(a) * (9 + Math.random() * 5), Math.sin(a) * (9 + Math.random() * 5), 4.5 + Math.random() * 3, 4.2 + Math.random() * 2); } for (let i = 0; i < 10; i++) { e.t.at("che", (Math.random() - 0.5) * 10, 19 + Math.random() * 3, (Math.random() - 0.5) * 5, V2); drop(V2.x, V2.y, V2.z); } if (o.landed) o.landed(e.q.i, e.d); }
        if (cr(0.93) && e.q.pose !== "still") { boom(g * 0.35); if (!calm) o.shake(0.16 * g, 0.7); }
        if (e.s >= 1) { e.s = -1; e.k++; if (o.moved) { place(e, 0); o.moved(e.q.i, e.x, e.z); } } }
      place(e, e.s >= 0 ? e.t.fwd || 0 : 0); const nr = Math.max(0, 1 - Math.max(0, e.d - 10) / 45); e.near += (nr - e.near) * Math.min(1, dt); let ya = Math.atan2(hx - e.x, hz - e.z) - e.t.grp.rotation.y; ya = Math.atan2(Math.sin(ya), Math.cos(ya)); e.t.pose(T0, dt, e.s, Math.abs(ya) < 1.7 ? e.near : 0, ya);
      if (e.s < 0 && e.d < 90) { e.creak -= dt; if (e.creak < 0) { e.creak = 9 + Math.random() * 16; groan(0.07 * Math.max(0.2, 1 - e.d / 90), 3.2, 48 + Math.random() * 30); if (Math.random() < 0.6) { e.t.at("uaL", 6.5, 18, 1, V); drop(V.x, V.y, V.z); } } }
      nk = Math.max(nk, 1 - THREE.MathUtils.smoothstep(e.d, e.q.ring * T * 0.78, e.q.ring * T)); }
    inside += (nk - inside) * Math.min(1, dt * 0.8); snow.visible = inside > 0.01; su.me.value.copy(up ? o.me.position : V.set(hx, hgt(hx, hz), hz)); su.k.value = inside; su.px.value = st.canvas.height * 0.9; su.lit.value = Math.min(3.2, 0.3 + o.sun.intensity * 0.62 + o.hemi.intensity * 0.5);
    if (ch.visible) { let any = false; CK.forEach((c, i) => { if (c.on) { any = true; c.v.y -= 9.5 * dt; c.p.addScaledVector(c.v, dt); c.r += dt * 2; const y = hgt(c.p.x, c.p.z); if (c.p.y < y + 0.1) { c.on = 0; puff(c.p.x, y + 0.5, c.p.z, 0.6, 0.4, 0.9 + c.s, 1.3); if (Math.hypot(c.p.x - hx, c.p.z - hz) < 25) o.shake(0.03, 0.15); } } ch.setMatrixAt(i, M.compose(c.p, Q.setFromEuler(E.set(c.r, c.r * 0.7, i)), S3.setScalar(c.on ? c.s : 0))); }); ch.instanceMatrix.needsUpdate = true; ch.visible = any; }
    for (const p of pfs) if (p.q.visible) { p.t += dt; const f = p.t / p.l; if (f >= 1) { p.q.visible = false; continue; } const sl = Math.exp(-p.t * 0.9); p.q.position.x += p.vx * sl * dt; p.q.position.z += p.vz * sl * dt; p.q.position.y += dt * 0.5; p.q.scale.setScalar(p.s * (1 + f * 2.6)); p.q.material.opacity = Math.sin(Math.min(1, f * 6) * Math.PI / 2) * (1 - f) * 0.75; }
  }
  // the climb: up the back of the leg, along the arm, to a ledge behind the collar. ride: { i, t, down }
  const PATH = [["shL", 4.6, 0.6, -2.4], ["shL", 4.9, 4.6, -1.4], ["thL", 4.9, 9.2, -1.9], ["che", 4.5, 14.2, -3.4], ["che", 5.0, 18.4, -3.7], ["che", 5.3, 22.6, -1.2], ["che", 4.9, 23.35, 0.5]], P2 = PATH.map(() => new THREE.Vector3()), CV = new THREE.CatmullRomCurve3(P2);
  function ride(r, dt, yaw, pitch) { // -> true while the camera and the hero belong to the climb
    const e = L.find((q) => q.q.i === r.i); if (!e) return false; const UPT = 13; r.t = Math.max(0, Math.min(UPT, (r.t || 0) + dt * (r.down ? -1.9 : 1))); if (r.down && r.t <= 0) { up = null; return false; } up = r; e.t.grp.updateMatrixWorld(true);
    PATH.forEach((p, i) => e.t.at(p[0], p[1], p[2], p[3], P2[i])); const f = r.t / UPT, k = f * f * (3 - 2 * f), top = f > 0.985; CV.getPoint(k, V); const me = o.me; me.position.copy(V); r.top = top;
    if (top) { me.rotation.set(0, yaw + Math.PI, 0); const d = 5.4, cp = Math.cos(pitch), bx = Math.sin(yaw) * cp, bz = Math.cos(yaw) * cp; S3.set(V.x + bx * d, V.y + 1.9 + Math.sin(pitch) * d, V.z + bz * d); } else { CV.getPoint(Math.min(1, k + 0.02), V2); me.rotation.set(-0.12, e.t.grp.rotation.y, 0); const a = e.t.grp.rotation.y + Math.PI + 0.85 - k * 1.5, R = 9 + 7 * Math.sin(f * Math.PI); S3.set(V.x + Math.sin(a) * R, Math.max(hgt(V.x, V.z) + 1.4, V.y - 1.5 + k * 4), V.z + Math.cos(a) * R); }
    r.cam = r.cam || camera.position.clone(); r.cam.lerp(S3, 1 - Math.exp(-dt * (top ? 5 : 1.9))); camera.position.copy(r.cam); camera.lookAt(V.x, V.y + 1.45, V.z); return true; }
  // walking up to one: the camera drops and tilts until you can see its face
  let gz = 0; function gaze(hx, hz, yaw, dt) { let k = 0; for (const e of L) { if (e.d > 75 || e.x === undefined) continue; const a = Math.atan2(e.x - hx, e.z - hz), v = Math.atan2(-Math.sin(yaw), -Math.cos(yaw)), c = Math.cos(a - v); k = Math.max(k, THREE.MathUtils.smoothstep(c, 0.45, 0.85) * (1 - THREE.MathUtils.smoothstep(e.d, 38, 75))); } gz += (k - gz) * Math.min(1, dt * 1.6); return gz; }
  // while you listen: from far enough back to take in all of it, with you at its feet
  const fr = { c: null, l: new THREE.Vector3() }; function frame(i, dt) { const e = L.find((q) => q.q.i === i); if (!e || !e.t.grp.visible) return false; const y = e.t.grp.rotation.y, s = Math.sin(y + 0.42), c = Math.cos(y + 0.42), R = 36; V.set(e.x + s * R, 0, e.z + c * R); V.y = hgt(V.x, V.z) + 2.1; if (!fr.c) { fr.c = V.clone(); fr.l.set(e.x, hgt(e.x, e.z) + 7, e.z); } fr.c.lerp(V, 1 - Math.exp(-dt * 0.8)); camera.position.copy(fr.c); camera.lookAt(fr.l.x + c * 17, fr.l.y + 3.5 + 1.2 * Math.sin(T0 * 0.12), fr.l.z - s * 17); return true; }
  return { gaze, frame(i, dt) { if (i < 0) { fr.c = null; return false; } return frame(i, dt); }, tick, ride, sync() { for (const e of L) if (e.t.grp.visible) e.t.sync(camera); }, list: L, get inside() { return inside; } };
}
