// VOIDHAMMER character select: John's own soldier photographs, whole, each in its own country. Nothing is cut out and stood on a
// backdrop: the picture fills the screen. The soldier and the land behind are two layers, so dragging moves you round them the way
// a camera would; the weather, the fires and the light are alive; and a tap makes the Realm answer.
import * as THREE from "../g3d/three.module.min.js";

// cx: middle of the figure, top/feet: crown and boots (fractions of the picture). exp: exposure (the bright lands come down a little
// so the words beside them stay readable). hot: what glows by itself. lamp: a light that flickers [x, y, size]
const FIG = {
  ember: { cx: 0.5, top: 0.15, feet: 0.93, exp: 1.12, hot: 1, lamp: [0.25, 0.255, 0.3, 0.5], air: "ember", move: "strike" },
  light: { cx: 0.5, top: 0.065, feet: 0.95, exp: 0.8, hot: 0, lamp: [0.5, 0.52, 0.5, 0], air: "mote", move: "sun" },
  shadow: { cx: 0.47, top: 0.08, feet: 0.92, exp: 1.45, hot: 2, lamp: [0.5, 0.72, 0.5, 0.35], air: "smoke", move: "vanish" },
  storm: { cx: 0.52, top: 0.135, feet: 0.88, exp: 0.95, hot: 0, lamp: [0.09, 0.69, 0.1, 0], air: "rain", move: "bolt", cape: [0.84, 0.36, 0.2, 0.16] },
  frost: { cx: 0.5, top: 0.06, feet: 0.965, exp: 0.8, hot: 0, lamp: [0.5, 0.3, 0.4, 0], air: "snow", move: "echo" },
  stone: { cx: 0.52, top: 0.07, feet: 0.94, exp: 0.9, hot: 0, lamp: [0.5, 0.8, 0.5, 0], air: "dust", move: "slam" },
  spirit: { cx: 0.48, top: 0.08, feet: 0.9, exp: 1.12, hot: 0, lamp: [0.245, 0.22, 0.16, 1], air: "mist", move: "lamp" },
  metal: { cx: 0.5, top: 0.11, feet: 0.955, exp: 1.12, hot: 1, lamp: [0.5, 0.4, 0.3, 0.4], air: "ember", move: "power" }
};
// Hearthward was raised by two peoples: a Flameborne and a Stonehold soldier, one picture either side of the seam
const CAST = { march: [["ember", -1], ["stone", 1]] };
const ASP = 1200 / 1788;

const VERT = "varying vec2 vP; void main(){ vP = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const NOISE = `float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ return n(p) * 0.5 + n(p * 2.03 + 7.1) * 0.27 + n(p * 4.1 + 3.3) * 0.15 + n(p * 8.3) * 0.08; }`;
// uV: middle x, middle y (screen fractions), picture height as a share of the screen, screen shape. q runs 0..1 down and across the picture
const HEAD = `precision highp float; varying vec2 vP; uniform sampler2D uP, uB, uM; uniform vec4 uV; uniform vec2 uC, uF; uniform float uT, uA, uE, uHot, uHk, uFl, uS, uSp, uFog, uBolt; uniform vec3 uG; uniform vec4 uLm; uniform vec2 uPx;
` + NOISE + `
vec2 pic(vec2 off){ return vec2((vP.x - uV.x) * uV.w / (uV.z * ${ASP.toFixed(5)}) + uF.x, (1.0 - vP.y - uV.y) / uV.z + uF.y) + off; }
float cut(){ if (uS == 0.0) return 1.0; float e = (vP.x - uSp + (vP.y - 0.5) * 0.16 / uV.w) * uS; return smoothstep(-0.0012, 0.0012, e); }
vec3 heat(vec3 c, float k){ if (uHot < 0.5) return c; float w = uHot < 1.5 ? smoothstep(0.22, 0.5, c.r - max(c.g * 0.9, c.b)) * smoothstep(0.55, 0.85, c.r) : smoothstep(0.1, 0.35, c.b - c.g * 1.1) * smoothstep(0.3, 0.6, c.b); return c * (1.0 + w * k); }
float lamp(vec2 q){ vec2 d = (q - uLm.xy) * vec2(${ASP.toFixed(5)}, 1.0); return exp(-dot(d, d) / (uLm.z * uLm.z * 0.18)) * uLm.w; }
vec3 grade(vec3 c){ c *= uE; c = c / (1.0 + max(c - 0.86, 0.0) * 0.7); float l = dot(c, vec3(0.3, 0.59, 0.11)); return mix(vec3(l), c, 1.06); }`;
// the land: sharp inside the picture; past its edges it carries on as a soft mirror of itself, darker the further you go
const BACK = HEAD + `
void main(){ float ct = cut(); if (ct <= 0.0) discard; vec2 q = pic(vec2(0.0)); float g = clamp(texture2D(uM, vec2(clamp(q.x, 0.0, 1.0), 1.0 - clamp(q.y, 0.0, 1.0))).b, 0.0, 1.0); q += uC * mix(1.0, -0.12, g);
  float ox = max(max(-q.x, q.x - 1.0), 0.0), oy = max(max(-q.y, q.y - 1.0), 0.0); vec2 u = vec2(q.x, 1.0 - clamp(q.y, 0.002, 0.998)); vec2 mu = vec2(abs(mod(u.x + 1.0, 2.0) - 1.0), u.y);
  float hole = texture2D(uM, mu).g; vec3 far = texture2D(uB, mu).rgb; vec3 c = mix(texture2D(uP, mu).rgb, far, smoothstep(0.02, 0.3, hole));
  if (ox > 0.0) { float r = min(ox * 0.09, 0.05); vec3 s = vec3(0.0); float tw = 0.0; for (int i = 0; i < 14; i++) { float a = float(i) * 2.399 + h(vP * 91.7) * 1.2, k = sqrt((float(i) + 0.5) / 14.0); vec2 o = vec2(cos(a) / ${ASP.toFixed(5)}, sin(a)) * k * r; vec2 w = mu + o; w.x = abs(mod(w.x + 1.0, 2.0) - 1.0); s += texture2D(uB, vec2(w.x, clamp(w.y, 0.002, 0.998))).rgb; tw += 1.0; } c = mix(c, s / tw, smoothstep(0.0, 0.05, ox)); c *= mix(1.0, 0.5, smoothstep(0.0, 0.9, ox)); }
  float fl = 0.82 + 0.18 * n(vec2(uT * 5.0, 3.0)); c = heat(c, uHk * fl + 0.25 * sin(uT * 1.7 + q.x * 9.0)); c = grade(c); c += uG * lamp(q) * 0.22 * (fl + uFl * 1.6);
  if (uFog > 0.0) { float f = fbm(vec2(q.x * 2.2 - uT * 0.045, q.y * 3.4 + uT * 0.012)); c = mix(c, c * 0.72 + uG * 0.2 * (0.4 + f), clamp((f - 0.42) * 2.4, 0.0, 1.0) * uFog * smoothstep(0.25, 0.75, q.y)); }
  c *= 1.0 + uBolt * (0.7 + 1.1 * fbm(q * 3.0)) * (1.0 - 0.6 * g); c += uG * uFl * 0.05; gl_FragColor = vec4(c, uA * ct); }`;
// the soldier: every pixel of the photograph, never bent, moving as one in front of the land
const FRONT = HEAD + ` uniform float uDis, uGh; uniform vec4 uCp; uniform float uCk;
void main(){ float ct = cut(); if (ct <= 0.0) discard; vec2 q = pic(-uC * vec2(0.14, 0.14) + vec2(uGh, 0.0)); if (uCk > 0.0) { vec2 e = (q - uCp.xy) / uCp.zw; float k = clamp(1.0 - dot(e, e), 0.0, 1.0); k = k * k * uCk; q += k * vec2(sin(uT * 3.1 + q.x * 22.0 + q.y * 9.0), cos(uT * 2.6 + q.x * 17.0)) * 0.0042; }
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) discard; vec2 u = vec2(q.x, 1.0 - q.y); float a = smoothstep(0.35, 0.75, texture2D(uM, u).r); if (a < 0.004) discard; vec3 c = texture2D(uP, u).rgb;
  float fl = 0.82 + 0.18 * n(vec2(uT * 5.0, 3.0)); c = heat(c, uHk * fl + 0.3 * sin(uT * 2.0)); c = grade(c); c += c * uG * lamp(q) * (0.5 * fl + uFl * 1.7); c *= 1.0 + uBolt * 0.3; c += c * uG * uFl * 0.35;
  if (uDis > 0.0) { float k = fbm(q * vec2(7.0, 10.0)); float e = uDis * 1.25 - 0.12; a *= smoothstep(e - 0.1, e + 0.06, k); c += uG * 0.8 * (1.0 - smoothstep(e, e + 0.12, k)) * step(0.01, uDis); }
  if (uGh != 0.0) { c = mix(vec3(dot(c, vec3(0.33))), uG, 0.35) * 1.05; } gl_FragColor = vec4(c, a * uA * ct); }`;
// rain and the last pass: the lens. Edges fall off, a breath of grain so photo and weather sit together
const LENS = "precision highp float; varying vec2 vP; uniform float uT, uR, uA, uSeam, uSp, uW, uFl; uniform vec3 uG; uniform vec2 uCt;" + NOISE + `
float rain(vec2 p, float s, float t){ p *= s; p.x += p.y * 0.2; vec2 c = vec2(floor(p.x * 9.0), 0.0); float o = h(c + s), y = p.y * 0.7 + t * (1.7 + o) + o * 17.0; vec2 f = vec2(fract(p.x * 9.0) - 0.5 - (h(c + floor(y)) - 0.5) * 0.7, fract(y)); return smoothstep(0.045, 0.0, abs(f.x)) * smoothstep(0.0, 0.05, f.y) * smoothstep(0.3, 0.05, f.y) * step(0.45, h(c + floor(y) + 5.0)); }
void main(){ vec2 p = vec2(vP.x * uW, vP.y); vec2 d = (vP - uCt) * vec2(uW * 0.9, 1.0); float v = smoothstep(0.42, 1.15, length(d)) * 0.62; vec3 c = vec3(0.012, 0.01, 0.008); float a = v;
  if (uR > 0.0) { float r = rain(p, 1.0, uT) * 0.34 + rain(p + 3.7, 1.7, uT * 1.1) * 0.24 + rain(p + 9.1, 2.9, uT * 1.2) * 0.14; r *= uR; c = mix(c, vec3(0.8, 0.88, 0.96), r / max(r + a, 1e-3)); a = max(a, r); }
  if (uSeam > 0.0) { float e = abs(vP.x - uSp + (vP.y - 0.5) * 0.16 / uW) * uW; float w = 0.0016 + 0.0012 * n(vec2(vP.y * 26.0, uT * 3.0)), g = exp(-e / 0.02) * (0.36 + 0.2 * n(vec2(vP.y * 9.0 - uT * 1.4, uT)) + uFl * 0.5) + smoothstep(w * 2.2, w * 0.6, e); g *= uSeam; c = mix(c, mix(uG, vec3(1.0, 0.93, 0.78), smoothstep(0.55, 1.0, g)), min(1.0, g / max(g + a * 0.5, 1e-3))); a = max(a, min(1.0, g)); }
  c += (h(vP * 913.0 + fract(uT)) - 0.5) * 0.05; gl_FragColor = vec4(c, a * uA + 0.012); }`;

// what hangs in the air: [how many, size, rise, drift, strength, heat (brightens to white in the middle), softness]
const AIR = { ember: [70, 0.011, 0.16, 0.05, 1, 1, 0], mote: [46, 0.012, 0.012, 0.035, 0.5, 0, 1], smoke: [26, 0.16, 0.02, 0.02, 0.07, 0, 1], rain: [0, 0, 0, 0, 0, 0, 0], snow: [110, 0.012, -0.09, 0.06, 0.85, 0, 1], dust: [40, 0.022, 0.008, 0.03, 0.22, 0, 1], mist: [30, 0.011, 0.016, 0.02, 0.4, 0, 1] };

export function createPreview(host) {
  const bin = [], track = (o) => { bin.push(o); return o; };
  let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: false, powerPreference: "high-performance" }); } catch (e) { return null; }
  const DPR = Math.min(window.devicePixelRatio || 1, 2.5); let pr = DPR; renderer.setPixelRatio(pr); renderer.setClearColor(0x060504, 1); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = true;
  const cv = renderer.domElement; cv.className = "fd-pv-cv"; cv.style.touchAction = "none"; host.appendChild(cv);
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10), quad = track(new THREE.PlaneGeometry(2, 2));
  const still = () => document.documentElement.classList.contains("fd-rm") || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const loader = new THREE.TextureLoader(), cache = {}; let anis = 4; try { anis = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch (e) {}
  const tex = (f, mip) => loader.loadAsync(new URL("./chars/" + f, import.meta.url).href).then((t) => { track(t); t.colorSpace = THREE.NoColorSpace; if (mip) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = anis; } else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t; });
  // at most three photographs stay in memory: they are big
  const order = []; function art(id) { const i = order.indexOf(id); if (i >= 0) order.splice(i, 1); order.push(id); if (!cache[id]) cache[id] = Promise.all([tex(id + "_photo.webp", 1), tex(id + "_back.webp"), tex(id + "_mask.webp")]); return cache[id]; }
  function thin() { while (order.length > 4) { const id = order[0]; if (shows.some((s) => s.parts.some((p) => p.id === id))) break; order.shift(); const c = cache[id]; delete cache[id]; c.then((t) => t.forEach((q) => q.dispose())).catch(() => {}); } }
  const mesh = (frag, U, ord) => { const m = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false })); m.frustumCulled = false; m.renderOrder = ord; scene.add(m); return m; };
  const V = (n) => ({ value: n });
  let stack = 0;
  function build(id, side, tx, glow) {
    const f = FIG[id], b = stack, sh = { uP: V(tx[0]), uB: V(tx[1]), uM: V(tx[2]), uV: V(new THREE.Vector4(0.3, 0.5, 1.2, 2)), uC: V(new THREE.Vector2()), uF: V(new THREE.Vector2(f.cx, (f.top + f.feet) / 2)), uT: V(0), uA: V(0), uE: V(f.exp), uHot: V(f.hot), uHk: V(0.4), uFl: V(0), uS: V(side), uSp: V(0.3), uFog: V(f.air === "mist" || f.air === "smoke" ? 1 : f.air === "rain" ? 0.4 : id === "metal" ? 0.6 : 0), uBolt: V(0), uG: V(glow), uLm: V(new THREE.Vector4(...f.lamp)), uPx: V(new THREE.Vector2()) };
    const U2 = Object.assign({}, sh, { uDis: V(0), uGh: V(0), uCp: V(new THREE.Vector4(...(f.cape || [0, 0, 1, 1]))), uCk: V(f.cape ? 1 : 0) });
    const p = { id, f, side, U: sh, U2, back: mesh(BACK, sh, b), front: mesh(FRONT, U2, b + 3), ghost: null };
    if (f.move === "echo" || f.move === "vanish") p.ghost = mesh(FRONT, Object.assign({}, U2, { uA: V(0), uGh: V(0.12), uDis: V(0) }), b + 2);
    return p;
  }
  // the air: one cloud behind the soldier, one in front
  const PV = "attribute vec3 aS; uniform float uK, uH; varying float vA; void main(){ vA = aS.y; gl_Position = projectionMatrix * vec4(position.xy, 0.0, 1.0); gl_PointSize = max(1.0, aS.x * uK * uH); }";
  const PF = "precision highp float; varying float vA; uniform vec3 uG; uniform float uO, uHt, uSf; void main(){ float r = length(gl_PointCoord - 0.5) * 2.0; float a = mix(smoothstep(1.0, 0.0, r) * 0.45 + smoothstep(0.42, 0.12, r), pow(max(0.0, 1.0 - r), 1.6), uSf); gl_FragColor = vec4(mix(uG, vec3(1.0, 0.9, 0.7), uHt * smoothstep(0.35, 0.0, r)), a * vA * uO); }";
  function cloud(near) { const N = 120, geo = track(new THREE.BufferGeometry()), P = new Float32Array(N * 3), S = new Float32Array(N * 3), R = []; for (let i = 0; i < N; i++) R.push({ x: Math.random(), y: Math.random(), k: 0.4 + Math.random() * Math.random() * 1.8, p: Math.random() * 6.28, v: 0.5 + Math.random() }); geo.setAttribute("position", new THREE.BufferAttribute(P, 3)); geo.setAttribute("aS", new THREE.BufferAttribute(S, 3)); const U = { uK: V(1), uH: V(1), uG: V(new THREE.Color(1, 1, 1)), uO: V(1), uHt: V(0), uSf: V(0) }, m = new THREE.Points(geo, track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: PV, fragmentShader: PF, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }))); m.frustumCulled = false; m.renderOrder = near ? 900 : 0; scene.add(m); return { near, N, P, S, R, U, m, geo }; }
  const airs = [cloud(0), cloud(1)], LU = { uT: V(0), uR: V(0), uA: V(1), uSeam: V(0), uSp: V(0.3), uW: V(2), uFl: V(0), uG: V(new THREE.Color(1, 0.6, 0.3)), uCt: V(new THREE.Vector2(0.3, 0.5)) }; const lens = mesh(LENS, LU, 950);

  let shows = [], cur = null, wantId = null, look = 0, tilt = 0, vel = 0, drag = null, act = -1, W = 0, H = 0, alive = true, raf = 0, last = performance.now(), T = 0, shake = 0, tok = 0, held = null, slow = 0, fast = 0, glow = new THREE.Color(1, 0.6, 0.3), air = "ember";
  const res = []; const ready = new Promise((r) => res.push(r));
  const hex = (x) => { const v = parseInt(String(x).replace("#", ""), 16); return new THREE.Color().setRGB((v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255, THREE.LinearSRGBColorSpace); };
  const drop = (s) => s.parts.forEach((p) => [p.back, p.front, p.ghost].forEach((m) => { if (m) { scene.remove(m); m.material.dispose(); } }));
  function setLook(l, pal, id) {
    if (!id || id === wantId) return; wantId = id; const my = ++tok, list = CAST[id] || [[id, 0]];
    Promise.all(list.map((q) => art(q[0]))).then((tx) => {
      if (!alive || my !== tok) return; glow = hex(pal.glow); stack += 10; if (stack > 800) { stack = 10; shows.forEach(drop); shows = []; }
      const s = { id, k: still() || !shows.length ? 1 : 0, parts: list.map((q, i) => build(q[0], q[1], tx[i], glow)) }; shows.push(s); cur = id; air = s.parts[0].f.air; act = -1; airs[0].m.renderOrder = stack + 2; thin(); if (!still()) setTimeout(() => { if (cur === id && act < 0) act = 0; }, 420);
      host.classList.add("ready"); res.forEach((r) => r()); res.length = 0;
    }).catch((e) => { console.warn("portrait", e); if (my === tok) wantId = null; });
  }
  function play() { if (alive && shows.length && !still()) act = 0; }
  const ease = (x) => x * x * (3 - 2 * x), seg = (t, a, b) => ease(Math.max(0, Math.min(1, (t - a) / (b - a))));
  function frame(dt) {
    T += dt; const st = host.parentElement.getBoundingClientRect(), hb = host.getBoundingClientRect(), w = hb.width, h = hb.height;
    // the soldier stands in the middle of the stage; the picture runs on under everything else
    const mx = (st.left + st.width / 2 - hb.left) / w, sh = st.height / h, sy = (st.top - hb.top) / h, shape = w / h;
    if (!drag) { look += vel * dt; vel *= Math.exp(-dt * 3); look += (0 - look) * (1 - Math.exp(-dt * 1.8)); tilt += (0 - tilt) * (1 - Math.exp(-dt * 1.8)); } look = Math.max(-1.25, Math.min(1.25, look)); tilt = Math.max(-1, Math.min(1, tilt));
    const idle = still() ? 0 : 1, lx = look + idle * Math.sin(T * 0.31) * 0.2, ly = tilt + idle * Math.sin(T * 0.23 + 1) * 0.16; if (held === null && act >= 0) { act += dt; if (act > 2.4) act = -1; }
    const t = act, hit = t >= 0 ? seg(t, 0.32, 0.5) * (1 - seg(t, 0.55, 1.7)) : 0, wind = t >= 0 ? seg(t, 0, 0.32) * (1 - seg(t, 0.34, 0.46)) : 0; if (t >= 0.42 && t - dt < 0.42 && held === null) shake = 1; shake = Math.max(0, shake - dt * 2.6);
    shows.forEach((s, si) => {
      const top = si === shows.length - 1; if (s.k < 1) s.k = Math.min(1, s.k + dt * 2.1); const inn = 1 - ease(s.k);
      s.parts.forEach((p) => {
        const f = p.f, U = p.U, two = p.side !== 0, hs = f.feet - f.top, z0 = sh * (two ? 0.9 : 0.95) / hs, M = f.move, big = M === "slam" || M === "power" || M === "strike";
        const z = z0 * (1 + 0.012 * idle * Math.sin(T * 0.4) + (top ? 0.075 * hit * (big ? 1 : 0.6) - 0.02 * wind : 0) + inn * 0.06), jx = (Math.random() - 0.5) * 0.007 * shake * (big ? 1 : 0.3) / shape, jy = (Math.random() - 0.5) * 0.009 * shake * (big ? 1 : 0.3), hw = st.width / w;
        U.uV.value.set(mx + (two ? p.side * hw * 0.235 : 0) + jx, sy + sh * 0.5 + jy, z, shape); U.uC.value.set(lx * 0.021, ly * 0.01); U.uT.value = T; U.uA.value = ease(s.k); U.uSp.value = mx; U.uPx.value.set(w, h);
        if (!top) return; let fl = 0, dis = 0, bolt = 0, hk = 0.35, gA = 0, gX = 0.12;
        if (t >= 0) { if (M === "strike" || M === "power") { hk += 2.4 * hit; fl = hit * 0.9; } else if (M === "sun") fl = 1.3 * hit; else if (M === "bolt") { bolt = t > 0.36 && t < 1.05 ? ((t < 0.46 ? 1 : t > 0.56 && t < 0.66 ? 0.75 : t > 0.66 ? 0.4 * (1 - seg(t, 0.66, 1.05)) : 0.12)) : 0; fl = bolt * 0.35; } else if (M === "vanish") { dis = seg(t, 0.1, 0.62) * (1 - seg(t, 0.95, 1.6)); hk += 1.8 * hit; gA = 0.3 * seg(t, 0.3, 0.6) * (1 - seg(t, 0.8, 1.3)); gX = -0.1 - 0.12 * seg(t, 0.2, 1.3); } else if (M === "echo") { gA = 0.36 * seg(t, 0.2, 0.7) * (1 - seg(t, 1.1, 2.1)); gX = -0.05 - 0.13 * seg(t, 0.15, 1); fl = 0.3 * hit; } else if (M === "lamp") fl = 0.75 * seg(t, 0.15, 0.6) * (1 - seg(t, 0.9, 2.1)); else if (M === "slam") fl = 0.25 * hit; }
        U.uFl.value = fl; U.uBolt.value = bolt; U.uHk.value = hk; p.U2.uDis.value = dis; if (p.ghost) { const g = p.ghost.material.uniforms; g.uA.value = gA * ease(s.k); g.uGh.value = gX; }
      });
    });
    while (shows.length > 1 && shows[shows.length - 1].k >= 1) { drop(shows.shift()); thin(); }
    const A = AIR[air], boom = hit > 0.05 ? 1 + hit * 2.6 : 1; airs.forEach((c) => { const n = Math.min(c.N, Math.round(A[0] * (c.near ? 0.45 : 1))), px = H * pr; c.geo.setDrawRange(0, n); c.m.visible = n > 0 && !still(); c.U.uH.value = px; c.U.uK.value = A[1] * (c.near ? 1.7 : 1); c.U.uG.value.copy(glow); if (air === "snow") c.U.uG.value.setRGB(0.95, 0.97, 1); if (air === "dust") c.U.uG.value.setRGB(0.75, 0.7, 0.62); if (air === "mote") c.U.uG.value.setRGB(1, 0.93, 0.74); c.U.uO.value = A[4] * (c.near ? 0.7 : 1); c.U.uHt.value = A[5]; c.U.uSf.value = A[6];
      for (let i = 0; i < n; i++) { const r = c.R[i]; r.y += A[2] * r.v * dt * boom * (c.near ? 1.4 : 1); r.x += (A[3] * Math.sin(T * 0.7 * r.v + r.p) + (air === "snow" ? -0.05 : air === "dust" ? 0.03 * hit * 8 : 0.012)) * dt * boom; if (r.y > 1.05) { r.y = -0.05; r.x = Math.random(); } if (r.y < -0.05) { r.y = 1.05; r.x = Math.random(); } if (r.x < -0.05) r.x = 1.05; if (r.x > 1.05) r.x = -0.05; c.P[i * 3] = r.x + lx * (c.near ? 0.03 : -0.012); c.P[i * 3 + 1] = r.y; c.S[i * 3] = r.k; c.S[i * 3 + 1] = A[5] ? (0.35 + 0.65 * Math.abs(Math.sin(T * 3 * r.v + r.p))) * Math.max(0, 1 - Math.max(0, r.y - 0.55) * 1.8) : 0.5 + 0.5 * Math.sin(T * 0.8 * r.v + r.p); } c.geo.attributes.position.needsUpdate = true; c.geo.attributes.aS.needsUpdate = true; });
    const s0 = shows[shows.length - 1]; LU.uT.value = T; LU.uR.value += ((air === "rain" && !still() ? 1 : 0) - LU.uR.value) * Math.min(1, dt * 4); LU.uW.value = shape; LU.uSp.value = mx; LU.uCt.value.set(mx, 1 - sy - sh * 0.5); LU.uSeam.value = s0 && s0.parts.length > 1 ? ease(s0.k) : 0; LU.uG.value.copy(glow); LU.uFl.value = hit;
    renderer.render(scene, cam);
  }
  function loop(t) {
    if (!alive) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000), raw = t - last; last = t;
    if (document.hidden || !host.isConnected || host.offsetParent === null) return; const w = host.clientWidth, h = host.clientHeight; if (w < 2 || h < 2) return;
    if (w !== W || h !== H) { W = w; H = h; renderer.setSize(w, h, false); }
    if (raw < 400) { if (raw > 30) slow++; else fast++; if (slow + fast > 90) { if (slow > 45 && pr > 1.25) { pr = Math.max(1.25, pr * 0.75); renderer.setPixelRatio(pr); renderer.setSize(W, H, false); } slow = fast = 0; } } // an older phone gets fewer pixels, not fewer frames
    frame(dt);
  }
  raf = requestAnimationFrame(loop);
  const down = (e) => { drag = { x: e.clientX, y: e.clientY, r: look, ti: tilt, t: performance.now(), lx: e.clientX, lt: performance.now() }; vel = 0; try { cv.setPointerCapture(e.pointerId); } catch (x) {} };
  const move = (e) => { if (!drag) return; look = drag.r + (e.clientX - drag.x) * 0.0085; tilt = drag.ti + (e.clientY - drag.y) * 0.006; const n = performance.now(), d = (n - drag.lt) / 1000; if (d > 0.012) { vel = (e.clientX - drag.lx) * 0.004 / d; drag.lx = e.clientX; drag.lt = n; } };
  const up = (e) => { if (!drag) return; const dx = e.clientX - drag.x, tap = Math.abs(dx) < 7 && Math.abs(e.clientY - drag.y) < 9 && performance.now() - drag.t < 350, n = performance.now(); if (n - drag.lt > 90) vel = 0; vel = Math.max(-3, Math.min(3, vel)); drag = null; if (tap) { play(); if (api.onTap) api.onTap(); } };
  cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", () => { drag = null; });
  const api = { ready, setLook, play, state: () => ({ cur, n: shows.length, k: shows.length ? shows[shows.length - 1].k : 0, look, act, w: W, h: H, pr }), _pose: (r, a) => { look = r; vel = 0; held = 1; act = a; drag = drag || { x: 0, y: 0, r, ti: 0, t: 0, lx: 0, lt: 0 }; }, _free: () => { drag = null; held = null; },
    dispose() { alive = false; cancelAnimationFrame(raf); shows.forEach(drop); bin.forEach((d) => { try { d.dispose && d.dispose(); } catch (e) {} }); try { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); } catch (e) {} cv.remove(); } };
  return api;
}
