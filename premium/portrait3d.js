// VOIDHAMMER character select: the Realm portraits (John's own soldier art, premium/chars) as living figures. Each picture is laid
// over a relief built from its outline, so it turns in the light; it breathes, its cloth moves, and it makes its Realm's move when
// you pick it or tap it. Turn it right round and the back shows as a rim-lit shadow: the art only has a front.
import * as THREE from "../g3d/three.module.min.js";

// where things are on each picture, as fractions of its width and height from the top left.
// limb: [pivot x, y, direction x, y, start, end, half-width]; cloth: [x, y, x radius, y radius, amount]; glow: [x, y, size, strength]
const FIG = {
  ember: { w: 0.7631, limb: [0.42, 0.31, -0.85, 0.52, 0.02, 0.16, 0.3], swing: -0.42, lean: 0.1, glow: [[0.33, 0.4, 0.34, 0.5]], hot: 1, fx: "ember", move: "strike", ring: 0 },
  light: { w: 0.4031, lift: [0.13, 0.32], cloth: [0.45, 0.8, 0.4, 0.2, 0.006], glow: [[0.49, 0.38, 0.55, 0.28], [0.5, 0.12, 0.7, 0.3]], fx: "mote", move: "plant", ring: 1 },
  shadow: { w: 0.7038, limb: [0.6, 0.53, 0.93, 0.36, 0.0, 0.05, 0.08], swing: 0.5, cloth: [0.3, 0.75, 0.16, 0.3, 0.02], glow: [[0.32, 0.57, 0.3, 0.3], [0.7, 0.57, 0.26, 0.3]], hot: 2, fx: "smoke", move: "vanish", ring: 0 },
  storm: { w: 0.8246, limb: [0.42, 0.44, -0.72, 0.69, 0.02, 0.16, 0.16], swing: 0.3, lean: -0.06, cloth: [0.86, 0.36, 0.3, 0.26, 0.05], glow: [[0.06, 0.74, 0.34, 0.7]], fx: "rain", move: "bolt", ring: 0 },
  frost: { w: 0.43, lift: [0.13, 0.3], cloth: [0.5, 0.66, 0.4, 0.14, 0.005], glow: [[0.5, 0.2, 0.5, 0.12]], fx: "snow", move: "echo", ring: 1 },
  stone: { w: 0.7169, limb: [0.72, 0.43, 0.9, -0.42, 0.02, 0.1, 0.24], swing: 0.34, glow: [[0.33, 0.68, 0.24, 0.3], [0.7, 0.68, 0.24, 0.3]], fx: "dust", move: "slam", ring: 1 },
  spirit: { w: 0.7038, lamp: [0.2, 0.055], cloth: [0.5, 0.82, 0.3, 0.22, 0.01], glow: [[0.205, 0.19, 0.5, 0.8]], fx: "lantern", move: "lamp", ring: 0 },
  metal: { w: 0.7038, cloth: [0.5, 0.66, 0.11, 0.12, 0.014], glow: [[0.5, 0.332, 0.42, 0.6], [0.5, 0.08, 0.3, 0.45]], hot: 1, fx: "ember", move: "power", ring: 1 }
};
// Hearthward is a keep of two peoples: a Flameborne and a Stonehold soldier, side by side
const CAST = { march: [["stone", 0.36, -0.12, 0.9], ["ember", -0.34, 0.1, 0.86]] };

const VERT = `uniform sampler2D uD; uniform float uT, uZ, uLimb, uLift, uLamp, uBr; uniform vec4 uL1; uniform vec3 uL2; uniform vec2 uLf, uLp; uniform vec4 uC; uniform float uCa, uW, uGust; varying vec2 vU; varying float vZ, vN;
mat2 R(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void main(){ vU = uv; vec2 q = vec2(uv.x, 1.0 - uv.y); vec2 a = vec2(q.x * uW, q.y); float d = texture2D(uD, uv).r; vec2 m = vec2(0.0);
  if (uL2.z > 0.0) { vec2 pv = vec2(uL1.x * uW, uL1.y), dr = normalize(uL1.zw), r = a - pv; float k = smoothstep(uL2.x, uL2.y, dot(r, dr)) * (1.0 - smoothstep(uL2.z * 0.7, uL2.z, abs(r.x * dr.y - r.y * dr.x))); m += (R(uLimb) * r - r) * k; }
  if (uLf.y > 0.0) { float e = q.y > 0.6 ? uLf.x + 0.05 : uLf.y; m.y -= (1.0 - smoothstep(uLf.x, e, q.x)) * uLift; }
  if (uLp.x > 0.0) { vec2 pv = vec2(uLp.x * uW, uLp.y), r = a - pv; float k = smoothstep(0.0, 0.03, r.y) * (1.0 - smoothstep(0.2, 0.22, r.y)) * (1.0 - smoothstep(0.045, 0.06, abs(r.x))); m += (R(uLamp) * r - r) * k; }
  if (uCa > 0.0) { vec2 c = (q - uC.xy) / uC.zw; float k = clamp(1.0 - dot(c, c), 0.0, 1.0); k *= k; m.x += k * (uCa * sin(uT * 1.7 + q.y * 9.0 + q.x * 6.0) + uGust * uCa * 2.6 * sin(uT * 7.0 + q.x * 14.0)); m.y += k * uCa * (0.5 + uGust) * sin(uT * 2.3 + q.x * 11.0); }
  float ch = exp(-pow((q.y - 0.3) / 0.13, 2.0)); m.x += (a.x - uW * 0.5) * ch * uBr * 0.012; m.y -= (1.0 - smoothstep(0.1, 0.55, q.y)) * uBr * 0.0035;
  a += m; vZ = d; vN = dFdxSafe(d); vec3 p = vec3((a.x - uW * 0.5) * 2.0, (1.0 - a.y) * 2.0, (d - 0.35) * uZ); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`.replace("dFdxSafe(d)", "texture2D(uD, uv + vec2(0.012, 0.0)).r - texture2D(uD, uv - vec2(0.012, 0.0)).r");
const FRAG = `uniform sampler2D uM; uniform float uT, uA, uDis, uHot, uFl, uTurn, uGhost, uPow, uBack; uniform vec3 uG; varying vec2 vU; varying float vZ, vN;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec4 c = texture2D(uM, vU); float a = c.a; if (a < 0.012) discard; vec3 o = c.rgb;
  o *= 1.0 + clamp(vN * uTurn * 3.0, -0.38, 0.5); o += uG * pow(clamp(1.0 - vZ, 0.0, 1.0), 3.0) * 0.16 * step(0.5, a) * (0.4 + abs(uTurn) * 2.0);
  if (uHot > 0.5) { float k = uHot < 1.5 ? smoothstep(0.32, 0.62, c.r - max(c.g * 0.85, c.b)) * step(c.b, 0.35) * step(0.62, c.r) : smoothstep(0.12, 0.4, c.b - c.g); o += c.rgb * k * (0.35 + 0.35 * sin(uT * 2.1) + uPow * 1.6); }
  o += uG * uFl * (0.25 + 0.6 * dot(c.rgb, vec3(0.33)));
  if (uBack > 0.5) { o = c.rgb * 0.06 + uG * pow(1.0 - vZ, 2.0) * 0.5; a *= smoothstep(0.12, 0.34, vZ); }
  if (uDis > 0.001) { float k = n(vU * vec2(9.0, 13.0)) * 0.65 + n(vU * 31.0) * 0.35, e = uDis * 1.15; if (k < e - 0.12) discard; float g = 1.0 - smoothstep(e - 0.12, e, k); o = mix(o, uG * 1.6, g); }
  if (uGhost > 0.5) { o = mix(vec3(dot(c.rgb, vec3(0.33))), uG, 0.5) * 1.1; a *= step(0.5, a); }
  gl_FragColor = vec4(o, a * uA); }`;

export function createPreview(host) {
  const bin = [], track = (o) => { bin.push(o); return o; };
  let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: false }); } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setClearColor(0, 0); renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const cv = renderer.domElement; cv.className = "fd-pv-cv"; cv.style.touchAction = "none"; host.appendChild(cv);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(19, 1, 0.1, 60), spin = new THREE.Group(); scene.add(spin);
  const soft = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "#fff"); r.addColorStop(0.35, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return track(new THREE.CanvasTexture(c)); })();
  const still = () => document.documentElement.classList.contains("fd-rm") || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  // the ground: a soft shadow, a pool of the Realm's light, and the ring a heavy move throws out
  const flat = (col, blend) => { const m = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), track(new THREE.MeshBasicMaterial({ map: soft, color: col, transparent: true, depthWrite: false, depthTest: false, blending: blend || THREE.NormalBlending }))); scene.add(m); return m; };
  const pool = flat(0xffffff, THREE.AdditiveBlending), shade = flat(0x000000); pool.scale.set(3.4, 1, 1.5); pool.material.opacity = 0.35; shade.scale.set(1.7, 1, 0.55); shade.material.opacity = 0.85; pool.renderOrder = -3; shade.renderOrder = -2;
  const ring = new THREE.Mesh(track(new THREE.RingGeometry(0.94, 1, 64).rotateX(-Math.PI / 2)), track(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))); ring.renderOrder = -1; scene.add(ring);
  // weather round the figure
  const N = 90, P = new Float32Array(N * 3), V = new Float32Array(N * 2), pg = track(new THREE.BufferGeometry()); pg.setAttribute("position", new THREE.BufferAttribute(P, 3));
  const pm = track(new THREE.PointsMaterial({ map: soft, size: 0.03, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })), pts = new THREE.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = 9; scene.add(pts);
  const FX = { ember: [0.032, 0.35, 0.06, 0.9], mote: [0.028, 0.05, 0.05, 0.7], smoke: [0.2, 0.07, 0.05, 0.16], rain: [0.022, -2.8, -0.5, 0.5], snow: [0.034, -0.22, 0.14, 0.9], dust: [0.045, 0.03, 0.05, 0.3], lantern: [0.04, 0.05, 0.03, 0.6] };
  for (let i = 0; i < N; i++) { P[i * 3] = (Math.random() - 0.5) * 3; P[i * 3 + 1] = Math.random() * 2.3; P[i * 3 + 2] = Math.random() * 1.2 - 0.5; V[i * 2] = 0.5 + Math.random(); V[i * 2 + 1] = Math.random() * 6.28; }
  const loader = new THREE.TextureLoader(), cache = {}; let anis = 4; try { anis = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch (e) {}
  const url = (f) => new URL("./chars/" + f, import.meta.url).href;
  function art(id) { return cache[id] || (cache[id] = Promise.all([loader.loadAsync(url(id + ".webp")), loader.loadAsync(url(id + "_d.png"))]).then(([m, d]) => { track(m); track(d); m.colorSpace = THREE.NoColorSpace; m.anisotropy = anis; m.generateMipmaps = true; m.minFilter = THREE.LinearMipmapLinearFilter; d.colorSpace = THREE.NoColorSpace; return { m, d }; })); }
  const V4 = (a) => new THREE.Vector4(a[0], a[1], a[2], a[3]);
  function build(id, tx, glow, ox, oz, sc) {
    const f = FIG[id], L = f.limb, C = f.cloth, geo = track(new THREE.PlaneGeometry(1, 1, 72, 104));
    const U = { uM: { value: tx.m }, uD: { value: tx.d }, uT: { value: 0 }, uZ: { value: 0.34 }, uLimb: { value: 0 }, uLift: { value: 0 }, uLamp: { value: 0 }, uBr: { value: 0 }, uL1: { value: L ? V4(L) : new THREE.Vector4() }, uL2: { value: L ? new THREE.Vector3(L[4], L[5], L[6]) : new THREE.Vector3() }, uLf: { value: new THREE.Vector2(...(f.lift || [0, 0])) }, uLp: { value: new THREE.Vector2(...(f.lamp || [0, 0])) }, uC: { value: C ? V4(C) : new THREE.Vector4(0, 0, 1, 1) }, uCa: { value: C ? C[4] : 0 }, uW: { value: f.w }, uGust: { value: 0 }, uA: { value: 1 }, uDis: { value: 0 }, uHot: { value: f.hot || 0 }, uFl: { value: 0 }, uTurn: { value: 0 }, uGhost: { value: 0 }, uPow: { value: 0 }, uBack: { value: 0 }, uG: { value: glow } };
    const mk = (u) => track(new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, side: THREE.DoubleSide, depthWrite: false, depthTest: false }));
    const g = new THREE.Group(), body = new THREE.Mesh(geo, mk(U)); body.frustumCulled = false; body.renderOrder = oz > 0 ? 3 : 1; g.add(body); g.position.set(ox, 0, oz); g.scale.setScalar(sc);
    let ghost = null; if (f.move === "echo" || f.move === "vanish") { ghost = new THREE.Mesh(geo, mk(Object.assign({}, U, { uA: { value: 0 }, uGhost: { value: 1 } }))); ghost.frustumCulled = false; ghost.renderOrder = 0; g.add(ghost); }
    const gl = f.glow.map((q) => { const s = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: soft, color: glow, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }))); s.position.set((q[0] - 0.5) * f.w * 2, (1 - q[1]) * 2, 0.2); s.scale.setScalar(q[2]); s.renderOrder = 6; g.add(s); return { s, q }; });
    return { id, f, U, g, body, ghost, gl };
  }
  let cast = [], cur = null, wantId = null, glow = new THREE.Color(0xffa050), rot = 0, vel = 0, drag = null, act = -1, swap = 1, W = 0, H = 0, alive = true, raf = 0, last = performance.now(), T = 0, shake = 0, fxk = "ember", tok = 0, wide = 0;
  const resolvers = []; const p = new Promise((r) => resolvers.push(r));
  const hex = (x) => { const v = parseInt(String(x).replace("#", ""), 16); return new THREE.Color().setRGB((v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255, THREE.LinearSRGBColorSpace); };
  function setLook(l, pal, id) {
    if (!id || id === wantId) return; wantId = id; const my = ++tok, list = CAST[id] || [[id, 0, 0, 1]];
    Promise.all(list.map((q) => art(q[0]))).then((tx) => {
      if (!alive || my !== tok) return; const col = hex(pal.glow), go = () => { cast.forEach((c) => spin.remove(c.g)); glow = col; cast = list.map((q, i) => build(q[0], tx[i], col, q[1], q[2], q[3])); cast.forEach((c) => spin.add(c.g)); cur = id; fxk = cast[cast.length - 1].f.fx; pool.material.color.copy(col); ring.material.color.copy(col); pm.color.copy(col); wide = Math.max(...cast.map((c) => Math.abs(c.g.position.x) * 2 + c.f.w * 2 * c.g.scale.x)); };
      if (cur && !still()) { swap = 0; rot = rot % (Math.PI * 2); pendingGo = go; } else { go(); swap = 1; setTimeout(play, still() ? 0 : 450); }
      host.classList.add("ready"); resolvers.forEach((r) => r()); resolvers.length = 0;
    }).catch((e) => { console.warn("portrait", e); if (my === tok) wantId = null; });
  }
  let pendingGo = null;
  function play() { if (alive && act < 0 && cast.length && !still()) act = 0; }
  const ease = (x) => x * x * (3 - 2 * x), seg = (t, a, b) => ease(Math.max(0, Math.min(1, (t - a) / (b - a)))), hit = (t, up, top, dn, end) => seg(t, 0, up) * (1 - seg(t, top, dn)) - 0.12 * seg(t, dn - 0.02, dn + 0.05) * (1 - seg(t, dn + 0.05, end));
  function pose(c, dt) {
    const U = c.U, f = c.f, t = act; U.uT.value = T; U.uBr.value = still() ? 0 : Math.sin(T * 1.5 + (c.g.position.x > 0 ? 1 : 0)); U.uTurn.value = Math.sin(rot); U.uBack.value = Math.cos(rot) < 0 ? 1 : 0;
    let limb = f.limb ? Math.sin(T * 1.1) * 0.014 : 0, lift = 0, lamp = f.lamp ? Math.sin(T * 1.2) * 0.05 : 0, fl = 0, gust = 0, dis = 0, pow = 0, x = 0, y = 0, lean = 0, s = 1, gk = 0.75 + 0.25 * Math.sin(T * 2.2), ga = 0, gx = 0;
    if (t >= 0) {
      const M = f.move, b = hit(t, 0.38, 0.46, 0.6, 0.95), pk = seg(t, 0.5, 0.6) * (1 - seg(t, 0.65, 1.3));
      if (M === "strike") { limb += f.swing * b * -1; lean = f.lean * (0.6 * b - 0.8 * pk); s += 0.06 * pk; pow = pk + 0.5 * b; gk += 2 * pk; }
      else if (M === "plant") { lift = 0.045 * b; fl = 0.2 * pk; gk += 1.6 * pk; }
      else if (M === "slam") { limb += -f.swing * b; y = 0.02 * b; gk += 2.5 * pk; }
      else if (M === "bolt") { limb += f.swing * b; gust = seg(t, 0.2, 0.6) * (1 - seg(t, 0.9, 1.7)); x = -0.09 * pk; lean = 0.05 * pk; fl = (Math.random() > 0.4 ? 0.38 : 0.05) * pk; gk += 4 * pk; }
      else if (M === "echo") { lift = 0.03 * b; ga = 0.42 * seg(t, 0.35, 0.8) * (1 - seg(t, 1.2, 2)); gx = -0.42 * seg(t, 0.35, 0.95) * (1 - seg(t, 1.2, 1.9) * 0.6); gk += 1.5 * pk; }
      else if (M === "vanish") { dis = seg(t, 0.15, 0.7) * (1 - seg(t, 0.95, 1.5)); ga = 0.5 * seg(t, 0.2, 0.5) * (1 - seg(t, 0.8, 1.3)); gx = 0.3 * seg(t, 0.2, 1.1); limb += f.swing * seg(t, 1.2, 1.4) * (1 - seg(t, 1.5, 1.9)); gk += 2 * (1 - dis) * pk; }
      else if (M === "lamp") { lamp += 0.5 * Math.sin(t * 5) * Math.exp(-t * 1.4); fl = 0.1 * seg(t, 0.2, 0.7) * (1 - seg(t, 1, 1.9)); gk += 2.4 * seg(t, 0.2, 0.7) * (1 - seg(t, 1, 1.9)); gust = 0.6 * seg(t, 0.2, 0.8) * (1 - seg(t, 1, 1.8)); }
      else if (M === "power") { pow = 1.4 * seg(t, 0.1, 0.5) * (1 - seg(t, 1, 1.7)); y = 0.03 * hit(t, 0.35, 0.45, 0.58, 0.8); s += 0.035 * seg(t, 0.3, 0.6) * (1 - seg(t, 1, 1.6)); gk += 2 * pow; }
    }
    U.uLimb.value = limb; U.uLift.value = lift; U.uLamp.value = lamp; U.uFl.value = fl; U.uGust.value = gust; U.uDis.value = dis; U.uPow.value = pow; c.body.position.set(x, y, 0); c.body.rotation.z = lean; c.body.scale.setScalar(s);
    if (c.ghost) { c.ghost.material.uniforms.uA.value = ga; c.ghost.position.set(gx, 0.01, -0.05); c.ghost.material.uniforms.uDis.value = 0; for (const k of ["uT", "uTurn", "uBack", "uLift", "uBr", "uLimb"]) c.ghost.material.uniforms[k].value = U[k].value; }
    const front = Math.max(0, Math.cos(rot)); c.gl.forEach((g) => { g.s.material.opacity = Math.min(1, g.q[3] * 0.42 * gk) * front * (1 - dis); g.s.scale.setScalar(g.q[2] * (1 + 0.12 * (gk - 0.75))); });
  }
  function loop(t) {
    if (!alive) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000); last = t;
    if (document.hidden || !host.isConnected || host.offsetParent === null) return; const w = host.clientWidth, h = host.clientHeight; if (w < 2 || h < 2) return;
    if (w !== W || h !== H) { W = w; H = h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    T += dt; const tan = Math.tan(cam.fov * Math.PI / 360), need = Math.max(2.12, (wide * 1.03) / cam.aspect), D = need / 2 / tan; cam.position.set(0, 1.0 + (need - 2.12) * 0.32, D); cam.lookAt(0, 1.0 + (need - 2.12) * 0.32, 0);
    if (shake > 0) { shake = Math.max(0, shake - dt * 2.4); cam.position.x += (Math.random() - 0.5) * 0.03 * shake; cam.position.y += (Math.random() - 0.5) * 0.03 * shake; }
    if (pendingGo) { swap += dt * 3.4; if (swap >= 1) { pendingGo(); pendingGo = null; swap = 1; rot = -Math.PI / 2; vel = 0; act = -1; setTimeout(play, 420); } else { rot = rot + (Math.PI / 2 - rot) * Math.min(1, dt * 12); } }
    else if (!drag) { rot += vel * dt; vel *= Math.exp(-dt * 2.2); if (Math.abs(vel) < 2.5) { const home = Math.round(rot / (Math.PI * 2)) * Math.PI * 2 + (still() ? 0 : Math.sin(T * 0.55) * 0.2); rot += (home - rot) * (1 - Math.exp(-dt * 4.5)); } }
    spin.rotation.y = rot;
    if (act >= 0) { const a0 = act; act += dt; const mv = cast.length && cast[cast.length - 1].f; if (mv && a0 < 0.58 && act >= 0.58 && /slam|power|plant|strike/.test(cast.map((c) => c.f.move).join())) { shake = /slam|power/.test(cast.map((c) => c.f.move).join()) ? 1 : 0.4; } if (act > 2.1) act = -1; }
    cast.forEach((c) => pose(c, dt)); const rk = act >= 0.56 && cast.some((c) => c.f.ring) ? Math.min(1, (act - 0.56) / 0.7) : 0; ring.material.opacity = rk ? (1 - rk) * 0.8 : 0; const rs = 0.3 + rk * 1.5; ring.scale.set(rs, 1, rs * 0.5);
    const Q = FX[fxk]; pm.size = Q[0]; pm.opacity = Q[3]; const boost = act > 0.5 && act < 1.3 ? 2.4 : 1;
    if (!still()) { for (let i = 0; i < N; i++) { P[i * 3 + 1] += Q[1] * V[i * 2] * dt * (Q[1] > 0 ? boost : 1); P[i * 3] += (Q[2] + 0.05 * Math.sin(T + V[i * 2 + 1])) * V[i * 2] * dt * (fxk === "rain" ? 1 : Math.sin(V[i * 2 + 1] + T * 0.3)); if (P[i * 3 + 1] > 2.35) P[i * 3 + 1] = -0.05; if (P[i * 3 + 1] < -0.1) P[i * 3 + 1] = 2.3; if (P[i * 3] > 1.6) P[i * 3] = -1.6; if (P[i * 3] < -1.6) P[i * 3] = 1.6; } pg.attributes.position.needsUpdate = true; }
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(loop);
  const down = (e) => { drag = { x: e.clientX, r: rot, x0: e.clientX, t: performance.now(), lx: e.clientX, lt: performance.now() }; vel = 0; try { cv.setPointerCapture(e.pointerId); } catch (x) {} };
  const move = (e) => { if (!drag) return; rot = drag.r + (e.clientX - drag.x) * 0.0125; const n = performance.now(), d = (n - drag.lt) / 1000; if (d > 0.012) { vel = (e.clientX - drag.lx) * 0.0125 / d; drag.lx = e.clientX; drag.lt = n; } };
  const up = (e) => { if (!drag) return; const tap = Math.abs(e.clientX - drag.x0) < 7 && performance.now() - drag.t < 350; if (performance.now() - drag.lt > 90) vel = 0; vel = Math.max(-11, Math.min(11, vel)); drag = null; if (tap) { if (act >= 0) act = -1; play(); if (api.onTap) api.onTap(); } };
  cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move); cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", () => { drag = null; });
  const api = { ready: p, setLook, play, state: () => ({ cur, n: cast.length, rot, act, w: W, h: H }), _pose: (r, a) => { rot = r; vel = 0; drag = { x: 0, r, x0: 0, t: 0, lx: 0, lt: 0 }; act = a; }, _free: () => { drag = null; },
    dispose() { alive = false; cancelAnimationFrame(raf); bin.forEach((d) => { try { d.dispose && d.dispose(); } catch (e) {} }); try { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); } catch (e) {} cv.remove(); } };
  return api;
}
