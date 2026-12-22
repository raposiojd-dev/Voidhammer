// Voidhammer: post-processing for the High graphics preset only (Medium and Low draw straight to the screen).
// One HDR scene target, a quarter-resolution bloom (bright pass + two blur passes) and ONE full-resolution composite that
// does FXAA, adds the bloom, tone maps (ACES, as the renderer does), applies the Realm's colour grade and writes sRGB.
// So High costs one extra full-screen pass plus three tiny ones. The CSS vignette and grain stay on top, as before.
import * as THREE from "./three.module.min.js";

// per-Realm grade: gain (multiplies), lift (adds to the shadows), saturation, and a warm/cold split for highlights
export const GRADE = {
  ember:  { gain: [1.03, 0.99, 0.95],  lift: [0.008, 0.01, 0.022],  sat: 1.02, hi: [1.05, 0.99, 0.91] },
  stone:  { gain: [1.0, 0.99, 0.97],  lift: [0.008, 0.008, 0.012], sat: 0.94, hi: [1.02, 1.0, 0.96] },
  storm:  { gain: [0.95, 0.99, 1.06], lift: [0.0, 0.008, 0.02],   sat: 0.96, hi: [0.98, 1.0, 1.05] },
  light:  { gain: [1.05, 1.02, 0.94], lift: [0.02, 0.016, 0.006], sat: 1.04, hi: [1.04, 1.02, 0.94] },
  frost:  { gain: [0.94, 1.0, 1.07],  lift: [0.006, 0.012, 0.024], sat: 0.9, hi: [0.98, 1.01, 1.06] },
  spirit: { gain: [0.96, 1.0, 1.04],  lift: [0.01, 0.008, 0.026], sat: 0.92, hi: [1.0, 1.0, 1.04] },
  shadow: { gain: [0.94, 0.94, 1.04], lift: [0.012, 0.006, 0.03], sat: 0.86, hi: [0.98, 0.96, 1.06] },
  metal:  { gain: [1.02, 0.97, 0.98], lift: [0.008, 0.008, 0.018], sat: 0.98, hi: [1.04, 0.98, 0.96] },
  cave:   { gain: [1.02, 1.0, 1.04], lift: [0.022, 0.018, 0.03], sat: 0.9, hi: [1.04, 0.98, 0.92] },
  none:   { gain: [1, 1, 1], lift: [0, 0, 0], sat: 1, hi: [1, 1, 1] }
};

const VS = "varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const BRIGHT = `uniform sampler2D tSrc; uniform vec2 px; uniform float thr; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv + px * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + px * vec2(1.0, -1.0)).rgb
         + texture2D(tSrc, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + px * vec2(1.0, 1.0)).rgb;
  c *= 0.25; float l = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * (max(l - thr, 0.0) / max(l, 1e-4)), 1.0);
}`;
const BLUR = `uniform sampler2D tSrc; uniform vec2 dir; varying vec2 vUv;
void main(){
  vec3 c = texture2D(tSrc, vUv).rgb * 0.227;
  c += (texture2D(tSrc, vUv + dir * 1.385).rgb + texture2D(tSrc, vUv - dir * 1.385).rgb) * 0.316;
  c += (texture2D(tSrc, vUv + dir * 3.231).rgb + texture2D(tSrc, vUv - dir * 3.231).rgb) * 0.07;
  gl_FragColor = vec4(c, 1.0);
}`;
// contact shadows (23 Dec): half-resolution ambient occlusion from the depth buffer, eight taps on a 4x4 rotating pattern, then
// one four-tap blur that covers exactly that pattern. It seats people, walls and rocks on the ground and fades out by ~45 m.
const AO = `uniform sampler2D tDepth; uniform vec2 px; uniform vec4 proj; uniform float near, far; varying vec2 vUv;
float vz(vec2 uv){ float d = texture2D(tDepth, uv).x; return near * far / (far - d * (far - near)); }
vec3 vp(vec2 uv, float z){ return vec3((uv * 2.0 - 1.0) * proj.xy * z, -z); }
void main(){
  float z = vz(vUv); if (z > 45.0) { gl_FragColor = vec4(1.0); return; }
  vec3 p = vp(vUv, z);
  vec2 ex = vec2(px.x, 0.0), ey = vec2(0.0, px.y);
  vec3 r = vp(vUv + ex, vz(vUv + ex)) - p, l = p - vp(vUv - ex, vz(vUv - ex)), u = vp(vUv + ey, vz(vUv + ey)) - p, b = p - vp(vUv - ey, vz(vUv - ey));
  vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
  vec2 c = mod(floor(gl_FragCoord.xy), 4.0); float a0 = (c.x * 4.0 + c.y) * 0.3927, j = fract((c.x + c.y * 2.0) * 0.25 + 0.125);
  float rad = 0.75, occ = 0.0; vec2 sr = rad / (proj.xy * z) * 0.5; sr = min(sr, vec2(0.12));
  for (int i = 0; i < 8; i++) {
    float f = (float(i) + j) / 8.0, a = a0 + float(i) * 2.4; vec2 uv = vUv + vec2(cos(a), sin(a)) * sr * (0.12 + 0.88 * f);
    vec3 v = vp(uv, vz(uv)) - p; float d2 = dot(v, v);
    occ += max(dot(n, v) - 0.02 - z * 0.0015, 0.0) / (d2 + 0.05) * max(1.0 - d2 / (rad * rad * 2.5), 0.0);
  }
  gl_FragColor = vec4(vec3(mix(clamp(1.0 - occ * 0.2, 0.0, 1.0), 1.0, smoothstep(22.0, 45.0, z))), 1.0);
}`;
const AOB = `uniform sampler2D tSrc; uniform vec2 px; varying vec2 vUv;
void main(){ gl_FragColor = 0.25 * (texture2D(tSrc, vUv + px * vec2(-1.0, -1.0)) + texture2D(tSrc, vUv + px * vec2(1.0, -1.0)) + texture2D(tSrc, vUv + px * vec2(-1.0, 1.0)) + texture2D(tSrc, vUv + px * vec2(1.0, 1.0))); }`;
// sun shafts: quarter-resolution; open sky near the sun, smeared away from it, so roofs, trees and banners cut the light
const RAYS = `uniform sampler2D tScene, tDepth; uniform vec2 sun; uniform float asp; varying vec2 vUv;
void main(){
  vec2 d = (sun - vUv) * 0.55 / 14.0, uv = vUv + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec3 s = vec3(0.0); float w = 1.0;
  for (int i = 0; i < 14; i++) {
    float sky = step(0.9995, texture2D(tDepth, uv).x); vec2 q = (uv - sun) * vec2(asp, 1.0);
    s += min(texture2D(tScene, uv).rgb, vec3(1.6)) * sky * exp(-dot(q, q) * 3.5) * w; w *= 0.93; uv += d;
  }
  gl_FragColor = vec4(s / 9.0, 1.0);
}`;
const COMP = `uniform sampler2D tScene, tBloom, tAO, tRays; uniform float raysK; uniform vec2 px; uniform float exposure, bloomK, sat, con; uniform vec3 gain, lift, hi; varying vec2 vUv;
float lu(vec3 c){ c = c / (1.0 + c); return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 RRTAndODTFit(vec3 v){ vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
vec3 aces(vec3 color){
  const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color *= exposure / 0.6; color = I * color; color = RRTAndODTFit(color); color = O * color; return clamp(color, 0.0, 1.0);
}
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
void main(){
  // FXAA (the compact 3.x form), on the HDR image with luma taken after a soft tone curve
  vec3 nw = texture2D(tScene, vUv + px * vec2(-1.0, -1.0)).rgb, ne = texture2D(tScene, vUv + px * vec2(1.0, -1.0)).rgb;
  vec3 sw = texture2D(tScene, vUv + px * vec2(-1.0, 1.0)).rgb, se = texture2D(tScene, vUv + px * vec2(1.0, 1.0)).rgb, m = texture2D(tScene, vUv).rgb;
  float lNW = lu(nw), lNE = lu(ne), lSW = lu(sw), lSE = lu(se), lM = lu(m);
  float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  vec3 c = m;
  if (lMax - lMin > max(0.04, lMax * 0.12)) {
    vec2 d = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
    float red = max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0), rcp = 1.0 / (min(abs(d.x), abs(d.y)) + red);
    d = clamp(d * rcp, -8.0, 8.0) * px;
    vec3 a = 0.5 * (texture2D(tScene, vUv + d * (1.0 / 3.0 - 0.5)).rgb + texture2D(tScene, vUv + d * (2.0 / 3.0 - 0.5)).rgb);
    vec3 b = a * 0.5 + 0.25 * (texture2D(tScene, vUv - d * 0.5).rgb + texture2D(tScene, vUv + d * 0.5).rgb);
    float lb = lu(b); c = (lb < lMin || lb > lMax) ? a : b;
  }
  { float ao = texture2D(tAO, vUv).r; c *= mix(vec3(ao * ao * 0.9 + 0.1, ao * ao, ao), vec3(1.0), smoothstep(0.8, 2.0, lM * 4.0)); } // lamps and flames keep their light
  c += texture2D(tBloom, vUv).rgb * bloomK + texture2D(tRays, vUv).rgb * raysK;
  c = aces(c);
  // grade: lift the shadows, tint the highlights, gain, saturation
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = c * gain * mix(vec3(1.0), hi, smoothstep(0.35, 0.95, l)) + lift * (1.0 - l);
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, sat);
  c = clamp(c, 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), con); // a gentle S-curve: deeper shadows, cleaner mid contrast
  gl_FragColor = vec4(toSRGB(clamp(c, 0.0, 1.0)), 1.0);
}`;

export function makePost(renderer) {
  const ext = renderer.extensions;
  const hdr = renderer.capabilities.isWebGL2 && (ext.has("EXT_color_buffer_float") || ext.has("EXT_color_buffer_half_float"));
  const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const rt = (w, h, depth) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: !!depth, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  let W = 2, H = 2;
  const rS = rt(2, 2, true), rA = rt(1, 1), rB = rt(1, 1);
  rS.depthTexture = new THREE.DepthTexture(2, 2); rS.depthTexture.type = THREE.UnsignedIntType;
  const rO = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), rP = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), rR = rt(1, 1);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), quad = new THREE.Mesh(geo); quad.frustumCulled = false; sc.add(quad);
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
  const mBright = mk(BRIGHT, { tSrc: { value: rS.texture }, px: { value: new THREE.Vector2() }, thr: { value: hdr ? 0.95 : 0.8 } });
  const mBlur = mk(BLUR, { tSrc: { value: null }, dir: { value: new THREE.Vector2() } });
  const mComp = mk(COMP, { tScene: { value: rS.texture }, tBloom: { value: rA.texture }, tAO: { value: rP.texture }, tRays: { value: rR.texture }, raysK: { value: 0 }, px: { value: new THREE.Vector2() }, exposure: { value: 1 }, bloomK: { value: 0.4 }, sat: { value: 1 }, con: { value: 0.18 }, gain: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3() }, hi: { value: new THREE.Vector3(1, 1, 1) } });
  const mAO = mk(AO, { tDepth: { value: rS.depthTexture }, px: { value: new THREE.Vector2() }, proj: { value: new THREE.Vector4() }, near: { value: 0.1 }, far: { value: 420 } });
  const mAOB = mk(AOB, { tSrc: { value: rO.texture }, px: { value: new THREE.Vector2() } });
  const mRays = mk(RAYS, { tScene: { value: rS.texture }, tDepth: { value: rS.depthTexture }, sun: { value: new THREE.Vector2() }, asp: { value: 2 } });
  const v2 = new THREE.Vector2(), sv = new THREE.Vector3(), sf = new THREE.Vector3();
  // where the sun is on screen, and how much its shafts should show (0 when it is behind you or there is no sun)
  function sunK(scene, camera) {
    const s = scene.userData.vhSun; if (!s) return 0;
    sv.copy(s.position).sub(s.target.position).normalize(); camera.getWorldDirection(sf); const f = sf.dot(sv); if (f < 0.05) return 0;
    sv.multiplyScalar(200).add(camera.position).project(camera); mRays.uniforms.sun.value.set(sv.x * 0.5 + 0.5, sv.y * 0.5 + 0.5);
    const off = Math.max(Math.abs(sv.x), Math.abs(sv.y)); return Math.min(1, (f - 0.05) * 2.5) * Math.max(0, Math.min(1, (2.4 - off) / 1.2)) * Math.min(1, s.intensity / 1.6);
  }
  function size() {
    renderer.getDrawingBufferSize(v2); const w = Math.max(2, v2.x | 0), h = Math.max(2, v2.y | 0); if (w === W && h === H) return;
    W = w; H = h; rS.setSize(W, H); const qw = Math.max(1, W >> 2), qh = Math.max(1, H >> 2); rA.setSize(qw, qh); rB.setSize(qw, qh); rR.setSize(qw, qh);
    const hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1); rO.setSize(hw, hh); rP.setSize(hw, hh); mAO.uniforms.px.value.set(1 / hw, 1 / hh); mAOB.uniforms.px.value.set(1 / hw, 1 / hh); mRays.uniforms.asp.value = W / H;
    mBright.uniforms.px.value.set(1 / W, 1 / H); mComp.uniforms.px.value.set(1 / W, 1 / H); mBlur.userData.q = [qw, qh];
  }
  function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(sc, cam); }
  const post = {
    hdr,
    // the tints are pulled 30% back towards neutral and the lift halved, so the blacks stay deep and figures read
    // towns and capitals (opt.town) already glow with torches, windows and the Realm's own light, so a warm Realm grade on
    // top doubled the tint (Hearthmount went orange). There the grade keeps only a quarter of a warm tint (half of a cool
    // one), a slight cool trim balances warm Realms, the shadow lift goes and the S-curve is firmer for contrast.
    setGrade(key, opt) {
      const g = GRADE[key] || GRADE.none, u = mComp.uniforms, town = !!(opt && opt.town), warm = g.gain[0] > g.gain[2] + 0.02;
      const s = town ? (warm ? 0.25 : 0.5) : 0.7, k = (v) => v.map((x) => 1 + (x - 1) * s), trim = town && warm ? [0.98, 1.0, 1.035] : [1, 1, 1];
      u.gain.value.fromArray(k(g.gain).map((x, i) => x * trim[i])); u.lift.value.fromArray(g.lift.map((x) => x * (town ? 0.35 : 0.6))); u.hi.value.fromArray(k(g.hi));
      u.sat.value = town ? Math.min(1, 1 + (g.sat - 1) * s) * 0.97 : 1 + (g.sat - 1) * 0.7; u.con.value = town ? 0.16 : 0.14;
    },
    resize() { size(); },
    dims() { size(); return [W, H]; },
    render(scene, camera) {
      size();
      const ar = renderer.autoClear; renderer.autoClear = true;
      renderer.setRenderTarget(rS); renderer.render(scene, camera);
      { const t = Math.tan(camera.fov * Math.PI / 360), u = mAO.uniforms; u.proj.value.set(t * camera.aspect, t, 0, 0); u.near.value = camera.near; u.far.value = camera.far; }
      pass(mAO, rO); pass(mAOB, rP);
      const rk = sunK(scene, camera); if (rk > 0.01) pass(mRays, rR); mComp.uniforms.raysK.value = rk > 0.01 ? rk * 0.55 : 0;
      pass(mBright, rA);
      const [qw, qh] = mBlur.userData.q;
      mBlur.uniforms.tSrc.value = rA.texture; mBlur.uniforms.dir.value.set(1 / qw, 0); pass(mBlur, rB);
      mBlur.uniforms.tSrc.value = rB.texture; mBlur.uniforms.dir.value.set(0, 1 / qh); pass(mBlur, rA);
      mComp.uniforms.exposure.value = renderer.toneMappingExposure;
      pass(mComp, null);
      renderer.autoClear = ar;
    },
    dispose() { rS.depthTexture.dispose(); [rS, rA, rB, rO, rP, rR].forEach((r) => r.dispose()); [mBright, mBlur, mComp, mAO, mAOB, mRays].forEach((m) => m.dispose()); geo.dispose(); }
  };
  return post;
}
