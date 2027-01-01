// Indoors and underground (30 Dec, John: "do the same for caves and inside peoples homes and the inn").
// Rooms get real windows. The sun and moon stand where they do outside, one light with one shadow map, and a shell nobody sees keeps
// it out everywhere except through the glass, so the bright patch on the floor crosses the room as the day goes and people stand in it.
// Fires throw shadows from a single spare light. Caves take daylight at the mouth and through cracks overhead, with mist and drips.
import * as THREE from "./three.module.min.js";
import { Merge } from "./art.js";
import { lightAt, mistAt, cloudOver } from "./daylight.js";
import { weatherAt, WX_KINDS, noise } from "./weather.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), SS = THREE.MathUtils.smoothstep;
const SUNC = new THREE.Color(0xffe6bc), LOWC = new THREE.Color(0xff9a50), MOONC = new THREE.Color(0x8fa8ea), NTOP = new THREE.Color(0x070b18), NHOR = new THREE.Color(0x1c2744), DAWN = new THREE.Color(0xffa060), WHITE = new THREE.Color(0xffffff), CANDLE = new THREE.Color(0xffdcae);
const DARKER = { shadow: 0.45, metal: 0.8, spirit: 0.8 }; // how much of the sun each Realm's own air lets down

// ---------- what it is doing outside, for somebody who can't see the sky ----------
export function makeOutside(o) { // o: realm, P, hour(), day(), buried
  const at = { sky: V(0, 1, 0), dir: V(0, 1, 0) }, q = { at, day: 1, k: 0, over: 0, rain: 0, snow: 0, fog: 0, dark: 0, wind: 0, flash: 0, mist: 0, top: new THREE.Color(), hor: new THREE.Color(), col: new THREE.Color(), sky: new THREE.Color(), dir: at.dir };
  const top0 = new THREE.Color(o.P.sky).lerp(WHITE, 0.16), hor0 = new THREE.Color(o.P.fog).lerp(WHITE, 0.42), fc = new THREE.Color(), dim = DARKER[o.realm] || 1; let kind = {}, chk = 0, first = true, bolt = 8, t = 0;
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  q.tick = (dt) => {
    let h = 12; try { h = o.hour(); } catch (e) {} if (!(h >= 0)) h = 12; t += dt; chk -= dt;
    if (window.__wxFast) { window.__wxFast = 0; first = true; chk = 0; } if (chk <= 0) { chk = 1.5; let d = 1.5; try { d = o.day(); } catch (e) {} kind = WX_KINDS[window.__vhWx || weatherAt(o.realm, d)] || {}; }
    lightAt(h, at); const e = first ? 1 : 1 - Math.exp(-dt / 4), f = kind.fall || "", go = (k, v) => { q[k] += (v - q[k]) * e; };
    go("rain", /rain/.test(f) ? kind.amt : 0); go("snow", /snow|drift/.test(f) ? kind.amt : 0); go("dark", kind.dark || 0); go("wind", kind.wind || 0); go("fog", clamp(((kind.fog || 1) - 1) / 2.4, 0, 1));
    const clear = (1 - Math.min(1, (kind.dark || 0) * 2.8)) * (1 - Math.min(1, Math.max(0, (kind.fog || 1) - 1.4) * 0.45)) * (1 - Math.min(1, (kind.cloud || 0) * 1.3)); go("over", 1 - clear * (1 - SS(cloudOver(at.sky, t, 0.45), 0.35, 0.9))); if (kind.col !== undefined) { if (first) fc.set(kind.col); else fc.lerp(new THREE.Color(kind.col), e); } first = false;
    if (kind.bolt && q.rain > 0.5) { bolt -= dt; if (bolt <= 0) { bolt = 9 + Math.random() * 14; q.flash = calm ? 0 : 1; if (q.snd) q.snd.thunder(0.6 + Math.random() * 2.6); } } q.flash = Math.max(0, q.flash - dt * 1.7);
    const n = at.night, w = at.warm; q.night = n; q.moon = at.moon; q.warm = w; q.mist = mistAt(h); q.hour = h;
    q.day = o.buried ? 0 : (1 - n) * (1 - q.dark * 0.6) * (1 - q.over * 0.22) * dim; q.k = o.buried ? 0 : at.k * (1 - q.over * 0.97) * (at.moon ? 1 : dim);
    q.col.copy(at.moon ? MOONC : SUNC); if (!at.moon) q.col.lerp(LOWC, w * 0.75 * (1 - SS(at.sky.y, 0.15, 0.6)));
    q.top.copy(top0).lerp(DAWN, w * 0.12).lerp(NTOP, n * 0.94); q.hor.copy(hor0).lerp(DAWN, w * 0.42 * (1 - q.over * 0.7)).lerp(NHOR, n * 0.9); const g = q.fog * 0.75; q.top.lerp(fc, g * (1 - n * 0.8)); q.hor.lerp(fc, g * 0.7 * (1 - n * 0.8));
    q.sky.copy(q.hor).lerp(WHITE, 0.45 * (1 - n)); if (n > 0) q.sky.lerp(MOONC, n * 0.7);
  };
  return q;
}

// ---------- shafts of light: soft sheets from an opening to whatever they land on. One draw call however many windows there are ----------
function makeShafts(st, scene, holes, stop, low) { // holes: { c, a, b, n } centre, two half-edges, outward normal; stop(p, d) = how far the light travels
  const S = low ? 0 : 4, QN = S * 2 + 1, n = holes.length, pos = new Float32Array(n * QN * 12), uv = new Float32Array(n * QN * 8), k9 = new Float32Array(n * QN * 8), ix = [];
  for (let i = 0; i < n * QN; i++) { const v = i * 4; ix.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); uv.set([0, 0, 1, 0, 0, 1, 1, 1], i * 8); }
  const g = st.track(new THREE.BufferGeometry()), pa = new THREE.BufferAttribute(pos, 3), ka = new THREE.BufferAttribute(k9, 2); g.setAttribute("position", pa); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("k", ka); g.setIndex(ix);
  const u = { col: { value: new THREE.Color() }, t: { value: 0 } }, m = st.track(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: "attribute vec2 k; varying vec2 q, s; varying vec3 w; varying float d; void main(){ q = uv; s = k; w = position; vec4 v = modelViewMatrix * vec4(position, 1.0); d = -v.z; gl_Position = projectionMatrix * v; }",
    fragmentShader: `uniform vec3 col; uniform float t; varying vec2 q, s; varying vec3 w; varying float d;
      void main(){ float a; if (s.y > 1.5 && s.y < 2.5) { float r = length(q - 0.5) * 2.0 + 0.16 * sin(atan(q.y - 0.5, q.x - 0.5) * 3.0 + w.x) ; a = smoothstep(1.0, 0.15, r) * 0.6; }
        else if (s.y > 0.5 && s.y < 1.5) { vec2 e = smoothstep(vec2(0.0), vec2(0.28), q) * smoothstep(vec2(0.0), vec2(0.28), 1.0 - q); a = e.x * e.y; }
        else { a = sin(3.14159 * q.x); a *= a * (1.0 - q.y * 0.5) * smoothstep(0.0, s.y > 2.5 ? 0.55 : 0.05, q.y) * smoothstep(1.0, 0.86, q.y); a *= 0.78 + 0.22 * sin(w.x * 1.7 + w.y * 2.3 + t * 0.35) * sin(w.z * 1.9 - w.y * 1.1 - t * 0.27); a *= smoothstep(0.6, 2.6, d); if (s.y > 2.5) a *= smoothstep(44.0, 14.0, d); }
        gl_FragColor = vec4(col * a * s.x, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.userData.hillBaked = 1; scene.add(mesh); const p = V(), r = V(), dn = V();
  return { mesh, u, set(dir, amt, spread) { // dir points at the light
    dn.copy(dir).negate(); let i = 0, any = 0;
    for (const h of holes) { const f = clamp(dir.dot(h.n) * 1.6, 0, 1) * amt * (h.k || 1), L = stop(h.c, dn); if (f > 0.01) any = 1;
      const quad = (a0, a1, b0, b1, flat, str) => { const put = (j, x, y, far) => { p.copy(h.c).addScaledVector(h.a, x).addScaledVector(h.b, y); if (far) p.addScaledVector(dn, flat ? p.y / Math.max(0.05, -dn.y) : L); if (flat) p.y = 0.075; pos[i * 12 + j * 3] = p.x; pos[i * 12 + j * 3 + 1] = p.y; pos[i * 12 + j * 3 + 2] = p.z; };
        if (flat) { const e = h.crack ? 2.1 : 1.2; put(0, -e, -e, 1); put(1, e, -e, 1); put(2, -e, e, 1); put(3, e, e, 1); } else { put(0, a0, b0, 0); put(1, a1, b1, 0); put(2, a0, b0, 1); put(3, a1, b1, 1); } for (let j = 0; j < 4; j++) { k9[i * 8 + j * 2] = str; k9[i * 8 + j * 2 + 1] = h.crack ? (flat ? 2 : 3) : flat ? 1 : 0; } i++; };
      for (let s = 0; s < S; s++) { const v = (s + 0.5) / S * 2 - 1; quad(v, v, -1, 1, 0, f * (h.crack ? 0.11 : 0.05)); quad(-1, 1, v, v, 0, f * (h.crack ? 0.11 : 0.05)); }
      r.copy(h.c).addScaledVector(dn, h.c.y / Math.max(0.05, -dn.y)); quad(0, 0, 0, 0, 1, (low || h.patch) && stop.inside(r) ? f * (h.patch || 0.42) : 0); }
    pa.needsUpdate = ka.needsUpdate = true; mesh.visible = !!any; } };
}

// ---------- the glass: leaded panes with the sky behind them, the roofs across the way, and whatever is falling ----------
const GLASS = `uniform vec3 top, hor, lit; uniform float t, rain, snow, fog, night, flash, sun; varying vec2 q; varying float s; varying vec2 sz;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){ vec2 p = q * sz, np = max(vec2(1.0), floor(sz / vec2(0.36, 0.4) + 0.5)), c = q * np, g = 0.5 - abs(fract(c) - 0.5), lw = g * sz / np; float dr = step(2.0, sz.y); vec2 id = floor(c) * (1.0 - dr); float wob = (h(id + s) - 0.5) * 0.05; vec2 e = q + wob; vec3 k;
    if (rain > 0.02) { vec2 r = vec2(floor(p.x * 26.0), 0.0); float o9 = h(r + s), y = fract(p.y * 0.55 + t * (0.22 + o9 * 0.4) + o9 * 7.0); float on = step(1.0 - rain * 0.55, h(r + 3.3)); float d = on * smoothstep(0.24, 0.0, y) * (1.0 - abs(fract(p.x * 26.0) - 0.5) * 2.0); e.y += d * 0.3; e.x += d * 0.06; }
    k = mix(hor, top, smoothstep(0.1, 1.15, e.y + (s - 0.5) * 0.1));
    float X = e.x * sz.x * 1.1 + s * 37.0, b = floor(X), rf = 0.17 + 0.2 * h(vec2(b, 5.0)) + 0.17 * (1.0 - abs(fract(X) * 2.0 - 1.0)); float ro = smoothstep(rf + 0.015, rf - 0.015, e.y); vec3 rc = hor * mix(0.34, 0.8, fog);
    vec2 wq = abs(vec2(fract(X) - 0.5, e.y - 0.11 - 0.07 * h(vec2(b, 2.0)))); float wl = step(wq.x, 0.07) * step(wq.y, 0.035) * step(0.45, h(vec2(b, 9.0))); rc = mix(rc, lit, wl * night * (1.0 - fog * 0.5)); k = mix(k, rc, ro * (1.0 - fog * 0.55));
    if (snow > 0.02) for (int i = 0; i < 3; i++) { float f = float(i); vec2 u = p * (3.2 + f * 1.8) + vec2(t * (0.25 + f * 0.1) + sin(t + f), t * (0.7 + f * 0.25)); vec2 o = floor(u); float r = h(o + f * 9.0); k += (hor + 0.05) * smoothstep(0.17, 0.02, length(fract(u) - 0.3 - 0.4 * vec2(r, fract(r * 9.0)))) * step(1.0 - snow * 0.7, fract(r * 23.0)); }
    vec2 fr = min(q, 1.0 - q); float ice = snow * smoothstep(0.26, 0.0, min(fr.x, fr.y) + h(floor(p * 40.0)) * 0.08); k = mix(k, (hor + top) * 0.6 + 0.02, ice * 0.8 * (1.0 - dr));
    k *= 0.9 + 0.2 * h(id + s * 3.0); k *= 1.0 - dr * 0.4; k += k * sun * 0.7 + vec3(0.5, 0.6, 0.9) * flash; float px = max(fwidth(p.x), fwidth(p.y)), lead = 1.0 - smoothstep(0.012, 0.014 + px, min(lw.x, lw.y)); k *= 1.0 - lead * 0.8 * (1.0 - dr);
    gl_FragColor = vec4(k, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const WALL = { n: [0, 1, 0], s: [0, -1, Math.PI], w: [1, 0, Math.PI / 2], e: [-1, 0, -Math.PI / 2] }; // which way each wall faces into the room

// ---------- one shadow-throwing light, lent to the fire that matters ----------
function makeFirelight(st, scene) {
  if (st.gfx === "low") return null; const l = new THREE.SpotLight(0xffa050, 0, 19, 1.12, 0.55, 1.25); l.userData.hillBaked = l.target.userData.hillBaked = 1; l.castShadow = true; const q = st.gfx === "high" && !st.coarse ? 1024 : 512; l.shadow.mapSize.set(q, q); l.shadow.camera.near = 0.35; l.shadow.bias = -0.0012; l.shadow.normalBias = 0.05; scene.add(l, l.target);
  let cur = null, k = 0, chk = 0, fN = 0; const aim = V(0, 0.9, 0);
  return { l, tick(dt, t, list, hx, hz, fixed) {
    chk -= dt; let want = cur; if (chk <= 0) { chk = 0.35; let b = null, bd = fixed ? 1e9 : 12; for (const f of list) { const d = Math.hypot(f.x - hx, f.z - hz) * (f.far || 1) - (f === cur ? 1.6 : 0); if (d < bd && f.I() > 0.05) { bd = d; b = f; } } want = b; if (want !== cur) { l.next = want; } }
    if (l.next !== undefined && l.next !== cur) { k -= dt * 3.2; if (k <= 0 || !cur) { cur = l.next; l.next = undefined; k = 0; aim.set(hx, 0.9, hz); } } else k = Math.min(1, k + dt * 2.6);
    l.shadow.autoUpdate = false; l.shadow.needsUpdate = !!cur && k > 0 && (++fN & 1) === 1; if (!cur) { l.intensity = 0; return; } const fl = cur.still ? 1 : 0.86 + 0.1 * Math.sin(t * 9.1) * Math.sin(t * 6.3 + 1) + 0.04 * Math.sin(t * 23), j = cur.still ? 0 : 0.035;
    l.intensity = cur.I() * k * fl; l.color.copy(cur.c()); l.position.set(cur.x + Math.sin(t * 7.7) * j, cur.y + Math.sin(t * 9.9 + 2) * j, cur.z + Math.cos(t * 8.3) * j); const T9 = cur.aim; aim.lerp(T9 ? T9 : V(hx, 0.9, hz), 1 - Math.exp(-dt * 3)); l.target.position.copy(aim); } };
}

// ---------- a room ----------
// R (from inn.js and arena.js): { x0, x1, z0, z1, ht, wins: [[wall, along, y, w, h]], door: { x, z, w, h }, fires: [{ x, y, z, aim, I }], glow: [[x, y, z, col, I, dist]], hemi: [day, night], frame, asleep }
export function roomLight(o) {
  const { st, scene, camera, kit, art, L, R, realm, P } = o, low = st.gfx === "low", out = makeOutside({ realm, P, hour: o.hour, day: o.day, buried: o.buried }), M = new Merge(), beam = art.mat("beam"), holes = [], WX = R.x1 - R.x0, WZ = R.z1 - R.z0, cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2;
  // the glass, its frame and its sill
  const gu = { top: { value: out.top }, hor: { value: out.hor }, lit: { value: new THREE.Color(0xffb45a).multiplyScalar(1.4) }, t: { value: 0 }, rain: { value: 0 }, snow: { value: 0 }, fog: { value: 0 }, night: { value: 0 }, flash: { value: 0 }, sun: { value: 0 } };
  const vs = "attribute vec3 w9; varying vec2 q, sz; varying float s; void main(){ q = uv; s = w9.x; sz = w9.yz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", gm = st.track(new THREE.ShaderMaterial({ uniforms: gu, vertexShader: vs, fragmentShader: GLASS })), near = new Merge();
  const pane = (x, y, z, w, h, ry, seed) => { const g = st.track(new THREE.PlaneGeometry(w, h)); g.setAttribute("w9", new THREE.BufferAttribute(new Float32Array([seed, w, h, seed, w, h, seed, w, h, seed, w, h]), 3)); const m = new THREE.Mesh(g, gm); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m; };
  R.wins.forEach(([wl, u, y, w, h], i) => {
    const [nx, nz, ry] = WALL[wl], x = nx ? (nx > 0 ? R.x0 : R.x1) : u, z = nx ? u : nz > 0 ? R.z0 : R.z1, Q = wl === "s" ? near : M, c = R.frame || 0x4a3018, X = x + nx * 0.02, Z = z + nz * 0.02; pane(X, y, Z, w, h, ry, (i * 0.37 + 0.13) % 1);
    const bar = (a, b, ww, hh, d, col) => Q.box(beam, x + nx * d / 2 + (nx ? 0 : a), y + b, z + nz * d / 2 + (nx ? a : 0), nx ? d : ww, hh, nx ? ww : d, 0, col || c); bar(0, h / 2 + 0.07, w + 0.34, 0.14, 0.14); bar(0, -h / 2 - 0.06, w + 0.44, 0.12, 0.26); for (const s of [-1, 1]) bar(s * (w / 2 + 0.07), 0, 0.14, h + 0.14, 0.14); bar(0, 0, 0.07, h, 0.08); if (h > 1.1) bar(0, h * 0.12, w, 0.06, 0.08);
    holes.push({ c: V(x + nx * 0.1, y, z + nz * 0.1), a: nx ? V(0, 0, w / 2) : V(w / 2, 0, 0), b: V(0, h / 2, 0), n: V(-nx, 0, -nz), wl, u, y, w, h });
  });
  M.build(scene, (q) => st.track(q)); const ng = new THREE.Group(); near.build(ng, (q) => st.track(q)); scene.add(ng); (R.near || []).forEach((q) => ng.add(q));
  // the doorway: the same sky and roofs, down to the road
  const door = R.door && pane(R.door.x, R.door.h / 2, R.door.z, R.door.w, R.door.h, Math.PI, 0.71); if (door) ng.add(door);
  // the shell: walls and ceiling with the windows cut out, seen only by the sun's shadow map
  if (!low) {
    const sm = st.track(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })), add = (g, x, y, z, ry, rx) => { st.track(g); const m = new THREE.Mesh(g, sm); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0); m.castShadow = true; m.renderOrder = -5; scene.add(m); return m; }, F = 1.2;
    for (const wl of ["n", "s", "w", "e"]) { const [nx, nz] = WALL[wl], len = nx ? WZ : WX, mid = nx ? cz : cx, sh = new THREE.Shape(); sh.moveTo(-len / 2 - F, -0.4); sh.lineTo(len / 2 + F, -0.4); sh.lineTo(len / 2 + F, R.ht + F); sh.lineTo(-len / 2 - F, R.ht + F); sh.closePath();
      for (const h of holes) if (h.wl === wl) { const a = (h.u - mid) * (nx ? -1 : 1), p = new THREE.Path(); p.moveTo(a - h.w / 2, h.y - h.h / 2); p.lineTo(a - h.w / 2, h.y + h.h / 2); p.lineTo(a + h.w / 2, h.y + h.h / 2); p.lineTo(a + h.w / 2, h.y - h.h / 2); p.closePath(); sh.holes.push(p); }
      add(new THREE.ShapeGeometry(sh), nx ? (nx > 0 ? R.x0 - 0.12 : R.x1 + 0.12) : cx, 0, nx ? cz : nz > 0 ? R.z0 - 0.12 : R.z1 + 0.12, nx ? Math.PI / 2 : 0); }
    add(new THREE.PlaneGeometry(WX + F * 2, WZ + F * 2), cx, R.ht + 0.12, cz, 0, Math.PI / 2);
    const s = L.sun, sp = Math.hypot(WX, WZ, R.ht) / 2 + 1, c = s.shadow.camera; s.castShadow = true; const big = st.gfx === "high"; s.shadow.mapSize.set(big ? 2048 : 1024, big ? 2048 : 1024); c.left = c.bottom = -sp; c.right = c.top = sp; c.near = 1; c.far = 200; s.shadow.bias = -0.0002; s.shadow.normalBias = 0.04;
  }
  const stop = (p, d) => { let k = p.y / Math.max(0.02, -d.y); if (d.x > 0) k = Math.min(k, (R.x1 - p.x) / d.x); if (d.x < 0) k = Math.min(k, (R.x0 - p.x) / d.x); if (d.z > 0) k = Math.min(k, (R.z1 - p.z) / d.z); if (d.z < 0) k = Math.min(k, (R.z0 - p.z) / d.z); return Math.max(0.1, k); }; stop.inside = (p) => p.x > R.x0 + 0.4 && p.x < R.x1 - 0.4 && p.z > R.z0 + 0.4 && p.z < R.z1 - 0.4;
  const shafts = makeShafts(st, scene, holes, stop, low);
  // a plain soft light from the hearth side, so faces read in the dark corners; daylight off the windows; and the candles
  const fill = new THREE.DirectionalLight(0xffd8a8, 0.5); fill.position.set(cx - 6, 11, cz + 9); fill.target.position.set(cx, 0, cz); scene.add(fill, fill.target);
  const sill = holes.filter((h) => h.wl !== "s").slice(0, 4).filter((h, i, a) => i === 0 || i === a.length - 1).map((h) => { const l = new o.Lamp(0xffffff, 0, 11, 1.1); l.position.set(h.c.x - h.n.x * 1.1, h.y, h.c.z - h.n.z * 1.1); scene.add(l); return l; });
  const glow = (R.glow || []).map(([x, y, z, c, I, d]) => { const l = new o.Lamp(c, I, d || 14, 1.2); l.position.set(x, y, z); l.I0 = I; scene.add(l); return l; });
  const fire = makeFirelight(st, scene), fc = new THREE.Color(0xff9a48), fires = (R.fires || []).map((f) => ({ x: f.x, y: f.y, z: f.z, aim: f.aim && V(...f.aim), I: () => f.I || 46, c: () => fc })), hD = new THREE.Color(R.day || 0xe8ecf2), hN = new THREE.Color(R.asleep ? 0x8494cc : 0xf0cfa0); let chk = 0, tried = 0; const lowSun = V(); let fN = 0; // the sun's shadows and the fire's are redrawn on alternate frames
  const me = {
    out, near: ng, R, tick(dt, t, hx, hz) {
      out.tick(dt); const d = out.day, s = L.sun; gu.t.value = t % 1000; gu.rain.value = out.rain; gu.snow.value = out.snow; gu.fog.value = out.fog; gu.night.value = out.night; gu.flash.value = out.flash * out.flash; gu.sun.value = out.moon ? 0 : out.k;
      gu.top.value.multiplyScalar(0.3 + 0.95 * (1 - out.night)); gu.hor.value.multiplyScalar(0.6 + 0.85 * (1 - out.night)); lowSun.copy(out.dir); lowSun.y = Math.min(lowSun.y, 0.3 + lowSun.y * 0.28); lowSun.normalize(); if (o.buried) { gu.top.value.setHex(0x05040a); gu.hor.value.setHex(0x0c0a14); }
      if (low) s.intensity = 0; else { s.intensity = out.k * (out.moon ? 7 : 12); s.color.copy(out.col); s.position.set(cx + lowSun.x * 45, lowSun.y * 45, cz + lowSun.z * 45); s.target.position.set(cx, 0, cz); s.shadow.autoUpdate = false; s.shadow.needsUpdate = s.intensity > 0.03 && (++fN & 1) === 0; }
      const [H1, H0] = R.hemi; L.hemi.intensity = H0 + (H1 - H0) * d + out.flash * out.flash * 0.9; L.hemi.color.copy(hN).lerp(hD, Math.min(1, d * 1.1)); fill.intensity = (R.asleep ? 0.3 : 0.5) * (1 - d * 0.25); fill.color.copy(R.asleep ? hN : CANDLE);
      for (const l of sill) { l.color.copy(out.sky); l.intensity = (out.night > 0.5 ? 2.2 * (1 - out.over * 0.5) : 0) + d * 20; } for (const l of glow) l.intensity = l.I0 * (0.72 + 0.28 * out.night) * (0.95 + 0.05 * Math.sin(t * 7 + l.position.x));
      chk -= dt; shafts.u.t.value = t % 1000; shafts.u.col.value.copy(out.col); if (chk <= 0) { chk = 0.4; shafts.set(lowSun, out.k * (out.moon ? 0.6 : 1.1)); }
      if (fire) fire.tick(dt, t, fires, hx, hz, true);
      if (!out.snd && (out.rain > 0.05 || out.wind > 2) && tried < 9 && chk > 0.3) { tried++; out.snd = noise(1); } if (out.snd) out.snd.set(out.rain * 0.8, Math.min(1, out.wind / 9) * 0.55);
      const p = camera.position; ng.visible = p.z < R.z1 - 0.05;
    },
    // how far back the camera may stand before it would leave the room
    room(x, z, dx, dz, far) { const m = 0.3; if (dx > 0) far = Math.min(far, (R.x1 - m - x) / dx); if (dx < 0) far = Math.min(far, (R.x0 + m - x) / dx); if (dz > 0) far = Math.min(far, (R.z1 - m - z) / dz); if (dz < 0) far = Math.min(far, (R.z0 + m - z) / dz); return Math.max(1.7, far); },
    dispose() { if (out.snd) out.snd.stop(); }
  };
  me.tick(0.016, 0, cx, cz); st.track(me); return me;
}

// ---------- a cave ----------
// o: mouths [{ x, z, veil, pool }], torches [{ x, y, z }], open(tx, ty) says a tile can be walked, W, H, T
export function caveLight(o) {
  const { st, scene, camera, kit, realm, P, T, W, H } = o, low = st.gfx === "low", out = makeOutside({ realm, P, hour: o.hour, day: o.day, buried: o.buried }), holes = [], src = [], lampC = new THREE.Color(0xffa452), up = V(0, 1, 0);
  const mouths = o.buried ? [] : o.mouths, sky = [];
  // cracks in the roof: the same ones every time you come back, well apart and never over a torch
  if (mouths.length && !o.noCracks) { const pick = []; for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { let ok = true; for (let j = -1; j < 2 && ok; j++) for (let i = -1; i < 2; i++) if (!o.open(x + i, y + j)) { ok = false; break; } if (ok) pick.push([x, y, o.rnd()]); } pick.sort((a, b) => a[2] - b[2]);
    for (const [x, y] of pick) { if (sky.length >= (low ? 2 : 4)) break; const X = (x + 0.5) * T, Z = (y + 0.5) * T; if (sky.every((s) => Math.hypot(s.x - X, s.z - Z) > 13) && mouths.every((m) => Math.hypot(m.x - X, m.z - Z) > 9) && o.torches.every((s) => Math.hypot(s.x - X, s.z - Z) > 3.4)) sky.push({ x: X, z: Z }); } }
  const lamp = (x, y, z, d) => { const l = new o.Lamp(0xffffff, 0, d, 1.1); l.position.set(x, y, z); scene.add(l); return l; };
  for (const m of mouths) { m.l = lamp(m.x, 2.3, m.z - 0.8, 17); holes.push({ c: V(m.x, 8.5, m.z + 0.9), a: V(1.5, 0, 0), b: V(0, 0, 0.8), n: up, patch: 0.4, crack: 1, at: m }); src.push({ x: m.x, y: 5.4, z: m.z + 1.6, still: 1, far: 0.8, c: () => out.sky, I: () => out.day * 60 + (out.moon ? out.k * 16 : 0) }); }
  for (const s of sky) { s.l = lamp(s.x, 1.7, s.z, 9); const g = { c: V(s.x, 10, s.z), a: V(0.75, 0, 0.2), b: V(-0.15, 0, 0.55), n: up, patch: 0.5, crack: 1, at: s }; holes.push(g); }
  for (const f of o.torches) src.push({ x: f.x, y: f.y + 0.35, z: f.z, c: () => lampC, I: () => 40 });
  const stop = (p, d) => p.y / Math.max(0.2, -d.y); stop.inside = () => true; const shafts = holes.length ? makeShafts(st, scene, holes, stop, low) : null, fire = makeFirelight(st, scene), slant = V(), cc = new THREE.Color(), cc2 = new THREE.Color();
  // mist lying on the floor, thicker near water, at night and before dawn
  const mist = []; if (!low) { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.5, "rgba(255,255,255,.42)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const tx = st.track(new THREE.CanvasTexture(c));
    for (let i = 0; i < (st.gfx === "high" ? 16 : 9); i++) { const m = st.track(new THREE.SpriteMaterial({ map: tx, color: 0x8a90a4, transparent: true, opacity: 0, depthWrite: false })), q = new THREE.Sprite(m); q.scale.set(6 + o.rnd() * 5, 1.5 + o.rnd() * 0.9, 1); q.renderOrder = 4; q.position.set(o.rnd() * 26, 0.55 + o.rnd() * 0.35, o.rnd() * 26); q.v = 0.1 + o.rnd() * 0.18; scene.add(q); mist.push(q); } }
  // drips: a bead lets go of the roof, falls, and rings where it lands
  const drips = [], DN = low ? 0 : 9; let dl = null, dp = null; if (DN) { const g = st.track(new THREE.BufferGeometry()); dp = new THREE.BufferAttribute(new Float32Array(DN * 6), 3); g.setAttribute("position", dp); dl = new THREE.LineSegments(g, st.track(new THREE.LineBasicMaterial({ color: 0xbcd0e6, transparent: true, opacity: 0.5 }))); dl.frustumCulled = false; scene.add(dl);
    const rg = st.track(new THREE.RingGeometry(0.8, 1, 20).rotateX(-Math.PI / 2)); for (let i = 0; i < DN; i++) { const r = new THREE.Mesh(rg, st.track(new THREE.MeshBasicMaterial({ color: 0xaac0d8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))); r.visible = false; scene.add(r); drips.push({ r, y: -1, v: 0, w: o.rnd() * 4, a: 9, x: 0, z: 0 }); } }
  let chk = 0; const me = { out, sky, tick(dt, t, hx, hz) {
    out.tick(dt); const n = out.night, day = out.day, moon = out.moon ? out.k : 0, sun = out.moon ? 0 : out.k;
    cc.copy(out.sky).lerp(out.col, 0.5 * (sun + moon)); for (const m of mouths) { m.l.color.copy(cc); m.l.intensity = 3 + day * 34 + moon * 7 + out.flash * out.flash * 26; if (m.veil) { m.veil.material.color.copy(cc2.copy(cc)); m.veil.material.opacity = 0.07 + day * 0.3 + moon * 0.06; } if (m.pool && m.pool.material) { m.pool.material.color.copy(cc); m.pool.material.opacity = 0.14 + day * 0.5 + moon * 0.16; } }
    for (const s of sky) { s.l.color.copy(cc); s.l.intensity = 1.2 + day * 9 + sun * 13 + moon * 5 + out.flash * out.flash * 14; }
    chk -= dt; if (shafts) { shafts.u.t.value = t % 1000; shafts.u.col.value.copy(cc); if (chk <= 0) { chk = 0.4; slant.copy(out.dir).lerp(up, 0.55 + 0.45 * (1 - Math.min(1, out.k))).normalize(); shafts.set(slant, day * 0.5 + sun * 0.65 + moon * 0.36 + 0.04); } }
    if (fire) fire.tick(dt, t, src, hx, hz, false);
    const th = 0.1 + 0.075 * out.mist + 0.05 * out.rain; for (const q of mist) { q.position.x += q.v * dt; q.position.z += q.v * 0.4 * dt; for (const [k, h] of [["x", hx], ["z", hz]]) { const d = q.position[k] - h; if (d > 13) q.position[k] -= 26; else if (d < -13) q.position[k] += 26; } const d = Math.hypot(q.position.x - hx, q.position.z - hz), c = camera.position, e = Math.hypot(q.position.x - c.x, q.position.z - c.z); q.material.opacity = th * SS(13 - d, 0, 4) * SS(e, 1.6, 4.5); }
    if (dl) { const wet = 0.6 + out.rain * 2.2; drips.forEach((d, i) => { if (d.y > 0) { d.v += 9.8 * dt; d.y -= d.v * dt; if (d.y <= 0) { d.a = 0; d.r.position.set(d.x, 0.07, d.z); } } else { d.w -= dt * wet; if (d.w <= 0) { d.w = 1.5 + Math.random() * 5; const a = Math.random() * 6.28, r = 1.5 + Math.random() * 7; d.x = hx + Math.cos(a) * r; d.z = hz + Math.sin(a) * r; if (o.open(Math.floor(d.x / T), Math.floor(d.z / T))) { d.y = 5.5; d.v = 0; } } }
      const y = Math.max(0, d.y), l = d.y > 0 ? Math.min(0.32, d.v * 0.035) : 0; dp.setXYZ(i * 2, d.x, y, d.z); dp.setXYZ(i * 2 + 1, d.x, y + l, d.z); if (d.a < 1) { d.a += dt * 1.9; const s = 0.05 + d.a * 0.34; d.r.visible = d.a < 1; d.r.scale.set(s, 1, s); d.r.material.opacity = 0.3 * (1 - d.a); } }); dp.needsUpdate = true; }
  } };
  me.tick(0.016, 0, mouths[0] ? mouths[0].x : 0, mouths[0] ? mouths[0].z : 0); return me;
}
