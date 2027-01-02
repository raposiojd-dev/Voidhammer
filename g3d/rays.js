// Sun rays (John, 3 Jan 2027): shafts of light that fall past the trees and roofs near you when the sun is low. They stand in the world like anything
// else, one draw call for the lot, so they cost a phone nothing to speak of; High's own screen shafts (post.js) sit on top of them.
import * as THREE from "./three.module.min.js";
import { VH_TIME, NOISE } from "./art.js";
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// o: { track, scene, sun (the light), T, tile(x, y) -> true where something tall stands, free(x, y), hgt(x, z), n }
export function makeRays(o) {
  const N = o.n || 12, T = o.T, g = o.track(new THREE.InstancedBufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const foot = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4), dat = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); foot.setUsage(THREE.DynamicDrawUsage); dat.setUsage(THREE.DynamicDrawUsage); g.setAttribute("foot", foot); g.setAttribute("dat", dat); g.instanceCount = N;
  const m = o.track(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { sd: { value: new THREE.Vector3(0, 1, 0) }, col: { value: new THREE.Color() }, k: { value: 0 }, vhT: VH_TIME, nt: { value: NOISE } },
    vertexShader: `attribute vec4 foot; attribute vec3 dat; uniform vec3 sd; varying vec2 q; varying float a, s;
      void main(){ vec3 f = foot.xyz, c = cameraPosition - f, side = normalize(cross(sd, c)); vec3 p = f + sd * position.y * dat.y + side * position.x * foot.w * (1.0 + position.y * 0.25);
        q = position.xy; s = dat.z; vec4 v = viewMatrix * vec4(p, 1.0); float d = -v.z, fw = max(dot(normalize(f + sd * 2.0 - cameraPosition), sd), 0.0);
        a = dat.x * (0.34 + 0.95 * fw * fw) * smoothstep(3.0, 8.0, d) * (1.0 - smoothstep(30.0, 46.0, d)); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform vec3 col; uniform float k, vhT; uniform highp sampler2D nt; varying vec2 q; varying float a, s;
      float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return texture2D(nt, vec2((mod(i + f, 256.0) + 0.5) / 256.0, s)).r; }
      void main(){ float e = 1.0 - q.x * q.x; e *= e; float st = 0.35 + 0.65 * n1(q.x * 4.0 + s * 90.0 + vhT * 0.05) * (0.6 + 0.8 * n1(q.x * 9.0 + s * 40.0 - vhT * 0.08)); // finer threads of light inside each shaft, drifting as the leaves move
        float l = smoothstep(0.0, 0.16, q.y) * (1.0 - smoothstep(0.45, 1.0, q.y)); gl_FragColor = vec4(col * (e * st * l * a * k), 1.0); }` }));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; mesh.visible = false; o.scene.add(mesh);
  const slots = []; for (let i = 0; i < N; i++) slots.push({ id: -1, k: 0, want: false, x: 0, y: 0, z: 0 });
  const v = new THREE.Vector3(); let at = 0, kk = 0;
  function look(hx, hz, sx, sz) { // the tall things round you whose down-sun side is open ground
    const X = Math.round(hx / T), Z = Math.round(hz / T), R = 22, L = [];
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { if (i * i + j * j > R * R) continue; const x = X + i, y = Z + j, h = hash(x, y); if (h > 0.34 || !o.tile(x, y)) continue; const fx = Math.round(x - sx * 2), fy = Math.round(y - sz * 2); if (!o.free(fx, fy)) continue; let cut = false, wood = 0; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (o.tile(x + a, y + b)) wood++; if (wood < 4) continue; /* one tree alone throws no shaft */ for (let q = -1; q < 11 && !cut; q++) for (let e = -1; e <= 1; e++) if (o.wall(Math.round(fx + sx * q - sz * e), Math.round(fy + sz * q + sx * e))) { cut = true; break; } if (cut) continue; /* a shaft never runs through a wall */ L.push([h + (i * i + j * j) / (R * R) * 0.25, x, y, fx, fy]); }
    L.sort((a, b) => a[0] - b[0]); const pick = []; for (const c of L) { if (pick.length >= N) break; if (pick.every((q) => Math.hypot(q[1] - c[1], q[2] - c[2]) > 4)) pick.push(c); }
    const ids = new Set(pick.map((c) => c[1] * 4096 + c[2])); for (const s of slots) s.want = ids.has(s.id);
    for (const c of pick) { const id = c[1] * 4096 + c[2]; if (slots.some((s) => s.id === id)) continue; const s = slots.find((q) => !q.want && q.k < 0.02); if (!s) break; s.id = id; s.want = true; s.k = 0; s.x = (c[3] + 0.5) * T; s.z = (c[4] + 0.5) * T; s.y = o.hgt(s.x, s.z); s.w = 0.7 + hash(c[2], c[1]) * 1.3; s.r = hash(c[1] + 7, c[2]); }
  }
  return { mesh, tick(dt, hx, hz) {
    const d = o.scene.userData.vhSunD, sun = o.sun; if (!d) { mesh.visible = false; return; }
    v.copy(d).normalize(); const low = Math.max(0, Math.min(1, (v.y - 0.04) / 0.1)) * (1 - Math.max(0, Math.min(1, (v.y - 0.55) / 0.35)) * 0.75), to = o.k() * low; kk += (to - kk) * Math.min(1, dt * 1.5); m.uniforms.k.value = kk; if (kk < 0.015) { mesh.visible = false; return; }
    mesh.visible = true; m.uniforms.sd.value.copy(v); m.uniforms.col.value.copy(sun.color); const hl = Math.hypot(v.x, v.z) || 1;
    if ((at -= dt) <= 0) { at = 0.7; look(hx, hz, v.x / hl, v.z / hl); }
    slots.forEach((s, i) => { s.k += ((s.want ? 1 : 0) - s.k) * Math.min(1, dt * 1.6); foot.setXYZW(i, s.x, s.y, s.z, s.w || 1); dat.setXYZ(i, s.id < 0 ? 0 : s.k, Math.min(16, 7 / Math.max(0.25, v.y)), s.r || 0); }); foot.needsUpdate = dat.needsUpdate = true;
  } };
}
