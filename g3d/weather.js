// Weather (30 Dec): every Realm has its own. The sky turns over about four times a game day (every three minutes on foot), by the day and the Realm, so two
// players in one world stand in the same rain. Looks and sound only; nothing here touches a roll or a hit.
// One draw call for whatever is falling, moved on the graphics chip; the rest leans on the light, fog, cloud and ground already there.
import * as THREE from "./three.module.min.js";
import { VH_WX } from "./art.js";
import { cloudOver } from "./daylight.js";

// fog: how much thicker the air is. col, k: what colour it turns, and how far. fall: what comes down, amt 0..1, wind: m/s across.
// dark: how much daylight goes. cloud: added cover. wet, snow: what it does to the ground. bolt: lightning
export const WX_KINDS = {
  clear: {},
  // Flameborne
  ash: { fog: 1.7, col: 0x5c4138, k: 0.55, fall: "ash", amt: 0.75, wind: 0.7, dark: 0.3, cloud: 0.3 }, cinder: { fog: 1.35, col: 0x96502c, k: 0.5, fall: "cinder", amt: 0.6, wind: 6, dark: 0.12, cloud: 0.15 }, smoke: { fog: 2.6, col: 0x6a5046, k: 0.6, dark: 0.22, cloud: 0.35 },
  // Stonehold
  hillfog: { fog: 3, col: 0x7e858a, k: 0.7, dark: 0.18, cloud: 0.4 }, rain: { fog: 1.7, col: 0x565e66, k: 0.55, fall: "rain", amt: 0.7, wind: 1.6, dark: 0.36, cloud: 0.5, wet: 0.85 }, lightsnow: { fog: 1.8, col: 0x949ca4, k: 0.6, fall: "snow", amt: 0.45, wind: 0.8, dark: 0.16, cloud: 0.45, snow: 0.55 },
  // Stormreach
  squall: { fog: 1.8, col: 0x3e4c5c, k: 0.55, fall: "rain", amt: 0.85, wind: 5, dark: 0.4, cloud: 0.4, wet: 1 }, thunder: { fog: 2, col: 0x2c3644, k: 0.7, fall: "rain", amt: 1, wind: 7.5, dark: 0.55, cloud: 0.5, wet: 1, bolt: 1 }, cloudbank: { fog: 3.2, col: 0x7e90a4, k: 0.7, dark: 0.16, cloud: 0.4 },
  // Lightforge
  goldhaze: { fog: 1.9, col: 0xe6c684, k: 0.6, fall: "mote", amt: 0.4, wind: 0.4, dark: 0 }, sunshower: { fog: 1.15, col: 0xe0d0a4, k: 0.3, fall: "sunrain", amt: 0.5, wind: 0.8, dark: 0.04, cloud: 0.25, wet: 0.7 },
  // Frostgrave
  snow: { fog: 1.8, col: 0xb6c6d2, k: 0.55, fall: "snow", amt: 0.75, wind: 1.1, dark: 0.18, cloud: 0.35, snow: 1 }, blizzard: { fog: 4.2, col: 0xc4d2dc, k: 0.85, fall: "drift", amt: 1, wind: 10, dark: 0.26, cloud: 0.5, snow: 1 }, icefog: { fog: 3.4, col: 0xaed0dc, k: 0.75, fall: "glint", amt: 0.3, wind: 0.2, dark: 0.08, cloud: 0.2 },
  // Spiritveil
  veilmist: { fog: 3.4, col: 0x5c6c78, k: 0.65, fall: "wisp", amt: 0.3, wind: 0.3, dark: 0.12, cloud: 0.2 }, drizzle: { fog: 2, col: 0x4a5660, k: 0.5, fall: "rain", amt: 0.35, wind: 0.6, dark: 0.22, cloud: 0.35, wet: 0.7 },
  // Shadowdeep
  blackfog: { fog: 3.2, col: 0x0e0d16, k: 0.75, dark: 0.35, cloud: 0.3 }, coldrain: { fog: 1.8, col: 0x181824, k: 0.6, fall: "rain", amt: 0.5, wind: 0.5, dark: 0.3, cloud: 0.4, wet: 0.9 },
  // Metalcrown
  smog: { fog: 3, col: 0x5c4c3c, k: 0.7, dark: 0.26, cloud: 0.4 }, soot: { fog: 1.9, col: 0x3c3432, k: 0.55, fall: "soot", amt: 0.6, wind: 0.8, dark: 0.32, cloud: 0.4 }, foundryrain: { fog: 1.9, col: 0x4a413c, k: 0.55, fall: "rain", amt: 0.7, wind: 1.8, dark: 0.4, cloud: 0.45, wet: 1 }
};
export const REALM_WX = {
  ember: [["clear", 38], ["ash", 24], ["cinder", 20], ["smoke", 18]], stone: [["clear", 38], ["rain", 24], ["hillfog", 22], ["lightsnow", 16]], storm: [["clear", 26], ["squall", 30], ["thunder", 24], ["cloudbank", 20]], light: [["clear", 50], ["goldhaze", 28], ["sunshower", 22]],
  frost: [["clear", 28], ["snow", 34], ["blizzard", 16], ["icefog", 22]], spirit: [["clear", 28], ["veilmist", 44], ["drizzle", 28]], shadow: [["clear", 32], ["blackfog", 44], ["coldrain", 24]], metal: [["clear", 28], ["smog", 32], ["soot", 20], ["foundryrain", 20]], march: [["clear", 44], ["ash", 18], ["rain", 20], ["hillfog", 18]]
};
//        colour, width, streak seconds, fall m/s, sway, alpha, glow
const FALL = { rain: [0xa9bccf, 0.0055, 0.026, 12.5, 0, 0.3, 0], sunrain: [0xffecc0, 0.006, 0.03, 11, 0, 0.45, 0.25], snow: [0xf4f8ff, 0.034, 0, 1.25, 0.6, 0.85, 0], drift: [0xf8fbff, 0.017, 0.022, 1.8, 0.5, 0.62, 0], ash: [0x3c3432, 0.036, 0, 0.7, 0.8, 0.85, 0], soot: [0x181514, 0.03, 0, 0.9, 0.5, 0.85, 0], cinder: [0xff8a38, 0.02, 0.03, -0.35, 0.9, 1, 1.6], mote: [0xffe6a8, 0.017, 0, -0.08, 0.7, 0.75, 0.6], glint: [0xe4f8ff, 0.012, 0, 0.25, 0.5, 0.95, 0.9], wisp: [0xc4dcff, 0.026, 0, -0.12, 1.2, 0.6, 0.7] };
const mixh = (n) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
export function weatherAt(realm, day) {
  const L = REALM_WX[realm] || REALM_WX.march, b = Math.floor(day * 4); let s = 0; for (let i = 0; i < realm.length; i++) s = s * 31 + realm.charCodeAt(i) | 0;
  if (b < 4) return "clear"; // the first day is fair, so a new player sees where they are
  let r = mixh(b * 7919 + s) * L.reduce((a, q) => a + q[1], 0); for (const q of L) { r -= q[1]; if (r < 0) return q[0]; } return "clear";
}

export function makeWeather(o) { // o: st, scene, camera, realm, base() -> { sun, hemi, top, hor }, L, sky, range, fx, quiet
  const { st, scene, camera, realm } = o, n = { low: 500, medium: 1200, high: 2200, ultra: 4200 }[st.tier] || 1200, SZ = new THREE.Vector3(36, 17, 36);
  const g = st.track(new THREE.BufferGeometry()), sd = new Float32Array(n * 16), cn = new Float32Array(n * 8), ix = [];
  for (let i = 0; i < n; i++) { const a = mixh(i * 3 + 1), b = mixh(i * 5 + 2), c = mixh(i * 7 + 3), d = (i + 0.5) / n; for (let q = 0; q < 4; q++) { sd.set([a, b, c, d], (i * 4 + q) * 4); cn[(i * 4 + q) * 2] = q & 1 ? 1 : -1; cn[(i * 4 + q) * 2 + 1] = q > 1 ? 1 : -1; } const v = i * 4; ix.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 12), 3)); g.setAttribute("sd", new THREE.BufferAttribute(sd, 4)); g.setAttribute("cn", new THREE.BufferAttribute(cn, 2)); g.setIndex(ix);
  const u = { off: { value: new THREE.Vector3() }, sz: { value: SZ }, vel: { value: new THREE.Vector3() }, amt: { value: 0 }, t: { value: 0 }, p: { value: new THREE.Vector4() }, col: { value: new THREE.Color() }, al: { value: 1 } };
  const m = st.track(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec2 cn; attribute vec4 sd; uniform vec3 off, sz, vel; uniform float amt, t; uniform vec4 p; varying vec2 c; varying float a;
      void main(){ c = cn; vec3 w = fract(sd.xyz + off / sz) * sz - sz * 0.5; float s = sd.x * 40.0 + sd.w * 90.0; w += vec3(sin(t * 0.9 + s), sin(t * 0.7 + s * 1.7) * 0.3, cos(t * 0.8 + s * 1.3)) * p.z; w.y += sz.y * 0.22;
        vec4 v = viewMatrix * vec4(cameraPosition + w, 1.0); float d = -v.z, wd = p.x * (0.6 + sd.x * 0.8) * (1.0 + d * 0.035); if (p.y > 0.0) { vec3 k = (viewMatrix * vec4(vel, 0.0)).xyz * p.y; vec2 q = normalize(vec2(-k.y, k.x) + 1e-5); v.xyz += k * cn.y; v.xy += q * cn.x * wd; } else v.xy += cn * wd;
        a = smoothstep(1.4, p.y > 0.0 ? 6.0 : 3.0, d) * (1.0 - smoothstep(0.36, 0.5, length(w.xz) / sz.x)) * step(sd.w, amt); gl_Position = a > 0.0 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `uniform vec3 col; uniform float al; uniform vec4 p; varying vec2 c; varying float a; void main(){ float e = p.y > 0.0 ? (1.0 - c.x * c.x) * (1.0 - c.y * c.y) : smoothstep(1.0, 0.25, length(c)); gl_FragColor = vec4(col * (1.0 + p.w), e * a * al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; scene.add(mesh); mesh.userData.hillBaked = 1;
  const fog0 = scene.fog.color.clone(), dn0 = scene.fog.density, fc = new THREE.Color(), tc = new THREE.Color(), sk = o.sky && o.sky.material.uniforms, cl0 = sk ? sk.cAmt.value : 0, sc0 = sk ? sk.sunC.value.clone() : null;
  let over = 0, ovT = 0, ovC = 0; const Z = () => ({ fog: 1, k: 0, amt: 0, wind: 0, dark: 0, cloud: 0, wet: 0, snow: 0 }), now = Z(), col = fog0.clone(); let kind = null, name = null, first = true, fall = null, chk = 0, flash = 0, bolt = 7, snd = null, wdir = mixh(realm.length * 77 + 5) * 6.28;
  const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  VH_WX.value.set(0, 0, 0);
  const pick = () => { let d = 1.5; try { d = window.__vhDay ? window.__vhDay() : 1.5; } catch (e) {} name = window.__vhWx || weatherAt(realm, d); kind = WX_KINDS[name] || WX_KINDS.clear; };
  const api = {
    get name() { return name; }, amt: now, mesh, get over() { return over; },
    tick(dt) {
      if (o.off && o.off()) return; chk -= dt; if (chk <= 0) { chk = 1.5; pick(); }
      if (window.__wxFast) { window.__wxFast = 0; now.amt = 0; first = true; } const e = first ? 1 : 1 - Math.exp(-dt / 5), T = Z(); Object.assign(T, { fog: kind.fog || 1, k: kind.k || 0, dark: kind.dark || 0, cloud: kind.cloud || 0, wind: kind.wind || 0, wet: kind.wet || 0, snow: kind.snow || 0 });
      // what falls changes only once the last of it has stopped
      if (fall !== (kind.fall || null) && now.amt < 0.02) { fall = kind.fall || null; if (fall) { const f = FALL[fall]; u.col.value.set(f[0]); u.p.value.set(f[1], f[2], f[4], f[6]); u.al.value = f[5]; } }
      T.amt = fall === kind.fall ? kind.amt || 0 : 0; for (const k in now) now[k] += (T[k] - now[k]) * (k === "wet" || k === "snow" ? (first ? 1 : e * 0.35) : e);
      if (kind.col !== undefined) col.lerp(tc.set(kind.col), first ? 1 : e); first = false;
      const b = o.base(), dim = 1 - now.dark; u.t.value += dt;
      // lightning: one soft pulse, never a strobe
      if (kind.bolt && now.amt > 0.5) { bolt -= dt; if (bolt <= 0) { bolt = 9 + Math.random() * 14; flash = calm ? 0 : 1; const far = 0.6 + Math.random() * 2.6; if (snd) snd.thunder(far); } } flash = Math.max(0, flash - dt * 1.7); const fl = flash * flash;
      fc.copy(fog0).multiplyScalar(b.day === undefined ? 1 : 0.36 + 0.64 * (b.day - 0.3) / 0.7).lerp(tc.copy(col).multiplyScalar(0.25 + 0.75 * (b.day === undefined ? 1 : b.day)), now.k); scene.fog.color.copy(fc); scene.fog.density = Math.min(Math.max(dn0, 0.034), dn0 * now.fog * (1 + (b.mist || 0) * 0.85));
      // shadows: none while the sun or moon is behind a cloud, or while the weather has the whole sky
      if (b.at) { ovC -= dt; if (ovC <= 0) { ovC = 0.2; const w = (1 - Math.min(1, now.dark * 2.8)) * (1 - Math.min(1, Math.max(0, now.fog - 1.4) * 0.45)) * (1 - Math.min(1, now.cloud * 1.3)); ovT = 1 - w * (1 - THREE.MathUtils.smoothstep(cloudOver(b.at.sky, sk ? sk.t.value : 0, sk ? sk.cAmt.value : 0.5), 0.3, 0.85)); } over += (ovT - over) * (o.jump || over === 0 && ovT > 0 && u.t.value < 1 ? 1 : 1 - Math.exp(-dt * 0.9)); }
      if (o.L && b.at) { const lost = over * b.at.k; o.L.sun.intensity = b.sun * (1 - now.dark * 0.5) * (1 - over * 0.96); o.L.hemi.intensity = b.hemi * (1 - now.dark * 0.35) * (1 + lost * (b.at.moon ? 0.12 : 0.42)) + fl * 1.6; const sh = o.L.sun.shadow; if (sh) sh.autoUpdate = over < 0.985; }
      else if (o.L) { o.L.sun.intensity = b.sun * (1 - now.dark * 1.25); o.L.hemi.intensity = b.hemi * (1 - now.dark * 0.4) + fl * 1.6; }
      if (sk) { sk.top.value.copy(b.top).lerp(fc, Math.min(0.97, now.k * 1.15 * Math.min(1, (now.fog - 1) * 0.42 + 0.25))).multiplyScalar(1 - now.dark * 0.3 / now.fog); sk.hor.value.copy(b.hor).lerp(fc, Math.min(1, now.k * 1.15)); if (fl) { sk.top.value.addScalar(fl * 0.22); sk.hor.value.addScalar(fl * 0.2); } sk.cAmt.value = Math.min(1, cl0 + now.cloud); sk.sunC.value.copy(b.sunC || sc0).multiplyScalar(Math.max(0, 1 - now.dark * 2.2) / (1 + (now.fog - 1) * 0.5)); }
      if (o.range && o.range.userData.air) o.range.userData.air(fc, 1 + (now.fog - 1) * 0.8, dim);
      VH_WX.value.set(now.wet, now.snow, now.wind);
      if (fall) { const f = FALL[fall], v = u.vel.value, gust = 0.75 + 0.25 * Math.sin(u.t.value * 0.35) + 0.12 * Math.sin(u.t.value * 1.3); v.set(Math.cos(wdir) * now.wind * gust, -f[3], Math.sin(wdir) * now.wind * gust); u.off.value.addScaledVector(v, dt); }
      // the box of falling things is carried with the camera, but each one keeps its place in the world
      if (api.cx !== undefined) { const p = camera.position; u.off.value.x -= p.x - api.cx; u.off.value.y -= p.y - api.cy; u.off.value.z -= p.z - api.cz; } api.cx = camera.position.x; api.cy = camera.position.y; api.cz = camera.position.z;
      for (const k of ["x", "y", "z"]) { const s = SZ[k], v = u.off.value[k]; u.off.value[k] = v - Math.floor(v / s) * s; }
      u.amt.value = now.amt; mesh.visible = now.amt > 0.01; if (o.fx) o.fx.visible = !(/rain|snow|dust/.test(o.fxKind || "")) && now.amt < 0.4;
      if (!snd && (window.VHSND || now.amt > 0.05 || now.wind > 2) && chk > 1.3) snd = noise(); if (snd) snd.set(fall && /rain/.test(fall) ? now.amt : 0, Math.min(1, now.wind / 9));
    },
    dispose() { if (snd) snd.stop(); VH_WX.value.set(0, 0, 0); }
  };
  st.track(api); return api;
}
// rain and wind are the same few seconds of noise, filtered two ways. indoors: rain on a roof, with the hiss taken off it
export function noise(indoors) {
  const W9 = window.VHSND; if (W9) { const L = W9.loops(), r9 = Math.random() * 9; return {
      set(a, k) { const g = 0.72 + 0.28 * Math.sin(performance.now() * 0.00031 + r9); L.set("lp_rain", a * (indoors ? 0.24 : 0.52), indoors ? 0.62 : 1); L.set("lp_wind", (indoors ? k * 0.3 : 0.085 + k * 0.62) * g, (indoors ? 0.8 : 0.9) + k * 0.22); },
      thunder(far) { W9.play("thunder", (indoors ? 0.55 : 1) / (0.75 + far * 0.35), { wait: far, rate: 1.05 - far * 0.07, cut: indoors ? 900 : Math.max(900, 5200 - far * 1300) }); }, stop() { L.stop(); } }; }
  const nil = { set() {}, stop() {}, thunder() {} }; let c = null; try { c = window.__vhAC && window.__vhAC(); } catch (e) {} if (!c) return null;
  try {
    const b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = l * 0.6 + w * 0.4; d[i] = l * Math.min(1, i / 2000, (d.length - i) / 2000); }
    const mk = (type, f, q, rate) => { const s = c.createBufferSource(), F = c.createBiquadFilter(), G = c.createGain(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; F.type = type; F.frequency.value = f; F.Q.value = q; G.gain.value = 0; s.connect(F); F.connect(G); G.connect((window.__vhSfxBus && window.__vhSfxBus()) || c.destination); s.start(); return { s, F, G }; };
    const r = indoors ? mk("lowpass", 720, 0.5, 0.8) : mk("bandpass", 2600, 0.4, 1), w = mk("bandpass", 420, 1.1, 0.6), vol = () => { try { return window.__vhSfxVol ? window.__vhSfxVol() : 1; } catch (e) { return 1; } };
    return { set(a, k) { const t = c.currentTime, v = vol(); r.G.gain.setTargetAtTime(a * 0.09 * v, t, 0.6); w.G.gain.setTargetAtTime(k * k * 0.16 * v * (0.7 + 0.3 * Math.sin(t * 0.6)), t, 0.6); w.F.frequency.setTargetAtTime(360 + 180 * Math.sin(t * 0.37), t, 0.8); },
      thunder(far) { const v = vol(); if (!v) return; const x = mk("lowpass", 150, 0.6, 0.45), t = c.currentTime + far; x.G.gain.setValueAtTime(0.0001, t); x.G.gain.exponentialRampToValueAtTime(0.7 * v / (0.7 + far * 0.4), t + 0.12); x.G.gain.exponentialRampToValueAtTime(0.0001, t + 3.6); x.s.stop(t + 3.8); },
      stop() { try { r.s.stop(); w.s.stop(); } catch (e) {} } };
  } catch (e) { return nil; }
}
