/* Volume settings (John, 1 Jan 2027): one slider for the music, one for the effects, in the title's Settings and in the Save game sheet.
   Kept on this device. fx() and mus() give the strength to play at; the slider is squared, so each step sounds like a step to the ear. */
(function () {
  var KEY = "vh_vol", V = { mus: 0.7, fx: 0.4 }, cbs = [];
  try { var o = JSON.parse(localStorage.getItem(KEY) || "{}"); ["mus", "fx"].forEach(function (k) { if (o[k] >= 0 && o[k] <= 1) V[k] = o[k]; }); } catch (e) {}
  var NM = { mus: "Music volume", fx: "Effects volume" };
  window.VHVOL = { fx: function () { return V.fx * V.fx; }, mus: function () { return V.mus * V.mus / 0.49; }, at: function (k) { return V[k]; }, on: function (f) { cbs.push(f); },
    set: function (k, v) { V[k] = Math.max(0, Math.min(1, v)); try { localStorage.setItem(KEY, JSON.stringify(V)); } catch (e) {} cbs.forEach(function (f) { try { f(k); } catch (e) {} }); },
    html: function (k) { return '<div class="vhvol"><label><span>' + NM[k] + '</span><span>' + Math.round(V[k] * 100) + '%</span></label><input type="range" min="0" max="1" step="0.05" value="' + V[k] + '" data-vhvol="' + k + '" aria-label="' + NM[k] + '"></div>'; } };
  // wherever a slider is shown, moving it sets the volume; letting go of the effects one plays a step and a blow at the new level
  document.addEventListener("input", function (e) { var k = e.target && e.target.getAttribute && e.target.getAttribute("data-vhvol"); if (!k) return; VHVOL.set(k, parseFloat(e.target.value)); var l = e.target.parentNode.querySelector("label span:last-child"); if (l) l.textContent = Math.round(V[k] * 100) + "%"; }, true);
  document.addEventListener("change", function (e) { if (e.target && e.target.getAttribute && e.target.getAttribute("data-vhvol") === "fx" && window.VHSND && VHSND.taste) VHSND.taste(); }, true);
})();
/* Brightness setting: a slider in the Save game sheet. Stored on this device; scene3d reads window.__vhBright every frame. */
(function () {
  var KEY = "vh_bright";
  function get() { try { var v = parseFloat(localStorage.getItem(KEY)); return v >= 0.6 && v <= 2 ? v : 1; } catch (e) { return 1; } }
  function set(v) { window.__vhBright = v; try { localStorage.setItem(KEY, String(v)); } catch (e) {} }
  window.__vhBright = get();
  window.VHBR = { html: function () { return '<div class="vhvol"><label><span>Brightness</span><span>' + pct(get()) + '</span></label><input type="range" min="0.7" max="1.8" step="0.05" value="' + get() + '" data-vhbr aria-label="Brightness"></div>'; } };
  document.addEventListener("input", function (e) { if (!e.target || !e.target.hasAttribute || !e.target.hasAttribute("data-vhbr")) return; var v = parseFloat(e.target.value); set(v); var l = e.target.parentNode.querySelector("label span:last-child"); if (l) l.textContent = pct(v); }, true);
  var css = document.createElement("style");
  css.textContent = ".vhvol{margin:.5rem 0}.vhvol label{display:flex;justify-content:space-between;font-size:.9rem}.vhvol input{width:100%;min-height:36px;accent-color:#c8863a;margin:0}.vhbr{margin:.6rem 0 .2rem}.vhbr label{display:flex;justify-content:space-between;font-size:.9rem}.vhbr input{width:100%;accent-color:#c8863a;margin:.4rem 0}.vhbr .dim-t{margin:0}.vhbr a{color:#e8b070}";
  document.head.appendChild(css);
  function pct(v) { return Math.round(v * 100) + "%"; }
  var mo = new MutationObserver(function () {
    var sb = document.getElementById("sbody"); if (!sb || sb.querySelector(".vhbr")) return;
    var h2 = sb.querySelector("h2"); if (!h2 || h2.textContent.trim() !== "Save game") return;
    var w = document.createElement("div"); w.className = "vhbr";
    w.innerHTML = '<div class="sec">Display</div><label for="vhbrr"><span>Brightness</span><span id="vhbrv">' + pct(get()) + '</span></label>' +
      '<input id="vhbrr" type="range" min="0.7" max="1.8" step="0.05" value="' + get() + '" aria-label="Brightness">' +
      '<p class="dim-t">Turn it up if caves and nights are too dark on your screen. <a href="#" id="vhbrx">Reset</a></p><div class="sec">Sound</div>' + VHVOL.html("mus") + VHVOL.html("fx");
    var sub = sb.querySelector(".sub"); (sub || h2).insertAdjacentElement("afterend", w);
    var r = w.querySelector("#vhbrr"), out = w.querySelector("#vhbrv");
    r.addEventListener("input", function () { var v = parseFloat(r.value); set(v); out.textContent = pct(v); });
    w.querySelector("#vhbrx").addEventListener("click", function (e) { e.preventDefault(); r.value = 1; set(1); out.textContent = pct(1); });
  });
  function arm() { var sb = document.getElementById("sbody"); if (sb) mo.observe(sb, { childList: true, subtree: true }); else setTimeout(arm, 500); }
  arm();
})();
