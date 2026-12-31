// Makes the Realm magic sounds in g3d/assets/magic (needs node and ffmpeg):  node tools/magic-sounds.js
// Each is worked out sample by sample: noise pushed through moving filters, struck partials, torn buzzes and thousands of tiny snaps.
// A phone speaker has nothing under 150 Hz, so the weight of every blow is doubled up between 150 and 500 and pushed into a little
// distortion, with the deep end there for headphones. No recordings and no AI: all of it is this file, so all of it is ours.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process"), R = Math.random, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = 6.2832;
const SR = 44100;
function synth(name) {
  const [el, kind] = name.split("_"), kind0 = kind.replace(/\d/, ""), D = { cast: { fire: 1.0, storm: 0.75, frost: 1.1, light: 1.2, stone: 1.0, veil: 1.4, shadow: 1.05, metal: 0.9 }[el], boom: { fire: 2.1, storm: 2.8, frost: 1.8, light: 2.5, stone: 2.3, veil: 2.1, shadow: 2.1, metal: 1.8 }[el], hit: 0.45, burn: 0.9, charge: 0.9, crack: { storm: 1.05, fire: 1.0, frost: 0.95, light: 0.9, stone: 0.85, veil: 0.95, shadow: 0.9, metal: 0.95 }[el], snap: 0.34 }[kind0], n = Math.floor(D * SR), o = new Float32Array(n);
  const nz = () => R() * 2 - 1, ex = (t, tau) => Math.exp(-t / tau), add = (f, t0, t1) => { for (let i = Math.floor((t0 || 0) * SR), e = Math.min(n, Math.floor((t1 || D) * SR)); i < e; i++) o[i] += f(i / SR - (t0 || 0), i); };
  const tone = (f0, f1, tau, v, t0, drive) => { let p = 0; add((t) => { const f = f1 + (f0 - f1) * ex(t, tau * 0.45); p += f / SR * TAU; const s = Math.sin(p) * Math.min(1, t * 400); return v * ex(t, tau) * (drive ? Math.tanh(s * drive) : s); }, t0); };
  // noise through a resonant band whose centre moves: fc(t) in Hz, env(t)
  const band = (fc, q, env, v, t0, t1) => { let lo = 0, bp = 0; add((t) => { const f = Math.min(0.9, 2 * Math.sin(Math.PI * Math.min(SR * 0.16, fc(t)) / SR)); lo += f * bp; const hi = nz() - lo - bp / q; bp += f * hi; return v * env(t) * bp; }, t0, t1); };
  const low = (fc, env, v, t0, t1) => { let a = 0, b = 0; add((t) => { const k = 1 - Math.exp(-TAU * fc(t) / SR); a += (nz() - a) * k; b += (a - b) * k; return v * env(t) * b * Math.sqrt(3000 / fc(t)); }, t0, t1); };
  // little snaps: how often, how bright, how loud
  const snaps = (rate, f0, f1, tau, v, t0, t1) => { for (let i = Math.floor(t0 * SR); i < Math.floor(Math.min(t1, D) * SR); i++) { const t = i / SR; if (R() > rate(t) / SR) continue; const f = f0 * Math.pow(f1 / f0, R()), a = v * (0.25 + 0.75 * R() * R()), T = tau * (0.5 + R()); for (let j = i, e = Math.min(n, i + Math.floor(T * 5 * SR)); j < e; j++) { const q = (j - i) / SR; o[j] += a * ex(q, T) * (Math.sin(q * f * TAU) * 0.6 + nz() * 0.6); } } };
  const ping = (f, tau, v, t0) => add((t) => v * ex(t, tau) * Math.sin(t * f * TAU) * Math.min(1, t * 900), t0);
  const swell = (T, pw) => (t) => (t < T ? Math.pow(t / T, pw || 2.4) : 0);
  // electricity: a buzz whose pitch jumps every few milliseconds, torn open and shut
  const zap = (t0, len, v, f0, f1) => { let f = 400, p = 0, g = 1, next = 0; add((t) => { if (t >= next) { next = t + 0.002 + R() * 0.009; f = f0 * Math.pow(f1 / f0, R()); g = R() < 0.24 ? 0.05 : 0.5 + R() * 0.5; } p = (p + f / SR) % 1; return v * g * ex(t, len * 0.5) * ((p * 2 - 1) * 0.6 + nz() * 0.5); }, t0, t0 + len); };
  const voice = (f, v, t0, len, att) => { let p = 0; add((t) => { p += f * (1 + 0.006 * Math.sin(t * 34 + f)) / SR * TAU; const e = Math.min(1, t / att) * Math.min(1, Math.max(0, (len - t) / (len * 0.55))); return v * e * (Math.sin(p) + 0.45 * Math.sin(p * 2 + 0.3) + 0.3 * Math.sin(p * 3) + 0.12 * Math.sin(p * 5)); }, t0, t0 + len); };
  const whisper = (v, t0, len) => { for (const [a, b] of [[520, 760], [1150, 1700], [2300, 2600]]) band((t) => a + (b - a) * (0.5 + 0.5 * Math.sin(t * 9 + a)), 7 - 0, (t) => Math.sin(Math.min(1, t / len) * Math.PI) * (0.55 + 0.45 * Math.sin(t * 27 + a * 0.01)), v * (a > 2000 ? 0.16 : a > 1000 ? 0.4 : 0.9), t0, t0 + len); };
  let drive = 1.6;
  // The crackle on its own: only the snap of it, nothing deep, so the game can play it over the blow instead of under it. "crack" goes with a
  // cast or a blow, "snap" with each hit. A snap is one hard edge and a very short tail; they come in clumps, the way real sparks do.
  if (kind0 === "crack" || kind0 === "snap") {
    const S = kind0 === "snap", L = S ? 0.26 : D - 0.1;
    // clumps: a burst of n snaps bunched at t0, each brighter than the last is loud
    const edge = (t0, f, tau, v, ring) => { let last = 0; add((t) => { const w = nz(), h = w - last; last = w; return v * ex(t, tau) * (h * 0.75 + ring * Math.sin(t * f * TAU)); }, t0, Math.min(D, t0 + tau * 6)); };
    const clumps = (n, f0, f1, tau, v, ring, spread) => { for (let c = 0; c < n; c++) { const u = n > 1 ? c / (n - 1) : 0, at = Math.pow(u, 1.35) * L * 0.86 + R() * 0.02, k = 3 + Math.floor(R() * 6), fall = 1 - 0.62 * u; for (let i = 0; i < k; i++) edge(at + R() * R() * spread, f0 * Math.pow(f1 / f0, R()), tau * (0.5 + R()), v * fall * (0.35 + 0.65 * R()), ring); } };
    if (el === "storm") { edge(0, 2600, 0.009, 2.2, 0.5); zap(0, S ? 0.24 : 0.5, 1.1, 900, 5200); clumps(S ? 4 : 13, 1800, 5200, 0.0028, 1.7, 0.5, 0.045); if (!S) zap(0.34, 0.3, 0.7, 700, 4800); }
    if (el === "metal") { edge(0, 3100, 0.007, 1.9, 0.8); zap(0, S ? 0.2 : 0.42, 0.9, 1100, 4600); clumps(S ? 4 : 11, 2400, 5600, 0.0034, 1.4, 0.9, 0.04); }
    if (el === "fire") { edge(0, 1500, 0.012, 1.5, 0.4); clumps(S ? 4 : 15, 1100, 3600, 0.0036, 1.8, 0.7, 0.06); band((t) => 2600 - 900 * t, 1.1, (t) => ex(t, S ? 0.08 : 0.3), 0.32); }
    if (el === "frost") { edge(0, 2100, 0.014, 1.9, 0.9); clumps(S ? 3 : 9, 1700, 5000, 0.0075, 1.4, 1.2, 0.05); }
    if (el === "light") { edge(0, 3200, 0.008, 1.5, 0.9); clumps(S ? 4 : 12, 2600, 5600, 0.0055, 1.2, 1.3, 0.05); band(() => 4200, 1.3, (t) => ex(t, S ? 0.07 : 0.28), 0.36); }
    if (el === "stone") { edge(0, 900, 0.016, 2.0, 0.8); clumps(S ? 3 : 8, 750, 2300, 0.0075, 1.8, 0.9, 0.055); }
    if (el === "veil") { edge(0, 1900, 0.008, 1.2, 0.8); clumps(S ? 4 : 12, 1300, 4200, 0.005, 1.3, 1.1, 0.07); band((t) => 2200 + 900 * Math.sin(t * 21), 4, (t) => ex(t, S ? 0.08 : 0.32), 0.5); }
    if (el === "shadow") { edge(0, 1300, 0.011, 1.8, 0.5); zap(0, S ? 0.2 : 0.4, 0.8, 500, 2600); clumps(S ? 4 : 11, 900, 3000, 0.0045, 1.6, 0.6, 0.06); }
    // everything under 600 Hz out, twice over
    for (let q = 0; q < 2; q++) { const k = Math.exp(-TAU * 600 / SR); let x0 = 0, y0 = 0; for (let i = 0; i < n; i++) { const x = o[i]; y0 = k * (y0 + x - x0); x0 = x; o[i] = y0; } }
    let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(o[i])); for (let i = 0; i < n; i++) o[i] *= 2.6 / (pk || 1);
  } else
  if (el === "fire") {
    if (kind0 === "cast") { band((t) => 260 + 1500 * Math.sin(Math.min(1, t / 0.45) * 2.6), 1.6, (t) => Math.min(1, t / 0.05) * ex(Math.max(0, t - 0.1), 0.22), 1.0); tone(230, 70, 0.2, 0.9, 0.03, 2.2); low(() => 520, (t) => Math.min(1, t / 0.08) * ex(t, 0.35), 0.5); snaps((t) => 70 * ex(t, 0.5), 1300, 5200, 0.0022, 0.6, 0.1, 1); }
    if (kind0 === "boom") { low((t) => 200 + 2600 * ex(t, 0.09), (t) => Math.min(1, t * 300) * ex(t, 0.3), 1.8); tone(270, 92, 0.4, 1.1, 0, 2.6); band((t) => 380 + 1500 * ex(t, 0.25), 1.0, (t) => Math.min(1, t / 0.03) * ex(t, 0.42), 1.5); let a = 0; low(() => 900, (t) => { a += (R() - a) * 0.004; return Math.min(1, t / 0.12) * ex(t, 0.75) * (0.35 + a * 1.4); }, 1.0); snaps((t) => 130 * ex(t, 0.8), 900, 5600, 0.0026, 0.75, 0.12, 2.1); drive = 2.2; }
    if (kind0 === "hit") { low((t) => 300 + 1800 * ex(t, 0.03), (t) => ex(t, 0.09), 1.4); tone(260, 90, 0.12, 0.9, 0, 2); snaps(() => 120, 1800, 6000, 0.0018, 0.6, 0.03, 0.45); band((t) => 4200 - 3000 * t, 1.2, (t) => ex(t, 0.13), 0.5); }
    if (kind0 === "burn") { let a = 0; low(() => 560, (t) => { a += (R() - a) * 0.003; return Math.sin(t / D * Math.PI) * (0.3 + a); }, 0.7); snaps(() => 60, 900, 5000, 0.0024, 0.9, 0, 0.85); }
  } else if (el === "storm") {
    if (kind0 === "cast") { zap(0, 0.55, 0.9, 180, 3200); band((t) => 700 + 5200 * t, 1.4, (t) => ex(Math.abs(t - 0.12), 0.09), 0.9); tone(330, 90, 0.16, 0.6, 0.02, 2.5); snaps((t) => 90 * ex(t, 0.4), 2200, 7000, 0.0012, 0.8, 0.1, 0.75); }
    if (kind0 === "boom") { add((t) => nz() * ex(t, 0.011) * 2.6); for (let i = 0; i < 7; i++) { const t0 = 0.012 + R() * 0.13, v = 1.5 * (0.4 + R() * 0.6); add((t) => nz() * ex(t, 0.006) * v, t0, t0 + 0.05); } band((t) => 420 + 3400 * ex(t, 0.1), 0.9, (t) => ex(t, 0.16), 1.9); zap(0.02, 0.3, 0.8, 300, 4200); tone(260, 90, 0.4, 0.9, 0.01, 2.6); band((t) => 1100 + 2600 * ex(t, 0.2), 1.1, (t) => ex(t, 0.34) * (0.4 + 0.6 * Math.abs(Math.sin(t * 47 + Math.sin(t * 131)))), 1.8, 0.03); let a = 0.5, b = 0.5; low((t) => 300 + 420 * ex(t, 0.4), (t) => { a += (R() - a) * 0.0016; b += (a - b) * 0.0024; return Math.min(1, t / 0.05) * ex(t, 0.95) * clamp((b - 0.36) * 5, 0.12, 1.5); }, 1.1, 0.08); snaps((t) => 26 * ex(t, 0.6), 1500, 6000, 0.0012, 0.4, 0.2, 1.6); drive = 2.6; }
    if (kind0 === "hit") { add((t) => nz() * ex(t, 0.007) * 1.8); zap(0.004, 0.3, 1.0, 220, 4600); tone(280, 100, 0.09, 0.7, 0, 2.4); }
    if (kind0 === "charge") { band((t) => 300 + 3600 * t * t, 5, (t) => Math.pow(t / D, 1.5), 1.6); snaps((t) => 20 + 260 * t * t, 1800, 6500, 0.0012, 0.7, 0, D); let p = 0; add((t) => { p += (90 + 340 * t * t) / SR * TAU; return 0.4 * (t / D) * Math.tanh(3 * Math.sin(p)); }); }
  } else if (el === "frost") {
    if (kind0 === "cast") { for (const f of [1661, 2217, 2793, 3951, 4978]) add((t) => 0.17 * swell(0.42, 3)(t) * Math.sin(t * f * TAU * (1 + 0.002 * Math.sin(t * 40)))); band((t) => 6500 - 3000 * t, 2, swell(0.42, 2), 0.7); add((t) => nz() * ex(t, 0.006), 0.42, 0.47); snaps((t) => 70 * ex(Math.max(0, t - 0.42), 0.2), 2200, 7200, 0.007, 0.5, 0.42, 1.1); for (const f of [1174, 1760, 2637]) ping(f, 0.22, 0.22, 0.43); tone(240, 120, 0.12, 0.4, 0.42, 2); }
    if (kind0 === "boom") { for (let i = 0; i < 6; i++) { const t0 = i * 0.016 + R() * 0.03, f = 700 + R() * 1700; add((t) => (nz() * 0.7 + Math.sin(t * f * TAU)) * ex(t, 0.012) * 1.4, t0, t0 + 0.1); } tone(250, 74, 0.26, 1.2, 0, 2.4); low((t) => 500 + 2400 * ex(t, 0.05), (t) => ex(t, 0.13), 1.2); snaps((t) => 110 * ex(t, 0.42), 1900, 7600, 0.016, 0.42, 0.05, 1.7); band(() => 5200, 1.2, (t) => ex(t, 0.5), 0.5); drive = 1.8; }
    if (kind0 === "hit") { add((t) => (nz() + Math.sin(t * 1500 * TAU)) * ex(t, 0.009) * 1.2); snaps((t) => 130 * ex(t, 0.12), 2400, 7000, 0.009, 0.5, 0.01, 0.45); tone(290, 130, 0.08, 0.6, 0, 2); }
  } else if (el === "light") {
    if (kind0 === "cast") { for (const f of [294, 440, 587, 880, 1175]) voice(f, 0.17, 0, 1.15, 0.06); snaps((t) => 60 * ex(t, 0.4), 3000, 7600, 0.012, 0.25, 0, 1); band((t) => 1800 + 5200 * t, 1.6, (t) => ex(Math.abs(t - 0.1), 0.12), 0.7); }
    if (kind0 === "boom") { [[1, 0.9], [2, 0.7], [2.41, 0.5], [3.01, 0.4], [4.17, 0.28], [5.43, 0.2], [6.8, 0.12]].forEach(([k, v]) => ping(220 * k, 1.1 / Math.sqrt(k), v * 0.6, 0)); band((t) => 900 + 6400 * ex(t, 0.12), 0.8, (t) => Math.min(1, t * 200) * ex(t, 0.22), 1.8); tone(260, 70, 0.4, 1.2, 0, 2.4); for (const f of [294, 440, 587, 740, 880]) voice(f, 0.14, 0.05, 2.3, 0.1); snaps((t) => 50 * ex(t, 0.8), 3200, 7800, 0.014, 0.22, 0.1, 2); }
    if (kind0 === "hit") { ping(880, 0.16, 0.6, 0); ping(1760, 0.12, 0.4, 0); ping(2349, 0.1, 0.3, 0); band((t) => 5200 - 4000 * t, 1.2, (t) => ex(t, 0.08), 1.0); tone(280, 110, 0.08, 0.6, 0, 2); }
  } else if (el === "stone") {
    if (kind0 === "cast") { tone(300, 62, 0.45, 1.1, 0, 3); let a = 0; low(() => 420, (t) => { a += (R() - a) * 0.02; return Math.min(1, t / 0.1) * ex(t, 0.4) * a * 1.8; }, 1.1); snaps((t) => 60 * ex(t, 0.35), 260, 1500, 0.008, 0.7, 0.05, 1); }
    if (kind0 === "boom") { tone(360, 74, 0.5, 1.3, 0, 3.2); tone(210, 130, 0.35, 0.9, 0, 3); band((t) => 500 + 1700 * ex(t, 0.06), 1.0, (t) => ex(t, 0.16), 1.6); low((t) => 260 + 2200 * ex(t, 0.035), (t) => ex(t, 0.2), 2.0); for (let i = 0; i < 3; i++) add((t) => nz() * ex(t, 0.009) * 1.3, i * 0.03 + R() * 0.02, 0.2); snaps((t) => 34 * ex(t, 0.9), 220, 1300, 0.014, 0.8, 0.18, 2.2); low(() => 210, (t) => Math.min(1, t / 0.1) * ex(t, 0.7), 1.0); drive = 2.6; }
    if (kind0 === "hit") { tone(320, 95, 0.14, 1.3, 0, 3); low((t) => 300 + 1600 * ex(t, 0.02), (t) => ex(t, 0.07), 1.4); snaps(() => 45, 300, 1600, 0.008, 0.5, 0.04, 0.45); }
  } else if (el === "veil") {
    if (kind0 === "cast") { whisper(1.1, 0, 1.3); for (const f of [659, 988, 1319]) add((t) => 0.2 * swell(0.5, 2.6)(t) * Math.sin(t * f * TAU)); for (const f of [659, 988, 1319]) ping(f * 1.002, 0.5, 0.2, 0.5); }
    if (kind0 === "boom") { for (const f of [220, 262, 330, 392, 494]) { voice(f, 0.15, 0, 2.05, 0.3); voice(f * 1.007, 0.12, 0, 2.05, 0.4); } whisper(1.2, 0.1, 1.9); add((t) => 0.9 * swell(0.3, 3)(t) * nz() * 0.5); tone(240, 80, 0.3, 1.1, 0.3, 2.4); for (const f of [659, 988, 1480]) ping(f, 0.7, 0.22, 0.3); }
    if (kind0 === "hit") { ping(988, 0.14, 0.4, 0); ping(1486, 0.12, 0.3, 0.01); whisper(1.0, 0, 0.42); tone(250, 120, 0.09, 0.6, 0, 2); }
  } else if (el === "shadow") {
    if (kind0 === "cast") { band((t) => 300 + 2600 * t, 1.6, swell(0.4, 2.2), 1.5); whisper(0.8, 0, 0.4); tone(260, 48, 0.32, 1.3, 0.43, 3); low(() => 260, (t) => ex(t, 0.25), 0.9, 0.43); }
    if (kind0 === "boom") { band((t) => 260 + 3200 * t, 1.4, swell(0.32, 2.4), 1.7); tone(290, 40, 0.55, 1.8, 0.37, 3.4); let p = 0; add((t) => { p = (p + 58 / SR) % 1; return 0.5 * ex(t, 0.6) * Math.tanh(4 * (p * 2 - 1)) * (0.6 + 0.4 * Math.sin(t * 71)); }, 0.37); low(() => 300, (t) => ex(t, 0.4), 1.2, 0.37); whisper(1.1, 0.5, 1.5); drive = 2.2; }
    if (kind0 === "hit") { band((t) => 3800 - 6000 * t, 6, (t) => ex(t, 0.09), 1.8); tone(240, 70, 0.14, 1.1, 0.01, 3); whisper(0.5, 0.02, 0.4); }
  } else {
    if (kind0 === "cast") { let p = 0; add((t) => { if (t > 0.42) return 0; p = (p + 160 * Math.pow(15, t / 0.42) / SR) % 1; return 0.5 * (0.3 + t) * (p * 2 - 1); }); [[1, 0.5], [2.76, 0.35], [5.4, 0.2]].forEach(([k, v]) => ping(330 * k, 0.09, v, 0.42)); add((t) => nz() * ex(t, 0.006) * 1.4, 0.42, 0.47); zap(0.43, 0.32, 0.9, 260, 3800); tone(300, 100, 0.1, 0.8, 0.42, 2.6); }
    if (kind0 === "boom") { [[1, 0.8], [1.53, 0.6], [2.71, 0.5], [3.87, 0.34], [5.12, 0.24], [7.3, 0.14]].forEach(([k, v]) => ping(196 * k, 0.55 / Math.sqrt(k), v * 0.8, 0)); add((t) => nz() * ex(t, 0.01) * 1.8); zap(0.01, 0.5, 0.9, 200, 4200); tone(270, 58, 0.36, 1.4, 0, 3); band(() => 5600, 0.9, (t) => Math.min(1, t / 0.08) * ex(t, 0.45), 1.1, 0.1); snaps((t) => 60 * ex(t, 0.4), 1800, 6400, 0.003, 0.5, 0.1, 1.5); drive = 2.4; }
    if (kind0 === "hit") { [[1, 0.6], [2.76, 0.45], [5.4, 0.3]].forEach(([k, v]) => ping(410 * k, 0.07, v, 0)); zap(0, 0.26, 0.9, 300, 4400); tone(290, 110, 0.08, 0.7, 0, 2.6); }
  }
  let m = 0; for (let i = 0; i < n; i++) { o[i] = Math.tanh(o[i] * drive * 0.55); const a = Math.abs(o[i]); if (a > m) m = a; } const g = 0.96 / (m || 1), f0 = Math.floor(0.03 * SR); for (let i = 0; i < n; i++) o[i] *= g * Math.min(1, (n - i) / f0); return o;
}
const dir = path.join(__dirname, "..", "g3d", "assets", "magic"), NAMES = ["fire_burn", "storm_charge"]; ["storm", "fire", "frost", "light", "stone", "veil", "shadow", "metal"].forEach((e) => ["cast", "boom", "hit1", "hit2", "hit3"].forEach((k) => NAMES.push(e + "_" + k)));
["storm", "fire", "frost", "light", "stone", "veil", "shadow", "metal"].forEach((e) => ["crack1", "crack2", "snap1", "snap2", "snap3"].forEach((k) => NAMES.push(e + "_" + k)));
const ONLY = process.argv[2]; // e.g. "crack|snap" remakes only those
fs.mkdirSync(dir, { recursive: true });
for (const n of NAMES) { if (ONLY && !new RegExp(ONLY).test(n)) continue; const a = synth(n), b = Buffer.alloc(a.length * 2); a.forEach((v, i) => b.writeInt16LE(Math.round(clamp(v, -1, 1) * 32767), i * 2)); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(SR), "-ac", "1", "-i", "-", "-b:a", "96k", path.join(dir, n + ".mp3")], { input: b }); }
console.log(NAMES.length + " sounds");
