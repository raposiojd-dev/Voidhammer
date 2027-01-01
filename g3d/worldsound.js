// The everyday sounds of the world (John, 31 Dec): feet on whatever you're walking on, tools at work, wind, rain, water, birds, fires and talk.
// They are recordings, cut and layered by tools/real-sounds.py. Everything goes out through the game's own sound line (__vhSfxBus), so it follows the sound switch
// and the phone's side switch the same way the music does. Classic script: defines window.VHSND.
(function () {
  "use strict";
  const R = Math.random, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), BUF = {}, LAST = {}, SETS = [];
  // how many takes there are of each sound, and how long each loop runs before it repeats
  const TAKES = { step_dirt: 5, step_grass: 5, step_stone: 5, step_wood: 5, step_snow: 5, step_water: 4, hoof: 6, hoofs: 5, tack: 4, chop: 3, pick: 4, sickle: 2, anvil: 4, knead: 3, loom: 3, crate: 3, thunder: 3, bird: 5, crow: 2, owl: 2, wolf: 2, hen: 3, rooster: 2, pig: 3, sheep: 2, dog: 3, cat: 2, laugh: 2, cups: 3, hit: 4, hurt: 4, thud: 4, clash: 8, clank: 5, swing: 3, kill: 2, shoot: 2, coin: 2, door: 2, click: 2, titan_groan: 3, titan_step: 2, grunt: 8, oof: 6, yell: 8, dying: 5, fgrunt: 3, foof: 4, warcry: 2 }, LOOP = { lp_crowd: 13, lp_wind: 13, lp_leaves: 12, lp_rain: 13, lp_stream: 5.8, lp_fire: 13, lp_night: 13, lp_battle: 13, lp_shout: 13, lp_brawl: 13 };
  // In the iPhone app the phone plays the effects itself (app/ios/App/App/AppDelegate.swift, VHSound). A web page's sound engine on an iPhone can say it is
  // running and still be silent; the music gets through because it is an ordinary player. On the web this is null and everything goes through the page as before
  const NH = (() => { try { return (window.webkit && webkit.messageHandlers && webkit.messageHandlers.vhsnd) || null; } catch (e) { return null; } })(), fxOn = () => !(window.VHFD && VHFD.sfxOn && !VHFD.sfxOn());
  const FXV = () => (window.VHVOL ? VHVOL.fx() : 0.16); let fxRev = 0; // the effects slider, g3d/display.js
  const NAT = NH && { on: fxOn, post: (m) => { try { if (m.a === "play" || m.a === "loop") m.v *= FXV(); NH.postMessage(m); } catch (e) {} } }; window.VHNAT = NAT;
  // a song the phone plays, wearing the few parts of a web audio element and its volume line that the music code uses
  if (NAT) {
    let mast = 0.5, vn = 0, vd = null; const SONG = {};
    const push = (q, t) => { const v = Math.min(1, q.v * mast * (window.VHVOL ? VHVOL.mus() : 1)); if (Math.abs(v - q.sent) < 0.004) return; q.sent = v; NAT.post({ a: "songvol", f: q.f, v, t }); };
    NAT.master = (v) => { if (Math.abs(v - mast) < 0.004) return; mast = v; for (const k in SONG) push(SONG[k], 0.5); };
    NAT.remix = () => { for (const k in SONG) push(SONG[k], 0.15); };
    NAT.song = (f) => { if (SONG[f]) return SONG[f].o; const q = SONG[f] = { f, v: 0, sent: 0, on: false, at: 0, t0: 0, dur: 0, seek: null }, param = { setTargetAtTime() {}, value: 0 }, pos = () => { const p = q.on ? q.at + (performance.now() - q.t0) / 1000 : q.at; return q.dur ? p % q.dur : p; };
      const a = { get paused() { return !q.on; }, get currentTime() { return pos(); }, set currentTime(v) { q.at = q.seek = v; q.t0 = performance.now(); }, play(o) { q.t0 = performance.now() + ((o && o.w) || 0) * 1000; q.on = true; const m = { a: "songplay", f, w: (o && o.w) || 0, once: !!(o && o.once) }; if (q.seek !== null) m.s = q.seek; q.seek = null; NAT.post(m); q.sent = -1; push(q, 0.4); return Promise.resolve(); }, pause() { q.at = pos(); q.on = false; NAT.post({ a: "songpause", f }); } };
      return (q.o = { a, g: { gain: { setTargetAtTime(v, n, tc) { q.v = v < 0.001 ? 0 : v; push(q, Math.max(0.15, tc * 2.5)); } } }, lp: { frequency: param }, ls: { gain: param }, on: false, t: 0, base: 0.8 }); };
    // one line of speech; done is called when it has been said, or soon after if it can't be
    NAT.say = (f, v, done) => { const n = ++vn, me = { n }; const end = () => { if (vd === me) { vd = null; clearTimeout(me.t); done(); } }; me.t = setTimeout(end, 2500); me.got = (d) => { clearTimeout(me.t); me.t = setTimeout(end, d * 1000 + 60); }; vd = me; NAT.post({ a: "voice", f, v, n }); return () => { clearTimeout(me.t); if (vd === me) { vd = null; NAT.post({ a: "hush" }); } }; };
    window.__vhNatMsg = (d) => { if (d.k === "song" && SONG[d.f]) SONG[d.f].dur = d.dur; else if (d.k === "voice" && vd && vd.n === d.n) vd.got(d.dur); };
  }
  if (NAT) { NAT.post({ a: "reset" }); let was = true; setInterval(() => { const o = fxOn(); if (was && !o) NAT.post({ a: "quiet" }); was = o; }, 300); }
  let loopN = 0; const NEAR = { step: 2.2, hoof: 1.7, hoofs: 1.6, tack: 1.3, swing: 1.8, click: 1.5 }; // small sounds right beside you, lifted so a song doesn't bury them on a phone
  const AC = () => (window.__vhAC && window.__vhAC()) || null;
  function get(n) { // fetched and unpacked the first time it's wanted; null until then
    const b = BUF[n], ac = AC(); if (b && b.b) return b.b; if (!ac || b === 1 || b === 0) return null; BUF[n] = 1;
    fetch("g3d/assets/world/" + n + ".mp3").then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((ab) => new Promise((ok, no) => ac.decodeAudioData(ab, ok, no))).then((q) => { BUF[n] = { b: q }; }).catch(() => { BUF[n] = 0; setTimeout(() => { if (BUF[n] === 0) delete BUF[n]; }, 20000); }); return null;
  }
  const want = (k) => { const c = TAKES[k]; if (NAT) { const l = []; if (!c) l.push("world/" + k); else for (let i = 1; i <= c; i++) l.push("world/" + k + i); NAT.post({ a: "warm", l }); return; } if (!c) get(k); else for (let i = 1; i <= c; i++) get(k + i); };
  // hush: a film is playing over the scene, so the scene goes quiet under it
  let bus = null, busAc = null, hush = 1, hT = 0;
  function out() { const ac = AC(); if (!ac) return null; if (bus && busAc === ac) return bus; const d = window.__vhSfxBus && window.__vhSfxBus(); if (!d) return null; const c = ac.createDynamicsCompressor(), g = ac.createGain(); c.threshold.value = -12; c.ratio.value = 4; c.attack.value = 0.004; c.release.value = 0.15; g.gain.value = 1.9; c.connect(g); g.connect(d); busAc = ac; return (bus = c); }
  // one sound. o: { rate, pan, wait, cut } (cut takes the top off it, for something far away)
  function play(k, vol, o) {
    try {
      if (NAT) { if (!fxOn() || vol < 0.012 || hush < 0.5) return false; o = o || {}; const c = TAKES[k]; let i = c ? 1 + Math.floor(R() * c) : ""; if (c && i === LAST[k]) i = 1 + (i % c); LAST[k] = i; NAT.post({ a: "play", f: "world/" + k + i, v: Math.min(1, vol * (o.cut ? 0.8 : 1.15) * (NEAR[/^step_/.test(k) ? "step" : k] || 1)), p: o.pan || 0, w: o.wait || 0 }); V.log.push(k + i); if (V.log.length > 60) V.log.shift(); return true; }
      const ac = AC(), d = out(); if (!ac || !d || vol < 0.012 || hush < 0.5) return false; const c = TAKES[k]; let i = c ? 1 + Math.floor(R() * c) : ""; if (c && i === LAST[k]) i = 1 + (i % c); const b = get(k + i); if (!b) { want(k); const t9 = (o && o.t9) || 0; if (t9 < 3 && !/^step_|^hoof/.test(k)) setTimeout(() => play(k, vol, Object.assign({}, o, { t9: t9 + 1 })), 160); return false; } // still on its way: a moment late beats never
      LAST[k] = i; o = o || {};
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = (o.rate || 1) * (0.94 + R() * 0.12); g.gain.value = clamp(vol, 0, 1.3); let e = s; if (o.cut) { const f = ac.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.cut; e.connect(f); e = f; } e.connect(g); e = g; if (o.pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(o.pan, -0.85, 0.85); e.connect(p); e = p; } e.connect(d); s.start(ac.currentTime + (o.wait || 0)); const L = V.log; L.push(k); if (L.length > 80) L.shift(); return true;
    } catch (e) { return false; }
  }
  // the ear: where you stand and which way the camera looks
  const ear = { x: 0, z: 0, yaw: 0 };
  function at(k, x, z, vol, o) { const dx = x - ear.x, dz = z - ear.z, d = Math.hypot(dx, dz), g = vol / (1 + (d / 6) * (d / 6)); if (g < 0.012) return false; const side = d > 0.5 ? (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d : 0; return play(k, g, Object.assign({ pan: side * Math.min(0.8, d / 8), cut: d > 14 ? Math.max(1300, 9000 - d * 190) : 0 }, o)); }
  // a set of loops that belong to one scene and stop with it
  function loops() {
    const L = {}, me = { dead: false,
      set(k, v, rate) { if (me.dead) return; if (NAT) { v = v < 0.004 || !fxOn() ? 0 : v; let q = L[k]; if (!q) { if (!v) return; q = L[k] = { id: "l" + ++loopN, v: -1, off: 0 }; } const w = Math.min(1, v * 2.6 * hush); if (Math.abs(w - q.v) > 0.004 || (w > 0) !== (q.v > 0) || q.rv !== fxRev) { q.rv = fxRev; q.v = w; q.r = v; NAT.post({ a: "loop", id: q.id, f: "world/" + k, v: w, s: 0.12 + R() * 3, t: hush < 0.5 ? 0.2 : 0.8 }); } if (v) q.off = 0; else if (++q.off > 60) { NAT.post({ a: "stop", id: q.id }); delete L[k]; } return; } try { const ac = AC(); if (!ac) return; let q = L[k]; v = v < 0.004 ? 0 : v; if (!q) { if (!v) return; const b = get(k), d = out(); if (!b || !d) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = 0.12; s.loopEnd = 0.12 + LOOP[k]; g.gain.value = 0; s.connect(g); g.connect(d); s.start(ac.currentTime, 0.12 + R() * (LOOP[k] - 1)); q = L[k] = { s, g, off: 0 }; }
        q.g.gain.setTargetAtTime(v * 3.4 * hush, ac.currentTime, hush < 0.5 ? 0.15 : 0.7); if (rate) q.s.playbackRate.setTargetAtTime(rate, ac.currentTime, 1); q.v = v; if (v) q.off = 0; else if (++q.off > 60) { q.s.stop(); delete L[k]; } } catch (e) {} },
      vols: () => { const r = {}; for (const k in L) r[k] = +((NAT ? L[k].r : L[k].v) || 0).toFixed(3); return r; },
      stop() { if (me.dead) return; me.dead = true; SETS.splice(SETS.indexOf(me), 1); if (NAT) { for (const k in L) NAT.post({ a: "stop", id: L[k].id }); return; } const ac = AC(); for (const k in L) try { if (ac) L[k].g.gain.setTargetAtTime(0, ac.currentTime, 0.2); L[k].s.stop(ac ? ac.currentTime + 1 : 0); } catch (e) {} } };
    SETS.push(me); return me;
  }
  // ---------- feet ----------
  let gone = 0, side = 0, stepAt = 0;
  // dist: metres since last frame; on: dirt, grass, stone, wood, snow, water; o: { ride, soft, run }
  function walk(dist, on, o) {
    o = o || {}; stepAt = performance.now(); if (!(dist > 0) || dist > 3) return; gone += dist; const L = o.ride ? 1.05 : o.soft ? 0.95 : o.run ? 1.5 : 1.22; if (gone < L) return; gone = Math.min(gone - L, L); side ^= 1; const v = (on === "water" ? 0.5 : on === "grass" ? 0.3 : on === "wood" ? 0.46 : 0.42) * (o.soft ? 0.32 : o.run ? 1.2 : 1), r = side ? 1 : 0.94;
    if (o.ride) { play("hoof", (on === "stone" || on === "wood" ? 0.6 : 0.36), { rate: r }); play("hoof", 0.3, { rate: r * 0.92, wait: 0.11 }); if (on !== "stone" && on !== "wood") play("step_" + on, 0.2, { rate: 0.8 }); } else play("step_" + on, v, { rate: r, pan: side ? 0.12 : -0.12 });
  }
  // a ridden horse: one call as each foot lands (the picture says when). foot 0 to 3, the last being the one that carries the weight; gal: galloping; mps: how fast, so it softens as the horse pulls up
  let hofT = 0;
  function hoof(on, foot, gal, mps, vol, pan, cut) {
    const t = performance.now(), v = vol === undefined ? 1 : vol; if (v < 1 && t - hofT < 70) return; hofT = t; if (v === 1) stepAt = t; const hard = on === "stone" || on === "wood", w = [0.82, 0.7, 0.92, 1.08][foot] || 0.9;
    play(hard ? "hoofs" : "hoof", v * w * Math.min(0.5, 0.2 + mps * 0.024), { rate: Math.min(1.02, 0.92 + mps * 0.008) * [1.04, 1.1, 0.98, 0.9][foot], pan: pan || (foot & 1 ? 0.1 : -0.1), cut: cut || 0 }); if (on === "water") play("step_water", v * 0.4, { rate: 0.8 }); else if (on === "snow") play("step_snow", v * 0.35, { rate: 0.8 });
    if (v === 1 && foot === 1) play("tack", gal ? 0.2 : 0.13, { wait: 0.03 });
  }
  const neigh = (vol, o) => play("horse", vol || 0.45, Object.assign({ rate: 0.9 + R() * 0.16 }, o));
  // ---------- work: what each stroke in g3d/townplan.js JOBS sounds like ----------
  const WORK = { chop: ["chop", 0.95], fell: ["fell", 1, "chop"], cut: ["sickle", 0.8], sheaf: ["sheaf", 0.8], dig: ["pick", 0.9], crack: ["crumble", 1, "pick"], dough: ["knead", 0.75], loaf: ["knead", 0.6], bake: ["oven", 0.8], bread: ["oven", 0.7], heat: ["bellows", 0.8], forge: ["anvil", 0.8], quench: ["quench", 0.85], weave: ["loom", 0.75], bolt: ["shears", 0.7], crate: ["crate", 0.8], uncrate: ["crate", 0.8] };
  function work(k) { const w = WORK[k]; if (!w) return false; if (w[2]) { const a = play(w[2], 0.95); return play(w[0], w[1], { wait: 0.09 }) || a; } return play(w[0], w[1]); }
  // ---------- the game's own effects, by the names it has always called them ----------
  const GAME = { hit: ["hit", 0.85], steel: ["clash", 0.72, "hit", 0.5], block: ["clank", 0.85, "clash", 0.34], hurt: ["hurt", 0.95], thud: ["thud", 0.6], swing: ["swing", 0.3], kill: ["kill", 0.9], shoot: ["shoot", 0.6], arrow: ["shoot", 0.6], coin: ["coin", 0.5], item: ["item", 0.6], pickup: ["item", 0.6], rare: ["rare", 0.7], click: ["click", 0.3], blip: ["click", 0.16], level: ["level", 0.7], win: ["win", 0.8], door: ["door", 0.7], gate: ["gate", 0.7], horn: ["horn", 0.6], sting: ["sting", 0.75], wind: ["ui_whoosh", 0.3], crowd: ["cheer", 0.75], step: ["step_dirt", 0.3], cast: ["ui_whoosh", 0.4], clang: ["clash", 0.6] }, GT = {};
  // people in a fight: a grunt with the swing, the breath knocked out of somebody, a yell, a man going down. me: it's you, man or woman
  const VOX = { grunt: 0.42, oof: 0.5, yell: 0.5, dying: 0.55 }, HER = { grunt: "fgrunt", oof: "foof", yell: "fgrunt", dying: "foof" }, VT = {};
  function voice(n, vol, o) { o = o || {}; const t = performance.now(), w = o.me ? "me" : n === "dying" ? "d" : "o"; if (!VOX[n] || t - (VT[w] || -1e4) < (o.me ? 420 : 190)) return false; VT[w] = t; return play((o.me ? window.__vhFem : o.fem) ? HER[n] : n, VOX[n] * (vol || 1), { pan: clamp(o.pan || 0, -0.8, 0.8), cut: o.cut || 0, wait: o.wait || 0, rate: 0.95 + R() * 0.1 }); }
  const SAY = { down: () => voice("dying", 1), yield: () => voice("oof", 1.1), foe: () => R() < 0.45 && voice("grunt", 0.75), oof: () => R() < 0.55 && voice("oof", 0.9), warcry: () => play("warcry", 0.62, { wait: 0.35 }), huzzah: () => play("huzzah", 0.7, { wait: 0.25 }) };
  function game(n) { if (SAY[n]) { SAY[n](); return true; } if (n === "swing") { if (R() < 0.38) voice("grunt", 0.9, { me: 1, wait: 0.04 }); } else if (n === "steel") { if (R() < 0.3) voice("oof", 0.8, { wait: 0.05 }); } else if (n === "block") { if (R() < 0.3) voice("grunt", 0.7); } else if (n === "hurt" && R() < 0.65) voice("oof", 1, { me: 1, wait: 0.03 }); return game0(n); }
  function game0(n) { const g = GAME[n]; if (!g) return false; if (n === "click" && window.__uiClicks) return true; const t = performance.now(); if (GT[n] && t - GT[n] < (n === "horn" || n === "crowd" ? 1200 : 55)) return true; GT[n] = t; play(g[0], g[1]); if (g[2]) play(g[2], g[3]); return true; }
  // soldiers fighting round you: d metres away, pan -1 to 1. Blade on blade more often than not, then a shield, then a man
  let mT = 0;
  function melee(d, pan) { const t = performance.now(); if (t - mT < 75 || d > 34) return false; mT = t; if (R() < 0.16) cry(R() < 0.45 ? "yell" : R() < 0.6 ? "grunt" : "oof", d, pan); const r = R(), k = r < 0.58 ? "clash" : r < 0.86 ? "clank" : "hit"; return play(k, 0.62 / (1 + (d / 7) * (d / 7)), { pan: clamp(pan || 0, -0.8, 0.8), cut: d > 12 ? Math.max(1800, 10000 - d * 240) : 0, rate: 0.92 + R() * 0.14 }); }
  // a voice out on the field, d metres off
  function cry(n, d, pan) { return d < 45 && voice(n, 1 / (1 + (d / 9) * (d / 9)), { pan, cut: d > 12 ? Math.max(1600, 9000 - d * 200) : 0 }); }
  const UI = { tick: 0.14, press: 0.42, back: 0.4, select: 0.4, whoosh: 0.34, boom: 0.75, forge: 0.7, card: 0.4, confirm: 0.42, open: 0.4, close: 0.36, focus: 0.3, clang: 0.5, victory: 0.8, defeat: 0.8 }, UN = { confirm: "ui_press", focus: "ui_select", clang: "clash", victory: "win" };
  const ui = (n) => { const h = hush; hush = 1; const r = UI[n] ? play(UN[n] || "ui_" + n, UI[n]) : false; hush = h; return r; }; // menus sound over the title as well
  // Settings, Test sound: plays three things and says, in plain words, what the phone is doing
  function test(say) {
    if (NAT) { if (!fxOn()) return say("Sound effects are switched off. Turn them on above."); let told = 0; window.__vhNatTold = (d) => { told = 1; say(!d.ok ? "The phone wouldn't play it" + (d.why ? ": " + d.why : "") + "." : d.volume < 8 ? "Playing, but the phone's volume is at " + d.volume + "%. Turn it up." : "Playing on " + (d.route || "the phone") + ", volume " + d.volume + "%, level " + d.peak + ". Music: " + (d.songs || "none playing") + "."); }; say("Playing now."); NAT.post({ a: "test" }); const h = hush; hush = 1; play("step_stone", 1, { wait: 1.6 }); play("step_stone", 1, { wait: 2 }); play("hit", 1, { wait: 2.5 }); hush = h; setTimeout(() => { if (!told) say("The phone's sound player didn't answer."); }, 3000); return; }
    let n = 0; const go = () => { n++; const ac = AC(), sw = !(window.VHFD && VHFD.sfxOn && !VHFD.sfxOn()); if (!sw) return say("Sound effects are switched off. Turn them on above."); if (!ac) { if (n < 12) return setTimeout(go, 200); return say("The phone hasn't started sound yet (" + ((window.__mus && window.__mus().state) || "no sound engine") + "). Tap once more."); }
      const L = ["step_stone1", "hit1", "thunder1"]; L.forEach(get); if (!L.every((k) => BUF[k] && BUF[k].b)) { if (n < 40) { say("Loading the sounds..."); return setTimeout(go, 200); } return say("The sound files won't load (" + L.filter((k) => !(BUF[k] && BUF[k].b)).join(", ") + ")."); }
      const h = hush; hush = 1; play("step_stone", 1); play("step_stone", 1, { wait: 0.4 }); play("hit", 1, { wait: 0.9 }); play("thunder", 1, { wait: 1.5 }); hush = h; say("Playing now. Engine " + ac.state + ", " + Math.round(ac.sampleRate / 1000) + " kHz, " + V.have() + " sounds ready."); }; go(); }
  // the short ones everybody hears are fetched as soon as sound is allowed, so the first one isn't lost
  const first = setInterval(() => { if (!NAT && !AC()) return; clearInterval(first); ["ui_boom", "ui_press", "ui_back", "ui_open", "ui_close", "ui_select", "ui_whoosh", "ui_card", "ui_tick", "ui_forge"].forEach(want); setTimeout(() => ["hit", "hurt", "swing", "clash", "clank", "kill", "thud", "coin", "door", "item", "click", "shoot", "step_dirt"].forEach(want), 1500); }, 60);
  const warm = () => { for (const k in WORK) { want(WORK[k][0]); if (WORK[k][2]) want(WORK[k][2]); } };
  // ---------- a place: called every frame with what's round you ----------
  // s: { x, z, yaw, out, room, asleep, cave, realm, night, wind 0..1, rain 0..1, snow, trees 0..1, water: metres or 99, fire: metres or 99, people: [{x,z,f}] near you, talk: someone is speaking to you }
  const LOUD = { bird: { stone: 1, storm: 0.6, light: 1.2, spirit: 0.7, march: 1, ember: 0.15, frost: 0.3, metal: 0.25, shadow: 0.1 }, crow: { ember: 1, metal: 0.9, shadow: 0.8, frost: 0.7, storm: 0.5, stone: 0.3, march: 0.4 }, night: { stone: 1, light: 1, spirit: 0.8, march: 1, storm: 0.4 }, owl: { stone: 1, spirit: 1, march: 1, shadow: 0.9, frost: 0.7, light: 0.6, storm: 0.4 } };
  function place() {
    const L = loops(); let bT = 2 + R() * 4, cT = 8 + R() * 14, oT = 6 + R() * 12, sT = 4, aT = 5, k = 0, crowd = 0;
    return { L, tick(dt, s) {
      ear.x = s.x; ear.z = s.z; ear.yaw = s.yaw || 0; k -= dt; const day = 1 - clamp(s.night, 0, 1), still = 1 - clamp((s.rain || 0) * 1.4 + Math.max(0, (s.wind || 0) - 0.45) * 1.2, 0, 1), P = s.people || [];
      if (k <= 0) { k = 0.25; let c = 0; for (const p of P) { const d = Math.hypot(p.x - s.x, p.z - s.z); c += 1 / (1 + (d / 9) * (d / 9)); } crowd += ((s.room ? (s.room === "inn" ? (s.asleep ? 0 : 1) : 0) : P.length < 3 ? 0 : clamp((c - 0.8) / 6, 0, 1)) - crowd) * 0.3;
        const tk = s.talk ? 0.35 : 1; const br9 = s.room && window.__vhBrl && window.__vhBrl(); L.set("lp_brawl", br9 ? 0.42 : 0, 0.5); L.set("lp_crowd", (br9 ? 0.4 : 1) * crowd * (s.room === "inn" ? 0.5 : 0.42) * tk * (s.realm === "shadow" ? 0.6 : 1), 1);
        L.set("lp_stream", s.out && s.water < 14 ? 0.34 / (1 + (s.water / 3.6) * (s.water / 3.6)) : 0); L.set("lp_fire", s.fire < 14 ? (s.room ? 0.42 : 0.4) / (1 + (s.fire / 2.6) * (s.fire / 2.6)) : 0);
        L.set("lp_leaves", s.out ? (s.trees || 0) * (0.09 + 0.34 * (s.wind || 0)) : 0); L.set("lp_night", s.out ? clamp(s.night * 1.6 - 0.7, 0, 1) * still * (LOUD.night[s.realm] || 0) * 0.13 * (1 - crowd * 0.6) : 0); if (s.cave) L.set("lp_wind", 0.1, 0.8); }
      if (s.out) {
        bT -= dt; if (bT <= 0) { const w = (LOUD.bird[s.realm] || 0) * day * still * (0.55 + 0.45 * (s.trees || 0)); bT = 1.6 + R() * 5 / Math.max(0.2, w); if (w > 0.08 && day > 0.4) { const n = R() < 0.4 ? 2 : 1, pan = R() * 1.5 - 0.75; for (let i = 0; i < n; i++) play("bird", (0.06 + R() * 0.12) * Math.min(1, w + 0.2), { pan, wait: i * (0.7 + R() * 0.8), rate: 0.85 + R() * 0.3 }); } }
        cT -= dt; if (cT <= 0) { cT = 14 + R() * 26; const w = (LOUD.crow[s.realm] || 0) * day * still; if (R() < w) play("crow", 0.09 + R() * 0.09, { pan: R() * 1.5 - 0.75, cut: 3600 }); }
        oT -= dt; if (oT <= 0) { oT = 13 + R() * 24; if (s.night > 0.7 && R() < (LOUD.owl[s.realm] || 0) * still) play("owl", 0.1 + R() * 0.1, { pan: R() * 1.5 - 0.75, cut: 2600 }); }
      }
      // a laugh from somebody near; in an inn, cups as well
      sT -= dt; if (sT <= 0) { sT = s.room === "inn" ? 3 + R() * 5 : 9 + R() * 16; if (!s.talk && !s.asleep) { const N = P.filter((p) => { const d = Math.hypot(p.x - s.x, p.z - s.z); return d > 2 && d < 15; }), p = N[Math.floor(R() * N.length)]; if (s.room === "inn") play(R() < 0.65 ? "cups" : "laugh", 0.16 + R() * 0.12, { pan: R() * 1.4 - 0.7 }); else if (p && s.realm !== "shadow") at("laugh", p.x, p.z, 0.3, { rate: p.f ? 1.12 : 0.95 }); } }
      // the farm animals and dogs of a place with people in it; wolves out in the dark
      aT -= dt; if (aT <= 0) { aT = 7 + R() * 14; if (s.out && !s.talk) { const o = { pan: R() * 1.6 - 0.8, cut: 2600 + R() * 2600 }, v = 0.1 + R() * 0.16; if (s.town) play(s.dawn ? "rooster" : s.night > 0.6 ? (R() < 0.7 ? "dog" : "cat") : ["hen", "hen", "hen", "dog", "dog", "sheep", "pig", "cow", "horse", "cat"][Math.floor(R() * 10)], v, o); else if (s.night > 0.7 && R() < 0.35 && !/shadow|metal/.test(s.realm)) play("wolf", v * 0.8, o); } }
    }, stop() { L.stop(); } };
  }
  setInterval(() => { // a film or the title over the top of the scene
    let on = false; try { for (const v of document.querySelectorAll("video")) if (!v.paused && !v.muted && v.offsetParent !== null) on = true; const t = document.getElementById("title"); if (t && !t.hidden) on = true; } catch (e) {} const h = on ? 0 : 1; if (h === hush) return; hush = h; const ac = AC(); if (NAT) { for (const s of SETS) { const q = s.vols(); for (const k in q) s.set(k, q[k]); } return; } if (ac && !h && bus) for (const s of SETS) for (const k in s.vols()) s.set(k, s.vols()[k]);
  }, 400);
  // the sliders: what's already sounding follows them straight away
  window.addEventListener("load", () => { if (window.VHVOL) VHVOL.on((k) => { if (k === "fx") { fxRev++; if (NAT) for (const s of SETS) { const q = s.vols(); for (const n in q) s.set(n, q[n]); } } else if (NAT) NAT.remix(); }); });
  const taste = () => { const h = hush; hush = 1; play("step_stone", 1); play("hit", 0.85, { wait: 0.45 }); hush = h; };
  const V = (window.VHSND = { taste, game, ui, test, play, at, hoof, neigh, melee, voice, cry, loops, place, walk, work, warm, want, log: [], walking: () => performance.now() - stepAt < 400, sets: () => SETS.map((s) => s.vols()), have: () => Object.keys(BUF).filter((n) => BUF[n] && BUF[n].b).length });
})();
