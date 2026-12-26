// Field tactics (John, 26 Dec): what a formation is worth, and how a commander works out what to do next.
// A commander looks at both armies, tries each plan he knows in a quick reckoning of the next three quarters of a minute,
// and picks the one that leaves him best off. The same numbers drive the real blows in battle3d.js, so his sums are honest.
export const FORM = {
  line: { n: "Line", s: "steady", arrow: 1, melee: 1, dealt: 1, cav: 1, flank: 1, sp: 1 },
  wall: { n: "Shield wall", s: "stops arrows", arrow: 0.25, melee: 0.6, dealt: 1.05, cav: 0.7, flank: 1.3, sp: 0.5 },
  square: { n: "Square", s: "stops horse", arrow: 0.8, melee: 0.7, dealt: 0.95, cav: 0.35, flank: 0, sp: 0.4 },
  wedge: { n: "Wedge", s: "breaks a line", arrow: 1, melee: 1, dealt: 1.25, cav: 1.1, flank: 1.3, sp: 1.1 },
  loose: { n: "Loose", s: "spoils arrows", arrow: 0.5, melee: 1.2, dealt: 0.95, cav: 1.5, flank: 1, sp: 1.1 }
};
export const SPEED = { inf: 3.6, arch: 3.4, cav: 8 };
const GR = ["inf", "arch", "cav"], DT = 0.8, STEPS = 56;
// a formation only counts while men keep to it: nobody holds a shield wall at a run
export const formNow = (f, o) => (o === "charge" && (f === "wall" || f === "square") ? "line" : f || "line");

// G: groups { s, g, W, W0, x, z, spear, form, ord, side, focus, tx, tz }. Returns what's left of each side.
export function forecast(G, h, steps) {
  G = G.map((q) => Object.assign({ stage: 0, dead: q.W <= 0 }, q)); const tot = { p: 0, e: 0 }; G.forEach((q) => { tot[q.s] += q.W; });
  let t = 0, end = 0; const sum = (s) => G.reduce((a, q) => a + (q.s === s && !q.dead ? q.W : 0), 0);
  for (let i = 0; i < (steps || STEPS) && !end; i++) {
    t += DT; const hit = G.map(() => 0);
    G.forEach((q) => {
      if (q.dead) return; let f = null, bd = 1e9; G.forEach((o) => { if (o.s === q.s || o.dead) return; const d = Math.hypot(o.x - q.x, o.z - q.z) - (q.focus === o.g ? 60 : 0); if (d < bd) { bd = d; f = o; } }); q.f = f; if (!f) return; const d = (q.d = Math.hypot(f.x - q.x, f.z - q.z)), F = FORM[formNow(q.form, q.ord)], sp = SPEED[q.g] * F.sp * DT; let tx = q.x, tz = q.z;
      if (q.ord === "charge") { tx = f.x; tz = f.z; } else if (q.ord === "advance") { if (d > (q.g === "arch" ? 26 : 3)) { tx = f.x; tz = f.z; } }
      else if (q.ord === "flank") { if (q.stage === 0) { tx = f.x + q.side * 20; tz = q.z; if (Math.abs(tx - q.x) < 4) q.stage = 1; } else if (q.stage === 1) { tx = f.x + q.side * 16; tz = f.z + (f.z > q.z0 ? 5 : -5); if (Math.hypot(tx - q.x, tz - q.z) < 5) q.stage = 2; } else { tx = f.x; tz = f.z; } }
      else if (q.ord === "go") { tx = q.tx; tz = q.tz; } else if (q.ord === "back" && d < 40) { tx = q.x - (f.x - q.x) / d * 9; tz = q.z - (f.z - q.z) / d * 9; }
      if (d < 3.5 && q.ord !== "back") return; const m = Math.hypot(tx - q.x, tz - q.z); if (m > 0.1) { const k = Math.min(1, sp / m); q.x += (tx - q.x) * k; q.z += (tz - q.z) * k; }
    });
    G.forEach((q, a) => { if (q.dead) return; G.forEach((o, b) => {
      if (o.s === q.s || o.dead) return; const d = Math.hypot(o.x - q.x, o.z - q.z), fo = FORM[formNow(o.form, o.ord)], fq = FORM[formNow(q.form, q.ord)], up = h(q.x, q.z) - h(o.x, o.z), hi = up > 0.9 ? 1.2 : up < -0.9 ? 0.88 : 1;
      if (d < 4.2) { const fl = q.ord === "flank" && q.stage === 2 && fo.flank ? 1.45 * fo.flank : 1;
        if (q.g === "cav" && o.g !== "cav") { const br = o.ord !== "charge" ? o.spear || 0 : 0; hit[b] += q.W * (q.ord === "charge" || q.ord === "flank" ? 0.2 : 0.07) * fo.cav * fl * hi * (1 - br * 0.6) * (o.g === "arch" ? 1.35 : 1); hit[a] += o.W * 0.32 * br * (fo === FORM.square ? 1.6 : 1); }
        else hit[b] += q.W * (q.ord === "charge" ? 0.16 : 0.125) * fq.dealt * fo.melee * fl * hi * (q.ord === "charge" && o.ord !== "charge" ? (fo.flank ? 1.12 : 1.35) : 1) * (q.g === "arch" ? 0.55 : 1) * (o.g === "arch" ? 1.2 : 1);
      } else if (q.g === "arch" && q.f === o && d < 50 && q.ord !== "charge" && q.fire !== false) hit[b] += q.W * 0.02 * fo.arrow * hi * (o.g === "cav" ? 1.2 : 1);
    }); });
    G.forEach((q, a) => { if (q.dead) return; q.W -= hit[a] * DT; if (q.W < q.W0 * 0.28) q.dead = true; }); const P = sum("p") / Math.max(1e-6, tot.p), E = sum("e") / Math.max(1e-6, tot.e); if (P < 0.25 || E < 0.25) end = 1;
  }
  return { p: sum("p") / Math.max(1e-6, tot.p), e: sum("e") / Math.max(1e-6, tot.e), t };
}
const score = (r, s) => { const a = r[s], b = r[s === "p" ? "e" : "p"]; return a - b + (b < 0.25 && a >= 0.25 ? 0.4 : 0) - (a < 0.25 ? 0.4 : 0) - r.t * 0.001; };

// every plan a commander knows. kind: "army", "bandit" or "void" (the Void has no archers' patience and no shields)
export function plansFor(G, s, kind, env) {
  const has = (g) => G.some((q) => q.s === s && q.g === g && q.W > 0), foe = (g) => G.some((q) => q.s !== s && q.g === g && q.W > 0), P = [], add = (id, inf, arch, cav, call) => P.push({ id, inf, arch, cav, call }), o = (ord, form, x) => Object.assign({ ord, form: form || "line" }, x || {}), A = has("arch") && kind !== "void", C = has("cav");
  add("rush", o("charge"), o(A ? "advance" : "charge"), o("charge"), "They're all coming at once!");
  add("envelop", o("charge"), o(A ? "advance" : "charge"), C ? o("flank", "wedge", { side: 1, focus: "inf" }) : o("charge"), null);
  if (!C) for (const k of [-1, 1]) add("swing" + k, o("flank", "line", { side: k, focus: "inf" }), o("advance"), o("hold"), k);
  if (kind === "void") return P;
  if (A) add("shoot", o("hold", "loose"), o("advance", "loose"), o("hold"), "They're standing off and letting their bows work.");
  if (A) add("cover", o("advance", "wall"), o("advance"), o("hold"), "Shields up. They're walking in behind them.");
  if (kind === "bandit") return P;
  add("walk", o("advance"), o("advance"), o("hold"), "Their line's coming on, slow and dressed.");
  add("wedge", o("charge", "wedge"), o("advance"), o("hold"), "They've made a wedge. It's aimed at your line.");
  add("stand", o("hold", "wall"), o("hold"), o("hold"), "They've planted their shields. They want you to come to them.");
  add("square", o("hold", "square"), o("hold"), o("hold"), "They've formed square against your horse.");
  add("give", o("back"), o("back"), o("hold"), "They're giving ground to keep you under their bows.");
  if (C) for (const k of [-1, 1]) { const w = (f) => o("flank", "wedge", { side: k, focus: f });
    add("hammer" + k, o("advance"), o("advance"), w("inf"), k); add("anvil" + k, o("hold", "wall"), o("hold"), w("inf"), k); if (foe("arch")) add("ride" + k, o("advance", "wall"), o("advance"), w("arch"), k); }
  if (C && foe("cav")) add("horse", o("advance"), o("advance"), o("charge", "line", { focus: "cav" }), "Their horse is going for yours.");
  if (A && env.hill) { const z = env.hill; add("hill", o("go", "line", { tx: z.x, tz: z.z - env.back * 3 }), o("go", "line", { tx: z.x, tz: z.z + env.back * 2 }), o("hold"), "They're making for the high ground."); }
  return P;
}
// the commander's choice. skill 0..1: how sharp his sums are. now: the plan he's on, which he won't drop for a whisker
export function decide(G, s, kind, env, skill, now) {
  const L = plansFor(G, s, kind, env); let best = null;
  const run = (pl, foeAll) => forecast(G.map((q) => { const c = Object.assign({}, q, { z0: q.z }); if (q.s === s) { const m = pl[q.g]; c.ord = m.ord; c.form = m.form; c.side = m.side; c.focus = m.focus; c.tx = m.tx; c.tz = m.tz; if (now && now.id === pl.id && q.stage) c.stage = q.stage; } else if (foeAll) { c.ord = "charge"; c.form = "line"; } return c; }), env.h);
  const rate = (pl) => { const a = score(run(pl), s), b = score(run(pl, 1), s); return 0.7 * a + 0.3 * Math.min(a, b); };
  for (const pl of L) { pl.v = rate(pl) + (Math.random() - 0.5) * 1.3 * (1 - skill) + (now && now.id === pl.id ? 0.07 : 0) + (/rush|wedge|walk|cover|hammer|ride|envelop|swing/.test(pl.id) ? env.late || 0 : 0); if (!best || pl.v > best.v) best = pl; }
  // then the best shape for his foot on that plan
  if (kind !== "void") for (const f of ["line", "wall", "square", "loose", "wedge"]) { if (f === best.inf.form) continue; const alt = Object.assign({}, best, { inf: Object.assign({}, best.inf, { form: f }) }), v = rate(alt); if (v > best.v + 0.06 + 0.1 * (1 - skill)) { alt.v = v; best = alt; } }
  best.n = L.length; return best;
}
