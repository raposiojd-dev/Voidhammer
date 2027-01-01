// Riding (John, 2 Jan 2027: "him riding a horse is not natural, it's like he's running on it"). Nobody on a horse plays the walk or run clip:
// the rider is set in the saddle once, legs down either side and feet in the stirrups, and from then on moves with the horse's back.
// tack(horse, mesh) saddles a horse; seat(figure, tack, dt, speed) sits somebody on it; unseat(figure) lets them stand again.
import * as THREE from "./three.module.min.js";
import { mergeGeometries } from "./lib/BufferGeometryUtils.js";
const V3 = THREE.Vector3, QU = THREE.Quaternion, X = new V3(1, 0, 0), a = new V3(), b = new V3(), c = new V3(), q = new QU(), q2 = new QU(), m = new THREE.Matrix4(), m2 = new THREE.Matrix4();
// when each foot comes down, as a share of the horse model's own stride, in the order they land (measured off the clips)
const LAND = { g: [0.375, 0.55, 0.8, 0], w: [0.25, 0.425, 0.775, 0.975] };
export function footfalls(act, gal, m9, cb) { if (!act || !act.isRunning()) { m9.footP = -1; return; } const p = act.time / act.getClip().duration, was = m9.footP; m9.footP = p; if (was === undefined || was < 0 || m9.footG !== gal) { m9.footG = gal; return; } LAND[gal ? "g" : "w"].forEach((l, i) => { if (was <= p ? l > was && l <= p : l > was || l <= p) cb(i, gal); }); }
const clamp = (v, l, h) => Math.min(h, Math.max(l, v)), ease = (v, to, dt, k) => v + (to - v) * (1 - Math.exp(-dt * k));
const paint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const n = g.attributes.position.count, A = new Float32Array(n * 3), k = new THREE.Color(hex); for (let i = 0; i < n; i++) { A[i * 3] = k.r; A[i * 3 + 1] = k.g; A[i * 3 + 2] = k.b; } g.setAttribute("color", new THREE.BufferAttribute(A, 3)); g.deleteAttribute("uv"); return g; };
let SADDLE = null, TACKM = null, REINM = null;
// the horse's outline where the saddle goes, half of it: how far out and how far below the spine, in metres, measured off the model
const SIDE = [[0, 0], [0.1, 0.002], [0.165, 0.03], [0.21, 0.08], [0.238, 0.15], [0.254, 0.25], [0.258, 0.36], [0.245, 0.45], [0.2, 0.54], [0.12, 0.595], [0, 0.61]];
const LEN = [0]; for (let i = 1; i < SIDE.length; i++) LEN.push(LEN[i - 1] + Math.hypot(SIDE[i][0] - SIDE[i - 1][0], SIDE[i][1] - SIDE[i - 1][1]));
function flank(d, off) { let i = 1; while (i < SIDE.length - 1 && LEN[i] < d) i++; const k = clamp((d - LEN[i - 1]) / (LEN[i] - LEN[i - 1]), 0, 1), x = SIDE[i - 1][0] + (SIDE[i][0] - SIDE[i - 1][0]) * k, y = SIDE[i - 1][1] + (SIDE[i][1] - SIDE[i - 1][1]) * k, nx = x / 0.258, ny = (0.305 - y) / 0.305, l = Math.hypot(nx, ny) || 1; return [x + nx / l * off, -y + ny / l * off]; }
// a sheet laid over the back: z0 to z1, reaching d metres down each side (a number, or a function of how far along), standing off by off; lift raises the seat
function drape(z0, z1, d, off, lift) {
  const P = [], I = [], n = 28, k = 14; for (let j = 0; j <= k; j++) { const w = j / k, z = z0 + (z1 - z0) * w, D = typeof d === "function" ? d(w) : d; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1, q9 = flank(Math.abs(t) * D, off + (lift ? lift(w, Math.abs(t)) : 0)); P.push(q9[0] * Math.sign(t), q9[1], z); } }
  for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const s = j * (n + 1) + i; I.push(s, s + n + 1, s + 1, s + 1, s + n + 1, s + n + 2); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g;
}
function saddle() {
  if (SADDLE) return SADDLE; const G = [], put = (g, hex) => G.push(paint(g, hex)), leather = 0x5a3620, dark = 0x38210f, full = LEN[LEN.length - 1];
  put(drape(-0.4, 0.34, 0.47, 0.016), 0x6a2a1c); put(drape(-0.415, -0.385, 0.475, 0.021), 0xb08a40); put(drape(0.325, 0.355, 0.475, 0.021), 0xb08a40); // the cloth and its edging
  put(drape(-0.14, 0.2, (w) => 0.4 + 0.13 * Math.sin(w * Math.PI), 0.028), leather); // the flaps your knees lie on
  put(drape(-0.27, 0.23, (w) => 0.2 + 0.05 * Math.sin(w * Math.PI), 0.034, (w, e) => (0.012 + 0.1 * Math.pow(Math.abs(w - 0.56) / 0.56, 2.6)) * (1 - e * e)), 0x6a4226); // the seat, rising before and behind
  put(new THREE.TorusGeometry(0.11, 0.02, 7, 16, Math.PI).scale(1, 0.8, 1).rotateX(-0.25).translate(0, 0.05, -0.262), dark); put(new THREE.TorusGeometry(0.07, 0.018, 7, 14, Math.PI).rotateX(0.2).translate(0, 0.055, 0.225), dark);
  put(drape(0.02, 0.09, full, 0.009), dark); // the girth
  const g = mergeGeometries(G, false); SADDLE = g; return g;
}
const stirrup = () => mergeGeometries([paint(new THREE.TorusGeometry(0.062, 0.009, 6, 16), 0x8a8e94), paint(new THREE.BoxGeometry(0.11, 0.014, 0.07).translate(0, -0.056, 0), 0x70747a)], false);
let STIR = null, STRAP = null;
// the model comes with a hard edge to every face: share the normals where faces meet, once, so a flank is round
export function round(g) {
  if (g.userData.round9) return; g.userData.round9 = 1; const P = g.attributes.position, n = P.count, key = [], M = new Map(), I = g.index, F = new Float32Array(n * 3), e1 = new V3(), e2 = new V3(), A = new V3(), B = new V3(), C = new V3();
  for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 2e3) + "," + Math.round(P.getY(i) * 2e3) + "," + Math.round(P.getZ(i) * 2e3); let j = M.get(k); if (j === undefined) M.set(k, j = i); key.push(j); }
  const m9 = I ? I.count : n; for (let t = 0; t < m9; t += 3) { const v = [0, 1, 2].map((u) => I ? I.getX(t + u) : t + u); A.fromBufferAttribute(P, v[0]); B.fromBufferAttribute(P, v[1]); C.fromBufferAttribute(P, v[2]); e1.subVectors(B, A); e2.subVectors(C, A); e1.cross(e2); for (const u of v) { const j = key[u] * 3; F[j] += e1.x; F[j + 1] += e1.y; F[j + 2] += e1.z; } }
  const N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = key[i] * 3; A.set(F[j], F[j + 1], F[j + 2]).normalize(); N[i * 3] = A.x; N[i * 3 + 1] = A.y; N[i * 3 + 2] = A.z; } g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
}
// g: the group that stands at the horse's feet facing +z; o: the horse's own model inside it, already scaled and standing idle
export function tack(g, o, track) {
  TACKM = TACKM || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, side: THREE.DoubleSide }); REINM = REINM || new THREE.MeshStandardMaterial({ color: 0x2e1c10, roughness: 0.8 }); STIR = STIR || stirrup(); STRAP = STRAP || new THREE.CylinderGeometry(1, 1, 1, 5);
  g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(); let sk = null; o.traverse((z) => { if (z.isSkinnedMesh && !sk) sk = z; }); const bone = o.getObjectByName("Torso2"), head = o.getObjectByName("Head"); if (!sk || !bone) return null;
  round(sk.geometry);
  // measure this horse where the saddle goes
  let top = 0, wide = 0.2; const P = sk.geometry.attributes.position; sk.skeleton.update(); for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i); sk.applyBoneTransform(i, a); a.applyMatrix4(sk.matrixWorld).applyMatrix4(inv); if (Math.abs(a.z) > 0.2) continue; if (Math.abs(a.x) < 0.09) top = Math.max(top, a.y); wide = Math.max(wide, Math.abs(a.x)); }
  const S = new THREE.Group(), k = top / 1.4218; const ms = new THREE.Mesh(saddle(), TACKM); ms.castShadow = true; ms.scale.setScalar(k); ms.position.set(0, top + 0.004, 0); S.add(ms); S.matrixAutoUpdate = false; g.add(S);
  const line = (par) => { const l = new THREE.Mesh(STRAP, REINM); l.matrixAutoUpdate = false; l.visible = false; l.frustumCulled = false; par.add(l); return l; };
  return { g, bone, head, S, rest: inv.clone().multiply(bone.matrixWorld).invert(), top, wide, now: new THREE.Matrix4(), p: new V3(), pitch: 0, pv: 0, lean: 0, up: 0, reins: [line(g), line(g)], straps: [line(g), line(g)], irons: [0, 1].map(() => { const z = new THREE.Mesh(STIR, TACKM); z.visible = false; g.add(z); return z; }),
    // after the horse's own animation has moved it
    follow() { g.updateMatrixWorld(true); this.now.copy(g.matrixWorld).invert().multiply(bone.matrixWorld).multiply(this.rest); S.matrix.copy(this.now); this.p.set(0, this.top, 0).applyMatrix4(this.now); a.set(0, 0, 1).transformDirection(this.now); this.pitch = Math.atan2(a.y, a.z); },
    bare() { for (const z of this.reins.concat(this.straps, this.irons)) z.visible = false; } };
}
const span = (l, p, r, t) => { b.copy(r).sub(p); const n = b.length() || 1e-3; l.visible = true; l.matrix.compose(c.copy(p).addScaledVector(b, 0.5), q.setFromUnitVectors(a.set(0, 1, 0), b.multiplyScalar(1 / n)), new V3(t, n, t)); l.matrixWorldNeedsUpdate = true; };
// how they sit, as directions in the rider's own space (x to their left, z ahead)
const LEGS = { thigh: [0.5, -0.6, 0.62], calf: [-0.06, -0.97, -0.24] }, ARMS = { up: [0.2, -0.9, 0.4], fore: [-0.3, -0.1, 0.95] };
const UPPER = ["Abdomen", "Torso", "Chest", "Neck", "Head", "ShoulderL", "ShoulderR", "UpperArmL", "UpperArmR", "LowerArmL", "LowerArmR", "WristL", "WristR"], LOWER = ["Body", "Hips", "UpperLegL", "UpperLegR", "LowerLegL", "LowerLegR", "FootL", "FootR"];
function make(f, tk) {
  const ch = f.userData.ch, o = ch.body, B = {}; for (const n of UPPER.concat(LOWER)) { B[n] = o.getObjectByName(n); if (!B[n]) return null; }
  // measured and posed at the origin, so it holds wherever they ride
  const P = f.parent, sp = f.position.clone(), sq = f.quaternion.clone(), ss = f.scale.clone(), old = UPPER.concat(LOWER).map((n) => [B[n], B[n].position.clone(), B[n].quaternion.clone()]); if (P) P.remove(f); f.position.set(0, 0, 0); f.quaternion.identity(); f.updateMatrixWorld(true);
  const at = (n, v) => v.setFromMatrixPosition(B[n].matrixWorld), world = (n, Q) => { B[n].parent.getWorldQuaternion(q2); B[n].quaternion.copy(q2.invert().multiply(Q)); B[n].updateMatrixWorld(true); };
  const aim = (n, kid, d) => { at(n, a); at(kid, b).sub(a).normalize(); c.set(d[0], d[1], d[2]).normalize(); q.setFromUnitVectors(b, c); B[n].getWorldQuaternion(q2); world(n, q.clone().multiply(q2)); };
  const turnTo = (n, Q) => world(n, Q);
  // square to the front: the sword-idle stands side on, and nobody rides like that
  const face = (n, L, R) => { at(L, a); at(R, b); a.sub(b).setY(0).normalize(); q.setFromUnitVectors(a, X); B[n].getWorldQuaternion(q2); world(n, q.clone().multiply(q2)); };
  face("Body", "UpperLegL", "UpperLegR"); face("Chest", "UpperArmL", "UpperArmR"); aim("Abdomen", "Chest", [0, 1, 0.02]); aim("Chest", "Neck", [0, 1, 0.06]); { const h = B.Head; h.getWorldQuaternion(q2); c.set(0, 0, 1); const r = ch.headQ; if (r) turnTo("Head", r.clone()); }
  const len = (n, k) => at(n, a).distanceTo(at(k, b)), calf = ch.calf * f.scale.x, feet = {};
  for (const s of ["L", "R"]) { const d = s === "L" ? 1 : -1, w = (v) => [v[0] * d, v[1], v[2]]; aim("UpperLeg" + s, "LowerLeg" + s, w(LEGS.thigh)); { at("LowerLeg" + s, a); const F = B["LowerLeg" + s]; c.copy(ch.calfAx[s]).applyQuaternion(F.getWorldQuaternion(new QU())).normalize(); q.setFromUnitVectors(c, b.set(LEGS.calf[0] * d, LEGS.calf[1], LEGS.calf[2]).normalize()); F.getWorldQuaternion(q2); world("LowerLeg" + s, q.clone().multiply(q2)); }
    at("LowerLeg" + s, a); a.add(b.set(LEGS.calf[0] * d, LEGS.calf[1], LEGS.calf[2]).normalize().multiplyScalar(calf)); const ft = B["Foot" + s]; feet[s] = a.clone(); ft.parent.updateMatrixWorld(true); ft.position.copy(ft.parent.worldToLocal(a)); world("Foot" + s, new QU().setFromAxisAngle(new V3(0, 1, 0), 0.22 * d).multiply(new QU().setFromAxisAngle(X, -0.16)).multiply(ch.footQ[s]));
    aim("UpperArm" + s, "LowerArm" + s, w(ARMS.up)); aim("LowerArm" + s, "Wrist" + s, w(ARMS.fore)); }
  // the left hand closes on the reins as the right does on a hilt
  const grip = []; for (const g9 of ["Index", "Middle", "Ring", "Pinky"]) for (let i = 1; i < 4; i++) { const l = o.getObjectByName(g9 + i + "L"), r = o.getObjectByName(g9 + i + "R"); if (l && r) grip.push([l, new QU(r.quaternion.x, -r.quaternion.y, -r.quaternion.z, r.quaternion.w)]); }
  const pose = (L) => L.map((n) => { const par = B[n].parent.getWorldQuaternion(new QU()); return { o: B[n], n, q: B[n].quaternion.clone(), p: B[n].position.clone(), ax: X.clone().applyQuaternion(par.invert()) }; });
  const R = { up: pose(UPPER), low: pose(LOWER), hip: at("UpperLegL", new V3()).add(at("UpperLegR", new V3())).multiplyScalar(0.5), feet, grip, hands: ["L", "R"].map((s) => B["Wrist" + s]), w: 0, props: [], t: 0 };
  // the sword goes to the left hip and the shield on the back while the reins are in hand
  const carry = (wr, far, bone, pos, dir, roll) => { const w = B[wr]; for (const k of w.children.slice()) { if (k.isBone) continue; const r = new THREE.Box3(); let tip = null, td = 0, n = 0; w.updateMatrixWorld(true); const wi = w.matrixWorld.clone().invert(); k.traverse((z) => { if (!z.isMesh) return; const A = z.geometry.attributes.position; m.copy(wi).multiply(z.matrixWorld); for (let i = 0; i < A.count; i += 2) { a.fromBufferAttribute(A, i).applyMatrix4(m); r.expandByPoint(a); const l = a.length(); n++; if (l > td) { td = l; tip = a.clone(); } } }); if (!tip) continue; const size = td * w.getWorldScale(c).x; if (size < far) continue;
      const cp = k.clone(true), h = new THREE.Group(); h.add(cp); const par = B[bone]; par.updateMatrixWorld(true); const wq = w.getWorldQuaternion(new QU()); let want;
      if (roll) { /* shield: its face, which is its thinnest way, to the rear */ r.getSize(c); const ax = c.x < c.y && c.x < c.z ? new V3(1, 0, 0) : c.y < c.z ? new V3(0, 1, 0) : new V3(0, 0, 1); r.getCenter(a); if (a.dot(ax) < 0) ax.negate(); h.userData.mid = r.getCenter(new V3()); want = new QU().setFromUnitVectors(ax, b.set(dir[0], dir[1], dir[2]).normalize()); }
      else want = new QU().setFromUnitVectors(tip.clone().normalize(), b.set(dir[0], dir[1], dir[2]).normalize());
      const sc = w.getWorldScale(new V3()), mid = h.userData.mid ? h.userData.mid.clone().multiply(sc).applyQuaternion(want) : new V3(); m.compose(new V3(pos[0], pos[1], pos[2]).add(roll ? at("Chest", a) : R.hip).sub(mid), want, sc); m2.copy(par.matrixWorld).invert().multiply(m); m2.decompose(h.position, h.quaternion, h.scale); h.visible = false; par.add(h); void wq; R.props.push({ hand: k, worn: h }); } };
  carry("WristR", 0.45, "Hips", [0.2, 0.1, 0.06], [0.16, -0.62, -0.77], 0); carry("WristL", 0.3, "Chest", [0, -0.25, -0.185], [0, 0.1, -1], 1);
  old.forEach((z) => { z[0].position.copy(z[1]); z[0].quaternion.copy(z[2]); }); f.position.copy(sp); f.quaternion.copy(sq); f.scale.copy(ss); if (P) P.add(f); f.updateMatrixWorld(true); return R;
}
const SHARE = { Abdomen: 0.45, Torso: 0.35, Chest: 0.2, Neck: -0.3, Head: -0.45, UpperArmL: -0.75, UpperArmR: -0.75 };
// call after the figure's own update (standing still: its idle and its sword strokes still play), and after the horse has been stepped
export function seat(f, tk, dt, mps, o) {
  const ch = f.userData.ch; if (!ch || !tk || ch.dead) return false; const key = ch.gearN || 0; if (!ch.rider || ch.rider.key !== key) { unseat(f); const r = make(f, tk); if (!r) return false; r.key = key; ch.rider = r; } const R = ch.rider; o = o || {};
  const fight = ch.lock > 0 || ch.blocking > 0.1; R.t = fight ? 1.1 : Math.max(0, R.t - dt); const armed = o.drawn || R.t > 0; R.w = ease(R.w, fight ? 1 : 0, dt, fight ? 22 : 7); if (R.armed !== armed) { R.armed = armed; for (const p of R.props) { p.hand.visible = armed; p.worn.visible = !armed; } }
  const gal = clamp((mps - 4.2) / 2.6, 0, 1), ac = dt > 0 ? (mps - (tk.lv === undefined ? mps : tk.lv)) / dt : 0; tk.lv = mps; tk.ac = ease(tk.ac || 0, clamp(ac, -15, 15), dt, 12); // pulling up, he sits back on the reins
  tk.lean = ease(tk.lean, 0.03 + gal * 0.42 - clamp(-tk.ac / 11, 0, 1) * (0.12 + gal * 0.3), dt, 6); tk.up = ease(tk.up, gal * 0.05, dt, 4);
  // the back rises and falls; the rider gives a little late, so the hips go with the horse and the head stays nearly still
  tk.pm = tk.pm === undefined ? tk.pitch : ease(tk.pm, tk.pitch, dt, 1.5); tk.pv = ease(tk.pv, tk.pitch - tk.pm, dt, 16); const lean = tk.lean + clamp(tk.pv, -0.3, 0.3) * 0.85;
  for (const b9 of R.low) { b9.o.quaternion.copy(b9.q); b9.o.position.copy(b9.p); }
  for (const b9 of R.up) { const s = SHARE[b9.n] || 0; q.copy(b9.q); if (s) q.premultiply(q2.setFromAxisAngle(b9.ax, lean * s)); if (R.w > 0.01) { if (b9.n === "Abdomen" || b9.n === "ShoulderL" || b9.n === "UpperArmL" || b9.n === "LowerArmL") b9.o.quaternion.copy(q); else b9.o.quaternion.copy(q.slerp(b9.o.quaternion.clone(), R.w)); } else b9.o.quaternion.copy(q); }
  for (const z of R.grip) z[0].quaternion.copy(z[1]);
  f.position.y = tk.p.y + 0.145 + tk.up - R.hip.y + (o.base || 0); f.position.x = (o.x || 0); if (!o.keep) f.position.z = (o.z || 0); return true;
}
// reins from the bit to the hands, and the stirrups under the feet: near you only
export function reins(f, tk, near) {
  const R = f.userData.ch && f.userData.ch.rider; if (!R || !tk) return; if (!near) { tk.bare(); return; } f.updateMatrixWorld(true); tk.g.updateMatrixWorld(true); m2.copy(tk.g.matrixWorld).invert(); const A = new V3(), Z = new V3();
  for (let i = 0; i < 2; i++) { const d = i ? -1 : 1; A.set(0.075 * d, -0.02, 0); A.setFromMatrixPosition(tk.head.matrixWorld).applyMatrix4(m2); A.x += 0.07 * d; A.y -= 0.14; A.z += 0.2; Z.setFromMatrixPosition(R.hands[R.w > 0.3 ? 0 : i].matrixWorld).applyMatrix4(m2); span(tk.reins[i], A, Z, 0.007);
    f.userData.ch.body.getObjectByName(i ? "FootR" : "FootL").getWorldPosition(Z); Z.applyMatrix4(m2); tk.irons[i].visible = true; tk.irons[i].position.copy(Z); tk.irons[i].position.z += 0.07; tk.irons[i].position.y += 0.03; A.set(tk.wide * 1.1 * d, tk.p.y - 0.12, 0.06); Z.y += 0.09; Z.z += 0.07; span(tk.straps[i], A, Z, 0.009); }
}
export function unseat(f) { const ch = f.userData.ch, R = ch && ch.rider; if (!R) return; for (const p of R.props) { p.hand.visible = true; if (p.worn.parent) p.worn.parent.remove(p.worn); } ch.rider = null; f.position.y = 0; }
