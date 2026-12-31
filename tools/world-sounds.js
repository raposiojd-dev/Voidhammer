// Makes the everyday sounds in g3d/assets/world (needs node and ffmpeg):  node tools/world-sounds.js [name pattern]
// Footsteps, tools, weather, birds and voices, each worked out sample by sample like tools/magic-sounds.js: no recordings and no AI.
// A phone speaker has nothing under 150 Hz, so every knock carries its weight between 150 and 500. Loops repeat exactly, with a little of
// the start written again past the end, so g3d/worldsound.js can loop inside the file and never touch the gap an mp3 leaves at its edges.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process"), R = Math.random, SR = 44100, TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const nz = () => R() * 2 - 1, ex = (t, k) => Math.exp(-t / k), rr = (a, b) => a + (b - a) * R();
function kit(D, wrap) {
  const n = Math.floor(D * SR), o = new Float32Array(n);
  const add = (f, t0, len) => { const a = Math.floor((t0 || 0) * SR), m = Math.floor((len === undefined ? D - (t0 || 0) : len) * SR); for (let i = 0; i < m; i++) { let q = a + i; if (q >= n) { if (!wrap) break; q %= n; } if (q >= 0) o[q] += f(i / SR); } };
  // noise through a resonant band that can move
  const band = (fc, q, env, v, t0, len) => { let lo = 0, bp = 0; add((t) => { const f = 2 * Math.sin(Math.PI * Math.min(SR * 0.16, typeof fc === "function" ? fc(t) : fc) / SR); lo += f * bp; bp += f * (nz() - lo - bp / q); return v * env(t) * bp; }, t0, len); };
  const knock = (f0, f1, tau, v, t0, drive) => { let p = 0; add((t) => { p += (f1 + (f0 - f1) * ex(t, tau * 0.4)) / SR * TAU; const s = Math.sin(p) * Math.min(1, t * 900); return v * ex(t, tau) * (drive ? Math.tanh(s * drive) : s); }, t0, tau * 7); };
  const ping = (f, tau, v, t0) => add((t) => v * ex(t, tau) * Math.sin(t * f * TAU) * Math.min(1, t * 1500), t0, tau * 7);
  const grit = (cnt, t0, len, f0, f1, tau, v) => { for (let i = 0; i < cnt; i++) { const at = t0 + R() * len, f = f0 * Math.pow(f1 / f0, R()), a = v * rr(0.25, 1), T = tau * rr(0.5, 1.5); let last = 0; add((t) => { const w = nz(), h = w - last * 0.6; last = w; return a * ex(t, T) * (h * 0.7 + 0.5 * Math.sin(t * f * TAU)); }, at, T * 5); } };
  return { o, n, add, band, knock, ping, grit };
}
// one person talking a room away: a buzzing throat through three moving mouth shapes, in syllables, saying nothing at all
const VOW = [[730, 1090, 2440], [530, 1840, 2480], [390, 1990, 2550], [570, 840, 2410], [440, 1020, 2240], [300, 870, 2240], [490, 1350, 1690], [660, 1720, 2410]];
function talk(k, t0, len, f0, v, bright) {
  let at = 0; while (at < len) {
    const words = 3 + Math.floor(R() * 7), top = rr(1.08, 1.3); for (let w = 0; w < words && at < len; w++) {
      const L = rr(0.1, 0.25), A = VOW[Math.floor(R() * 8)], B = VOW[Math.floor(R() * 8)], sz = f0 > 160 ? 1.16 : 1, fall = top - 0.32 * w / words, st = rr(0.96, 1.08), S = [0, 1, 2].map(() => [0, 0]); let ph = R(), amp = v * rr(0.55, 1);
      k.add((t) => { const u = t / L, e = Math.min(1, u * 7) * Math.min(1, (1 - u) * 4); ph = (ph + f0 * fall * st * (1 + 0.05 * Math.sin(u * 3)) / SR) % 1; const src = (Math.pow(1 - ph, 2) - 0.33) * 1.2 + nz() * 0.07; let y = 0; for (let q = 0; q < 3; q++) { const f = 2 * Math.sin(Math.PI * (A[q] + (B[q] - A[q]) * u) * sz / SR), s = S[q]; s[0] += f * s[1]; s[1] += f * (src - s[0] - s[1] / [9, 11, 13][q]); y += s[1] * [1, 0.6, 0.28 * bright][q]; } return amp * e * y; }, t0 + at, L);
      if (R() < 0.4) k.band(rr(2600, 5200), 1.4, (t) => Math.sin(Math.min(1, t / 0.06) * Math.PI), v * 0.35 * bright, t0 + at - 0.03, 0.06);
      at += L + rr(0.0, 0.07);
    } at += rr(0.25, 1.1);
  }
}
const chirp = (k, t0, f0, f1, len, v, warble) => { let p = 0; k.add((t) => { const u = t / len; p += (f0 + (f1 - f0) * u + (warble ? Math.sin(t * warble * TAU) * f0 * 0.09 : 0)) / SR * TAU; return v * Math.sin(u * Math.PI) * (Math.sin(p) + 0.15 * Math.sin(2 * p)); }, t0, len); };
const bell = (u) => Math.sin(clamp(u, 0, 1) * Math.PI);
const M = {}; // name: [seconds, make(k), loop, how loud the finished file peaks]
const many = (name, c, D, f, pk) => { for (let i = 1; i <= c; i++) M[name + i] = [D, f, 0, pk]; };
// ---------- feet: heel, then toe, on whatever is underfoot ----------
const heel = (k, f, v) => { k.knock(f * rr(0.9, 1.1), f * 0.55, 0.035, v, 0, 1.6); };
many("step_dirt", 4, 0.26, (k) => { heel(k, 290, 0.7); k.band((t) => 900 - 1500 * t, 1, (t) => ex(t, 0.035), 0.9, 0, 0.2); k.grit(16, 0.01, 0.11, 900, 3200, 0.0025, 0.5); });
many("step_grass", 4, 0.3, (k) => { heel(k, 230, 0.45); k.band((t) => 2400 + 1400 * Math.sin(t * 20), 0.8, (t) => bell(t / 0.17) * 0.8, 0.8, 0, 0.17); k.band(4600, 1, (t) => bell(t / 0.1), 0.5, 0.08, 0.1); k.grit(9, 0.02, 0.14, 1500, 4200, 0.003, 0.3); });
many("step_stone", 4, 0.24, (k) => { heel(k, 420, 0.8); k.ping(rr(900, 1250), 0.012, 0.7, 0); k.ping(rr(1900, 2500), 0.007, 0.5, 0); k.band(2600, 0.9, (t) => ex(t, 0.02), 0.8, 0.055, 0.12); k.grit(6, 0.03, 0.09, 1800, 4000, 0.002, 0.35); });
many("step_wood", 4, 0.3, (k) => { heel(k, 260, 1.0); k.ping(rr(300, 380), 0.045, 0.7, 0); k.ping(rr(560, 700), 0.028, 0.45, 0); k.band(1300, 1, (t) => ex(t, 0.018), 0.6, 0, 0.1); k.knock(330, 210, 0.03, 0.4, rr(0.07, 0.1)); });
many("step_snow", 4, 0.34, (k) => { heel(k, 210, 0.35); for (let i = 0; i < 26; i++) { const u = i / 26; k.grit(3, u * 0.2, 0.012, 1300, 3400, 0.0035, 0.75 * bell(u * 0.9 + 0.1)); } k.band((t) => 1500 + 2600 * t, 2.2, (t) => bell(t / 0.22), 0.7, 0, 0.22); });
many("step_water", 4, 0.42, (k) => { k.band((t) => 700 + 2600 * bell(t / 0.2), 1.1, (t) => ex(t, 0.07), 1.2, 0, 0.4); heel(k, 250, 0.4); for (let i = 0; i < 7; i++) { const f = rr(500, 1500); chirp(k, rr(0.04, 0.26), f, f * rr(1.3, 1.9), rr(0.02, 0.05), rr(0.15, 0.4)); } });
many("hoof", 4, 0.22, (k) => { k.knock(rr(420, 520), 240, 0.03, 1, 0, 2); k.ping(rr(780, 960), 0.018, 0.7, 0); k.band(1700, 1, (t) => ex(t, 0.02), 0.8, 0, 0.1); k.grit(5, 0.02, 0.08, 900, 2600, 0.003, 0.3); });
// ---------- work ----------
many("chop", 3, 0.55, (k) => { k.add((t) => nz() * ex(t, 0.004) * 1.5, 0, 0.03); k.knock(430, 190, 0.06, 1.2, 0, 2.6); for (const f of [310, 505, 790, 1240]) k.ping(f * rr(0.95, 1.05), 0.05, 0.4, 0); k.band((t) => 2600 * ex(t, 0.05) + 700, 1, (t) => ex(t, 0.04), 1, 0, 0.3); k.grit(12, 0.05, 0.3, 900, 3000, 0.005, 0.35); });
M.fell = [2.9, (k) => { let g = 0; for (let i = 0; i < 34; i++) { g += rr(0.012, 0.075) * (1 - i / 60); k.grit(3, g, 0.01, 500, 2400, 0.009, 0.35 + i / 45); } k.band((t) => 420 + 300 * t, 7, (t) => Math.pow(t / 1.1, 2) * (0.6 + 0.4 * Math.sin(t * 90)), 1.2, 0.05, 1.1); k.band((t) => 1400 + 2200 * t, 0.8, (t) => bell(t / 1.0), 1.1, 0.75, 1.0); k.knock(300, 95, 0.28, 1.8, 1.62, 3); k.band(700, 0.8, (t) => ex(t, 0.18), 2.0, 1.62, 1.2); k.grit(70, 1.62, 0.8, 500, 3200, 0.007, 0.7); k.band(3200, 0.8, (t) => ex(t, 0.3), 0.7, 1.7, 1.1); }];
many("pick", 3, 0.6, (k) => { k.add((t) => nz() * ex(t, 0.003) * 1.6, 0, 0.02); for (const [f, v] of [[1480, 0.6], [2310, 0.5], [3620, 0.35], [5150, 0.2]]) k.ping(f * rr(0.93, 1.07), 0.07, v, 0); k.knock(380, 170, 0.045, 1, 0, 2.4); k.grit(22, 0.03, 0.4, 600, 2600, 0.006, 0.5); });
M.crumble = [1.5, (k) => { k.knock(340, 110, 0.16, 1.5, 0, 3); k.band((t) => 500 + 1700 * ex(t, 0.1), 0.9, (t) => ex(t, 0.25), 1.6, 0, 1.2); for (let i = 0; i < 16; i++) { const t0 = Math.pow(R(), 1.6) * 1.1; k.knock(rr(240, 620), rr(150, 260), 0.03, rr(0.25, 0.8) * (1 - t0 * 0.6), t0, 2); } k.grit(90, 0, 1.2, 500, 2800, 0.005, 0.5); }];
many("sickle", 3, 0.42, (k) => { k.band((t) => 2600 + 5200 * bell(t / 0.2), 2.4, (t) => bell(t / 0.2), 1, 0, 0.2); k.ping(rr(3400, 4100), 0.09, 0.14, 0.06); k.grit(38, 0.08, 0.15, 1800, 5200, 0.0028, 0.8); k.band(3300, 0.9, (t) => bell(t / 0.24), 0.7, 0.12, 0.26); });
M.sheaf = [0.8, (k) => { for (const t0 of [0, 0.2, 0.42]) { k.band((t) => 2400 + 2600 * t, 0.8, (t) => bell(t / 0.24), 0.9, t0, 0.24); k.grit(26, t0, 0.22, 1600, 5000, 0.003, 0.5); } k.knock(230, 140, 0.05, 0.6, 0.58, 1.8); }];
many("anvil", 3, 1.1, (k) => { k.add((t) => nz() * ex(t, 0.002) * 1.4, 0, 0.02); const f = rr(0.98, 1.03); for (const [q, v, a] of [[1130, 0.5, 0.22], [2240, 0.55, 0.3], [3370, 0.42, 0.2], [4710, 0.25, 0.13], [6400, 0.14, 0.08]]) k.ping(q * f, a, v, 0); k.knock(420, 230, 0.035, 0.9, 0, 2); if (R() < 0.6) for (const q of [2240, 3370]) k.ping(q * f, 0.1, 0.12, 0.17); });
M.quench = [1.6, (k) => { k.band((t) => 5200 - 1900 * t, 0.7, (t) => Math.min(1, t * 40) * ex(t, 0.45), 1.6, 0, 1.6); for (let i = 0; i < 26; i++) { const f = rr(280, 1100); chirp(k, 0.05 + R() * 1.0, f, f * 1.5, rr(0.02, 0.05), rr(0.15, 0.4)); } k.knock(320, 170, 0.05, 0.5, 0); }];
M.bellows = [1.3, (k) => { k.band((t) => 420 + 700 * bell(t / 0.6), 1.2, (t) => bell(t / 0.6), 1.4, 0, 0.6); k.band((t) => 700 + 900 * bell(t / 0.6), 0.9, (t) => bell(t / 0.6), 1.2, 0.6, 0.65); k.grit(30, 0.6, 0.6, 900, 4200, 0.003, 0.5); k.band((t) => 520 + 120 * t, 14, (t) => bell(t / 0.25), 0.4, 0.5, 0.25); }];
many("knead", 2, 0.42, (k) => { k.knock(250, 130, 0.07, 1.1, 0, 2); k.band((t) => 900 - 1100 * t, 1, (t) => ex(t, 0.07), 1.1, 0, 0.3); k.band(2300, 1, (t) => bell(t / 0.16), 0.4, 0.14, 0.16); });
M.oven = [1.0, (k) => { k.band((t) => 900 + 500 * t, 3, (t) => bell(t / 0.4), 0.9, 0, 0.4); k.knock(330, 170, 0.09, 1.1, 0.42, 2.4); k.ping(740, 0.12, 0.3, 0.42); k.grit(16, 0.5, 0.45, 900, 3600, 0.004, 0.5); }];
many("loom", 2, 0.5, (k) => { k.band((t) => 1500 + 2200 * t, 1.6, (t) => bell(t / 0.16), 0.7, 0, 0.16); for (const t0 of [0.16, 0.27]) { k.knock(rr(380, 460), 230, 0.035, 1, t0, 2); k.ping(rr(620, 820), 0.03, 0.5, t0); } });
M.shears = [0.6, (k) => { for (const t0 of [0, 0.2, 0.4]) { k.band((t) => 3400 + 9000 * t, 2, (t) => bell(t / 0.12), 0.9, t0, 0.12); k.ping(3900, 0.03, 0.3, t0 + 0.11); } }];
many("crate", 2, 0.5, (k) => { k.knock(300, 150, 0.08, 1.2, 0, 2.6); for (const f of [260, 410, 690]) k.ping(f * rr(0.95, 1.05), 0.05, 0.5, 0); k.band(1100, 1, (t) => ex(t, 0.04), 0.8, 0, 0.2); k.knock(360, 200, 0.04, 0.6, 0.12, 2); });
many("thunder", 2, 4.6, (k) => { k.add((t) => nz() * ex(t, 0.012) * 0.7, 0, 0.1); for (let i = 0; i < 9; i++) { const t0 = Math.pow(R(), 1.5) * 1.7; k.band((t) => 260 + 900 * ex(t, 0.12), 0.8, (t) => Math.min(1, t * 30) * ex(t, rr(0.2, 0.5)), rr(0.9, 2) * (1 - t0 * 0.35), t0, 2.2); k.knock(rr(180, 260), rr(70, 110), 0.3, rr(0.4, 0.9), t0, 2.6); } k.band(210, 0.8, (t) => Math.min(1, t * 3) * ex(t, 1.2) * (0.6 + 0.4 * Math.sin(t * 9 + Math.sin(t * 23))), 3, 0.1, 4.4); });
// ---------- birds, by day and night ----------
many("bird", 5, 1.6, (k) => { const s = Math.floor(R() * 4), f = rr(2600, 4300); let t = 0.02; const c = 3 + Math.floor(R() * 5); for (let i = 0; i < c && t < 1.35; i++) { const L = rr(0.05, 0.15); if (s === 0) chirp(k, t, f * 1.25, f, L, 0.8); else if (s === 1) chirp(k, t, f, f * (i % 2 ? 0.8 : 1.2), L, 0.8, 26); else if (s === 2) { chirp(k, t, f * 0.8, f * 1.3, L * 0.5, 0.7); chirp(k, t + L * 0.5, f * 1.3, f * 0.9, L * 0.6, 0.7); } else chirp(k, t, f * (1 - i * 0.06), f * (0.95 - i * 0.06), L, 0.8, 40); t += L + rr(0.03, 0.12); } }, 0.8);
many("crow", 2, 1.3, (k) => { let t = 0; for (let i = 0; i < 2; i++) { const L = rr(0.24, 0.36), f = rr(480, 560); let p = 0; k.add((q) => { const u = q / L; p = (p + (f + 90 * bell(u)) / SR) % 1; return bell(Math.pow(u, 0.7)) * Math.tanh(((p * 2 - 1) + nz() * 0.7) * 1.4) * 0.5; }, t, L); k.band(1500, 2, (q) => bell(q / L), 0.9, t, L); t += L + rr(0.18, 0.32); } }, 0.8);
many("owl", 2, 2.2, (k) => { [[0, 0.22], [0.42, 0.16], [0.66, 0.16], [1.05, 0.7]].forEach(([t0, L]) => { const f = rr(395, 410); let p = 0; k.add((t) => { p += (f + 22 * bell(t / L)) / SR * TAU; return 0.8 * bell(Math.pow(t / L, 0.8)) * (Math.sin(p) + 0.22 * Math.sin(2 * p) + nz() * 0.03); }, t0, L); }); }, 0.8);
// ---------- voices close by: a few words from someone, never words ----------
["m", "f"].forEach((s) => many("say_" + s, 4, 1.7, (k) => { talk(k, 0.02, 1.15, s === "m" ? rr(98, 138) : rr(178, 232), 1, 1); }, 0.85));
many("laugh", 2, 1.3, (k) => { const f0 = rr(150, 240); for (let i = 0; i < 6; i++) { const S = [0, 0]; let p = 0; k.add((t) => { p = (p + f0 * (1.25 - i * 0.06) / SR) % 1; const src = Math.pow(1 - p, 2) - 0.33 + nz() * 0.25, f = 2 * Math.sin(Math.PI * 760 / SR); S[0] += f * S[1]; S[1] += f * (src - S[0] - S[1] / 5); return S[1] * bell(t / 0.11) * (1 - i * 0.1); }, 0.03 + i * 0.17, 0.11); } }, 0.8);
// ---------- loops ----------
M.lp_crowd = [11, (k) => { for (let i = 0; i < 15; i++) talk(k, R() * 11, 9.5, i % 5 < 3 ? rr(92, 145) : rr(172, 235), rr(0.25, 0.8), 0.45); }, 1, 0.8];
M.lp_wind = [12, (k) => { const g = (a, b, c) => (t) => 0.5 + 0.28 * Math.sin(t / 12 * TAU * a + c) + 0.22 * Math.sin(t / 12 * TAU * b + c * 2); const A = g(1, 3, 0.4), B = g(2, 5, 2), C = g(3, 4, 4); k.band((t) => 330 + 240 * A(t), 1.6, (t) => A(t), 2, 0, 12); k.band((t) => 680 + 420 * B(t), 2.6, (t) => B(t) * B(t), 1.2, 0, 12); k.band((t) => 1500 + 700 * C(t), 1, (t) => C(t) * 0.5, 0.5, 0, 12); }, 1, 0.8];
M.lp_leaves = [9, (k) => { const G = (t) => 0.45 + 0.3 * Math.sin(t / 9 * TAU) + 0.25 * Math.sin(t / 9 * TAU * 3 + 1); k.band((t) => 3300 + 900 * G(t), 0.7, G, 1, 0, 9); for (let i = 0; i < 900; i++) { const t0 = R() * 9; if (R() < G(t0)) k.grit(1, t0, 0, 2200, 5600, 0.003, 0.35); } }, 1, 0.7];
M.lp_rain = [8, (k) => { k.band(3800, 0.55, () => 1, 0.55, 0, 8); k.band(1100, 0.7, () => 1, 0.3, 0, 8); k.grit(2600, 0, 8, 1400, 6000, 0.0016, 0.55); for (let i = 0; i < 150; i++) { const f = rr(700, 2200); chirp(k, R() * 8, f, f * 1.4, rr(0.01, 0.025), rr(0.1, 0.4)); } }, 1, 0.8];
M.lp_stream = [8, (k) => { k.band((t) => 900 + 200 * Math.sin(t / 8 * TAU * 5), 0.8, () => 1, 0.4, 0, 8); k.band(2600, 0.8, () => 1, 0.18, 0, 8); for (let i = 0; i < 620; i++) { const f = 320 * Math.pow(5, R()); chirp(k, R() * 8, f, f * rr(1.1, 1.7), rr(0.02, 0.08), rr(0.08, 0.35)); } }, 1, 0.75];
M.lp_fire = [7, (k) => { k.band((t) => 420 + 120 * Math.sin(t / 7 * TAU * 3), 0.9, (t) => 0.7 + 0.3 * Math.sin(t / 7 * TAU * 4), 0.7, 0, 7); for (let i = 0; i < 90; i++) k.grit(1 + Math.floor(R() * 5), R() * 7, 0.03, 900, 3800, 0.003, rr(0.3, 1.2)); }, 1, 0.8];
M.lp_night = [8, (k) => { [[4150, 8, 0.4], [4620, 6, 0.28], [3780, 10, 0.2]].forEach(([f, c, v], q) => { for (let i = 0; i < c; i++) for (let j = 0; j < 3; j++) chirp(k, i * 8 / c + j * 0.045 + q * 0.31, f, f * 1.01, 0.034, v); }); k.band(5200, 3, () => 1, 0.03, 0, 8); }, 1, 0.6];
module.exports = M;
const dir = path.join(__dirname, "..", "g3d", "assets", "world"), ONLY = process.argv[2]; fs.mkdirSync(dir, { recursive: true }); let c = 0;
for (const n in M) { if (ONLY && !new RegExp(ONLY).test(n)) continue; const [D, f, loop, pk] = M[n], k = kit(D, loop); f(k); let o = k.o, m = 0, e = 0;
  { const a = Math.exp(-TAU * 90 / SR); let x0 = 0, y0 = 0; for (let i = 0; i < o.length; i++) { const x = o[i]; y0 = a * (y0 + x - x0); x0 = x; o[i] = y0; } } // nothing down there a phone can play
  for (let i = 0; i < o.length; i++) e += o[i] * o[i]; if (loop) { const g = 0.16 / Math.sqrt(e / o.length); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * g); } else { for (let i = 0; i < o.length; i++) m = Math.max(m, Math.abs(o[i])); for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] / m * 1.7) / Math.tanh(1.7) * (pk || 0.95); const z = Math.min(o.length, 0.04 * SR | 0); for (let i = 0; i < z; i++) o[o.length - 1 - i] *= i / z; }
  if (loop) { const x = Math.floor(0.4 * SR), q = new Float32Array(o.length + x); q.set(o); q.set(o.subarray(0, x), o.length); o = q; }
  const b = Buffer.alloc(o.length * 2); o.forEach((v, i) => b.writeInt16LE(Math.round(clamp(v, -1, 1) * 32767), i * 2)); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(SR), "-ac", "1", "-i", "-", "-b:a", loop ? "80k" : "72k", path.join(dir, n + ".mp3")], { input: b }); c++; }
console.log(c + " sounds");
