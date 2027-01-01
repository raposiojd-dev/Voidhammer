// Voidhammer: The Shattered Realms. THE STAR CHART (John, 25 Dec: "a huge tree or star chart that grows the more skills and perks you get").
// One sky. You are in the middle. Health, Strength, Archery, Swiftness, the Commander and your own people's art grow outward from you; the other
// Realms' arts stand further off as dim constellations until you win their Binding. skills2.js owns the stars, their rules and numbers;
// this file only lays them out, draws them (one canvas, drawn when something changes) and lets you drag, pinch and tap.
(function () {
  "use strict";
  const hexRgb = (h) => { const n = parseInt(String(h).slice(1), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgba = (h, a) => { const c = hexRgb(h); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; };
  const CORE = ["hp", "str", "bow", "agi", "lock", "cmd"], FAR = ["ember", "frost", "storm", "light", "veil", "metal", "stone", "shadow"], IN0 = 390, OUT0 = 2980, RING = 2680;
  window.VHCHART = { install };
  function install(K, hooks) {
    const { NODE, STAR, TREES } = K, TREE = {}; TREES.forEach((t) => { TREE[t.id] = t; });
    const view = { x: 0, y: 0, z: 0.42, ok: 0 }, V = { sel: null, w: 0, h: 0, cv: null, g: null, bg: null, dirty: 1, anim: null, burst: [], lay: null, layK: "", raf: 0 }, imgs = {};
    const glyph = (k) => { if (imgs[k]) return imgs[k]; const im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + (window.VHSK2.GL[k] || "") + "</svg>"); im.onload = () => paint(); return (imgs[k] = im); };
    // where every star sits. Yours are near; the other peoples' are out past the ring
    function layout() {
      const s = K.st(), own = [s.spark, s.half].filter(Boolean), key = own.join(); if (V.lay && V.layK === key) return V.lay; V.layK = key;
      const L = { pos: {}, tr: {}, edges: [] }, inner = [own[0]].concat(own[1] ? [own[1]] : [], CORE), far = FAR.filter((t) => own.indexOf(t) < 0);
      const put = (id, a, r0, squeeze) => { const ca = Math.cos(a), sa = Math.sin(a); L.tr[id] = { a, r0, x: ca * r0, y: sa * r0, lx: ca * (r0 - 118), ly: sa * (r0 - 118), far: r0 > 1000 };
        for (const nid in STAR) { const n = STAR[nid]; if (n.tree !== id) continue; const r = r0 + n.u, v = n.v * squeeze * (0.86 + 0.14 * Math.min(1, n.u / 500)); L.pos[nid] = { x: ca * r - sa * v, y: sa * r + ca * v }; } };
      inner.forEach((id, i) => put(id, -Math.PI / 2 + i * Math.PI * 2 / inner.length, IN0, 0.95)); far.forEach((id, i) => put(id, -Math.PI / 2 + (i + 0.5) * Math.PI * 2 / far.length, OUT0, 1.15));
      for (const id in STAR) (STAR[id].up || []).forEach((u) => L.edges.push([u, id])); return (V.lay = L);
    }
    const open = (t) => K.mine(t), lit = K.lit;
    // ---- drawing ----
    const seedStars = (() => { const a = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 520; i++) a.push([r(), r(), 0.4 + r() * r() * 1.7, 0.15 + r() * 0.55, 0.1 + r() * 0.35]); return a; })();
    function sky() { // the painted back: made once per size
      const c = document.createElement("canvas"); c.width = Math.ceil(V.w / 2); c.height = Math.ceil(V.h / 2); const g = c.getContext("2d"), q = g.createRadialGradient(c.width / 2, c.height / 2, 0, c.width / 2, c.height / 2, c.width * 0.62); q.addColorStop(0, "#1c1826"); q.addColorStop(0.55, "#0e0d17"); q.addColorStop(1, "#06060b"); g.fillStyle = q; g.fillRect(0, 0, c.width, c.height); return c;
    }
    function paint() { V.dirty = 1; if (!V.raf) V.raf = requestAnimationFrame(frame); }
    function frame(t) {
      V.raf = 0; if (!V.cv || !V.cv.isConnected) return; let more = false;
      if (V.anim) { const a = V.anim; a.t = Math.min(1, a.t + 0.06); const k = 1 - Math.pow(1 - a.t, 3); view.x = a.x0 + (a.x1 - a.x0) * k; view.y = a.y0 + (a.y1 - a.y0) * k; view.z = a.z0 + (a.z1 - a.z0) * k; if (a.t < 1) more = true; else V.anim = null; }
      if (V.vx || V.vy) { view.x -= V.vx / view.z; view.y -= V.vy / view.z; V.vx *= 0.92; V.vy *= 0.92; if (Math.hypot(V.vx, V.vy) < 0.3) V.vx = V.vy = 0; else more = true; clamp(); }
      V.burst = V.burst.filter((b) => (b.t += 0.022) < 1); if (V.burst.length) more = true;
      draw(t); if (more) V.raf = requestAnimationFrame(frame);
    }
    const clamp = () => { const R = 5000; view.x = Math.max(-R, Math.min(R, view.x)); view.y = Math.max(-R, Math.min(R, view.y)); view.z = Math.max(0.045, Math.min(1.5, view.z)); };
    function draw(tm) {
      const g = V.g, W = V.w, H = V.h, L = layout(), z = view.z, ox = W / 2 - view.x * z, oy = H / 2 - view.y * z, X = (x) => ox + x * z, Y = (y) => oy + y * z, sel = V.sel && STAR[V.sel];
      g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); if (!V.bg) V.bg = sky(); g.drawImage(V.bg, 0, 0, W, H);
      // light behind each branch
      g.globalCompositeOperation = "lighter";
      for (const id in L.tr) { const t = L.tr[id], on = open(id), r = (on ? 760 : 620) * z, cx = X(Math.cos(t.a) * (t.r0 + 480)), cy = Y(Math.sin(t.a) * (t.r0 + 480)); if (cx < -r || cy < -r || cx > W + r || cy > H + r) continue; const q = g.createRadialGradient(cx, cy, 0, cx, cy, r), n = K.spentIn(id); q.addColorStop(0, rgba(TREE[id].col, on ? 0.11 + Math.min(0.17, n * 0.007) : 0.05)); q.addColorStop(1, rgba(TREE[id].col, 0)); g.fillStyle = q; g.fillRect(cx - r, cy - r, r * 2, r * 2); }
      g.fillStyle = "#fff"; for (const s of seedStars) { const px = ((s[0] * W * 1.3 - view.x * z * s[4]) % (W * 1.3) + W * 1.3) % (W * 1.3), py = ((s[1] * H * 1.4 - view.y * z * s[4]) % (H * 1.4) + H * 1.4) % (H * 1.4); if (px > W || py > H) continue; g.globalAlpha = s[3]; g.fillRect(px, py, s[2], s[2]); }
      g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
      // the rings of the chart
      g.lineWidth = 1; [[230, 0.22, 0], [RING, 0.3, 1], [RING + 34, 0.12, 0]].forEach((r) => { g.strokeStyle = "rgba(214,184,120," + r[1] + ")"; g.setLineDash(r[2] ? [3, 9] : []); g.beginPath(); g.arc(X(0), Y(0), r[0] * z, 0, 6.2832); g.stroke(); }); g.setLineDash([]);
      for (const id in L.tr) { const t = L.tr[id]; if (!t.far) continue; g.strokeStyle = open(id) ? rgba(TREE[id].col, 0.7) : "rgba(180,170,150,.18)"; g.beginPath(); g.moveTo(X(Math.cos(t.a) * RING), Y(Math.sin(t.a) * RING)); g.lineTo(X(Math.cos(t.a) * (OUT0 - 60)), Y(Math.sin(t.a) * (OUT0 - 60))); g.stroke(); }
      // the first line of each near branch, from you
      const line = (x1, y1, x2, y2, state, col) => { g.lineCap = "round"; g.beginPath(); g.moveTo(X(x1), Y(y1)); g.lineTo(X(x2), Y(y2)); if (state === 2) { g.strokeStyle = rgba(col, 0.28); g.lineWidth = Math.max(3, 11 * z); g.stroke(); g.strokeStyle = col; g.lineWidth = Math.max(1.4, 3.6 * z); g.stroke(); } else { g.strokeStyle = state === 1 ? rgba(col, 0.6) : state === 0 ? "rgba(190,176,146,.2)" : "rgba(150,150,170,.1)"; g.lineWidth = Math.max(0.8, 2 * z); g.stroke(); } };
      for (const id in STAR) { const n = STAR[id]; if (n.row !== 1) continue; const t = L.tr[n.tree], p = L.pos[id]; if (!t || !p) continue; const c = t.far ? OUT0 - 60 : 74, on = open(n.tree); line(Math.cos(t.a) * c, Math.sin(t.a) * c, p.x, p.y, !on ? -1 : lit(id) ? 2 : 1, TREE[n.tree].col); }
      for (const e of L.edges) { const a = L.pos[e[0]], b = L.pos[e[1]]; if (!a || !b) continue; const n = STAR[e[1]], on = open(n.tree), la = lit(e[0]), lb = lit(e[1]); line(a.x, a.y, b.x, b.y, !on ? -1 : la && lb ? 2 : la ? 1 : 0, TREE[n.tree].col); }
      // the star you've tapped, joined to its other ranks further along
      if (sel && sel.n.max > 1) { g.setLineDash([Math.max(3, 9 * z), Math.max(4, 11 * z)]); g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = Math.max(1.2, 3 * z); g.beginPath(); for (let k = 1; k <= sel.n.max; k++) { const p = L.pos[K.starId(sel.n.id, k)]; g[k > 1 ? "lineTo" : "moveTo"](X(p.x), Y(p.y)); } g.stroke(); g.setLineDash([]); }
      // you
      { const r = 62 * z, q = g.createRadialGradient(X(0), Y(0), 0, X(0), Y(0), r * 2.4); q.addColorStop(0, "rgba(255,226,160,.55)"); q.addColorStop(1, "rgba(255,200,110,0)"); g.fillStyle = q; g.beginPath(); g.arc(X(0), Y(0), r * 2.4, 0, 6.2832); g.fill(); g.fillStyle = "#17110a"; g.strokeStyle = "#f0cf86"; g.lineWidth = Math.max(1.5, 4 * z); g.beginPath(); g.arc(X(0), Y(0), r, 0, 6.2832); g.fill(); g.stroke(); g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#f8e6b8"; g.font = "700 " + Math.max(11, 44 * z) + "px Cinzel,Georgia,serif"; g.fillText(String(hooks.lvl()), X(0), Y(0) + 1); if (z > 0.3) { g.font = "600 " + 15 * z + "px Cinzel,Georgia,serif"; g.fillText("LEVEL", X(0), Y(-34)); } }
      // the stars
      const names = z > 0.5;
      for (const id in STAR) {
        const st = STAR[id], n = st.n, p = L.pos[id]; if (!p) continue; const x = X(p.x), y = Y(p.y), big = n.kind === "k", act = n.kind === "a", r = (big ? 46 : act ? 38 : 27) * z; if (x < -60 || y < -60 || x > W + 60 || y > H + 60) continue;
        const col = TREE[n.tree].col, on = open(n.tree), k = lit(id), full = 1, can = !k && on && !K.whyStar(id), mine9 = sel && sel.n === n;
        if (k || can) { const q = g.createRadialGradient(x, y, r * 0.6, x, y, r * (k ? 2.3 : 1.8)); q.addColorStop(0, rgba(k ? col : "#ffe9b0", k ? 0.6 : 0.42)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.beginPath(); g.arc(x, y, r * 2.3, 0, 6.2832); g.fill(); }
        g.beginPath(); if (big) { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); } else if (act) { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r * 1.16, y + Math.sin(a) * r * 1.16); } g.closePath(); } else g.arc(x, y, r, 0, 6.2832);
        g.fillStyle = k ? (full ? col : mix(col, 0.55)) : on ? "#16131a" : "#0c0c12"; g.fill(); g.strokeStyle = k ? "#fff2cf" : can ? "#ffe2a0" : on ? rgba(col, 0.75) : "rgba(150,150,170,.32)"; g.lineWidth = Math.max(1, (k || can ? 3.4 : 2.2) * z); g.stroke();
        if (z > 0.17) { const im = glyph(n.glyph), s = r * (act ? 1.05 : 1.2); if (im.complete && im.width) { g.globalAlpha = k ? 1 : can ? 0.95 : on ? 0.62 : 0.26; g.drawImage(im, x - s / 2, y - s / 2, s, s); g.globalAlpha = 1; } }
        if (!big && n.max > 1 && z > 0.24) { const m = n.max, w = 0.36; g.lineWidth = Math.max(1.4, 4 * z); for (let i = 0; i < m; i++) { const a = Math.PI / 2 + ((m - 1) / 2 - i) * w * 1.25; g.strokeStyle = i < st.k ? (k ? "#fff2cf" : on ? rgba(col, 0.85) : "rgba(150,150,170,.4)") : "rgba(255,240,200,.16)"; g.beginPath(); g.arc(x, y, r * (act ? 1.42 : 1.32), a - w / 2, a + w / 2); g.stroke(); } }
        if (V.sel === id || mine9) { g.strokeStyle = V.sel === id ? "#fff" : "rgba(255,255,255,.6)"; g.lineWidth = V.sel === id ? 2 : 1.2; g.beginPath(); g.arc(x, y, r * 1.62 + 3, 0, 6.2832); g.stroke(); }
        if (names && on) { g.textAlign = "center"; g.textBaseline = "top"; g.font = (big ? "600 " : "500 ") + Math.max(10.5, 15 * z) + "px 'IM Fell English',Georgia,serif"; g.lineWidth = 3; g.strokeStyle = "rgba(6,6,11,.85)"; g.fillStyle = k ? "#fff2cf" : can ? "#ffe9bc" : "#a89c86"; const ty = y + r * (act ? 1.5 : 1.4) + 4; g.strokeText(st.name, x, ty); g.fillText(st.name, x, ty); }
      }
      // branch names
      g.textAlign = "center"; g.textBaseline = "middle";
      for (const id in L.tr) { const t = L.tr[id], T = TREE[id], on = open(id), far = t.far, q = far ? OUT0 - 60 : 205, x = X(Math.cos(t.a) * q), y = Y(Math.sin(t.a) * q), fs = Math.max(far ? 11 : 11.5, (far ? 46 : 25) * z); if (x < -200 || y < -60 || x > W + 200 || y > H + 60 || (!far && z < 0.2)) continue;
        if (far) { const r = Math.max(13, 52 * z); g.fillStyle = "#0d0c13"; g.strokeStyle = on ? T.col : "rgba(200,184,150,.5)"; g.lineWidth = Math.max(1.2, 3 * z); g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); g.stroke(); const im = glyph(on ? T.glyph : "lock"), s = r * 1.15; if (im.complete && im.width) { g.globalAlpha = on ? 1 : 0.75; g.drawImage(im, x - s / 2, y - s / 2, s, s); g.globalAlpha = 1; } }
        g.font = "700 " + fs + "px Cinzel,Georgia,serif"; g.lineWidth = 4; g.strokeStyle = "rgba(6,6,11,.8)"; g.fillStyle = on ? T.col2 : "#a39a88"; const ty = far ? y - Math.max(13, 52 * z) - fs * 0.8 : y; g.strokeText(T.name, x, ty); g.fillText(T.name, x, ty); }
      for (const b of V.burst) { const x = X(b.x), y = Y(b.y), k = b.t, e = 1 - Math.pow(1 - k, 3); g.globalCompositeOperation = "lighter"; g.strokeStyle = rgba(b.col, 0.9 * (1 - k)); g.lineWidth = 5 * (1 - k) + 0.5; g.beginPath(); g.arc(x, y, (30 + 120 * e) * z + 8, 0, 6.2832); g.stroke(); for (let i = 0; i < 12; i++) { const a = i * 0.5236 + b.x, q = (30 + 170 * e) * z + 6; g.fillStyle = rgba("#fff2cf", 1 - k); g.beginPath(); g.arc(x + Math.cos(a) * q, y + Math.sin(a) * q, 2.6 * (1 - k) + 0.3, 0, 6.2832); g.fill(); } g.globalCompositeOperation = "source-over"; }
    }
    const mix = (h, k) => { const c = hexRgb(h), d = [20, 16, 22]; return "rgb(" + c.map((v, i) => Math.round(v * k + d[i] * (1 - k))).join(",") + ")"; };
    // ---- moving about ----
    function go(x, y, z) { V.vx = V.vy = 0; const m = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches; if (m) { view.x = x; view.y = y; view.z = z || view.z; clamp(); V.anim = null; } else V.anim = { x0: view.x, y0: view.y, z0: view.z, x1: x, y1: y, z1: z || view.z, t: 0 }; paint(); }
    const cardW = () => { const c = V.el && V.el.querySelector(".sc-card"); return c && !c.hidden && V.w > V.h ? c.offsetWidth : 0; };
    function goTree(id) { const t = layout().tr[id]; if (!t) return; if (open(id)) { V.cur = id; bar(); } const z = Math.max(0.36, Math.min(0.62, V.h / 800)), r = t.r0 + (t.far ? 250 : 210); V.sel = null; card(); go(Math.cos(t.a) * r, Math.sin(t.a) * r, z); }
    function select(id, keep) { V.sel = id; V.gate = null; if (open(STAR[id].tree) && V.cur !== STAR[id].tree) { V.cur = STAR[id].tree; bar(); } card(); const p = layout().pos[id], z = Math.max(view.z, 0.5); if (!keep) go(p.x + cardW() / 2 / z, p.y, z); else paint(); }
    function hitTest(px, py) {
      const L = layout(), z = view.z, wx = (px - V.w / 2) / z + view.x, wy = (py - V.h / 2) / z + view.y; let best = null, bd = Math.max(34, 24 / z);
      for (const id in L.tr) { const t = L.tr[id]; if (!t.far) continue; if (Math.hypot(Math.cos(t.a) * (OUT0 - 60) - wx, Math.sin(t.a) * (OUT0 - 60) - wy) < Math.max(64, 28 / z)) return { gate: id }; }
      for (const id in L.pos) { const d = Math.hypot(L.pos[id].x - wx, L.pos[id].y - wy); if (d < bd) { bd = d; best = id; } } return best ? { id: best } : null;
    }
    // ---- the card, the bar, the buttons ----
    const esc = (s) => String(s);
    function card() {
      const c = V.el.querySelector(".sc-card"); if (V.gate) { const t = TREE[V.gate], on = open(V.gate), q = hooks.binding(V.gate); c.hidden = false; c.style.setProperty("--c", t.col); c.innerHTML = '<button class="sc-x" data-sc="shut" aria-label="Close">×</button><h3>' + t.name + '</h3><p class="k">' + t.sub + '</p><p class="ln">' + t.fantasy + '</p><p class="pr">' + t.price + "</p>" + (t.law ? '<div class="wc"><b>' + t.law.n + "</b><p>" + t.law.line + "</p></div>" : "") + (on && !K.bound(V.gate) ? "" : on ? '<p class="ok">Bound to you. Every star here is open to you now. Its price runs a quarter higher than it would for someone born to it.</p>' : '<div class="wc"><b>' + q.title + "</b><p>" + q.text + "</p></div>" + '<div class="bt">' + (q.can ? '<button class="go" data-sc="track">' + (q.on ? "Tracking" : "Show me the way") + "</button>" : '<span class="why">' + q.why + "</span>") + "</div>"); return; }
      const st = V.sel && STAR[V.sel], n = st && st.n; if (!n) { c.hidden = true; return; }
      const r = K.R(n.id), got = r >= st.k, w = got ? "" : K.whyStar(V.sel), t = TREE[n.tree], now = st.k > 1 ? n.what(st.k - 1) : null, nx = n.what(st.k); c.hidden = false; c.style.setProperty("--c", t.col);
      let h = '<button class="sc-x" data-sc="shut" aria-label="Close">×</button><h3>' + st.name + '</h3><p class="k">' + (n.kind === "a" ? "Ability for a button" : n.kind === "k" ? "Keystone: choose one of the pair" : t.body ? "Perk" : "Skill") + (n.max > 1 ? ", step " + st.k + " of " + n.max : "") + '</p><p class="ln">' + n.line + "</p>";
      if (n.kind === "a") h += '<p class="pr">' + (n.cost ? "Costs " + Math.round(K.costOf(n)) + " " + window.VHSK2.ARTS[t.art].meter + ". " : "") + "Ready again after " + Math.round(K.cdOf(n) * 10) / 10 + " s.</p>";
      h += '<ul class="wc">' + (nx || now).map((l, i) => "<li" + (now && nx && now[i] !== nx[i] ? ' class="up"' : "") + ">" + l + (now && nx && now[i] !== nx[i] && now[i] ? "<s>step " + (st.k - 1) + ": " + now[i] + "</s>" : "") + "</li>").join("") + "</ul>";
      if (n.kind === "a" && r > 0) { const eq = K.st().eq; const at = eq.indexOf(n.id); h += '<div class="eq"><span>' + (at < 0 ? "Not on a button" : slotName(at)) + '</span><button data-sc="eq">' + (at < 0 ? "Put it on a button" : "Move it") + "</button></div>"; }
      h += '<div class="bt">' + (got ? '<span class="ok">' + (st.k >= n.max ? "Mastered." : "Learned.") + "</span>" + (st.k < n.max ? '<button data-sc="next">Next step</button>' : "") : (w ? '<span class="why">' + w + "</span>" : "") + '<button class="go" data-sc="learn"' + (w ? " disabled" : "") + ">" + (n.kind === "k" ? "Choose this" : "Learn") + "</button>") + "</div>"; c.innerHTML = h;
    }
    function bar() {
      const s = K.st(), own = [s.spark, s.half].filter(Boolean), e = V.el; if (!V.cur || !open(V.cur)) V.cur = own[0] || "str"; const q = K.progress(V.cur), T = TREE[V.cur], pe = e.querySelector(".sc-pts");
      pe.innerHTML = s.lent ? "<span>" + T.name + "</span>" : "<span>" + T.name + "</span><b>" + q.left + "</b> point" + (q.left === 1 ? "" : "s") + (q.free ? " <em>+" + q.free + " to spend anywhere</em>" : ""); pe.classList.toggle("has", q.left + q.free > 0); pe.style.setProperty("--c", T.col2); e.querySelector(".sc-xp i").style.width = Math.round(q.k * 100) + "%"; e.querySelector(".sc-xp span").textContent = s.lent ? (hooks.lent ? hooks.lent() : "") : q.have + " of " + q.need + " to your next point. " + q.how;
      e.querySelector(".sc-tabs").innerHTML = own.concat(CORE, FAR.filter((t) => own.indexOf(t) < 0)).map((id) => { const t = TREE[id], on = open(id), n = on ? K.progress(id).left : 0; return '<button data-sc="tree" data-t="' + id + '" class="' + (on ? "" : "lk") + (id === V.cur ? " cur" : "") + '" style="--c:' + t.col + '">' + window.VHSK2.svgGlyph(on ? t.glyph : "lock", 16) + "<span>" + t.name + "</span>" + (n ? "<em>" + n + "</em>" : "") + "</button>"; }).join("");
      e.querySelector(".sc-load").innerHTML = s.eq.map((id, i) => { const n = id && NODE[id]; return (i === 3 ? "<u></u>" : "") + '<button data-sc="slot" data-i="' + i + '" style="--c:' + (n ? TREE[n.tree].col : "#5a4a2a") + '" aria-label="' + slotName(i) + ": " + (n ? n.name : "empty") + '">' + (n ? window.VHSK2.svgGlyph(n.glyph, 20) : "") + "<i>" + (i % 3 + 1) + "</i></button>"; }).join("");
    }
    const slotName = (i) => (i < 3 ? "First set" : "Second set") + ", button " + (i % 3 + 1);
    function all() { bar(); card(); paint(); hooks.changed(); }
    function ask(html, yes) { const m = document.createElement("div"); m.className = "sc-ask"; m.innerHTML = "<div>" + html + '<p class="bt"><button data-n="0">Keep it as it is</button><button class="go" data-n="1">Unlearn it all</button></p></div>'; m.addEventListener("click", (e) => { const b = e.target.closest("[data-n]"); if (!b && e.target !== m) return; m.remove(); if (b && b.getAttribute("data-n") === "1") yes(); }); V.el.appendChild(m); }
    // both sets and every ability you know, on one panel: pick a button, then what goes on it (or bring an ability and pick its button)
    function picker(slot, held) {
      const m = document.createElement("div"); m.className = "sc-ask"; let cur = slot;
      const draw = () => {
        const eq = K.st().eq, acts = Object.keys(NODE).filter((id) => NODE[id].kind === "a" && K.R(id) > 0), g = (id, z) => window.VHSK2.svgGlyph(NODE[id].glyph, z);
        const set = (k) => "<div>" + [0, 1, 2].map((q) => { const i = k * 3 + q, id = eq[i]; return '<button data-slot="' + i + '" class="' + (i === cur ? "on" : "") + '" style="--c:' + (id ? TREE[NODE[id].tree].col : "#5a4a2a") + '" aria-label="' + slotName(i) + ": " + (id ? NODE[id].name : "empty") + '">' + (id ? g(id, 20) + "<span style=\"margin:0;font-size:inherit;color:inherit\">" + NODE[id].name + "</span>" : "Empty") + "</button>"; }).join("") + "</div>";
        acts.sort((a, b) => (eq.indexOf(a) >= 0) - (eq.indexOf(b) >= 0)); m.innerHTML = '<div class="ab"><div class="hd"><h3>' + (held ? "Where does " + NODE[held].name + " go?" : "Your six abilities") + "</h3>" + (!held && cur >= 0 && eq[cur] ? '<button data-clr="1">Empty it</button>' : "") + '<button class="go" data-done="1">' + (held ? "Cancel" : "Done") + "</button></div><p>" + (held ? "Tap a button. " : "Tap a button, then what goes on it. ") + 'In a fight, Cast turns to the other set.</p><div class="sets"><div style="display:block"><span>First set</span>' + set(0) + '</div><div style="display:block"><span>Second set</span>' + set(1) + "</div></div>" +
          (held ? "" : acts.length ? '<div class="pk">' + acts.map((id) => '<button data-id="' + id + '" class="' + (eq.indexOf(id) >= 0 ? "used" : "") + '" style="--c:' + TREE[NODE[id].tree].col + '">' + g(id, 20) + "<span>" + NODE[id].name + "</span></button>").join("") + "</div>" : "<p>No abilities yet. The diamond stars are abilities. Learn one and it goes on a button.</p>") +
"</div>";
      };
      m.addEventListener("click", (e) => {
        const q = (n) => { const b = e.target.closest("[data-" + n + "]"); return b && b.getAttribute("data-" + n); }; let v;
        if (e.target === m || q("done")) return m.remove();
        if ((v = q("slot")) !== null && v !== undefined) { if (held) { K.equip(held, +v); all(); return m.remove(); } cur = +v; return draw(); }
        if (q("clr")) { K.equipSlot(cur); all(); return draw(); }
        if ((v = q("id"))) { K.equip(v, cur); const nx = K.st().eq.indexOf(null); if (nx >= 0) cur = nx; all(); draw(); }
      });
      draw(); V.el.appendChild(m);
    }
    function click(e) {
      const b = e.target.closest("[data-sc]"); if (!b) return; const a = b.getAttribute("data-sc"); e.stopPropagation();
      if (a === "close") return hooks.close(); if (a === "shut") { V.sel = V.gate = null; card(); return paint(); }
      if (a === "tree") { V.gate = null; const id = b.getAttribute("data-t"); goTree(id); if (!open(id) || TREE[id].law) { V.gate = id; card(); } return; }
      if (a === "slot") return picker(+b.getAttribute("data-i")); if (a === "eq") return picker(-1, STAR[V.sel].n.id);
      if (a === "home") { V.sel = V.gate = null; card(); return go(0, 0, Math.min(0.42, V.h / 900)); } if (a === "wide") { V.sel = V.gate = null; card(); return go(0, 0, Math.max(0.05, V.h / 5200)); }
      if (a === "track") { hooks.track(V.gate); return card(); }
      if (a === "next") return select(K.starId(STAR[V.sel].n.id, STAR[V.sel].k + 1));
      if (a === "learn") { const n = STAR[V.sel].n, p = layout().pos[V.sel]; if (K.whyStar(V.sel) || !K.learn(n.id)) return card(); V.burst.push({ x: p.x, y: p.y, t: 0, col: TREE[n.tree].col }); try { navigator.vibrate && navigator.vibrate(12); } catch (x) {} return all(); }
      if (a === "un") { if (K.st().lent) return hooks.toast("These skills aren't yours to unlearn."); const c = K.respecCost(); if (K.spent() < 1) return hooks.toast("Nothing to unlearn yet."); if (hooks.crowns() < c) return hooks.toast("A tutor asks " + c + " crowns to unlearn it all."); ask("<h3>Unlearn it all</h3><p>Every star goes dark and every point comes back to the branch that earned it, for " + c + " crowns. Bindings you have won stay won. Marks from the arts stay too, and for five days every price costs a quarter more.</p>", () => { if (K.respec()) { V.sel = null; all(); } }); }
    }
    function size() { if (!V.cv) return; const r = V.cv.parentNode.getBoundingClientRect(); if (!r.width) return; V.dpr = Math.min(2, window.devicePixelRatio || 1); if (V.w !== r.width || V.h !== r.height) { V.w = r.width; V.h = r.height; V.cv.width = Math.round(V.w * V.dpr); V.cv.height = Math.round(V.h * V.dpr); V.bg = null; } if (!view.ok) { view.ok = 1; view.z = Math.min(0.42, V.h / 900); } paint(); }
    function html() { css(); setTimeout(mount, 0); return '<div class="sc" id="starchart"><canvas aria-label="Star chart of skills and perks. Drag to move, pinch to zoom, tap a star."></canvas><div class="sc-top"><div class="sc-pts"></div><div class="sc-xp"><u><i></i></u><span></span></div><div class="sc-load"></div><button class="sc-cl" data-sc="close">Close</button></div><div class="sc-side"><button data-sc="home" aria-label="Back to the middle">You</button><button data-sc="wide" aria-label="See the whole chart">All</button><button data-sc="un">Unlearn</button></div><div class="sc-card" hidden></div><div class="sc-tabs"></div></div>'; }
    function mount() {
      const el = document.getElementById("starchart"); if (!el || V.el === el) return; V.el = el; V.cv = el.querySelector("canvas"); V.g = V.cv.getContext("2d"); V.w = V.h = 0; if (V.sel && !STAR[V.sel]) V.sel = null; V.gate = null;
      const pt = new Map(); let mv = 0, pd = 0, last = 0;
      const xy = (e) => { const r = V.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      V.cv.addEventListener("pointerdown", (e) => { e.stopPropagation(); try { V.cv.setPointerCapture(e.pointerId); } catch (x) {} pt.set(e.pointerId, xy(e)); if (pt.size === 1) mv = 0; pd = 0; V.vx = V.vy = 0; V.anim = null; });
      V.cv.addEventListener("pointermove", (e) => { const o = pt.get(e.pointerId); if (!o) return; const n = xy(e), dx = n[0] - o[0], dy = n[1] - o[1]; pt.set(e.pointerId, n); if (pt.size === 1) { mv += Math.hypot(dx, dy); if (mv > 7) { view.x -= dx / view.z; view.y -= dy / view.z; V.vx = dx; V.vy = dy; last = Date.now(); clamp(); paint(); } } else { mv = 99; const q = [...pt.values()], d = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]), cx = (q[0][0] + q[1][0]) / 2, cy = (q[0][1] + q[1][1]) / 2; if (pd) zoom(d / pd, cx, cy); view.x -= dx / 2 / view.z; view.y -= dy / 2 / view.z; clamp(); pd = d; } });
      const up = (e) => { if (!pt.delete(e.pointerId)) return; pd = 0; if (pt.size) return; if (mv <= 7 && e.type === "pointerup") { V.vx = V.vy = 0; const p = xy(e), h = hitTest(p[0], p[1]); if (h && h.gate) { V.sel = null; V.gate = h.gate; card(); paint(); } else if (h) select(h.id, view.z >= 0.5 && p[0] < V.w - 330 && p[0] > 60); else if (V.sel || V.gate) { V.sel = V.gate = null; card(); paint(); } } else if (Date.now() - last > 60) V.vx = V.vy = 0; else paint(); };
      V.cv.addEventListener("pointerup", up); V.cv.addEventListener("pointercancel", up);
      V.cv.addEventListener("wheel", (e) => { e.preventDefault(); const p = xy(e); zoom(Math.exp(-e.deltaY * 0.0016), p[0], p[1]); }, { passive: false }); el.addEventListener("click", click);
      ["touchmove", "touchstart"].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
      bar(); size(); card(); setTimeout(size, 60); setTimeout(size, 360); if (V.sel) select(V.sel, true);
      const fresh = K.spent() < 1; if (fresh && !V.told) { V.told = 1; }
    }
    function zoom(k, cx, cy) { const z0 = view.z, wx = (cx - V.w / 2) / z0 + view.x, wy = (cy - V.h / 2) / z0 + view.y; view.z = Math.max(0.045, Math.min(1.5, z0 * k)); view.x = wx - (cx - V.w / 2) / view.z; view.y = wy - (cy - V.h / 2) / view.z; clamp(); paint(); }
    window.addEventListener("resize", size);
    function css() {
      if (document.getElementById("sc-css")) return; const s = document.createElement("style"); s.id = "sc-css"; const L = "env(safe-area-inset-left,0px)", R = "env(safe-area-inset-right,0px)", B = "env(safe-area-inset-bottom,0px)", T = "env(safe-area-inset-top,0px)";
      s.textContent = `html body .sheet:has(#starchart){left:0!important;right:0!important;top:0!important;bottom:0!important;max-height:none!important;height:100%!important;padding:0!important;border:0!important;border-radius:0!important;background:#06060b!important}.sheet:has(#starchart)::before,.sheet:has(#starchart) #sx{display:none!important}.sheet:has(#starchart) #sbody{position:absolute;inset:0;padding:0!important;margin:0!important;max-width:none!important;overflow:hidden!important}
.sc{position:absolute;inset:0;overflow:hidden;color:#e8dcc0;font:400 .95rem/1.35 'IM Fell English',Georgia,serif;user-select:none;-webkit-user-select:none}.sc canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:grab}.sc canvas:active{cursor:grabbing}
.sc button{font:600 .85rem 'Cinzel',Georgia,serif;letter-spacing:0;text-transform:none;color:#eadcb4;background:#120f14;border:1px solid #6a5632;border-radius:4px;min-height:44px;padding:0 .8rem;margin:0;touch-action:manipulation}.sc button:active{transform:scale(.96)}.sc button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.sc-top{position:absolute;left:calc(.8rem + ${L});right:calc(.8rem + ${R});top:calc(.6rem + ${T});display:flex;align-items:center;gap:.8rem;pointer-events:none;z-index:1}.sc-top::before{content:'';position:absolute;left:-4rem;right:-4rem;top:-3rem;height:8rem;background:linear-gradient(#06060bf2 68%,transparent);z-index:-1;pointer-events:none}.sc-top>*{pointer-events:auto}.sc-pts{padding:.35rem .8rem;border:1px solid #6a5632;border-radius:4px;background:#120f14;color:#a89c86;white-space:nowrap}.sc-pts span{display:block;font:600 .74rem 'Cinzel',Georgia,serif;color:var(--c)}.sc-pts em{font-style:normal;font-size:.8rem;color:#f0cf86}.sc-pts b{font:700 1.25rem 'Cinzel',Georgia,serif}.sc-pts.has{border-color:#f0cf86;color:#ffe9bc;box-shadow:0 0 18px #f0cf8655}
.sc-xp{pointer-events:none;flex:0 1 17rem;font-size:.8rem;line-height:1.25;color:#cbbd98;padding:.35rem .6rem;border-radius:4px;background:#0b0a10d9}.sc-xp u{display:block;height:5px;background:#0008;border:1px solid #5a4a2a;border-radius:3px;overflow:hidden;text-decoration:none}.sc-xp i{display:block;height:100%;background:linear-gradient(#ffd888,#c8873a)}.sc-load{display:flex;gap:6px;margin-left:auto}.sc .sc-load button{position:relative;width:46px;padding:0;border-color:var(--c);color:#fff}.sc-load svg{display:block;margin:auto}.sc-load i{position:absolute;right:4px;bottom:1px;font:600 .68rem 'Cinzel',serif;color:#cbbd98}
.sc-side{position:absolute;left:calc(.8rem + ${L});top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:6px}.sc .sc-side button{min-width:58px;padding:0 .5rem;font-size:.78rem}
.sc-tabs{position:absolute;left:0;right:0;bottom:0;display:flex;gap:6px;overflow-x:auto;padding:1rem calc(.8rem + ${R}) calc(.55rem + ${B}) calc(.8rem + ${L});background:linear-gradient(transparent,#06060be6 55%);scrollbar-width:none;touch-action:pan-x}.sc-tabs::-webkit-scrollbar{display:none}.sc .sc-tabs button{flex:none;display:flex;align-items:center;gap:.4rem;border-color:color-mix(in srgb,var(--c) 60%,#000);font-size:.8rem}.sc-tabs svg{color:var(--c)}.sc .sc-tabs .lk{opacity:.72;border-style:dashed}.sc-tabs em{font:700 .75rem 'Cinzel',serif;font-style:normal;color:#120c08;background:#f0cf86;border-radius:9px;min-width:18px;padding:0 5px;text-align:center}.sc .sc-tabs .cur{border-color:#f0cf86;background:#2a2018}
.sc-card{position:absolute;right:calc(.8rem + ${R});top:calc(4.2rem + ${T});bottom:calc(4.6rem + ${B});width:min(19.5rem,42vw);height:max-content;max-height:calc(100% - 8.8rem - ${B} - ${T});overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y;padding:.8rem .9rem;border:1px solid var(--c);border-radius:6px;background:#0f0c12f2;box-shadow:0 8px 40px #000c}.sc-card[hidden]{display:none}.sc-card h3,.sc-ask h3{margin:0 2.2rem 0 0;font:700 1.12rem/1.2 'Cinzel',Georgia,serif;color:#f8e6b8}.sc-card p{margin:.25rem 0}.sc-card .k{color:var(--c);font-size:.86rem}.sc-card .ln{font-style:italic;color:#cdbf9f}.sc-card .pr{color:#a89c86;font-size:.88rem}.sc .sc-x{position:absolute;right:.3rem;top:.3rem;width:44px;min-height:44px;padding:0;border:0;background:none;font-size:1.4rem}
.sc-card .wc{margin:.5rem 0;padding:0;list-style:none}.sc-card .wc li{padding:.18rem 0 .18rem .8rem;border-left:2px solid var(--c);margin:.2rem 0}.sc-card .up{color:#bfe09a}.sc-card s{display:block;text-decoration:none;color:#9a8f7c;font-size:.84rem}.sc-card .ok{color:#bfe09a}.sc-card .why{color:#e0b080;flex:1}.sc .bt{display:flex;align-items:center;justify-content:flex-end;gap:.6rem;position:sticky;bottom:-.8rem;padding:.4rem 0;background:#0f0c12}.sc button.go{background:linear-gradient(#b0662a,#5c2c10);border-color:#f0cf86;color:#fff4d4}.sc button:disabled{background:#17131a;border-color:#3a3226;color:#7a705e}
.sc-card .eq{display:flex;align-items:center;gap:5px;font-size:.88rem;color:#b8ab92}.sc-card .eq button{width:44px;padding:0}.sc-card .eq .on{background:var(--c);color:#120c08}
.sc-ask{position:absolute;inset:0;z-index:5;display:grid;place-items:center;background:#000a;padding:1rem}.sc-ask>div{max-width:27rem;max-height:86%;overflow-y:auto;padding:1rem 1.1rem;border:1px solid #8a6a34;border-radius:6px;background:#0f0c12}.sc-load u{width:1px;margin:4px 3px;background:#8a6a34}.sc-ask>.ab{width:min(40rem,94vw);max-width:none;box-sizing:border-box}.sc-ask .sets{display:grid;grid-template-columns:1fr 1fr;gap:.9rem;margin:.5rem 0 .2rem}.sc-ask .sets span{display:block;margin-bottom:.25rem;color:#cbbd98;font-size:.88rem}.sc-ask .sets div{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.sc .sc-ask .sets button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:58px;padding:.25rem .15rem;border-color:var(--c);font-size:.72rem;letter-spacing:0!important;line-height:1.1;overflow-wrap:anywhere}.sc .sc-ask .sets .on{outline:2px solid #ffe9bc;outline-offset:1px;background:#2a2018}.sc-ask .hd{display:flex;align-items:center;gap:.5rem}.sc-ask .hd h3{margin:0 auto 0 0}.sc-ask>.ab{padding:.6rem .9rem .8rem;max-height:94%}.sc-ask .ab .pk{grid-template-columns:repeat(4,1fr)}.sc .sc-ask .ab .pk button{font-size:.74rem;line-height:1.15;padding:0 .5rem;letter-spacing:0!important}.sc .sc-ask .pk svg{flex:none}.sc .sc-ask .pk .used{opacity:.62}.sc-ask .ab p{margin:.2rem 0;color:#b8ab92}.sc-ask .pk{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:.6rem}.sc .sc-ask .pk button{display:flex;align-items:center;gap:.5rem;text-align:left;border-color:var(--c)}
@media (orientation:portrait){.sc-card{left:.6rem;right:.6rem;width:auto;top:auto;bottom:calc(4.6rem + ${B});max-height:46%}.sc-xp{display:none}}`;
      document.head.appendChild(s);
    }
    return { html, view, V, select, goTree, paint, hitTest, layout, all };
  }
})();
