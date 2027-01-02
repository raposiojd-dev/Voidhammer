// Art kit for the third-person scenes: procedural surface textures (stone, plaster, timber, thatch, slate,
// cobbles, dirt, grass, cloth), a merged-geometry builder with world-scale UVs, a painted sky with drifting
// cloud, and scattered grass. Everything is generated in the browser, so it adds no download.
// Textures are near-neutral; the Realm colour comes from vertex colours, so one set serves every Realm.
import * as THREE from "./three.module.min.js";
import { mergeGeometries } from "./lib/BufferGeometryUtils.js";

// ---------- graphics setting (Low / Medium / High), kept per device ----------
// Low: no shadows, grass or post, lower resolution. Medium: shadows, grass, height fog, rim light, sway (the old High).
// High: Medium plus post-processing (bloom, FXAA, the Realm's colour grade; g3d/post.js).
const GFX_KEY = "vh3d-gfx";
// High by default everywhere, phones included (John, 1 Nov); a stored choice wins, and Low stays the manual fallback
export function gfxGet(touch) { try { const v = localStorage.getItem(GFX_KEY); if (v === "ultra") return "high"; if (v === "low" || v === "medium" || v === "high") return v; } catch (e) {} return "high"; }
export function gfxUltra() { try { return localStorage.getItem(GFX_KEY) === "ultra"; } catch (e) { return false; } }
export function gfxSet(v) { try { localStorage.setItem(GFX_KEY, v); } catch (e) {} }

// ---------- shader patches, applied once to three's built-in mesh shaders ----------
// Every lit or basic mesh gets its world position (vVhW) and, where fog is on, a low ground mist that thickens with distance
// (height fog on top of the scene's distance haze). Opt-in by define: VH_MACRO breaks up flat colour and tiling with a
// large-scale world-space tone and roughness variation; VH_RIM gives figures a warm rim so they read against the background.
// Grass sways with VH_TIME (driven by the stage loop). All of it is a few ALU ops per pixel; no extra textures or passes.
export const VH_TIME = { value: 0 };
export const VH_WX = { value: new THREE.Vector3(0, 0, 0) }; // the weather: how wet the ground is, how much snow has settled, how hard the wind blows (g3d/weather.js)
let patched = false;
// one small sheet of smooth noise that every shader reads, in place of working it out: one texture read for what used to be
// sixteen lines of sums at every pixel. Shared, so clone() hands back the same sheet.
export const NOISE = (() => { const N = 256, d = new Uint16Array(N * N); let a = 7; for (let i = 0; i < d.length; i++) { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; d[i] = THREE.DataUtils.toHalfFloat((a >>> 8) / 16777216); } const t = new THREE.DataTexture(d, N, N, THREE.RedFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; t.clone = () => t; t.dispose = () => {}; return t; })();
// people (28 Dec): what each part of a figure is made of, worked out from where it sits on the body, so it moves with them.
// Cloth has a weave and hanging folds and muddies at the hem, leather has grain, metal is dented and scratched, hair is in
// strands, and faces have colour in the cheeks and lips. VH_BODY: the shared bodies, by palette cell. VH_KIT: armour, cloaks,
// aprons and hats (2 cloth, 4 metal). Detail fades out by about fourteen metres.
const BODY = `
float vhH9 = 0.0, sm9 = 1.0;
#if defined(VH_BODY) || defined(VH_KIT)
{ float nd = length(vViewPosition), nk = 1.0 - smoothstep(6.0, 15.0, nd), T = 0.0; vec3 b = vBP; vec2 p;
  #ifdef VH_KIT
    T = VH_KIT; b *= VH_UNIT; p = vec2(b.x + b.z * 0.9, b.y); b.z = 0.0;
  #else
    float cl = floor(vMapUv.x * 4.0) + 4.0 * floor(vMapUv.y * 4.0);
    #ifdef VH_WOMAN
      T = cl < 0.5 ? 0.0 : cl == 3.0 ? 1.0 : cl == 9.0 || cl == 12.0 ? 4.0 : cl == 1.0 ? 9.0 : 2.0;
    #else
      T = cl < 0.5 ? 0.0 : cl == 1.0 ? 1.0 : cl < 3.5 ? 9.0 : cl == 9.0 || cl == 10.0 || cl == 12.0 ? 4.0 : cl == 8.0 || cl == 11.0 || cl == 14.0 ? 3.0 : 2.0;
    #endif
    p = abs(b.x) > 0.24 && b.z > 0.08 ? vec2(b.z * 1.2 + b.y, b.x) : vec2(b.x + b.y * 0.9, b.z);
    sm9 = max(smoothstep(0.003, 0.016, abs(abs(b.x) - 0.24)) , 1.0 - smoothstep(0.07, 0.08, b.z)) * max(smoothstep(0.003, 0.016, abs(b.z - 0.08)), 1.0 - smoothstep(0.23, 0.24, abs(b.x))); // the weave turns a corner here: no relief on the join, or it draws a dotted line
  #endif
  if (T == 2.0) {
    float f = vhN(vec2(p.x * 12.0 + vhN(p * 5.0) * 1.6, p.y * 3.3)) * 0.65 + vhN(vec2(p.x * 27.0, p.y * 7.0 + 3.0)) * 0.35, wk = 1.0 - smoothstep(0.35, 0.9, fwidth(p.x * 150.0)), wv = vhN(p * vec2(150.0, 46.0)) * 0.5 + vhN(p.yx * vec2(150.0, 46.0) + 9.0) * 0.5;
    diffuseColor.rgb *= mix(1.0, 0.66 + 0.62 * f, nk) * (1.0 + (wv - 0.5) * 0.5 * wk) * (0.9 + 0.2 * vhN(p * 3.1 + 4.0)); vhH9 = (f * 0.016 + wv * 0.0012 * wk) * nk;
    #ifdef VH_BODY
    float mud = smoothstep(-0.85, -1.42, b.z) * (0.35 + 0.65 * vhN(p * 14.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.06, 0.042), mud * 0.55);
    #endif
  } else if (T == 3.0) { float g = vhN(p * 60.0) * 0.55 + vhN(p * 17.0) * 0.45; diffuseColor.rgb *= mix(1.0, 0.62 + 0.8 * g, nk); vhH9 = g * 0.0035 * nk;
  } else if (T == 4.0) { float g = vhN(p * 21.0), sc = smoothstep(0.7, 0.92, vhN(vec2(p.x * 190.0 + p.y * 90.0, p.y * 13.0 - p.x * 9.0))) + smoothstep(0.74, 0.94, vhN(vec2(p.x * 11.0 + p.y * 14.0, p.y * 170.0 - p.x * 120.0))); diffuseColor.rgb *= mix(1.0, 0.76 + 0.4 * g, nk); diffuseColor.rgb += sc * 0.022 * nk; vhH9 = g * 0.004 * nk;
  } else if (T == 1.0) { float a = atan(b.x, -b.y) * 9.0, s = vhN(vec2(a * 4.0 + b.z * 3.0, b.z * 7.0)) * 0.55 + vhN(vec2(a * 7.0, b.z * 9.0)) * 0.45, hk = nk * (1.0 - smoothstep(0.5, 1.4, fwidth(a * 7.0))); diffuseColor.rgb *= mix(1.0, 0.64 + 0.7 * s, hk); vhH9 = s * 0.0025 * hk;
  } else if (T == 0.0) { vec3 q = vec3(abs(b.x), b.y, b.z); float ck = exp(-dot(q - vec3(0.062, -0.1, 0.45), q - vec3(0.062, -0.1, 0.45)) * 900.0) + 0.7 * exp(-dot(b - vec3(0.0, -0.15, 0.46), b - vec3(0.0, -0.15, 0.46)) * 2200.0); vec3 l = (b - vec3(0.0, -0.125, 0.413)) * vec3(26.0, 22.0, 90.0); float lp = exp(-dot(l, l));
    diffuseColor.rgb *= mix(vec3(1.0), vec3(1.1, 0.8, 0.76), min(1.0, ck) * 0.55 * nk) * mix(vec3(1.0), vec3(0.98, 0.66, 0.64), lp * 0.7 * nk) * (0.94 + 0.12 * vhN(p * 42.0)) * vec3(0.95, 0.93, 0.92); vhH9 = vhN(p * 70.0) * 0.0007 * nk; }
}
#endif`;
// soft shadows (28 Dec): sharp where a thing touches the ground, softer the further its shadow falls. Six reads look for what
// blocks the sun, and fully lit ground stops there, so open country costs less than the old fixed 5x5 filter.
const SOFT = `#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
      #ifdef VH_LEAF
      shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z - 0.0008 ); // grass and leaves: one read is plenty
      #else
      vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
      float vhA = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      float vhS = texelSize.x * 6.0, vhB = 0.0, vhN9 = 0.0;
      for ( int i = 0; i < 4; i ++ ) {
        float a = vhA + float( i ) * 2.39996, r = vhS * sqrt( ( float( i ) + 0.3 ) / 4.0 );
        float d = unpackRGBAToDepth( texture2D( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * r ) );
        if ( d < shadowCoord.z - r * 0.42 ) { vhB += d; vhN9 += 1.0; }
      }
      if ( vhN9 > 0.0 ) {
        float vhR = clamp( ( shadowCoord.z - vhB / vhN9 ) * 0.1, texelSize.x * 1.1, texelSize.x * 13.0 ), o = 0.0;
        for ( int i = 0; i < 7; i ++ ) {
          float a = vhA + float( i ) * 2.39996, r = vhR * sqrt( ( float( i ) + 0.5 ) / 7.0 );
          o += texture2DCompare( shadowMap, shadowCoord.xy + vec2( cos( a ), sin( a ) ) * r, shadowCoord.z - r * 0.42 );
        }
        shadow = o / 7.0;
      }
      // each pixel took its own seven reads; sharing them with its three neighbours turns the speckle into a soft edge
      { vec2 q9 = mod( floor( gl_FragCoord.xy ), 2.0 ) - 0.5; float s9 = shadow; s9 -= dFdx( shadow ) * q9.x; shadow = clamp( s9 - dFdy( s9 ) * q9.y, 0.0, 1.0 ); }
      #endif
    `;
export function patchShaders() {
  if (patched) return; patched = true;
  { const C = THREE.ShaderChunk, k = "shadowmap_pars_fragment", a = C[k].indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )"), b = C[k].indexOf("#elif defined( SHADOWMAP_TYPE_VSM )", a); if (a > 0 && b > a) C[k] = C[k].slice(0, a) + SOFT + C[k].slice(b); }
  const L = THREE.ShaderLib;
  const noise = "varying vec3 vVhW;\n#if defined(VH_BODY) || defined(VH_KIT)\nvarying vec3 vBP;\n#endif\nuniform highp sampler2D vhNT;\nfloat vhH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat vhN(vec2 p){ vec2 i = floor(p), f = p - i; return texture2D(vhNT, (mod(i, 256.0) + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0).r; }\n";
  const vcode = "#include <fog_vertex>\n#if defined(VH_BODY) || defined(VH_KIT)\n  vBP = position;\n#endif\n  { vec4 vhw = vec4(transformed, 1.0);\n  #ifdef USE_INSTANCING\n  vhw = instanceMatrix * vhw;\n  #endif\n  vVhW = (modelMatrix * vhw).xyz; }";
  const hfog = "#include <fog_fragment>\n#ifdef USE_FOG\n  { float vhf = exp(-max(vVhW.y - min(cameraPosition.y - 5.0, 0.0), 0.0) * 0.42) * (1.0 - exp(-vFogDepth * 0.028)) * clamp(fogDensity * 34.0, 0.0, 0.8); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(vhf, 0.0, 0.8)); }\n#endif";
  // haze lit by the sun: distance fog warms towards the light (lit materials only; it reads the scene's own sun)
  const sfog = hfog.replace("#include <fog_fragment>", "#ifdef USE_FOG\n  float vhff = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);\n  vec3 vhfc = fogColor;\n  #if NUM_DIR_LIGHTS > 0\n  { float vhs = max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.0); vhfc += directionalLights[0].color * (vhs * vhs * vhs * 0.15 + pow(vhs, 20.0) * 0.28); }\n  #endif\n  gl_FragColor.rgb = mix(gl_FragColor.rgb, vhfc, vhff);\n#endif").replace("fogColor, clamp(vhf", "vhfc, clamp(vhf");
  const macro = "#include <map_fragment>\n#ifdef VH_MACRO\n  { vec2 mp = vVhW.xz * 0.09 + vVhW.y * 0.06; float mn = vhN(mp) * 0.6 + vhN(mp * 3.7 + 1.7) * 0.4; diffuseColor.rgb *= 0.86 + 0.28 * mn; }\n#endif\n#ifdef VH_GROUND\n  { float gd = length(vViewPosition); if (gd < 34.0) { float n1 = vhN(mat2(0.81, 0.58, -0.58, 0.81) * vVhW.xz * 6.3) - 0.5, n2 = vhN(mat2(0.36, 0.93, -0.93, 0.36) * vVhW.xz * 23.0 + n1 * 2.4) - 0.5; diffuseColor.rgb *= 1.0 + n1 * 0.34 * exp(-gd * 0.06) + n2 * 0.42 * exp(-gd * 0.13); } }\n#endif\n#ifdef VH_GRAIN\n  { vec2 gp = vec2(vVhW.x + vVhW.z, vVhW.y * 1.7 + vVhW.z * 0.3); diffuseColor.rgb *= 0.8 + 0.24 * vhN(gp * 5.3) + 0.16 * vhN(gp * 19.0); }\n#endif";
  const rough = "#include <roughnessmap_fragment>\n#ifdef VH_MACRO\n  roughnessFactor = clamp(roughnessFactor * (0.84 + 0.32 * vhN(vVhW.xz * 0.43 + 3.1)), 0.05, 1.0);\n  #ifdef USE_MAP\n  roughnessFactor *= mix(1.1, 0.66, smoothstep(0.12, 0.62, dot(sampledDiffuseColor.rgb, vec3(0.33)))); roughnessFactor = min(roughnessFactor, 1.0);\n  #endif\n#endif";
  // sheen: smooth stone, ice and metal pick up the sky at a low angle, by how rough the surface is
  // bounce: a wall in shade takes warm light back off the ground in front of it, so shaded plaster stays plaster-coloured
  // (left to the sky alone it went blue enough to look like a hole in the wall) and black stone still shows its courses
  const sheen = "#if defined(VH_MACRO) && !defined(VH_GROUND) && NUM_HEMI_LIGHTS > 0\n  { float wy = inverseTransformDirection(normal, viewMatrix).y, hl = dot(hemisphereLights[0].skyColor, vec3(0.33)), al = dot(diffuseColor.rgb, vec3(0.33)); float bn = (1.0 - smoothstep(0.35, 0.9, wy)) * hl; outgoingLight += (diffuseColor.rgb * vec3(1.2, 0.92, 0.62) * (0.2 + 0.2 * smoothstep(0.15, 0.5, al)) + vec3(0.02, 0.0165, 0.013) * (1.0 - smoothstep(0.02, 0.16, al))) * bn; }\n#endif\n#if defined(VH_MACRO) && NUM_HEMI_LIGHTS > 0\n  { float sf = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), sm = 1.0 - roughnessFactor; sf *= sf; outgoingLight += hemisphereLights[0].skyColor * (0.02 + 0.5 * sf * sf) * sm * sm * 0.55; }\n#endif\n";
  // light through things: snow holds blue in its shade and glitters, leaves and grass glow with the sun behind them, skin
  // warms where the light turns away
  const through = "#if NUM_DIR_LIGHTS > 0\n  { vec3 sL = directionalLights[0].direction, sC = directionalLights[0].color, sV = normalize(vViewPosition); float lit = clamp(dot(reflectedLight.directDiffuse, vec3(0.6)), 0.0, 1.0);\n  #ifdef VH_SNOW\n    outgoingLight += diffuseColor.rgb * vec3(0.05, 0.13, 0.26) * (1.0 - smoothstep(0.0, 0.5, lit)) * dot(sC, vec3(0.33)) * 0.55;\n    float sd = length(vViewPosition); if (sd < 26.0) { vec2 sc = floor(vVhW.xz * 34.0); float h = vhH(sc); if (h > 0.972) { float tw = sin(h * 9000.0 + dot(sV, vec3(61.0, 43.0, 57.0))); outgoingLight += vec3(1.3, 1.45, 1.6) * smoothstep(0.75, 1.0, tw) * (0.15 + lit) * (1.0 - sd / 26.0); } }\n  #endif\n  #ifdef VH_LEAF\n    float bk = max(dot(-sV, sL), 0.0); outgoingLight += diffuseColor.rgb * sC * vec3(1.0, 1.08, 0.45) * (0.1 + bk * bk * 0.36);\n  #endif\n  #if defined(VH_RIM) && defined(USE_MAP)\n    if (vMapUv.x < 0.25 && vMapUv.y < 0.25) { float nl = dot(normal, sL), tm = smoothstep(-0.45, 0.05, nl) * (1.0 - smoothstep(0.05, 0.55, nl)); outgoingLight += diffuseColor.rgb * sC * vec3(0.17, 0.045, 0.02) * tm; }\n  #endif\n  }\n#endif\n";
  const rim = "#ifdef VH_RIM\n  { float vr = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); outgoingLight += vec3(1.0, 0.86, 0.66) * (vr * vr * vr) * 0.24 * (0.4 + 0.6 * clamp(dot(outgoingLight, vec3(0.33)) * 3.0, 0.0, 1.0)); }\n#endif\n#include <opaque_fragment>";
  for (const k of ["standard", "physical", "lambert", "phong", "basic"]) {
    const sh = L[k]; if (!sh || sh.vertexShader.indexOf("vVhW") >= 0) continue;
    sh.vertexShader = "varying vec3 vVhW;\n#if defined(VH_BODY) || defined(VH_KIT)\nvarying vec3 vBP;\n#endif\n" + sh.vertexShader.replace("#include <fog_vertex>", vcode);
    const std = k === "standard" || k === "physical"; let f = noise + sh.fragmentShader.replace("#include <fog_fragment>", std ? sfog : hfog).replace("#include <map_fragment>", macro);
    if (k === "standard" || k === "physical") f = f.replace("#include <map_fragment>", "#include <map_fragment>\n" + BODY).replace("#include <roughnessmap_fragment>", rough).replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n#if defined(VH_BODY) || defined(VH_KIT)\n  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sm9 * sign(dt) * (dFdx(vhH9) * r1 + dFdy(vhH9) * r2); normal = normalize(abs(dt) * normal - clamp(gr, -abs(dt) * 0.8, abs(dt) * 0.8)); }\n#endif").replace("#include <opaque_fragment>", through + sheen + rim);
    sh.fragmentShader = f; sh.uniforms.vhNT = { value: NOISE };
  }
}
patchShaders();

// ---------- tiny noise ----------
function hash2(x, y, s) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn(x, y, s, p) { // tileable value noise, period p
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const w = (a) => ((a % p) + p) % p;
  const a = hash2(w(ix), w(iy), s), b = hash2(w(ix + 1), w(iy), s), c = hash2(w(ix), w(iy + 1), s), d = hash2(w(ix + 1), w(iy + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s, p, oct) { let t = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < (oct || 4); i++) { t += vn(x * f, y * f, s + i * 17, p * f) * a; n += a; a *= 0.5; f *= 2; } return t / n; }

function canvas(n) { const c = document.createElement("canvas"); c.width = c.height = n; return c; }
// paint per pixel: fn(u, v) -> [r, g, b] in 0..255 (u, v in 0..1)
function paint(n, fn) {
  const c = canvas(n), x = c.getContext("2d"), d = x.createImageData(n, n), p = d.data;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = fn(i / n, j / n), k = (j * n + i) * 4; p[k] = r[0]; p[k + 1] = r[1]; p[k + 2] = r[2]; p[k + 3] = r[3] === undefined ? 255 : r[3]; }
  x.putImageData(d, 0, 0); return c;
}
const cl = (v) => v < 0 ? 0 : v > 255 ? 255 : v;
const cl9 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const grey = (v, tint) => [cl(v * (tint ? tint[0] : 1)), cl(v * (tint ? tint[1] : 1)), cl(v * (tint ? tint[2] : 1))];

// each texture: one tile covering `size` metres
const MAKERS = {
  stone: [2.4, (n) => paint(n, (u, v) => { // coursed blocks, staggered, with mortar
    const rows = 6, rv = v * rows, row = Math.floor(rv), fv = rv - row, off = (row % 2) * 0.5, cols = 3 + (hash2(row, 0, 3) > 0.5 ? 1 : 0), ru = u * cols + off, col = Math.floor(ru), fu = ru - col;
    const m = Math.min(fu, 1 - fu) * cols * 1.4, mv = Math.min(fv, 1 - fv) * 1.6, mortar = Math.min(m, mv) < 0.06;
    const bk = 0.78 + hash2(col % cols, row, 7) * 0.22, n = fbm(u * 8, v * 8, 2, 8) * 0.35 + fbm(u * 32, v * 32, 4, 32) * 0.15;
    const edge = Math.min(1, Math.min(m, mv) * 6);
    return mortar ? grey(150 + n * 40, [1, 0.98, 0.93]) : grey((150 + 105 * n) * bk * (0.86 + 0.14 * edge), [1, 0.98, 0.95]);
  })],
  ashlar: [3, (n) => paint(n, (u, v) => { // smooth dressed stone, fine joints
    const rows = 4, rv = v * rows, row = Math.floor(rv), fv = rv - row, ru = u * 2 + (row % 2) * 0.5, fu = ru - Math.floor(ru);
    const j = Math.min(fu, 1 - fu) < 0.012 || Math.min(fv, 1 - fv) < 0.02, n = fbm(u * 6, v * 6, 9, 6) * 0.5 + fbm(u * 40, v * 40, 3, 40) * 0.12;
    return grey(j ? 175 : 205 + n * 50, [1, 0.99, 0.96]);
  })],
  brick: [1.6, (n) => paint(n, (u, v) => {
    const rows = 10, rv = v * rows, row = Math.floor(rv), fv = rv - row, ru = u * 4 + (row % 2) * 0.5, col = Math.floor(ru), fu = ru - col;
    const j = Math.min(fu, 1 - fu) < 0.05 || Math.min(fv, 1 - fv) < 0.09, k = 0.8 + hash2(col % 4, row, 5) * 0.25, nn = fbm(u * 16, v * 16, 6, 16) * 0.3;
    return j ? grey(120 + nn * 30) : grey((170 + nn * 80) * k, [1, 0.9, 0.84]);
  })],
  plaster: [3, (n) => paint(n, (u, v) => { const a = fbm(u * 4, v * 4, 11, 4), b = fbm(u * 24, v * 24, 12, 24), s = fbm(u * 3, v * 9 + a, 13, 3); return grey(196 + a * 40 + b * 18 - Math.max(0, s - 0.62) * 120, [1, 0.97, 0.9]); })],
  planks: [1.8, (n) => paint(n, (u, v) => { // vertical boards with grain
    const b = 5, bu = u * b, i = Math.floor(bu), fu = bu - i, gap = Math.min(fu, 1 - fu) < 0.04, k = 0.82 + hash2(i, 1, 21) * 0.25;
    // long wavering lines down the length of each board, finer fibre between them, and the odd dark knot the lines bend round
    const o = i * 7, wv = fbm(u * 5, v * 2, 22 + o, 5, 3), line = Math.pow(Math.sin((fu * 7 + wv * 5) * Math.PI) * 0.5 + 0.5, 1.6), fib = fbm(u * 120, v * 5, 23, 120, 2), soft = fbm(u * 5, v * 3, 24 + o, 5, 2);
    let kn = 1; for (let q = 0; q < 1; q++) { const kx = 0.3 + hash2(i, q, 27) * 0.4, ky = hash2(i, q, 28); let dy = Math.abs(v - ky); dy = Math.min(dy, 1 - dy); const d = Math.hypot((fu - kx) * 0.36, dy * 0.9); kn = Math.min(kn, d / 0.022); }
    const seam = Math.min(1, Math.min(fu, 1 - fu) / 0.09);
    return gap ? grey(52, [1, 0.85, 0.7]) : grey((138 + line * 26 + fib * 34 + soft * 26) * k * (0.8 + 0.2 * seam) * (kn < 1 ? 0.55 + 0.45 * kn : 1), [1, 0.82, 0.63]);
  })],
  beam: [1.2, (n) => paint(n, (u, v) => { const g = Math.pow(Math.sin((u * 16 + fbm(u * 4, v * 2, 31, 4, 3) * 4) * Math.PI) * 0.5 + 0.5, 1.5), f = fbm(u * 90, v * 4, 32, 90, 2), chk = Math.max(0, fbm(u * 26, v * 2, 33, 26, 2) - 0.68) * 260; return grey(140 + g * 28 + f * 48 - chk, [1, 0.84, 0.67]); })],
  thatch: [1.6, (n) => paint(n, (u, v) => { // straw strands running down the slope, in rows
    const rows = 5, fv = v * rows - Math.floor(v * rows), s = fbm(u * 64, v * 4, 41, 64), t = fbm(u * 120, v * 2, 42, 120);
    return grey(140 + s * 70 + t * 40 - fv * 55, [1, 0.88, 0.62]);
  })],
  slate: [1.4, (n) => paint(n, (u, v) => { // overlapping slates in rows, each a little different
    const rows = 7, rv = v * rows, row = Math.floor(rv), fv = rv - row, ru = u * 5 + (row % 2) * 0.5, col = Math.floor(ru), fu = ru - col;
    const k = 0.75 + hash2(col % 5, row, 51) * 0.35, gap = Math.min(fu, 1 - fu) < 0.035, sh = 1 - fv * 0.35;
    return grey(gap ? 70 : (150 + fbm(u * 30, v * 30, 52, 30) * 50) * k * sh, [0.95, 0.98, 1]);
  })],
  tile: [1.4, (n) => paint(n, (u, v) => { // curved clay tiles
    const rows = 7, fv = v * rows - Math.floor(v * rows), ru = u * 6 + (Math.floor(v * rows) % 2) * 0.5, fu = ru - Math.floor(ru), c = Math.sin(fu * Math.PI);
    return grey((110 + c * 110) * (1 - fv * 0.3) + fbm(u * 20, v * 20, 61, 20) * 30, [1, 0.78, 0.62]);
  })],
  cobble: [2.4, (n) => paint(n, (u, v) => { // small worn cobbles laid in wandering courses, each one domed, with trodden earth between (John, 1 Jan: the old ones were jagged)
    const g = 14, wob = (fbm(u * 3, v * 3, 75, 3) - 0.5) * 0.9, x = u * g, y = v * g + wob; let best = 9, id = 0, id2 = 0;
    for (let j = -1; j <= 1; j++) { const cy = Math.floor(y) + j, wy = ((cy % g) + g) % g, sh = hash2(wy, 5, 70) * 0.7 + (wy & 1) * 0.5, fx = Math.floor(x - sh);
      for (let i = -1; i <= 1; i++) { const cx = fx + i, wx = ((cx % g) + g) % g, h1 = hash2(wx, wy, 71), h2 = hash2(wx, wy, 72), px = cx + 0.5 + sh + (h1 - 0.5) * 0.16, py = cy + 0.5 + (h2 - 0.5) * 0.16, hw = 0.40 + 0.08 * h2, hh = 0.39 + 0.07 * h1, rd = 0.24 + 0.12 * hash2(wx, wy, 76), a9 = (h1 - 0.5) * 0.3, dx = x - px, dy = y - py, qx = Math.abs(dx + dy * a9) - hw + rd, qy = Math.abs(dy - dx * a9) - hh + rd, d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rd; if (d < best) { best = d; id = hash2(wx, wy, 73); id2 = hash2(wx, wy, 77); } } }
    const n2 = fbm(u * 34, v * 34, 74, 34), n3 = fbm(u * 80, v * 80, 78, 80), e = best + (n2 - 0.5) * 0.09, k = cl9((-e + 0.02) / 0.09), dome = cl9(-e / 0.34), soil = 104 + n2 * 34 + n3 * 18, st = (138 + id * 40 + n2 * 22 + n3 * 14) * (0.86 + 0.16 * dome), q = k * k * (3 - 2 * k), l = soil + (st - soil) * q, w = 1 - q;
    return [cl(l * (1 + 0.02 * w + (id2 - 0.5) * 0.05 * q)), cl(l * (0.975 - 0.05 * w)), cl(l * (0.93 - 0.15 * w - (id2 - 0.5) * 0.05 * q))];
  })],
  dirt: [4, (n) => paint(n, (u, v) => { const a = fbm(u * 5, v * 5, 81, 5), b = fbm(u * 40, v * 40, 82, 40), pb = hash2(Math.floor(u * 90), Math.floor(v * 90), 83) > 0.97 ? 30 : 0; return grey(150 + a * 60 + b * 30 + pb, [1, 0.9, 0.75]); })],
  grass: [6, (n) => paint(n, (u, v) => { // grass with bare patches; tinted per Realm by vertex colour
    const a = fbm(u * 4, v * 4, 91, 4), b = fbm(u * 48, v * 48, 92, 48), c = fbm(u * 96, v * 12, 93, 96), bare = Math.max(0, a - 0.6) * 2.2;
    const gcol = [0.86 + b * 0.2, 1.0 + c * 0.15, 0.62], dcol = [1.05, 0.92, 0.72], t = Math.min(1, bare);
    const l = 150 + b * 60 + c * 30;
    return [cl(l * (gcol[0] * (1 - t) + dcol[0] * t)), cl(l * (gcol[1] * (1 - t) + dcol[1] * t)), cl(l * (gcol[2] * (1 - t) + dcol[2] * t))];
  })],
  cloth: [1, (n) => paint(n, (u, v) => { const w = (Math.sin(u * n * 0.9) * Math.sin(v * n * 0.9)) * 6, s = Math.floor(u * 6) % 2 ? 1 : 0.86, f = fbm(u * 6, v * 6, 101, 6) * 25; return grey(200 * s + w + f); })]
};

// surface relief: a normal map worked out from the texture's own light and dark, so mortar sits back, cobbles round over and
// planks have edges. Built on demand for the few textures a scene uses; one extra texture read per pixel. Not on Low.
const RELIEF = { stone: 2.6, ashlar: 2.2, brick: 2.4, plaster: 1.3, planks: 2.0, beam: 1.2, thatch: 2.2, slate: 2.2, tile: 2.0, cobble: 2.6, dirt: 2.4, grass: 1.6, cloth: 0 };
function reliefCanvas(cv, k) {
  const n = cv.width, src = cv.getContext("2d").getImageData(0, 0, n, n).data, h = new Float32Array(n * n), h2 = new Float32Array(n * n), m = n - 1;
  for (let i = 0; i < n * n; i++) h[i] = (src[i * 4] + src[i * 4 + 1] + src[i * 4 + 2]) / 765;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h2[y * n + x] = (h[y * n + x] * 2 + h[y * n + ((x + 1) & m)] + h[y * n + ((x - 1) & m)] + h[((y + 1) & m) * n + x] + h[((y - 1) & m) * n + x]) / 6;
  const c = canvas(n), g = c.getContext("2d"), d = g.createImageData(n, n), p = d.data, s = k * n / 256;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (h2[y * n + ((x - 1) & m)] - h2[y * n + ((x + 1) & m)]) * s, dy = (h2[((y + 1) & m) * n + x] - h2[((y - 1) & m) * n + x]) * s, q = 1 / Math.sqrt(dx * dx + dy * dy + 1), j = (y * n + x) * 4;
    p[j] = (dx * q * 0.5 + 0.5) * 255; p[j + 1] = (dy * q * 0.5 + 0.5) * 255; p[j + 2] = (q * 0.5 + 0.5) * 255; p[j + 3] = 255;
  }
  g.putImageData(d, 0, 0); return c;
}

// ---------- photographed surfaces (John, 3 Jan 2027: "better ground, walls and sun rays") ----------
// Real stone, timber, plaster, roof and ground from Poly Haven (CC0), pulled back to the tint each Realm's colours were mixed for (assets/tex/build-tex.py).
// PHOTO.on says whether the place being built wears them; anything missing falls back to the painted ones above. Low never loads them.
export const PHOTO = { on: false, im: {}, house: null, p: null, realms: { ember: 1, stone: 1, march: 1 } };
const PHOTO_SIZE = { stone: 2.4, ashlar: 3, brick: 2.4, plaster: 3, planks: 1.8, beam: 1.3, thatch: 2, slate: 2.6, tile: 3, cobble: 3, dirt: 3, grass: 3.5 };
export function loadPhoto(ms) {
  if (!PHOTO.p) { const one = (f) => new Promise((ok) => { const i = new Image(); i.onload = () => { PHOTO.im[f] = i; ok(); }; i.onerror = () => ok(); i.src = new URL("./assets/tex/" + f + ".webp", import.meta.url).href; }), L = ["house"]; for (const k in PHOTO_SIZE) L.push(k, k + "_n"); PHOTO.p = Promise.all(L.map(one)).then(() => { PHOTO.done = 1; }); }
  return Promise.race([PHOTO.p, new Promise((r) => setTimeout(r, ms || 9000))]);
}
// the house models' five surfaces (roof, rough stone, timber, plaster, bare rock) as one layered texture: r light, g and b the relief
export function houseTex() {
  const i = PHOTO.im.house; if (PHOTO.house || !i) return PHOTO.house; const N = 512, L = 5, d = new Uint8Array(N * N * L * 4), c = document.createElement("canvas"); c.width = N * 3; c.height = N; const x = c.getContext("2d", { willReadFrequently: true });
  for (let l = 0; l < L; l++) { x.drawImage(i, 0, l * N, N * 3, N, 0, 0, N * 3, N); const s = x.getImageData(0, 0, N * 3, N).data; for (let y = 0; y < N; y++) for (let q = 0; q < N; q++) { const o = (l * N * N + (N - 1 - y) * N + q) * 4, a = (y * N * 3 + q) * 4; d[o] = s[a]; d[o + 1] = s[a + N * 4]; d[o + 2] = s[a + N * 8]; d[o + 3] = 255; } }
  const t = new THREE.DataArrayTexture(d, N, N, L); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; c.width = c.height = 1; return (PHOTO.house = t);
}

export function makeArt(track, quality) {
  const N = quality === "low" ? 256 : 512, cache = {}, ph = quality !== "low" && PHOTO.on;
  function photo(name, srgb) {
    const i = ph && PHOTO.im[name]; if (!i) return null; const t = track(new THREE.Texture(i)); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = srgb ? 8 : 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function gainOf(im) { const c = canvas(64), x = c.getContext("2d"); x.drawImage(im, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += Math.pow((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255, 2.2); return Math.min(2.6, 0.95 / Math.max(0.05, sum / 4096)); }
  function tex(name) {
    if (cache[name]) return cache[name];
    { const t = photo(name, true); if (t) { t.userData.gain = gainOf(t.image); t.userData.size = PHOTO_SIZE[name]; t.userData.photo = true; return (cache[name] = t); } }
    const [size, mk] = MAKERS[name];
    const cv = mk(name === "cloth" ? 128 : N);
    const t = track(new THREE.CanvasTexture(cv));
    // average brightness in linear light, so materials can undo the darkening and keep the Realm colours true
    { const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let sum = 0, n = 0; for (let i = 0; i < d.length; i += 64) { const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; sum += Math.pow(l, 2.2); n++; } t.userData.gain = Math.min(2.6, 0.95 / Math.max(0.05, sum / n)); }
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = quality === "low" ? 2 : 8;
    t.userData.size = size; cache[name] = t; return t;
  }
  const nrm = {};
  function normal(name) {
    if (quality === "low" || !RELIEF[name]) return null; if (nrm[name]) return nrm[name];
    if (ph && PHOTO.im[name]) { const t = photo(name + "_n"); if (t) return (nrm[name] = t); }
    const src = tex(name), t = track(new THREE.CanvasTexture(reliefCanvas(src.image, RELIEF[name])));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return (nrm[name] = t);
  }
  const mats = {};
  // a vertex-coloured, textured material; UVs are in metres so one tile covers `size` metres
  function mat(name, o) {
    const key = name + JSON.stringify(o || {});
    if (mats[key]) return mats[key];
    const m = track(new THREE.MeshStandardMaterial(Object.assign({ map: tex(name), vertexColors: true, roughness: 0.92, metalness: 0 }, normal(name) ? { normalMap: normal(name) } : {}, o || {})));
    m.defines = { VH_MACRO: "" };
    m.color.setScalar(tex(name).userData.gain); m.userData.size = tex(name).userData.size; m.userData.wood = name === "planks" || name === "beam"; mats[key] = m; return m;
  }
  return { tex, mat, normal };
}

// ---------- ground: two textures blended by noise and a per-vertex aBlend (paths, yards), with optional puddles ----------
// c (optional): a third texture for paved ground, mixed over b by a per-vertex aCob (town streets on the open world)
// puddles: 0 none, 1 the odd puddle on paths and yards, "rain" many, "ice" frozen ones. They write how much they mirror into the
// frame's alpha, and High's reflection pass (post.js) fills them in.
export function groundMat(art, a, b, puddles, c, snow) {
  const tA = art.tex(a), tB = art.tex(b);
  const nA = art.normal(a), nB = art.normal(b), rel = !!(nA && nB);
  const m = new THREE.MeshStandardMaterial(Object.assign({ map: tA, vertexColors: true, roughness: 1, metalness: 0 }, rel ? { normalMap: nA } : {}));
  const ph = !!(tA.userData.photo && tB.userData.photo);
  m.defines = { VH_MACRO: "", VH_GROUND: "" }; if (snow) m.defines.VH_SNOW = ""; if (ph) { m.defines.VH_PHOTO = ""; if (b === "cobble") m.defines.VH_COBB = ""; }
  m.color.setScalar(tA.userData.gain); if (rel) m.normalScale.setScalar(ph ? 0.8 : 1.35);
  const pk = puddles === "ice" ? new THREE.Vector3(0.86, 0.5, 1) : puddles === "rain" ? new THREE.Vector3(1, 0.7, 0) : new THREE.Vector3(puddles ? 1 : 0, 0.8, 0);
  const tC = c ? art.tex(c) : null;
  m.onBeforeCompile = (sh) => {
    if (tC) { sh.uniforms.mapC = { value: tC }; sh.uniforms.gainC = { value: tC.userData.gain / tA.userData.gain }; }
    sh.uniforms.mapB = { value: tB }; if (rel) sh.uniforms.normB = { value: nB }; sh.uniforms.gainB = { value: tB.userData.gain / tA.userData.gain }; sh.uniforms.pud = { value: pk }; sh.uniforms.vhWX = VH_WX;
    sh.vertexShader = "attribute float aBlend;\nvarying float vBlend, vFlat;\n" + sh.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\n  vBlend = aBlend; vFlat = normal.y;");
    sh.fragmentShader = (rel ? "uniform sampler2D normB;\n" : "") + "uniform sampler2D mapB;\nuniform float gainB; uniform vec3 pud, vhWX; float pd = 0.0;\nvarying float vBlend, vFlat;\n#define gn vhN\n" + sh.fragmentShader
      .replace("#include <map_fragment>", `
  vec4 gA = texture2D(map, vMapUv); vec4 gB = texture2D(mapB, vMapUv * 0.83 + 0.37) * gainB;
  float gnz = gn(vMapUv * 0.8) * 0.6 + gn(vMapUv * 3.3) * 0.4;
  float gk = clamp(smoothstep(0.5, 0.78, gnz) * 0.75 + vBlend, 0.0, 1.0);
  #ifdef VH_PHOTO
  { vec2 u2 = mat2(0.79, 0.61, -0.61, 0.79) * vMapUv * 0.43; float k2 = smoothstep(0.3, 0.7, gn(vMapUv * 0.37 + 5.1)); gA = mix(gA, texture2D(map, u2 + 0.21), k2 * 0.62); // a second, turned print of the same ground, so no tile repeats to the horizon
    float la = dot(gA.rgb, vec3(0.33)), lb = dot(gB.rgb, vec3(0.33)); gk = clamp(smoothstep(0.0, 1.0, (gk - 0.5) * 2.1 + 0.5 + (lb - la) * 1.5 * (1.0 - abs(gk * 2.0 - 1.0))), 0.0, 1.0); } // pebbles and cobbles stand proud of the grass where they meet
  #endif
  vec4 sampledDiffuseColor = mix(gA, gB, gk);
  #ifdef VH_PHOTO
  { float dn = exp(-length(vViewPosition) * 0.22);
  #ifdef VH_COBB
    dn *= 1.0 - gk;
  #endif
    /*cob*/ if (dn > 0.05) { vec2 u5 = vMapUv * 5.7 + 0.13; float dt = mix(dot(texture2D(map, u5).rgb, vec3(0.33)), dot(texture2D(mapB, u5).rgb, vec3(0.33)) * gainB, gk) * diffuse.r / 0.95; sampledDiffuseColor.rgb *= mix(1.0, clamp(dt, 0.4, 1.7), 0.5 * dn); } } // grit and blades at your feet
  #endif
  diffuseColor *= sampledDiffuseColor;
  float pw = max(pud.x, vhWX.x), py = pud.y - 0.2 * vhWX.x * (1.0 - pud.z); pd = pw * smoothstep(py + 0.02, py + 0.2, gn(vMapUv * 1.1 + 7.3) * 0.8 + gn(vMapUv * 3.1) * 0.14 + gn(vMapUv * 9.7) * 0.06) * clamp(gk * 1.5, 0.0, 1.0) * smoothstep(0.975, 0.995, vFlat); // water never lies on a slope
  diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - pd * 0.5), vec3(0.34, 0.5, 0.62), pd * pud.z * 0.75);
  diffuseColor.rgb *= 1.0 - 0.3 * vhWX.x * (1.0 - pud.z);
  if (vhWX.y > 0.01) { float sn = smoothstep(1.0 - vhWX.y, 1.25 - vhWX.y, gn(vMapUv * 0.9 + 2.0) * 0.55 + gn(vMapUv * 4.3) * 0.25 + 0.3 * vFlat) * smoothstep(0.7, 0.92, vFlat); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.79, 0.86), sn * 0.9); pd *= 1.0 - sn; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor * (1.0 - 0.45 * vhWX.x), 0.12, pd);")
      // both layers' relief, eased off in puddles and with distance (where it would only shimmer)
      .replace("#include <normal_fragment_maps>", rel ? "vec3 mapN = mix(texture2D(normalMap, vNormalMapUv).xyz, texture2D(normB, vNormalMapUv * 0.83 + 0.37).xyz, gk) * 2.0 - 1.0;\n  mapN.xy *= normalScale * (1.0 - pd * 0.9) * exp(-length(vViewPosition) * 0.03);\n  { vec3 gT = (viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz, gB = (viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz; gT = normalize(gT - normal * dot(gT, normal)); gB = normalize(gB - normal * dot(gB, normal)); normal = normalize(gT * mapN.x + gB * mapN.y + normal * mapN.z); } // the ground lies along the map's own axes; working them out from neighbouring pixels ran out of decimal places far from the corner and drew a net" : "#include <normal_fragment_maps>")
      .replace("#include <opaque_fragment>", "#ifdef USE_FOG\n  if (pd > 0.01) { float pf = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); outgoingLight = mix(outgoingLight, fogColor * mix(0.72, 1.05, pud.z), pd * mix(0.05 + 0.36 * pf * pf * pf, 0.1 + 0.6 * pf * pf * pf, pud.z)); }\n#endif\n#include <opaque_fragment>")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n  gl_FragColor.a = 1.0 - pd * 0.8;");
  };
  if (tC) { const f0 = m.onBeforeCompile; m.onBeforeCompile = (sh) => { f0(sh);
    sh.vertexShader = "attribute float aCob;\nvarying float vCob;\n" + sh.vertexShader.replace("  vBlend = aBlend;", "  vBlend = aBlend; vCob = aCob;");
    sh.fragmentShader = "uniform sampler2D mapC;\nuniform float gainC;\nvarying float vCob;\n" + sh.fragmentShader.replace("/*cob*/", "dn *= 1.0 - gk * vCob;").replace("  float gnz =", "  gB = mix(gB, texture2D(mapC, vMapUv * 0.83 + 0.37) * gainC, vCob);\n  float gnz ="); }; }
  m.customProgramCacheKey = () => "vh-ground-" + (tC ? "c" : "") + (puddles ? 1 : 0) + (rel ? "n" : "") + (ph ? "p" + (b === "cobble" ? "c" : "") : "");
  return m;
}

// ---------- film grain (a small noise tile the CSS shifts every frame or so) ----------
let GRAIN = null;
export function grainURL() {
  if (GRAIN) return GRAIN;
  const c = canvas(128), x = c.getContext("2d"), d = x.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); GRAIN = c.toDataURL("image/png"); return GRAIN;
}

// ---------- merged geometry with world-scale UVs ----------
const UNIT = {};
function unitGeo(kind) {
  if (UNIT[kind]) return UNIT[kind];
  let g;
  if (kind === "box") g = new THREE.BoxGeometry(1, 1, 1);
  else if (kind === "cyl") g = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
  else if (kind === "cyl6") g = new THREE.CylinderGeometry(0.5, 0.5, 1, 6);
  else if (kind === "cyl24") g = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
  else if (kind === "sph") g = new THREE.SphereGeometry(0.5, 12, 8);
  else if (kind === "cone") g = new THREE.ConeGeometry(0.5, 1, 10);
  else if (kind === "taper") g = new THREE.CylinderGeometry(0.34, 0.5, 1, 8);
  else if (kind === "prism") { // x in [-0.5, 0.5], y in [0, 1], ridge along z
    const v = [-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, -0.5, 0, -0.5, 0, 1, -0.5, 0.5, 0, -0.5];
    const idx = [0, 1, 2, 5, 3, 4, 3, 0, 2, 3, 2, 4, 1, 5, 4, 1, 4, 2, 3, 5, 1, 3, 1, 0];
    g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx);
  }
  g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals();
  UNIT[kind] = g; return g;
}
// ---------- what you can walk into: worked out from what is drawn ----------
// Anything that stands between your knee and your chest stops you: fences, tables, barrels, posts, crates, carts. Merge and Batch hand every
// piece over as it's built; a place collects them while HARD.on is set (area3d.js), and the sim asks it before each step you take.
export const HARD = { on: null };
export function hardMap() {
  const C = 2, cells = new Map(), refs = new WeakMap(), refOf = (g) => { let q = refs.get(g); if (!q) refs.set(g, (q = new WeakRef(g))); return q; }, me = { n: 0, lanes: [], // held loosely, so a town you've left can be let go
    tidy() { for (const [k, L] of cells) { const q = L.filter((e) => e.ref.deref()); if (!q.length) cells.delete(k); else if (q.length < L.length) cells.set(k, q); } },
    add(grp, x, z, hw, hd, ry, top, up) { const c = Math.cos(ry || 0), s = Math.sin(ry || 0), ex = Math.abs(c) * hw + Math.abs(s) * hd + 0.3, ez = Math.abs(s) * hw + Math.abs(c) * hd + 0.3, e = { ref: refOf(grp), x, z, hw, hd, c, s, top: top || 1, up: up || 0 }; me.n++; for (let i = Math.floor((x - ex) / C); i <= Math.floor((x + ex) / C); i++) for (let j = Math.floor((z - ez) / C); j <= Math.floor((z + ez) / C); j++) { const k = i * 65536 + j; let L = cells.get(k); if (!L) cells.set(k, (L = [])); L.push(e); } },
    hit(x, z, r) { for (const q of me.lanes) if (Math.abs(x - q[0]) < 1.05 && z > q[1] - 0.8 && z < q[1] + 5.5) return false; const L = cells.get(Math.floor(x / C) * 65536 + Math.floor(z / C)); if (!L) return false; for (let i = L.length - 1; i >= 0; i--) { const e = L[i], g = e.ref.deref(); if (!g || (!g.parent && !g.isScene)) { L.splice(i, 1); continue; } if (e.up || g.visible === false) continue; const dx = x - e.x - g.position.x, dz = z - e.z - g.position.z, a = Math.abs(dx * e.c - dz * e.s) - e.hw, b = Math.abs(dx * e.s + dz * e.c) - e.hd; if (a < r && b < r && (a <= 0 || b <= 0 || a * a + b * b < r * r)) return true; } return false; },
    // how high the widest thing here stands: the camera comes in closer rather than look at the back of a stack of crates
    tall(x, z) { const L = cells.get(Math.floor(x / C) * 65536 + Math.floor(z / C)); let h = 0; if (L) for (const e of L) { if (e.top <= h || Math.max(e.hw, e.hd) < 0.32) continue; const g = e.ref.deref(); if (!g || g.visible === false || (!g.parent && !g.isScene)) continue; const dx = x - e.x - g.position.x, dz = z - e.z - g.position.z; if (Math.abs(dx * e.c - dz * e.s) - e.hw < 0.3 && Math.abs(dx * e.s + dz * e.c) - e.hd < 0.3) h = e.top; } return h; },
    // bot, top: metres above the ground it stands on
    offer(grp, x, z, hw, hd, ry, bot, top) { if (bot > 1 && bot < 2.6 && top > 1.4 && Math.max(hw, hd) > 0.35 && Math.max(hw, hd) < 4) me.add(grp, x, z, hw, hd, ry, top, 1); if (bot > 1 || top < 0.38 || (hw < 0.03 && hd < 0.03) || Math.max(hw, hd) > 60) return; me.add(grp, x, z, hw, hd, ry, top); } };
  return me;
}
export class Merge {
  constructor() { this.groups = new Map(); }
  offer9(x, y, z, rx, rz, h) { if (HARD.on) { const b0 = y - (this.base || 0); (this.hard = this.hard || []).push([x, z, rx * 0.8, rz * 0.8, 0, b0, b0 + h]); } } // a heap: hay, rock, a sack
  // kind: unit shape; m: material from art.mat (or any material with userData.size); position, size, yaw, extra x tilt, colour
  add(kind, m, x, y, z, sx, sy, sz, ry, col, rx, opts) {
    const g = unitGeo(kind).clone();
    g.scale(sx, sy, sz);
    // box-projected UVs from scaled local coordinates, so texture density matches across sizes
    const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count, uv = new Float32Array(n * 2), ts = (m.userData && m.userData.size) || 2, wood = m.userData && m.userData.wood && !(opts && opts.slope), ou = (opts && opts.u) || (wood ? hash2(Math.round(x * 9), Math.round(z * 9), 3) : 0), ov = (opts && opts.v) || (wood ? hash2(Math.round(x * 9), Math.round(y * 9 + z * 5), 4) : 0);
    for (let i = 0; i < n; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i), ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
      let u, v;
      if (wood) { // grain runs the long way of the timber; wide boarded walls keep upright boards
        const A9 = ay >= ax && ay >= az ? [px, pz, sx, sz] : ax >= az ? [pz, py, sz, sy] : [px, py, sx, sy], sw = A9[2] > A9[3] * 1.3 && (A9[3] < 0.75 || kind !== "box"); u = sw ? A9[1] : A9[0]; v = sw ? A9[0] : A9[1];
      } else if (opts && opts.slope) { u = px; v = -pz; } // roofs: rows run along the eave
      else if (ay >= ax && ay >= az) { u = px; v = pz; } else if (ax >= az) { u = pz; v = py; } else { u = px; v = py; }
      uv[i * 2] = u / ts + ou; uv[i * 2 + 1] = v / ts + ov;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    if (rx) g.rotateX(rx);
    if (opts && opts.rz) g.rotateZ(opts.rz);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const c = new THREE.Color(col === undefined || col === null ? 0xffffff : col), ca = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b; }
    g.setAttribute("color", new THREE.BufferAttribute(ca, 3));
    if (HARD.on && !m.transparent && !rx && !(opts && (opts.slope || opts.soft || opts.rz)) && kind !== "cone") { const rd = kind === "cyl" || kind === "cyl6" || kind === "cyl24" || kind === "taper" || kind === "sph" ? 0.42 : 0.5, b0 = y - (this.base || 0) - sy / 2 * (kind === "prism" ? 0 : 1); (this.hard = this.hard || []).push([x, z, sx * rd, sz * rd, ry || 0, b0, b0 + sy]); }
    const key = m.uuid + ((opts && opts.noShadow) ? "|ns" : "");
    if (!this.groups.has(key)) this.groups.set(key, { m, list: [], ns: opts && opts.noShadow });
    this.groups.get(key).list.push(g);
  }
  box(m, x, y, z, sx, sy, sz, ry, col, opts) { this.add("box", m, x, y, z, sx, sy, sz, ry, col, 0, opts); }
  build(scene, track) {
    if (HARD.on && this.hard) for (const q of this.hard) HARD.on.offer(scene, q[0], q[1], q[2], q[3], q[4], q[5], q[6]); this.hard = null;
    for (const gr of this.groups.values()) {
      const merged = mergeGeometries(gr.list, false); gr.list.forEach((g) => g.dispose());
      if (!merged) continue;
      if (track) track(merged);
      const mesh = new THREE.Mesh(merged, gr.m); mesh.castShadow = !gr.ns; mesh.receiveShadow = true; scene.add(mesh);
    }
    this.groups.clear();
  }
}

// ---------- sky: gradient, sun glow and drifting cloud, drawn behind everything ----------
export function paintedSky(top, horizon, sunDir, sunCol, voidAmt, voidCol, cloudAmt) {
  const geo = new THREE.SphereGeometry(330, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { vhNT: { value: NOISE }, top: { value: new THREE.Color(top) }, hor: { value: new THREE.Color(horizon) }, sunD: { value: sunDir.clone().normalize() }, sunC: { value: new THREE.Color(sunCol) }, vAmt: { value: voidAmt || 0 }, vCol: { value: new THREE.Color(voidCol) }, t: { value: 0 }, cAmt: { value: cloudAmt == null ? 0.6 : cloudAmt }, mK: { value: 0 }, mPh: { value: new THREE.Vector2(0, 1) }, wht: { value: 1 }, starA: { value: 0 }, dsk: { value: 0 }, dsD: { value: new THREE.Vector2(1, 0) } },
    vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `
      uniform highp sampler2D vhNT; uniform vec3 top, hor, sunC, vCol, sunD; uniform float vAmt, t, cAmt, mK, wht, starA; uniform vec2 mPh, dsD; uniform float dsk; varying vec3 vD;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = p - i; return texture2D(vhNT, (mod(i, 256.0) + f*f*(3.0-2.0*f) + 0.5) / 256.0).r; }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += n(p) * a; p *= 2.03; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vD); float y = d.y;
        vec3 c = mix(hor, top, smoothstep(-0.02, 0.55, y));
        c = mix(c, hor * 0.8, smoothstep(0.0, -0.25, y));
        float sd = max(dot(d, sunD), 0.0);
        c = mix(c, hor * 1.12 + sunC * 0.06, smoothstep(0.22, 0.0, abs(y)) * 0.55);
        // sunrise and sunset: gold on the horizon where the sun is, going up through crimson to violet, and a soft rose band on the far side
        float tw = dot(normalize(d.xz + 1e-4), dsD) * 0.5 + 0.5, dk = dsk * (1.0 - 0.75 * smoothstep(0.75, 1.0, cAmt)); tw *= tw;
        if (dk > 0.0) { float yy = max(y, 0.0); vec3 ds = mix(mix(vec3(0.22, 0.09, 0.13), vec3(0.62, 0.16, 0.022), tw), mix(vec3(0.12, 0.075, 0.17), vec3(0.3, 0.05, 0.06), tw), smoothstep(0.03, 0.3, yy)); ds = mix(ds, mix(vec3(0.025, 0.035, 0.1), vec3(0.06, 0.03, 0.11), tw), smoothstep(0.22, 0.75, yy)); c = mix(c, ds, dk * 0.92); }
        if (starA > 0.0 && y > 0.0) { // stars, thinned near the horizon and drowned round the moon
          vec2 g = d.xz / (y + 0.4) * 46.0, i = floor(g), f = fract(g) - 0.5; float r = h(i); if (r > 0.9) { vec2 q = f - (vec2(h(i + 3.1), h(i + 7.7)) - 0.5) * 0.7; float b = (r - 0.9) * 10.0; c += mix(vec3(1.0, 0.86, 0.72), vec3(0.78, 0.88, 1.0), h(i + 1.3)) * smoothstep(0.1 + b * 0.07, 0.0, length(q)) * (0.25 + b * b * 0.9) * (0.8 + 0.2 * sin(t * (1.0 + r * 3.0) + r * 90.0)) * starA * smoothstep(0.02, 0.3, y) * (1.0 - pow(sd, 24.0) * mK); }
        }
        if (mK < 0.5) c += sunC * mix(vec3(1.0), vec3(1.0, 0.42, 0.12), dk) * (pow(sd, 6.0) * 0.2 * (1.0 - dk * 0.5) + pow(sd, 90.0) * 0.6 + smoothstep(0.9993, 0.9997, sd) * 1.2);
        else { c += sunC * (pow(sd, 14.0) * 0.05 + pow(sd, 260.0) * 0.2);
          vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), sunD)), upv = cross(sunD, rt); vec2 p = vec2(dot(d, rt), dot(d, upv)) / 0.04; float r = length(p);
          if (sd > 0.9 && r < 1.0) { float nzz = sqrt(1.0 - r * r), lit = smoothstep(-0.04, 0.2, p.x * mPh.x + nzz * mPh.y), sea = 0.72 + 0.34 * smoothstep(0.35, 0.65, n(p * 1.7 + 9.0) * 0.65 + n(p * 5.1 + 2.0) * 0.35); c = mix(c, c * 0.8 + sunC * (lit * sea * 1.25 + 0.02), smoothstep(1.0, 0.94, r)); } }
        if (y > 0.0) {
          // clouds with depth (their noise is turned and bent, so its grid never shows as a straight edge up the sky): seven thin slices through a slab of cloud, dark underneath, lit on the sun's side and on top
          vec2 bp = d.xz / (y + 0.17); bp += (vec2(n(bp * 0.9 + 11.3), n(bp * 0.9 + 27.1)) - 0.5) * 0.85; bp = mat2(0.81, 0.58, -0.58, 0.81) * bp; vec2 wd = vec2(t * 0.012, t * 0.004), sx = mat2(0.81, 0.58, -0.58, 0.81) * normalize(sunD.xz + 1e-3) * 0.3; float tr = 1.0, th = 0.66 - cAmt * 0.27, jt = 0.5 + (h(gl_FragCoord.xy * 0.37) - 0.5) * 0.4; vec3 acc = vec3(0.0);
          for (int i = 0; i < 7; i++) {
            float hh = (float(i) + jt) / 7.0; vec2 q = bp * (1.45 + hh * 0.5) + wd; float dn = n(q) * 0.56 + n(mat2(0.77, 0.64, -0.64, 0.77) * q * 2.6 + 3.1) * 0.27 + n(mat2(0.3, 0.954, -0.954, 0.3) * q * 6.3 + 1.7) * 0.17, pr = (hh - 0.32) * (hh - 0.32) * 0.75;
            float a = smoothstep(th, th + 0.24, dn - pr); if (a < 0.01) continue; a *= 0.42;
            float ls = clamp((dn - n(q + sx) * 0.62 - 0.17) * 2.2 + 0.4, 0.0, 1.0);
            vec3 cc = mix(hor * 0.62, mix(hor * 1.2, vec3(1.05) * wht, 0.34), clamp(hh * 0.65 + ls * 0.55, 0.0, 1.0)) + sunC * (ls * 0.07 + pow(sd, 5.0) * 0.28 + pow(sd, 18.0) * tr * 0.5) * (1.0 - mK * 0.55);
            if (dk > 0.0) cc = mix(cc, mix(mix(vec3(0.07, 0.04, 0.085), vec3(0.12, 0.03, 0.05), tw), mix(vec3(0.27, 0.11, 0.14), vec3(0.95, 0.26, 0.05), tw), clamp(ls * 0.75 + (1.0 - hh) * 0.35, 0.0, 1.0)), dk * 0.92);
            acc += cc * a * tr; tr *= 1.0 - a; if (tr < 0.06) break;
          }
          float ck = (1.0 - tr) * smoothstep(0.0, 0.2, y); if (ck > 0.0) c = mix(c, acc / max(1.0 - tr, 1e-3) * (0.42 + 0.58 * wht), ck * 0.92);
        }
        if (vAmt > 0.0) c = mix(c, vCol, vAmt * 0.55 * smoothstep(0.35, 0.0, abs(y - 0.06)) * smoothstep(0.1, -0.9, d.z));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const s = new THREE.Mesh(geo, m); s.renderOrder = -1; s.frustumCulled = false;
  s.userData.tick = (dt, cx, cz) => { m.uniforms.t.value += dt; s.position.set(cx, 0, cz); };
  return s;
}

// ---------- image-based light from the painted sky (High only): the dome, prefiltered into an environment map ----------
// No HDRI download: the sky that is already drawn (with its time of day and sun) is prefiltered (PMREM) and given to the
// people and horses (materials flagged userData.vhEnv), so armour, blades and cloth pick up the sky's colour. Not set as
// scene.environment: sampling it on every surface (ground, walls, trees) cost High about half its frame rate in testing.
export function skyEnv(renderer, sky) {
  const pm = new THREE.PMREMGenerator(renderer), sc = new THREE.Scene(), m = new THREE.Mesh(sky.geometry, sky.material);
  m.frustumCulled = false; sc.add(m);
  const rt = pm.fromScene(sc, 0.035, 1, 1000); pm.dispose(); return rt;
}
// attach (and keep up to date) the sky environment on a stage; people spawned later are picked up every couple of seconds
export function useSkyEnv(st, scene, sky) {
  let rt = null, on = false, iv = 0; const h0 = { k: 1 };
  const apply = () => { const tex = on && rt ? rt.texture : null; scene.traverse((o) => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) if (m.userData && m.userData.vhEnv && m.envMap !== tex) { m.envMap = tex; m.envMapIntensity = 0.7; m.needsUpdate = true; } }); };
  const build = () => { try { const n = skyEnv(st.renderer, sky); if (rt) rt.dispose(); rt = n; apply(); } catch (e) { rt = null; } };
  const set = (q) => { const want = q === "high"; if (want === on) return; on = want; if (on && !rt) build(); apply(); };
  if (window.__vhNoEnv) return { k: h0, refresh() {}, dispose() {} };
  set(st.gfx); st.onGfx.push(set); iv = setInterval(() => { if (on) apply(); }, 2000);
  return { k: h0, refresh() { if (on) build(); }, dispose() { clearInterval(iv); if (rt) rt.dispose(); rt = null; } };
}

// ---------- painted horizon: the Realm's 2D poster art as a faint, distant band behind the 3D world ----------
// The upper part of each poster (sky and far silhouettes) is wrapped around a ring inside the sky dome, mirrored so the
// seams never show, blended into the fog colour and faded out at the top and bottom. Loaded lazily, one small webp per scene.
const BACKDROP = { ember: 1, stone: 1, storm: 1, light: 1, frost: 1, spirit: 1, shadow: 1, metal: 1, march: 1 };
export function backdropURL(realm) { return new URL("./assets/backdrops/" + (BACKDROP[realm] ? realm : "march") + ".webp", import.meta.url).href; }
export function horizonBand(realm, fogCol, track, opts) {
  opts = opts || {};
  const R = opts.r || 300, Hh = opts.h || 120, reps = opts.reps || 6;
  const geo = track(new THREE.CylinderGeometry(R, R, Hh, 64, 1, true));
  const uni = { map: { value: null }, fogC: { value: new THREE.Color(fogCol) }, amt: { value: opts.amt || 0.5 }, reps: { value: reps }, ready: { value: 0 } };
  const m = track(new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: uni,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform sampler2D map; uniform vec3 fogC; uniform float amt, reps, ready; varying vec2 vUv;
      void main(){
        float u = vUv.x * reps; u = abs(mod(u, 2.0) - 1.0);           // mirrored repeat
        vec3 c = texture2D(map, vec2(u, 0.42 + vUv.y * 0.56)).rgb;     // the poster's upper part: sky and far shapes
        c = mix(fogC, c, 0.55);
        float a = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y)) * amt * ready;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = -0.5; mesh.frustumCulled = false; mesh.position.y = Hh / 2 - 14;
  new THREE.TextureLoader().load(backdropURL(realm), (t) => { t.colorSpace = THREE.SRGBColorSpace; track(t); uni.map.value = t; uni.ready.value = 1; }, undefined, () => {});
  mesh.userData.tick = (cx, cz) => { mesh.position.x = cx; mesh.position.z = cz; };
  return mesh;
}

// the loading card shows the Realm's painted poster (one small webp, loaded only now)
export function loadArt(st, realm) { try { const l = st.$(".v3-load"); l.style.backgroundImage = "linear-gradient(rgba(11,9,7,.35),rgba(11,9,7,.82)),url(" + backdropURL(realm) + ")"; l.style.backgroundSize = "cover"; l.style.backgroundPosition = "center"; l.style.alignItems = "end"; l.style.paddingBottom = "12vh"; l.style.textShadow = "0 2px 8px #000"; } catch (e) {} }

// ---------- grass: real blades, a small sheaf per instance ----------
// Every blade is a bent, tapering strip (no cards, so nothing looks like a star or a paper cut-out). Roots are dark and tips
// catch the light. The wind is one rolling wave over the whole field, so gusts can be seen crossing the ground.
export const GUST = "float vhGust(vec2 p){ vec2 d = vec2(0.83, 0.56); float a = dot(p, d); return 0.5 + 0.5 * sin(a * 0.16 - vhT * 1.5 + 1.7 * sin(dot(p, vec2(-d.y, d.x)) * 0.07 + vhT * 0.13)); }\n";
function tuft(track, tint, N) {
  N = N || 11; const pos = [], nor = [], col = [], idx = [], R = (i, k) => hash2(i, k, 301);
  for (let i = 0; i < N; i++) {
    const an = R(i, 1) * 6.283, rr = Math.sqrt(R(i, 2)) * 0.95, bx = Math.cos(an) * rr, bz = Math.sin(an) * rr, fc = R(i, 3) * 6.283, fx = Math.cos(fc), fz = Math.sin(fc), h = 0.6 + R(i, 4) * 0.5, w = 0.02 + R(i, 5) * 0.014, ln = 0.12 + R(i, 6) * 0.36, l = 0.82 + R(i, 7) * 0.36, b0 = pos.length / 3;
    for (const [t, ww] of [[0, 1], [0.55, 0.72], [1, 0]]) { // width runs across (fz, -fx); the blade leans towards (fx, fz)
      const cx = bx + fx * ln * t * t, cz = bz + fz * ln * t * t, y = h * t * (1 - ln * 0.25 * t), k = (0.3 + 0.78 * t) * l;
      for (const sd of ww ? [-1, 1] : [0]) { pos.push(cx + fz * w * ww * sd, y, cz - fx * w * ww * sd); nor.push(fx * 0.25, 1, fz * 0.25); col.push(k * (1 + 0.12 * t), k, k * (0.92 - 0.12 * t)); }
    }
    idx.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2, b0 + 2, b0 + 3, b0 + 4);
  }
  const geo = track(new THREE.BufferGeometry()); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeBoundingSphere();
  const m = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: tint, side: THREE.DoubleSide })); m.defines = { VH_LEAF: "" };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.vhT = VH_TIME; sh.uniforms.vhWX = VH_WX;
    sh.vertexShader = "uniform float vhT; uniform vec3 vhWX;\n" + GUST + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\n  { vec2 wp = instanceMatrix[3].xz; float k = position.y * position.y, gu = vhGust(wp), ph = wp.x * 0.7 + wp.y * 0.45 + position.x * 5.0; vec2 bd = vec2(0.83, 0.56) * (0.08 + gu * gu * 0.5) + vec2(sin(vhT * 3.4 + ph), cos(vhT * 2.9 + ph * 1.3)) * (0.03 + 0.05 * gu); bd *= 1.0 + min(vhWX.z, 9.0) * 0.1; bd = vec2(dot(bd, normalize(instanceMatrix[0].xz)), dot(bd, normalize(instanceMatrix[2].xz))); transformed.xz += bd * k; transformed.y -= dot(bd, bd) * 0.45 * k; }\n#endif");
    // both faces keep the ground's light (three turns the normal over on a back face, which made half of it black)
    sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_begin>", "float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;");
  };
  m.customProgramCacheKey = () => "vh-grass-blade";
  return { geo, m };
}
export function grassField(track, count, place, tint, tint2) {
  if (count <= 0) return null; const { geo, m } = tuft(track, tint);
  const im = new THREE.InstancedMesh(geo, m, count);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), c1 = new THREE.Color(tint), c2 = new THREE.Color(tint2 || tint);
  let n = 0;
  for (let i = 0; i < count * 4 && n < count; i++) {
    const r = place(); if (!r) continue;
    const sc = 0.28 + Math.random() * 0.34;
    p.set(r[0], r[1], r[2]); q.setFromEuler(e.set(0, Math.random() * Math.PI, 0)); s.set(sc * (0.8 + Math.random() * 0.6), sc, sc); m4.compose(p, q, s);
    im.setMatrixAt(n, m4); im.setColorAt(n, col.copy(c1).lerp(c2, Math.random()).multiplyScalar(0.9 + Math.random() * 0.5)); n++;
  }
  im.count = n; m.color.set(0xffffff);
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  im.castShadow = false; im.receiveShadow = true;
  return im;
}

// ---------- grass that follows you over open country: one draw call, a K x K lattice wrapped round the hero ----------
// Each lattice point always grows the same tuft (hashed from where it stands), so nothing shifts as you walk. Tufts shrink
// away towards the rim, so the edge of the carpet never shows. at(x, z) gives the height, or null where nothing grows.
export function grassRing(track, K, gap, at, tint, tint2) {
  const { geo, m } = tuft(track, tint), im = new THREE.InstancedMesh(geo, m, K * K), cen = { value: new THREE.Vector3(0, 0, K * gap * 0.5) }, cellX = new Int32Array(K * K).fill(1e9), cellZ = new Int32Array(K * K).fill(1e9);
  const f0 = m.onBeforeCompile; m.onBeforeCompile = (sh) => { f0(sh); sh.uniforms.vhC = cen; sh.vertexShader = "uniform vec3 vhC;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  transformed *= 1.0 - smoothstep(vhC.z * 0.62, vhC.z * 0.97, distance(instanceMatrix[3].xz, vhC.xy));"); };
  m.customProgramCacheKey = () => "vh-grass-ring2"; m.color.set(0xffffff);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), c1 = new THREE.Color(tint), c2 = new THREE.Color(tint2 || tint);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(K * K * 3), 3); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; let lx = 1e9, lz = 1e9;
  im.userData.hillBaked = 1;
  im.userData.tick = (hx, hz) => {
    cen.value.x = hx; cen.value.y = hz; const cx = Math.round(hx / gap), cz = Math.round(hz / gap); if (Math.abs(cx - lx) < 3 && Math.abs(cz - lz) < 3) return; lx = cx; lz = cz;
    const h = K >> 1; let ch = false;
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
      const X = cx - h + (((i - cx + h) % K) + K) % K, Z = cz - h + (((j - cz + h) % K) + K) % K, n = j * K + i; if (cellX[n] === X && cellZ[n] === Z) continue; cellX[n] = X; cellZ[n] = Z; ch = true;
      const a = hash2(X, Z, 5), b = hash2(X, Z, 9), x = (X + a - 0.5) * gap, z = (Z + b - 0.5) * gap, y = at(x, z, hash2(X, Z, 13));
      if (y === null) { m4.makeScale(0, 0, 0); m4.setPosition(x, -50, z); im.setMatrixAt(n, m4); continue; }
      const sc = 0.24 + Math.pow(hash2(X, Z, 17), 1.6) * 0.36; p.set(x, y - 0.03, z); q.setFromAxisAngle(up, a * 97); s.set(sc * (1.25 + b * 0.6), sc, sc * 1.35); m4.compose(p, q, s); im.setMatrixAt(n, m4);
      im.setColorAt(n, col.copy(c1).lerp(c2, hash2(X, Z, 21)).multiplyScalar(0.92 + b * 0.5));
    }
    if (ch) { im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; }
  };
  return im;
}

// ---------- water: moving ripples, the sky in it, clear shallows, a broken line of foam at the bank ----------
// aShore runs from 0 at the bank to 1 in the deep. The frame's alpha keeps how much of each pixel is water, so High's
// reflection pass knows where to mirror the banks, trees and people. o: { color, sky (the painted sky or null), still, foam }
export function waterMat(track, o) {
  const su = o.sky && o.sky.material.uniforms, dark = new THREE.Color(o.dark || 0x0c0c14), m = track(new THREE.MeshStandardMaterial(Object.assign({ color: o.color, roughness: 0.1, metalness: 0, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }, o.mat || {})));
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { vhT: VH_TIME, wTop: su ? su.top : { value: dark }, wHor: su ? su.hor : { value: dark }, wSw: { value: o.swell || 0 }, wK: { value: new THREE.Vector4(o.still ? 0.12 : 1, o.foam === undefined ? 1 : o.foam, o.still ? 0 : 1, o.clear === undefined ? 1 : o.clear) } });
    sh.vertexShader = "attribute float aShore; varying float vShore; uniform float vhT, wSw;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vShore = aShore; { float k = wSw * smoothstep(0.35, 1.0, aShore); transformed.y += k * (sin(position.x * 0.9 + vhT * 1.1 + sin(position.z * 0.37)) * 0.5 + sin(position.z * 1.25 - vhT * 1.4 + sin(position.x * 0.51) * 1.3) * 0.35 + sin((position.x + position.z) * 2.1 + vhT * 2.1) * 0.15); }");
    sh.fragmentShader = "uniform float vhT, wSw; uniform vec3 wTop, wHor; uniform vec4 wK; varying float vShore;\n" + sh.fragmentShader
      .replace("void main() {", "float wv(vec2 p){ float t = vhT * wK.z; return vhN(p * 0.9 + vec2(t * 0.35, t * 0.2)) * 0.6 + vhN(p * 2.3 - vec2(t * 0.5, -t * 0.32)) * 0.32 + vhN(vec2(p.x + p.y, p.x - p.y) * 3.9 + vec2(-t * 0.8, t * 0.6)) * 0.08; }\nvec3 wN; float wCov;\nvoid main() {")
      .replace("#include <map_fragment>", `
  { float wd = length(vViewPosition), e = 0.06 + wd * 0.006; vec2 p = vVhW.xz; float h0 = wv(p); vec2 g = vec2(wv(p + vec2(e, 0.0)) - h0, wv(p + vec2(0.0, e)) - h0) / e; float sk9 = wSw * smoothstep(0.35, 1.0, vShore), w1 = p.x * 0.9 + vhT * 1.1 + sin(p.y * 0.37), w2 = p.y * 1.25 - vhT * 1.4 + sin(p.x * 0.51) * 1.3;
    wN = normalize(vec3(-g.x * 0.1 * wK.x / (1.0 + wd * 0.03) - sk9 * 0.45 * cos(w1), 1.0, -g.y * 0.1 * wK.x / (1.0 + wd * 0.03) - sk9 * 0.44 * cos(w2)));
    float cap = smoothstep(0.05, 0.1, wSw) * smoothstep(0.62, 0.95, sin(w1) * 0.5 + sin(w2) * 0.35 + h0 * 0.35) * smoothstep(0.45, 0.62, vhN(p * 4.7 + vhT * 0.2));
    float wob = (vhN(p * 0.55 + 7.0) - 0.5) * 0.34 + (vhN(p * 1.7) - 0.5) * 0.18 + (vhN(p * 5.3 + 2.0) - 0.5) * 0.06, dp = clamp(vShore + wob * (1.0 - vShore), 0.0, 1.0);
    wCov = smoothstep(0.12, 0.3, dp) * mix(0.7, 0.96, smoothstep(0.25, 0.9, dp)); if (wK.w < 0.5) wCov = smoothstep(0.1, 0.16, dp);
    diffuseColor.rgb *= mix(1.5, 0.5, smoothstep(0.2, 1.0, dp)) * (0.9 + 0.2 * h0);
    float fl = smoothstep(0.1, 0.17, dp) * (1.0 - smoothstep(0.2, 0.36, dp + 0.05 * sin(vhT * 0.9 + p.x * 0.7 + p.y))) * smoothstep(0.42, 0.62, vhN(p * 5.5 + vec2(vhT * 0.14 * wK.z, 0.0)) * 0.6 + vhN(p * 13.0) * 0.4);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.82, 0.84), max(fl * 0.6, cap * 0.7) * wK.y); wCov = max(wCov, fl * 0.6 * wK.y);
  }`)
      .replace("#include <normal_fragment_maps>", "normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);")
      .replace("#include <opaque_fragment>", `
  { vec3 V = normalize(cameraPosition - vVhW), R = reflect(-V, wN); float F = 0.04 + 0.9 * pow(1.0 - clamp(dot(V, wN), 0.0, 1.0), 4.0); vec3 sk = mix(wHor, wTop, smoothstep(-0.02, 0.55, R.y)); outgoingLight = mix(outgoingLight, sk * 0.72, F); diffuseColor.a = wCov; }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "vh-water"; return m;
}

// ---------- dust, snow and ash kicked up by feet, hooves and wheels ----------
export function footDust(track, tex, col, max) {
  const N = max || 90, P = new Float32Array(N * 3).fill(-999), V = new Float32Array(N * 3), A = new Float32Array(N * 2), L = new Float32Array(N), D = new Float32Array(N).fill(1), S = new Float32Array(N);
  const g = track(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("a", new THREE.BufferAttribute(A, 2));
  const u = { map: { value: tex }, c: { value: new THREE.Color(col) }, k: { value: 400 } }, m = track(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: "attribute vec2 a; varying float v; uniform float k; void main(){ v = a.x; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(a.y * k / max(-p.z, 0.5), 150.0); }",
    fragmentShader: "uniform sampler2D map; uniform vec3 c; varying float v; void main(){ float t = texture2D(map, gl_PointCoord).a * texture2D(map, gl_PointCoord).r; gl_FragColor = vec4(c, t * v); if (gl_FragColor.a < 0.004) discard;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }));
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.userData.hillBaked = 1; let n = 0, live = 0;
  o.userData.emit = (x, y, z, q, sz) => { live = 1; for (let k = 0; k < (q || 2); k++) { const i = n++ % N, j = i * 3; P[j] = x + (Math.random() - 0.5) * 0.35; P[j + 1] = y + 0.06; P[j + 2] = z + (Math.random() - 0.5) * 0.35; V[j] = (Math.random() - 0.5) * 0.7; V[j + 1] = 0.35 + Math.random() * 0.55; V[j + 2] = (Math.random() - 0.5) * 0.7; D[i] = L[i] = 0.7 + Math.random() * 0.6; S[i] = (sz || 1) * (0.32 + Math.random() * 0.25); } };
  o.userData.tick = (dt, light, h) => { if (h) u.k.value = h; if (light) u.c.value.set(col).multiplyScalar(light); if (!live) return; live = 0;
    for (let i = 0; i < N; i++) { if (L[i] <= 0) continue; L[i] -= dt; const j = i * 3; if (L[i] <= 0) { P[j + 1] = -999; A[i * 2] = 0; continue; } live = 1; const f = 1 - L[i] / D[i]; V[j] *= 1 - dt * 1.4; V[j + 1] -= dt * 0.7; V[j + 2] *= 1 - dt * 1.4; P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt; A[i * 2] = Math.min(1, f * 8) * (1 - f) * 0.55; A[i * 2 + 1] = S[i] * (0.7 + f * 2.1); }
    g.attributes.position.needsUpdate = true; g.attributes.a.needsUpdate = true; };
  return o;
}

// ---------- mountains: two ridged ranges on the horizon in place of the old plain cones ----------
// Water has cut them (28 Dec): gullies run down from every ridge, branch and widen towards the foot, with pale scree below.
// Shape and light are baked once into vertex colours: a sunlit and a shaded face, snow where the Realm has it, haze pooled at
// the foot and more of it on the far range. Two draw calls, no texture, and they move with the camera like the sky does.
const PEAK = { ember: [1, 0], stone: [1.35, 0.5], storm: [1.1, 0.25], light: [0.6, 0], frost: [1.4, 1], spirit: [0.8, 0], shadow: [1.1, 0], metal: [0.9, 0], march: [0.8, 0] };
function ridge(x, y, s) { let t = 0, a = 0.55, f = 1; for (let i = 0; i < 5; i++) { const n = 1 - Math.abs(vn(x * f, y * f, s + i * 13, 24 * f) * 2 - 1); t += n * n * a; a *= 0.48; f *= 2; } return t; }
function gully(u, v, s) { // 0 on a spur, 1 in the bed of a gully; the pattern hangs down the slope and splits as it falls
  const wx = u + (vn(u * 2, v * 3, s + 71, 48) - 0.5) * 0.5 + (vn(u * 7, v * 6, s + 72, 168) - 0.5) * 0.12, a = 1 - Math.abs(vn(wx * 6, v * 1.3, s + 73, 144) * 2 - 1), b = 1 - Math.abs(vn(wx * 15, v * 2.1, s + 74, 360) * 2 - 1);
  return Math.min(1, a * a * a * 0.8 + b * b * b * 0.5 * (1.15 - v)); }
export function mountains(track, realm, P, fogCol, sunDir, seed) {
  const grp = new THREE.Group(), [hk, snow] = PEAK[realm] || PEAK.march, fog = new THREE.Color(fogCol), sd = sunDir.clone().normalize(), mats = [];
  for (const [R, H, haze, sx] of [[285, 74, 0.8, 5], [205, 40, 0.58, 0]]) {
    const N = 460, K = 15, pos = [], idx = [], ht = [], gl = [];
    for (let j = 0; j <= K; j++) for (let i = 0; i <= N; i++) {
      const u = i / N * 24, v = j / K, a = i / N * Math.PI * 2, r = R + (v - 0.5) * R * 0.3;
      const big = 0.35 + 0.65 * vn(u / 3, 0.5, seed + sx, 8), h = Math.max(0, ridge(u, v * 3 + sx, seed + sx) - 0.12) * big * Math.sin(Math.min(1, v * 1.25) * Math.PI * 0.5) * H * hk * 1.5;
      const e9 = gully(u, v, seed + sx), hc = Math.max(0, h * (1 - e9 * 0.42 * Math.sin(Math.min(1, v * 1.15) * Math.PI))); pos.push(Math.cos(a) * r, hc - 9, Math.sin(a) * r); ht.push(hc); gl.push(e9);
    }
    for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    let g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("h", new THREE.Float32BufferAttribute(ht, 1)); g.setAttribute("gl", new THREE.Float32BufferAttribute(gl, 1)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals();
    const gg = g.attributes.gl, nr = g.attributes.normal, hh = g.attributes.h, col = new Float32Array(nr.count * 3), rock = new THREE.Color(P.stone).lerp(new THREE.Color(P.ground), 0.35), sun = new THREE.Color(P.sun), c = new THREE.Color(), top = H * hk;
    for (let i = 0; i < nr.count; i++) {
      const up = Math.abs(nr.getY(i)), s = nr.getY(i) < 0 ? -1 : 1, l = Math.max(0, (nr.getX(i) * sd.x + nr.getY(i) * sd.y + nr.getZ(i) * sd.z) * s), e = hh.getX(i) / top;
      c.copy(rock).multiplyScalar(1.12 - gg.getX(i) * 0.42); if (e < 0.3 && gg.getX(i) > 0.45) c.lerp(sun, 0.12); if (snow && e > 0.62 - snow * 0.45 && up > 0.28 + (gg.getX(i) < 0.12 ? 0.12 : 0)) c.setRGB(0.78, 0.83, 0.9);
      const k = 0.3 + l * 1.15; c.r *= k * (0.75 + sun.r * 0.35); c.g *= k * (0.75 + sun.g * 0.35); c.b *= k * (0.8 + sun.b * 0.35);
      const f = Math.min(1, haze + (1 - haze) * Math.pow(Math.max(0, 1 - e * 1.6), 2)); c.lerp(fog, f); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.deleteAttribute("normal"); g.deleteAttribute("h"); g.deleteAttribute("gl"); track(g);
    const m = track(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })), o = new THREE.Mesh(g, m); o.frustumCulled = false; mats.push(m); grp.add(o);
  }
  grp.userData.tick = (x, z) => { grp.position.x = x; grp.position.z = z; };
  grp.userData.tint = (c) => mats.forEach((m) => m.color.copy(c)); // night and dusk
  return grp;
}

// ---------- combat: sparks that fly and fall, and the bright arc a blade leaves ----------
// Looks only. One draw call each; nothing here touches a hit, a roll or the battle's own random stream.
export function bursts(track, tex, max) {
  const N = max || 220, P = new Float32Array(N * 3), C = new Float32Array(N * 3), V = new Float32Array(N * 3), B = new Float32Array(N * 3), L = new Float32Array(N), D = new Float32Array(N); P.fill(-999);
  const g = track(new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("color", new THREE.BufferAttribute(C, 3));
  const m = track(new THREE.PointsMaterial({ size: 0.13, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), pts = new THREE.Points(g, m); pts.frustumCulled = false;
  let n = 0, live = 0; const c = new THREE.Color();
  pts.userData.emit = (x, y, z, col, big) => {
    c.set(col || 0xffc070); const q = big ? 26 : 13, sp = big ? 5.2 : 3.6; live = 1;
    for (let k = 0; k < q; k++) { const i = n++ % N, a = Math.random() * 6.283, u = Math.random(), s = sp * (0.35 + Math.random() * 0.65); P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; V[i * 3] = Math.cos(a) * s * (1 - u * 0.5); V[i * 3 + 1] = u * s * 0.95 + 0.6; V[i * 3 + 2] = Math.sin(a) * s * (1 - u * 0.5); D[i] = L[i] = 0.28 + Math.random() * 0.34; const h = 1.2 + Math.random() * 1.4; B[i * 3] = c.r * h; B[i * 3 + 1] = c.g * h; B[i * 3 + 2] = c.b * h; }
  };
  pts.userData.tick = (dt) => {
    if (!live) return; live = 0;
    for (let i = 0; i < N; i++) { if (L[i] <= 0) continue; L[i] -= dt; const j = i * 3; if (L[i] <= 0) { P[j + 1] = -999; C[j] = C[j + 1] = C[j + 2] = 0; continue; } live = 1; V[j + 1] -= 11 * dt; P[j] += V[j] * dt; P[j + 1] = Math.max(0.03, P[j + 1] + V[j + 1] * dt); P[j + 2] += V[j + 2] * dt; const k = L[i] / D[i]; C[j] = B[j] * k; C[j + 1] = B[j + 1] * k * k; C[j + 2] = B[j + 2] * k * k * k; }
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
  };
  return pts;
}
// sparks struck off steel, and flames. Streaks fly the way the blow went and fall; flames lick upwards and die. One draw call for both.
export function strikeFx(track, max) {
  const N = max || 160, P = new Float32Array(N * 3), V = new Float32Array(N * 3), L = new Float32Array(N), D = new Float32Array(N).fill(1), Z = new Float32Array(N), K = new Uint8Array(N), C = new Float32Array(N * 3);
  const g = track(new THREE.BufferGeometry()), at = (n) => { const a = new THREE.BufferAttribute(new Float32Array(N * 4 * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; }, ap = at(3), av = at(3), ac = at(4), ak = at(2), uv = at(2), ix = [];
  for (let i = 0; i < N; i++) { for (let q = 0; q < 4; q++) { uv.array[(i * 4 + q) * 2] = q & 1 ? 1 : -1; uv.array[(i * 4 + q) * 2 + 1] = q > 1 ? 1 : 0; } const b = i * 4; ix.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  g.setAttribute("position", ap); g.setAttribute("vel", av); g.setAttribute("tint", ac); g.setAttribute("kind", ak); g.setAttribute("uv", uv); g.setIndex(ix);
  const m = track(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec3 vel; attribute vec4 tint; attribute vec2 kind; varying vec2 u; varying vec4 c; varying float f; void main(){ u = uv; c = tint; f = kind.x; vec4 p = modelViewMatrix * vec4(position, 1.0); if (kind.x < 0.5) { vec3 d = (modelViewMatrix * vec4(vel, 0.0)).xyz; vec2 n = normalize(vec2(-d.y, d.x) + 1e-5); p.xyz += d * (uv.y - 1.0) * 0.05; p.xy += n * uv.x * kind.y * (0.25 + 0.75 * uv.y); } else { p.x += uv.x * kind.y * 0.5; p.y += (uv.y - 0.25) * kind.y * 1.5; } gl_Position = projectionMatrix * p; }",
    fragmentShader: "varying vec2 u; varying vec4 c; varying float f; void main(){ if (f < 0.5) { float e = (1.0 - u.x * u.x) * u.y; gl_FragColor = vec4(mix(c.rgb, vec3(1.0, 0.9, 0.66), e * e * 0.7) * e * c.a * 1.5, 1.0); return; } float w = 0.72 * sqrt(max(0.0, u.y)) * (1.0 - u.y) * 2.2, x = u.x + sin(u.y * 7.0 + c.a * 9.0 + f * 3.0) * 0.16 * u.y, e = smoothstep(w, w * 0.25, abs(x)) * smoothstep(0.0, 0.12, u.y); float h = clamp(e * (1.25 - u.y) , 0.0, 1.0); gl_FragColor = vec4(mix(c.rgb, vec3(1.0, 0.72, 0.26), h * h) * e * min(1.0, c.a * 1.8) * 0.62, 1.0); }" }));
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; o.visible = false; let n = 0, live = 0; const c = new THREE.Color();
  const put = (x, y, z, vx, vy, vz, life, size, kind) => { const i = n++ % N, j = i * 3; P[j] = x; P[j + 1] = y; P[j + 2] = z; V[j] = vx; V[j + 1] = vy; V[j + 2] = vz; L[i] = D[i] = life; Z[i] = size; K[i] = kind; C[j] = c.r; C[j + 1] = c.g; C[j + 2] = c.b; live = 1; o.visible = true; };
  const R = Math.random;
  // dx, dz: which way the blow went; k: how hard
  o.userData.sparks = (x, y, z, dx, dz, col, q, k) => { c.set(col || 0xffa640); const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; for (let i = 0; i < q; i++) { const s = (2.5 + R() * 6) * (k || 1), w = (R() - 0.5) * 1.9; put(x, y, z, (dx + dz * w) * s, (R() * 1.15 - 0.2) * s * 0.8 + 1, (dz - dx * w) * s, 0.2 + R() * 0.34, 0.016 + R() * 0.02, 0); } };
  o.userData.flames = (x, y, z, q, size, spread, col) => { c.set(col || 0xff5a14); for (let i = 0; i < q; i++) { const a = R() * 6.283, r = (spread || 0.3) * Math.sqrt(R()); put(x + Math.cos(a) * r, y + R() * 0.25, z + Math.sin(a) * r, (R() - 0.5) * 0.5, 0.9 + R() * 1.4, (R() - 0.5) * 0.5, 0.34 + R() * 0.4, (size || 0.6) * (0.6 + R() * 0.7), 1 + i % 3); } };
  o.userData.tick = (dt) => {
    if (!live) { o.visible = false; return; } live = 0;
    for (let i = 0; i < N; i++) {
      const j = i * 3, dead = L[i] <= 0, k = dead ? 0 : Math.max(0, L[i] - dt) / D[i]; if (dead && !ak.array[i * 8 + 1]) continue; L[i] -= dt; if (k > 0) live = 1;
      if (!K[i]) { V[j + 1] -= 13 * dt; if (P[j + 1] < 0.04 && V[j + 1] < 0) V[j + 1] *= -0.4; } P[j] += V[j] * dt; P[j + 1] += V[j + 1] * dt; P[j + 2] += V[j + 2] * dt; const sz = K[i] ? Z[i] * (0.45 + 0.75 * Math.sin(Math.min(1, (1 - k) * 1.5 + 0.2) * 1.57)) * (0.35 + 0.65 * k) : Z[i];
      for (let q = 0; q < 4; q++) { const b = i * 4 + q; ap.array.set([P[j], P[j + 1], P[j + 2]], b * 3); av.array.set([V[j], V[j + 1], V[j + 2]], b * 3); ac.array.set([C[j], C[j + 1], C[j + 2], k], b * 4); ak.array[b * 2] = K[i]; ak.array[b * 2 + 1] = k > 0 ? sz : 0; }
    }
    ap.needsUpdate = av.needsUpdate = ac.needsUpdate = ak.needsUpdate = true;
  };
  return o;
}
// the light a blade leaves behind it. It follows the real sword in the real hand, so it is as wide, as quick and as curved as the stroke was
export function bladeArc(track) {
  const N = 14, SUB = 4, ROW = (N - 1) * SUB + 1, P = new Float32Array(ROW * 6), A = new Float32Array(ROW * 4), I = [], g = track(new THREE.BufferGeometry()); // each row: near the guard, then the tip
  for (let i = 0; i < ROW - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const ap = new THREE.BufferAttribute(P, 3), aa = new THREE.BufferAttribute(A, 2); g.setAttribute("position", ap); g.setAttribute("sw", aa); g.setIndex(I); ap.usage = aa.usage = THREE.DynamicDrawUsage;
  const m = track(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec2 sw; varying vec2 s; void main(){ s = sw; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 s; void main(){ float e = smoothstep(0.0, 0.95, s.y); e *= e * (1.0 - 0.55 * smoothstep(0.9, 1.0, s.y)); gl_FragColor = vec4(mix(vec3(0.85, 0.62, 0.42), vec3(0.95, 0.95, 1.0), s.y) * e * s.x * 0.22, 1.0); }" }));
  const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; let on = 0, pend = 0; const H = [], a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), d = new THREE.Vector3();
  const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  o.userData.swing = () => { on = 0.62; if (!o.visible) H.length = 0; }; o.userData.tick = (dt) => { pend += dt; };
  // called once the body has been posed
  o.userData.trace = (fig) => {
    const dt = pend; pend = 0; if (on <= 0 && !H.length) { o.visible = false; return; } on -= dt; for (const h of H) h.t += dt; while (H.length && H[H.length - 1].t > 0.17) H.pop();
    const w = fig && on > 0 && (fig.userData.wr9 || (fig.userData.wr9 = fig.getObjectByName("WristR"))); if (w && fig.visible) { w.updateWorldMatrix(true, false); a.setFromMatrixPosition(w.matrixWorld); w.getWorldQuaternion(q); d.set(-1, 0, 0).applyQuaternion(q); b.copy(a).addScaledVector(d, 0.86); const l = H[0], sp = l && dt > 0 ? Math.hypot(b.x - l.p[3], b.y - l.p[4], b.z - l.p[5]) / dt : 0; H.unshift({ t: 0, k: Math.max(0, Math.min(1, (sp - 4) / 9)), p: [a.x + d.x * 0.26, a.y + d.y * 0.26, a.z + d.z * 0.26, b.x, b.y, b.z] }); if (H.length > N) H.length = N; }
    if (H.length < 2) { o.visible = false; return; } o.visible = true; const n = H.length;
    for (let r = 0; r < ROW; r++) { const u = Math.min(n - 1.0001, r / SUB), i = Math.floor(u), t = u - i, h0 = H[Math.max(0, i - 1)], h1 = H[i], h2 = H[Math.min(n - 1, i + 1)], h3 = H[Math.min(n - 1, i + 2)]; for (let k = 0; k < 6; k++) P[r * 6 + k] = cr(h0.p[k], h1.p[k], h2.p[k], h3.p[k], t); const ag = 1 - (h1.t + (h2.t - h1.t) * t) / 0.17, v = Math.max(0, ag) * (h1.k + (h2.k - h1.k) * t); A[r * 4] = A[r * 4 + 2] = r / SUB > n - 1 ? 0 : v; A[r * 4 + 1] = 0; A[r * 4 + 3] = 1; }
    ap.needsUpdate = aa.needsUpdate = true;
  };
  return o;
}
