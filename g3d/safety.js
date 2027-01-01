/* If the phone shuts the game's page down, pick up where it stopped (John, 1 Jan 2027: "sometimes the game will crash and then just go back to
   title screen"). iOS ends a page that uses too much memory and the app opens it again from the start. A note is kept every few seconds of where you
   are; if the page opens again in the same run of the app, it goes straight back into your save instead of the title, and keeps a line about what was
   happening for the Settings screen. Only in the iPhone app, which gives each launch its own mark (__vhLaunch); on the web nothing here runs. */
(function () {
  var L = window.__vhLaunch, K = "vh_alive", LOGK = "vh_stops"; if (!L) return;
  function get(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } } function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var was = get(K), died = !!(was && was.l === L && was.play), again = died && was.s >= 20, warn = 0, ls = 0, lw = 0, t0 = Date.now();
  if (died) { var g = get(LOGK) || []; g.push({ at: was.t, in: was.w, min: was.m, gfx: was.g, geo: was.n, tex: was.x, warn: was.k }); put(LOGK, g.slice(-8)); }
  function beat() { var A = null, r = window.__vh3dRenderer, S = window.__vh3dStage, t = document.getElementById("title"), play = !!(t && t.hidden); try { A = window.__vh && window.__vh.AR(); } catch (e) {}
    put(K, { l: L, t: Date.now(), play: play, w: A ? A.id + (A.sp && A.sp.name ? " " + A.sp.name : "") : "map", m: Math.round((Date.now() - t0) / 60000), g: S ? S.tier : "", n: r ? r.info.memory.geometries : 0, x: r ? r.info.memory.textures : 0, k: warn, s: Math.round((Date.now() - t0) / 1000) });
  }
  window.__vhLowMem = function () { warn++; if (Date.now() - lw < 60000) return; lw = Date.now(); try { window.__vh3dStage && window.__vh3dStage.lighten && window.__vh3dStage.lighten(); } catch (e) {} if (Date.now() - ls > 20000) { ls = Date.now(); try { window.__vhSave && window.__vhSave(); } catch (e) {} } beat(); };
  window.VHSAFE = { died: died, warns: function () { return warn; }, line: function () { var g = get(LOGK) || [], q = g[g.length - 1]; if (!q) return "No stops recorded."; var d = new Date(q.at); return g.length + " recorded. Last: " + d.toLocaleDateString() + " " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + ", " + q.in + ", after " + q.min + " min, " + (q.gfx || "no 3D") + ", " + q.geo + "/" + q.tex + (q.warn ? ", low memory" : "") + "."; } };
  document.addEventListener("visibilitychange", function () { if (document.hidden) { var t = document.getElementById("title"); try { t && t.hidden && window.__vhSave && window.__vhSave(); } catch (e) {} beat(); } });
  setInterval(beat, 8000);
  // (if it stopped within seconds of opening, the title is the safer place: no going round in circles)
  if (again) { var n = 0, iv = setInterval(function () { var b = document.getElementById("tcont"), t = document.getElementById("title"); if (++n > 40 || (t && t.hidden)) { clearInterval(iv); return; } if (!b || b.hidden || !window.__vh) return; clearInterval(iv); b.click(); setTimeout(function () { try { window.__vhToast && window.__vhToast("The phone closed the game for a moment. You're back at your last save."); } catch (e) {} }, 2500); }, 150); }
})();
