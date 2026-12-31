// The everyday sounds of the world (John, 31 Dec): feet on whatever you're walking on, tools at work, wind, rain, water, birds, fires and talk.
// The files come from tools/world-sounds.js. Everything goes out through the game's own sound line (__vhSfxBus), so it follows the sound switch
// and the phone's side switch the same way the music does. Classic script: defines window.VHSND.
(function () {
  "use strict";
  const R = Math.random, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), BUF = {}, LAST = {}, SETS = [];
  // how many takes there are of each sound, and how long each loop runs before it repeats
  const TAKES = { step_dirt: 4, step_grass: 4, step_stone: 4, step_wood: 4, step_snow: 4, step_water: 4, hoof: 4, chop: 3, pick: 3, sickle: 3, anvil: 3, knead: 2, loom: 2, crate: 2, thunder: 2, bird: 5, crow: 2, owl: 2, say_m: 4, say_f: 4, laugh: 2 }, LOOP = { lp_crowd: 11, lp_wind: 12, lp_leaves: 9, lp_rain: 8, lp_stream: 8, lp_fire: 7, lp_night: 8 };
  const AC = () => (window.__vhAC && window.__vhAC()) || null;
  function get(n) { // fetched and unpacked the first time it's wanted; null until then
    const b = BUF[n], ac = AC(); if (b && b.b) return b.b; if (!ac || b === 1 || b === 0) return null; BUF[n] = 1;
    fetch("g3d/assets/world/" + n + ".mp3").then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((ab) => new Promise((ok, no) => ac.decodeAudioData(ab, ok, no))).then((q) => { BUF[n] = { b: q }; }).catch(() => { BUF[n] = 0; setTimeout(() => { if (BUF[n] === 0) delete BUF[n]; }, 20000); }); return null;
  }
  const want = (k) => { const c = TAKES[k]; if (!c) get(k); else for (let i = 1; i <= c; i++) get(k + i); };
  // hush: a film is playing over the scene, so the scene goes quiet under it
  let bus = null, busAc = null, hush = 1, hT = 0;
  function out() { const ac = AC(); if (!ac) return null; if (bus && busAc === ac) return bus; const d = window.__vhSfxBus && window.__vhSfxBus(); if (!d) return null; const c = ac.createDynamicsCompressor(), g = ac.createGain(); c.threshold.value = -12; c.ratio.value = 4; c.attack.value = 0.004; c.release.value = 0.15; g.gain.value = 1.5; c.connect(g); g.connect(d); busAc = ac; return (bus = c); }
  // one sound. o: { rate, pan, wait, cut } (cut takes the top off it, for something far away)
  function play(k, vol, o) {
    try {
      const ac = AC(), d = out(); if (!ac || !d || vol < 0.012 || hush < 0.5) return false; const c = TAKES[k]; let i = c ? 1 + Math.floor(R() * c) : ""; if (c && i === LAST[k]) i = 1 + (i % c); const b = get(k + i); if (!b) { want(k); return false; } LAST[k] = i; o = o || {};
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (0.94 + R() * 0.12); g.gain.value = clamp(vol, 0, 1.3); let e = s; if (o.cut) { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.cut; e.connect(f); e = f; } e.connect(g); e = g; if (o.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(o.pan, -0.85, 0.85); e.connect(p); e = p; } e.connect(d); s.start(ac.currentTime + (o.wait || 0)); const L = V.log; L.push(k); if (L.length > 80) L.shift(); return true;
    } catch (e) { return false; }
  }
  // the ear: where you stand and which way the camera looks
  const ear = { x: 0, z: 0, yaw: 0 };
  function at(k, x, z, vol, o) { const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz), g = vol / (1 + (d / 6) * (d / 6)); if (g < 0.012) return false; const side = d > 0.5 ? (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d : 0; return play(k, g, Object.assign({ pan: side * Math.min(0.8, d / 8), cut: d > 14 ? Math.max(1300, 9000 - d * 190) : 0 }, o)); }
  // a set of loops that belong to one scene and stop with it
  function loops() {
    const L = {}, me = { dead: false,
      set(k, v, rate) { if (me.dead) return; try { const ac = AC(); if (!ac) return; let q = L[k]; v = v < 0.004 ? 0 : v; if (!q) { if (!v) return; const b = get(k), d = out(); if (!b || !d) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.12; s.loopEnd = 0.12 + LOOP[k]; g.gain.value = 0; s.connect(g); g.connect(d); s.start(ac.currentTime, 0.12 + R() * (LOOP[k] - 1)); q = L[k] = { s, g, off: 0 }; }
        q.g.gain.setTargetAtTime(v * 2.3 * hush, ac.currentTime, hush < 0.5 ? 0.15 : 0.7); if (rate) q.s.playbackRate.setTargetAtTime(rate, ac.currentTime, 1); q.v = v; if (v) q.off = 0; else if (++q.off > 60) { q.s.stop(); delete L[k]; } } catch (e) {} },
      vols: () => { const r = {}; for (const k in L) r[k] = +(L[k].v || 0).toFixed(3); return r; },
      stop() { if (me.dead) return; me.dead = true; SETS.splice(SETS.indexOf(me), 1); const ac = AC(); for (const k in L) try { if (ac) L[k].g.gain.setTargetAtTime(0, ac.currentTime, 0.2); L[k].s.stop(ac ? ac.currentTime + 1 : 0); } catch (e) {} } };
    SETS.push(me); return me;
  }
  // ---------- feet ----------
  let gone = 0, side = 0, stepAt = 0;
  // dist: metres since last frame; on: dirt, grass, stone, wood, snow, water; o: { ride, soft, run }
  function walk(dist, on, o) {
    o = o || {}; stepAt = performance.now(); if (!(dist > 0) || dist > 3) return; gone += dist; const L = o.ride ? 1.05 : o.soft ? 0.95 : o.run ? 1.5 : 1.22; if (gone < L) return; gone = Math.min(gone - L, L); side ^= 1; const v = (on === "water" ? 0.5 : on === "grass" ? 0.3 : on === "wood" ? 0.46 : 0.42) * (o.soft ? 0.32 : o.run ? 1.2 : 1), r = side ? 1 : 0.94;
    if (o.ride) { play("hoof", (on === "stone" || on === "wood" ? 0.6 : 0.36), { rate: r }); play("hoof", 0.3, { rate: r * 0.92, wait: 0.11 }); if (on !== "stone" && on !== "wood") play("step_" + on, 0.2, { rate: 0.8 }); } else play("step_" + on, v, { rate: r, pan: side ? 0.12 : -0.12 });
  }
  // ---------- work: what each stroke in g3d/townplan.js JOBS sounds like ----------
  const WORK = { chop: ["chop", 0.95], fell: ["fell", 1, "chop"], cut: ["sickle", 0.8], sheaf: ["sheaf", 0.8], dig: ["pick", 0.9], crack: ["crumble", 1, "pick"], dough: ["knead", 0.75], loaf: ["knead", 0.6], bake: ["oven", 0.8], bread: ["oven", 0.7], heat: ["bellows", 0.8], forge: ["anvil", 0.8], quench: ["quench", 0.85], weave: ["loom", 0.75], bolt: ["shears", 0.7], crate: ["crate", 0.8], uncrate: ["crate", 0.8] };
  function work(k) { const w = WORK[k]; if (!w) return false; if (w[2]) { const a = play(w[2], 0.95); return play(w[0], w[1], { wait: 0.09 }) || a; } return play(w[0], w[1]); }
  const warm = () => { for (const k in WORK) { want(WORK[k][0]); if (WORK[k][2]) want(WORK[k][2]); } };
  // ---------- a place: called every frame with what's round you ----------
  // s: { x, z, yaw, out, room, asleep, cave, realm, night, wind 0..1, rain 0..1, snow, trees 0..1, water: metres or 99, fire: metres or 99, people: [{x,z,f}] near you, talk: someone is speaking to you }
  const LOUD = { bird: { stone: 1, storm: 0.6, light: 1.2, spirit: 0.7, march: 1, ember: 0.15, frost: 0.3, metal: 0.25, shadow: 0.1 }, crow: { ember: 1, metal: 0.9, shadow: 0.8, frost: 0.7, storm: 0.5, stone: 0.3, march: 0.4 }, night: { stone: 1, light: 1, spirit: 0.8, march: 1, storm: 0.4 }, owl: { stone: 1, spirit: 1, march: 1, shadow: 0.9, frost: 0.7, light: 0.6, storm: 0.4 } };
  function place() {
    const L = loops(); let bT = 2 + R() * 4, cT = 8 + R() * 14, oT = 6 + R() * 12, sT = 1.5, k = 0, crowd = 0;
    return { L, tick(dt, s) {
      ear.x = s.x; ear.z = s.z; ear.yaw = s.yaw || 0; k -= dt; const day = 1 - clamp(s.night, 0, 1), still = 1 - clamp((s.rain || 0) * 1.4 + Math.max(0, (s.wind || 0) - 0.45) * 1.2, 0, 1), P = s.people || [];
      if (k <= 0) { k = 0.25; let c = 0; for (const p of P) { const d = Math.hypot(p.x - s.x, p.z - s.z); c += 1 / (1 + (d / 9) * (d / 9)); } crowd += ((s.room ? (s.room === "inn" ? (s.asleep ? 0 : 1) : 0) : P.length < 3 ? 0 : clamp((c - 0.8) / 6, 0, 1)) - crowd) * 0.3;
        const tk = s.talk ? 0.35 : 1; L.set("lp_crowd", crowd * (s.room === "inn" ? 0.5 : 0.42) * tk * (s.realm === "shadow" ? 0.6 : 1), 1);
        L.set("lp_stream", s.out && s.water < 14 ? 0.34 / (1 + (s.water / 3.6) * (s.water / 3.6)) : 0); L.set("lp_fire", s.fire < 14 ? (s.room ? 0.42 : 0.4) / (1 + (s.fire / 2.6) * (s.fire / 2.6)) : 0);
        L.set("lp_leaves", s.out ? (s.trees || 0) * (0.09 + 0.34 * (s.wind || 0)) : 0); L.set("lp_night", s.out ? clamp(s.night * 1.6 - 0.7, 0, 1) * still * (LOUD.night[s.realm] || 0) * 0.13 * (1 - crowd * 0.6) : 0); if (s.cave) L.set("lp_wind", 0.1, 0.8); }
      if (s.out) {
        bT -= dt; if (bT <= 0) { const w = (LOUD.bird[s.realm] || 0) * day * still * (0.55 + 0.45 * (s.trees || 0)); bT = 1.6 + R() * 5 / Math.max(0.2, w); if (w > 0.08 && day > 0.4) { const n = R() < 0.4 ? 2 : 1, pan = R() * 1.5 - 0.75; for (let i = 0; i < n; i++) play("bird", (0.06 + R() * 0.12) * Math.min(1, w + 0.2), { pan, wait: i * (0.7 + R() * 0.8), rate: 0.85 + R() * 0.3 }); } }
        cT -= dt; if (cT <= 0) { cT = 14 + R() * 26; const w = (LOUD.crow[s.realm] || 0) * day * still; if (R() < w) play("crow", 0.09 + R() * 0.09, { pan: R() * 1.5 - 0.75, cut: 3600 }); }
        oT -= dt; if (oT <= 0) { oT = 13 + R() * 24; if (s.night > 0.7 && R() < (LOUD.owl[s.realm] || 0) * still) play("owl", 0.1 + R() * 0.1, { pan: R() * 1.5 - 0.75, cut: 2600 }); }
      }
      // whoever is nearest says something now and then; in an inn, somebody laughs
      sT -= dt; if (sT <= 0) { sT = s.room === "inn" ? 2 + R() * 4 : 2.2 + R() * 6; if (!s.talk && !s.asleep) { const N = P.filter((p) => { const d = Math.hypot(p.x - s.x, p.z - s.z); return d > 1.5 && d < 15; }), p = N[Math.floor(R() * N.length)]; if (p) at(R() < (s.room === "inn" ? 0.3 : 0.07) ? "laugh" : p.f ? "say_f" : "say_m", p.x, p.z, 0.36, { rate: 0.94 + R() * 0.12 }); else if (s.room === "inn" && R() < 0.5) play("laugh", 0.12, { pan: R() - 0.5 }); } }
    }, stop() { L.stop(); } };
  }
  setInterval(() => { // a film or the title over the top of the scene
    let on = false; try { for (const v of document.querySelectorAll("video")) if (!v.paused && !v.muted && v.offsetParent !== null) on = true; const t = document.getElementById("title"); if (t && !t.hidden) on = true; } catch (e) {} const h = on ? 0 : 1; if (h === hush) return; hush = h; const ac = AC(); if (ac && !h && bus) for (const s of SETS) for (const k in s.vols()) s.set(k, s.vols()[k]);
  }, 400);
  const V = (window.VHSND = { play, at, loops, place, walk, work, warm, want, log: [], walking: () => performance.now() - stepAt < 400, sets: () => SETS.map((s) => s.vols()), have: () => Object.keys(BUF).filter((n) => BUF[n] && BUF[n].b).length });
})();
