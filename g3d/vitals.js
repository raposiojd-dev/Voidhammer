// Your own health, made hard to miss (playtesters could not find it): one broad crimson bar with a heart and a number, the same
// walking and in battle. What a blow just cost you hangs pale on the bar for a moment, a short copy of it shows over your head while
// you are being hit, and when you are nearly down the bar beats and the edges of the screen stay red until you mend.
const CSS = `
.vt{position:relative;display:flex;align-items:center;width:min(15.5rem,36vw);height:26px;pointer-events:none;font:700 .86rem/1 'IBM Plex Mono',ui-monospace,monospace;color:#fff}
.vt svg{position:relative;z-index:2;flex:none;width:32px;height:32px;margin-right:-13px;overflow:visible;filter:drop-shadow(0 2px 2px #000a)}
.vt-b{position:relative;flex:1;height:20px;border:2px solid #0d0605;border-radius:3px;background:#2a0b0ceb;box-shadow:0 0 0 1px #d9b56a,0 3px 10px #000a;overflow:hidden}
.vt-b i{position:absolute;left:0;top:0;bottom:0;width:100%;transform-origin:0 50%}
.vt-b .g{background:#ffe6b0;transition:transform .55s ease-in .38s}.vt-b .f{background:linear-gradient(#ff6a5e,#e01f2d 42%,#a80f20);transition:transform .12s ease-out}
.vt-b .t{background:repeating-linear-gradient(90deg,transparent 0 calc(100%/var(--n) - 2px),#12060699 calc(100%/var(--n) - 2px) calc(100%/var(--n)))}
.vt b{position:absolute;z-index:3;right:9px;top:50%;transform:translateY(-50%);text-shadow:0 0 3px #000,0 1px 2px #000,0 0 6px #000;font-variant-numeric:tabular-nums}
.vt.heal .vt-b .f{filter:brightness(1.5)}.vt.heal .vt-b{box-shadow:0 0 0 1px #d9b56a,0 0 16px #8fe08acc}
.vt.hit{animation:vtHit .34s ease-out}.vt.hit .vt-b{box-shadow:0 0 0 2px #fff,0 0 18px #ff4a3a}
.vt.low svg{animation:vtBeat .8s ease-in-out infinite}.vt.low .vt-b{animation:vtLow .8s ease-in-out infinite}
@keyframes vtHit{0%{transform:translateX(-7px)}30%{transform:translateX(6px)}60%{transform:translateX(-3px)}100%{transform:none}}
@keyframes vtBeat{0%,100%{transform:scale(1)}22%{transform:scale(1.28)}44%{transform:scale(1.04)}58%{transform:scale(1.18)}}
@keyframes vtLow{0%,100%{box-shadow:0 0 0 1px #d9b56a,0 0 4px #ff2a2a66}25%{box-shadow:0 0 0 2px #ff8a78,0 0 20px #ff2a2a}}
.vt-edge{position:absolute;inset:0;z-index:1;pointer-events:none;opacity:0;transition:opacity .5s;background:radial-gradient(64% 72% at 50% 50%,transparent 58%,#a00a1455 82%,#c80c18b8 100%)}
.vt-edge.on{opacity:1;animation:vtEdge .8s ease-in-out infinite}@keyframes vtEdge{0%,100%{opacity:.62}25%{opacity:1}}
.vt-over{position:absolute;left:0;top:0;z-index:4;width:74px;height:10px;margin-left:-37px;border:2px solid #0d0605;border-radius:3px;background:#2a0b0ceb;box-shadow:0 0 0 1px #ffe6b0;overflow:hidden;pointer-events:none;opacity:0;transition:opacity .3s;will-change:transform}
.vt-over.on{opacity:1;transition-duration:.05s}.vt-over i{position:absolute;inset:0;transform-origin:0 50%;background:linear-gradient(#ff6a5e,#e01f2d 50%,#b01022)}
#vh3d .v3-hp .vt{width:100%;letter-spacing:0}#vh3d .v3-bars .v3-bar{height:6px;opacity:.85}
#area.v3on #ahearts{display:none}#area.v3on #ahud .vt{margin:.1rem 0 .5rem calc(.1rem + env(safe-area-inset-left,0px))}
.vt-need{animation:vtNeed .8s ease-in-out infinite!important}@keyframes vtNeed{0%,100%{filter:drop-shadow(0 0 3px #ff5a4a)}25%{filter:drop-shadow(0 0 5px #ff5a4a) drop-shadow(0 0 14px #ff5a4a) brightness(1.25)}}
@media (orientation:landscape) and (max-height:520px){#vh3d .v3-hp{width:min(15.5rem,30vw)!important}#vh3d .v3-bars{max-width:min(22rem,42vw)!important}}
@media (orientation:portrait){#vh3d .v3-hp,#vh3d.touch .v3-hp{top:calc(.6rem + env(safe-area-inset-top,0px));bottom:auto;width:min(13rem,48vw)}}
@media (prefers-reduced-motion:reduce){.vt,.vt *,.vt-edge,.vt-need{animation:none!important}.vt-edge.on{opacity:.85}}`;
const HEART = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 28C7 21.500 2.500 16.500 2.500 10.800 2.500 6.500 5.700 3.700 9.400 3.700c2.700 0 5.100 1.500 6.600 4 1.500-2.500 3.900-4 6.600-4 3.700 0 6.900 2.800 6.900 7.100C29.500 16.500 25 21.500 16 28z" fill="#e01f2d" stroke="#0d0605" stroke-width="4.500" stroke-linejoin="round"/><path d="M16 28C7 21.500 2.500 16.500 2.500 10.800 2.500 6.500 5.700 3.700 9.400 3.700c2.700 0 5.100 1.500 6.600 4 1.500-2.500 3.900-4 6.600-4 3.700 0 6.900 2.800 6.900 7.100C29.500 16.500 25 21.500 16 28z" fill="#e8293a" stroke="#d9b56a" stroke-width="1.500"/><path d="M6.500 11c0-2.400 1.400-3.800 3.300-3.900" fill="none" stroke="#ffc2b8" stroke-width="2.200" stroke-linecap="round"/></svg>';

// root: the 3D view (edges and the bar overhead live there). hearts: count in hearts, else a percentage
export function makeVitals(root, hearts) {
  if (!document.getElementById("vt-css")) { const s = document.createElement("style"); s.id = "vt-css"; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement("div"); el.className = "vt"; el.setAttribute("role", "meter"); el.setAttribute("aria-label", "Your health"); el.setAttribute("aria-valuemin", "0");
  el.innerHTML = HEART + '<div class="vt-b"><i class="g"></i><i class="f"></i>' + (hearts ? '<i class="t"></i>' : "") + "</div><b></b>";
  const g = el.querySelector(".g"), f = el.querySelector(".f"), tk = el.querySelector(".t"), num = el.querySelector("b");
  const edge = document.createElement("div"); edge.className = "vt-edge"; root.appendChild(edge); const over = document.createElement("div"); over.className = "vt-over"; over.innerHTML = "<i></i>"; root.appendChild(over);
  let hp0 = null, mx0 = 0, overT = 0, hitT = 0, healT = 0, low = false;
  const say = (n) => String(Math.round(n * 10) / 10);
  return { el, get low() { return low; },
    // call every frame. pos(el): puts the bar overhead, false when the hero is off screen
    set(hp, max, dt, pos) {
      hp = Math.max(0, hp); max = Math.max(0.01, max); const k = Math.min(1, hp / max);
      if (hp !== hp0 || max !== mx0) {
        const d = hp0 === null || max !== mx0 ? 0 : (hp - hp0) / max; const s = "scaleX(" + k.toFixed(4) + ")"; f.style.transform = s; g.style.transform = s; over.firstChild.style.transform = s;
        if (d < -0.004) { el.classList.remove("hit", "heal"); void el.offsetWidth; el.classList.add("hit"); hitT = 0.34; healT = 0; overT = 2.6; } else if (d > 0.03) { el.classList.add("heal"); healT = 0.6; }
        num.textContent = hearts ? say(hp) + " / " + say(max) : Math.ceil(k * 100) + "%"; if (tk) tk.style.setProperty("--n", Math.max(1, Math.round(max))); el.setAttribute("aria-valuemax", say(max)); el.setAttribute("aria-valuenow", say(hp));
        hp0 = hp; mx0 = max; low = k > 0 && k <= 0.34; el.classList.toggle("low", low); edge.classList.toggle("on", low);
      }
      if (hitT > 0 && (hitT -= dt) <= 0) el.classList.remove("hit"); if (healT > 0 && (healT -= dt) <= 0) el.classList.remove("heal");
      if (overT > 0) overT -= dt; over.classList.toggle("on", (overT > 0 || low) && k > 0 && !!pos && pos(over) !== false);
    },
    dispose() { el.remove(); edge.remove(); over.remove(); } };
}
