// How a body shoots, casts and creeps (2 Jan polish). The clips only know sword strokes, so a shot or a spell used to be a sword stroke too.
// Laid over the clip after it has set the skeleton, and taken off again before the next one (chars.js calls undo and tick).
import * as THREE from "./three.module.min.js";
import { makeHands } from "./hands.js";
const V3 = THREE.Vector3, QU = THREE.Quaternion, sm = (k) => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k)), mix = (a, b, k) => a + (b - a) * k, m3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const X = new V3(1, 0, 0), Y = new V3(0, 1, 0), Z = new V3(0, 0, 1);
// ---- the bow. Held in the left hand: limbs along the thumb (x), belly towards the archer (-y)
const TIP = 0.66, TY = -0.17;
let bowG = null, strG = null, arrG = null, wood = null, cord = null;
function paint(g, hex) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; }
function join(list) { const P = [], N = [], C = [], I = []; let o = 0; for (const g of list) { P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); C.push(...g.attributes.color.array); for (let i = 0; i < g.index.count; i++) I.push(g.index.array[i] + o); o += g.attributes.position.count; } const r = new THREE.BufferGeometry(); r.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); r.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); r.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); r.setIndex(I); return r; }
function geo() {
  if (bowG) return; const pts = []; for (let i = -10; i <= 10; i++) { const u = i / 10, a = Math.abs(u); pts.push(new V3(u * TIP, TY * Math.pow(a, 1.7) + (a > 0.82 ? (a - 0.82) * 0.3 : 0), 0)); } pts[0].y = pts[20].y = TY;
  const curve = new THREE.CatmullRomCurve3(pts), limb = new THREE.TubeGeometry(curve, 36, 0.0155, 7, false), p = limb.attributes.position, c = new V3(); for (let i = 0; i <= 36; i++) { curve.getPointAt(i / 36, c); const a = Math.abs(i / 18 - 1), k = 1.12 - 0.62 * a; for (let j = 0; j <= 7; j++) { const q = i * 8 + j; p.setXYZ(q, c.x + (p.getX(q) - c.x) * k, c.y + (p.getY(q) - c.y) * k, c.z + (p.getZ(q) - c.z) * k * 1.5); } } limb.computeVertexNormals();
  const turn = (g, x) => g.rotateZ(Math.PI / 2).translate(x, 0, 0), parts = [paint(limb, 0x6a4526), paint(turn(new THREE.CylinderGeometry(0.0215, 0.0215, 0.12, 9), 0), 0x2c1c12)]; for (const x of [-0.07, 0.07]) parts.push(paint(turn(new THREE.CylinderGeometry(0.0225, 0.0225, 0.014, 9), x), 0x9a7a48)); for (const s of [-1, 1]) parts.push(paint(new THREE.CylinderGeometry(0.009, 0.011, 0.045, 7).rotateZ(Math.PI / 2).translate(s * (TIP - 0.005), TY, 0), 0xd8ceb4));
  bowG = join(parts); strG = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 4).translate(0, 0.5, 0);
  // the arrow runs up y from the nock
  const fl = []; for (let i = 0; i < 3; i++) fl.push(paint(new THREE.BoxGeometry(0.002, 0.1, 0.026).translate(0, 0.07, 0.017).rotateY(i * 2.094), i ? 0xcfc6b0 : 0x8a3a2a)); arrG = join([paint(new THREE.CylinderGeometry(0.0045, 0.0045, 0.78, 6).translate(0, 0.39, 0), 0xb08c58), paint(new THREE.ConeGeometry(0.011, 0.055, 4).translate(0, 0.8, 0), 0x8a8e94), ...fl]);
  wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }); cord = new THREE.MeshStandardMaterial({ color: 0xe4dcc6, roughness: 0.9 });
}
export function makeBow() {
  geo(); const g = new THREE.Group(), b = new THREE.Mesh(bowG, wood), s1 = new THREE.Mesh(strG, cord), s2 = new THREE.Mesh(strG, cord), ar = new THREE.Mesh(arrG, wood), n = new V3(0, TY, 0), a = new V3(); b.castShadow = true; ar.visible = false; g.add(b, s1, s2, ar); g.userData.bow = 1;
  // the string runs from tip to nock to tip
  g.userData.string = (v, arrow) => { if (v) n.copy(v); else n.set(0, TY, 0); [[s1, -TIP], [s2, TIP]].forEach(([s, x]) => { s.position.set(x, TY, 0); a.copy(n).sub(s.position); s.scale.set(1, a.length(), 1); s.quaternion.setFromUnitVectors(Y, a.normalize()); }); ar.visible = !!arrow; if (arrow) { ar.position.copy(n); a.set(0.03, 0.02, 0.018).sub(n).normalize(); ar.quaternion.setFromUnitVectors(Y, a); } };
  g.userData.string(null, false); return g;
}

const BONES = ["Body", "Torso", "Neck", "Head", "UpperArmL", "LowerArmL", "WristL", "UpperArmR", "LowerArmR", "WristR", "UpperLegL", "LowerLegL", "FootL", "UpperLegR", "LowerLegR", "FootR"];
// bow: the bow an archer always carries, if this is one. Otherwise one comes to hand for the shot
export function makeStance(me, o, keep) {
  const B = {}; for (const n of BONES) if (!(B[n] = o.getObjectByName(n))) return null; const chest = o.getObjectByName("Chest") || B.Torso;
  let hang = null, H, bow = keep || null, away = null, saved = null, dr = 0, shot = 9, cast = 9, castL = 0.62, low = 0, lowT = 0, kn = 0, knT = 0, tied = 0, limp = 0, tote = 0, cl = null, clk = 0, pull = 0, pullT = 0, used = 0;
  const q = new QU(), q2 = new QU(), qm = new QU(), a = new V3(), b = new V3(), c = new V3(), d = new V3(), keepQ = BONES.map(() => new QU()), keepP = new V3(), keepF = [new V3(), new V3()], anim = BONES.map(() => new QU());
  const turn = (bone, ax, r) => { if (!r) return; d.copy(ax).applyQuaternion(me.getWorldQuaternion(qm)); bone.parent.getWorldQuaternion(q2); d.applyQuaternion(q2.invert()); bone.quaternion.premultiply(q.setFromAxisAngle(d.normalize(), r)); bone.updateMatrixWorld(true); };
  const pos = (x, v) => v.setFromMatrixPosition(x.matrixWorld);
  function aim(bone, kid, to) { pos(bone, a); pos(kid, b).sub(a).normalize(); c.copy(to).sub(a).normalize(); q.setFromUnitVectors(b, c); bone.getWorldQuaternion(q2); const w = q.multiply(q2).clone(); bone.parent.getWorldQuaternion(q2); bone.quaternion.copy(q2.invert().multiply(w)); bone.updateMatrixWorld(true); }
  // what was in the hands goes on the back (the shield) or to the hip (the blade) while the bow is up
  const held = (s) => B["Wrist" + s].children.filter((k) => !k.isBone && !k.userData.bow);
  function stow(blade) {
    if (!away) away = []; for (const s of blade ? ["L", "R"] : ["L"]) for (const k of held(s)) { if (away.some((z) => z[0] === k)) continue; const z = [k, k.parent, k.position.clone(), k.quaternion.clone(), k.visible]; if (s === "L") { me.getWorldQuaternion(qm); chest.getWorldQuaternion(q2).invert(); pos(chest, a); const u = me.getWorldScale(b).x, k9 = chest.getWorldScale(c).x; d.set(0, 0.04, -0.2).applyQuaternion(qm).multiplyScalar(u).applyQuaternion(q2).multiplyScalar(1 / k9); k.position.copy(d); k.quaternion.copy(q2).multiply(qm).multiply(q.setFromAxisAngle(Y, Math.PI)); chest.add(k); } else k.visible = false; away.push(z); }
  }
  function back() { if (!away) return; for (const z of away) { if (z[0].parent !== chest && z[0].parent !== z[1]) continue; z[1].add(z[0]); z[0].position.copy(z[2]); z[0].quaternion.copy(z[3]); z[0].visible = z[4]; } away = null; }
  const S = {
    get busy() { return dr > 0.02 || cast < castL; },
    // k: how far the string is drawn, for an archer who knows the shot is coming
    draw(k) { pullT = k; }, loose() { shot = 0; if (pull < 0.5) pull = 1; pullT = 0; cast = 9; }, cast(l) { cast = 0; castL = l || 0.62; shot = 9; }, low(k) { lowT = k; }, kneel(k) { knT = k; }, bound(k) { if (k && !tied) S.home(); tied = k; }, limp(k) { limp = k; }, tote(k) { tote = k; }, climb(q) { cl = q; }, // q: { a: how far up, in radians of reach, rope }
    home() { S.undo(); back(); if (bow && !keep) bow.visible = false; },
    undo() { if (!used) return; BONES.forEach((n, i) => B[n].quaternion.copy(keepQ[i])); B.Body.position.copy(keepP); B.FootL.position.copy(keepF[0]); B.FootR.position.copy(keepF[1]); used = 0; if (H) H.free(); },
    tick(dt, skip, riding) {
      shot += dt; cast += dt; const aiming = pullT > 0.01 || shot < 0.42; dr += ((aiming ? 1 : 0) - dr) * (1 - Math.exp(-dt * (aiming ? 26 : 9))); if (!aiming && dr < 0.03) dr = 0; low += (lowT - low) * (1 - Math.exp(-dt * 14)); if (lowT === 0 && low < 0.01) low = 0; kn = knT; clk += ((cl ? 1 : 0) - clk) * (1 - Math.exp(-dt * 10)); if (!cl && clk < 0.02) clk = 0; if (cl) hang = cl;
      if (shot < 0.42) pull = shot < 0.07 && !keep ? 1 : 0; else pull += (pullT - pull) * (1 - Math.exp(-dt * 16)); const casting = cast < castL && !riding;
      if (!dr && !casting && !clk && !tied && !tote && away) back(); if (bow && !keep) bow.visible = dr > 0.25; if (bow && !dr) bow.userData.string(null, false); if (keep && skip < 3 && !dr) { if (H === undefined) H = makeHands(me); if (H) H.fists(1, 0); } if (!dr && !casting && !low && !kn && !clk && !tied && !limp && !tote || skip > 2) return;
      if (H === undefined) H = makeHands(me); if (!H) return;
      BONES.forEach((n, i) => keepQ[i].copy(B[n].quaternion)); keepP.copy(B.Body.position); keepF[0].copy(B.FootL.position); keepF[1].copy(B.FootR.position); used = 1; me.updateMatrixWorld(true);
      if (low || kn || clk) { // down on bent knees, feet where the clip put them
        const fe = ["L", "R"].map((s) => pos(B["Foot" + s], new V3())), fq = ["L", "R"].map((s) => B["Foot" + s].getWorldQuaternion(new QU())), u = me.getWorldScale(b).x; if (kn) ["L", "R"].forEach((s, i) => { a.set(s === "L" ? 0.13 : -0.13, 0.07, -0.42).applyMatrix4(me.matrixWorld); fe[i].lerp(a, kn); me.getWorldQuaternion(qm); fq[i].premultiply(q.setFromAxisAngle(d.copy(X).applyQuaternion(qm), 1.25 * kn)); }); if (clk) ["L", "R"].forEach((s, i) => { const w = Math.sin(hang.a + i * Math.PI); a.set(i ? -0.15 : 0.15, 0.3 + 0.22 * w, 0.3).applyMatrix4(me.matrixWorld); fe[i].lerp(a, clk); me.getWorldQuaternion(qm); fq[i].premultiply(q.setFromAxisAngle(d.copy(X).applyQuaternion(qm), -0.5 * clk)); }); me.getWorldQuaternion(qm); d.set(0, -0.3 * low - 0.44 * kn - 0.06 * clk, -0.1 * low).multiplyScalar(u).applyQuaternion(qm); pos(B.Body, a).add(d); B.Body.parent.worldToLocal(a); B.Body.position.copy(a); B.Body.updateMatrixWorld(true); turn(B.Body, X, 0.3 * low); turn(B.Torso, X, 0.28 * low + 0.1 * kn); turn(B.Neck, X, -0.3 * low); turn(B.Head, X, -0.2 * low);
        ["L", "R"].forEach((s, i) => { const U = B["UpperLeg" + s], K = B["LowerLeg" + s], h = pos(U, new V3()), l1 = pos(K, a).distanceTo(h), l2 = (me.userData.ch.calf || 0.5) * u, t = fe[i].clone().sub(h), D = t.length(), R = Math.min(l1 + l2 - 0.004, Math.max(0.12, D)); t.multiplyScalar(1 / (D || 1)); const k = (l1 * l1 - l2 * l2 + R * R) / (2 * R), e = Math.sqrt(Math.max(0, l1 * l1 - k * k)); me.getWorldQuaternion(qm); d.set(s === "L" ? 0.3 : -0.3, 0, 1).applyQuaternion(qm); d.addScaledVector(t, -d.dot(t)).normalize(); const kn = h.clone().addScaledVector(t, k).addScaledVector(d, e); aim(U, K, kn);
          const ax = me.userData.ch.calfAx && me.userData.ch.calfAx[s]; if (ax) { pos(K, a); c.copy(fe[i]).sub(a).normalize(); K.getWorldQuaternion(q2); b.copy(ax).applyQuaternion(q2); q.setFromUnitVectors(b, c); const w = q.multiply(q2).clone(); K.parent.getWorldQuaternion(q2); K.quaternion.copy(q2.invert().multiply(w)); K.updateMatrixWorld(true); }
          const F = B["Foot" + s]; if (kn || clk) { a.copy(h).addScaledVector(t, R); F.parent.worldToLocal(a); F.position.copy(a); } F.parent.getWorldQuaternion(q2); F.quaternion.copy(q2.invert().multiply(fq[i])); });
      }
      if (limp) { // over a shoulder or a saddle: he folds where he's held, and the rest hangs
        turn(B.Torso, X, 1.0); turn(B.Neck, X, 0.35); turn(B.Head, X, 0.25); for (const s of ["L", "R"]) { const U = B["UpperLeg" + s], K = B["LowerLeg" + s], F = B["Foot" + s], h = pos(U, new V3()), l1 = pos(K, a).distanceTo(h), l2 = (me.userData.ch.calf || 0.5) * me.getWorldScale(b).x; me.getWorldQuaternion(qm); d.set(s === "L" ? 0.06 : -0.06, -0.42, 0.9).normalize().applyQuaternion(qm); const kne = h.clone().addScaledVector(d, l1); aim(U, K, kne); d.set(0, -0.8, 0.6).normalize().applyQuaternion(qm); const ft = kne.clone().addScaledVector(d, l2), ax = me.userData.ch.calfAx && me.userData.ch.calfAx[s]; if (ax) { K.getWorldQuaternion(q2); b.copy(ax).applyQuaternion(q2); q.setFromUnitVectors(b, d); const w = q.multiply(q2).clone(); K.parent.getWorldQuaternion(q2); K.quaternion.copy(q2.invert().multiply(w)); K.updateMatrixWorld(true); } F.parent.worldToLocal(ft); F.position.copy(ft); turn(F, X, -0.7); } o.updateMatrixWorld(true);
      }
      if (tied) { if (!away) { stow(true); for (const z of away) z[0].visible = false; } const y = 1.0 - 0.44 * kn; if (limp) { pos(B.Torso, a); me.worldToLocal(a); H.put("L", [0.06, a.y - 0.02, a.z - 0.13], [-1, 0, 0], [1, 0, -0.6]); H.put("R", [-0.06, a.y + 0.03, a.z - 0.13], [1, 0, 0], [-1, 0, -0.6]); } else { H.put("L", [0.05, y, -0.2], [-1, 0.2, 0], [1, 0.1, -0.8]); H.put("R", [-0.05, y + 0.05, -0.2], [1, 0.2, 0], [-1, 0.1, -0.8]); } H.fists(1, 1); o.updateMatrixWorld(true); }
      if (tote && !dr && !tied) { if (!away) { stow(false); for (const z of away) z[0].visible = false; } turn(B.Torso, Z, -0.07); turn(B.Head, Z, -0.12); H.put("L", [0.22, 1.28, 0.34], [-1, 0.1, 0], [1, -0.5, 0]); H.fists(1, 0); o.updateMatrixWorld(true); }
      if (clk && !dr) { const fold = ["UpperArmL", "LowerArmL", "WristL", "UpperArmR", "LowerArmR", "WristR"]; fold.forEach((n, i) => anim[i].copy(B[n].quaternion)); const w = Math.sin(hang.a), x = hang.rope ? 0.035 : 0.24, z = hang.rope ? 0.34 : 0.44; stow(true); turn(B.Torso, Y, 0.12 * w * clk); turn(B.Head, X, -0.35 * clk); H.put("L", [x, 1.72 - 0.26 * w, z], hang.rope ? [0, 1, 0.05] : [-0.5, 1, 0], [0.9, -0.5, 0]); H.put("R", [-x, 1.72 + 0.26 * w, z], hang.rope ? [0, 1, 0.05] : [0.5, 1, 0], [-0.9, -0.5, 0]); H.fists(1, 1); fold.forEach((n, i) => { B[n].quaternion.copy(anim[i].slerp(B[n].quaternion, clk)); }); o.updateMatrixWorld(true); }
      if (dr) { // side on, bow arm out, string hand to the jaw
        if (!bow) { bow = makeBow(); const k = 1 / (B.WristL.getWorldScale(a).x / (me.getWorldScale(b).x || 1)); bow.scale.setScalar(k); bow.position.set(0, 0.085 * k, 0); B.WristL.add(bow); } if (!keep) { stow(true); bow.visible = dr > 0.25; }
        const fold = ["UpperArmL", "LowerArmL", "WristL", "UpperArmR", "LowerArmR", "WristR"]; fold.forEach((n, i) => anim[i].copy(B[n].quaternion));
        const k = sm(dr), rec = shot < 0.42 && !(shot < 0.07 && !keep) ? 1 : 0, kick = rec ? Math.exp(-shot * 9) : 0; turn(B.Torso, Y, -0.78 * k); turn(B.Neck, Y, 0.4 * k); turn(B.Head, Y, 0.36 * k); turn(B.Head, Z, -0.1 * k * (1 - rec));
        const lp = [0.1, 1.44 - 0.03 * kick, 0.78], full = [-0.06, 1.47, 0.16], nock = [0.06, 1.42, 0.56], rp = rec ? m3(full, [-0.22, 1.4, 0.0], sm(shot / 0.14)) : m3(nock, full, sm(pull)); H.put("L", lp, [0.1, 1, 0.02], [1, -0.55, 0]); H.put("R", rp, [0.12, 1, 0.2], [-1, 0.28, -0.7]); H.fists(1, 1);
        if (dr < 0.97) fold.forEach((n, i) => { B[n].quaternion.copy(anim[i].slerp(B[n].quaternion, k)); }); o.updateMatrixWorld(true);
        if (rec) bow.userData.string(a.set(0, TY + Math.sin(shot * 150) * 0.035 * Math.exp(-shot * 12), 0), false); else if (dr > 0.6) { pos(B.WristR, a); B.WristR.getWorldQuaternion(q2); a.addScaledVector(b.set(0, 0.085, 0).applyQuaternion(q2), me.getWorldScale(c).x); bow.worldToLocal(a); if (a.y > TY) a.set(0, TY, 0); bow.userData.string(a, true); }
      } else if (casting) { // drawn in to the heart, thrown open, let go
        stow(false); const fold = ["UpperArmL", "LowerArmL", "WristL"]; fold.forEach((n, i) => anim[i].copy(B[n].quaternion)); const t = cast / castL, g = sm(t / 0.2), th = sm((t - 0.2) / 0.16), out = 1 - sm((t - 0.68) / 0.32), w = g * out; turn(B.Torso, Y, (0.34 * (1 - th) - 0.5 * th) * w); turn(B.Torso, X, (-0.06 + 0.2 * th) * w); turn(B.Head, Y, (-0.2 * (1 - th) + 0.36 * th) * w);
        H.put("L", m3([0.1, 1.24, 0.24], [0.06, 1.42, 0.74], th), m3([-0.3, 1, 0.1], [-1, 0.1, 0], th), [1, -0.7, -0.2]); turn(B.WristL, X, -1.05 * th); fold.forEach((n, i) => { B[n].quaternion.copy(anim[i].slerp(B[n].quaternion, w)); }); o.updateMatrixWorld(true);
      }
    }
  };
  return S;
}
