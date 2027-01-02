// Day and night (30 Dec, John: "the sun moving across the sky, the shadow following, and then the moon and moonlight shadows,
// unless there are clouds"). One light does both jobs: it is the sun until the sun is down, then the moon. It fades to nothing
// at the horizon and comes back as the other one, so the shadows swing round, stretch, go, and return from a new side.
// The hour is the game's own clock (a day is twelve minutes on foot). Weather.js takes the shadows away behind cloud.
import * as THREE from "./three.module.min.js";
import { NOISE } from "./art.js";

const RISE = 5.5, SET = 19.5, MRISE = 18.7, MSPAN = 11.6, SS = THREE.MathUtils.smoothstep;
// east is +x, south is +z: up in the east, high in the south at midday, down in the west. p runs 0 at rising to 1 at setting
const arc = (p, hi, out) => { const a = Math.PI * p, s = Math.sin(a); return out.set(Math.cos(a), s * hi, 0.16 + Math.abs(s) * 0.5).normalize(); };
const sD = new THREE.Vector3(), mD = new THREE.Vector3();
// night mist (John: "make sure night has more fog and mist too"): it gathers from dusk, is thickest just before dawn, and burns off by mid-morning
export const mistAt = (h) => (h < 12 ? (0.75 + 0.25 * SS(h, 1, 4.5)) * (1 - SS(h, 5.8, 8.6)) : 0.75 * SS(h, 18.8, 22));
export function lightAt(h, o) { // o: { sky: where the disc is, dir: where the light comes from, k: its strength 0..1, moon, night, warm }
  o = o || { sky: new THREE.Vector3(), dir: new THREE.Vector3() };
  arc((h - RISE) / (SET - RISE), 0.95, sD); if (h < RISE - 5 || h > SET + 5) sD.y = -0.6; arc(((h - MRISE + 24) % 24) / MSPAN, 0.8, mD);
  const fs = SS(sD.y, 0.0, 0.2), fm = SS(mD.y, 0.0, 0.2) * (1 - SS(sD.y, -0.14, 0.0)); o.moon = sD.y < -0.03; const s = o.moon ? mD : sD;
  o.k = o.moon ? fm : fs; o.sky.copy(s); o.dir.copy(s); if (o.dir.y < 0.24) { o.dir.y = 0.24; o.dir.normalize(); } // shadows get long, never endless
  o.night = 1 - SS(h, 4.5, 6.5) * (1 - SS(h, 18.5, 20.5)); o.az = o.az || new THREE.Vector2(1, 0); o.az.set(sD.x, sD.z).normalize(); o.warm = Math.max(Math.exp(-Math.pow((h - 6.5) / 1.1, 2)), Math.exp(-Math.pow((h - 18.5) / 1.1, 2))); return o;
}

// the same clouds the sky shader paints, read here at one point: how much of the sun or moon is behind them
let ND = null; const nz = (x, y) => { if (!ND) { const d = NOISE.image.data; ND = new Float32Array(d.length); for (let i = 0; i < d.length; i++) ND[i] = THREE.DataUtils.fromHalfFloat(d[i]); }
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = ix & 255, b = (ix + 1) & 255, c = (iy & 255) << 8, d = ((iy + 1) & 255) << 8; return (ND[c + a] * (1 - fx) + ND[c + b] * fx) * (1 - fy) + (ND[d + a] * (1 - fx) + ND[d + b] * fx) * fy; };
export function cloudOver(d, t, cAmt) {
  if (d.y <= 0) return 0; const b0 = d.x / (d.y + 0.17), b1 = d.z / (d.y + 0.17), w0 = b0 + (nz(b0 * 0.9 + 11.3, b1 * 0.9 + 11.3) - 0.5) * 0.85, w1 = b1 + (nz(b0 * 0.9 + 27.1, b1 * 0.9 + 27.1) - 0.5) * 0.85, bx = 0.81 * w0 - 0.58 * w1, by = 0.58 * w0 + 0.81 * w1, th = 0.66 - cAmt * 0.27; let tr = 1;
  for (let i = 0; i < 7; i++) { const hh = (i + 0.5) / 7, m = 1.45 + hh * 0.5, x = bx * m + t * 0.012, y = by * m + t * 0.004, dn = nz(x, y) * 0.56 + nz((0.77 * x - 0.64 * y) * 2.6 + 3.1, (0.64 * x + 0.77 * y) * 2.6 + 3.1) * 0.27 + nz((0.3 * x - 0.954 * y) * 6.3 + 1.7, (0.954 * x + 0.3 * y) * 6.3 + 1.7) * 0.17, a = SS(dn - (hh - 0.32) * (hh - 0.32) * 0.75, th, th + 0.24); tr *= 1 - a * 0.42; }
  return (1 - tr) * SS(d.y, 0, 0.2);
}

const MOONC = { ember: 0xffb890, metal: 0xd8a890, frost: 0xdcecff }, STARS = { ember: 0.6, light: 0.7, spirit: 0.3, metal: 0, shadow: 0, frost: 1.5, storm: 0.9, stone: 1.1 }, DUSK = { shadow: 0.35, metal: 0.7, spirit: 0.8 }, LIFT = { shadow: 0.75, metal: 0.3 }, MURK = { metal: 0.34, ember: 0.46, storm: 0.52, spirit: 0.66 }, GLARE = { metal: new THREE.Color(0x4a2410), ember: new THREE.Color(0x2c100c) }, NK = { frost: 0.5, light: 0.62 }, MOONA = { metal: 0.3, spirit: 0.75, shadow: 0.6 };
const EMBR = new THREE.Color(0xb4532e), WARM = new THREE.Color(0xff9a52), LOW = new THREE.Color(0xff8a48), NIGHT = new THREE.Color(0x52628e), MOONL = new THREE.Color(0x92a9e6), NSKY = new THREE.Color(0x0b1022), DAWN = new THREE.Color(0xffa868);
// fight: a battlefield keeps enough light, and little enough fog, to see who you are fighting
// o: { L: { sun, hemi }, sky, range, realm, scene, hour(), day(), town: { sun, hemi, k() }, roofed, air9, hideRange }
export function makeDaylight(o) {
  const { L, sky, scene } = o, u = sky && sky.material.uniforms, fixed = L.sun.position.clone().sub(L.sun.target.position);
  const d = { sunI: L.sun.intensity, sunC: L.sun.color.clone(), hemiI: L.hemi.intensity, hemiC: L.hemi.color.clone(), top: u && u.top.value.clone(), hor: u && u.hor.value.clone(), night: 0, warm: 0, uT: u ? new THREE.Color() : null, uH: u ? new THREE.Color() : null, uS: new THREE.Color(), at: { sky: new THREE.Vector3(), dir: new THREE.Vector3() }, sb: 0, hb: 0, moon: false };
  const mc = new THREE.Color(MOONC[o.realm] || 0xe6edff), tc = new THREE.Color(), base = {};
  d.tick = () => {
    let h = 12; try { h = o.hour(); } catch (e) {} if (!(h >= 0)) return; if (o.realm === "light") h = 12.5; /* it is always midday on the Noon Plains */ const a = lightAt(h, d.at), n = d.night = a.night, w = d.warm = a.warm, tk = o.town ? o.town.k() : 0; d.moon = a.moon; d.mist = o.roofed ? 0 : mistAt(h) * (o.fight ? 0.3 : 1);
    const s = L.sun, H = L.hemi, ma = MOONA[o.realm] || 1, nk = NK[o.realm] || 1; // snow and white stone give the moon back, so it takes less of it
    if (o.roofed) { s.intensity = d.sunI * (1 - 0.55 * n); s.color.copy(d.sunC).lerp(NIGHT, n * 0.6); H.intensity = d.hemiI * (1 - 0.2 * n); H.color.copy(d.hemiC).lerp(NIGHT, n * 0.45); }
    else {
      s.color.copy(d.sunC); if (o.town && o.town.sun) s.color.lerp(o.town.sun, tk); H.color.copy(d.hemiC); if (o.town && o.town.hemi) H.color.lerp(o.town.hemi, tk);
      if (a.moon) { s.intensity = d.sunI * (o.fight ? 0.8 : 0.66) * a.k * ma * nk; s.color.lerp(MOONL, 0.8); } else { s.intensity = d.sunI * a.k * (0.82 + 0.18 * SS(a.sky.y, 0.1, 0.6)); s.color.lerp(LOW, w * 0.75 * (1 - SS(a.sky.y, 0.1, 0.5))); }
      H.color.lerp(NIGHT, n * 0.5); H.intensity = d.hemiI * (1 - (o.fight ? 0.1 : 0.3) * n) * (1 + n * (LIFT[o.realm] || 0)) * (1 - n * (1 - nk)) * (1 + 0.3 * (1 - a.k)); // the open sky does more of the work while neither is up
    }
    if (o.range) o.range.userData.tint(tc.setScalar(1 - n * 0.74).lerp(WARM, w * 0.2));
    if (u) {
      const w9 = o.roofed ? 0 : o.air9 ? w * 0.4 : w; d.uT.copy(d.top).lerp(NSKY, n * 0.78).lerp(WARM, w9 * 0.08); d.uH.copy(d.hor).lerp(DAWN, w9 * 0.25).lerp(EMBR, w9 * 0.5 * (DUSK[o.realm] || 1)).lerp(GLARE[o.realm] || NSKY, n * 0.58); u.top.value.copy(d.uT); u.hor.value.copy(d.uH);
      if (!o.roofed) { u.sunD.value.copy(a.sky); u.mK.value = a.moon ? 1 : 0; u.wht.value = (1 - n * 0.8) * (MURK[o.realm] || 1); u.starA.value = SS(n, 0.55, 1) * (STARS[o.realm] === undefined ? 1 : STARS[o.realm]);
        if (a.moon) { d.uS.copy(mc).multiplyScalar((o.realm === "metal" ? 0 : ma) * SS(a.sky.y, -0.03, 0.08)); let D = 14; try { D = o.day(); } catch (e) {} const ph = ((D + 9) % 30) / 30 * 6.2832, c = Math.cos(ph); u.mPh.value.set(Math.sin(ph) * 0.95, 0.38 - c * 0.62).normalize(); } // a month from full to full, and never quite dark
        else d.uS.copy(d.sunC).lerp(LOW, w * 0.6).multiplyScalar(SS(a.sky.y, -0.05, 0.04) * (1 + w * 0.35));
        if (u.dsk) { u.dsk.value = Math.min(1, w * 1.1) * (DUSK[o.realm] || 1); u.dsD.value.copy(a.az); }
        u.sunC.value.copy(d.uS); scene.userData.vhSunD = a.sky; }
    }
    d.sb = s.intensity; d.hb = H.intensity;
  };
  d.place = (x, y, z) => { const s = L.sun, v = o.roofed ? fixed : d.at.dir, k = o.roofed ? 1 : 60; s.position.set(x + v.x * k, y + v.y * k, z + v.z * k); s.target.position.set(x, y, z); };
  // what weather.js starts from each frame, before the clouds have their say
  d.base = () => { base.sun = d.sb; base.hemi = d.hb; base.top = d.uT; base.hor = d.uH; base.day = 1 - d.night * 0.7; base.mist = d.mist; base.sunC = o.roofed ? null : d.uS; base.at = o.roofed ? null : d.at; return base; };
  d.tick(); return d;
}
