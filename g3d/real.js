// Real people (John, 2 Jan: "as realistic as possible"). Bodies, faces, skin, hair and clothes come from the MakeHuman community's CC0
// packs, refitted offline to this game's own skeleton (people/build), so every clip, pose and prop still works. One sheet of skin and
// cloth and one of hair per sex; a person is two draws: everything solid, and everything cut from strands.
import * as THREE from "./three.module.min.js";
const P = { m: null, f: null }; let job = null, sheet = {};
export const real = { on: false }; let STEEL9 = null;
async function pack(w, half) {
  const at = (n) => new URL("./assets/people/real/" + n, import.meta.url).href, r = await fetch(at(w + ".bin")); if (!r.ok) throw new Error("people " + r.status);
  const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), base = 4 + n, by = {};
  J.parts.forEach((p) => { by[p.name] = p; });
  const tex = async (f) => { let t = await new THREE.TextureLoader().loadAsync(at(f)); if (half) { const c = document.createElement("canvas"), i = t.image; c.width = i.width / 2; c.height = i.height / 2; if (!/hair/.test(f)) { c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); t.dispose(); t = new THREE.CanvasTexture(c); } } t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = half ? 2 : 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  const [cloth, hair] = await Promise.all([tex(w + "_cloth.webp"), tex(w + "_hair.webp")]); P[w] = { b, base, by, J, cloth, hair };
  try { const r2 = await fetch(at("plate_" + w + ".bin")), b2 = await r2.arrayBuffer(), n2 = new DataView(b2).getUint32(0, true), J2 = JSON.parse(new TextDecoder().decode(new Uint8Array(b2, 4, n2))), by2 = {}; J2.parts.forEach((p) => { by2[p.name] = p; }); STEEL9 = STEEL9 || tex("plate.webp"); P[w].plate = { b: b2, base: 4 + n2, by: by2, tex: await STEEL9 }; } catch (e) { console.warn("plate", e); }
}
export function loadReal(half) { return job || (job = Promise.all([pack("m", half), pack("f", half), arms()]).then(() => { real.on = true; }).catch((e) => { job = null; console.warn("people", e); })); }
// ---- geometry: the chosen pieces sewn into one, kept for everyone dressed the same
const GEO = new Map();
function sew(w, names, lod, alpha, plate) {
  const key = w + names.join() + lod + alpha; if (GEO.has(key)) return GEO.get(key); const K = plate ? P[w].plate : P[w], L = []; let n = 0, t = 0;
  for (const q9 of names) { const [q, at9] = q9.split("@"), p = K.by[q]; if (!p || !!p.alpha !== alpha) continue; let l = p.L[lod]; if (!l) continue; L.push([p, l, at9]); n += l.n; t += l.t; }
  if (!n) { GEO.set(key, null); return null; }
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Uint16Array(n * 2), ji = new Uint8Array(n * 4), jw = new Uint8Array(n * 4), sl = new Uint8Array(n * 4), ix = n > 65535 ? new Uint32Array(t) : new Uint16Array(t); let v = 0, i0 = 0;
  for (const [p, l, at9] of L) {
    const a = new Uint16Array(K.b, K.base + l.p, l.n * 4); for (let i = 0; i < l.n; i++) { for (let k = 0; k < 3; k++) pos[(v + i) * 3 + k] = p.mn[k] + a[i * 4 + k] / 65535 * (p.mx[k] - p.mn[k]); sl[(v + i) * 4] = a[i * 4 + 3] === 1 && p.kind === "head" ? 1 : at9 && at9 > 0 ? +at9 : p.slot; }
    const in9 = at9 < 0 ? +at9 : 0, no9 = in9 && new Int8Array(K.b, K.base + l.no, l.n * 4); if (in9) for (let i = 0; i < l.n; i++) for (let k = 0; k < 3; k++) pos[(v + i) * 3 + k] += no9[i * 4 + k] / 127 * in9; // drawn in, to sit under steel
    nor.set(new Int8Array(K.b, K.base + l.no, l.n * 4), v * 4); uv.set(new Uint16Array(K.b, K.base + l.u, l.n * 2), v * 2); ji.set(new Uint8Array(K.b, K.base + l.j, l.n * 4), v * 4); jw.set(new Uint8Array(K.b, K.base + l.w, l.n * 4), v * 4);
    const q = new Uint16Array(K.b, K.base + l.i, l.t); for (let i = 0; i < l.t; i++) ix[i0 + i] = q[i] + v; v += l.n; i0 += l.t;
  }
  const g = new THREE.BufferGeometry(), A = (k, a, z, no) => g.setAttribute(k, new THREE.BufferAttribute(a, z, no)); A("position", pos, 3); A("normal", nor, 4, true); A("uv", uv, 2, true); A("skinIndex", ji, 4); A("skinWeight", jw, 4, true); A("slot", sl, 4); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); g.userData.keep = 1;
  GEO.set(key, g); return g;
}
// ---- plate: polished steel, in whatever metal the thing is made of
function plateMat(ck, tint) { const M = ck.plateMats || (ck.plateMats = new Map()); if (!M.has(tint)) { const m = ck.track(new THREE.MeshStandardMaterial({ map: P.m.plate.tex, color: new THREE.Color(tint).multiplyScalar(2), roughness: 0.36, metalness: 0.7, side: THREE.DoubleSide })); m.userData.vhEnv = 1; m.defines = { VH_RIM: "" }; M.set(tint, m); } return M.get(tint); }
export const hasPlate = (w) => !!(P[w] && P[w].plate);
// ---- the cloth and skin take the wearer's colours where the sheet says so (its alpha), and keep their own where it doesn't
function mat(ck, w, T, alpha) {
  const M = ck.realMats || (ck.realMats = new Map()), key = w + alpha + T.join(); if (M.has(key)) return M.get(key); const K = P[w];
  const m = ck.track(new THREE.MeshStandardMaterial({ map: alpha ? K.hair : K.cloth, roughness: alpha ? 0.58 : 0.86, metalness: 0, side: THREE.DoubleSide })); if (alpha) { m.alphaTest = 0.22; m.alphaToCoverage = true; }
  m.userData.vhEnv = 1; m.defines = { VH_RIM: "", VH_REAL: "" }; if (alpha) m.defines.VH_HAIR = "";
  const u = { tin: { value: T.map((c) => new THREE.Color(c)) } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = "attribute vec4 slot;\nuniform vec3 tin[9];\nvarying vec3 vTin;\nvarying float vSl;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vTin = tin[int(slot.x + 0.5)]; vSl = slot.x;");
    s.fragmentShader = "varying vec3 vTin;\nvarying float vSl;\n" + s.fragmentShader.replace("#include <map_fragment>", alpha
      ? "vec4 sx = texture2D(map, vMapUv); diffuseColor.rgb = vTin * (0.25 + sx.rgb * 2.4); diffuseColor.a = sx.a;"
      : "vec4 sx = texture2D(map, vMapUv); float km = clamp((sx.a - 0.5) * 2.0, 0.0, 1.0); diffuseColor.rgb = sx.rgb * mix(vec3(1.0), vTin * (vSl < 0.02 ? 2.75 : 2.1), km);")
      .replace("#include <roughnessmap_fragment>", alpha ? "float roughnessFactor = roughness;" : "float roughnessFactor = vSl < 0.02 ? 0.56 : vSl > 7.5 ? 0.5 : vSl > 6.5 ? 0.1 : vSl > 2.5 && vSl < 3.5 || vSl > 4.5 && vSl < 5.5 ? 0.62 : roughness;")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + (alpha ? "" : "  if (vSl < 0.02) { float bl = clamp(0.5 + 0.5 * dot(normal, normalize(vec3(0.3, 0.6, 0.7))), 0.0, 1.0); reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.10, 0.028, 0.012) * (1.0 - bl); }")); };
  m.customProgramCacheKey = () => "real" + alpha; M.set(key, m); return m;
}
// ---- real arms (Poly Haven, CC0): laid along +X from the grip, the edge towards +Y
const ARM = { by: null, tex: null, geo: {}, mat: new Map() };
async function arms() {
  const at = (n) => new URL("./assets/people/real/" + n, import.meta.url).href, [b, t] = await Promise.all([fetch(at("arms.bin")).then((r) => r.arrayBuffer()), new THREE.TextureLoader().loadAsync(at("arms.webp"))]), n = new DataView(b).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ARM.tex = t; ARM.by = {}; J.parts.forEach((p) => { ARM.by[p.name] = Object.assign(p, { b, base: 4 + n, tex: t }); });
  try { const [b2, t2] = await Promise.all([fetch(at("arms2.bin")).then((r) => r.arrayBuffer()), new THREE.TextureLoader().loadAsync(at("arms2.webp"))]), n2 = new DataView(b2).getUint32(0, true); t2.flipY = false; t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = 4; JSON.parse(new TextDecoder().decode(new Uint8Array(b2, 4, n2))).parts.forEach((p) => { ARM.by[p.name] = Object.assign(p, { b: b2, base: 4 + n2, tex: t2 }); }); } catch (e) { console.warn("arms", e); }
}
export function armGeo(name, lod) {
  const key = name + (lod > 1 ? 1 : 0); if (ARM.geo[key]) return ARM.geo[key]; const p = ARM.by && ARM.by[name]; if (!p) return null; const l = p.L[lod > 1 ? 1 : 0], a = new Uint16Array(p.b, p.base + l.p, l.n * 4), pos = new Float32Array(l.n * 3); for (let i = 0; i < l.n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = p.mn[k] + a[i * 4 + k] / 65535 * (p.mx[k] - p.mn[k]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(p.b, p.base + l.no, l.n * 4), 4, true)); g.setAttribute("uv", new THREE.BufferAttribute(new Uint16Array(p.b, p.base + l.u, l.n * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(p.b, p.base + l.i, l.t), 1)); g.computeBoundingSphere(); return (ARM.geo[key] = g);
}
export function armMat(ck, tint, wood, name) { const tx9 = (ARM.by && ARM.by[name] || {}).tex || ARM.tex; const M = ck.armMats || (ck.armMats = new Map()), key = (tint || 0xffffff) + "|" + (wood ? 1 : 0) + tx9.id; if (!M.has(key)) { const m = ck.track(new THREE.MeshStandardMaterial({ map: tx9, color: tint || 0xffffff, roughness: wood ? 0.8 : 0.42, metalness: wood ? 0 : 0.45, side: THREE.DoubleSide })); m.userData.vhEnv = 1; M.set(key, m); } return M.get(key); }
// which real thing stands for a weapon by name; null keeps the built one (bill hooks, picks, morning stars, great axes)
export function armFor(n, two) {
  if (!ARM.by) return null; if (/bill hook|pick|morning star|cudgel|flamberge|waveblade|saw-back|falchion|sabre|hanger|headsman/i.test(n) && !/twin-headed|bill hook/i.test(n)) return null;
  if (/bill hook|halberd/i.test(n)) return ["halberd", 0.92]; if (/spear|lance|\bpike/i.test(n)) return ["spear", 1]; if (/maul|gate hammer/i.test(n) || two && /hammer/i.test(n)) return ["maul", 1];
  if (/mace/i.test(n)) return ["mace", 1]; if (/hammer/i.test(n)) return ["hammer", 0.94]; if (/axe/i.test(n)) return two || /battle|twin|breaker/i.test(n) ? ["greataxe", 1] : ["axe", 1.04]; if (/dirk|seax|cinquedea|dagger|knife/i.test(n)) return ["dagger", 1.15]; if (/tuck|estoc|riding/i.test(n)) return ["estoc", 1]; if (two) return ["great", 1]; return [/short|rust/i.test(n) ? "short" : /long|bastard/i.test(n) ? "long" : "sword", 1];
}
const SK = {}; // the skeleton each sex was fitted to: the same bones, with arms and fingers of a natural length
const nm = (s) => THREE.PropertyBinding.sanitizeNodeName(s);
const MF = [0, 1, 2, 3, 4, 5], MH = { crop: "h_short", back: "h_short", side: "h_short", shaggy: "h_crop", mane: "h_long", fringe: "h_crop", long: "h_long", bun: "h_bun" }, FH = { long: "h_long", tied: "h_tail", bun: "h_bun", bob: "h_long", braid: "h_braid" };
// who: { fem, face 0..11, style|null, beard 0..5, wear: [pieces], tint: { skin, hair, cloth, leather, legs, boots, hood } }
export function dressReal(ck, o, who, lod) {
  const w = who.fem ? "f" : "m", K = P[w], src = []; o.traverse((m) => { if (m.isSkinnedMesh) src.push(m); }); const like = src[0], par = like.parent, by = {}; o.traverse((b) => { if (b.isBone) by[b.name] = b; });
  src.forEach((m) => m.parent.remove(m)); for (const n in K.J.bones) { const e = K.J.bones[n], b = by[nm(n)]; if (e.moved && e.t && b) b.position.fromArray(e.t); }
  const inv = SK[w] || (SK[w] = K.J.order.map((n) => new THREE.Matrix4().fromArray(K.J.bones[n].inv))), sk = new THREE.Skeleton(K.J.order.map((n) => by[nm(n)]), inv), out = [];
  const f = who.fem ? Math.max(0, (who.face || 6) - 6) % 6 : MF[(who.face || 0) % 6], face = who.fem ? [0, 1, 2, 3, 4, 5][f] : who.beard === 1 && f === 0 ? 1 : f;
  const mk = (names, alpha, bare) => { const g = sew(w, names, lod, alpha); if (!g) return; const T = Object.assign({}, who.tint), m = new THREE.SkinnedMesh(g, mat(ck, w, [T.skin, T.hair, T.cloth, T.leather, T.legs, T.boots, T.hood, 0xffffff, T.glove || 0x4a3222], alpha)); m.position.copy(like.position); m.quaternion.copy(like.quaternion); m.scale.copy(like.scale); m.frustumCulled = false; m.castShadow = !alpha; m.receiveShadow = false; par.add(m); m.bind(sk, new THREE.Matrix4()); m.name = alpha ? "RealHair" : "RealBody"; out.push(m); return m; };
  const steel = () => { for (const [names, tint] of who.plate || []) { if (!P[w].plate) return; const g = sew(w, names, lod, false, true); if (!g) continue; const m = new THREE.SkinnedMesh(g, plateMat(ck, tint)); m.position.copy(like.position); m.quaternion.copy(like.quaternion); m.scale.copy(like.scale); m.frustumCulled = false; m.castShadow = true; par.add(m); m.bind(sk, new THREE.Matrix4()); m.name = "RealPlate"; out.push(m); } };
  const put = (wear, style, tint) => { if (tint) who.tint = tint; while (out.length) { const m = out.pop(); m.parent.remove(m); } const hr = style && (who.fem ? FH : MH)[style]; mk([who.glove ? "hands@8" : "hands", "head" + face, "eyes" + face].concat(wear), false); mk(["brows" + face, "lashes" + face].concat(hr ? [hr] : [], who.beard > 1 && !who.fem ? who.beard === 4 ? ["b_plait", "b_tash"] : ["b_full", "b_tash"] : []), true); steel(); };
  put(who.wear, who.style); return { put, out, who };
}
// the helm you put on, when it's one of the closed or nose-guarded kind; the rest are built (outfit.js)
export const realHelm = (n) => (!ARM.by || !ARM.by.visor ? "" : /visor|great helm|star-iron helm/i.test(n || "") ? "visor" : /nasal/i.test(n || "") ? "nasal" : "");
