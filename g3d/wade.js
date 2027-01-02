// Voidhammer: water you can walk through (John, 2 Jan 2027: "walk through shallow water like puddles but add in the splash and ripple effects").
// Rings that spread on the surface, drops thrown up by feet and hooves, legs that go under, and rain pocking the puddles.
// Two draw calls in all, both off when nothing is wet.
import * as THREE from "./three.module.min.js";
import { NOISE, VH_WX } from "./art.js";
let ND = null;
// the same noise the ground shader lays its puddles with, read here at one point
const nz = (x, y) => { if (!ND) { const d = NOISE.image.data; ND = new Float32Array(d.length); for (let i = 0; i < d.length; i++) ND[i] = THREE.DataUtils.fromHalfFloat(d[i]); }
  const X = Math.floor(x), Y = Math.floor(y); let u = x - X, v = y - Y; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = X & 255, b = (X + 1) & 255, c = (Y & 255) << 8, d = ((Y + 1) & 255) << 8; return (ND[c + a] * (1 - u) + ND[c + b] * u) * (1 - v) + (ND[d + a] * (1 - u) + ND[d + b] * u) * v; };
const ss = THREE.MathUtils.smoothstep;
// kind: what groundMat was given (0 none, 1, "rain", "ice"). 0 dry to 1 the middle of a puddle
export function puddleAt(x, z, kind) {
  if (kind === "ice") return 0; const px = kind ? 1 : 0, py0 = kind === "rain" ? 0.7 : 0.8, pw = Math.max(px, VH_WX.value.x), py = py0 - 0.2 * VH_WX.value.x; if (pw < 0.05 || VH_WX.value.y > 0.5) return 0;
  const u = x / 3.5, v = z / 3.5; return pw * ss(nz(u * 1.1 + 7.3, v * 1.1 + 7.3) * 0.8 + nz(u * 3.1, v * 3.1) * 0.14 + nz(u * 9.7, v * 9.7) * 0.06, py + 0.02, py + 0.2);
}
// o: { st, scene, deep(x, z): metres of water over the ground here, 0 none; top(x, z): how high its surface stands; pud(x, z): puddle 0..1; ground(x, z); sky; tint }
export function makeWade(o) {
  const { st, scene } = o, track = (x) => st.track(x), lo = st.gfx === "low", NR = lo ? 20 : 44, ND9 = lo ? 50 : 150, sk = o.sky && o.sky.material.uniforms, sky = sk ? sk.hor : { value: new THREE.Color(0x8090a0) };
  // rings
  const rg = track(new THREE.PlaneGeometry(1, 1)); rg.rotateX(-Math.PI / 2); rg.setAttribute("rA", new THREE.InstancedBufferAttribute(new Float32Array(NR * 2), 2));
  const rm = track(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { sky, lit: { value: 1 } },
    vertexShader: "attribute vec2 rA; varying vec2 u, a; void main(){ u = uv * 2.0 - 1.0; a = rA; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }",
    // three crests, the outer one strongest, each with a bright side and a dark side so it reads as a shape and not a drawn circle
    fragmentShader: "uniform vec3 sky; uniform float lit; varying vec2 u, a; void main(){ float r = length(u), k = a.x, s = 0.0; for (int i = 0; i < 3; i++) { float c = k * (1.0 - float(i) * 0.27), w = 0.035 + 0.05 * k; s += sin(clamp((r - c) / w, -1.0, 1.0) * 3.1416) * smoothstep(w, 0.0, abs(r - c)) * (1.0 - float(i) * 0.3); } float e = (1.0 - k) * (1.0 - k) * a.y * smoothstep(1.0, 0.8, r), m = abs(s) * e; vec3 c = s * (u.x * 0.6 - u.y * 0.8 + 0.35) > 0.0 ? sky * 1.05 + 0.05 : sky * 0.15; gl_FragColor = vec4(c * lit, clamp(m * 1.2, 0.0, 0.5)); if (gl_FragColor.a < 0.01) discard;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  const rings = new THREE.InstancedMesh(rg, rm, NR), R = []; rings.frustumCulled = false; rings.renderOrder = 3; rings.userData.hillBaked = 1; rings.visible = false; scene.add(rings); track({ dispose: () => rings.dispose() }); for (let i = 0; i < NR; i++) R.push({ t: 9, d: 1, x: 0, y: 0, z: 0, s: 1, a: 0 });
  // drops: short streaks that fly and fall back
  const dg = track(new THREE.BufferGeometry()), P = new Float32Array(ND9 * 12), V = new Float32Array(ND9 * 12), A = new Float32Array(ND9 * 8), C = new Float32Array(ND9 * 8), ix = [], D = []; for (let i = 0; i < ND9; i++) { D.push({ t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, f: 0, s: 1, l: 1 }); for (let q = 0; q < 4; q++) { C[(i * 4 + q) * 2] = q & 1 ? 1 : -1; C[(i * 4 + q) * 2 + 1] = q > 1 ? 1 : -1; } const b = i * 4; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  const at = (n, a, k) => { const q = new THREE.BufferAttribute(a, k); q.setUsage(THREE.DynamicDrawUsage); dg.setAttribute(n, q); return q; }, aP = at("position", P, 3), aV = at("vel", V, 3), aA = at("da", A, 2); dg.setAttribute("cn", new THREE.BufferAttribute(C, 2)); dg.setIndex(ix);
  const dm = track(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { sky, lit: rm.uniforms.lit },
    vertexShader: "attribute vec3 vel; attribute vec2 da, cn; varying vec2 c; varying float a; void main(){ c = cn; a = da.x; vec4 p = viewMatrix * vec4(position, 1.0); vec3 k = (viewMatrix * vec4(vel, 0.0)).xyz * 0.022; vec2 n = normalize(vec2(-k.y, k.x) + 1e-5); p.xyz += k * cn.y + normalize(k + 1e-5) * da.y * cn.y; p.xy += n * cn.x * da.y; gl_Position = projectionMatrix * p; }",
    fragmentShader: "uniform vec3 sky; uniform float lit; varying vec2 c; varying float a; void main(){ float r = length(c), e = smoothstep(1.0, 0.45, r) * a; if (e < 0.02) discard; gl_FragColor = vec4((sky * 1.1 + 0.2 + 0.35 * smoothstep(0.5, 0.0, length(c - vec2(-0.25, 0.3)))) * lit, e * 0.72);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  const drops = new THREE.Mesh(dg, dm); drops.frustumCulled = false; drops.renderOrder = 4; drops.userData.hillBaked = 1; drops.visible = false; scene.add(drops);
  let rn = 0, dn = 0, liveR = 0, liveD = 0, rainT = 0; const Q = Math.random, m4 = new THREE.Matrix4();
  const api = { rings, drops, n: { ring: 0, splash: 0 },
    ring(x, z, size, life, a, y) { const q = R[rn++ % NR]; q.t = 0; q.d = life; q.x = x; q.z = z; q.y = (y === undefined ? o.top(x, z) : y) + 0.015; q.s = size; q.a = a; liveR = 1; api.n.ring++; },
    // a foot or a hoof goes in: k 0..1.5 how hard, (dx, dz) the way it is going
    splash(x, z, k, dx, dz) { const y = o.top(x, z), n = Math.round((lo ? 5 : 11) * k + 2); api.ring(x, z, 0.9 + k * 1.1, 0.9 + k * 0.5, Math.min(1, 0.55 + k * 0.5), y); if (k > 0.7) api.ring(x + dx * 0.25, z + dz * 0.25, 1.5 + k * 1.2, 1.5, 0.5, y); api.n.splash++; liveD = 1;
      for (let i = 0; i < n; i++) { const q = D[dn++ % ND9], a = Q() * 6.283, s = (0.5 + Q() * 1.3) * (0.5 + k * 0.7); q.t = q.l = 0.8; q.x = x + Math.cos(a) * 0.09; q.z = z + Math.sin(a) * 0.09; q.y = y + 0.02; q.f = y; q.vx = Math.cos(a) * s + dx * k * 0.8; q.vz = Math.sin(a) * s + dz * k * 0.8; q.vy = (1 + Q() * 1.7) * (0.55 + k * 0.6); q.s = (0.009 + Q() * 0.016) * (0.8 + k * 0.4); q.r = Q() < 0.25; } },
    // rain pocking whatever is wet near the camera
    rain(dt, cx, cz, amt) { if (amt < 0.05) return; rainT += dt * amt * (lo ? 10 : 30); while (rainT > 1) { rainT--; const a = Q() * 6.283, r = 1.5 + Math.sqrt(Q()) * 9, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, d = o.deep(x, z); if (d > 0.03 || o.pud(x, z) > 0.45) api.ring(x, z, 0.26 + Q() * 0.2, 0.55, 0.5); } },
    tick(dt, light) { rm.uniforms.lit.value = light === undefined ? 1 : light;
      if (liveR) { liveR = 0; const a = rg.attributes.rA; for (let i = 0; i < NR; i++) { const q = R[i]; q.t += dt; const k = q.t / q.d, on = k < 1; if (on) liveR = 1; const s = on ? q.s * 2 : 0; m4.makeScale(s, 1, s); m4.setPosition(q.x, q.y, q.z); rings.setMatrixAt(i, m4); a.setXY(i, 0.12 + 0.86 * (1 - Math.pow(1 - Math.min(1, k), 1.7)), q.a); } rings.instanceMatrix.needsUpdate = true; a.needsUpdate = true; } rings.visible = !!liveR;
      if (liveD) { liveD = 0; for (let i = 0; i < ND9; i++) { const q = D[i]; if (q.t > 0) { q.t -= dt; q.vy -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.vy < 0 && q.y <= q.f) { q.t = 0; if (q.r) api.ring(q.x, q.z, 0.22, 0.5, 0.45, q.f); } } const on = q.t > 0; if (on) liveD = 1; for (let c = 0; c < 4; c++) { const j = i * 4 + c; P[j * 3] = q.x; P[j * 3 + 1] = on ? q.y : -999; P[j * 3 + 2] = q.z; V[j * 3] = q.vx; V[j * 3 + 1] = q.vy; V[j * 3 + 2] = q.vz; A[j * 2] = on ? Math.min(1, q.t * 5) : 0; A[j * 2 + 1] = q.s; } } aP.needsUpdate = aV.needsUpdate = aA.needsUpdate = true; } drops.visible = !!liveD; } };
  // who is in it: each one's legs go under, and each stride throws up water. who: [{ o: object, big: a horse }]
  const sunk = new Map(), gait = new WeakMap();
  api.undo = () => { for (const [ob, d] of sunk) ob.position.y += d; sunk.clear(); };
  api.walk = (dt, who, hx, hz) => { let mine = 0; for (const w of who) { const ob = w.o, x = ob.position.x, z = ob.position.z; if (Math.abs(x - hx) > 26 || Math.abs(z - hz) > 26) continue; let g = gait.get(ob); if (!g) gait.set(ob, (g = { x, z, d: 0, s: 0, t: 0, wet: 0 })); const mx = x - g.x, mz = z - g.z, mv = Math.hypot(mx, mz); g.x = x; g.z = z; if (mv > 2) continue;
      const dp = o.deep(x, z), pd = dp > 0.02 ? 0 : o.pud(x, z), sink = Math.min(w.big ? 0.5 : 0.4, dp > 0 ? dp : 0), wet = dp > 0.12 || pd > 0.4; if (sink > 0.005) { ob.position.y -= sink; sunk.set(ob, sink); } if (w.me) mine = dp > 0.12 ? Math.min(1, dp / 0.34) : 0;
      if (!wet) { g.wet = 0; continue; } const sp = mv / Math.max(dt, 0.001), nx = mv ? mx / mv : 0, nz9 = mv ? mz / mv : 0; if (!g.wet) { g.wet = 1; if (sp > 1) { api.splash(x, z, dp > 0.12 ? 1.1 : 0.7, nx, nz9); g.d = 0; } }
      g.d += mv; g.t += dt; const L = w.big ? 0.95 : sp > 4 ? 1.15 : 0.72; if (g.d > L) { g.d = 0; g.s ^= 1; const e = (g.s ? 1 : -1) * (w.big ? 0.28 : 0.13), k = (dp > 0.12 ? 0.55 : 0.32) + Math.min(0.75, sp * 0.1) + (w.big ? 0.35 : 0); api.splash(x - nz9 * e + nx * 0.2, z + nx * e + nz9 * 0.2, k, nx, nz9); } else if (g.t > 1.5 && sp < 0.4 && dp > 0.12) { g.t = 0; api.ring(x, z, 1.1, 1.9, 0.35); } }
    return mine; };
  return api;
}
