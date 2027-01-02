// Voidhammer: post-processing for the High graphics preset only (Medium and Low draw straight to the screen).
// One HDR scene target, a quarter-resolution bloom (bright pass + two blur passes) and ONE full-resolution composite that
// does FXAA, adds the bloom, tone maps (ACES, as the renderer does), applies the Realm's colour grade and writes sRGB.
// So High costs one extra full-screen pass plus three tiny ones. The CSS vignette and grain stay on top, as before.
import * as THREE from "./three.module.min.js";
import { NOISE } from "./art.js";
// one pixel with no answer (a normal of nothing at the edge of a cloak, say) would be spread by the glow into a black square. Nothing leaves a material without a number in it.
if (THREE.ShaderChunk && !/vhok/.test(THREE.ShaderChunk.opaque_fragment)) THREE.ShaderChunk.opaque_fragment += "\n{ float vhok = gl_FragColor.r + gl_FragColor.g + gl_FragColor.b; if (!(vhok >= 0.0 && vhok < 9e4)) gl_FragColor.rgb = vec3(0.0); }\n";

// per-Realm grade: gain (multiplies), lift (adds to the shadows), saturation, and a warm/cold split for highlights
export const GRADE = {
  ember:  { gain: [1.0, 0.99, 0.98],  lift: [0.01, 0.012, 0.022],  sat: 0.9, hi: [1.05, 0.99, 0.91] },
  stone:  { gain: [1.0, 0.99, 0.97],  lift: [0.008, 0.008, 0.012], sat: 0.94, hi: [1.02, 1.0, 0.96] },
  storm:  { gain: [0.95, 0.99, 1.06], lift: [0.004, 0.008, 0.016],   sat: 0.8, hi: [0.98, 1.0, 1.05] },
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
void main(){ gl_FragColor = 0.25 * (texture2D(tSrc, vUv + px * vec2(-1.5, -1.5)) + texture2D(tSrc, vUv + px * vec2(0.5, -1.5)) + texture2D(tSrc, vUv + px * vec2(-1.5, 0.5)) + texture2D(tSrc, vUv + px * vec2(0.5, 0.5))); }`;
// sun shafts: quarter-resolution; open sky near the sun, smeared away from it, so roofs, trees and banners cut the light
const RAYS = `uniform sampler2D tScene, tDepth; uniform vec2 sun; uniform float asp; varying vec2 vUv;
void main(){
  vec2 d = (sun - vUv) * 0.96 / 20.0, uv = vUv + d * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); vec3 s = vec3(0.0); 
  for (int i = 0; i < 20; i++) {
    float sky = step(0.9995, texture2D(tDepth, uv).x); vec2 q = (uv - sun) * vec2(asp, 1.0);
    s += min(texture2D(tScene, uv).rgb, vec3(1.6)) * sky * exp(-dot(q, q) * 16.0); uv += d;
  }
  vec2 o = (vUv - sun) * vec2(asp, 1.0); gl_FragColor = vec4(s / 9.0 * smoothstep(0.0, 0.3, length(o)) * exp(-dot(o, o) * 1.4), 1.0); // only the sky close round the sun throws light, so what stands in front of it cuts clear shafts and the rest of the picture keeps its blacks
}`;
// a second short smear along the same line wipes out the speckle the first one leaves
const RAYS2 = `uniform sampler2D tR; uniform vec2 sun; varying vec2 vUv;
void main(){ vec2 d = (sun - vUv) * 0.96 / 20.0 / 7.0; vec3 s = vec3(0.0); for (int i = -5; i < 6; i++) s += texture2D(tR, vUv + d * float(i) * 1.3).rgb; gl_FragColor = vec4(s / 11.0, 1.0); }`;
// reflections in water, puddles and ice: half resolution, only where the frame's alpha says "wet" (art.js waterMat, groundMat).
// The mirrored ray is walked through the depth buffer, so banks, trees, walls and people show in the water; a ray that meets
// nothing takes the sky and mountains where it leaves the picture.
const WET = `uniform sampler2D tScene, tDepth; uniform vec4 proj; uniform float near, far, t; uniform mat4 cw; varying vec2 vUv;
float vz(vec2 uv){ float d = texture2D(tDepth, uv).x; return near * far / (far - d * (far - near)); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
uniform highp sampler2D vhNT; float n2(vec2 p){ vec2 i = floor(p), f = p - i; return texture2D(vhNT, (mod(i, 256.0) + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r; }
vec2 suv(vec3 p){ return p.xy / (-p.z * proj.xy) * 0.5 + 0.5; }
float edge(vec2 u){ vec2 e = smoothstep(vec2(0.0), vec2(0.09, 0.05), u) * smoothstep(vec2(0.0), vec2(0.09, 0.05), 1.0 - u); return e.x * e.y; }
void main(){
  gl_FragColor = vec4(0.0); float wet = clamp(1.0 - texture2D(tScene, vUv).a, 0.0, 1.0); if (wet < 0.04) return;
  float z = vz(vUv); if (z > 110.0) return;
  vec3 p = vec3((vUv * 2.0 - 1.0) * proj.xy * z, -z), wp = (cw * vec4(p, 1.0)).xyz; vec2 q = wp.xz * 1.5; float e = 0.12, a = n2(q + t * 0.4), k = 0.028 / (1.0 + z * 0.05);
  vec3 N = normalize(vec3((a - n2(q + vec2(e, 0.0) + t * 0.4)) / e * k, 1.0, (a - n2(q + vec2(0.0, e) + t * 0.4)) / e * k));
  vec3 n = normalize((vec4(N, 0.0) * cw).xyz), v = normalize(p), r = reflect(v, n); if (r.z > 0.35) return;
  float F = 0.05 + 0.95 * pow(1.0 - clamp(-dot(v, n), 0.0, 1.0), 3.0), st = 0.22 + z * 0.012, d = st * (0.4 + h2(gl_FragCoord.xy + fract(t)) * 0.6), lo = 0.0; vec3 c = vec3(0.0); float ok = 0.0;
  for (int i = 0; i < 20; i++) {
    vec3 s = p + r * d; if (s.z > -0.12) break; vec2 u = suv(s); if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) break;
    float g = -s.z - vz(u);
    if (g > 0.03 && g < st * 1.6 + 0.35) { float b = d; for (int j = 0; j < 4; j++) { float md = (lo + b) * 0.5; vec3 m = p + r * md; if (-m.z - vz(suv(m)) > 0.03) b = md; else lo = md; } vec2 h = suv(p + r * b); if (texture2D(tScene, h).a > 0.7) { c = texture2D(tScene, h).rgb; ok = edge(h); } break; }
    lo = d; st *= 1.22; d += st;
  }
  if (ok < 0.01) { vec3 s = p + r * 400.0; if (s.z < -1.0) { vec2 u = suv(s); if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0 && vz(u) > 150.0) { c = texture2D(tScene, u).rgb; ok = edge(u); } } }
  gl_FragColor = vec4(min(c, vec3(4.0)), ok * wet * F);
}`;
const COMP = `uniform sampler2D tScene, tBloom, tAO, tRays, tWet, tDepth; uniform float raysK, wetK, mbK, near, far; uniform mat4 reproj;
float dz(float d){ return near * far / (far - d * (far - near)); } uniform vec2 px; uniform float exposure, bloomK, sat, con; uniform vec3 gain, lift, hi; varying vec2 vUv;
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
  // a touch of sharpening, held inside the neighbours' range so nothing rings
  { vec3 av = (nw + ne + sw + se) * 0.25, mn = min(min(nw, ne), min(sw, se)), mx = max(max(nw, ne), max(sw, se)); c = clamp(c + (c - av) * 0.4, min(mn, m) * 0.92, max(mx, m) * 1.08); }
  // motion blur: only what lies beyond the hero, only along the way the camera moved since the last frame
  if (mbK > 0.0) {
    float d = texture2D(tDepth, vUv).x, z = dz(d); vec4 q = reproj * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); vec2 v = (vUv - (q.xy / q.w * 0.5 + 0.5)) * mbK * smoothstep(8.5, 16.0, z);
    float l = length(v); v *= min(1.0, 0.022 / max(l, 1e-5));
    if (l > px.x * 1.5) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5, w = 1.0; for (int i = 0; i < 6; i++) { vec2 u = vUv + v * ((float(i) + 0.5 + j) / 6.0 - 0.5); float k = step(8.0, dz(texture2D(tDepth, u).x)); c += min(texture2D(tScene, u).rgb, vec3(6.0)) * k; w += k; } c /= w; }
  }
  if (wetK > 0.0) { vec4 r = texture2D(tWet, vUv); c = mix(c, r.rgb, r.a); }
  { float ao = texture2D(tAO, vUv).r; c *= mix(vec3(ao * ao * 0.92 + 0.08, ao * ao * 0.92 + 0.08 * ao, ao * ao * 0.75 + 0.25 * ao), vec3(1.0), smoothstep(0.8, 2.0, lM * 4.0)); } // lamps and flames keep their light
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
  const rO = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), rP = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }), rR = rt(1, 1), rR2 = rt(1, 1), rW = rt(1, 1);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), quad = new THREE.Mesh(geo); quad.frustumCulled = false; sc.add(quad);
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
  const mBright = mk(BRIGHT, { tSrc: { value: rS.texture }, px: { value: new THREE.Vector2() }, thr: { value: hdr ? 0.95 : 0.8 } });
  const mBlur = mk(BLUR, { tSrc: { value: null }, dir: { value: new THREE.Vector2() } });
  const mComp = mk(COMP, { tScene: { value: rS.texture }, tBloom: { value: rA.texture }, tAO: { value: rP.texture }, tRays: { value: rR2.texture }, raysK: { value: 0 }, tWet: { value: rW.texture }, wetK: { value: 0 }, tDepth: { value: rS.depthTexture }, near: { value: 0.1 }, far: { value: 420 }, mbK: { value: 0 }, reproj: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, exposure: { value: 1 }, bloomK: { value: 0.4 }, sat: { value: 1 }, con: { value: 0.18 }, gain: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3() }, hi: { value: new THREE.Vector3(1, 1, 1) } });
  const mAO = mk(AO, { tDepth: { value: rS.depthTexture }, px: { value: new THREE.Vector2() }, proj: { value: new THREE.Vector4() }, near: { value: 0.1 }, far: { value: 420 } });
  const mAOB = mk(AOB, { tSrc: { value: rO.texture }, px: { value: new THREE.Vector2() } });
  const mRays = mk(RAYS, { tScene: { value: rS.texture }, tDepth: { value: rS.depthTexture }, sun: { value: new THREE.Vector2() }, asp: { value: 2 } });
  const mRays2 = mk(RAYS2, { tR: { value: rR.texture }, sun: mRays.uniforms.sun });
  const mWet = mk(WET, { vhNT: { value: NOISE }, tScene: { value: rS.texture }, tDepth: { value: rS.depthTexture }, proj: mAO.uniforms.proj, near: mAO.uniforms.near, far: mAO.uniforms.far, t: { value: 0 }, cw: { value: new THREE.Matrix4() } });
  const vp = new THREE.Matrix4(), pvp = new THREE.Matrix4(), pc = new THREE.Vector3(1e9, 0, 0); let pt = 0;
  const v2 = new THREE.Vector2(), sv = new THREE.Vector3(), sf = new THREE.Vector3();
  // where the sun is on screen, and how much its shafts should show (0 when it is behind you or there is no sun)
  function sunK(scene, camera) {
    const s = scene.userData.vhSun; if (!s) return 0;
    if (scene.userData.vhSunD) sv.copy(scene.userData.vhSunD); else sv.copy(s.position).sub(s.target.position).normalize(); camera.getWorldDirection(sf); const f = sf.dot(sv); if (f < 0.05) return 0;
    sv.multiplyScalar(200).add(camera.position).project(camera); mRays.uniforms.sun.value.set(sv.x * 0.5 + 0.5, sv.y * 0.5 + 0.5);
    const off = Math.max(Math.abs(sv.x), Math.abs(sv.y)); return Math.min(1, (f - 0.05) * 2.5) * Math.max(0, Math.min(1, (2.4 - off) / 1.2)) * Math.min(1, s.intensity / 1.6);
  }
  function size() {
    renderer.getDrawingBufferSize(v2); const w = Math.max(2, v2.x | 0), h = Math.max(2, v2.y | 0); if (w === W && h === H) return;
    W = w; H = h; rS.setSize(W, H); const qw = Math.max(1, W >> 2), qh = Math.max(1, H >> 2); rA.setSize(qw, qh); rB.setSize(qw, qh); rR.setSize(qw, qh); rR2.setSize(qw, qh);
    const hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1); rO.setSize(hw, hh); rP.setSize(hw, hh); rW.setSize(hw, hh); mAO.uniforms.px.value.set(1 / hw, 1 / hh); mAOB.uniforms.px.value.set(1 / hw, 1 / hh); mRays.uniforms.asp.value = W / H;
    mBright.uniforms.px.value.set(1 / W, 1 / H); mComp.uniforms.px.value.set(1 / W, 1 / H); mBlur.userData.q = [qw, qh];
  }
  function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(sc, cam); }
  const post = {
    hdr, low: false, blur: 0, // low: no reflections, shafts or motion blur (the first thing to go if frames run long)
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
    // build every shader the scene needs in one go, while the loading card is up
    warm(scene, camera) { const tm = renderer.toneMapping; renderer.setRenderTarget(rS); try { renderer.compile(scene, camera); } catch (e) {} renderer.setRenderTarget(null); },
    render(scene, camera) {
      size();
      const ar = renderer.autoClear; renderer.autoClear = true;
      renderer.setRenderTarget(rS); renderer.render(scene, camera);
      { const t = Math.tan(camera.fov * Math.PI / 360), u = mAO.uniforms; u.proj.value.set(t * camera.aspect, t, 0, 0); u.near.value = camera.near; u.far.value = camera.far; }
      pass(mAO, rO); pass(mAOB, rP);
      { const now = performance.now(), dt = window.__vhHold ? 0.0167 : Math.max(0.004, (now - pt) / 1000), u = mComp.uniforms; pt = now; vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        const cut = pc.distanceToSquared(camera.position) > 6 || dt > 0.12; pc.copy(camera.position); u.near.value = camera.near; u.far.value = camera.far; u.mbK.value = !post.low && post.blur && !cut ? post.blur * Math.min(1, 0.0167 / dt) : 0; u.reproj.value.copy(vp).invert().premultiply(pvp); pvp.copy(vp);
        const wet = !post.low && !!scene.userData.vhWet; u.wetK.value = wet ? 1 : 0; if (wet) { mWet.uniforms.t.value = (now / 1000) % 1000; mWet.uniforms.cw.value.copy(camera.matrixWorld); pass(mWet, rW); } }
      const rk = post.low ? 0 : sunK(scene, camera); if (rk > 0.01) { pass(mRays, rR); pass(mRays2, rR2); } mComp.uniforms.raysK.value = rk > 0.01 ? rk * 0.24 : 0;
      pass(mBright, rA);
      const [qw, qh] = mBlur.userData.q;
      mBlur.uniforms.tSrc.value = rA.texture; mBlur.uniforms.dir.value.set(1 / qw, 0); pass(mBlur, rB);
      mBlur.uniforms.tSrc.value = rB.texture; mBlur.uniforms.dir.value.set(0, 1 / qh); pass(mBlur, rA);
      mComp.uniforms.exposure.value = renderer.toneMappingExposure;
      pass(mComp, null);
      renderer.autoClear = ar;
    },
    dispose() { rS.depthTexture.dispose(); [rS, rA, rB, rO, rP, rR, rR2, rW].forEach((r) => r.dispose()); [mBright, mBlur, mComp, mAO, mAOB, mRays, mRays2, mWet].forEach((m) => m.dispose()); geo.dispose(); }
  };
  return post;
}
