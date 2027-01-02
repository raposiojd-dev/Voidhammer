// Hands on the work (John, 2 Jan: "the second hand doesn't hold the axe"). The tool is moved, and the arms follow it: each hand is put
// on the handle and the elbow falls where an elbow would. All in the worker's own space: x to their left, y up, z ahead, metres.
import * as THREE from "./three.module.min.js";
const V3 = THREE.Vector3, QU = THREE.Quaternion, UP = new V3(0, 1, 0), X = new V3(1, 0, 0);
const sm = (k) => (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k)), mix = (a, b, k) => a + (b - a) * k;
// two hands on one handle. keys: time, the left hand, which way the tool points, which way its edge faces, how far up the handle the right hand sits, twist, lean
const RDY = [[0.14, 1.02, 0.3], [-0.5, 0.78, 0.2], [0.55, 0.1, 0.8]];
export const PLAN = {
  chop: { tool: "axe", far: 1.22, l: -0.07, k: [[0, ...RDY, 0.34, 0.1, 0.06], [0.19, [0.0, 1.3, 0.4], [-0.72, 0.5, -0.46], [0.5, -0.1, 0.84], 0.4, 0.62, -0.04], [0.25, [0.06, 1.22, 0.44], [-0.9, 0.16, 0.24], [0.3, -0.1, 0.95], 0.28, 0.2, 0.1], [0.3, [0.13, 1.06, 0.42], [-0.58, -0.07, 0.8], [0.8, -0.06, 0.58], 0.17, -0.3, 0.2], [0.44, [0.13, 1.06, 0.42], [-0.58, -0.07, 0.8], [0.8, -0.06, 0.58], 0.17, -0.3, 0.2], [0.66, ...RDY, 0.34, 0.1, 0.06]] },
  dig: { tool: "pick", far: 1.45, l: -0.07, k: [[0, [0.12, 1.0, 0.32], [-0.42, 0.86, 0.28], [0, -0.3, 0.95], 0.34, 0.05, 0.08], [0.2, [0.02, 1.46, 0.36], [-0.12, 0.78, -0.62], [0, 0.62, 0.78], 0.36, 0.1, -0.12], [0.25, [0.02, 1.36, 0.42], [-0.06, 0.9, 0.42], [0, -0.42, 0.9], 0.26, 0, 0.1], [0.3, [0.03, 1.06, 0.4], [-0.04, 0.36, 0.93], [0, -0.93, 0.36], 0.16, 0, 0.36], [0.44, [0.03, 1.05, 0.4], [-0.04, 0.34, 0.94], [0, -0.94, 0.34], 0.16, 0, 0.37], [0.66, [0.12, 1.0, 0.32], [-0.42, 0.86, 0.28], [0, -0.3, 0.95], 0.34, 0.05, 0.08]] },
  heat: { tool: "tongs", far: 1.55, l: 0.3, k: [[0, [0.04, 1.06, 0.42], [0.18, 0.05, 0.98], [0, 1, 0], 0, 0.06, 0.08], [0.18, [0.04, 1.08, 0.34], [0.18, 0.05, 0.98], [0, 1, 0], 0, 0.1, 0], [0.32, [0.04, 1.05, 0.56], [0.14, 0, 0.99], [0, 1, 0], 0, -0.02, 0.26], [0.48, [0.04, 1.05, 0.55], [0.14, 0, 0.99], [0.4, 0.9, 0], 0, -0.02, 0.24], [0.66, [0.04, 1.06, 0.42], [0.18, 0.05, 0.98], [0, 1, 0], 0, 0.06, 0.08]] },
  quench: { tool: "tongs", far: 0.98, l: 0.3, k: [[0, [0.06, 1.1, 0.44], [0.2, 0.05, 0.97], [0, 1, 0], 0, 0, 0.06], [0.16, [0.06, 1.2, 0.42], [0.2, 0.2, 0.95], [0, 1, 0], 0, 0, 0], [0.32, [0.04, 1.0, 0.46], [0.14, -0.52, 0.84], [0, 0.84, 0.52], 0, 0, 0.3], [0.5, [0.04, 1.0, 0.46], [0.14, -0.54, 0.82], [0, 0.82, 0.54], 0, 0, 0.3], [0.66, [0.06, 1.1, 0.44], [0.2, 0.05, 0.97], [0, 1, 0], 0, 0, 0.06]] },
  bake: { tool: "peel", far: 1.9, l: 0.34, k: [[0, [0.05, 1.04, 0.42], [0.16, 0, 0.98], [0, 1, 0], 0, 0.06, 0.08], [0.18, [0.05, 1.06, 0.34], [0.16, 0.03, 0.98], [0, 1, 0], 0, 0.12, 0], [0.34, [0.04, 1.04, 0.58], [0.12, 0, 0.99], [0, 1, 0], 0, -0.06, 0.28], [0.48, [0.04, 1.04, 0.56], [0.12, 0, 0.99], [0, 1, 0], 0, -0.04, 0.26], [0.66, [0.05, 1.04, 0.42], [0.16, 0, 0.98], [0, 1, 0], 0, 0.06, 0.08]] },
  // one tool, and the other hand with work of its own. keys: time, right hand, tool points, edge faces, left hand, its thumb, twist, lean
  forge: { tool: "hammer", aid: "grips", far: 0.72, k: [[0, [-0.2, 1.16, 0.3], [0.1, 0.62, 0.78], [0, 0.78, -0.62], [0.24, 1.1, 0.36], [-0.5, -0.24, 0.83], 0.1, 0.12], [0.2, [-0.25, 1.56, 0.2], [0.05, 0.86, -0.5], [0, -0.5, -0.86], [0.24, 1.1, 0.36], [-0.5, -0.24, 0.83], 0.24, 0], [0.3, [-0.1, 1.11, 0.36], [0.16, -0.02, 0.98], [0, 1, 0], [0.24, 1.08, 0.38], [-0.5, -0.22, 0.83], -0.08, 0.26], [0.36, [-0.1, 1.13, 0.36], [0.16, 0.06, 0.98], [0, 1, 0], [0.24, 1.08, 0.38], [-0.5, -0.22, 0.83], -0.08, 0.25], [0.66, [-0.2, 1.16, 0.3], [0.1, 0.62, 0.78], [0, 0.78, -0.62], [0.24, 1.1, 0.36], [-0.5, -0.24, 0.83], 0.1, 0.12]] },
  cut: { tool: "sickle", far: 0.62, fist: 1, k: [[0, [-0.32, 0.98, 0.34], [-0.3, -0.1, 0.95], [0.95, 0, 0.3], [0.16, 0.92, 0.5], [0, 1, 0.1], 0.1, 0.3], [0.18, [-0.44, 0.96, 0.3], [-0.62, -0.1, 0.78], [0.78, 0, 0.62], [0.12, 0.84, 0.56], [0, 1, 0.1], 0.28, 0.42], [0.32, [-0.04, 0.8, 0.5], [0.42, -0.08, 0.9], [0.9, 0, -0.42], [0.14, 0.88, 0.52], [0, 1, 0.1], -0.2, 0.5], [0.44, [0.0, 0.84, 0.44], [0.6, 0, 0.8], [0.8, 0, -0.6], [0.24, 1.04, 0.38], [0, 1, 0.1], -0.2, 0.36], [0.66, [-0.32, 0.98, 0.34], [-0.3, -0.1, 0.95], [0.95, 0, 0.3], [0.16, 0.92, 0.5], [0, 1, 0.1], 0.1, 0.3]] },
  // bare hands. keys: time, right hand, its thumb, left hand, its thumb, twist, lean
  dough: { far: 1.2, k: [[0, [-0.1, 1.14, 0.46], [1, 0, 0.2], [0.1, 1.14, 0.46], [-1, 0, 0.2], 0, 0.2], [0.18, [-0.09, 1.2, 0.36], [1, 0, 0.2], [0.11, 1.16, 0.42], [-1, 0, 0.2], 0.1, 0.1], [0.32, [-0.06, 1.06, 0.58], [1, 0, 0.2], [0.07, 1.06, 0.56], [-1, 0, 0.2], -0.08, 0.38], [0.46, [-0.09, 1.1, 0.48], [1, 0, 0.2], [0.07, 1.06, 0.56], [-1, 0, 0.2], 0.06, 0.28], [0.66, [-0.1, 1.14, 0.46], [1, 0, 0.2], [0.1, 1.14, 0.46], [-1, 0, 0.2], 0, 0.2]] },
  weave: { far: 0.8, k: [[0, [-0.2, 1.12, 0.44], [1, 0, 0.3], [0.2, 1.12, 0.44], [-1, 0, 0.3], 0, 0.14], [0.18, [-0.3, 1.14, 0.42], [1, 0.3, 0.3], [0.2, 1.1, 0.46], [-1, 0, 0.3], 0.16, 0.14], [0.32, [-0.03, 1.1, 0.54], [1, 0.2, 0.2], [0.26, 1.12, 0.46], [-1, 0, 0.3], -0.14, 0.26], [0.46, [-0.14, 1.12, 0.46], [1, 0, 0.3], [0.12, 1.12, 0.54], [-1, 0.2, 0.2], 0.08, 0.24], [0.66, [-0.2, 1.12, 0.44], [1, 0, 0.3], [0.2, 1.12, 0.44], [-1, 0, 0.3], 0, 0.14]] },
  lift: { far: 0.85, k: [[0, [-0.24, 1.0, 0.32], [0.1, 1, 0.1], [0.24, 1.0, 0.32], [-0.1, 1, 0.1], 0, 0.1], [0.24, [-0.33, 0.78, 0.48], [0.1, 1, 0.1], [0.33, 0.78, 0.48], [-0.1, 1, 0.1], 0, 0.55], [0.44, [-0.33, 1.16, 0.46], [0.1, 1, 0.1], [0.33, 1.16, 0.46], [-0.1, 1, 0.1], 0, 0.04], [0.58, [-0.33, 1.22, 0.5], [0.1, 1, 0.1], [0.33, 1.22, 0.5], [-0.1, 1, 0.1], 0, 0.14], [0.78, [-0.24, 1.0, 0.32], [0.1, 1, 0.1], [0.24, 1.0, 0.32], [-0.1, 1, 0.1], 0, 0.1]] }
};
PLAN.fell = PLAN.chop; PLAN.crack = PLAN.dig; PLAN.bread = PLAN.bake; PLAN.loaf = PLAN.dough; PLAN.bolt = PLAN.weave; PLAN.crate = PLAN.uncrate = PLAN.lift; PLAN.sheaf = Object.assign({}, PLAN.lift, { far: 0.8 });

export function makeHands(me) {
  const B = {}; for (const s of ["L", "R"]) for (const n of ["UpperArm", "LowerArm", "Wrist"]) if (!(B[n + s] = me.getObjectByName(n + s))) return null;
  const a = new V3(), b = new V3(), c = new V3(), d = new V3(), e = new V3(), S = new V3(), H = new V3(), EL = new V3(), F = new V3(), q = new QU(), q2 = new QU(), Q = new QU(), mq = new QU(), m = new THREE.Matrix4(), at = (o, v) => v.setFromMatrixPosition(o.matrixWorld);
  me.updateMatrixWorld(true); const l1 = at(B.UpperArmR, a).distanceTo(at(B.LowerArmR, b)), l2 = at(B.LowerArmR, a).distanceTo(at(B.WristR, b)), FIST = 0.085, neutral = { L: B.WristL.quaternion.clone(), R: B.WristR.quaternion.clone() };
  // a closed fist, read off the sword idle for the right and mirrored for the left
  const grip = [], ch = me.userData.ch, cl = ch && ch.clips && ch.clips.Idle_Sword; if (cl) for (const t of cl.tracks) { const z = /^(.*(Index|Middle|Ring|Pinky|Thumb)\d)R\.quaternion$/.exec(t.name); if (!z) continue; const v = t.values, r = me.getObjectByName(z[1] + "R"), l = me.getObjectByName(z[1] + "L"); if (r && l) grip.push([r, l, new QU(v[0], v[1], v[2], v[3]), new QU(v[0], -v[1], -v[2], v[3])]); }
  let was = null;
  const world = (o, Qw) => { o.parent.getWorldQuaternion(q2); o.quaternion.copy(q2.invert().multiply(Qw)); o.updateMatrixWorld(true); };
  const aim = (o, kid, to) => { at(o, a); at(kid, b).sub(a).normalize(); c.copy(to).sub(a).normalize(); q.setFromUnitVectors(b, c); o.getWorldQuaternion(q2); world(o, q.clone().multiply(q2)); };
  // p: where the middle of the fist goes, th: which way its thumb points, both in the worker's space. Gives back how far short the hand fell
  function put(s, p, th, pole) {
    const U = B["UpperArm" + s], L = B["LowerArm" + s], W = B["Wrist" + s], o = s === "R" ? -1 : 1; me.getWorldQuaternion(mq); const P = d.set(p[0], p[1], p[2]).applyMatrix4(me.matrixWorld).clone(), T = e.set(th[0], th[1], th[2]).normalize().applyQuaternion(mq).clone(); at(U, S); let gap = 0; F.copy(P).sub(S).normalize();
    for (let i = 0; i < 4; i++) { // the fist sits beyond the wrist, square across the handle
      c.copy(F).addScaledVector(T, -F.dot(T)); if (c.lengthSq() < 1e-4) c.copy(UP).addScaledVector(T, -UP.dot(T)); c.normalize(); H.copy(P).addScaledVector(c, -FIST); a.copy(H).sub(S); const D = a.length(), R = Math.max(Math.abs(l1 - l2) + 0.02, Math.min(l1 + l2 - 0.002, D)); gap = Math.abs(D - R); a.multiplyScalar(1 / (D || 1));
      const k = (l1 * l1 - l2 * l2 + R * R) / (2 * R), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)); if (pole) b.set(pole[0], pole[1], pole[2]); else b.set(0.6 * o, -0.8, -0.3); b.applyQuaternion(mq); b.addScaledVector(a, -b.dot(a)).normalize(); EL.copy(S).addScaledVector(a, k).addScaledVector(b, h); H.copy(S).addScaledVector(a, R); F.copy(H).sub(EL).normalize();
    }
    const Yw = c.copy(F).addScaledVector(T, -F.dot(T)).normalize().clone(), hx = H.clone(); aim(U, L, EL); aim(L, W, hx);
    const Xw = T.clone().multiplyScalar(s === "R" ? -1 : 1); m.makeBasis(Xw, Yw, new V3().crossVectors(Xw, Yw)); Q.setFromRotationMatrix(m);
    // half the turn of the hand is taken by the forearm, as it is in yours
    L.getWorldQuaternion(q); q.multiply(neutral[s]).invert().premultiply(Q); let w = 2 * Math.atan2(q.x * F.x + q.y * F.y + q.z * F.z, q.w); w = Math.atan2(Math.sin(w), Math.cos(w)); L.getWorldQuaternion(q); world(L, new QU().setFromAxisAngle(F, w * 0.5).multiply(q)); world(W, Q.clone()); return gap;
  }
  const quat = (D, E, out) => { a.set(D[0], D[1], D[2]).normalize(); b.set(E[0], E[1], E[2]); b.addScaledVector(a, -b.dot(a)).normalize(); c.crossVectors(a, b); return out.setFromRotationMatrix(m.makeBasis(a, b, c)); };
  const qa = new QU(), qb = new QU(), v3 = (A, Z, u) => [mix(A[0], Z[0], u), mix(A[1], Z[1], u), mix(A[2], Z[2], u)];
  // where everything is at time t of a stroke
  function look(pl, t) {
    const K = pl.k; let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; const A = K[i], Z = K[i + 1], hit = Z[0] >= 0.28 && Z[0] <= 0.35 && K.length > 4, u0 = Math.max(0, Math.min(1, (t - A[0]) / (Z[0] - A[0]))), u = hit ? u0 * u0 : sm(u0), n = A.length, o = { tw: mix(A[n - 2], Z[n - 2], u), ln: mix(A[n - 1], Z[n - 1], u) };
    if (pl.l !== undefined) { o.p = v3(A[1], Z[1], u); o.q = quat(A[2], A[3], qa).clone().slerp(quat(Z[2], Z[3], qb), u); o.r = mix(A[4], Z[4], u); } else if (pl.tool) { o.p = v3(A[1], Z[1], u); o.q = quat(A[2], A[3], qa).clone().slerp(quat(Z[2], Z[3], qb), u); o.lp = v3(A[4], Z[4], u); o.ld = v3(A[5], Z[5], u); } else { o.p = v3(A[1], Z[1], u); o.rd = v3(A[2], Z[2], u); o.lp = v3(A[3], Z[3], u); o.ld = v3(A[4], Z[4], u); } return o;
  }
  const ease3 = (x, y, k) => { for (let i = 0; i < 3; i++) x[i] = mix(x[i], y[i], k); };
  function toward(o, g, k) { o.tw = mix(o.tw, g.tw, k); o.ln = mix(o.ln, g.ln, k); ease3(o.p, g.p, k); if (g.q) o.q.slerp(g.q, k); if (g.r !== undefined) o.r = mix(o.r, g.r, k); if (g.lp) { ease3(o.lp, g.lp, k); ease3(o.ld, g.ld, k); } if (g.rd) ease3(o.rd, g.rd, k); return o; }
  // lay the arms on. tool, aid: the meshes, which are children of the worker
  function lay(pl, o, tool, aid) {
    let g = 0; me.updateMatrixWorld(true);
    if (pl.l !== undefined) { const D = new V3(1, 0, 0).applyQuaternion(o.q), dd = [D.x, D.y, D.z], r = o.r - pl.l; if (tool) { tool.quaternion.copy(o.q); tool.position.set(o.p[0] - D.x * pl.l, o.p[1] - D.y * pl.l, o.p[2] - D.z * pl.l); } g = Math.max(put("L", o.p, dd), put("R", [o.p[0] + D.x * r, o.p[1] + D.y * r, o.p[2] + D.z * r], dd)); }
    else if (pl.tool) { const D = new V3(1, 0, 0).applyQuaternion(o.q); if (tool) { tool.quaternion.copy(o.q); tool.position.set(o.p[0], o.p[1], o.p[2]); } if (aid) { aid.position.set(o.lp[0], o.lp[1], o.lp[2]); quat(o.ld, [0, 1, 0], aid.quaternion); } g = Math.max(put("R", o.p, [D.x, D.y, D.z]), put("L", o.lp, o.ld)); } else g = Math.max(put("R", o.p, o.rd), put("L", o.lp, o.ld));
    const both = pl.l !== undefined || pl.aid || pl.fist; if (!was) was = grip.map((z) => [z[0].quaternion.clone(), z[1].quaternion.clone()]); grip.forEach((z, i) => { z[0].quaternion.copy(pl.tool ? z[2] : was[i][0]); z[1].quaternion.copy(both ? z[3] : was[i][1]); }); return g;
  }
  function free() { if (was) { grip.forEach((z, i) => { z[0].quaternion.copy(was[i][0]); z[1].quaternion.copy(was[i][1]); }); was = null; } }
  const fists = (l, r) => { if (!was) was = grip.map((z) => [z[0].quaternion.clone(), z[1].quaternion.clone()]); grip.forEach((z) => { if (r) z[0].quaternion.copy(z[2]); if (l) z[1].quaternion.copy(z[3]); }); };
  return { look, toward, lay, free, put, fists };
}
