// Voidhammer: The Shattered Realms. The off-map places in 3D: Ashford, every hub, town, village and castle area,
// the roads, caves, camps, the builder's yard and the overland walk.
// This module only draws. The existing area simulation in index.html (AR: movement, collision, enemies, quests,
// chests, exits, dialogue) runs exactly as before; the bridge hands this module a read-only view of it plus a few
// input calls (move, strike, talk, shoot). So every quest, flag, number and save key is untouched.
// One sim pixel is PX metres; one 16 px tile is T metres. Sim x runs east (+x), sim y runs south (+z).
import { makeDaylight } from "./daylight.js";
import { Lamp } from "./lamps.js";
import { roomLight, caveLight } from "./indoors.js";
import { makeMinds } from "./folkmind.js";
import { makePlace, placeKind } from "./places.js";
import { KIT_LOOK } from "./outfit.js";
import { makeVitals } from "./vitals.js";
import { longWagon } from "./wagon.js";
import { makeWork } from "./work.js";
import { buildInn } from "./inn.js";
import { buildArena, buildHall, buildHouse, arenaFront } from "./arena.js";
import { K3 } from "./scene3d.js";
import { tack, seat, unseat, reins, footfalls } from "./rider.js";
import { skyline, land, hillAt, farLand } from "./land.js";
import { PHOTO, VH_WX, HARD, hardMap, bursts, bladeArc, strikeFx, Merge, paintedSky, grassField, groundMat, horizonBand, loadArt, useSkyEnv, waterMat, grassRing, footDust } from "./art.js";
import { makeWeather } from "./weather.js";
import { makeRays } from "./rays.js";
import { makeRealmLand } from "./realmland.js";
import { makeWade, puddleAt } from "./wade.js";
import { makeLife } from "./life.js";
import { makeTitans } from "./titan.js";
import { BARKS } from "./barks.js";
import { setBiome, modelTree, modelProp, undergrowth, pickW, biomeOf, recoloured, pack, FIRE, loadPack } from "./models.js";
import { CAPS, LIQ, landmarks, surround, scenery, landH, landTint, wallStyle } from "./towns3d.js";
import { clone as skClone } from "./lib/SkeletonUtils.js";
// half-size numbers where the phone has them: the open world keeps a height for each of its 7.8 million tiles, twice
// (kept out here on purpose: a timer made inside buildArea would hold the whole place in memory until it rang)
function fadeKeys(kk) { setTimeout(() => { if (kk) kk.style.cssText += ";transition:opacity 1s;opacity:0"; }, 14000); }
const F16 = typeof Float16Array === "function" ? Float16Array : Float32Array;
const { THREE, REALMS, townTone, VOIDC, GROUND_TEX, GRASS_TINT, PUD, CLOUD, COLD, tree, hashStr, rng, vnoise, clamp, lerp, angLerp, shade, mix,
  SUN, lantern: lanternAt, makeStage, makeKit, whenChars, heroLook, mateLook, kaelLook, figure, animFigure, Batch, lights, particles, pool, torch, followCam, moveIntent, labelSprite, radialTex, esc } = K3;

export const T = 1.35, PX = T / 16;
const CH = 24; // tiles per culling chunk
let LODR = 28; // metres: chunks further than this draw their cheap twin instead of the model trees
const WALL_STYLE = { ember: "frame", stone: "stone", storm: "frame", light: "ashlar", frost: "planks", spirit: "ashlar", shadow: "stone", metal: "brick" };
const ROOF_TEX = { ember: "tile", stone: "stone", storm: "slate", light: "tile", frost: "slate", spirit: "slate", shadow: "slate", metal: "slate" };
// house kinds (from the 2D town painter) that open a section of the settlement sheet
const KIND = { tavern: ["tavern", "Inn"], smithy: ["smith", "Smithy"], barracks: ["barracks", "Barracks"], market: ["market", "Market"], granary: ["market", "Granary"], mill: ["market", "Mill"], yard: ["build", "Builders' Yard"], farm: ["fields", "The Fields"], watch: ["watch", "Watch house"] };
const FEMALE = /\b(Mara|Marta|Nessa|Odela|Ilythe|Sella|Tamsin|Wen|Anwen|Orrel|Elyndra|Wren|Lady|Sister|Mother|Widow|Dame|Aunt|Gran|Nan|Maid|Mistress|Hild|Brannagh|Ysane|Lume)\b/i;

let styled = false;
function styleOnce() {
  if (styled) return; styled = true;
  const st = document.createElement("style");
  st.textContent = `
#area.v3on #acv,#area.v3on #astick,#area.v3on #ause{visibility:hidden!important;pointer-events:none!important}
#area.v3on{background:#0b0907}
#vh3d.v3-area{z-index:0}
#vh3d.v3-area .v3-top{top:auto;bottom:auto;top:calc(40% + env(safe-area-inset-top,0px));right:.55rem;flex-direction:column;align-items:flex-end}
#vh3d.v3-area .v3-top button{min-width:5.2rem;padding:.55rem .6rem}
#vh3d.v3-area .v3-top button.on{background:#c8873a;color:#1a1208}
#vh3d .v3-mapq{position:absolute;right:calc(7.2rem + env(safe-area-inset-right,0px));top:calc(.7rem + env(safe-area-inset-top,0px));z-index:6;display:flex;flex-direction:column;align-items:center;min-width:5.6rem;padding:.38rem .6rem;border-radius:14px;background:linear-gradient(#3a2a14e8,#1a1208e8);border:1px solid #c8a060;color:#f4e2b8;font:700 .64rem Cinzel,Georgia,serif;letter-spacing:.08em;text-transform:uppercase;touch-action:manipulation;cursor:pointer}
#vh3d .v3-mapq small{font:500 .5rem 'IBM Plex Mono',ui-monospace,monospace;letter-spacing:.04em;text-transform:none;opacity:.8}
/* phones held sideways: the round map sits beside the menu, clear of the ability arc, and is itself the Map button */
@media (orientation:landscape) and (max-height:520px){#omini{top:calc(.4rem + env(safe-area-inset-top,0px))!important;right:calc(4.5rem + env(safe-area-inset-right,0px))!important;width:100px!important;height:100px!important}
#vh3d .v3-mapq{top:calc(.4rem + env(safe-area-inset-top,0px));right:calc(4.5rem + env(safe-area-inset-right,0px));width:100px;height:100px;min-width:0;padding:0 0 .3rem;border-radius:50%;background:none;border:0;box-shadow:none;justify-content:flex-end;text-shadow:none;color:transparent;font-size:.62rem}#vh3d .v3-mapq small{display:none}}
@media (orientation:landscape) and (max-height:385px){#omini{width:78px!important;height:78px!important}#vh3d .v3-mapq{width:78px;height:78px;padding-bottom:.1rem}}
#vh3d .v3-fort{position:absolute;z-index:6;left:50%;top:calc(3.1rem + env(safe-area-inset-top,0px));transform:translateX(-50%);padding:.4rem .9rem;border-radius:4px;background:rgba(10,7,4,.8);border:1px solid #6a5a3a;color:#e8dcc0;font:500 .82rem 'Cormorant Garamond',Georgia,serif;white-space:nowrap}#vh3d .v3-fort b{margin-right:.6rem;color:#9bc27a}#vh3d .v3-fort.searching b{color:#ffc060}#vh3d .v3-fort.seen b,#vh3d .v3-fort.alarm b{color:#ff6a4a}#vh3d .v3-fort[hidden],#vh3d .v3-grip[hidden]{display:none}
#vh3d .v3-grip{position:absolute;z-index:6;left:50%;bottom:5.4rem;width:11rem;height:.6rem;margin-left:-5.5rem;border:1px solid #b8923a;border-radius:4px;background:#120d08cc;overflow:hidden}#vh3d .v3-grip i{display:block;height:100%;background:linear-gradient(90deg,#c23a2a,#e3b45a)}
#vh3d .v3-dodge{right:calc(7.6rem + env(safe-area-inset-right,0px));bottom:calc(8.5rem + env(safe-area-inset-bottom,0px))}#vh3d .v3-eye{position:absolute;z-index:6;left:calc(150px + env(safe-area-inset-left,0px));bottom:calc(66px + env(safe-area-inset-bottom,0px));display:flex;align-items:center;gap:.4rem;padding:.25rem .55rem .3rem .4rem;border:1px solid #8a6a3088;border-radius:5px;background:#0c0906c0;color:#d9c9a0;font:600 .7rem 'Cinzel',Georgia,serif;white-space:nowrap;pointer-events:none}#vh3d .v3-eye[hidden]{display:none}#vh3d .v3-eye svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8}#vh3d .v3-eye b{display:block;font-weight:600}#vh3d .v3-eye u{display:block;height:4px;margin-top:2px;min-width:4.6rem;border-radius:2px;background:#2a1c14;overflow:hidden;text-decoration:none}#vh3d .v3-eye s{display:block;height:100%;background:#e8d08a}#vh3d .v3-eye.look{color:#ffb060;border-color:#ffb060}#vh3d .v3-eye.look s{background:#ffb060}#vh3d .v3-eye.seen{color:#ff7a5a;border-color:#ff7a5a}#vh3d .v3-eye.seen s{background:#ff7a5a}@media (orientation:portrait){#vh3d .v3-eye{left:14px;bottom:calc(204px + env(safe-area-inset-bottom,0px))}}#vh3d .v3-crouch{right:calc(11.7rem + env(safe-area-inset-right,0px));bottom:calc(8.5rem + env(safe-area-inset-bottom,0px))}
#vh3d.v3-tray .v3-dodge{right:calc(12.4rem + env(safe-area-inset-right,0px))}#vh3d.v3-tray .v3-crouch{right:calc(16.5rem + env(safe-area-inset-right,0px))}
@media (max-width:600px){#vh3d .v3-dodge,#vh3d.v3-tray .v3-dodge{right:12.4rem;bottom:calc(1.3rem + env(safe-area-inset-bottom,0px))}#vh3d .v3-crouch,#vh3d.v3-tray .v3-crouch{right:16.4rem;bottom:calc(1.3rem + env(safe-area-inset-bottom,0px))}#vh3d .v3-use{bottom:calc(9.4rem + env(safe-area-inset-bottom,0px));min-width:9rem;max-width:46vw;padding:.85rem 1rem;font-size:.92rem}#vh3d.v3-area .v3-top{top:calc(30% + env(safe-area-inset-top,0px))}#vh3d.v3-area .v3-top button{min-width:4.4rem;padding:.45rem .4rem;font-size:.54rem}}
#vh3d .v3-fl{position:absolute;left:0;top:0;pointer-events:none;font:700 .95rem 'IBM Plex Mono',monospace;color:#ffe9b0;text-shadow:0 1px 3px #000,0 0 6px #000;white-space:nowrap;will-change:transform}
#vh3d .v3-fl.h{color:#ff7a6a}
#vh3d .v3-hb{position:absolute;left:0;top:0;width:46px;height:6px;margin-left:-23px;background:#120c08cc;border:1px solid #000;pointer-events:none;will-change:transform}
#vh3d .v3-hb i{display:block;height:100%;background:#d4562c}
#vh3d .v3-hb span{position:absolute;left:50%;bottom:100%;transform:translateX(-50%);padding-bottom:3px;white-space:nowrap;font:600 .74rem 'Cinzel',Georgia,serif;color:#f4e3b8;text-shadow:0 1px 2px #000,0 0 4px #000}
#vh3d .v3-hb.boss{width:90px;margin-left:-45px;height:8px}
#vh3d .v3-hb.y i{background:#e0d070}
#vh3d .v3-tag{position:absolute;left:0;top:0;pointer-events:none;padding:.2rem .45rem;background:#0c0906d8;border:1px solid #6a5535;border-radius:3px;font:600 .72rem 'IBM Plex Mono',monospace;white-space:nowrap;transform-origin:50% 100%;will-change:transform}
#vh3d .v3-bark{position:absolute;left:0;top:0;max-width:15rem;padding:.45rem .65rem;background:#f4ead2f0;color:#22180e;border-radius:10px;font:italic .82rem/1.3 Georgia,serif;pointer-events:none;box-shadow:0 3px 10px #0008;will-change:transform;transition:opacity .3s}
#vh3d .v3-bark:after{content:'';position:absolute;left:50%;bottom:-7px;margin-left:-6px;border:6px solid transparent;border-top-color:#f4ead2f0;border-bottom:0}
#vh3d .v3-hurt{position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 90px 30px #b0201088;opacity:0;transition:opacity .08s}
#vh3d.touch .v3-keys{display:none}
#vh3d.v3-area .v3-keys{right:auto;left:1rem;bottom:1rem;text-align:left}
#area.v3on #ahud .abtns{display:none!important}
#area.v3on #ahearts{margin-top:0!important;padding:.15rem .9rem .35rem 0;font-size:1.15rem;pointer-events:auto;cursor:pointer;margin-left:env(safe-area-inset-left,0px)}
#area.v3on #aobj{display:block;width:max-content;max-width:min(17rem,46vw);margin-top:.1rem;margin-left:env(safe-area-inset-left,0px);padding:.3rem .55rem .32rem;border-left:2px solid #c8873a;border-radius:0 4px 4px 0;background:linear-gradient(90deg,rgba(12,9,6,.62),rgba(12,9,6,.22));font-size:.68rem!important;line-height:1.3;color:#e8d8b4;pointer-events:auto;cursor:pointer;opacity:0;transform:translateX(-6px);transition:opacity .6s,transform .6s}
#area.v3on #aobj b{display:block;font-size:.6rem;letter-spacing:.12em;text-transform:uppercase;color:#d8b868}
#aobj .aos{font-style:normal}#area.v3on #aobj .aos{display:none}
#area.v3on #atoast{transition:opacity .5s}#area.v3on #atoast.v3-tfade{opacity:0!important}
@media (orientation:landscape) and (max-height:520px){#area.v3on #atoast{top:calc(.55rem + env(safe-area-inset-top,0px));max-width:min(21rem,40vw);padding:.3rem .6rem!important;font-size:.72rem!important;line-height:1.3!important}}
#area.v3on #aobj.v3-objon{opacity:1;transform:none;transition:opacity .25s,transform .25s}
#area.v3on #aobj{opacity:.92;transform:none;font-size:.74rem!important;color:#fff0cc;border-left-color:#ffc23a;padding-left:1.35rem;position:relative}#area.v3on #aobj:before{content:'';position:absolute;left:.5rem;top:50%;width:.42rem;height:.42rem;margin-top:-.21rem;background:#ffc23a;transform:rotate(45deg)}#aobj .aoc{font-style:normal}#area.v3on #aobj:not(.v3-objon) b,#area.v3on #aobj:not(.v3-objon) .aoc{display:none}
#vh3d .v3-goal{position:absolute;left:0;top:0;z-index:5;width:0;height:0;pointer-events:none;will-change:transform;text-align:center;font:700 .7rem 'IBM Plex Mono',monospace;color:#ffe7a8;text-shadow:0 1px 2px #000,0 0 6px #000}#vh3d .v3-goal[hidden]{display:none}#vh3d .v3-goal svg{position:absolute;left:-22px;top:-22px;width:44px;height:44px;overflow:visible;filter:drop-shadow(0 2px 4px #000c)}#vh3d .v3-goal .di{fill:#1a0f04;stroke:#ffc23a;stroke-width:2.4}#vh3d .v3-goal .pt{fill:#ffc23a}#vh3d .v3-goal .ar{fill:#ffc23a;display:none}#vh3d .v3-goal.off .ar{display:inline}#vh3d .v3-goal b,#vh3d .v3-goal span{position:absolute;left:-6rem;width:12rem;white-space:nowrap}#vh3d .v3-goal b{top:15px;font:700 .68rem 'Cinzel',Georgia,serif;letter-spacing:.03em}#vh3d .v3-goal span{top:30px;font-size:.66rem;color:#fff}#vh3d .v3-goal.off b{display:none}#vh3d .v3-goal.off span{top:16px}
#vh3d .v3-nm{color:#f4e3b8;font:600 .74rem 'Cinzel',Georgia,serif;letter-spacing:.04em;border-color:#8a6a30aa;background:#0c0906b8}
`;
  document.head.appendChild(st);
}

const realmLook = (id) => { try { const C = window.VH_CANON, r = C && C.realm(id); return r && r.id === id ? r.look : null; } catch (e) { return null; } };
const hex = (c, d) => { if (typeof c === "number") return c; try { return new THREE.Color(c || d || "#888888").getHex(); } catch (e) { return d || 0x888888; } };

// ======================================================================
// the presenter: follows whichever area is open and rebuilds when it changes
// ======================================================================
export function area(api, done) {
  styleOnce();
  const ctl = { ready: false, A: null, w: null, st: null, off: false };
  let watch = 0;
  function teardown() { if (ctl.st) { try { ctl.st.dispose(); } catch (e) {} } ctl.st = null; ctl.w = null; ctl.ready = false; }
  function open(A) {
    teardown(); ctl.A = A;
    let st;
    try { st = makeStage(A.sp && A.sp.th === "cave" ? "Into the dark…" : "Walking in…", { host: api.host(), cls: "v3-area", keys: ["w", "a", "s", "d", "e", "f", "q", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright", "escape", "r", "control", "c", "t", "m", " ", "tab"] }); }
    catch (e) { api.fail(e); finish("fail"); return; }
    ctl.st = st; api.on(true);
    try { const i0 = api.info(A); loadArt(st, i0.cave ? "shadow" : i0.realm); } catch (e) {}
    whenChars(() => {
      if (ctl.off || ctl.st !== st || api.AR() !== A) return;
      try { const i1 = api.info(A); PHOTO.on = st.gfx !== "low" && !i1.cave && !!PHOTO.realms[i1.realm]; ctl.w = buildArea(st, api, A); ctl.ready = true; }
      catch (e) { api.fail(e); finish("fail"); } finally { PHOTO.on = false; }
    }, ["nature", "village", "dungeon", "castle"]);
  }
  function finish(how) { if (ctl.off) return; ctl.off = true; clearInterval(watch); teardown(); api.on(false); done(how || "left"); }
  // follow the sim: a new AR object means a new place; no AR means we are back on the map
  watch = setInterval(() => { if (ctl.off) return; const A = api.AR(); if (!A) finish("left"); else if (A !== ctl.A) open(A); }, 60);
  ctl.stop = () => finish("left");
  ctl.me = () => ctl.w && ctl.w.me;
  ctl.near = () => ctl.w && ctl.w.near();
  ctl.goTo = (k) => ctl.w && ctl.w.goTo(k);
  ctl.state = () => ctl.w ? ctl.w.state() : {};
  ctl.face = () => ctl.w ? ctl.w.face() : null;
  ctl.aim = (range) => ctl.w ? ctl.w.aim(range) : null;
  open(api.AR());
  return ctl;
}

// ======================================================================
// one place
// ======================================================================
// open water by Realm (towns with their own liquid keep it: towns3d.js LIQ)
const WATERC = { ember: 0xb0380c, stone: 0x2c4a56, storm: 0x26404e, light: 0x4a8a90, frost: 0x0e1a24, spirit: 0x2c4c5c, shadow: 0x0c0c18, metal: 0xa04a10 };
function buildArea(st, api, A) {
  const sp = A.sp, W = A.W, H = A.H, g = A.g, info = api.info(A);
  setBiome(info.cave ? "shadow" : info.realm);
  const cave = !!info.cave, over = !!sp.over;
  const townish = info.type === "town" && !cave, P = townish ? Object.assign(townTone(REALMS[info.realm] || REALMS.ember, info.realm), sp.look && CAPS[sp.look.cap] && Object.assign({ air9: 1 }, CAPS[sp.look.cap].air)) : over && info.realm === "shadow" ? Object.assign({}, REALMS.shadow, { roofed: 1, air9: 1, fog: 0x14121d, sky: 0x06060b }) : (REALMS[info.realm] || REALMS.ember), kit = makeKit(st), { scene, camera, inp } = st, rand = rng((A.id || "a") + "|3d");
  const art = kit.art, white = kit.mat(0xffffff);
  const th = A.th || {};
  const cG0 = new THREE.Color(hex(th.g && th.g[0], 0x3f7a3a)), cG1 = new THREE.Color(hex(th.g && th.g[1], 0x468540)), cPath = new THREE.Color(hex(th.path, 0xb89a62)), cPlaza = new THREE.Color(hex(th.plaza, 0x9a9486));
  // the 2D palettes are bright for pixel art; pull them toward the Realm ground so the 3D light reads naturally
  const realmG = new THREE.Color(P.ground);
  [cG0, cG1].forEach((c) => c.lerp(realmG, cave ? 0.2 : over ? { frost: 0.8, storm: 0.84, ember: 0.66, metal: 0.66, shadow: 0.75, light: 0.5 }[info.realm] || 0.35 : 0.35).multiplyScalar(0.9));
  cPath.lerp(new THREE.Color(P.path), 0.3); cPlaza.lerp(new THREE.Color(P.path), 0.25);
  const cWater = new THREE.Color(over ? WATERC[info.realm] || 0x2a4450 : hex(th.water, 0x2d6aa8)), cTree = new THREE.Color(hex(th.tree, 0x1f4d2a)), cTree2 = new THREE.Color(hex(th.tree2, 0x2d6a38)), cRock = new THREE.Color(hex(th.rock, 0x7b7b80)), cRoof = new THREE.Color(hex(th.roof, P.roof)), cWall = new THREE.Color(hex(th.wall, P.wall));
  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 2 : g[y][x];
  const isWater = (x, y) => at(x, y) === 3;

  A.npcs.forEach((n) => { if (n.hx9 === undefined) { n.hx9 = n.px; n.hy9 = n.py; } });

  // ---------- light, sky, fog ----------
  const centre = new THREE.Vector3(A.p.x * PX, 0, A.p.y * PX);
  let L;
  if (cave) {
    scene.background = new THREE.Color(0x07060a);
    scene.fog = new THREE.FogExp2(0x0a080e, 0.032);
    const hemi = new THREE.HemisphereLight(0x9a98c0, 0x3a3038, 1.05); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xa89ac8, 0.6); sun.position.set(centre.x + 10, 30, centre.z + 8); sun.target.position.copy(centre); scene.add(sun, sun.target);
    L = { hemi, sun };
  } else {
    scene.fog = new THREE.FogExp2(P.fog, over ? 0.0078 : (sp.look && sp.look.cap ? 0.0075 : townish ? 0.011 : 0.014) + info.voidNear * 0.006);
    L = lights(st, P, centre, 26, { dim: info.realm === "shadow" || info.realm === "spirit", cold: COLD[info.realm] });
    const sky = paintedSky(P.sky, mix(P.fog, 0xffffff, 0.12), L.sun.position.clone().sub(centre), L.sun.color, P.roofed ? 0 : info.voidNear, VOIDC, P.roofed ? 0 : CLOUD[info.realm]); scene.add(sky);
    L.sky = sky;
    if (P.roofed) { const rf = new THREE.Mesh(st.track(new THREE.SphereGeometry(318, 24, 12)), st.track(new THREE.MeshBasicMaterial({ color: 0x07060d, side: THREE.BackSide, fog: over, depthWrite: false }))); rf.renderOrder = (sky.renderOrder || 0) + 1; sky.add(rf); } // Hush lies under stone: no sky
    // the Realm's painted horizon (its 2D poster art), faint and far, behind the hills
    L.band = horizonBand(info.realm, P.fog, (x) => st.track(x), { amt: over ? 0.5 : 0.4 }); if (P.roofed) L.band.visible = false; scene.add(L.band);
    L.range = skyline((x) => st.track(x), info.realm, P, P.fog, L.sun.position.clone().sub(centre), hashStr(info.realm || "x") % 97, { q: st.tier, world: over && W * H > 250000 ? [W * T / 2, H * T / 2] : null, ground: over ? cG0.clone().lerp(cG1, 0.5) : null }); if (over && land.h) L.band.visible = false; if (over && P.roofed) L.range.visible = false; scene.add(L.range);
  }
  st.setGrade(cave ? "cave" : info.realm, { town: townish });
  // time of day from the game clock: warm low sun at dawn and dusk, cold blue night, windows brighter after dark
  // walking up to a town on the open world: the light eases into the same daylight you get when you enter it from the map
  const capShadow = sp.look && sp.look.cap === "shadow"; if (capShadow || (over && P.roofed)) { L.hemi.intensity *= 2.8; L.sun.intensity *= 1.8; } else if (townish && info.realm === "shadow") L.hemi.intensity *= 1.7;
  const twn = { k: 0, sun: null, hemi: null }; if (over && !COLD[info.realm]) { const Q = townTone(P, info.realm); twn.sun = mix(Q.sun, 0xffc890, 0.3); twn.hemi = mix(Q.hemi, 0x8a9ac0, 0.4); }
  if (L.range && !(over && P.roofed)) L.range.visible = !(sp.look && !over && /ember|shadow|storm|frost|stone/.test(sp.look.cap || ""));
  const tod = cave ? { night: 0, k: 0, sb: L.sun.intensity, hb: L.hemi.intensity } : makeDaylight({ L, sky: L.sky, range: L.range, realm: info.realm, scene, hour: () => (api.tod ? api.tod() : 12), day: () => (window.__vhDay ? window.__vhDay() : 14), town: { sun: twn.sun, hemi: twn.hemi, k: () => tod9() }, roofed: P.roofed, air9: P.air9 });
  function tod9() { return twn.k; }
  function timeOfDay() { if (!cave) tod.tick(); }
  // High: the painted sky lights the people too (image-based light); rebuilt as the day moves on
  if (L.sky) { L.env = useSkyEnv(st, scene, L.sky); st.track(L.env); }
  timeOfDay();
  // the hero carries a lantern underground
  const lantern = cave && !sp.room9 ? new Lamp(0xffc080, 70, 26, 1.15) : null; if (lantern) scene.add(lantern);
  const lanternFill = cave && !sp.room9 ? new Lamp(0xffd8a8, 11, 12, 1) : null; if (lanternFill) scene.add(lanternFill); // a softer light just ahead and above, so the hero's face and the next few strides show

  // ---------- ground: one vertex per tile corner, coloured by tile ----------
  // On the big overland (a whole continent, ~1.9 km) the ground, water, trees and rocks are built in chunks around the hero
  // as you walk and dropped again far behind; every other area is built once, as before.
  const big = over && W * H > 250000;
  // ---------- rolling hills (big overland, 13 Nov): the open country rises and falls; towns, roads, water, camps and
  // sites stay flat. Heights live on the tile corners, so the ground mesh, the props and everyone walking agree.
  let HC = null; const hgt = (x, z) => {
    if (!HC) return 0; const fx = x / T, fz = z / T, ix = Math.floor(fx), iz = Math.floor(fz); if (ix < 0 || iz < 0 || ix >= W || iz >= H) return 0;
    const u = fx - ix, v = fz - iz, W1 = W + 1, a = HC[iz * W1 + ix], b = HC[iz * W1 + ix + 1], c = HC[(iz + 1) * W1 + ix], d = HC[(iz + 1) * W1 + ix + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  if (big) {
    const N = W * H, D = new Float32Array(N), BIG = 1e6;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = g[y][x]; D[y * W + x] = (t === 0 || t === 8 || t === 10 || t === 11 || t === 2 || t === 7) ? BIG : 0; }
    const flat = (cx, cy, r) => { for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(H - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(W - 1, cx + r); x++) D[y * W + x] = 0; };
    for (const z of (sp.stamps || [])) { const w = (z.ts && z.ts.w) || 0, h = (z.ts && z.ts.h) || 0; for (let y = Math.max(0, z.oy - 2); y <= Math.min(H - 1, z.oy + h + 2); y++) for (let x = Math.max(0, z.ox - 2); x <= Math.min(W - 1, z.ox + w + 2); x++) D[y * W + x] = 0; }
    for (const q of (sp.SP || [])) flat(q.cx, q.cy, 6);
    const PP = sp.P || {}; for (const c of (PP.caves || [])) flat(c.x, c.y, 7); for (const c of (PP.camps || [])) flat(c.x, c.y, c.big ? 10 : 6); for (const z of (sp.portals || [])) flat(z.x, z.y, 4); for (const z of (sp.qsites || [])) flat(z.x, z.y - 2, 8); for (const z of (sp.exits || [])) if (z.story) flat(z.x, z.y - 2, 8); for (const z of (sp.titans || [])) { const r = z.R + 11; for (let y = Math.max(0, z.cy - r); y <= Math.min(H - 1, z.cy + r); y++) for (let x = Math.max(0, z.cx - r); x <= Math.min(W - 1, z.cx + r); x++) if (Math.hypot(x - z.cx, y - z.cy) < r) D[y * W + x] = 0; }
    // chamfer distance (in tiles) to the nearest flat tile
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let d = D[i]; if (x > 0) d = Math.min(d, D[i - 1] + 1); if (y > 0) { d = Math.min(d, D[i - W] + 1); if (x > 0) d = Math.min(d, D[i - W - 1] + 1.414); if (x < W - 1) d = Math.min(d, D[i - W + 1] + 1.414); } D[i] = d; }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; let d = D[i]; if (x < W - 1) d = Math.min(d, D[i + 1] + 1); if (y < H - 1) { d = Math.min(d, D[i + W] + 1); if (x < W - 1) d = Math.min(d, D[i + W + 1] + 1.414); if (x > 0) d = Math.min(d, D[i + W - 1] + 1.414); } D[i] = d; }
    const W1 = W + 1, AMP = land.hills ? 11.5 : 5.2, RAMP = land.hills ? 17 : 9; HC = new F16(W1 * (H + 1));
    for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
      let m = BIG; for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) { const tx = i + dx, ty = j + dy; if (tx < 0 || ty < 0 || tx >= W || ty >= H) { m = 0; continue; } m = Math.min(m, D[ty * W + tx]); }
      const k = Math.min(1, Math.max(0, (m - 2) / RAMP)), mk = k * k * (3 - 2 * k); if (mk <= 0) continue;
      if (land.hills) { HC[j * W1 + i] = AMP * mk * hillAt(i, j); continue; }
      const n = 0.62 * vnoise(i * 0.035, j * 0.035) + 0.28 * vnoise(i * 0.09 + 17, j * 0.09 + 5) + 0.1 * vnoise(i * 0.21 + 3, j * 0.21 + 11);
      HC[j * W1 + i] = AMP * mk * Math.max(0, n * 1.25 - 0.18);
    }
  }
  // the settlements' own ground: terraces, bowls and mounds from townplan.js, set into the land (0 at their walls, so they meet it)
  const looks = []; // { L, ox, oy, cap, realm }
  if (sp.look && !over) looks.push({ L: sp.look, ox: 0, oy: 0 }); else if (big) for (const z of (sp.stamps || [])) if (z.ts && z.ts.look) looks.push({ L: z.ts.look, ox: z.ox, oy: z.oy });
  if (!big && looks.length && looks[0].L.hc && !cave) HC = looks[0].L.hc;
  if (big && looks.length) {
    // the country round a town rises to it the way the World Book says: a crater's rim, a gulf, a glacier, slag. Roads stay as they were
    const W1 = W + 1, near = new Float32Array(W * H).fill(99); { const q = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const t = g[y][x]; if (t === 1 || t === 9 || t === 3 || t === 5) { near[y * W + x] = 0; } } for (const q9 of (sp.SP || [])) if (!q9.stamp) for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) { const X = q9.cx + a, Y = q9.cy + b; if (X >= 0 && Y >= 0 && X < W && Y < H) near[Y * W + X] = 0; } const PP = sp.P || {}; for (const c of [].concat(PP.caves || [], PP.camps || [], sp.portals || [])) { const R9 = c.big ? 11 : 8; for (let b = -R9; b <= R9; b++) for (let a = -R9; a <= R9; a++) { const X = Math.round(c.x) + a, Y = Math.round(c.y) + b; if (X >= 0 && Y >= 0 && X < W && Y < H) near[Y * W + X] = 0; } } void q; }
    for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) near[y * W + x] = Math.min(near[y * W + x], near[y * W + x - 1] + 1, near[(y - 1) * W + x] + 1, near[(y - 1) * W + x - 1] + 1.414); for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x >= 0; x--) near[y * W + x] = Math.min(near[y * W + x], near[y * W + x + 1] + 1, near[(y + 1) * W + x] + 1, near[(y + 1) * W + x + 1] + 1.414);
    for (const q of looks) {
      const w = q.L.w, h = q.L.h, cap = !!q.L.cap, R = cap ? 58 : 20;
      for (let j = Math.max(1, q.oy - R); j <= Math.min(H - 1, q.oy + h + R); j++) for (let i = Math.max(1, q.ox - R); i <= Math.min(W - 1, q.ox + w + R); i++) {
        const dx = Math.max(q.ox - i, i - q.ox - w, 0), dy = Math.max(q.oy - j, j - q.oy - h, 0), d = Math.hypot(dx, dy); if (d < 3 || d > R || looks.some((o) => o !== q && i > o.ox - 4 && j > o.oy - 4 && i < o.ox + o.L.w + 4 && j < o.oy + o.L.h + 4)) continue;
        const nr = Math.min(near[j * W + i], near[(j - 1) * W + i], near[j * W + i - 1], near[(j - 1) * W + i - 1]), k = clamp((nr - 2) / (cap ? 15 : 10), 0, 1), kk = k * k * (3 - 2 * k), out = 1 - THREE.MathUtils.smoothstep(d, R * 0.72, R); if (kk <= 0) continue;
        const v = landH(info.realm, cap, d * T, Math.atan2(j - q.oy - h / 2, (i - q.ox - w / 2) * (h / w)), i * T, j * T) * (cap ? 0.72 : 0.6) * (land.hills ? 0.6 + hillAt(i, j) * 0.95 : 1); HC[j * W1 + i] = lerp(HC[j * W1 + i], v, kk * out);
      }
      if (q.L.hc) for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) HC[(j + q.oy) * W1 + i + q.ox] = q.L.hc[j * (w + 1) + i];
    }
  }
  // nothing stands steeper than ground can: high land is eased down until every slope could be walked, some gentler than others
  if (big && HC && land.hills) {
    const W1 = W + 1, skip = new Uint8Array(W1 * (H + 1)); for (const q of looks) for (let j = q.oy; j <= q.oy + q.L.h; j++) for (let i = q.ox; i <= q.ox + q.L.w; i++) skip[j * W1 + i] = 1;
    const go = (i, j, a, b) => { const k = j * W1 + i, h = HC[k]; if (h <= 1 || skip[k]) return; const lim = T * (0.34 + 0.42 * hillAt(i + 200, j + 90)), m = Math.min(Math.max(0, HC[a]) + lim, Math.max(0, HC[b]) + lim); if (h > m) HC[k] = m; };
    for (let j = 1; j <= H; j++) for (let i = 1; i <= W; i++) { const k = j * W1 + i; if (HC[k] > 1) go(i, j, k - 1, k - W1); } for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const k = j * W1 + i; if (HC[k] > 1) go(i, j, k + 1, k + W1); }
  }
  // which liquid fills a wet tile (1-based index into LQ; 0 is the Realm's plain water)
  const LQ = [], liqT = looks.some((q) => q.L.liq) ? new Uint8Array(W * H) : null, landT = big && looks.length ? new Uint8Array(W * H) : null;
  for (const q of looks) {
    if (q.L.liq) { let k = LQ.indexOf(q.L.liq); if (k < 0) { LQ.push(q.L.liq); k = LQ.length - 1; } for (let y = 0; y < q.L.h; y++) for (let x = 0; x < q.L.w; x++) if (q.L.wet[y * q.L.w + x]) liqT[(y + q.oy) * W + x + q.ox] = k + 1; }
    if (landT) { const R = q.L.cap ? 52 : 14; for (let y = Math.max(0, q.oy - R); y < Math.min(H, q.oy + q.L.h + R); y++) for (let x = Math.max(0, q.ox - R); x < Math.min(W, q.ox + q.L.w + R); x++) { const d = Math.hypot(Math.max(q.ox - x, x - q.ox - q.L.w, 0), Math.max(q.oy - y, y - q.oy - q.L.h, 0)); if (d < R) landT[y * W + x] = Math.max(landT[y * W + x], (q.L.cap ? 250 * Math.min(1, (1 - d / R) * 2.2) : 150 * Math.min(1, (1 - d / R) * 1.6)) + (d < 1 ? 1 : 0)); } }
  }
  const LT = landTint(info.realm).map((c) => new THREE.Color(c).multiplyScalar({ ember: 0.42, metal: 0.6, shadow: 0.8, storm: 0.7, stone: 0.8 }[info.realm] || 1)), capT = new Uint8Array(W * H); let CP = null;
  for (const q of looks) if (q.L.cap) { CP = CAPS[q.L.cap]; for (let y = 0; y < q.L.h; y++) for (let x = 0; x < q.L.w; x++) capT[(y + q.oy) * W + x + q.ox] = 1; }
  const cpG = CP && new THREE.Color(CP.ground), cpP = CP && new THREE.Color(CP.path), wetC = LQ.map((k) => new THREE.Color(LIQ[k].c));
  if (big) window.__vhHgt = hgt;
  // tiles inside a town or village built into the open world: no regional tint there, so the town's ground is its own colour
  let inTownT = null;
  if (sp.stamps) for (const z of sp.stamps) { const q = (sp.SP || []).find((k) => k.stamp === z); z._v = q && q.s.type === "village" ? 1 : 0; z._sid = q && q.id; z._type = q ? q.s.type : "town"; }
  if (big && sp.stamps && sp.stamps.length) { inTownT = new Uint8Array(W * H); for (const z of sp.stamps) { const w = (z.ts && z.ts.w) || 0, h = (z.ts && z.ts.h) || 0; for (let y = Math.max(0, z.oy); y < Math.min(H, z.oy + h); y++) for (let x = Math.max(0, z.ox); x < Math.min(W, z.ox + w); x++) inTownT[y * W + x] = z._v ? 1 : 2; } }
  // bake a freshly built chunk onto the hills: instanced props and plain meshes ride the ground under them
  const m4 = new THREE.Matrix4(), v3h = new THREE.Vector3();
  function hillBake(grp, skip) {
    if (!HC) return;
    grp.traverse((o) => {
      if (o === grp || skip.indexOf(o) >= 0) return;
      if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); v3h.setFromMatrixPosition(m4); m4.elements[13] += hgt(v3h.x, v3h.z); o.setMatrixAt(i, m4); } o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere && o.computeBoundingSphere(); o.frustumCulled = false; }
      else if (o.isMesh && o.parent && (o.parent === grp || o.parent.parent === grp) && o.position.lengthSq() < 1e-6 && o.geometry && o.geometry.attributes.position) {
        const ps = o.geometry.attributes.position; for (let i = 0; i < ps.count; i++) ps.setY(i, ps.getY(i) + hgt(ps.getX(i), ps.getZ(i))); ps.needsUpdate = true; o.geometry.computeBoundingSphere();
      } else if ((o.isMesh || o.isSprite || o.isPoints || o.isLight) && o.parent && (o.parent === grp || o.parent.parent === grp)) o.position.y += hgt(o.position.x, o.position.z);
    });
  }
  const GT = cave ? "dirt" : (GROUND_TEX[info.realm] === "plaster" ? "plaster" : "grass");
  const gMat = groundMat(art, GT, cave ? "stone" : over ? "dirt" : info.type && info.type !== "village" ? "cobble" : "dirt", cave ? 1 : PUD(info.realm), over && sp.stamps ? "cobble" : null, !cave && info.realm === "frost");
  scene.userData.vhWet = cave || !!PUD(info.realm) || big || g.some((r) => r.indexOf(3) >= 0);
  // how wet the ground is at any point (in tiles): water tiles and the bridges over them, blurred, so banks curve instead of
  // following the map's squares. The bank sits where this passes about 0.4.
  const wetTile = (x, y) => { const t = at(x, y); return t === 3 || (t === 1 && ((isWater(x - 1, y) && isWater(x + 1, y)) || (isWater(x, y - 1) && isWater(x, y + 1)))) ? 1 : 0; };
  const wetF = (px, py) => { const cx = Math.floor(px), cy = Math.floor(py); let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const dx = cx + i + 0.5 - px, dy = cy + j + 0.5 - py, w = Math.exp(-(dx * dx + dy * dy) * 0.55); n += w; if (wetTile(cx + i, cy + j)) s += w; } return s / n; };
  const sst = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  function groundGeo(x0, y0, nx, ny) {
    const gg = new THREE.PlaneGeometry(nx * T, ny * T, nx, ny); gg.rotateX(-Math.PI / 2); gg.translate(x0 * T + nx * T / 2, 0, y0 * T + ny * T / 2);
    const pos = gg.attributes.position, uv = gg.attributes.uv, n = pos.count, col = new Float32Array(n * 3), bl = new Float32Array(n), cb = new Float32Array(n), dips = new Uint8Array(n), c = new THREE.Color(), tmp = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const ix = x0 + i % (nx + 1), j = y0 + Math.floor(i / (nx + 1)); let r = 0, gr = 0, b = 0, k = 0, blend = 0, wet = 0, cob = 0, road = 0, wc = null;
      for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
        const tx = ix + dx, ty = j + dy; if (tx < 0 || ty < 0 || tx >= W || ty >= H) continue;
        const t = g[ty][tx], v = vnoise(tx * 0.7, ty * 0.7); if (inTownT && inTownT[ty * W + tx] === 2) cob++;
        const ti = ty * W + tx, cp9 = capT[ti]; if (t === 1) { tmp.copy(cp9 ? cpP : cPath); blend += 1; } else if (t === 9) { tmp.copy(cp9 ? cpP : cPlaza).multiplyScalar(cp9 ? 1.12 : 1); blend += 1; } else if (t === 3) { wc = liqT && liqT[ti] ? wetC[liqT[ti] - 1] : cWater; tmp.copy(cp9 ? cpG : v > 0.5 ? cG1 : cG0); wet++; }
        else if (cp9) { tmp.copy(cpG).multiplyScalar(0.85 + v * 0.3); blend += 0.55; }
        else if (t === 2 && cave) tmp.copy(cTree2).multiplyScalar(0.8); else if (t === 2 || t === 10) tmp.copy(cG0).lerp(cTree, 0.35 + v * 0.15); else if (t === 11) tmp.copy(cG0).lerp(cRock, 0.45 + v * 0.2); else tmp.copy(v > 0.5 ? cG1 : cG0);
        if (over && sp.reg && api.regTint && !(inTownT && inTownT[ty * W + tx])) { const rt = api.regTint(sp.reg[ty * W + tx]); if (rt !== null && rt !== undefined) tmp.lerp(c.set(rt), 0.1); }
        if (landT && landT[ti] && !cp9 && t !== 3 && t !== 1 && !(inTownT && inTownT[ti])) tmp.lerp(LT[v > 0.6 ? 1 : 0], landT[ti] / 255);
        if (t === 9 || (t === 1 && wetTile(tx, ty))) road = 1; r += tmp.r; gr += tmp.g; b += tmp.b; k++;
      }
      k = k || 1; const nz = 0.86 + vnoise(ix * 0.31, j * 0.31) * 0.28;
      col[i * 3] = r / k * nz; col[i * 3 + 1] = gr / k * nz; col[i * 3 + 2] = b / k * nz; bl[i] = Math.min(0.9, blend / k * 1.1); cb[i] = cob / k;
      let dip = 0; if (wet || isWater(ix - 2, j) || isWater(ix + 1, j) || isWater(ix, j - 2) || isWater(ix, j + 1) || isWater(ix - 2, j - 1) || isWater(ix + 1, j - 1) || isWater(ix - 1, j - 2) || isWater(ix - 1, j + 1)) { const f = wetF(ix, j), m = sst(0.2, 0.62, f), q = wc || cWater, s9 = wc && wc !== cWater ? 1 : 0.3; dip = road ? (wet ? 0.14 : 0) : 0.55 * sst(0.2, 0.85, f); if (!road) { col[i * 3] += (q.r * s9 - col[i * 3]) * m; col[i * 3 + 1] += (q.g * s9 - col[i * 3 + 1]) * m; col[i * 3 + 2] += (q.b * s9 - col[i * 3 + 2]) * m; bl[i] = Math.max(bl[i], m * 0.85, sst(0.05, 0.3, f) * 0.7); } }
      { const h9 = HC ? HC[j * (W + 1) + ix] : 0; pos.setY(i, h9 - dip); if (dip) dips[i] = 1; if (HC && landT && landT[Math.min(H - 1, j) * W + Math.min(W - 1, ix)] && ix > 0 && ix < W && !capT[Math.min(H - 1, j) * W + ix]) { const s9 = Math.abs(HC[j * (W + 1) + ix + 1] - HC[j * (W + 1) + ix - 1]) / (2 * T); if (s9 > 0.3) { const q9 = Math.min(1, (s9 - 0.3) * 1.6) * 0.8; col[i * 3] += (LT[2].r * nz - col[i * 3]) * q9; col[i * 3 + 1] += (LT[2].g * nz - col[i * 3 + 1]) * q9; col[i * 3 + 2] += (LT[2].b * nz - col[i * 3 + 2]) * q9; bl[i] = Math.max(bl[i], q9 * 0.6); } } }
      uv.setXY(i, pos.getX(i) / 3.5, pos.getZ(i) / 3.5);
    }
    gg.setAttribute("color", new THREE.BufferAttribute(col, 3)); gg.setAttribute("aBlend", new THREE.BufferAttribute(bl, 1)); gg.setAttribute("aCob", new THREE.BufferAttribute(cb, 1)); gg.computeVertexNormals();
    // light the slope from the land itself, not this piece's own triangles, so the pieces meet without a seam
    if (HC && big) { const nr = gg.attributes.normal, W1 = W + 1; for (let i = 0; i < n; i++) { const ix = x0 + i % (nx + 1), j = y0 + Math.floor(i / (nx + 1)); if (dips[i]) continue; const a = HC[j * W1 + Math.max(0, ix - 1)], b = HC[j * W1 + Math.min(W, ix + 1)], c0 = HC[Math.max(0, j - 1) * W1 + ix], d = HC[Math.min(H, j + 1) * W1 + ix], X = (a - b) / (2 * T), Z = (c0 - d) / (2 * T), l = 1 / Math.hypot(X, 1, Z); nr.setXYZ(i, X * l, l, Z * l); } }
    return gg;
  }
  const ground = big ? null : new THREE.Mesh(st.track(groundGeo(0, 0, W, H)), gMat); if (ground) { ground.receiveShadow = true; scene.add(ground); }
  // the land beyond the edge: low hills, so the horizon is never empty
  if (!cave && !over && sp.look) scene.add(surround({ st, kit, art, P, realm: info.realm, look: sp.look, W, H, exits: sp.exits || [], gMat: groundMat(art, { light: "grass", spirit: "grass", storm: "grass", frost: "plaster" }[info.realm] || "dirt", info.realm === "frost" ? "plaster" : "stone", 0, null, info.realm === "frost"), tree: (B9, x, y, z, h, r9) => tree(B9, white, x, y - 0.2, z, h, cTree.getHex(), r9) }));
  else if (!cave && !big) {
    const S2 = Math.max(W, H) * T + 220, sg = new THREE.PlaneGeometry(S2, S2, 70, 70); sg.rotateX(-Math.PI / 2); sg.translate(W * T / 2, -0.06, H * T / 2);
    const pos = sg.attributes.position, uv = sg.attributes.uv, col = [], c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), ox = Math.max(-x, x - W * T, 0), oz = Math.max(-z, z - H * T, 0), o = Math.hypot(ox, oz);
      if (o > 2) pos.setY(i, (vnoise(x * 0.025, z * 0.025) * 0.8 + 0.2) * Math.min(18, o * 0.22) - 0.06);
      c.copy(cG0).lerp(cTree, 0.25).multiplyScalar(0.8 + vnoise(x * 0.05, z * 0.05) * 0.3); col.push(c.r, c.g, c.b); uv.setXY(i, x / 6, z / 6);
    }
    sg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); sg.setAttribute("aBlend", new THREE.BufferAttribute(new Float32Array(pos.count), 1)); sg.computeVertexNormals();
    const skirt = new THREE.Mesh(sg, gMat); skirt.receiveShadow = true; scene.add(skirt); st.track(sg);
    // a far ring of forest on the hills
    const B0 = new Batch(kit);
    for (let i = 0; i < 90; i++) { const a = rand() * Math.PI * 2, R = Math.max(W, H) * T * 0.5 + 14 + rand() * 50, x = W * T / 2 + Math.cos(a) * R, z = H * T / 2 + Math.sin(a) * R; if (x > -2 && x < W * T + 2 && z > -2 && z < H * T + 2) continue; const o = Math.hypot(Math.max(-x, x - W * T, 0), Math.max(-z, z - H * T, 0)); tree(B0, white, x, (vnoise(x * 0.025, z * 0.025) * 0.8 + 0.2) * Math.min(18, o * 0.22) - 0.2, z, 4 + rand() * 5, cTree.getHex(), rand); }
    B0.build(scene);
  }

  // ---------- water ----------
  const wm = waterMat((x) => st.track(x), { color: cWater.clone().multiplyScalar(cave ? 0.6 : 0.85), sky: P.roofed ? null : L.sky, foam: cave ? 0.3 : 1, swell: cave ? 0 : { storm: 0.11, shadow: 0.02, light: 0.04, spirit: 0.03 }[info.realm] || 0.055, mat: { emissive: cWater, emissiveIntensity: cave ? 0.12 : over && info.realm === "metal" ? 1.1 : over && info.realm === "ember" ? 1.5 : 0.02 } });
  // lava, black sea, ice and the rest: their own light, their own slow drift
  const liqTex = LQ.some((k) => LIQ[k].tex) ? st.track(radialLava()) : null;
  const LM = LQ.map((k) => { const q = LIQ[k], m = !q.tex ? waterMat((x) => st.track(x), { color: q.c, sky: P.roofed ? null : L.sky, still: k === "ice", swell: k === "black" || k === "drift" ? 0.07 : k === "ice" ? 0 : 0.03, clear: k === "ice" ? 0 : 1, foam: /ice|black|silt/.test(k) ? 0.15 : 0.8, mat: { roughness: q.r, emissive: q.e, emissiveIntensity: q.i * 0.7 } }) : st.track(new THREE.MeshStandardMaterial({ color: q.c, roughness: q.r, metalness: q.tex ? 0 : 0.35, transparent: q.o < 1, opacity: q.o, emissive: q.e, emissiveIntensity: q.i })); if (q.tex) { m.emissiveMap = liqTex; m.map = null; } m.userData.q = q; return m; });
  function radialLava() { // dark crust, bright seams: drawn once, tiles both ways
    const n = 256, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"), d = x.createImageData(n, n), P9 = []; const rr = rng("lava"); for (let i = 0; i < 26; i++) P9.push([rr() * n, rr() * n]);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let a = 1e9, b = 1e9; for (const q of P9) { let dx = Math.abs(q[0] - i), dy = Math.abs(q[1] - j); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); const e = Math.hypot(dx, dy); if (e < a) { b = a; a = e; } else if (e < b) b = e; } const seam = clamp(1 - (b - a) / 13, 0, 1), v = 0.2 + 0.8 * seam * seam + (vnoise(i * 0.09, j * 0.09) - 0.5) * 0.24, k = (j * n + i) * 4, l = clamp(v, 0.06, 1) * 255; d.data[k] = l; d.data[k + 1] = l * (0.55 + 0.45 * seam); d.data[k + 2] = l * (0.35 + 0.5 * seam); d.data[k + 3] = 255; }
    x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function waterMesh(xa, ya, xb, yb) {
    // four small quads to a tile, reaching one tile past the wet ones, so the bank can curve anywhere
    const V = [[]].concat(LQ.map(() => [])), W1 = W + 1, h9 = (x, y) => (HC ? HC[y * W1 + x] : 0), FC = new Map(), wf = (a, b) => { const k = a * 100003 + b; let v = FC.get(k); if (v === undefined) FC.set(k, v = Math.max(0, (wetF(a / 2, b / 2) - 0.32) / 0.6)); return v; };
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) {
      let q = -1; if (g[y][x] === 3) q = y * W + x; else if (g[y][x] !== 5) for (let j = -1; j <= 1 && q < 0; j++) for (let i = -1; i <= 1; i++) if (isWater(x + i, y + j)) { q = (y + j) * W + x + i; break; }
      if (q < 0) continue; const v = V[liqT ? liqT[q] : 0], S9 = (v.s = v.s || []), a = h9(x, y), b = h9(x, y + 1), c = h9(x + 1, y), d = h9(x + 1, y + 1), hh = (u, w) => (a * (1 - u) + c * u) * (1 - w) + (b * (1 - u) + d * u) * w;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const A2 = x * 2 + i, B2 = y * 2 + j, f0 = wf(A2, B2), f1 = wf(A2, B2 + 1), f2 = wf(A2 + 1, B2), f3 = wf(A2 + 1, B2 + 1); if (f0 + f1 + f2 + f3 <= 0) continue;
        const X0 = A2 * T / 2, Z0 = B2 * T / 2, X1 = X0 + T / 2, Z1 = Z0 + T / 2, y0 = hh(i / 2, j / 2), y1 = hh(i / 2, (j + 1) / 2), y2 = hh((i + 1) / 2, j / 2), y3 = hh((i + 1) / 2, (j + 1) / 2);
        if ((i + j) & 1) { v.push(X0, y0, Z0, X0, y1, Z1, X1, y3, Z1, X0, y0, Z0, X1, y3, Z1, X1, y2, Z0); S9.push(f0, f1, f3, f0, f3, f2); } else { v.push(X0, y0, Z0, X0, y1, Z1, X1, y2, Z0, X1, y2, Z0, X0, y1, Z1, X1, y3, Z1); S9.push(f0, f1, f2, f2, f1, f3); } }
    }
    const out = []; V.forEach((v, i) => { if (!v.length) return; const wg = new THREE.BufferGeometry(), uv = []; for (let q = 0; q < v.length; q += 3) uv.push(v[q] / 9, v[q + 2] / 9); wg.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); wg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); wg.setAttribute("aShore", new THREE.Float32BufferAttribute(v.s, 1)); wg.computeVertexNormals(); const water = new THREE.Mesh(wg, i ? LM[i - 1] : wm); water.position.y = -0.12; water.receiveShadow = true; water.userData.hillBaked = 1; out.push(water); });
    return out;
  }
  // molten ground lights whatever stands near it: one lamp that follows the nearest stretch
  const hotT = []; if (liqT) for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const k = liqT[y * W + x]; if (k && LIQ[LQ[k - 1]].tex) hotT.push(x, y); }
  const hotL = hotT.length && st.gfx !== "low" ? new Lamp(0xff6a22, 0, 22, 1.4) : null; if (hotL) { hotL.userData.hillBaked = 1; scene.add(hotL); }
  function hotTick(hx, hz) { let b = 1e9, bx = 0, by = 0; for (let i = 0; i < hotT.length; i += 2) { const d = Math.abs(hotT[i] * T - hx) + Math.abs(hotT[i + 1] * T - hz); if (d < b) { b = d; bx = hotT[i]; by = hotT[i + 1]; } } const x = (bx + 0.5) * T, z = (by + 0.5) * T; hotL.intensity = 60 * clamp(1 - (b - 14) / 14, 0, 1); hotL.position.set(x, hgt(x, z) + 1.6, z); }
  if (!big) for (const w0 of waterMesh(0, 0, W, H)) { st.track(w0.geometry); scene.add(w0); }
  st.onFrame = (t) => { if (liqTex) { liqTex.offset.set(t * 0.012, t * 0.004); for (const m of LM) if (m.userData.q.tex) m.emissiveIntensity = m.userData.q.i * (0.9 + 0.12 * Math.sin(t * 0.9)); } };

  // ---------- chunks: trees, rocks, cave walls, flowers (culled by distance) ----------
  st.outdoors = !!sp.over; const hard = hardMap(); HARD.on = hard; A.hard9 = (px, py) => hard.hit(px * PX, py * PX, 0.2); st.track({ dispose() { if (HARD.on === hard) HARD.on = null; if (A.hard9) A.hard9 = null; } }); // fences, tables, barrels: you walk round them
  window.__vh && (window.__vhCrowd = () => crowd);
  const chunks = [], solidH = new F16(W * H); // tile heights for the camera
  const nCX = Math.ceil(W / CH), nCZ = Math.ceil(H / CH), small = W * H <= 48 * 48;
  const mStone = art.mat("stone"), mPlank = art.mat("planks", { roughness: 0.85 }), mBeam = art.mat("beam", { roughness: 0.85 });
  const mm = kit.mm; // model materials on Medium and High (null on Low or if the packs did not load)
  const kitS = Object.assign({}, kit, { mm: null }); // the same kit, drawing the simple shapes (far chunks)
  if (big) for (let y = 0; y < H; y++) { const row = g[y]; for (let x = 0; x < W; x++) if (row[x] === 2) solidH[y * W + x] = 7; }
  // nothing loose may land on a road or a street: is there one within r metres of here?
  const onRoad = (x, z, r) => { if (cave) return false; for (let y = Math.floor((z - r) / T); y <= Math.floor((z + r) / T); y++) for (let q = Math.floor((x - r) / T); q <= Math.floor((x + r) / T); q++) { const t = at(q, y); if (t === 1 || t === 9) return true; } return false; };
  const nearOpen = (x, y) => { for (let b = -4; b <= 4; b++) for (let q = -4; q <= 4; q++) { const yy = y + b, xx = x + q; if (yy >= 0 && xx >= 0 && yy < H && xx < W && g[yy][xx] !== 2) return true; } return false; };
  const modelProp0 = modelProp, uq9 = (x, y, n) => { const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };
  const BARE = over && /frost|ember|metal|shadow/.test(info.realm), FERN = !/frost|ember|metal|shadow|storm/.test(info.realm);
  function buildChunk(cx, cz, rand) {
    // with models, each chunk also gets a cheap twin (the old cone trees and plain rocks), shown when the chunk is far away
    const modelProp = (B9, k9, m9, x9, y9, z9, s9, ...o9) => { if (BARE && (k9 === "flowers" || k9 === "grass")) return; if (over && onRoad(x9, z9, 0.25 + s9 * 0.4)) return; modelProp0(B9, k9, m9, x9, y9, z9, s9, ...o9); }; const under9 = (x9, z9, s9, n9, l9) => { if (!kit.mm || over && onRoad(x9, z9, 0.3) || !over && at(Math.floor(x9 / T), Math.floor(z9 / T)) === 1) return; undergrowth(B, x9, z9, s9, n9, l9); };
    const grp = new THREE.Group(), B = new Batch(kit), M = new Merge(), Bs = mm ? new Batch(kitS) : null; let any = big;
    for (let y = cz * CH; y < Math.min(H, (cz + 1) * CH); y++) for (let x = cx * CH; x < Math.min(W, (cx + 1) * CH); x++) {
      const t = g[y][x], wx = (x + 0.5) * T, wz = (y + 0.5) * T, r1 = rand(), r2 = rand();
      if (t === 2) {
        any = true;
        if (cave && mm) {
          // rock walls (Medium/High): heaped boulders, not blocks; edge tiles get a big face, deep rock a lower filler
          const edge = at(x - 1, y) !== 2 || at(x + 1, y) !== 2 || at(x, y - 1) !== 2 || at(x, y + 1) !== 2, h = edge ? 2.2 + r1 * 1.0 : 1.5 + r1 * 0.6; solidH[y * W + x] = h;
          const rk = ["rock1", "rock2", "rockmoss"], tint = shade(cRock.getHex(), 0.8 + r2 * 0.35);
          modelProp(B, rk[Math.floor(r1 * 3)], mm.solid, wx + (r2 - 0.5) * 0.5, -0.3, wz + (r1 - 0.5) * 0.5, (edge ? 1.75 : 1.45) + r2 * 0.55, r1 * 6.28, tint);
          if (Bs) Bs.add("rock", white, wx, h * 0.45, wz, T * 1.3, h, T * 1.3, r2 * 6, shade(cRock.getHex(), 0.6));
          if (edge) { modelProp(B, rk[Math.floor(r2 * 3)], mm.solid, wx + (r1 - 0.5) * 0.6, h * 0.35, wz + (r2 - 0.5) * 0.6, 1.1 + r1 * 0.5, r2 * 6.28, shade(cRock.getHex(), 0.65 + r1 * 0.3));
            // a crystal seam or a stalagmite at the foot of some walls, in the Realm's light
            const k = rand(); if (k < 0.12) { for (let c = 0; c < 3; c++) { const cr = new THREE.Mesh(kit.g.cone, kit.glow(info.realm === "frost" ? 0x9ad8ff : info.realm === "ember" ? 0xff7a3a : info.realm === "shadow" ? 0xb69cff : 0x8ae0d0)); cr.scale.set(0.22, 0.9 + rand() * 0.7, 0.22); cr.position.set(wx + (rand() - 0.5) * 1.1, 0.4, wz + (rand() - 0.5) * 1.1); cr.rotation.set((rand() - 0.5) * 0.6, 0, (rand() - 0.5) * 0.6); grp.add(cr); } }
            else if (k < 0.3) B.add("cone", white, wx + (r2 - 0.5) * T, 0.6, wz + (r1 - 0.5) * T, 0.45, 1.2 + r1, 0.45, 0, shade(cRock.getHex(), 0.7)); }
          else M.box(mStone, wx, h / 2 - 0.2, wz, T * 0.9, h, T * 0.9, r2 * 0.6, shade(cTree2.getHex(), 0.45 + r1 * 0.2));
        } else if (cave) {
          const h = 1.7 + r1 * 1.1; solidH[y * W + x] = h;
          M.box(mStone, wx, h / 2, wz, T * 1.04, h, T * 1.04, r2 * 0.3, shade(cTree2.getHex(), 0.55 + r1 * 0.3));
          if (r2 < 0.35) B.add("rock", white, wx + (r1 - 0.5) * 0.6, h, wz, 0.9, 0.7, 0.9, r2 * 6, shade(cRock.getHex(), 0.6));
        } else if (sp.maze && nearOpen(x, y)) {
          // the walls of an outdoor maze: low broken rock you can see over, so the camera behind you never ends up inside a tree
          const h = 0.95 + r1 * 0.5; solidH[y * W + x] = h;
          if (mm) { const bo = biomeOf(); modelProp(B, pickW(bo.rock, null, r2), mm.solid, wx + (r2 - 0.5) * 0.4, -0.2, wz + (r1 - 0.5) * 0.4, 1.05 + r1 * 0.4, r2 * 6.28, shade(cRock.getHex(), 1.2 + r2 * 0.4)); }
          else B.add("rock", white, wx, h * 0.35, wz, T * 1.1, h * 1.2, T * 1.1, r2 * 6, shade(cRock.getHex(), 0.75 + r2 * 0.35));
          if (Bs) Bs.add("rock", white, wx, h * 0.35, wz, T * 1.1, h * 1.2, T * 1.1, r2 * 6, shade(cRock.getHex(), 0.75 + r2 * 0.35));
        } else {
          solidH[y * W + x] = 7; // the camera won't sit inside a tree
          // (30 Dec) full-grown trees stand five to nine times your height; between them, saplings and undergrowth, so a wood has layers
          const tn9 = !!(inTownT && inTownT[y * W + x]), k9 = (r1 * 7.13 + r2 * 3.77) % 1, h = !mm ? 6 + r1 * 5 : tn9 ? 6 + r1 * 3.5 : k9 < 0.46 ? 9.5 + r1 * 7 : 3.4 + r1 * 3;
          const tx = wx + (r2 - 0.5) * T * 0.4, tz = wz + (r1 - 0.5) * T * 0.4, tcol = (r2 < 0.5 ? cTree : cTree2).getHex();
          if (landT && landT[y * W + x] > 60 && !(inTownT && inTownT[y * W + x]) && r2 < landT[y * W + x] / 255 && !onRoad(tx, tz, 4.6)) scenery(info.realm, landT[y * W + x] > 110, M, B, kit, art, tx, 0, tz, rand, 0, (B9, x9, y9, z9, h9, r9) => { tree(B9, white, x9, y9, z9, h9, tcol, r9); if (Bs) tree(Bs, white, x9, y9, z9, h9, tcol, r9); });
          else if (capT[y * W + x] && /ember|metal|shadow|frost|storm/.test(info.realm)) scenery(info.realm, true, M, B, kit, art, tx, 0, tz, rand, 0, null);
          else if (mm && !tn9 && k9 > 0.72) { const bo = biomeOf(); modelProp(B, pickW(bo.bush, null, r1), mm.sway, tx, -0.05, tz, 1.5 + r1 * 1.1, r2 * 6.28, shade(bo.tint, 0.8 + r2 * 0.25)); if (Bs) { const k7 = pickW(bo.bush, null, r1); Bs.add("t:" + k7, kit.tt, tx, -0.05, tz, 1.5 + r1 * 1.1, 1.5 + r1 * 1.1, 1.5 + r1 * 1.1, r2 * 6.28, shade(bo.tint, 0.8 + r2 * 0.25)); } }
          else { tree(B, white, tx, 0, tz, h, tcol, rand); if (Bs) tree(Bs, white, tx, 0, tz, h, tcol, rand); }
        }
        if (mm && !cave && !sp.maze && uq9(x, y, 1) < 0.16) under9(wx + (uq9(x, y, 2) - 0.5) * T * 1.1, wz + (uq9(x, y, 3) - 0.5) * T * 1.1, 0.75 + uq9(x, y, 4) * 0.5, 3, 0.85);
        // forest edge (Medium/High): undergrowth where the trees meet open ground, so woods have a skirt, not a wall
        if (mm && !cave && !sp.maze && r1 < 0.4 && (at(x - 1, y) !== 2 || at(x + 1, y) !== 2 || at(x, y - 1) !== 2 || at(x, y + 1) !== 2)) {
          const bo = biomeOf(), k = rand(), ex = wx + (rand() - 0.5) * T, ez = wz + (rand() - 0.5) * T;
          if (k < 0.5) modelProp(B, pickW(bo.bush, null, rand()), mm.sway, ex, 0, ez, 0.9 + rand() * 0.7, rand() * 6, shade(bo.tint, 0.85 + rand() * 0.25));
          else if (k < 0.75 && FERN) modelProp(B, "fern", mm.sway, ex, 0, ez, 0.5 + rand() * 0.4, rand() * 6, shade(bo.tint, 0.8 + rand() * 0.3));
          else if (k < 0.87) modelProp(B, rand() < 0.5 ? "stump" : "log", mm.solid, ex, 0, ez, 0.9 + rand() * 0.5, rand() * 6, 0xffffff);
          else modelProp(B, pickW(bo.rock, null, rand()), mm.solid, ex, 0, ez, 0.6 + rand() * 0.5, rand() * 6, shade(cRock.getHex(), 1.6));
        }
      } else if (t === 7) {
        any = true; const s = 0.7 + r1 * 0.6;
        if (Bs) Bs.add("rock", white, wx, s * 0.3, wz, s * 1.2, s * 0.9, s * 1.1, r2 * 6, shade(cRock.getHex(), 0.75 + r2 * 0.3));
        if (mm) { const bo = biomeOf(); modelProp(B, pickW(bo.rock, null, r2), mm.solid, wx, -0.05, wz, s * 1.25, r2 * 6, shade(cRock.getHex(), 1.5 + r2 * 0.4)); if (r1 < 0.4) modelProp(B, "grass", mm.sway, wx + 0.5, 0, wz + 0.4, 0.45, r1 * 6, shade(bo.tint, 0.9)); }
        else B.add("rock", white, wx, s * 0.3, wz, s * 1.2, s * 0.9, s * 1.1, r2 * 6, shade(cRock.getHex(), 0.75 + r2 * 0.3));
      }
      // open-world forest floor: ferns, bushes and fallen wood you walk through; rocky highland: stones and tufts
      else if (t === 10) {
        if (mm && uq9(x, y, 1) < (st.coarse ? 0.3 : 0.42)) { any = true; under9(wx + (uq9(x, y, 2) - 0.5) * T, wz + (uq9(x, y, 3) - 0.5) * T, 0.7 + uq9(x, y, 4) * 0.55, 1, 0.9); if (uq9(x, y, 5) < 0.06) { const bo = biomeOf(); modelProp(B, pickW(bo.rock, null, uq9(x, y, 6)), mm.solid, wx + (uq9(x, y, 7) - 0.5) * T, -0.06, wz + (uq9(x, y, 8) - 0.5) * T, 0.2 + uq9(x, y, 9) * 0.3, uq9(x, y, 6) * 6, shade(cRock.getHex(), 1.5)); } }
        if (r1 < 0.16 && st.gfx !== "low") { any = true; const ex = wx + (r2 - 0.5) * T, ez = wz + (rand() - 0.5) * T;
          if (mm) { const bo = biomeOf(), k = rand(); if (k < 0.5) modelProp(B, pickW(bo.bush, null, rand()), mm.sway, ex, 0, ez, 0.7 + rand() * 0.6, rand() * 6, shade(bo.tint, 0.8 + rand() * 0.25)); else if (k < 0.85 && FERN) modelProp(B, "fern", mm.sway, ex, 0, ez, 0.5 + rand() * 0.4, rand() * 6, shade(bo.tint, 0.8 + rand() * 0.3)); else modelProp(B, "grass", mm.sway, ex, 0, ez, 0.4 + rand() * 0.3, rand() * 6, shade(bo.tint, 0.9)); }
          else B.add("cone", white, ex, 0.3, ez, 0.5, 0.6, 0.5, 0, shade(cTree2.getHex(), 0.9)); }
      }
      else if (t === 11) {
        if (r1 < 0.12) { any = true; const s2 = 0.3 + r2 * 0.4, ex = wx + (r2 - 0.5) * T, ez = wz + (rand() - 0.5) * T;
          if (mm) { const bo = biomeOf(); if (r2 < 0.6) modelProp(B, pickW(bo.rock, null, r2), mm.solid, ex, -0.05, ez, s2, r2 * 6, shade(cRock.getHex(), 1.5 + r2 * 0.4)); else modelProp(B, "grass", mm.sway, ex, 0, ez, 0.35, r2 * 6, shade(biomeOf().tint, 0.85)); }
          else B.add("rock", white, ex, s2 * 0.2, ez, s2, s2 * 0.6, s2, r2 * 6, shade(cRock.getHex(), 0.8)); }
      }
      else if (t === 8 && st.gfx !== "low") {
        any = true;
        if (mm) { for (let k = 0; k < 2; k++) modelProp(B, rand() < 0.65 ? "flowers" : "grass", mm.sway, wx + (rand() - 0.5) * T * 0.8, 0, wz + (rand() - 0.5) * T * 0.8, 0.32 + rand() * 0.2, rand() * 6, [0xffe070, 0xffffff, 0xff8080, 0xc8a0ff, 0x9ad8ff][Math.floor(rand() * 5)]); }
        else for (let k = 0; k < 3; k++) B.add("cone", white, wx + (rand() - 0.5) * T * 0.8, 0.12, wz + (rand() - 0.5) * T * 0.8, 0.12, 0.24, 0.12, 0, [0xd8b040, 0xe8e0d0, 0xb04040, 0x9a70d0][Math.floor(rand() * 4)]);
      }
      // cave floor (Medium/High): loose stones, bones of old fires, the odd pale mushroom
      else if (mm && cave && t === 0 && r1 < 0.09) { any = true; if (r2 < 0.75) modelProp(B, ["rock1", "rock2"][Math.floor(r2 * 2)], mm.solid, wx + (r2 - 0.5) * T, -0.05, wz + (r1 * 10 - 0.45) * T, 0.25 + r2 * 0.35, r2 * 6, shade(cRock.getHex(), 0.9)); else { for (let m = 0; m < 3; m++) B.add("cone", white, wx + (rand() - 0.5) * 0.8, 0.12, wz + (rand() - 0.5) * 0.8, 0.14, 0.24, 0.14, 0, 0xd8d0b8); } }
      // open ground (Medium/High): the odd grass clump or wild flowers, never on paths, plazas or water
      else if (mm && !cave && t === 0 && !(inTownT && inTownT[y * W + x]) && uq9(x, y, 1) < 0.075) { any = true; const q9 = uq9(x, y, 5); if (q9 < 0.13) { const bo = biomeOf(); modelProp(B, pickW(bo.rock, null, uq9(x, y, 6)), mm.solid, wx + (uq9(x, y, 7) - 0.5) * T, -0.06, wz + (uq9(x, y, 8) - 0.5) * T, 0.2 + q9 * 2.2, q9 * 50, shade(cRock.getHex(), 1.5)); } else for (let n = 0; n < (q9 > 0.7 ? 3 : 1); n++) under9(wx + (uq9(x, y, 10 + n) - 0.5) * T * 2, wz + (uq9(x, y, 20 + n) - 0.5) * T * 2, 0.55 + uq9(x, y, 30 + n) * 0.5, 2, 1); }
      else if (mm && !cave && t === 0 && r1 < 0.05) { any = true; const bo = biomeOf(); modelProp(B, r2 < 0.6 ? "grass" : "flowers", mm.sway, wx + (r2 - 0.5) * T, 0, wz + (r1 * 10 - 0.25) * T, 0.3 + r2 * 0.25, r2 * 6, r2 < 0.6 ? shade(bo.tint, 0.85) : [0xffe070, 0xffffff, 0xc8a0ff][Math.floor(r2 * 3)]); }
    }
    if (!any) return null;
    let near = null, far = null;
    if (Bs) { near = new THREE.Group(); far = new THREE.Group(); B.build(near); Bs.build(far); far.visible = false; grp.add(near, far); } else B.build(grp);
    const own = [];
    if (big) {
      const x0 = cx * CH, y0 = cz * CH, nx = Math.min(CH, W - x0), ny = Math.min(CH, H - y0);
      const gm = new THREE.Mesh(groundGeo(x0, y0, nx, ny), gMat); gm.receiveShadow = true; grp.add(gm); own.push(gm.geometry);
      const wt = waterMesh(x0, y0, x0 + nx, y0 + ny); for (const w9 of wt) { grp.add(w9); own.push(w9.geometry); }
      M.build(grp, (x) => { own.push(x); return x; });
      hillBake(grp, [gm].concat(wt));
    } else { M.build(grp, (x) => st.track(x)); hillBake(grp, []); }
    if (HC) grp.userData.hillBaked = 1; scene.add(grp);
    return { grp, near, far, own, cx, cz, x: (cx + 0.5) * CH * T, z: (cz + 0.5) * CH * T };
  }
  function dropChunk(c) {
    scene.remove(c.grp); c.grp.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); c.own.forEach((x) => { try { x.dispose(); } catch (e) {} });
  }
  // big overland: chunks within R of the hero are built (a couple per frame), those well behind are dropped
  const live = new Map();
  function streamChunks(hx, hz, maxNew) {
    const ccx = Math.floor(hx / (CH * T)), ccz = Math.floor(hz / (CH * T)), R = 3, want = []; let made = 0;
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) { const cx = ccx + dx, cz = ccz + dz; if (cx < 0 || cz < 0 || cx >= nCX || cz >= nCZ) continue; const d = Math.hypot(dx, dz); if (d <= R + 0.3) want.push([d, cx, cz]); }
    want.sort((a, b) => a[0] - b[0]);
    for (const w of want) { if (made >= maxNew) break; const k = w[1] + "," + w[2]; if (live.has(k)) continue; const c = buildChunk(w[1], w[2], rng((A.id || "a") + "|" + k)); if (c) { live.set(k, c); chunks.push(c); } made++; }
    for (const [k, c] of live) if (Math.hypot(c.cx - ccx, c.cz - ccz) > R + 2.2) { dropChunk(c); live.delete(k); const i = chunks.indexOf(c); if (i >= 0) chunks.splice(i, 1); }
  }
  // the land beyond the built pieces, all the way to the mountains
  LODR = st.gfx === "medium" ? 42 : st.tier === "ultra" ? 70 : 46;
  const SEE = st.gfx === "low" ? 72 : st.gfx === "medium" ? 82 : st.coarse && st.tier !== "ultra" ? 86 : 96; let far9 = null;
  if (big && HC && land.h) {
    const fc = new THREE.Color(), fw = cWater.clone().multiplyScalar(1.1), ft = cG0.clone().lerp(cTree, 0.75).multiplyScalar(0.62), fp = cPath.clone();
    far9 = farLand((x) => st.track(x), W, H, HC, (x, y) => { let r = 0, g0 = 0, b = 0; for (let k = 0; k < 4; k++) { const X = Math.min(W - 1, x + (k & 1) * 2), Y = Math.min(H - 1, y + (k >> 1) * 2), t = g[Y][X], q = t === 3 ? fw : t === 2 || t === 10 ? ft : t === 1 || t === 9 ? fp : t === 11 ? cRock : t === 5 || t === 6 ? cRoof : vnoise(X * 0.7, Y * 0.7) > 0.5 ? cG1 : cG0; r += q.r; g0 += q.g; b += q.b; } const s = (0.86 + vnoise(x * 0.09, y * 0.09) * 0.28) / 4; return fc.setRGB(r * s, g0 * s, b * s); }, T, 4, st.gfx === "low" ? 36 : 50);
    scene.add(far9); far9.userData.tick(A.p.x * PX, A.p.y * PX);
  }
  if (big) streamChunks(A.p.x * PX, A.p.y * PX, 99);
  else for (let cz = 0; cz < nCZ; cz++) for (let cx = 0; cx < nCX; cx++) { const c = buildChunk(cx, cz, rand); if (c) chunks.push(c); }
  // a felled tree or a broken rock: rebuild just the chunk it stood in
  window.__vh3dTile = (tx, ty) => {
    if (!big || ctlGone()) return; solidH[ty * W + tx] = g[ty][tx] === 2 ? 7 : 0;
    const cx = Math.floor(tx / CH), cz = Math.floor(ty / CH), k = cx + "," + cz, c = live.get(k); if (!c) return;
    dropChunk(c); live.delete(k); const i = chunks.indexOf(c); if (i >= 0) chunks.splice(i, 1);
    const n = buildChunk(cx, cz, rng((A.id || "a") + "|" + k)); if (n) { live.set(k, n); chunks.push(n); }
  };
  let gone = false; const ctlGone = () => gone || api.AR() !== A;

  // ---------- buildings: the 2D town's houses, raised in the Realm's style ----------
  // Every house, wall tile and door is noted up front (so walking, doors and the camera know them); the meshes are built in
  // cells around the hero: a full model close by, a plain twin further off, nothing past the haze. That is what lets a town
  // of three hundred houses run on a phone. Each house draws its look from its town's name and its own number, so it is the
  // same house whether you enter from the map or walk up to it.
  let MH = new Merge(), BH = new Batch(kit), VB = new Batch(kit), hr = rand, SY = null;
  const useModels = !!(mm && pack("village") && !cave && P.roofType !== "dome" && P.roofType !== "spire");
  const WS = WALL_STYLE[info.realm] || "frame", isV = info.type === "village";
  const mWall = art.mat(WS === "frame" ? "plaster" : WS);
  const roofTex = cave ? "stone" : isV && (P.roofType === "gable" || P.roofType === "steep") && info.realm !== "frost" ? "thatch" : (ROOF_TEX[info.realm] || "slate");
  const mRoof = art.mat(roofTex, { roughness: roofTex === "slate" ? 0.7 : 0.95 });
  const beamC = info.realm === "ember" || info.realm === "metal" ? 0x2a2018 : 0x3e2c1e, winMat = kit.mat(0x6a4426, { emissive: 0xff8a30, emissiveIntensity: 1.6, roughness: 1, metalness: 0 }), coldWin = kit.mat(0x3a4a66, { emissive: 0x86a8e8, emissiveIntensity: 0.62, roughness: 1, metalness: 0 });
  // an inn wears a mug over its door, big enough to see from down the street
  const mugs = []; let mugT = null, rideNow9 = false, ropeL = null; const ropeM = st.track(new THREE.MeshStandardMaterial({ color: 0xc8a468, roughness: 0.95 })), ropeG = st.track(new THREE.CylinderGeometry(0.022, 0.022, 1, 6)), ropeA = new THREE.Vector3(), ropeU = new THREE.Vector3(0, 1, 0);
  let shkT = null; function watchTex() { // two iron cuffs on a chain, drawn like the inn's mug
    if (shkT) return shkT; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); x.lineCap = x.lineJoin = "round"; const ring = (cx, cy, rr) => { x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.stroke(); }, all = () => { ring(40, 74, 23); ring(88, 74, 23); for (const [a, b] of [[51, 45], [64, 39], [77, 45]]) { x.beginPath(); x.ellipse(a, b, 8.5, 5.5, a < 60 ? -0.5 : a > 70 ? 0.5 : 0, 0, 7); x.stroke(); } };
    x.strokeStyle = "#1a120a"; x.lineWidth = 19; all(); x.strokeStyle = "#e9c274"; x.lineWidth = 9; all(); x.strokeStyle = "#fff2cc"; x.lineWidth = 3; x.beginPath(); x.arc(40, 74, 23, 3.5, 4.6); x.stroke(); x.beginPath(); x.arc(88, 74, 23, 3.5, 4.6); x.stroke(); shkT = st.track(new THREE.CanvasTexture(c)); shkT.colorSpace = THREE.SRGBColorSpace; return shkT; }
  let wantT = null; function wantedTex() { // the wall: other people's faces, badly drawn
    if (wantT) return wantT; const c = document.createElement("canvas"); c.width = 512; c.height = 320; const x = c.getContext("2d"), r = rng("wanted"); x.fillStyle = "#4a3320"; x.fillRect(0, 0, 512, 320); for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? "#523925" : "#432d1b"; x.fillRect(0, i * 36, 512, 34); }
    [[18, 20, 150, 200], [186, 34, 140, 190], [344, 16, 150, 206], [60, 232, 110, 76], [230, 236, 100, 70], [366, 236, 116, 72]].forEach(([a, b, w, h], i) => { x.save(); x.translate(a + w / 2, b + h / 2); x.rotate((r() - 0.5) * 0.09); x.fillStyle = "#0006"; x.fillRect(-w / 2 + 4, -h / 2 + 6, w, h); x.fillStyle = ["#e4d3a8", "#d9c593", "#ecdcb4"][i % 3]; x.fillRect(-w / 2, -h / 2, w, h); x.fillStyle = "#3a2414"; if (h > 100) { x.font = "700 24px Cinzel,Georgia,serif"; x.textAlign = "center"; x.fillText("WANTED", 0, -h / 2 + 30); x.beginPath(); x.ellipse(0, -8, 25, 32, 0, 0, 7); x.fill(); x.fillStyle = "#e4d3a8"; x.beginPath(); x.ellipse(0, -2, 18, 24, 0, 0, 7); x.fill(); x.fillStyle = "#3a2414"; x.fillRect(-10, -8, 6, 4); x.fillRect(5, -8, 6, 4); x.fillRect(-7, 10, 14, 3); x.beginPath(); x.moveTo(-40, 48); x.quadraticCurveTo(0, 12, 40, 48); x.fill(); for (let k = 0; k < 3; k++) x.fillRect(-w / 2 + 20, 60 + k * 11, w - 40 - k * 18, 4); } else for (let k = 0; k < 4; k++) x.fillRect(-w / 2 + 10, -h / 2 + 14 + k * 13, w - 20 - (k % 2) * 22, 4); x.fillStyle = "#6a6e74"; x.beginPath(); x.arc(0, -h / 2 + 7, 4, 0, 7); x.fill(); x.restore(); });
    wantT = st.track(new THREE.CanvasTexture(c)); wantT.colorSpace = THREE.SRGBColorSpace; wantT.anisotropy = 4; return wantT; }
  let wantM = null; function mugTex() {
    if (mugT) return mugT; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, "#ffb84aaa"); gr.addColorStop(1, "#ffb84a00"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    x.translate(10, 8); x.scale(4.5, 4.5); x.lineCap = x.lineJoin = "round"; const cup = new Path2D("M5 9h10v12H5z"), ear = new Path2D("M15 11.5h2.5a2 2 0 0 1 2 2v2.5a2 2 0 0 1-2 2H15"), foam = new Path2D("M4 9a2.6 2.6 0 0 1 2.200-4 3.400 3.400 0 0 1 6-.6A2.700 2.700 0 0 1 16 9z"), bars = new Path2D("M8.300 12v6 M11.700 12v6");
    x.strokeStyle = "#1a1209"; x.lineWidth = 4; for (const q of [ear, cup, foam]) x.stroke(q); x.strokeStyle = "#ffc04a"; x.lineWidth = 1.7; x.stroke(ear); x.fillStyle = "#ffb03a"; x.fill(cup); x.strokeStyle = "#8a5210"; x.lineWidth = 1.2; x.stroke(bars); x.fillStyle = "#fff6e0"; x.fill(foam);
    mugT = st.track(new THREE.CanvasTexture(c)); mugT.colorSpace = THREE.SRGBColorSpace; return mugT;
  }
  function tickMugs(t, hx, hz) { for (const q of mugs) { const d = Math.hypot(q.x - hx, q.z - hz), k = clamp(d / 12, 1, 3.2); q.m.visible = d < 90; if (!q.m.visible) continue; q.m.scale.setScalar(1.25 * k); const up = clamp((d - 8) / 14, 0, 1); q.m.position.set(q.x, 3.7 + (Math.max(q.y, 3.7) + 1.4 - 3.7) * up + Math.sin(t * 2) * 0.08, q.z); q.m.material.opacity = clamp((90 - d) / 15, 0, 1); } }
  const covered = new Uint8Array(W * H), doors = [], signs = [], torches = [], propT = new Uint8Array(W * H);
  const STY = {};
  function styleOf(sid, type, th9, realm9) {
    const k = sid || "x"; if (STY[k]) return STY[k]; const t9 = th9 || th, v9 = type === "village", cr = new THREE.Color(hex(t9.roof, P.roof)), cw = new THREE.Color(hex(t9.wall, P.wall));
    const tx = cave ? "stone" : v9 && (P.roofType === "gable" || P.roofType === "steep") && info.realm !== "frost" ? "thatch" : (ROOF_TEX[info.realm] || "slate");
    const tw9 = TOWNS.find((q) => q.sid === sid), CQ = tw9 && tw9.look && tw9.look.cap ? CAPS[tw9.look.cap] : null, P9 = CQ ? Object.assign({}, P, CQ) : P; if (CQ) { cr.set(CQ.roof); cw.set(CQ.wall); }
    return (STY[k] = { cRoof: cr, cWall: cw, mRoof: art.mat(tx, { roughness: tx === "slate" ? 0.7 : 0.95 }), key: "|" + cr.getHexString() + (CQ ? "c" : ""), sid: k, P: P9, WS: CQ ? CQ.ws : WS, mWall: CQ ? art.mat(CQ.ws) : mWall, cap: !!CQ, wall: (tw9 && tw9.look && tw9.look.wall) || "", tone: CQ && CQ.tone !== undefined ? CQ.tone : 0.45 });
  }
  // the settlements here: this one, or (on the open world) every town built into the land
  const TOWNS = [];
  if (over && sp.stamps) for (const z of sp.stamps) TOWNS.push({ ox: z.ox, oy: z.oy, w: z.ts.w, h: z.ts.h, sid: z._sid, type: z._type, sq: z.ts.squares || [], plaza: z.ts.plaza, grown: !!z.ts._gw, look: z.ts.look || null, th: api.townTh ? api.townTh(z.aid) : null });
  else if (!cave && !over && sp.houses && sp.houses.length) TOWNS.push({ ox: 0, oy: 0, w: W, h: H, sid: info.siteId || (sp.gen || A.id), type: info.type || "village", sq: sp.squares || [], plaza: sp.plaza, grown: !!sp._gw, look: sp.look || null, th });
  const townOf = (tx, ty) => { for (const q of TOWNS) if (tx >= q.ox && ty >= q.oy && tx < q.ox + q.w && ty < q.oy + q.h) return q; return null; };
  const kinds = info.kinds || [], HCELL = 16, hcells = new Map(), numIn = {};
  const cellAt9 = (tx, ty) => { const k = Math.floor(tx / HCELL) + "," + Math.floor(ty / HCELL); let q = hcells.get(k); if (!q) { q = { x: (Math.floor(tx / HCELL) + 0.5) * HCELL * T, z: (Math.floor(ty / HCELL) + 0.5) * HCELL * T, hs: [], walls: [], blocks: [], near: null, far: null }; hcells.set(k, q); } return q; };
  (sp.houses || []).forEach((h, i) => {
    if (!h || !(h[2] > 0) || !(h[3] > 0)) return;
    const [hx, hy, hw, hd] = h, ht = cave ? (2.8 + Math.min(2.4, hw * hd * 0.06)) * (P.tall || 1) : Math.min(kinds[i] === "hall" ? 11 : 8.4, (3.9 + Math.min(2.9, hw * hd * 0.052)) * (P.tall || 1) * (P.squat || 1) * (kinds[i] === "hall" ? 1.5 : 1));
    for (let y = hy; y < hy + hd; y++) for (let x = hx; x < hx + hw; x++) if (x >= 0 && y >= 0 && x < W && y < H) { covered[y * W + x] = 1; solidH[y * W + x] = ht + 1.5; }
    const tw = townOf(hx, hy), sid = (sp.hsid && sp.hsid[i]) || (tw && tw.sid) || info.siteId || A.id, no = (numIn[sid] = (numIn[sid] || 0) + 1);
    cellAt9(hx + hw / 2, hy + hd / 2).hs.push({ x: (hx + hw / 2) * T, z: (hy + hd / 2) * T, w: hw * T - 0.1, d: hd * T - 0.1, ht, kind: kinds[i], seed: sid + "#" + no, sy: styleOf(sid, tw ? tw.type : info.type, tw && tw.th), tw });
    const kd = KIND[kinds[i]], dsid = (sp.hsid && sp.hsid[i]) || info.siteId;
    if (kd && dsid) {
      const dx = (hx + hw / 2) * T, dz = (hy + hd) * T + 1.0;
      doors.push({ key: kd[0], label: kd[1], x: dx, z: dz, r: 2.2, sid: dsid });
      const sg = labelSprite(st, kd[1], "go in"); sg.scale.set(3.2, 0.8, 1); sg.position.set(dx, ht + 0.9, dz - 1.2); scene.add(sg); signs.push(sg);
      if (kd[0] === "tavern") { const mg = new THREE.Sprite(new THREE.SpriteMaterial({ map: mugTex(), transparent: true, depthWrite: false, depthTest: false, fog: false })); mg.renderOrder = 12; scene.add(mg); mugs.push({ m: mg, x: dx, z: dz - 0.6, y: ht }); }
      if (kd[0] === "watch") { const mg = new THREE.Sprite(new THREE.SpriteMaterial({ map: watchTex(), transparent: true, depthWrite: false, depthTest: false, fog: false })); mg.renderOrder = 12; scene.add(mg); mugs.push({ m: mg, x: dx, z: dz - 0.6, y: ht }); wantM = wantM || st.track(new THREE.MeshStandardMaterial({ map: wantedTex(), roughness: 0.9 })); const bg = new THREE.Mesh(st.track(new THREE.BoxGeometry(1.9, 1.2, 0.08)), wantM), sx9 = hw * T / 2 > 2.6 ? 1.95 : -1.5; bg.position.set(dx + sx9, 1.6, dz - 0.92); bg.castShadow = true; scene.add(bg); }
      if (torches.length < 5) torches.push(torch(kit, scene, dx + 1.2, 2.1, (hy + hd) * T + 0.25, P.torch, torches.length < 3 && st.gfx !== "low"));
    }
  });
  const RCOL = (realmLook(info.realm) || {}).cloth || P.accent, room9 = sp.room9 === "arena" ? buildArena({ scene, st, kit, art, P, A, T, W, H, solidH, realmCol: hex(RCOL, 0x8a2a1a) }) : sp.room9 === "house" ? buildHouse({ scene, st, kit, art, P, A, T, W, H, L, solidH, realmCol: hex(RCOL, 0x8a2a1a) }) : sp.room9 === "inn" ? buildInn({ scene, st, kit, art, P, A, T, W, H, L, solidH, realmCol: hex(RCOL, 0x8a2a1a) }) : sp.room9 === "hall" ? buildHall({ scene, st, kit, art, P, A, T, W, H, L, solidH, realmCol: hex(RCOL, 0x8a2a1a) }) : null;
  for (const q of looks) for (let y = 0; y < q.L.h; y++) for (let x = 0; x < q.L.w; x++) if (q.L.solid[y * q.L.w + x]) { const i = (y + q.oy) * W + x + q.ox; covered[i] = 1; solidH[i] = 4.5; }
  // town walls: long runs of dressed stone with battlements, a tower at each end and an arch over every gate
  const ringT = new Set();
  function ringWall(x0, y0, x1, y1, gatesShut) {
    const sides = [[x0, y0, 1, 0, x1 - x0 + 1], [x0, y1, 1, 0, x1 - x0 + 1], [x0, y0, 0, 1, y1 - y0 + 1], [x1, y0, 0, 1, y1 - y0 + 1]];
    for (const [sx, sy, dx, dy, n] of sides) {
      let run = -1, gap = -1;
      for (let i = 0; i <= n; i++) {
        const tx = sx + dx * i, ty = sy + dy * i, wall = i < n && at(tx, ty) === 5; if (wall) { ringT.add(ty * W + tx); if (ty >= 0 && tx >= 0 && ty < H && tx < W) solidH[ty * W + tx] = 5.2; }
        if (wall && run < 0) { run = i; if (gap >= 0 && i - gap <= 5) cellAt9(tx, ty).walls.push({ gate: 1, tw: townOf(clamp(tx, x0 + 1, x1 - 1), clamp(ty, y0 + 1, y1 - 1)), x: (sx + dx * (gap + i) / 2 + (dx ? 0 : 0.5)) * T, z: (sy + dy * (gap + i) / 2 + (dy ? 0 : 0.5)) * T, L: (i - gap) * T, dx, shut: gatesShut }); }
        if (run >= 0 && (!wall || i - run >= 11)) { const e = wall ? i + 1 : i, L = e - run; cellAt9(sx + dx * (run + L / 2), sy + dy * (run + L / 2)).walls.push({ tw: townOf(clamp(tx, x0 + 1, x1 - 1), clamp(ty, y0 + 1, y1 - 1)), x: (sx + dx * (run + L / 2) + (dx ? 0 : 0.5)) * T, z: (sy + dy * (run + L / 2) + (dy ? 0 : 0.5)) * T, L: L * T, dx, t0: 1, x2: (sx + dx * run + (dx ? 0 : 0.5)) * T, z2: (sy + dy * run + (dy ? 0 : 0.5)) * T, x3: (sx + dx * e + (dx ? 0 : 0.5)) * T, z3: (sy + dy * e + (dy ? 0 : 0.5)) * T, end: !wall }); if (!wall) { run = -1; gap = i; } else run = -1; }
      }
    }
  }
  if (over && sp.walls) for (const w of sp.walls) ringWall(w.x0, w.y0, w.x1, w.y1, w.shut); else if (sp._gw && info.type !== "village") ringWall(0, 0, W - 1, H - 1, false);
  // the stockades of the bandit holds stop you too, but the camp draws them
  if (sp.P && sp.P.camps) for (const cm of sp.P.camps) if (cm.big) for (let y = cm.y - 8; y <= cm.y + 8; y++) for (let x = cm.x - 8; x <= cm.x + 8; x++) if (at(x, y) === 5 && y >= 0 && x >= 0) { covered[y * W + x] = 1; solidH[y * W + x] = 2.6; }
  if (sp.P && sp.P.caves) for (const cv of sp.P.caves) for (let y = cv.y - 6; y <= cv.y; y++) for (let x = cv.x - 4; x <= cv.x + 5; x++) if (at(x, y) === 5 && y >= 0 && x >= 0) { covered[y * W + x] = 1; solidH[y * W + x] = 4; }
  // any other solid structure tiles (walls, ruins, pens) become stone blocks
  if (over) for (const z of (sp.qsites || []).concat((sp.exits || []).filter((e) => e.story))) for (let y = z.y - 5; y <= z.y - 1; y++) for (let x = z.x - 3; x <= z.x + 4; x++) if (at(x, y) === 5 && y >= 0 && x >= 0) { covered[y * W + x] = 1; solidH[y * W + x] = 3.6; } // quest places (places.js)
  for (let y = 0; y < H; y++) { const row = g[y]; for (let x = 0; x < W; x++) { const t = row[x]; if ((t === 4 || t === 5 || t === 6) && !covered[y * W + x] && !ringT.has(y * W + x)) { const h = cave ? 3.2 : 2.4 + vnoise(x * 0.5, y * 0.5) * 0.8; solidH[y * W + x] = h; cellAt9(x, y).blocks.push([x, y, h]); } } }
  // a village has no wall, so its gate is timber: two stout posts, a beam, and a lantern either side
  if (over && sp.gts) for (const q of sp.gts) if (!q.wall) cellAt9(Math.floor(q.x), Math.floor(q.y)).walls.push({ gate: 1, wood: 1, tw: townOf(clamp(Math.floor(q.x), 0, W - 1), clamp(Math.floor(q.y), 0, H - 1)), x: q.x * T, z: q.y * T, L: 4 * T, dx: q.dx, o: q.o });
  function wallBits(w) {
    if (w.gate && !w.shut) { // the leaves stand open, folded back along the outside of the passage
      const o = w.wood ? w.o : (() => { const c = w.tw; return c ? (w.dx ? (w.z / T < c.oy + c.h / 2 ? -1 : 1) : (w.x / T < c.ox + c.w / 2 ? -1 : 1)) : 1; })(), lh = w.wood ? 2.5 : 4.2, lw = w.L * 0.42;
      for (const k of [-1, 1]) { const s = k * (w.L / 2 - 0.12), f = o * (lw / 2 + 0.35), x = w.x + (w.dx ? s : f), z = w.z + (w.dx ? f : s); MH.box(mPlank, x, lh / 2 + 0.1, z, w.dx ? 0.16 : lw, lh, w.dx ? lw : 0.16, 0, 0x6a4a2c); for (const y of [0.25, 0.8]) MH.box(mBeam, x, lh * y + 0.1, z, w.dx ? 0.24 : lw, 0.2, w.dx ? lw : 0.24, 0, 0x2c2622);
        const lx = w.x + (w.dx ? k * (w.L / 2 - 0.05) : -o * 1.1), lz = w.z + (w.dx ? -o * 1.1 : k * (w.L / 2 - 0.05)); lanternAt(BH, MH, kit, mBeam, lx, w.wood ? 2.5 : 3.1, lz, 0.34, SY.P.lanterns); }
    }
    if (w.wood) {
      for (const k of [-1, 1]) { const x = w.x + (w.dx ? k * (w.L / 2 + 0.25) : 0), z = w.z + (w.dx ? 0 : k * (w.L / 2 + 0.25)); MH.box(mStone, x, 0.4, z, 1.1, 1.1, 1.1, 0, shade(SY.P.stone, 0.95)); MH.box(mBeam, x, 2.5, z, 0.5, 4.6, 0.5, 0, 0x7a5a3a); MH.box(mBeam, x, 4.85, z, 0.7, 0.18, 0.7, 0, 0x4a3826);
        for (let i = 1; i < 4; i++) { const u = k * (w.L / 2 + 0.25 + i * 0.95); MH.box(mPlank, w.x + (w.dx ? u : 0), 0.95, w.z + (w.dx ? 0 : u), 0.2, 2.1 - i * 0.22, 0.2, 0, 0x6a4e34); } const r = k * (w.L / 2 + 1.8); for (const y of [0.7, 1.25]) MH.box(mPlank, w.x + (w.dx ? r : 0), y, w.z + (w.dx ? 0 : r), w.dx ? 3 : 0.09, 0.16, w.dx ? 0.09 : 3, 0, 0x7a5c3e); }
      const L = w.L + 1.7; MH.box(mBeam, w.x, 4.35, w.z, w.dx ? L : 0.42, 0.42, w.dx ? 0.42 : L, 0, 0x7a5a3a); MH.box(mPlank, w.x, 3.75, w.z, w.dx ? 2.6 : 0.1, 0.62, w.dx ? 0.1 : 2.6, 0, 0xa8865a); MH.box(art.mat("cloth"), w.x, 3.75, w.z, w.dx ? 0.5 : 0.14, 0.5, w.dx ? 0.14 : 0.5, 0, SY.P.accent); return;
    }
    if (SY.wall && wallStyle(SY.wall, w, { M: MH, G: BH, art, kit, P: SY.P, shade, T })) return;
    const ry = 0, c1 = shade(SY.P.stone, 0.92), c2 = shade(SY.P.stone, 1.08), bx = (l, t) => (w.dx ? [l, t] : [t, l]);
    if (w.gate) {
      const [sx, sz] = bx(w.L + 1.2, T * 1.25); MH.box(mStone, w.x, 5.1, w.z, sx, 1.5, sz, 0, c1); MH.box(mStone, w.x, 6.0, w.z, sx + 0.3, 0.3, sz + 0.3, 0, c2);
      for (const k of [-1, 1]) { const tx = w.x + (w.dx ? k * (w.L / 2 + 0.7) : 0), tz = w.z + (w.dx ? 0 : k * (w.L / 2 + 0.7)); MH.add("cyl", mStone, tx, 3.7, tz, 2.7, 7.4, 2.7, 0, c1); MH.add("cyl", mStone, tx, 7.4, tz, 3.1, 0.5, 3.1, 0, c2); MH.add("cone", SY.mRoof, tx, 8.9, tz, 3.4, 2.6, 3.4, 0, shade(SY.P.roof, 1.1));
        MH.box(art.mat("cloth"), tx + (w.dx ? 0 : (w.x < 0 ? 1 : -1) * 1.38), 4.6, tz + (w.dx ? 1.38 : 0), w.dx ? 0.9 : 0.05, 2.4, w.dx ? 0.05 : 0.9, 0, SY.P.accent); }
      if (w.shut) { const [gx, gz] = bx(w.L, 0.3); MH.box(mPlank, w.x, 2.2, w.z, gx, 4.4, gz, 0, 0x5a4028); }
      return;
    }
    const [sx, sz] = bx(w.L, T); MH.box(mStone, w.x, 2.2, w.z, sx, 4.4, sz, 0, c1); const [bx2, bz2] = bx(w.L, T + 0.24); MH.box(mStone, w.x, 0.35, w.z, bx2, 0.7, bz2, 0, shade(SY.P.stone, 0.8)); MH.box(mStone, w.x, 4.45, w.z, bx2, 0.16, bz2, 0, c2);
    for (let k = 0; k < Math.floor(w.L / 1.3); k++) { const o = -w.L / 2 + 0.65 + k * 1.3; for (const e of [-1, 1]) { const x = w.x + (w.dx ? o : e * T * 0.45), z = w.z + (w.dx ? e * T * 0.45 : o); MH.box(mStone, x, 4.85, z, w.dx ? 0.7 : 0.22, 0.7, w.dx ? 0.22 : 0.7, 0, c2); } }
    if (!w.end) { MH.box(mStone, w.x3, 3.1, w.z3, 2.4, 6.2, 2.4, 0, c1); MH.box(mStone, w.x3, 6.3, w.z3, 2.8, 0.4, 2.8, 0, c2); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) MH.box(mStone, w.x3 + a * 1.1, 6.85, w.z3 + b * 1.1, 0.6, 0.7, 0.6, 0, c2); }
  }
  // the plain twin of a house: base, walls, two roof slopes. From forty paces, through haze, it is the same house
  function houseFar(q) {
    const { x, z, w, d } = q, h = q.ht * 0.92, wc = hr() < 0.5 ? SY.P.wall : SY.P.wall2, wallC = shade(SY.WS === "frame" ? mix(wc, 0xe6dcc8, SY.tone).getHex() : wc, 0.95), rc = shade(mix(SY.P.roof, SY.cRoof.getHex(), 0.3).getHex(), 1), rt = SY.P.roofType;
    MH.box(SY.mWall, x, h / 2, z, w * 0.94, h, d * 0.94, 0, wallC);
    if (rt === "flat") MH.box(mStone, x, h + 0.2, z, w, 0.4, d, 0, rc); else if (rt === "dome") { const r = Math.min(w, d) * 0.85; BH.add("dome", kit.mat(0xffffff, { metalness: 0.5, roughness: 0.4, flatShading: false }), x, h + 0.2, z, r, r * 0.8, r, 0, rc); }
    else { const rh = Math.min(5.6, rt === "steep" ? d * 0.8 : d * 0.52); MH.add("prism", SY.mRoof, x, h, z, d + 0.6, rh, w + 0.3, Math.PI / 2, rc); }
    MH.box(mPlank, x, 1.25, z + d * 0.47 + 0.03, 1.45, 2.5, 0.06, 0, 0x5a3e26); BH.add("box", SY.P.lanterns || info.realm === "shadow" ? coldWin : winMat, x + w * 0.28, 1.9, z + d * 0.47 + 0.03, 0.8, 1, 0.05, 0, null, { noShadow: true });
  }
  // a hall: the biggest roof in its quarter, with a tower, buttresses and the Realm's banners down its face
  function hall(q) {
    const { x, z, w, d } = q, h = q.ht; house(x, z, w, d, h, "hall");
    const tx = x - w * 0.36, tz = z - d * 0.1; MH.box(mStone, tx, h * 0.95, tz, 2.6, h * 1.9, 2.6, 0, shade(SY.P.stone, 1.0)); MH.box(mStone, tx, h * 1.92, tz, 3.0, 0.4, 3.0, 0, shade(SY.P.stone, 1.12)); MH.add("cone", SY.mRoof, tx, h * 1.92 + 1.7, tz, 3.2, 3, 3.2, 0.78, shade(SY.P.roof, 1.1));
    for (let k = 0; k < 5; k++) MH.box(mStone, x - w / 2 + (k + 0.5) * w / 5 + (k === 2 ? 1.2 : 0), h * 0.4, z + d / 2 + 0.25, 0.4, h * 0.8, 0.5, 0, shade(SY.P.stone, 1.05));
    for (const k of [-0.26, 0.26]) MH.box(art.mat("cloth"), x + w * k, h * 0.62, z + d / 2 + 0.56, 0.9, h * 0.5, 0.05, 0, SY.P.accent);
  }
  const LAMPS = {}, lamp9 = (x, z, r, k) => { LAMPS[Math.round(x * 4) + "_" + Math.round(z * 4)] = [x, z, r, k]; };
  function hcBuild(c, near) {
    const grp = new THREE.Group(), own = []; MH = new Merge(); BH = new Batch(kit); VB = new Batch(kit); grp.userData.hillBaked = 1; let yb = 0;
    // each house stands level at its own door's height; a stone footing carries it down the slope behind
    if (HC) for (const o of [MH, BH, VB]) { const f = o.add.bind(o); o.add = (a, m, x, y, ...z) => f(a, m, x, y + yb, ...z); }
    for (const q of c.hs) {
      SY = q.sy; hr = rng(q.seed); yb = hgt(q.x, q.z + q.d / 2 + 0.05);
      if (HC && q.tw) { const lo = Math.min(hgt(q.x - q.w / 2, q.z - q.d / 2), hgt(q.x + q.w / 2, q.z - q.d / 2), hgt(q.x - q.w / 2, q.z + q.d / 2), hgt(q.x + q.w / 2, q.z + q.d / 2)) - yb; if (lo < -0.1) MH.box(mStone, q.x, lo / 2 - 0.2, q.z, q.w + 0.3, 0.6 - lo, q.d + 0.3, 0, shade(SY.P.stone, 0.72)); }
      if (!near) { houseFar(q); continue; }
      if (q.kind === "hall") hall(q); else if (!(useModels && !SY.cap && modelHouse(q.x, q.z, q.w, q.d, q.kind))) house(q.x, q.z, q.w, q.d, q.ht, q.kind);
      // life by the door: a barrel, a crate, sacks, a bench, a lantern on a post
      if (mm && kit.g["m:barrel"] && q.tw) { hr = rng(q.seed + "p"); const f = q.z + q.d / 2 + 0.55, sd = hr() < 0.5 ? -1 : 1, px = q.x + sd * (q.w / 2 - 0.6), v = hr(); if (v < 0.22) { modelProp(VB, "barrel", mm.solid, px, 0, f, 0.6, hr() * 6); if (v < 0.1) modelProp(VB, "barrel", mm.solid, px - sd * 0.6, 0, f + 0.05, 0.56, hr() * 6); } else if (v < 0.38) { modelProp(VB, "crate", mm.solid, px, 0, f, 0.62, hr()); if (v < 0.3) modelProp(VB, "crate", mm.solid, px + 0.1, 0.62, f, 0.5, hr()); } else if (v < 0.48) modelProp(VB, "bags", mm.solid, px, 0, f, 0.8, hr() * 6); else if (v < 0.6) modelProp(VB, "bench", mm.solid, px - sd * 0.4, 0, f, 1.3, 0);
        if (hr() < 0.3) { const lx = q.x - sd * 1.1, lz = q.z + q.d / 2 + 0.3; MH.box(mBeam, lx, 2.35, lz, 0.07, 0.07, 0.6, 0, beamC); lanternAt(BH, MH, kit, mBeam, lx, 2.08, lz + 0.22, 0.19, SY.P.lanterns); lamp9(lx, lz + 0.3, 4.6, 0.85); } }
      lamp9(q.x, q.z + q.d / 2 + 0.7, 2.6, 0.5); // what falls out of the front windows
    }
    SY = c.hs.length ? c.hs[0].sy : styleOf(info.siteId, info.type, th); hr = rng(c.x + "," + c.z); yb = 0;
    for (const w of c.walls) { if (w.tw) SY = styleOf(w.tw.sid, w.tw.type, w.tw.th); wallBits(w); }
    for (const b of c.blocks) yb = hgt((b[0] + 0.5) * T, (b[1] + 0.5) * T), MH.box(mStone, (b[0] + 0.5) * T, b[2] / 2, (b[1] + 0.5) * T, T, b[2], T, 0, shade(cWall.getHex(), 0.75 + vnoise(b[0], b[1]) * 0.25));
    MH.build(grp, (x) => { own.push(x); return x; }); BH.build(grp); VB.build(grp); if (!near) grp.traverse((o) => { o.castShadow = false; });
    grp.userData.own = own; scene.add(grp); return grp;
  }
  function hcDrop(o) { scene.remove(o); o.traverse((m) => { if (m.isInstancedMesh) m.dispose(); }); o.userData.own.forEach((x) => x.dispose()); }
  const NEARH = st.gfx === "low" ? 0 : st.coarse ? 40 : 52, FARH = sp.look && sp.look.cap ? (st.gfx === "low" ? 150 : 200) : 128;
  function streamHouses(hx, hz, budget) {
    const want = []; for (const c of hcells.values()) {
      const d = Math.hypot(c.x - hx, c.z - hz); c.d = d; const nr = d < NEARH + (c.near ? 6 : 0), fr = !nr && d < FARH;
      if (c.near) c.near.visible = nr; if (c.far) c.far.visible = fr || (nr && !c.near);
      if (nr && !c.near) want.push([d, c, 1]); else if (fr && !c.far) want.push([d + 20, c, 0]);
      if (d > FARH + 30) { if (c.far) { hcDrop(c.far); c.far = null; } } if (d > NEARH + 40 && c.near) { hcDrop(c.near); c.near = null; }
    }
    want.sort((p, q) => p[0] - q[0]);
    for (const w of want.slice(0, want.length > 12 ? budget + 1 : budget)) { const c = w[1]; if (w[2]) { c.near = hcBuild(c, true); if (c.far) c.far.visible = false; } else c.far = hcBuild(c, false); }
    return want.length;
  }
  // ---------- model buildings (Medium/High, Realms with pitched roofs or plain villages): Quaternius cottages, inn, smithy ----------
  // The model sits on the same footprint as the 2D house (colliders, doors and NPC spots are unchanged). It is scaled to the
  // footprint's depth, stretched a little at most, and any spare width becomes a fenced yard with barrels, crates and hay.
  // Roofs, plaster, stone and timber take the Realm's canon palette (models.js recolouring by material role).
  function modelHouse(x, z, w, d, kind, idx) {
    const pick = kind === "tavern" ? "inn" : kind === "smithy" ? "smithy" : kind === "barracks" || kind === "farm" ? "stable" : kind === "mill" || kind === "granary" ? "mill" : kind === "yard" ? "sawmill"
      : (info.realm === "stone" || info.realm === "shadow") && hr() < 0.45 ? "house3" : ["house1", "house2", "house1", "house3"][Math.floor(hr() * 4)];
    const VP = pack("village"); if (!VP || !VP.geo[pick]) return 0;
    const g = vGeo(pick); if (!g) return 0;
    const inf = VP.info[pick] || {}, mw = inf.w || 1, md = inf.d || 1, mhh = inf.h || 1;
    let s = Math.min(w / mw, d / md); const sx = s * Math.min(1.15, (w / mw) / s), sz = s * Math.min(1.08, (d / md) / s);
    const tint = shade(0xffffff, 0.92 + hr() * 0.16);
    VB.add(g, mm.solid, x, 0, z, sx, s, sz, 0, tint);
    // spare width: a fenced yard on each side, with a few props
    const spare = (w - mw * sx) / 2;
    if (spare > 0.9) for (const sd of [-1, 1]) {
      const yx = x + sd * (w / 2 - spare / 2), fz = z + d / 2 - 0.15, L = spare;
      const nF = Math.max(1, Math.round(L / 1.25)); for (let k = 0; k < nF; k++) modelProp(VB, "fence", mm.solid, yx - L / 2 + (k + 0.5) * L / nF, 0, fz, L / nF * 1.02, 0, 0xffffff);
      const nS = Math.max(1, Math.round(d * 0.7 / 1.25)); for (let k = 0; k < nS; k++) modelProp(VB, "fence", mm.solid, x + sd * (w / 2 - 0.12), 0, z + d / 2 - (k + 0.5) * d * 0.7 / nS, d * 0.7 / nS * 1.02, Math.PI / 2, 0xffffff);
      const r = hr(), px = yx, pz = z + d * 0.05;
      if (r < 0.3) { modelProp(VB, "barrel", mm.solid, px - 0.3, 0, pz, 0.62, hr() * 6); modelProp(VB, "barrel", mm.solid, px + 0.35, 0, pz + 0.3, 0.6, hr() * 6); modelProp(VB, "crate", mm.solid, px, 0, pz - 0.6, 0.62, hr()); }
      else if (r < 0.55) { modelProp(VB, "hay", mm.solid, px, 0, pz, 0.7, hr() * 6); modelProp(VB, "hay", mm.solid, px + 0.6, 0, pz - 0.5, 0.62, hr() * 6); }
      else if (r < 0.75 && spare > 1.5) modelProp(VB, "cart", mm.solid, px, 0, pz, 1.9, sd * Math.PI / 2 + (hr() - 0.5) * 0.4);
      else { modelProp(VB, "crate", mm.solid, px, 0, pz, 0.66, hr()); modelProp(VB, "crate", mm.solid, px + 0.2, 0.66, pz + 0.05, 0.6, hr()); modelProp(VB, "bags", mm.solid, px - 0.55, 0, pz + 0.4, 0.75, hr() * 6); }
    }
    return Math.max(2.6, mhh * s);
  }
  // the Realm-coloured copy of a village model, registered on the kit for instancing
  function vGeo(key) {
    const gk = "v:" + key + SY.key; if (kit.g[gk]) return gk;
    const wallT = SY.WS === "frame" || SY.WS === "planks" ? mix(SY.P.wall, 0xe6dcc8, 0.5).getHex() : SY.P.wall;
    const geo = recoloured("village", key, { 1: mix(0x7a5636, beamC, 0.35).getHex(), 2: wallT, 3: shade(mix(SY.P.roof, SY.cRoof.getHex(), 0.3).getHex(), 1.05).getHex(), 4: shade(SY.P.stone, 1.05).getHex(), 7: SY.P.accent, 8: FIRE }, info.realm + SY.key + (cave ? "c" : ""));
    if (!geo) return null; kit.g[gk] = geo; return gk;
  }
  function W2(x, z, lx, lz) { return [x + lx, z + lz]; }
  function windowAt(x, z, lx, lz, y, side, wm) {
    const r = side ? Math.PI / 2 : 0, off = (k) => side ? W2(x, z, lx + k, lz) : W2(x, z, lx, lz + k);
    let q = off(0.02); MH.box(mBeam, q[0], y, q[1], 1.06, 1.26, 0.08, r, beamC);
    q = off(0.05); BH.add("box", wm, q[0], y, q[1], 0.76, 0.94, 0.04, r, null, { noShadow: true });
    q = off(0.07); BH.box(q[0], y, q[1], 0.05, 0.94, 0.04, r, beamC); BH.box(q[0], y, q[1], 0.76, 0.05, 0.04, r, beamC);
    q = off(0.1); MH.box(mStone, q[0], y - 0.68, q[1], 1.22, 0.12, 0.24, r, shade(SY.P.stone, 1.05));
  }
  function house(x, z, w, d, h, kind) {
    const wc = hr() < 0.5 ? SY.P.wall : mix(SY.P.wall, SY.P.wall2, hr()).getHex();
    const wallC = cave ? shade(SY.cWall.getHex(), 0.8) : shade(SY.WS === "frame" ? mix(wc, 0xe6dcc8, SY.tone).getHex() : wc, 0.9 + hr() * 0.2);
    MH.box(mStone, x, 0.22, z, w + 0.14, 0.44, d + 0.14, 0, shade(SY.P.stone, 0.85 + hr() * 0.2));
    MH.box(SY.mWall, x, h / 2 + 0.02, z, w, h, d, 0, wallC);
    if (SY.WS === "frame" || SY.WS === "planks") {
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) MH.box(mBeam, x + i * w / 2, h / 2 + 0.1, z + j * d / 2, 0.24, h + 0.2, 0.24, 0, beamC);
      for (const j of [-1, 1]) for (const yy of [0.5, h - 0.1]) MH.box(mBeam, x, yy, z + j * (d / 2 + 0.03), w + 0.1, 0.18, 0.1, 0, beamC);
      for (const i of [-1, 1]) MH.box(mBeam, x + i * (w / 2 + 0.03), h - 0.1, z, 0.1, 0.18, d + 0.1, 0, beamC);
      if (SY.WS === "frame") for (const i of [-1, 1]) MH.add("box", mBeam, x + i * (w / 2 - 0.55), h * 0.27 + 0.3, z + d / 2 + 0.04, 0.12, Math.min(2.2, h * 0.5), 0.08, 0, beamC, 0, { rz: i * 0.6 });
    } else {
      MH.box(mStone, x, h - 0.1, z, w + 0.24, 0.22, d + 0.24, 0, shade(SY.P.trim, 0.9));
      for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) MH.box(mStone, x + i * w / 2, h / 2, z + j * d / 2, 0.36, h, 0.36, 0, shade(SY.P.stone, 1.08));
    }
    const rt = cave ? "flat" : SY.P.roofType, rc = cave ? shade(SY.cRoof.getHex(), 0.6) : shade(mix(SY.P.roof, SY.cRoof.getHex(), 0.3).getHex(), 0.85 + hr() * 0.3);
    if (rt === "flat") {
      MH.box(mStone, x, h + 0.15, z, w + 0.3, 0.3, d + 0.3, 0, rc);
      for (const i of [-1, 1]) for (const j of [-1, 1]) MH.box(mStone, x + i * w / 2, h + 0.55, z + j * d / 2, 0.5, 0.6, 0.5, 0, rc);
    } else if (rt === "dome") {
      MH.box(mStone, x, h + 0.12, z, w + 0.2, 0.24, d + 0.2, 0, SY.P.wall2);
      const r = Math.min(w, d) * 0.85; BH.add("dome", kit.mat(0xffffff, { metalness: 0.5, roughness: 0.4, flatShading: false }), x, h + 0.2, z, r, r * 0.8, r, 0, rc);
    } else {
      // gable along x, eaves front and back; steeper in the storm and frost Realms
      const rh = Math.min(5.6, rt === "steep" ? d * 0.8 : rt === "saw" ? d * 0.4 : rt === "spire" ? d * 0.55 : d * 0.5);
      MH.add("prism", SY.mWall, x, h, z, d, rh, w, Math.PI / 2, wallC);
      const a = Math.atan2(rh, d / 2), run = d / 2 + 0.45, Ls = run / Math.cos(a), thk = 0.16;
      for (const sgn of [1, -1]) { const cz = sgn * run / 2, cy = h + rh - run / 2 * Math.tan(a) + thk / 2 / Math.cos(a); MH.add("box", SY.mRoof, x, cy, z + cz, w + 0.7, thk, Ls, 0, rc, sgn * a, { slope: true }); }
      MH.box(mBeam, x, h + rh + 0.06, z, w + 0.75, 0.2, 0.24, 0, beamC);
      if (rt === "saw" || SY.P.chimneys || hr() < 0.35 || kind === "smithy") MH.box(mStone, x + w * 0.3, h + rh * 0.65 + 0.5, z - d * 0.2, 0.6, rh * 0.7 + 1.4, 0.6, 0, shade(SY.P.stone, 0.8));
      if (rt === "spire") { MH.add("cyl", SY.mWall, x + w * 0.32, h + 1.4, z, 1.1, 2.8, 1.1, 0, SY.P.wall); MH.add("cone", SY.mRoof, x + w * 0.32, h + 4.2, z, 1.4, 2.8, 1.4, 0, rc); }
    }
    // door, step and windows on the street side (+z), one on each gable end
    MH.box(mBeam, x, 1.38, z + d / 2 + 0.04, 1.86, 2.76, 0.12, 0, beamC);
    MH.box(mPlank, x, 1.28, z + d / 2 + 0.08, 1.46, 2.46, 0.08, 0, shade(0x7a5434, 0.8 + hr() * 0.3));
    MH.box(mStone, x, 0.08, z + d / 2 + 0.4, 2.1, 0.16, 0.7, 0, shade(SY.P.stone, 0.95));
    const wm = SY.P.lanterns || info.realm === "shadow" || cave ? coldWin : winMat, nwin = Math.max(2, Math.floor(w / 2.9));
    for (let i = 0; i < nwin; i++) { const lx = (i - (nwin - 1) / 2) * 2.7, up = h > 4.8 && hr() < 0.8; if (up) windowAt(x, z, lx, d / 2, h * 0.76, false, wm); if (Math.abs(lx) < 1.3) continue; windowAt(x, z, lx, d / 2, Math.min(h * 0.45, 1.85), false, wm); }
    if (hr() < 0.6) windowAt(x, z, w / 2, 0, Math.min(h * 0.5, 1.6), true, wm);
    if (kind === "smithy") { const f = new THREE.Mesh(kit.g.box, kit.flame()); f.scale.set(0.8, 0.22, 0.6); f.position.set(x - w / 2 - 0.7, 0.85, z + d / 2 - 0.4); scene.add(f); MH.box(mStone, x - w / 2 - 0.7, 0.4, z + d / 2 - 0.4, 1.2, 0.8, 1.0, 0, SY.P.stone); }
    if (kind === "tavern" || kind === "market") { const q = hr() < 0.5 ? -1 : 1; MH.add("cyl", mPlank, x + q * (w / 2 - 0.6), 0.45, z + d / 2 + 0.75, 0.7, 0.9, 0.7, 0, shade(0x8a6038, 0.9)); }
    if (hr() < 0.5) MH.box(mPlank, x - w / 2 + 0.6, 0.36, z + d / 2 + 0.7, 0.7, 0.7, 0.7, hr(), shade(0x9a7448, 0.85 + hr() * 0.25));
  }
  streamHouses(A.p.x * PX, A.p.y * PX, 26);


  // ---------- exits: lit posts and a sign where a road leaves; settlements, caves and the yard on the overland ----------
  const exits = [], fires = [], places9 = [];
  (sp.exits || []).forEach((e) => {
    const x = (e.x + e.w / 2) * T, z = (e.y + e.h / 2) * T, nm = api.exitName(e);
    const o = { e, x, z, parts: [] };
    if (over && e.ovsite) siteMarker(o, api.siteLook(e.ovsite));
    else if (over && e.cave !== undefined) caveMouth(o);
    else if (over && (e.qsite || e.story)) questSite(o, e, !e.qsite);
    else if (over && e.yard) { const s = labelSprite(st, "Builders' Yard", "raise a building"); s.scale.set(3, 0.75, 1); s.position.set(x, 3, z); scene.add(s); o.sign = s; signpost(x, z - 0.6); }
    else gatePosts(o, nm);
    exits.push(o);
  });

  // ---------- props (Medium/High): a well on the green, market stalls, a campfire, barrels and crates by doors, banners ----------
  // Only where they are clear of every NPC's spot, every door's enter point and every exit, so no one ends up inside a barrel.
  // Trades look the same in every town of every Realm, so you can find them at a glance: the smith has a leather apron, a hammer,
  // an anvil and a lit forge; the seller a straw hat, a green coat and a striped stall. Each has a painted sign on a tall post.
  const TRADE = (n) => { const k = String(n.id || "").replace(/^.*:/, "") + " " + String(n.name || ""); return n.jobm ? n.jobm : /^hors_/.test(k) ? "horse" : /^must_/.test(k) ? "must" : /^dril_/.test(k) ? "dril" : /^(aren|armo|weap|fenc)_/.test(k) ? k.slice(0, 4) : n.gate || n.chest || n.sign || n.draw ? "" : /smith|armourer|farrier/i.test(k) ? "smith" : /trader|merchant|pedlar|chandler|quartermaster|grocer|shopkeep/i.test(k) ? "seller" : /innkeep|tavern|barkeep|brewer|taproom|alewife/i.test(k) ? "inn" : ""; };
  const ICON = {};
  function iconTex(kind) {
    if (ICON[kind]) return ICON[kind]; const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
    x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fillStyle = "#2a1c10"; x.fill(); x.lineWidth = 7; x.strokeStyle = "#e3b45a"; x.stroke(); x.beginPath(); x.arc(64, 64, 50, 0, 7); x.fillStyle = (window.__vhTI && window.__vhTI.col[kind]) || { smith: "#7a2e1c", seller: "#2f6a3a", inn: "#7a5a1c" }[kind]; x.fill(); x.fillStyle = "#f6e6bc"; x.strokeStyle = "#f6e6bc"; x.lineCap = "round"; x.lineJoin = "round";
    if (window.__vhTI && window.__vhTI.draw(x, kind)) { /* drawn with the same hand as the small map's badges */ }
    else if (kind === "smith") { x.beginPath(); x.moveTo(24, 58); x.lineTo(98, 58); x.lineTo(98, 68); x.quadraticCurveTo(80, 72, 74, 84); x.lineTo(84, 94); x.lineTo(42, 94); x.lineTo(52, 84); x.quadraticCurveTo(48, 72, 24, 58); x.fill(); x.save(); x.translate(66, 40); x.rotate(-0.5); x.fillRect(-4, -4, 8, 26); x.fillRect(-18, -16, 36, 15); x.restore(); }
    else if (kind === "seller") { x.lineWidth = 6; x.beginPath(); x.moveTo(64, 26); x.lineTo(64, 92); x.moveTo(30, 42); x.lineTo(98, 42); x.moveTo(46, 94); x.lineTo(82, 94); x.stroke(); x.lineWidth = 4; for (const k of [30, 98]) { x.beginPath(); x.moveTo(k, 42); x.lineTo(k - 13, 68); x.moveTo(k, 42); x.lineTo(k + 13, 68); x.stroke(); x.beginPath(); x.arc(k, 68, 14, 0, Math.PI); x.fill(); } }
    else { x.fillRect(38, 46, 40, 48); x.lineWidth = 8; x.beginPath(); x.arc(80, 70, 14, -1.4, 1.4); x.stroke(); x.beginPath(); x.arc(46, 42, 11, 0, 7); x.arc(60, 38, 12, 0, 7); x.arc(72, 43, 10, 0, 7); x.fill(); }
    const t = st.track(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (ICON[kind] = t);
  }
  const tradeMarks = [];
  function tradeSign(grp, kind, x, z) {
    const M = new Merge(); M.add("cyl", mBeam, x, 1.7, z, 0.16, 3.4, 0.16, 0, beamC); M.box(mBeam, x + 0.35, 3.25, z, 0.9, 0.1, 0.1, 0, beamC); M.build(grp, (q) => st.track(q));
    const bd = new THREE.Mesh(kit.g.disc9 || (kit.g.disc9 = st.track(new THREE.CircleGeometry(0.46, 22))), new THREE.MeshStandardMaterial({ map: iconTex(kind), side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: iconTex(kind), emissiveIntensity: 0.22 })); bd.position.set(x + 0.55, 2.68, z); bd.castShadow = true; grp.add(bd);
    const sp9 = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex(kind), transparent: true, depthWrite: false, depthTest: false, fog: false, opacity: 0 })); sp9.renderOrder = 11; sp9.position.set(x, 4.6, z); grp.add(sp9); tradeMarks.push({ s: sp9, x, z, grp, b: bd });
  }
  // a horse with its own idle and gallop; col tints the coat
  const COAT = { cob: 0xb08a60, road: 0x8a5a3a, courser: 0x4a4038, bandit: 0x6a4a34 }, coats = {};
  function mountMesh(k, cb) {
    loadPack("horse").then((p) => { if (!p || !p.gltf || ctlGone()) return; const mt = coats[k] || (coats[k] = st.track(wildMat.clone())); mt.color.setHex(COAT[k] || 0xffffff).lerp(new THREE.Color(0xffffff), 0.35);
      const o = skClone(p.gltf.scene); o.traverse((m) => { if (m.isMesh) { m.material = mt; m.castShadow = true; m.frustumCulled = false; } }); o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o), q = 1.95 / ((bb.max.y - bb.min.y) || 1), g = new THREE.Group(); o.scale.multiplyScalar(q); o.position.y = -bb.min.y * q; g.add(o);
      const mx = new THREE.AnimationMixer(o), act = (n) => { const c = p.gltf.animations.find((x) => x.name === n); return c ? mx.clipAction(c) : null; }, A9 = { i: act("Idle"), w: act("Walk"), g: act("Gallop") || act("Run") || act("Walk") }; for (const n in A9) if (A9[n]) { A9[n].play(); A9[n].setEffectiveWeight(n === "i" ? 1 : 0); }
      mx.update(0); const tk = tack(g, o); let ww = 0, gw = 0, gal9 = false; cb({ g, tk, mps: 0, tick(dt, raw) { const mps = this.mps = raw > 40 ? this.mps : lerp(this.mps, raw, 1 - Math.exp(-dt * 16)); gal9 = mps > (gal9 ? 4.6 : 5.6); const w1 = mps > 0.4 && !gal9 ? 1 : 0, g1 = gal9 ? 1 : 0, k9 = 1 - Math.exp(-dt * 8); ww = lerp(ww, w1, k9); gw = lerp(gw, g1, k9); if (A9.w) { A9.w.setEffectiveWeight(ww); A9.w.timeScale = Math.max(0.6, mps / 2.6); } if (A9.g && A9.g !== A9.w) { A9.g.setEffectiveWeight(gw); A9.g.timeScale = clamp(mps / 10, 0.62, 1.22); } if (A9.i) A9.i.setEffectiveWeight(Math.max(0, 1 - ww - gw)); mx.update(dt); if (tk) tk.follow(); if (this.step && mps > 0.4) footfalls(g1 ? A9.g : A9.w, !!g1, this, this.step); }, clips: p.gltf.animations.map((c) => c.name) }); }).catch(() => {}); }
  const tethers = []; st.tidy9 = () => { const inS = (o) => { while (o.parent) o = o.parent; return o === scene; }; if (kit.lits) kit.lits = kit.lits.filter((l) => inS(l.f)); for (let i = tethers.length - 1; i >= 0; i--) if (!inS(tethers[i].grp)) tethers.splice(i, 1); }; // torches and tied horses of a town you've left
  function tether(grp, x, z) { const M = new Merge(); for (const d of [-1.3, 1.3]) M.add("cyl", mBeam, x + d, 0.6, z + 1.1, 0.12, 1.2, 0.12, 0, beamC); M.box(mBeam, x, 1.05, z + 1.1, 2.7, 0.1, 0.1, 0, beamC); M.build(grp, (q) => st.track(q)); mountMesh("road", (h) => { h.g.position.set(x, 0, z); h.g.rotation.y = 0.25; grp.add(h.g); h.grp = grp; h.x = x; h.z = z; tethers.push(h); }); }
  function forge(grp, x, z, F) {
    const M = new Merge(); M.box(mStone, x - 1.5, 0.45, z - 1.1, 1.7, 0.9, 1.1, 0, shade(P.stone, 0.85)); M.box(mStone, x - 1.5, 1.7, z - 1.5, 1.7, 1.7, 0.4, 0, shade(P.stone, 0.75)); M.box(mStone, x - 1.5, 3.0, z - 1.4, 0.8, 1.6, 0.6, 0, shade(P.stone, 0.7));
    M.add("cyl", mBeam, x + 0.75, 0.28, z + 0.55, 0.6, 0.56, 0.6, 0, 0x5a4028); const iron = 0x4a4e56; M.box(mStone, x + 0.75, 0.66, z + 0.55, 0.3, 0.2, 0.24, 0, iron); M.box(mStone, x + 0.75, 0.84, z + 0.55, 0.72, 0.18, 0.28, 0, 0x6a6e78); M.add("cone", mStone, x + 1.22, 0.84, z + 0.55, 0.2, 0.34, 0.2, 0, 0x6a6e78, 0, { rz: -Math.PI / 2 });
    M.box(mPlank, x + 1.9, 0.9, z - 1.2, 1.3, 0.1, 0.4, 0, 0x7a5634); M.box(mBeam, x + 1.35, 0.9, z - 1.2, 0.1, 1.8, 0.1, 0, beamC); M.box(mBeam, x + 2.45, 0.9, z - 1.2, 0.1, 1.8, 0.1, 0, beamC); M.box(mBeam, x + 1.9, 1.7, z - 1.2, 1.3, 0.1, 0.1, 0, beamC); for (let k = 0; k < 4; k++) M.box(mStone, x + 1.5 + k * 0.27, 1.2, z - 1.08, 0.06, 1.0, 0.03, 0, 0xb8bcc4);
    M.build(grp, (q) => st.track(q)); const c = new THREE.Mesh(kit.g.box, kit.flame()); c.scale.set(1.3, 0.12, 0.7); c.position.set(x - 1.5, 0.92, z - 1.05); grp.add(c); const f = torch(kit, grp, x - 1.5, 1.1, z - 1.05, 0xff8a34, st.gfx === "high"); F.push(f);
  }
  // the muster yard: a railed square open to the street, the sergeant's table and flag at one end, straw men and a spear rack at the other
  function musterYard(grp, x, z, yd, col, F) {
    const M = new Merge(), wood = 0x7a5a3a, X0 = x + (yd[0] - 0.4) * T, Z0 = z + (yd[1] - 0.75) * T, X1 = X0 + (yd[2] - 0.2) * T, Z1 = Z0 + (yd[3] - 0.7) * T, post = (a, b) => M.add("cyl", mBeam, a, 0.62, b, 0.15, 1.24, 0.15, 0, wood), rail = (a, b, c, d) => { const L = Math.hypot(c - a, d - b), al = Math.abs(c - a) > Math.abs(d - b); for (const y of [0.55, 1.02]) M.box(mPlank, (a + c) / 2, y, (b + d) / 2, al ? L : 0.07, 0.11, al ? 0.07 : L, 0, 0x8a6a46); };
    const nx = Math.max(2, Math.round((X1 - X0) / 2.2)), nz = Math.max(2, Math.round((Z1 - Z0) / 2)); for (let i = 0; i <= nx; i++) post(lerp(X0, X1, i / nx), Z0); for (let i = 1; i <= nz; i++) { post(X0, lerp(Z0, Z1, i / nz)); post(X1, lerp(Z0, Z1, i / nz)); } rail(X0, Z0, X1, Z0); rail(X0, Z0, X0, Z1); rail(X1, Z0, X1, Z1);
    M.box(mPlank, x, 0.84, z + 0.85, 1.7, 0.08, 0.75, 0, 0x9a7448); for (const a of [-0.72, 0.72]) for (const b of [0.58, 1.12]) M.box(mBeam, x + a, 0.41, z + b, 0.09, 0.82, 0.09, 0, wood); M.box(art.mat("cloth"), x - 0.25, 0.91, z + 0.85, 0.5, 0.05, 0.36, 0, 0xe8dcb8); M.add("cyl", mStone, x + 0.5, 0.95, z + 0.85, 0.16, 0.14, 0.16, 0, 0xc89a3a);
    const fx = X0 + 0.5, fz = Z0 + 0.45; M.add("cyl", mBeam, fx, 2.7, fz, 0.13, 5.4, 0.13, 0, wood); M.box(mBeam, fx + 0.55, 5.1, fz, 1.2, 0.07, 0.07, 0, wood); M.box(art.mat("cloth"), fx + 0.6, 4.2, fz, 1.0, 1.7, 0.05, 0, col);
    const nd = yd[2] > 10 ? 3 : 2; for (let i = 0; i < nd; i++) { const dx = lerp(x + 3.6, X1 - 2.6, nd > 1 ? i / (nd - 1) : 0), dz = Z0 + 0.95; M.add("cyl", mBeam, dx, 0.8, dz, 0.12, 1.6, 0.12, 0, wood); M.box(mBeam, dx, 1.3, dz, 1.15, 0.09, 0.09, 0, wood); M.add("cyl", art.mat("cloth"), dx, 1.12, dz, 0.46, 0.78, 0.4, 0, 0xc8a860); M.add("cyl", art.mat("cloth"), dx, 1.7, dz, 0.3, 0.32, 0.3, 0, 0xd8b870); M.box(mBeam, dx, 0.9, dz, 0.5, 0.06, 0.44, 0, 0x5a3a22); M.add("cyl", mPlank, dx - 0.5, 1.12, dz + 0.12, 0.5, 0.07, 0.5, 0, col, 0, { rx: Math.PI / 2 }); }
    const rx = X1 - 0.45, rz = Z0 + 2.4; for (const b of [-0.8, 0.8]) M.box(mBeam, rx, 0.65, rz + b, 0.1, 1.3, 0.1, 0, wood); M.box(mBeam, rx, 1.2, rz, 0.1, 0.1, 1.7, 0, wood); for (let i = 0; i < 5; i++) { M.add("cyl", mBeam, rx - 0.12, 1.05, rz - 0.6 + i * 0.3, 0.05, 2.1, 0.05, 0, 0x8a6a46); M.add("cone", mStone, rx - 0.12, 2.22, rz - 0.6 + i * 0.3, 0.1, 0.28, 0.1, 0, 0xb8bcc4); }
    M.build(grp, (q) => st.track(q));
  }
  const awning = [0x2f6a3a, 0xe8dcb8];
  function stall(grp, x, z, F) {
    const M = new Merge(); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) M.box(mBeam, x + i * 1.35, 1.15 + (j < 0 ? 0.15 : 0), z + j * 0.75, 0.1, 2.3 + (j < 0 ? 0.3 : 0), 0.1, 0, beamC);
    for (let k = 0; k < 6; k++) M.add("box", art.mat("cloth"), x - 1.375 + k * 0.55, 2.42, z, 0.55, 0.05, 2.0, 0, awning[k % 2], 0.16); for (let k = 0; k < 6; k++) M.box(art.mat("cloth"), x - 1.375 + k * 0.55, 2.13, z + 0.98, 0.55, 0.28, 0.04, 0, awning[k % 2]);
    M.box(mPlank, x, 0.86, z + 0.35, 2.7, 0.1, 0.9, 0, 0x9a7448); M.box(mPlank, x, 0.43, z + 0.72, 2.6, 0.76, 0.06, 0, 0x7a5834);
    const goods = [0xb8402a, 0xd8a03a, 0x6a9a3a, 0xc8b088, 0x8a4a7a, 0xe0d0a8]; for (let k = 0; k < 6; k++) { M.box(mPlank, x - 1.08 + k * 0.43, 0.98, z + 0.36, 0.38, 0.14, 0.5, 0, 0x6a4a2a); for (let m = 0; m < 4; m++) M.add("cyl", art.mat("cloth"), x - 1.16 + k * 0.43 + (m % 2) * 0.16, 1.08, z + 0.26 + (m >> 1) * 0.2, 0.15, 0.12, 0.15, 0, goods[k]); }
    M.build(grp, (q) => st.track(q));
  }
  // everything that dresses one town, worked out from the town's own name: the same whichever way you arrive
  function townProps(tw) {
    const grp = new THREE.Group(), F = [], pr = rng((tw.sid || "t") + "|props"), RL = realmLook(info.realm), flagC = (RL && RL.cloth) || P.accent, x0 = tw.ox * T, z0 = tw.oy * T; grp.userData.hillBaked = 1;
    const mine = A.npcs.filter((n) => { const x = (n.hx9 !== undefined ? n.hx9 : n.px) * PX / T - tw.ox, y = (n.hy9 !== undefined ? n.hy9 : n.py) * PX / T - tw.oy; return x > -1 && y > -1 && x < tw.w + 1 && y < tw.h + 1; });
    const pos = (n) => [(n.hx9 !== undefined ? n.hx9 : n.px) * PX, (n.hy9 !== undefined ? n.hy9 : n.py) * PX], npcAt = mine.map(pos).concat([[A.p.x * PX, A.p.y * PX]], sp.spawn ? [[(sp.spawn[0] + tw.ox * (over ? 1 : 0)) * T, (sp.spawn[1] + tw.oy * (over ? 1 : 0)) * T]] : []), exAt = exits.map((o) => [o.x, o.z]), placed = [];
    const put = (x, z, r9) => { placed.push([x, z, r9]); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = Math.floor((z + b * r9 * 0.6) / T) * W + Math.floor((x + a * r9 * 0.6) / T); if (i >= 0 && i < propT.length) propT[i] = 1; } };
    const freeAt = (x, z, r9, any) => {
      const tx = Math.floor(x / T), tz = Math.floor(z / T), t = at(tx, tz); if (t !== 0 && t !== 9 && t !== 1 && t !== 8) return false; if (covered[tz * W + tx]) return false;
      for (const q of npcAt) if (Math.hypot(q[0] - x, q[1] - z) < r9 + 0.9) return false; for (const q of doors) if (Math.hypot(q.x - x, q.z - z) < r9 + 1.6) return false; if (!any) for (const q of exAt) if (Math.hypot(q[0] - x, q[1] - z) < r9 + 3) return false; for (const q of placed) if (Math.hypot(q[0] - x, q[1] - z) < r9 + q[2]) return false; return true; };
    for (const n of mine) { const k = TRADE(n); if (!k) continue; const [x, z] = pos(n); if (k === "smith") { const fl = npcAt.slice(mine.length).some((q) => Math.hypot(q[0] - x + 1.5, q[1] - z + 1.0) < 3.4) ? 3.2 : 0; forge(grp, x + fl, z - 0.4, F); tradeSign(grp, k, x + (fl ? -1.4 : 2.6), z - 0.2); put(x - 1.5 + fl, z - 1.5, 1.2); } else if (k === "seller") { stall(grp, x, z + 0.95, F); tradeSign(grp, k, x + 1.9, z + 1.3); put(x, z + 1.2, 1.3); } else if (k === "must") { musterYard(grp, x, z, n.yd, flagC, F); tradeSign(grp, k, x - 0.9, z - 1.5); if (n.yd) for (let i = 0; i < n.yd[2]; i += 2) for (let j = 0; j < n.yd[3]; j += 2) put(x + (n.yd[0] + i + 0.5) * T, z + (n.yd[1] + j + 0.5) * T, 1.5); } else if (k === "dril") tradeSign(grp, k, x + 0.9, z - 1.5); else if (k === "armo" || k === "weap") tradeSign(grp, k, x + 1.5, z - 0.35); else if (k === "aren") { const ax = x + (n.yd[0] - 0.5) * T, az = z + (n.yd[1] - 0.9) * T; arenaFront({ grp, st, kit, art, P, T, x: ax, z: az, w: n.yd[2] * T, d: n.yd[3] * T, col: flagC, F }); tradeSign(grp, k, x + 1.5, z - 0.3); } else if (n.jobm || k === "horse") { const s9 = k === "horse" ? 3.4 : -1.3; tradeSign(grp, n.jobm === "smith" ? "smith" : k, x + (k === "horse" ? -1.1 : s9), z - 0.7); if (k === "horse") tether(grp, x + 2.0, z - 0.2); } else tradeSign(grp, k, x + 1.2, z - 0.5); }
    if (mm && pack("village")) {
      const PB = new Batch(kit), cw = Math.min(tw.w, 36), chh = Math.min(tw.h, 28), pz = tw.plaza;
      { const px = pz ? x0 + (pz[0] + pz[2] / 2) * T : x0 + cw * T / 2, qz = pz ? z0 + (pz[1] + pz[3] / 2) * T : z0 + chh * T / 2; for (let k = 0; k < 40; k++) { const a = k * 2.4, r9 = k * 0.45, wx = px + Math.cos(a) * r9, wz = qz + Math.sin(a) * r9; if (freeAt(wx, wz, 1.3)) { modelProp(PB, "well", mm.solid, wx, 0, wz, 1.9, pr() * 6); put(wx, wz, 1.3); break; } } }
      doors.filter((d0) => d0.sid === tw.sid).forEach((d0) => { if (d0.key === "market") for (const sd of [-1, 1]) { const sx = d0.x + sd * 3.4, sz = d0.z + 1.6; if (freeAt(sx, sz, 1.1)) { modelProp(PB, pr() < 0.5 ? "stall1" : "stall2", mm.solid, sx, 0, sz, 2.2, Math.PI + (pr() - 0.5) * 0.2, 0xffffff); put(sx, sz, 1.3); } } });
      if (tw.type === "village" || tw.type === "camp") for (let k = 0; k < 60; k++) {
        const fx9 = x0 + (2 + pr() * (cw - 4)) * T, fz = z0 + (2 + pr() * (chh - 4)) * T; if (!freeAt(fx9, fz, 2.2) || at(Math.floor(fx9 / T), Math.floor(fz / T)) === 1) continue;
        modelProp(PB, "bonfire", mm.solid, fx9, 0, fz, 1.1, pr() * 6); modelProp(PB, "bench", mm.solid, fx9, 0, fz - 1.5, 1.4, 0); modelProp(PB, "bench", mm.solid, fx9 + 1.4, 0, fz + 0.4, 1.4, Math.PI / 2 + 0.3); F.push(torch(kit, grp, fx9, 0.55, fz, 0xff9a40, st.gfx === "high")); put(fx9, fz, 2.4); break;
      }
      // the squares: a well or a fire, market stalls round the edge, a cart being unloaded, benches, a standard in the Realm's colours
      tw.sq.forEach((q, qi) => {
        const X0 = x0 + q[0] * T, Z0 = z0 + q[1] * T, sw = q[2] * T, sd = q[3] * T, cx = X0 + sw / 2, cz = Z0 + sd / 2;
        if (qi % 2) { modelProp(PB, "bonfire", mm.solid, cx, 0, cz, 1.3, pr() * 6); F.push(torch(kit, grp, cx, 0.6, cz, 0xff9a40, false)); put(cx, cz, 1.4); for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.4; modelProp(PB, "bench", mm.solid, cx + Math.cos(a) * 2.4, 0, cz + Math.sin(a) * 2.4, 1.4, Math.PI / 2 - a); } } else { modelProp(PB, "well", mm.solid, cx, 0, cz, 2.2, pr() * 6); put(cx, cz, 1.5); }
        const ns = 2 + Math.floor(pr() * 3); for (let k = 0; k < ns; k++) { const sx = X0 + 1.6 + (k + 0.5) * (sw - 3.2) / ns, sz = Z0 + 1.4; if (freeAt(sx, sz, 1)) { modelProp(PB, pr() < 0.5 ? "stall1" : "stall2", mm.solid, sx, 0, sz, 2.2, Math.PI + (pr() - 0.5) * 0.2, 0xffffff); put(sx, sz, 1.3); } }
        { const sx = X0 + sw - 2.2, sz = Z0 + sd - 1.8; if (freeAt(sx, sz, 1.2)) { modelProp(PB, "cart", mm.solid, sx, 0, sz, 2.1, pr() * 6); modelProp(PB, "crate", mm.solid, sx - 1.6, 0, sz + 0.3, 0.66, pr()); modelProp(PB, "bags", mm.solid, sx - 1.1, 0, sz - 0.9, 0.8, pr() * 6); put(sx, sz, 1.6); } }
        const M = new Merge(), bx = X0 + 1.2, bz = Z0 + sd - 1.2; M.add("cyl", mBeam, bx, 2.8, bz, 0.16, 5.6, 0.16, 0, beamC); M.box(mBeam, bx + 0.5, 5.3, bz, 1.2, 0.08, 0.08, 0, beamC); M.box(art.mat("cloth"), bx + 0.55, 4.3, bz, 1.0, 1.9, 0.05, 0, flagC); M.build(grp, (g9) => st.track(g9)); put(bx, bz, 0.5);
      });
      if (!over) { const banG = recoloured("castle", "banner", { 7: flagC, 0: flagC, 4: 0x5a4632 }, "ban" + info.realm); if (banG) { kit.g["v:banner"] = banG; for (const o of exits) { if (!o.veil) continue; const horiz = o.e.w >= o.e.h, half = (horiz ? o.e.w : o.e.h) * T / 2 + 0.4; for (const sd of [-1, 1]) { const bx = horiz ? o.x + sd * half : o.x, bz = horiz ? o.z : o.z + sd * half; PB.add("v:banner", mm.sway, bx, 2.7, bz, 1.4, 1.4, 1.4, horiz ? 0 : Math.PI / 2, 0xffffff); } } } }
      PB.build(grp);
    }
    if (HC) hillBake(grp, []); scene.add(grp); F.forEach((f) => { f.grp9 = grp; fires.push(f); }); return grp;
  }
  // landmarks: seen from well outside the walls, so a capital shows on the skyline as you ride up to it
  function lmkBuild(tw) {
    const L = tw.look, W1 = L.w + 1, P9 = L.cap ? Object.assign({}, P, CAPS[L.cap]) : P;
    const o = landmarks({ st, kit, art, P: P9, realm: info.realm, look: L, ox: tw.ox * T, oz: tw.oy * T, hc: (x, y) => (L.hc && HC ? L.hc[y * W1 + x] : 0), hw: (x, y) => (L.hw && HC ? L.hw[y * W1 + x] : 0), tile: (x, y) => at(x + tw.ox, y + tw.oy), lamp: (x, z) => lamp9(x, z, 5, 0.85) });
    scene.add(o.grp); o.fires.forEach((f) => { f.lm9 = o; fires.push(f); }); return o;
  }
  function syncTowns(hx, hz) {
    for (const tw of TOWNS) {
      const dx = Math.max(tw.ox * T - hx, hx - (tw.ox + tw.w) * T, 0), dz = Math.max(tw.oy * T - hz, hz - (tw.oy + tw.h) * T, 0), d = Math.hypot(dx, dz);
      if (tw.look && tw.look.zones.length) { const R9 = tw.look.cap ? 210 : 120; if (d < R9 && !tw.lm) tw.lm = lmkBuild(tw); else if (d > R9 + 40 && tw.lm) { scene.remove(tw.lm.grp); for (let i = fires.length - 1; i >= 0; i--) if (fires[i].lm9 === tw.lm) fires.splice(i, 1); tw.lm.dispose(); tw.lm = null; } }
      if (d < 70 && !tw.grp) tw.grp = townProps(tw);
      else if (d > 110 && tw.grp) { scene.remove(tw.grp); for (let i = fires.length - 1; i >= 0; i--) if (fires[i].grp9 === tw.grp) fires.splice(i, 1); for (let i = tradeMarks.length - 1; i >= 0; i--) if (tradeMarks[i].grp === tw.grp) tradeMarks.splice(i, 1); tw.grp.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); tw.grp = null; }
    }
  }
  st.track({ dispose: () => TOWNS.forEach((q) => { if (q.lm) { q.lm.dispose(); q.lm = null; } }) });
  function tickMarks(hx, hz) {
    const Hs = st.root.clientHeight || 390;
    for (const m of tradeMarks) { const d = Math.hypot(m.x - hx, m.z - hz), o = clamp((d - 6) / 4, 0, 1) * clamp((85 - d) / 25, 0, 1); m.s.visible = o > 0.02; m.s.material.opacity = o * 0.95; if (m.s.visible) { const dc = camera.position.distanceTo(m.s.position), k = 2 * dc * Math.tan(camera.fov * Math.PI / 360) / Hs; m.s.scale.setScalar(Math.max(0.8, 24 * k)); } }
  }
  // caves: torches set into the walls every few strides, so the dark has edges you can read (the nearest four throw real light)
  const caveT = []; if (cave && !sp.room9) {
    const cand = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (at(x, y) === 0 && (at(x - 1, y) === 2 || at(x + 1, y) === 2 || at(x, y - 1) === 2 || at(x, y + 1) === 2)) cand.push([x, y, rand()]);
    cand.sort((p, q) => p[2] - q[2]);
    const picked = []; for (const c of cand) { if (picked.length >= 18) break; if (picked.every((p) => Math.hypot(p[0] - c[0], p[1] - c[1]) > 7)) picked.push(c); }
    const onWall = (c) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(c[0] + dx, c[1] + dy) === 2) return [(c[0] + 0.5 + dx * 0.34) * T, (c[1] + 0.5 + dy * 0.34) * T]; return [(c[0] + 0.5) * T, (c[1] + 0.5) * T]; };
    picked.forEach((c) => { c.at = onWall(c); caveT.push({ x: c.at[0], y: 2.0, z: c.at[1] }); });
    picked.forEach((c, i) => fires.push(torch(kit, scene, c.at[0], 2.0, c.at[1], 0xffa452, i < 5 && st.gfx !== "low")));
    // dungeon dressing (Medium/High): skulls, pots, cobwebs in the corners, old coins, columns set into the walls, wall torches
    if (kit.mm && kit.g["m:skull"]) {
      const DB = new Batch(kit), wallDir = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(x + dx, y + dy) === 2) return [dx, dy]; return [0, 1]; };
      const isTorch = (c) => picked.some((p) => p[0] === c[0] && p[1] === c[1]);
      for (const c of cand) {
        const [dx, dy] = wallDir(c[0], c[1]), wx = (c[0] + 0.5 + dx * 0.3) * T, wz = (c[1] + 0.5 + dy * 0.3) * T, face = Math.atan2(-dx, -dy), r = rand();
        if (isTorch(c)) { modelProp(DB, "dtorch", kit.mm.solid, (c[0] + 0.5 + dx * 0.42) * T, 1.3, (c[1] + 0.5 + dy * 0.42) * T, 0.45, face); continue; }
        if (r < 0.05) modelProp(DB, "skull", kit.mm.solid, wx, 0, wz, 0.32, rand() * 6);
        else if (r < 0.09) modelProp(DB, rand() < 0.5 ? "vase" : "barrel2", kit.mm.solid, wx, 0, wz, 0.55 + rand() * 0.2, rand() * 6);
        else if (r < 0.13) { rand(); rand(); } // cobwebs stood here: too thin to draw, they came out as loose white dots
        else if (r < 0.145) modelProp(DB, "coins", kit.mm.solid, wx, 0, wz, 0.5, rand() * 6);
        else if (r < 0.16) modelProp(DB, "coinbag", kit.mm.solid, wx, 0, wz, 0.4, rand() * 6);
      }
      // columns stand in the wall line (half in the rock), so you never walk through one
      for (const c of cand) { if (rand() > 0.035 || isTorch(c)) continue; const [dx, dy] = wallDir(c[0], c[1]); modelProp(DB, rand() < 0.5 ? "column" : "column2", kit.mm.solid, (c[0] + 0.5 + dx * 0.55) * T, 0, (c[1] + 0.5 + dy * 0.55) * T, 0.9, Math.atan2(-dx, -dy), shade(cRock.getHex(), 1.3)); }
      DB.build(scene);
    }
  }
  function gatePosts(o, nm) {
    const { e, x, z } = o, horiz = e.w >= e.h, half = (horiz ? e.w : e.h) * T / 2 + 0.4;
    const M = new Merge();
    for (const s of [-1, 1]) { const px = horiz ? x + s * half : x, pz = horiz ? z : z + s * half; M.box(mBeam, px, 1.4, pz, 0.28, 2.8, 0.28, 0, beamC); }
    M.build(scene, (q) => st.track(q));
    const veil = new THREE.Mesh(st.track(new THREE.PlaneGeometry(horiz ? half * 2 : 0.1, 2.6)), new THREE.MeshBasicMaterial({ color: cave ? 0xffe8b0 : 0xfff0c0, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    veil.position.set(x, 1.3, z); if (!horiz) { veil.geometry.dispose(); veil.geometry = st.track(new THREE.PlaneGeometry(half * 2, 2.6)); veil.rotation.y = Math.PI / 2; }
    scene.add(veil); o.veil = veil;
    const lp = pool(kit, scene, x, z, 0xffd890, 4, 0.35); o.pool = lp;
    const s = labelSprite(st, nm || "The way on", e.to === "world" ? "to the map" : "the road on"); s.scale.set(3.4, 0.85, 1); s.position.set(x, 3.3, z); scene.add(s); o.sign = s;
  }
  function siteMarker(o, look) {
    const { x, z } = o, M = new Merge(), col = hex(look && look.col, 0xc8873a);
    const n = look && look.type === "village" ? 3 : 5;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.4, r = 3.2, hx = x + Math.cos(a) * r, hz = z - 2.5 + Math.sin(a) * r * 0.6, hh = 2.2 + rand(); M.box(mWall, hx, hh / 2, hz, 2.2, hh, 2, a, shade(P.wall, 0.9)); M.add("prism", mRoof, hx, hh, hz, 2, 1.1, 2.6, a + Math.PI / 2, P.roof); }
    if (look && look.type !== "village") { M.add("cyl", mStone, x, 3.5, z - 3.5, 2, 7, 2, 0, P.stone); M.add("cone", mRoof, x, 8, z - 3.5, 2.6, 2, 2.6, 0, shade(col, 0.6)); }
    M.build(scene, (q) => st.track(q));
    const fl = new THREE.Mesh(kit.g.box, kit.mat(col, { side: THREE.DoubleSide })); fl.scale.set(1.2, 0.8, 0.04); fl.position.set(x + 0.7, 5.6, z - 1.2); scene.add(fl);
    const pole = new THREE.Mesh(kit.g.cyl, kit.mat(0x4a3420)); pole.scale.set(0.1, 6, 0.1); pole.position.set(x, 3, z - 1.2); scene.add(pole); o.flag = fl;
    const s = labelSprite(st, (look && look.name) || "A settlement", look && look.sub || "walk in"); s.position.set(x, 7.5, z); scene.add(s); o.sign = s;
    o.pool = pool(kit, scene, x, z, 0xffd890, 5, 0.4);
  }
  // a quest's place out in the country (places.js): a mine, a mill, a cellar door, whatever the quest says it is. It goes up as you come near
  function questSite(o, e, story) {
    const { x, z } = o, id = e.qsite || e.to, nm = e.qname || api.exitName(e); o.kind9 = placeKind({ id, zname: nm, gate: e.qgate, th: e.qth });
    const s = labelSprite(st, nm || "A quest", story ? "the road on" : "your quest · go in"); s.position.set(x, /tower/.test(o.kind9) ? 4.6 : 5.4, z + 0.6); scene.add(s); o.sign = s; o.live = []; hard.lanes.push([x, z]); places9.push({ o, id, story, b: null });
  }
  function syncPlaces(hx, hz) {
    for (const q of places9) { const d = Math.hypot(q.o.x - hx, q.o.z - hz); if (d < 95 && !q.b) { q.b = makePlace({ scene, kit, mm, art, P, realm: info.realm, shade, mix, rng, vnoise, Merge, Batch, modelProp, modelTree, undergrowth, pickW, biomeOf, torch, recoloured, beamC, treeC: cTree.getHex(), low: st.gfx === "low" }, q.o.x, q.o.z, q.o.kind9, q.id); q.on = undefined; for (const f of q.b.fires) { f.place9 = q; fires.push(f); } frameN++; }
      else if (d > 125 && q.b) { for (let i = fires.length - 1; i >= 0; i--) if (fires[i].place9 === q) fires.splice(i, 1); q.b.drop(); q.b = null; }
      if (q.b) { const on = q.story ? true : !q.o.e.live || !!q.o.e.live(); if (on !== q.on) { q.on = on; q.b.light(on); } } } }
  function caveMouth(o) {
    const { x, z } = o, cv = (sp.P && sp.P.caves && sp.P.caves[o.e.cave]) || {}, rr = rng("cave" + Math.round(x) + "," + Math.round(z)), lair = !!cv.lair, S9 = lair ? 1.25 : 1, grp = new THREE.Group(); grp.userData.hillBaked = 1; grp.position.y = 0;
    // the hill: a lump of raw rock, pushed about by noise, turf on the flat parts and bare stone on the steep
    const g0 = new THREE.SphereGeometry(1, 34, 15, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), p = g0.attributes.position, n = p.count, col = new Float32Array(n * 3), uv = new Float32Array(n * 2), cR = shade(P.stone, 0.72), cT = new THREE.Color(P.ground).multiplyScalar(0.95), c = new THREE.Color();
    if (info.realm === "frost") cT.set(0xdfe8ee);
    const sd = rr() * 50, RX = 5.4 * S9, RZ = 4.6 * S9, RY = 5.2 * S9, mz = 0.35;
    for (let i = 0; i < n; i++) {
      let ux = p.getX(i), uy = p.getY(i), uz = p.getZ(i); const nz = 0.74 + vnoise(ux * 2.2 + sd, uz * 2.2 + uy * 1.7) * 0.42 + vnoise(ux * 5 + sd, uy * 5 + uz * 4) * 0.2;
      let X = ux * RX * nz, Y = uy * RY * nz * (0.85 + 0.3 * vnoise(ux * 1.4 + sd, uz * 1.4)), Z = uz * RZ * nz - RZ * 0.72;
      if (uz > 0.12 && Math.abs(X) < 1.7 * S9 && Y < 3.0 * S9) { const k = 1 - Math.max(Math.abs(X) / (1.7 * S9), (Y - 1.2) / (1.8 * S9), 0); Z = Math.min(Z, mz - 0.4 - Math.sqrt(Math.max(0, k)) * 2.6); }
      p.setXYZ(i, X, Y - 0.12, Z);
    }
    g0.computeVertexNormals(); const nr = g0.attributes.normal;
    for (let i = 0; i < n; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), up = nr.getY(i), deep = Math.abs(X) < 1.6 * S9 && Y < 2.9 * S9 && Z < mz - 0.9 && Z > -3.4 * S9 && nr.getZ(i) > -0.4 ? 0.12 : 1; c.copy(cR).lerp(cT, clamp((up - 0.52) * 4, 0, 1)).multiplyScalar((0.75 + vnoise(X * 1.3 + sd, Y * 1.3 + Z) * 0.5) * deep); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; const ax = Math.abs(nr.getX(i)), ay = Math.abs(up), az = Math.abs(nr.getZ(i)); uv[i * 2] = (ay > ax && ay > az ? X : ax > az ? Z : X) / 4; uv[i * 2 + 1] = (ay > ax && ay > az ? Z : Y) / 4; }
    g0.setAttribute("color", new THREE.BufferAttribute(col, 3)); g0.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); st.track(g0);
    const hill = new THREE.Mesh(g0, art.mat("dirt")); hill.castShadow = hill.receiveShadow = true; hill.position.set(x, 0, z); grp.add(hill);
    // the dark behind the opening, and what little light comes up from below
    const back = new THREE.Mesh(kit.g.box, kit.mat(0x030205, { roughness: 1 })); back.scale.set(3.0 * S9, 3.0 * S9, 0.1); back.position.set(x, 1.4 * S9, z - 1.9 * S9); grp.add(back);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: lair ? kit.glowTex : kit.coldTex, color: lair ? 0xff5a20 : 0x9a86e0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: lair ? 0.55 : 0.32 })); gl.scale.set(2.8 * S9, 2.4 * S9, 1); gl.position.set(x, 1.0, z - 1.4 * S9); grp.add(gl); o.glow9 = gl;
    // boulders heaped round the mouth, like broken teeth
    const B9 = new Batch(kit), rk = (px, py, pz, s9, ry) => { if (mm && kit.g["m:rock2"]) modelProp(B9, pickW(biomeOf().rock, null, rr()), mm.solid, px, py, pz, s9, ry, shade(P.stone, 1.25 + rr() * 0.4)); else B9.add("rock", white, px, py + s9 * 0.3, pz, s9, s9, s9, ry, shade(P.stone, 0.8)); };
    for (let i = 0; i < 9; i++) { const a = -0.15 + i / 8 * (Math.PI + 0.3), ex = Math.cos(a) * 1.95 * S9, ey = Math.sin(a) * 2.55 * S9; rk(x + ex, Math.max(-0.2, ey - 0.5), z - 0.25 + (rr() - 0.5) * 0.4, (0.9 + rr() * 0.55) * S9, rr() * 6); }
    for (let i = 0; i < 9; i++) { const a = rr() * Math.PI, sg = rr() < 0.5 ? -1 : 1; rk(x + sg * (2.6 + rr() * 3.4) * S9, -0.1, z - 1.5 + Math.sin(a) * 2.6, 0.4 + rr() * 0.9, rr() * 6); }
    if (mm) {
      for (let i = 0; i < 6; i++) modelProp(B9, pickW(biomeOf().bush, null, rr()), mm.sway, x + (rr() < 0.5 ? -1 : 1) * (2.8 + rr() * 3), 0, z + 0.4 + rr() * 1.6, 0.6 + rr() * 0.5, rr() * 6, shade(biomeOf().tint, 0.85));
      for (let i = 0; i < 3; i++) modelTree(B9, x + (rr() - 0.5) * 7 * S9, 2.2 * S9 + rr() * 1.0, z - 3.4 * S9 + (rr() - 0.5) * 2, 2.6 + rr() * 1.6, cTree.getHex(), rr);
      if (kit.g["m:skull"]) for (let i = 0; i < (lair ? 5 : 1); i++) modelProp(B9, "skull", mm.solid, x + (rr() - 0.5) * 3.6, 0, z + 0.7 + rr() * 1.3, 0.34, rr() * 6);
    }
    B9.build(grp);
    if (kit.g["m:wtorch"] && mm) for (const k of [-1, 1]) { const w = new THREE.Mesh(kit.g["m:wtorch"], mm.solid); w.scale.setScalar(0.42); w.position.set(x + k * 2.35 * S9, 0, z + 0.55); w.castShadow = true; grp.add(w); }
    for (const k of [-1, 1]) fires.push(torch(kit, scene, x + k * 2.35 * S9, 2.35, z + 0.55, lair ? 0xff6a2a : 0xffa452, false));
    scene.add(grp);
    const s = labelSprite(st, cv.name || "A cave", lair ? "lair · level " + cv.lv : "go down"); s.scale.set(3.8, 0.95, 1); s.position.set(x, 6.4 * S9, z); scene.add(s); o.sign = s;
    o.pool = pool(kit, scene, x, z + 0.7, lair ? 0xff7a3a : 0xb8a8ff, 4, 0.35);
  }

  // ---------- road signs (big overland): a post where each road leaves a settlement, naming the place at the other end ----------
  const roadSigns = [];
  if (over && sp.gts) for (const q of sp.gts) if (!q.shut) { const t9 = townOf(Math.floor(clamp(q.x, 1, W - 2)), Math.floor(clamp(q.y, 1, H - 2))); if (t9) roadSigns.push({ gate: q, z: {}, x: q.x * T, zz: q.y * T, lab: null, nm: q.nm || "" }); }
  if (over && sp.signs && sp.signs.length) {
    const MS = new Merge();
    for (const z of sp.signs) {
      const x = (z.x + 0.5) * T, zz = (z.y + 0.5) * T;
      MS.box(mBeam, x, 1.1, zz, 0.16, 2.2, 0.16, 0, beamC);
      // the arm points down the road it names
      const ax = Math.sin(z.ang), az = Math.cos(z.ang);
      MS.add("box", mPlank, x + ax * 0.55, 1.85, zz + az * 0.55, 1.2, 0.32, 0.06, z.ang + Math.PI / 2, 0xa8865a);
      MS.add("box", mPlank, x + ax * 1.2, 1.85, zz + az * 1.2, 0.3, 0.22, 0.06, z.ang + Math.PI / 2 + 0.785, 0xa8865a);
      roadSigns.push({ z, x, zz, lab: null });
    }
    MS.build(scene, (q) => st.track(q));
  }
  function syncSigns(hx, hz) {
    for (const r of roadSigns) {
      const d = Math.hypot(r.x - hx, r.zz - hz);
      if (r.gate) { // over a gate: the town's name as you come to it, and the way out while you're inside
        const q = r.gate, inn = (q.dx ? hz - r.zz : hx - r.x) * q.o < 0; if (r.lab && (d > 62 || r.inn !== inn)) { scene.remove(r.lab); try { r.lab.material.map.dispose(); r.lab.material.dispose(); } catch (e) {} r.lab = null; }
        if (d < 56 && !r.lab) { r.inn = inn; r.lab = labelSprite(st, inn ? "Way out" : r.nm || "Gate", inn ? ({ N: "North", S: "South", E: "East", W: "West" })[q.sd] + " gate" : ""); r.lab.scale.set(7.6, 1.9, 1); r.lab.position.set(r.x, q.wall ? 9.9 : 6.3, r.zz); scene.add(r.lab); }
        if (r.lab) { r.lab.material.opacity = clamp(1.6 - d / 40, 0, 1); r.lab.visible = r.lab.material.opacity > 0.02; } continue;
      }
      if (d < 26 && !r.lab) { r.lab = labelSprite(st, r.z.to + " →", r.z.dist + " · from " + r.z.from); r.lab.scale.set(3.6, 0.9, 1); r.lab.position.set(r.x, 3.0, r.zz); scene.add(r.lab); }
      else if (d > 34 && r.lab) { scene.remove(r.lab); try { r.lab.material.map.dispose(); r.lab.material.dispose(); } catch (e) {} r.lab = null; }
      if (r.lab) { r.lab.material.opacity = clamp(1.4 - d / 22, 0, 1); r.lab.visible = r.lab.material.opacity > 0.02; }
    }
  }
  // ---------- followed side quests: up to three gold markers on the road ----------
  const qBeams = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(st.track(new THREE.CylinderGeometry(0.35, 0.6, 26, 10, 1, true)), new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.position.y = 13; m.visible = false; scene.add(m); qBeams.push({ m, lab: null, txt: "" });
  }
  function syncQuestBeams(hx, hz) {
    const L = (over && api.targets) ? api.targets() : [];
    qBeams.forEach((b, i) => {
      const q = L[i]; if (!q) { b.m.visible = false; if (b.lab) b.lab.visible = false; return; }
      const x = q.x * PX, z = q.y * PX, d = Math.hypot(x - hx, z - hz);
      b.m.position.set(x, 13, z); b.m.visible = d > 6; b.m.material.opacity = 0.16 * clamp((d - 6) / 20, 0, 1);
      if (q.lab !== b.txt) { b.txt = q.lab; if (b.lab) scene.remove(b.lab); b.lab = labelSprite(st, q.lab, "followed quest"); scene.add(b.lab); }
      b.lab.position.set(x, 4.8, z); b.lab.visible = d > 4;
    });
  }
  // ---------- bandit camps and holds (big overland): smoke you can see from far off, then tents, a fire and a stockade ----------
  const camps3 = [];
  let smokeMat = null;
  if (big && sp.P && sp.P.camps) {
    smokeMat = new THREE.SpriteMaterial({ map: st.track(radialTex("rgba(96,90,84,0.9)", "rgba(80,76,72,0)")), transparent: true, depthWrite: false, fog: false, opacity: 0.6 });
    sp.P.camps.forEach((cm) => camps3.push({ cm, x: (cm.x + 0.5) * T, z: (cm.y + 0.5) * T, grp: null, smoke: null, lab: null, fl: null, ph: rand() * 10 }));
  }
  const tentCol = [0xb8a682, 0x8a6a4a, 0x9a8a6a, 0x7a5a40], stakeM = kit.mat(0x4a3420), dirtM = kit.mat(0x4a3a2c), redM = kit.mat(0x8a2a22, { side: THREE.DoubleSide });
  // Four kinds of small hideout (a wood camp, a wreckers' yard, a ruin, a hunters' ring) and the big stockaded holds.
  function campBuild(c) {
    const grp = new THREE.Group(), own = [], M = new Merge(), B9 = new Batch(kit), { x, z } = c, bigC = !!c.cm.big, rr = rng("camp" + c.cm.x + "," + c.cm.y), kind = Math.floor(rr() * 4), cloth = art.mat("cloth"), thatch = art.mat("thatch"), hide = art.mat("plaster");
    grp.userData.hillBaked = 1; c.own = own;
    const TC = [0x8a7450, 0x6e5a40, 0x7a3a2c, 0x5a5a48], MP = (k, px, pz, sc, ry, py) => { if (mm && kit.g["m:" + k]) modelProp(B9, k, mm.solid, px, py || 0, pz, sc, ry || 0); };
    const post = (px, pz, h, w) => M.add("cyl", mBeam, px, h / 2, pz, w || 0.16, h, w || 0.16, 0, shade(0x5a4028, 0.8 + rr() * 0.4));
    // a hide shelter: a ridge pole on crossed stakes, two sagging skins, bedding inside
    const shelter = (px, pz, a, s9) => {
      const ca = Math.cos(a), sa = Math.sin(a), L = 2.5 * s9, w = 1.25 * s9, h = 1.75 * s9, at9 = (l, t) => [px + ca * l - sa * t, pz + sa * l + ca * t], tc = TC[Math.floor(rr() * 4)];
      for (const e of [-1, 1]) for (const k of [-1, 1]) { const q = at9(e * L / 2, k * 0.42); M.add("cyl", mBeam, q[0], h * 0.55, q[1], 0.1, h * 1.25, 0.1, -a, 0x5a4028, k * 0.42); }
      { const q = at9(0, 0); M.add("cyl", mBeam, q[0], h, q[1], 0.11, L + 0.6, 0.11, -a, 0x4a3420, 0, { rz: Math.PI / 2 }); }
      for (const k of [-1, 1]) { const q = at9(0, k * w * 0.52); M.add("box", hide, q[0], h * 0.52, q[1], L, 0.05, Math.hypot(w, h) * 1.02, -a, shade(tc, 0.85 + rr() * 0.3), k * Math.atan2(h, w)); const q2 = at9(L * 0.18, k * w * 0.55); M.add("box", hide, q2[0], h * 0.5 + 0.03, q2[1], L * 0.3, 0.04, w * 0.7, -a, TC[Math.floor(rr() * 4)], k * Math.atan2(h, w)); }
      { const q = at9(0.1, 0); M.box(cloth, q[0], 0.1, q[1], L * 0.75, 0.16, 0.8, -a, 0x6a5844); }
    };
    const fire = (px, pz, s9) => {
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; M.add("box", mStone, px + Math.cos(a) * 0.72 * s9, 0.12, pz + Math.sin(a) * 0.72 * s9, 0.32, 0.26, 0.26, -a, shade(P.stone, 0.7 + rr() * 0.4)); }
      for (let i = 0; i < 4; i++) M.add("cyl", mBeam, px, 0.2, pz, 0.13, 1.1, 0.13, i * 0.8, 0x2e1c10, 1.35);
      for (const k of [-1, 1]) for (const e of [-0.2, 0.2]) M.add("cyl", mBeam, px + k * 0.95, 0.7, pz + e, 0.07, 1.5, 0.07, 0, 0x5a4028, e * 1.6); M.add("cyl", mBeam, px, 1.36, pz, 0.07, 2.2, 0.07, 0, 0x5a4028, 0, { rz: Math.PI / 2 }); MP("cauldron", px, pz, 0.62, 0, 0.42);
      c.fl = new THREE.Mesh(kit.g.flame, kit.flame()); c.fl.position.set(px, 0.3, pz); c.fl.scale.setScalar(3); grp.add(c.fl);
      const glow = new THREE.Mesh(kit.g.pool || (kit.g.pool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: kit.glowTex, color: 0xff9a40, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(bigC ? 12 : 8); glow.position.set(px, 0.06, pz); glow.renderOrder = 2; grp.add(glow); c.glow = glow;
      const L9 = new Lamp(0xff8a3a, st.gfx === "high" ? 30 : 0, 15, 1.8); L9.position.set(px, 1.5, pz); if (st.gfx === "high") { grp.add(L9); c.li = L9; }
    };
    const loot = (px, pz, n) => { for (let i = 0; i < n; i++) { const a = rr() * 6.28, d = rr() * 1.3, k = ["crate", "barrel", "bags", "crate", "barrel"][Math.floor(rr() * 5)]; MP(k, px + Math.cos(a) * d, pz + Math.sin(a) * d, 0.6 + rr() * 0.12, rr() * 6); } };
    const stake = (px, pz, h) => { M.add("cyl", mBeam, px, h / 2 - 0.15, pz, 0.32, h, 0.32, rr() * 6, shade(0x6a4c30, 0.75 + rr() * 0.45)); M.add("cone", mBeam, px, h + 0.12, pz, 0.32, 0.55, 0.32, 0, 0xa8845a); };
    const deadFlag = (px, pz, h) => { post(px, pz, h, 0.13); M.box(mBeam, px + 0.45, h - 0.15, pz, 1.1, 0.07, 0.07, 0, 0x4a3420); const f = new THREE.Mesh(kit.g.box, redM); f.scale.set(0.95, 1.3, 0.04); f.position.set(px + 0.5, h - 0.85, pz); f.castShadow = true; grp.add(f); c.flag = f; MP("skull", px, pz, 0.34, 0, h); };
    fire(x, z, 1);
    if (!bigC) {
      const n = kind === 2 ? 2 : 3, a0 = rr() * 6; for (let i = 0; i < n; i++) { const a = a0 + i / n * 4.4, R = 3.4 + rr() * 0.6; shelter(x + Math.cos(a) * R, z + Math.sin(a) * R, a + Math.PI / 2 + (rr() - 0.5) * 0.5, 0.95 + rr() * 0.2); }
      for (let i = 0; i < 2; i++) { const a = a0 + 5 + i * 0.7; MP("woodlog", x + Math.cos(a) * 1.7, z + Math.sin(a) * 1.7, 1.5, -a + 1.57); } loot(x + Math.cos(a0 + 5.3) * 3.6, z + Math.sin(a0 + 5.3) * 3.6, 5);
      deadFlag(x + Math.cos(a0 - 0.5) * 2.6, z + Math.sin(a0 - 0.5) * 2.6, 4.2);
      if (kind === 1) { MP("cart", x + Math.cos(a0 + 4.9) * 4.6, z + Math.sin(a0 + 4.9) * 4.6, 2.2, a0); for (let i = 0; i < 7; i++) { const a = rr() * 6.28; M.add("box", mPlank, x + Math.cos(a) * (2 + rr() * 3), 0.06, z + Math.sin(a) * (2 + rr() * 3), 1.2, 0.05, 0.2, rr() * 6, 0x7a5a38); } }
      if (kind === 2) for (let i = 0; i < 5; i++) { const a = a0 + 3.4 + i * 0.42, h = 1.0 + rr() * 2.2; M.box(mStone, x + Math.cos(a) * 5, h / 2, z + Math.sin(a) * 5, 1.9, h, 0.6, -a + Math.PI / 2, shade(P.stone, 0.75 + rr() * 0.25)); }
      if (kind === 3) { const px = x + Math.cos(a0 + 4.8) * 3.6, pz = z + Math.sin(a0 + 4.8) * 3.6; post(px - 0.9, pz, 2.2); post(px + 0.9, pz, 2.2); M.box(mBeam, px, 2.1, pz, 2.1, 0.1, 0.1, 0, 0x5a4028); for (let i = 0; i < 3; i++) M.box(cloth, px - 0.6 + i * 0.6, 1.45, pz, 0.48, 1.1, 0.05, 0, [0x8a6a4a, 0x5a4030, 0xa88a64][i]); MP("beartrap", px + 2, pz + 1, 0.8, rr() * 6); }
      for (let i = 0; i < 7; i++) { const a = a0 + 0.4 + i * 0.86; if (rr() < 0.75) for (const k of [-1, 1]) M.add("cyl", mBeam, x + Math.cos(a) * 6.1, 0.55, z + Math.sin(a) * 6.1, 0.13, 1.7, 0.13, -a, 0x6a4c30, k * 0.75); } // sharpened stakes, crossed, facing out
    } else {
      // the stockade stands on the tiles that stop you; three gates, each with a beam of skulls over it
      for (let ty = c.cm.y - 8; ty <= c.cm.y + 8; ty++) for (let tx = c.cm.x - 8; tx <= c.cm.x + 8; tx++) if (at(tx, ty) === 5) for (const [i, j] of [[0.25, 0.25], [0.75, 0.3], [0.3, 0.75], [0.75, 0.75]]) stake((tx + i) * T, (ty + j) * T, 2.9 + rr() * 0.7);
      for (const a of [1.5708, -2.618, -0.5236]) { const R = 7 * T, s9 = 0.4; for (const k of [-1, 1]) { const px = x + Math.cos(a + k * s9) * R, pz = z + Math.sin(a + k * s9) * R; M.add("cyl", mBeam, px, 2.4, pz, 0.46, 4.8, 0.46, 0, 0x5a4028); MP("wtorch", px + Math.cos(a) * 0.6, pz + Math.sin(a) * 0.6, 0.42, 0); } const gx = x + Math.cos(a) * R * Math.cos(s9), gz = z + Math.sin(a) * R * Math.cos(s9); M.add("cyl", mBeam, gx, 4.3, gz, 0.34, R * 2 * Math.sin(s9) + 1.4, 0.34, -a + Math.PI / 2, 0x4a3420, 0, { rz: Math.PI / 2 }); for (let k = -1; k <= 1; k++) MP("skull", gx - Math.sin(a) * k * 1.3, gz + Math.cos(a) * k * 1.3, 0.42, -a + 1.57, 4.45); }
      // the chief's hall: a long thatched roof almost to the ground
      { const hx9 = x - 3.6, hz9 = z - 4.2; M.box(mPlank, hx9, 0.9, hz9, 6.2, 1.8, 3.2, 0, 0x6a4c30); M.add("prism", thatch, hx9, 1.45, hz9, 4.6, 2.6, 7.0, Math.PI / 2, 0x9a8250); M.box(mBeam, hx9, 4.02, hz9, 7.3, 0.18, 0.2, 0, 0x4a3420); M.box(mPlank, hx9 + 0.6, 0.85, hz9 + 1.63, 1.2, 1.7, 0.08, 0, 0x2a1a10); for (const k of [-1, 1]) for (const e of [-1, 1]) M.add("cyl", mBeam, hx9 + k * 3.55, 4.2, hz9 + e * 0.3, 0.12, 1.6, 0.12, 0, 0x4a3420, e * 0.6); MP("skull", hx9 + 0.6, hz9 + 1.75, 0.5, 0, 1.95); }
      // two watch platforms, roofed, with ladders
      for (const [lx, lz] of [[x + 5.6, z - 4.4], [x - 5.4, z + 4.8]]) { for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) M.add("cyl", mBeam, lx + i * 0.95, 2.9, lz + j * 0.95, 0.2, 5.8, 0.2, 0, 0x5a4028); M.box(mPlank, lx, 3.6, lz, 2.4, 0.16, 2.4, 0, 0x7a5a38); for (const e of [-1, 1]) { M.box(mPlank, lx + e * 1.1, 4.15, lz, 0.08, 0.8, 2.3, 0, 0x6a4c30); M.box(mPlank, lx, 4.15, lz + e * 1.1, 2.3, 0.8, 0.08, 0, 0x6a4c30); } M.add("cone", thatch, lx, 6.4, lz, 3.6, 1.5, 3.6, 0.78, 0x9a8250); for (let k = 0; k < 8; k++) M.box(mBeam, lx, 0.35 + k * 0.44, lz + 1.35 - k * 0.03, 0.6, 0.06, 0.06, 0, 0x7a5a38); for (const e of [-0.32, 0.32]) M.add("cyl", mBeam, lx + e, 1.8, lz + 1.25, 0.08, 3.7, 0.08, 0, 0x5a4028, -0.06); }
      shelter(x + 5.2, z + 2.6, 0.5, 1.15); shelter(x + 2.6, z + 5.4, 1.3, 1.1); shelter(x - 5.6, z + 0.6, 1.6, 1.1); deadFlag(x + 1.8, z - 2.2, 6.4); loot(x + 1.6, z - 5.2, 7); loot(x - 2.4, z + 5.0, 5); MP("chestgold", x - 0.2, z - 3.4, 1.0, 0.3); MP("coins", x + 0.7, z - 3.2, 0.6, 0); MP("cart", x + 4.4, z - 1.0, 2.1, 0.8);
      { const kx = x - 2.6, kz = z + 2.6; M.box(mPlank, kx, 0.08, kz, 1.7, 0.12, 1.5, 0, 0x5a4028); M.box(mPlank, kx, 1.95, kz, 1.8, 0.12, 1.6, 0, 0x5a4028); for (let k = 0; k < 6; k++) for (const e of [-1, 1]) M.box(mBeam, kx - 0.75 + k * 0.3, 1.0, kz + e * 0.7, 0.06, 1.8, 0.06, 0, 0x4a4a52); }
      for (const [i, j] of [[2.4, 1.2], [-1.9, 1.4], [0.4, 2.3]]) MP("woodlog", x + i, z + j, 1.6, Math.atan2(i, j));
    }
    M.build(grp, (q) => { own.push(q); return q; }); B9.build(grp); scene.add(grp); return grp;
  }
  function campDrop(c) { if (!c.grp) return; scene.remove(c.grp); try { c.glow.material.dispose(); (c.own || []).forEach((q) => q.dispose()); c.grp.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); } catch (e) {} c.grp = null; c.li = null; c.fl = null; c.flag = null; }
  function syncCamps(hx, hz) {
    for (const c of camps3) {
      const d = Math.hypot(c.x - hx, c.z - hz), live = !c.cm.done;
      // smoke over every live camp within a few hundred strides: the thing you walk toward
      if (live && d < 260 && !c.smoke) { c.smoke = []; for (let i = 0; i < 4; i++) { const s = new THREE.Sprite(smokeMat); s.scale.setScalar(4 + i * 3); s.position.set(c.x, 3 + i * 3.4, c.z); s.renderOrder = 3; scene.add(s); c.smoke.push(s); } }
      else if ((!live || d > 290) && c.smoke) { c.smoke.forEach((s) => scene.remove(s)); c.smoke = null; }
      if (d < 80 && !c.grp) c.grp = campBuild(c); else if (d > 100 && c.grp) campDrop(c);
      if (c.cm.big && d < 60 && !c.lab) { c.lab = labelSprite(st, c.cm.name, (c.cm.chief ? c.cm.chief + "'s hold" : "bandit hold") + " · Lv " + c.cm.lv); c.lab.scale.set(4.6, 1.15, 1); c.lab.position.set(c.x, 7.2, c.z); scene.add(c.lab); }
      else if (c.lab && (d > 70 || !live)) { scene.remove(c.lab); try { c.lab.material.map.dispose(); c.lab.material.dispose(); } catch (e) {} c.lab = null; }
      if (c.lab) { c.lab.material.opacity = clamp((60 - d) / 18, 0, 1) * clamp((d - 6) / 8, 0, 1); c.lab.visible = c.lab.material.opacity > 0.02; }
    }
  }
  function tickCamps(t) {
    for (const c of camps3) {
      if (c.smoke) c.smoke.forEach((s, i) => { s.position.x = c.x + Math.sin(t * 0.3 + c.ph + i) * (0.6 + i * 0.5); s.position.y = 3 + i * 3.4 + Math.sin(t * 0.5 + i) * 0.4; });
      if (c.fl) { const k = 0.85 + 0.15 * Math.sin(t * 11 + c.ph) * Math.sin(t * 7.3 + c.ph * 2); c.fl.scale.set(3, 3.4 * k, 3); c.glow.material.opacity = 0.38 + 0.1 * k; if (c.li) c.li.intensity = 30 * k; }
      if (c.flag) c.flag.rotation.y = Math.sin(t * 1.7 + c.ph) * 0.25;
    }
  }
  // ---------- wildlife (big overland, Medium/High): herds that graze, wander and bolt when you come close ----------
  const WILD = { ember: ["deer", "fox"], stone: ["stag", "wolf"], storm: ["deer", "cow"], light: ["stag", "deer"], frost: ["stag", "wolf", "fox"], spirit: ["deer", "stag"], shadow: ["wolf", "fox"], metal: ["wolf", "fox"] };
  const WH = { deer: 1.45, stag: 1.85, wolf: 0.95, fox: 0.55, cow: 1.5 }, WN = { deer: [3, 5], stag: [1, 3], wolf: [3, 4], fox: [1, 2], cow: [3, 6] }, WFLEE = { deer: 18, stag: 16, wolf: 12, fox: 14, cow: 7 };
  const WHP = { deer: 2, stag: 3, wolf: 3, fox: 1, cow: 4 }, WNAME = { deer: "deer", stag: "stag", wolf: "wolf", fox: "fox", cow: "wild cow" };
  const herds = [], wildP = {}; let wildOn = false, wildT = 0; window.__vhWild = herds;
  const wildNight = () => { let h = 12; try { h = api.tod(); } catch (e) {} return h >= 20 || h < 5; };
  if (big && kit.mm) { const ks = (WILD[info.realm] || ["deer", "cow"]).slice(); if (ks.indexOf("wolf") < 0) ks.push("wolf"); Promise.all(ks.map((k) => loadPack(k).then((p) => { if (p && p.gltf) wildP[k] = p; }, () => {}))).then(() => { wildOn = Object.keys(wildP).length > 0; }); }
  const wildMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }); st.track(wildMat); wildMat.userData.vhEnv = 1;
  const openTile = (x, z) => { const tx = Math.floor(x / T), ty = Math.floor(z / T); if (tx < 1 || ty < 1 || tx >= W - 1 || ty >= H - 1) return false; const q = g[ty][tx]; return q === 0 || q === 8 || q === 10 || q === 11; };
  function wildOne(k) {
    const P = wildP[k], o = skClone(P.gltf.scene); o.traverse((m) => { if (m.isMesh) { m.material = wildMat; m.castShadow = true; m.frustumCulled = false; } });
    o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o), h = bb.max.y - bb.min.y, sc = h > 0.01 ? WH[k] * (0.9 + Math.random() * 0.2) / h : 1;
    const g2 = new THREE.Group(); o.scale.multiplyScalar(sc); o.position.y = -bb.min.y * sc; g2.add(o);
    const mixer = new THREE.AnimationMixer(o), acts = {}; P.gltf.animations.forEach((c) => { acts[c.name] = mixer.clipAction(c); });
    const a0 = acts.Eating || acts.Idle; if (a0) { a0.play(); a0.time = Math.random() * 3; }
    if (acts.Death) { acts.Death.setLoop(THREE.LoopOnce, 1); acts.Death.clampWhenFinished = true; }
    return { g: g2, mixer, acts, cur: acts.Eating ? "Eating" : "Idle", k, vx: 0, vz: 0, t: Math.random() * 6, flee: 0, hp: WHP[k] || 2, bite: 0.8 };
  }
  function wildPlay(a, want) { if (want === a.cur || !a.acts[want]) return; a.acts[want].reset().fadeIn(0.3).play(); if (a.acts[a.cur]) a.acts[a.cur].fadeOut(0.3); a.cur = want; }
  // hunting (13 Nov): your sword or your bow can bring an animal down; walk up and butcher it for meat and hides.
  // At night wolves hunt you back, and a wolf you've hurt comes for you any time of day.
  window.__vh3dHunt = (how, fx, fz) => {
    if (!wildOn || ctlGone()) return null; const hx = A.p.x * PX, hz = A.p.y * PX, L = Math.hypot(fx, fz) || 1; fx /= L; fz /= L;
    let best = null, bd = 1e9;
    for (const h of herds) for (const a of h.a) {
      if (a.dead) continue; const p = a.g.position, dx = p.x - hx, dz = p.z - hz, d = Math.hypot(dx, dz), dot = (dx * fx + dz * fz) / (d || 1);
      const ok = how === "shot" ? d < 38 && dot > 0.88 : d < 3 && (d < 1.4 || dot > 0.2); if (ok && d < bd) { bd = d; best = { a, h, d }; }
    }
    if (!best) return null; const a = best.a;
    if (how === "shot" && Math.random() > Math.max(0.3, 0.97 - best.d / 55 - (a.flee > 0 ? 0.15 : 0))) { a.flee = 5; return { miss: 1, k: a.k }; }
    a.hp -= how === "shot" ? 2 : 1; a.jolt9 = 0.35; spark(a.g.position.x, 0.9, a.g.position.z, 0xd04a3a); try { api.sfx("hit"); } catch (e) {}
    if (a.k === "wolf") a.angry = 1;
    if (a.hp <= 0) {
      a.dead = 1; a.deadT = 0; wildPlay(a, "Death"); for (const o of best.h.a) if (o !== a && o.k !== "wolf") o.flee = 6;
      try { api.hunt({ ev: "kill", k: a.k, n: WNAME[a.k] }); } catch (e) {} return { kill: 1, k: a.k };
    }
    if (a.k !== "wolf") for (const o of best.h.a) if (o.k !== "wolf") o.flee = 6;
    return { hit: 1, k: a.k };
  };
  function wildCarcass(hx, hz) { let best = null, bd = 3.2; for (const h of herds) for (const a of h.a) { if (!a.dead || a.cut) continue; const d = Math.hypot(a.g.position.x - hx, a.g.position.z - hz); if (d < bd) { bd = d; best = a; } } return best; }
  function wildButcher(a) { if (!a || a.cut) return; a.cut = 1; a.deadT = 999; scene.remove(a.g); a.mixer.stopAllAction(); try { api.hunt({ ev: "butcher", k: a.k, n: WNAME[a.k] }); } catch (e) {} }
  function wildSpawn(hx, hz) {
    const ks = Object.keys(wildP); if (!ks.length) return;
    for (let tries = 0; tries < 12; tries++) {
      // most herds turn up ahead of you, close enough to see (30–70 m), so the country feels alive
      const f = A.p.face || { x: 0, y: 1 }, fa = Math.atan2(f.y, f.x), ang = Math.random() < 0.7 ? fa + (Math.random() - 0.5) * 1.6 : Math.random() * Math.PI * 2, d = 30 + Math.random() * 40, x = hx + Math.cos(ang) * d, z = hz + Math.sin(ang) * d;
      if (!openTile(x, z) || herds.some((h) => Math.hypot(h.x - x, h.z - z) < 28)) continue;
      const day = ks.filter((q) => q !== "wolf" || (WILD[info.realm] || []).indexOf("wolf") >= 0), night = wildNight() && wildP.wolf && Math.random() < 0.6;
      const k = night ? "wolf" : day.length ? day[Math.floor(Math.random() * day.length)] : ks[0], [n0, n1] = WN[k], n = n0 + Math.floor(Math.random() * (n1 - n0 + 1)), h = { k, x, z, a: [] };
      for (let i = 0; i < n; i++) { const an = wildOne(k), px = x + (Math.random() - 0.5) * 6, pz = z + (Math.random() - 0.5) * 6; an.g.position.set(openTile(px, pz) ? px : x, 0, openTile(px, pz) ? pz : z); an.g.rotation.y = Math.random() * 6.28; scene.add(an.g); h.a.push(an); }
      herds.push(h); return;
    }
  }
  function syncWild(dt, hx, hz, spawn) {
    if (spawn) {
      for (const h of herds) for (let j = h.a.length - 1; j >= 0; j--) { const a = h.a[j]; if (a.dead && (a.cut || a.deadT > 120)) { if (!a.cut) { scene.remove(a.g); a.mixer.stopAllAction(); } h.a.splice(j, 1); } }
      for (let i = herds.length - 1; i >= 0; i--) { const h = herds[i]; if (!h.a.length || Math.hypot(h.x - hx, h.z - hz) > 140) { h.a.forEach((a) => { scene.remove(a.g); a.mixer.stopAllAction(); }); herds.splice(i, 1); } }
      if (herds.length < 8) wildSpawn(hx, hz); if (herds.length < 3) wildSpawn(hx, hz);
    }
    const night = wildNight(), busy = api.inDlg() || api.sheetOpen();
    for (const h of herds) {
      if (!h.a.length) continue; let cx = 0, cz = 0; for (const a of h.a) { cx += a.g.position.x; cz += a.g.position.z; } h.x = cx / h.a.length; h.z = cz / h.a.length;
      for (const a of h.a) {
        const p = a.g.position, dh = Math.hypot(p.x - hx, p.z - hz);
        if (a.dead) { a.deadT += dt; if (dh < 90 && a.deadT < 4) a.mixer.update(dt); continue; }
        const hunt = a.k === "wolf" && (night || a.angry) && dh < 45 && !busy;
        if (!hunt && dh < WFLEE[a.k]) a.flee = 4 + Math.random() * 2;
        let sp = 0;
        if (hunt) {
          a.flee = 0; const ux = (hx - p.x) / (dh || 1), uz = (hz - p.z) / (dh || 1); a.vx = ux; a.vz = uz;
          if (dh > 1.6) { sp = dh > 8 ? 8 : 4.5; wildPlay(a, "Gallop"); a.bite = Math.min(a.bite, 0.6); }
          else { wildPlay(a, "Attack"); a.bite -= dt; if (a.bite <= 0) { a.bite = 1.2 + Math.random() * 0.5; try { api.bite(1); } catch (e) {} } const want = Math.atan2(ux, uz); let dr = want - a.g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); a.g.rotation.y += dr * Math.min(1, dt * 8); }
          if (!a.howl && dh < 40) { a.howl = 1; try { api.hunt({ ev: "wolves", n: night }); } catch (e) {} }
        }
        else if (a.flee > 0) { a.flee -= dt; const ux = (p.x - hx) / (dh || 1), uz = (p.z - hz) / (dh || 1); a.vx = ux; a.vz = uz; sp = a.k === "cow" ? 2.6 : 8.5; wildPlay(a, sp > 3 ? "Gallop" : "Walk"); }
        else { a.t -= dt; if (a.t <= 0) { a.t = 3 + Math.random() * 6; if (Math.random() < 0.45) { const an = Math.random() * 6.28, back = Math.hypot(h.x - p.x, h.z - p.z) > 6; a.vx = back ? (h.x - p.x) : Math.cos(an); a.vz = back ? (h.z - p.z) : Math.sin(an); const L = Math.hypot(a.vx, a.vz) || 1; a.vx /= L; a.vz /= L; a.walk = 1; } else a.walk = 0; }
          if (a.walk) { sp = 1.1; wildPlay(a, "Walk"); } else if (a.cur === "Walk" || a.cur === "Gallop") wildPlay(a, a.acts.Eating && Math.random() < 0.6 ? "Eating" : "Idle"); }
        if (sp > 0) { const nx = p.x + a.vx * sp * dt, nz = p.z + a.vz * sp * dt; if (openTile(nx, nz)) { p.x = nx; p.z = nz; } else { const ox = a.vx; a.vx = -a.vz; a.vz = ox; a.t = 0; } const want = Math.atan2(a.vx, a.vz); let dr = want - a.g.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); a.g.rotation.y += dr * Math.min(1, dt * 6); }
        if (dh < 90) a.mixer.update(dt * (a.cur === "Walk" ? 0.9 : 1)); if (a.jolt9 > 0) { a.jolt9 -= dt; a.g.rotation.z = a.jolt9 > 0 ? Math.sin(a.jolt9 * 70) * a.jolt9 * 0.5 : 0; }
      }
    }
  }
  // ---------- the Void and the Realm gates (big overland): seen from far off, so you can walk to them ----------
  const farMarks = [];
  if (big) {
    const domeG = st.track(new THREE.SphereGeometry(1, 28, 18)), beamG = st.track(new THREE.CylinderGeometry(0.6, 1.4, 60, 12, 1, true));
    for (const q of (sp.SP || [])) {
      if (!q.vh) continue; const x = (q.cx + 0.5) * T, z = (q.cy + 0.5) * T;
      const dm = new THREE.Mesh(domeG, new THREE.MeshBasicMaterial({ color: 0x5a2aa0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, fog: false })); dm.scale.set(30, 18, 30); dm.position.set(x, 0, z); dm.renderOrder = 4; scene.add(dm);
      const pl = pool(kit, scene, x, z, 0x8a5ae0, 70, 0.45);
      const lb = labelSprite(st, q.s.name, "held by the Void"); lb.scale.set(6, 1.5, 1); lb.position.set(x, 20, z); scene.add(lb);
      farMarks.push({ m: dm, lb, pl, x, z, void: 1 });
    }
    for (const z0 of (sp.portals || [])) {
      const x = (z0.x + 0.5) * T, z = (z0.y + 0.5) * T, bm = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({ color: 0x7ae0ff, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
      bm.position.set(x, 30, z); scene.add(bm); farMarks.push({ m: bm, x, z, gate: 1 });
    }
  }
  function tickFar(t, hx, hz) { for (const f of farMarks) { const d = Math.hypot(f.x - hx, f.z - hz); if (f.void) { f.m.material.opacity = 0.16 + 0.05 * Math.sin(t * 0.8 + f.x); f.m.rotation.y = t * 0.05; f.lb.visible = d > 25; } else { f.m.visible = d > 12; f.m.material.opacity = 0.12 + 0.05 * Math.sin(t * 2); } } }
  // ---------- people: NPCs, chests, gates and cells ----------
  const markTex = [null, markerTex("!", "#ffd84a"), markerTex("?", "#9fd8ff"), cupTex("#ffd84a"), cupTex("#c07bff")]; // 3: a tournament is on; 4: with a purple prize
  function cupTex(col) {
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
    const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, col + "aa"); gr.addColorStop(1, col + "00"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    x.translate(10, 10); x.scale(4.5, 4.5); x.lineCap = x.lineJoin = "round"; const body = new Path2D("M6 3h12v6a6 6 0 0 1-12 0z M10.8 14h2.4v4h-2.400z M7.500 18h9v3h-9z"), ears = new Path2D("M6 5H3c0 4 1.500 5 3.500 5.500 M18 5h3c0 4-1.500 5-3.500 5.500");
    x.strokeStyle = "#1a1209"; x.lineWidth = 4; x.stroke(ears); x.stroke(body); x.strokeStyle = col; x.lineWidth = 1.7; x.stroke(ears); x.fillStyle = col; x.fill(body);
    const t = st.track(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  function markerTex(ch, col) {
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d");
    const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, col + "aa"); gr.addColorStop(1, col + "00"); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    x.font = "900 96px Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineWidth = 10; x.strokeStyle = "#1a1209"; x.strokeText(ch, 64, 70); x.fillStyle = col; x.fillText(ch, 64, 70);
    const t = st.track(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  // your own camp (survival): a tent, a fire and a warm ring of light
  function myCamp(x, z) {
    const grp = new THREE.Group(), add = (geo, mat, px, py, pz, sc, ry) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.scale.setScalar(sc); m.rotation.y = ry || 0; m.castShadow = true; grp.add(m); return m; };
    if (kit.mm && kit.g["m:tent"]) add(kit.g["m:tent"], kit.mm.solid, x - 1.6, 0, z - 1.2, 2.6, 0.6); else { const t = add(kit.g.cone, kit.mat(0xb8a682), x - 1.6, 1.05, z - 1.2, 1, 0); t.scale.set(2.2, 2.1, 2.2); }
    if (kit.mm && kit.g["m:campfire"]) add(kit.g["m:campfire"], kit.mm.solid, x, 0, z, 1.4, 0); if (kit.mm && kit.g["m:woodlog"]) add(kit.g["m:woodlog"], kit.mm.solid, x + 1.3, 0, z + 0.7, 1.2, 0.5);
    const f = new THREE.Mesh(kit.g.flame, kit.flame()); f.position.set(x, 0.35, z); f.scale.setScalar(3); grp.add(f);
    const gl = new THREE.Mesh(kit.g.pool || (kit.g.pool = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: kit.glowTex, color: 0xff9a40, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }));
    gl.scale.setScalar(6); gl.position.set(x, 0.06, z); grp.add(gl); scene.add(grp);
    fires.push({ tick(t) { const k = 0.85 + 0.15 * Math.sin(t * 11 + x) * Math.sin(t * 7.3 + z); f.scale.set(3, 3.4 * k, 3); gl.material.opacity = 0.38 + 0.1 * k; } });
    return grp;
  }
  // siege ground outside a town that has shut you out: a camp, a stack of ladders, a ram on its frame and your banner
  function siegeGround(x, z) {
    const grp = myCamp(x, z), wood = kit.mat(0x6a4a2a), dark = kit.mat(0x3a2a1a), add = (mat, px, py, pz, sx, sy, sz, ry) => { const m = new THREE.Mesh(kit.g.box, mat); m.position.set(px, py, pz); m.scale.set(sx, sy, sz); m.rotation.y = ry || 0; m.castShadow = true; grp.add(m); return m; };
    // ladders, leaning in a stack
    for (let i = 0; i < 3; i++) { const lx = x + 2.4 + i * 0.5, lz = z - 1.6; [-0.28, 0.28].forEach((o) => { const r = add(wood, lx + o, 1.5, lz, 0.08, 3.2, 0.08); r.rotation.z = -0.35; }); for (let k = 0; k < 6; k++) { const r = add(wood, lx - 0.42 + k * 0.17, 0.35 + k * 0.48, lz, 0.6, 0.06, 0.06); r.rotation.z = -0.35; } }
    // the ram: a log slung in a roofed frame on wheels
    const rx = x - 2.6, rz = z + 2.2; add(dark, rx, 0.9, rz, 0.32, 0.32, 3.4, 0); add(wood, rx, 2.0, rz, 1.5, 0.12, 3.0, 0);
    [[-0.7, -1.3], [0.7, -1.3], [-0.7, 1.3], [0.7, 1.3]].forEach(([a, b]) => { add(wood, rx + a, 1.0, rz + b, 0.12, 2.0, 0.12, 0); const w = new THREE.Mesh(kit.g.cyl || kit.g.box, dark); w.position.set(rx + a * 1.15, 0.35, rz + b); w.scale.set(0.7, 0.14, 0.7); w.rotation.z = Math.PI / 2; grp.add(w); });
    // a banner on a pole
    add(wood, x + 1.2, 2.2, z + 2.4, 0.08, 4.4, 0.08); const fl = add(kit.mat(0x2f6fa8), x + 1.7, 3.8, z + 2.4, 1.0, 0.7, 0.04); fl.userData.flag = 1;
    return grp;
  }
  const npcs = [];
  window.__vh3dDropCamps = () => { for (let i = npcs.length - 1; i >= 0; i--) { const o = npcs[i]; if (!o.n.mycamp) continue; if (o.obj) scene.remove(o.obj); if (o.mark) scene.remove(o.mark); npcs.splice(i, 1); } };
  window.__vh3dAddNpc = (n) => { if (ctlGone()) return; const o = { n, x: n.px * PX, z: n.py * PX, obj: null, mark: null, mk: -1, label: null }; npcObj(o); npcs.push(o); };
  // one outfit per job, the same in every town of every Realm
  const SK9 = [0xd8b090, 0xb88a68, 0x8a5a3a, 0xc89a78, 0x6a4630], HR9 = [0x2a1a10, 0x4a2e18, 0x7a4a24, 0x8a8078, 0x14100e], pk = (a, h) => a[(h >>> 3) % a.length];
  const jobOf = (n) => { const t9 = TRADE(n); if (t9) return t9; const k = String(n.id || "") + " " + String(n.name || ""); return /surgeon|healer|herbal|apothec|midwife|bonesetter/i.test(k) ? "healer" : /guard|captain|sergeant|warden|marshal|castellan|gatekeep|sentry|knight/i.test(k) ? "guard" : /archiv|scribe|copyist|clerk|ledger|scholar|lamplight/i.test(k) ? "scribe" : /baker|cook|miller/i.test(k) ? "baker" : ""; };
  const RL9 = realmLook(info.realm), GC = (RL9 && RL9.cloth) || P.accent;
  const JOB = {
    smith: (f, h) => ({ base: f ? "woman" : "man", cloth: 0x4a4440, cloth2: 0x2e2a28, hood: 0x7a2e1c, legs: 0x2a2420, boots: 0x1a1410, leather: 0x3a2416, skin: pk(SK9, h), hair: pk(HR9, h), apron: 0x7a4a26, hat: "flat", hatc: 0x8a3420, weapon: "hammer", scale: 1.04 }),
    seller: (f, h) => ({ base: f ? "woman" : "man", cloth: 0x2f6a3a, cloth2: 0x1f4a28, hood: 0x2f6a3a, legs: 0x5a4a34, boots: 0x3a2818, leather: 0x6a4a2a, skin: pk(SK9, h), hair: pk(HR9, h), apron: 0xe8dcb8, hat: "straw", weapon: null, scale: 0.98 }),
    inn: (f, h) => ({ base: f ? "woman" : "man", cloth: 0x8a5a1c, cloth2: 0x5a3a14, hood: 0x8a5a1c, legs: 0x3a2e24, skin: pk(SK9, h), hair: pk(HR9, h), apron: 0xf0ead8, weapon: null, scale: 1.0 }),
    baker: (f, h) => ({ base: f ? "woman" : "man", cloth: 0xd8ccb0, cloth2: 0xa89a7c, hood: 0xf0ead8, legs: 0x5a4c3a, skin: pk(SK9, h), hair: pk(HR9, h), apron: 0xf6f0e0, hat: "flat", hatc: 0xf6f0e0, weapon: null, scale: 0.98 }),
    healer: (f, h) => ({ base: "woman", cloth: 0xc8d4cc, cloth2: 0x4a7a78, hood: 0x4a7a78, legs: 0x3a4a48, skin: pk(SK9, h), hair: pk(HR9, h), weapon: null, scale: 0.97 }),
    scribe: (f, h) => ({ base: f ? "woman" : "man", cloth: 0x4a5878, cloth2: 0x2e3850, hood: 0x3a4664, legs: 0x2a3040, skin: pk(SK9, h), hair: pk(HR9, h), lantern: 0xffe0a8, weapon: null, scale: 0.97 }),
    guard: (f, h) => ({ base: "soldier", cloth: GC, cloth2: shade(GC, 0.6).getHex(), metal: (RL9 && RL9.metal) || 0x8a8e94, dark: 0x4a4e54, leather: 0x4a3424, legs: 0x3a3028, skin: pk(SK9, h), hair: pk(HR9, h), helm: "cap", weapon: "spear", scale: 1.03 })
  };
  // ---------- town life: people with a post work at it; the rest stroll, stop, look about and go home ----------
  const WALK = { 0: 1, 1: 1, 8: 1, 9: 1, 10: 1, 11: 1 };
  const openAt = (x, z) => { const tx = Math.floor(x / T), tz = Math.floor(z / T); return tx > 0 && tz > 0 && tx < W - 1 && tz < H - 1 && !!WALK[g[tz][tx]] && !propT[tz * W + tx]; };
  const lineOpen = (x0, z0, x1, z1) => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.45); for (let i = 1; i <= n; i++) if (!openAt(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) return false; return true; };
  const roams = (o) => !cave && !sp.room9 && !o.n.cell && !o.n.small9 && o.fig && (A.sp.safe || o.n.town);
  // walking folk keep going: round you, round each other and round the furniture (they used to stop dead in front of you until you moved)
  const stv = { x: 0, z: 0 }, lookFor = (x, z) => openAt(x, z) && !hard.hit(x, z, 0.24);
  function steer(o, ux, uz, step) {
    const hx = A.p.x * PX, hz = A.p.y * PX; let sx = 0, sz = 0;
    const off = (ax, az, R9, k) => { const dx = ax - o.x, dz = az - o.z, d = Math.hypot(dx, dz); if (d > R9 || d < 0.01 || (dx * ux + dz * uz) / d < -0.15) return; const lat = dz * ux - dx * uz; if (!o.sd9 || Math.abs(lat) > 0.3) o.sd9 = lat > 0 ? -1 : 1; const w = (1 - d / R9) * k; sx += -uz * o.sd9 * w; sz += ux * o.sd9 * w; if (d < 0.75) { sx -= dx / d * 1.6; sz -= dz / d * 1.6; } };
    off(hx, hz, 2.6, 2.4); if (Math.abs(o.x - hx) < 24 && Math.abs(o.z - hz) < 24) for (const c of crowd) if (c !== o && Math.abs(c.x - o.x) < 1 && Math.abs(c.z - o.z) < 1) off(c.x, c.z, 1, 1.1);
    let vx = ux + sx, vz = uz + sz; const L = Math.hypot(vx, vz) || 1; vx /= L; vz /= L;
    for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.75, -1.75]) { const g = a * (o.sd9 || 1), c = Math.cos(g), s = Math.sin(g), x = vx * c - vz * s, z = vx * s + vz * c; if (lookFor(o.x + x * 0.42, o.z + z * 0.42) || (a === 0 && !lookFor(o.x, o.z))) { stv.x = x; stv.z = z; o.x += x * step; o.z += z * step; return true; } } return false;
  }
  function npcLife(o, dt, t, d, busy) {
    const n = o.n, w = o.w9 || (o.w9 = { hx: n.hx9 * PX, hz: n.hy9 * PX, t: 1 + Math.random() * 5, tx: 0, tz: 0, go: false, mv: 0, atk: 0, face: Math.random() * 6.28, job: jobOf(n) });
    if (minds && !busy && d < 7 && d > 1.4 && t > (w.hi || 0) && o.fig.userData.ch) { const fe = minds.feel(), C9 = o.fig.userData.ch; w.hi = t + 12; if (fe.like - fe.wanted * 1.5 > 10 - (hashStr(String(n.id || n.name || "")) % 30) && C9.lock <= 0) { C9.set("cheer", 0.25, { restart: true, once: true }); C9.lock = 1.9; w.hi = t + 60 + Math.random() * 40; w.face = Math.atan2(A.p.x * PX - o.x, A.p.y * PX - o.z); w.go = false; w.t = 2; } }
    const still = busy || (d < 3.6 && (!w.go || o.mk > 0)), post = w.job === "smith" || w.job === "seller" || w.job === "inn"; w.atk = Math.max(0, w.atk - dt * 1.6); w.t -= dt;
    if (still) { w.go = false; w.t = Math.max(w.t, 1.5); }
    else if (w.job === "smith") { w.face = w.at9 ? Math.PI * 0.42 : -2.2; if (w.t <= 0) { w.t = w.at9 ? 1.15 : 2.4; if (w.at9) { w.atk = 1; if (SND) SND.at("anvil", o.x, o.z, 0.6, { wait: 0.16 }); } w.n9 = (w.n9 || 0) + 1; if (w.n9 > 7) { w.n9 = 0; w.at9 = !w.at9; } } }
    else if (w.job === "seller") { if (w.t <= 0) { w.t = 3 + Math.random() * 4; w.face = (Math.random() - 0.5) * 1.9; } }
    else if (!w.go && w.t <= 0) {
      const R = o.mk > 0 ? 4 : post || w.job ? 2.2 : 9; for (let k = 0; k < 6; k++) { const a = Math.random() * 6.283, r9 = 1.5 + Math.random() * R, x = w.hx + Math.cos(a) * r9, z = w.hz + Math.sin(a) * r9; if (Math.hypot(x - o.x, z - o.z) > 1.2 && lineOpen(o.x, o.z, x, z)) { w.tx = x; w.tz = z; w.go = true; break; } } w.t = 2 + Math.random() * 6; if (!w.go) w.face += (Math.random() - 0.5) * 2; }
    let mv = 0;
    if (w.go) { const dx = w.tx - o.x, dz = w.tz - o.z, L9 = Math.hypot(dx, dz); if (L9 < 0.15) { w.go = false; w.t = 2.5 + Math.random() * 7; } else { const sp9 = Math.min(L9, 1.15 * dt), x9 = o.x, z9 = o.z; if (steer(o, dx / L9, dz / L9, sp9)) { w.face = Math.atan2(stv.x, stv.z); mv = 0.6; w.st9 = Math.hypot(w.tx - o.x, w.tz - o.z) < L9 - sp9 * 0.2 ? 0 : (w.st9 || 0) + dt; if (w.st9 > 1.6) { w.st9 = 0; w.go = false; w.t = 0.6; } } else { o.x = x9; o.z = z9; w.go = false; w.t = 1; } } }
    w.mv = lerp(w.mv, mv, 1 - Math.exp(-dt * 8));
    n.px = o.x / PX; n.py = o.z / PX; n.x = Math.floor(n.px / 16); n.y = Math.floor(n.py / 16); o.fig.position.x = o.x; o.fig.position.z = o.z;
    if (d >= 5 || !still) o.fig.rotation.y = angLerp(o.fig.rotation.y, w.face, 1 - Math.exp(-dt * 5));
    return w;
  }
  // the crowd: people with somewhere to be, following the streets round you. They are picked up again up ahead as you leave
  // them behind, so a city of three hundred houses feels lived in without ever drawing more than a few dozen people
  const homesOf = (tw) => { if (!tw.homes9) { tw.homes9 = []; for (const q of hcells.values()) for (const h of q.hs) if (h.tw === tw) { const z = h.z + h.d / 2 + 0.75; if (openAt(h.x, z)) tw.homes9.push({ x: h.x, z }); } } return tw.homes9; };
  const yardsOf = (tw) => { if (!tw.yards9) { tw.yards9 = []; const J = (window.VHTOWNS && window.VHTOWNS.JOBS) || {}; for (const o of npcs) { const n = o.n; if (!n.job || !/farmer|woodcutter|miner/.test(n.job)) continue; const x = o.x, z = o.z, tx = x / T, tz = z / T; if (tx < tw.ox - 6 || tz < tw.oy - 6 || tx > tw.ox + tw.w + 6 || tz > tw.oy + tw.h + 6) continue; const F = J[n.job] && J[n.job].f, k = F && (F.row || F.tree || F.rock), bx = Math.floor(tx) * T, bz = Math.floor(tz) * T; tw.yards9.push({ x, z, job: n.job, fx: k ? bx + k[0] * T : x, fz: k ? bz + k[1] * T : z - 2 }); }
      tw.yards9.sort((a, b) => (a.job === "farmer" ? 0 : 1) - (b.job === "farmer" ? 0 : 1)); } return tw.yards9; };
  let clk9 = 0, dgT = 0; const foes9 = [], minds = cave ? null : makeMinds({ W, H, T, now: () => clk9, track: (x) => st.track(x), tile: (tx, tz) => (tx < 1 || tz < 1 || tx >= W - 1 || tz >= H - 1 || propT[tz * W + tx] || !WALK[g[tz][tx]] ? 0 : g[tz][tx] === 1 || g[tz][tx] === 9 ? 2 : 1), line: lineOpen, doors: homesOf, yards: yardsOf, all: () => crowd, tod: () => { try { return api.tod(); } catch (e) { return 12; } }, feel: (sid) => (api.feel ? api.feel(sid) : null), hero: () => ({ v: hspd9 }),
    danger: (x, z) => { const hx = A.p.x * PX, hz = A.p.y * PX, d = Math.hypot(x - hx, z - hz); if (d < 14 && (A.p.atk > 0 || striking9 > 0)) return 1; if (d < 5 && hspd9 > 8) return 0.5; for (const e of foes9) if (Math.hypot(e[0] - x, e[1] - z) < 15) return 1; return 0; } }); let hspd9 = 0, striking9 = 0;
  const crowd = [], CROWDN = cave ? 0 : st.gfx === "low" ? 8 : st.gfx === "medium" ? 18 : st.coarse ? 24 : 34; let crowdT = 0;
  function crowdLook(i, tw) {
    const h = hashStr("c" + i + (info.realm || "")), f = h % 100 < 48; if (tw.type !== "village" && i % 9 === 4) return JOB.guard(false, h); if (i % 13 === 6) return JOB.baker(f, h);
    const base9 = RL9 ? [RL9.cloth, RL9.cloth2, 0x6a5a44, 0x5a4a3a, 0x7a6a50, 0x4a5248, 0x6a4a40] : P.cloth, c1 = mix(pk(base9, h), 0x6a5e50, 0.25).getHex(); return { base: f ? "woman" : "man", cloth: c1, cloth2: shade(c1, 0.62).getHex(), hood: shade(c1, 0.8).getHex(), legs: [0x3a2e24, 0x2e2a28, 0x4a3c2c][h % 3], skin: pk(SK9, h >> 2), hair: pk(HR9, h >> 5), hat: !f && h % 5 === 0 ? "flat" : null, hatc: shade(c1, 0.7).getHex(), scale: i % 11 === 3 ? 0.7 : 0.93 + (h % 12) / 100 }; }
  const streetT = (tx, tz) => { const q = at(tx, tz); return (q === 1 || q === 9) && !propT[tz * W + tx]; };
  function crowdSpot(tw, hx, hz, far) {
    for (let k = 0; k < 40; k++) { const a = Math.random() * 6.283, d = (far ? 26 : 5) + Math.random() * (far ? 26 : 44), tx = Math.floor((hx + Math.cos(a) * d) / T), tz = Math.floor((hz + Math.sin(a) * d) / T); if (tx > tw.ox + 1 && tz > tw.oy + 1 && tx < tw.ox + tw.w - 2 && tz < tw.oy + tw.h - 2 && streetT(tx, tz)) return [tx, tz]; } return null; }
  function crowdTurn(c) { // straight on more often than not; a turn at a crossing; back only from a dead end
    const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], opt = []; for (let k = 0; k < 4; k++) { const n9 = [c.tx + D[k][0], c.tz + D[k][1]]; if (!streetT(n9[0], n9[1])) continue; const back = (k + 2) % 4 === c.dir; opt.push([k, back ? 0.02 : k === c.dir ? 6 : 0.55]); }
    if (!opt.length) return false; let s9 = 0; for (const q of opt) s9 += q[1]; let v = Math.random() * s9; for (const q of opt) { v -= q[1]; if (v <= 0) { c.dir = q[0]; break; } } c.tx += D[c.dir][0]; c.tz += D[c.dir][1]; return true; }
  function tickCrowd(dt, t, hx, hz) {
    clk9 = t; if (tickCrowd.x !== undefined) hspd9 = lerp(hspd9, Math.min(20, Math.hypot(hx - tickCrowd.x, hz - tickCrowd.z) / Math.max(dt, 0.005)), 0.1); tickCrowd.x = hx; tickCrowd.z = hz; striking9 = A.p.atk > 0 ? 3 : Math.max(0, striking9 - dt); dgT -= dt; if (dgT <= 0) { dgT = 0.4; foes9.length = 0; for (const e of A.en) if (!e.dead && !e.gone && !e.yield && e.aggro) { const x = e.x * PX, z = e.y * PX; if (Math.abs(x - hx) < 50 && Math.abs(z - hz) < 50) foes9.push([x, z]); } } if (minds && crowd.length) minds.frame(dt, crowd[0].tw.sid);
    crowdT -= dt; if (crowdT <= 0) {
      crowdT = 0.35; let tw = null, bd = 30; for (const q of TOWNS) { const d = Math.max(q.ox * T - hx, hx - (q.ox + q.w) * T, q.oy * T - hz, hz - (q.oy + q.h) * T); if (d < bd) { bd = d; tw = q; } }
      let night = 0; try { const h9 = api.tod(); night = h9 >= 21 || h9 < 5 ? 1 : 0; } catch (e) {}
      const want = tw ? Math.round(CROWDN * (tw.type === "village" ? 0.45 : 1) * (night ? 0.3 : 1) * (0.6 + 0.8 * (api.prosper ? api.prosper(tw.sid) : 50) / 100)) : 0;
      for (let i = crowd.length - 1; i >= 0; i--) { const c = crowd[i], d = Math.hypot(c.x - hx, c.z - hz); if (!tw || c.tw !== tw || crowd.length > want && d > 30) { scene.remove(c.f); crowd.splice(i, 1); } else if (d > 58) { const q = crowdSpot(tw, hx, hz, true); if (q && c.m !== undefined) { c.way = null; c.why = ""; c.in = 0; c.home = null; c.spot = null; c.f.visible = true; if (minds) minds.hold(c, null); } if (q) { c.tx = q[0]; c.tz = q[1]; c.x = (q[0] + 0.5) * T; c.z = (q[1] + 0.5) * T; if (minds) minds.place(c, hx, hz, false, crowd); } } }
      if (tw) for (let k = 0; k < (crowd.first ? 1 : 12) && crowd.length < want; k++) { const q = crowdSpot(tw, hx, hz, !!crowd.first); if (!q) break; const i = crowd.length, ch = crowdLook(i, tw), f = figure(kit, { ch, cloth: ch.cloth, cloth2: ch.cloth2, skin: ch.skin }); scene.add(f); crowd.push({ i: (crowd.n9 = (crowd.n9 || 0) + 1), f, tw, tx: q[0], tz: q[1], x: (q[0] + 0.5) * T, z: (q[1] + 0.5) * T, dir: Math.floor(Math.random() * 4), off: (Math.random() - 0.5) * 0.8, v: 0.95 + Math.random() * 0.55, wait: Math.random() < 0.25 ? Math.random() * 8 : 0, mv: 0, yaw: Math.random() * 6 }); if (minds) minds.place(crowd[crowd.length - 1], hx, hz, !crowd.first, crowd); }
      crowd.first = 1;
    }
    for (const c of crowd) {
      const gx = (c.tx + 0.5) * T + (c.dir % 2 ? c.off : 0), gz = (c.tz + 0.5) * T + (c.dir % 2 ? 0 : c.off), dx = gx - c.x, dz = gz - c.z, L9 = Math.hypot(dx, dz), dh = Math.hypot(c.x - hx, c.z - hz), mvN = 0; let mv = mvN; const q9 = minds && dh < 60 ? minds.tick(c, dt, t, hx, hz) : null; if (q9) { if (q9.in) continue; if (q9.ux !== undefined) { if (steer(c, q9.ux, q9.uz, q9.v * dt)) c.yaw = angLerp(c.yaw, Math.atan2(stv.x, stv.z), 1 - Math.exp(-dt * (q9.v > 2 ? 10 : 5))); c.tx = Math.floor(c.x / T); c.tz = Math.floor(c.z / T); } c.mv = lerp(c.mv, q9.mv, 1 - Math.exp(-dt * 7)); c.f.position.set(c.x, 0, c.z); c.f.rotation.y = c.yaw; minds.before(c); animFigure(c.f, t, c.mv, q9.atk || 0, false, dt, dh > 24 ? 2 : 0); minds.after(c, dt, dh < 20); continue; }
      if (c.wait > 0) c.wait -= dt; else if (L9 < 0.3 || (L9 < 1.5 && Math.hypot(gx - hx, gz - hz) < 1.1)) { if (Math.random() < 0.02) c.wait = 2 + Math.random() * 6; if (!crowdTurn(c)) c.wait = 2; mv = c.mv; }
      else { const s9 = Math.min(L9, c.v * dt); if (steer(c, dx / L9, dz / L9, s9)) { c.yaw = angLerp(c.yaw, Math.atan2(stv.x, stv.z), 1 - Math.exp(-dt * 6)); mv = 0.55 * c.v; } c.st9 = Math.hypot(gx - c.x, gz - c.z) < L9 - s9 * 0.2 ? 0 : (c.st9 || 0) + dt; if (c.st9 > 1.4) { c.st9 = 0; crowdTurn(c); } }
      c.mv = lerp(c.mv, mv, 1 - Math.exp(-dt * 8)); c.f.position.set(c.x, 0, c.z); c.f.rotation.y = c.yaw; if (dh < 34 || frameN % 3 === 0) animFigure(c.f, t, c.mv, 0, false, dh < 34 ? dt : dt * 3, dh > 22 ? 2 : 0);
    }
  }
  // ---------- building plots and fields: staked ground, a frame going up inside its scaffold, then the farm or workshop itself ----------
  const lotOf = (n) => { const tw = TOWNS.find((q) => n.hx9 * PX / T >= q.ox - 1 && n.hy9 * PX / T >= q.oy - 1 && n.hx9 * PX / T <= q.ox + q.w + 1 && n.hy9 * PX / T <= q.oy + q.h + 1); if (!tw) return null; const L = over ? ((sp.stamps.find((z) => z._sid === tw.sid) || {}).ts || {}).lots : sp.lots, l = L && L.find((z) => z.k === n.plot); return l ? { l, tw } : null; };
  // straw is lit the same from both sides (every leaf is drawn twice, facing each way), or the back of each one comes out black
  const cropMat = (col) => kit.mat(col || 0xffffff, { roughness: 0.95, vertexColors: true });
  // a clump of standing crop: seven thin stalks with leaves, each carrying an ear
  function stalks() {
    const p = [], n = [], c = [], r = rng("stalks"), tri = (a, b, d, k) => { for (const q of [a, b, d, a, d, b]) { p.push(q[0], q[1], q[2]); n.push(0.15, 0.95, 0.25); c.push(k * q[3], k * q[3], k * q[3]); } };
    // each stalk is a thin ribbon that bends under its ear, and the ear is a slim spindle that nods, so a field reads as soft gold and not as spikes
    const quad = (a, b, k) => { tri(a[0], a[1], b[0], k); tri(a[1], b[1], b[0], k); };
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + r(), d = 0.25 + r() * 0.75, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.76 + r() * 0.2, bx = (r() - 0.5) * 1.1, bz = (r() - 0.5) * 1.1, cx = Math.cos(a + 1.3), cz = Math.sin(a + 1.3);
      const at = (t) => [x + bx * t * t, h * t * (1 - 0.1 * t * t), z + bz * t * t], rib = (t, w, k, ux, uz) => { const q = at(t); return [[q[0] - ux * w, q[1], q[2] - uz * w, k], [q[0] + ux * w, q[1], q[2] + uz * w, k]]; };
      const R9 = [0, 0.4, 0.75].map((t, m) => rib(t, 0.04 - m * 0.008, [0.5, 0.72, 0.92][m], cx, cz)); quad(R9[0], R9[1], 1); quad(R9[1], R9[2], 1);
      for (const [ux, uz] of [[cx, cz], [-cz, cx]]) { const E = [[0.74, 0.012], [0.85, 0.048], [1.0, 0.055], [1.16, 0.034], [1.3, 0.003]].map(([t, w], m) => rib(t, w, 0.9 + m * 0.07, ux, uz)); for (let m = 0; m < 4; m++) quad(E[m], E[m + 1], 1.05); }
      if (i % 2) { const s0 = at(0.3), s1 = [s0[0] + cz * 0.45, s0[1] + 0.13, s0[2] - cx * 0.45, 0.8], s2 = [s0[0] + cz * 0.85, s0[1] + 0.05, s0[2] - cx * 0.85, 0.85]; tri([s0[0], s0[1], s0[2], 0.65], [s1[0] + cx * 0.05, s1[1], s1[2] + cz * 0.05, 0.8], [s1[0] - cx * 0.05, s1[1], s1[2] - cz * 0.05, 0.8], 0.95); tri([s1[0] + cx * 0.05, s1[1], s1[2] + cz * 0.05, 0.8], s2, [s1[0] - cx * 0.05, s1[1], s1[2] - cz * 0.05, 0.8], 0.95); } }
    const g9 = new THREE.BufferGeometry(); g9.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g9.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g9.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); return g9; }
  function plotObj(o) {
    const q = lotOf(o.n), grp = new THREE.Group(); grp.userData.hillBaked = 1; o.lot = q; o.pk = ""; o.plotG = grp; scene.add(grp); if (q) { if (HC) { const z = q.lot || q, X = (q.x0 !== undefined ? q.x0 : 0); void z; void X; grp.position.y = hgt(o.n.hx9 * PX, o.n.hy9 * PX - T * 1.5); } plotSync(o); } return grp; }
  function plotSync(o) {
    if (!o.lot || !api.plot) return; const sid = o.lot.tw.sid, st9 = api.plot(sid, o.n.plot); if (!st9) return; const stage = st9.s === "build" || st9.up ? Math.floor(st9.p * 5) : 0, key = [st9.s, st9.id, st9.lv, stage, st9.up, st9.wood, st9.mine].join("|"); if (key === o.pk) return; o.pk = key;
    const grp = o.plotG; while (grp.children.length) { const c = grp.children[0]; grp.remove(c); if (c.isInstancedMesh) c.dispose(); } (o.own || []).forEach((g9) => g9.dispose()); o.own = [];
    const l = o.lot.l, X0 = (o.lot.tw.ox + l.x) * T, Z0 = (o.lot.tw.oy + l.y) * T, w = l.w * T, d = l.h * T, cx = X0 + w / 2, cz = Z0 + d / 2, field = l.kd === "f", M = new Merge(), B9 = new Batch(kit), pr = rng(sid + "plot" + l.k), dirt = art.mat("dirt"), cl = art.mat("cloth"), thatch = art.mat("thatch"), SYp = styleOf(sid, o.lot.tw.type, o.lot.tw.th);
    const MP = (k, x, z, s9, ry, y, col) => { if (mm && kit.g["m:" + k]) modelProp(B9, k, /bush|fern|grass|flow|broad|birch|autumn/.test(k) ? mm.sway : mm.solid, x, y || 0, z, s9, ry || 0, col); };
    const fence = (gap) => { const n = Math.round(w / 1.25), m = Math.round(d / 1.25); for (let i = 0; i < n; i++) { MP("fence", X0 + (i + 0.5) * w / n, Z0, w / n * 1.02, 0); if (Math.abs(X0 + (i + 0.5) * w / n - cx) > gap) MP("fence", X0 + (i + 0.5) * w / n, Z0 + d, w / n * 1.02, 0); } for (let i = 0; i < m; i++) for (const k of [0, w]) MP("fence", X0 + k, Z0 + (i + 0.5) * d / m, d / m * 1.02, Math.PI / 2); };
    const board = (txt) => { M.box(mBeam, cx + 1.0, 0.7, Z0 + d + 0.25, 0.1, 1.4, 0.1, 0, beamC); M.box(mPlank, cx + 1.0, 1.25, Z0 + d + 0.32, 0.95, 0.5, 0.05, 0, 0xa8865a); };
    // the ground itself
    if (!st9.wood) M.box(dirt, cx, 0.015, cz, w - 0.3, 0.03, d - 0.3, 0, field ? 0x5e4430 : shade(P.path, 0.9)); board();
    if (st9.mine) { M.add("cyl", mBeam, X0 + 0.25, 1.7, Z0 + d - 0.2, 0.09, 3.4, 0.09, 0, 0xc8a064); M.box(cl, X0 + 0.85, 2.95, Z0 + d - 0.2, 1.15, 0.72, 0.04, 0, 0x2f7a4a); M.box(cl, X0 + 0.85, 2.95, Z0 + d - 0.175, 0.26, 0.4, 0.02, 0, 0xf2d38a); }
    if (st9.wood) { // a stand of the Realm's own trees, full grown, that has to come down first
      const n = Math.max(4, Math.round(w * d / 15)); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n, x = X0 + 1.1 + ((i * 0.618 + 0.2) % 1) * (w - 2.2), z = Z0 + 1.0 + a * (d - 2.4), h9 = i % 3 === 2 ? 3.2 + pr() * 1.2 : 6 + pr() * 2.6; tree(B9, white, x, 0, z, h9, (pr() < 0.5 ? cTree : cTree2).getHex(), pr); if (i % 2) MP("bush1", x + 0.9, z + 0.4, 0.7, pr() * 6); }
      if (st9.s === "build") for (let i = 0; i < 3; i++) MP("woodlog", X0 + 1.2 + i * 1.5, Z0 + d + 0.5, 1.3, 0.2 + i * 0.3); }
    if (st9.s === "empty" && !st9.wood) { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { M.add("cyl", mBeam, X0 + 0.2 + i * (w - 0.4), 0.45, Z0 + 0.2 + j * (d - 0.4), 0.12, 0.9, 0.12, 0, 0xc8a064); } for (const j of [0, 1]) M.box(cl, cx, 0.72, Z0 + 0.2 + j * (d - 0.4), w - 0.4, 0.03, 0.03, 0, 0xe8dcb0); for (const i of [0, 1]) M.box(cl, X0 + 0.2 + i * (w - 0.4), 0.72, cz, 0.03, 0.03, d - 0.4, 0, 0xe8dcb0); if (field) for (let k = 0; k < 6; k++) M.box(dirt, cx, 0.05, Z0 + (k + 0.7) * d / 6.4, w - 1, 0.07, 0.3, 0, 0x6a4e36); }
    // while it is going up: posts, then walls, then rafters, inside a scaffold, with the timber and stone lying ready
    const scaf = (h9, k) => { for (let i = 0; i < 5; i++) for (const j of [0, 1]) M.add("cyl", mBeam, X0 + 0.5 + i * (w - 1) / 4, h9 / 2 + 0.3, Z0 + 0.35 + j * (d - 0.7), 0.09, h9 + 0.6, 0.09, 0, 0xb08a54); for (const y of [1.6, 3.0]) if (y < h9 + 0.4) for (const j of [0, 1]) M.box(mPlank, cx, y, Z0 + 0.35 + j * (d - 0.7), w - 0.8, 0.07, 0.5, 0, 0xa07c4c); M.add("cyl", mBeam, X0 + 0.2, 1.5, Z0 + d + 0.1, 0.07, 3.4, 0.07, 0, 0xb08a54, -0.3); M.box(mStone, cx, 0.2, cz, w * 0.72, 0.4, d * 0.66, 0, shade(P.stone, 0.95)); if (k > 0) for (let i = 0; i < 6; i++) for (const j of [-1, 1]) M.box(mBeam, cx - w * 0.33 + i * w * 0.132, 0.4 + Math.min(1, k / 2) * 1.3, cz + j * d * 0.3, 0.18, Math.min(1, k / 2) * 2.6, 0.18, 0, beamC); if (k > 2) M.box(mWall, cx, 0.4 + (k - 2) * 0.6, cz, w * 0.68, (k - 2) * 1.2, d * 0.6, 0, P.wall); if (k > 3) for (let i = 0; i < 5; i++) for (const j of [-1, 1]) M.box(mBeam, cx - w * 0.3 + i * w * 0.15, 3.7, cz + j * d * 0.16, 0.12, 0.12, d * 0.46, 0, beamC, 0); MP("woodlog", X0 + 1, Z0 + d + 0.6, 1.4, 0.2); MP("crate", X0 + w - 0.8, Z0 + d + 0.5, 0.7, 0.4); for (let i = 0; i < 5; i++) M.box(mStone, X0 + w - 2 + (i % 3) * 0.4, 0.15 + (i > 2 ? 0.26 : 0), Z0 + d + 0.6, 0.36, 0.26, 0.3, i, shade(P.stone, 1.1)); };
    if (st9.s === "build" && st9.wood) { /* the trees come down before the frame goes up */ } else if (st9.s === "build" && !field) scaf(3.4, stage); else if (st9.s === "build") { fence(1.2); const n = 1 + stage; for (let k = 0; k < n; k++) M.box(dirt, cx, 0.07, Z0 + (k + 0.7) * d / 5.6, w - 1.2, 0.12, 0.45, 0, 0x4e3626); MP("cart", X0 + w - 2, Z0 + d - 1.2, 1.9, 0.5); }
    if (st9.s === "done") {
      const id = st9.id, L9 = st9.lv, rows = 3 + L9 * 2; if (st9.up && !field) scaf(3.4, 1);
      if (field) {
        fence(1.3); const x1 = X0 + 0.9, x2 = X0 + w - 0.9, shed = id === "farm" || id === "barley" || id === "cattle" || id === "sheep"; const xs = shed ? X0 + 4.4 : x1;
        const strip = (z, f) => { M.box(dirt, (xs + x2) / 2, 0.07, z, x2 - xs, 0.13, 0.42, 0, 0x4e3626); for (let x = xs + 0.25; x < x2 - 0.1; x += f.gap) f.put(x + (pr() - 0.5) * 0.12, z + (pr() - 0.5) * 0.12); };
        const crop = (c1, c2, h9, w9) => ({ gap: 0.24, put: (x, z) => { const h = h9 * (0.8 + pr() * 0.4); BHp.push([x, z, h, w9, pr() < 0.5 ? c1 : c2]); } }), BHp = [];
        if (id === "farm") for (let k = 0; k < rows; k++) strip(Z0 + 0.9 + k * (d - 1.8) / (rows - 1), crop(0xd8b048, 0xe6c868, 0.85, 0.16));
        else if (id === "barley") for (let k = 0; k < rows; k++) strip(Z0 + 0.9 + k * (d - 1.8) / (rows - 1), crop(0xc8b878, 0xa8b060, 0.7, 0.15));
        else if (id === "greens") for (let k = 0; k < rows; k++) strip(Z0 + 0.9 + k * (d - 1.8) / (rows - 1), k % 3 === 0 ? { gap: 0.62, put: (x, z) => MP("bush1", x, z, 0.3, pr() * 6, 0.08, [0x7fc060, 0x9ad070][Math.floor(pr() * 2)]) } : crop(0x4f9a3c, 0x7ab84e, k % 3 === 1 ? 0.45 : 0.3, 0.2));
        else if (id === "orchard") { const n = 3 + L9 * 2; for (let i = 0; i < n; i++) for (const j of [0.28, 0.76]) { const x = x1 + (i + 0.5) * (x2 - x1) / n, z = Z0 + d * j; MP("broad1", x, z, 2.7 + pr() * 0.6, pr() * 6, 0, 0xc8d8a0); for (let k = 0; k < 5; k++) M.add("cyl", cl, x + (pr() - 0.5) * 1.5, 1.6 + pr() * 0.8, z + (pr() - 0.5) * 1.3, 0.13, 0.13, 0.13, 0, 0xc8321e); } MP("crate", x2 - 0.5, Z0 + d - 0.7, 0.55, 0.3); M.add("cyl", mBeam, x1 + 1, 1.1, Z0 + d * 0.5, 0.07, 2.4, 0.07, 0, 0xa07c4c, 0.35); }
        else herdIn(o, id, L9, xs + 0.8, x2 - 0.6, Z0 + 0.8, Z0 + d - 0.8, grp);
        if (BHp.length) { const g9 = kit.g.sheaf || (kit.g.sheaf = st.track(stalks())), im = new THREE.InstancedMesh(g9, cropMat(), BHp.length), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), e9 = new THREE.Euler(), c9 = new THREE.Color(); BHp.forEach((q9, i) => { qq.setFromEuler(e9.set((pr() - 0.5) * 0.3, pr() * 6, (pr() - 0.5) * 0.3)); m4.compose(v3h.set(q9[0], 0.1, q9[1]).clone(), qq, new THREE.Vector3(q9[3], q9[2], q9[3])); im.setMatrixAt(i, m4); im.setColorAt(i, c9.set(q9[4]).multiplyScalar(0.8 + pr() * 0.35)); }); im.castShadow = false; im.receiveShadow = false; grp.add(im); }
        if (shed) { const sx = X0 + 2.3, sz = Z0 + 2.2; M.box(mPlank, sx, 1.1, sz, 3.0, 2.2, 2.6, 0, 0x8a5a38); M.add("prism", thatch, sx, 2.2, sz, 3.4, 1.5, 3.5, Math.PI / 2, 0xb89a58); M.box(mPlank, sx, 0.9, sz + 1.33, 1.2, 1.8, 0.06, 0, 0x4a2e1c); MP("hay", X0 + 1.1, Z0 + d - 1.3, 0.8, 0.4); MP("hay", X0 + 2.0, Z0 + d - 1.0, 0.7, 1.4); if (id === "farm" || id === "barley") { MP("cart", X0 + 3.6, Z0 + d - 1.6, 1.8, 1.2); M.box(mBeam, x2 - 1.4, 0.9, cz, 0.08, 1.8, 0.08, 0, 0x6a4a2a); M.box(cl, x2 - 1.4, 1.35, cz, 1.0, 0.45, 0.14, 0, 0x7a3a2c); M.add("cyl", cl, x2 - 1.4, 1.85, cz, 0.3, 0.3, 0.3, 0, 0xd8c080); } }
      } else {
        // a workshop or hall: the building at the back of its lot, its trade spread out in front
        const hd = d - 2.4, hz = Z0 + hd / 2 + 0.2, hw = Math.min(w - 0.8, 5.2 + L9 * 0.9); MH = M; BH = new Batch(kit); VB = B9; SY = SYp; hr = rng(sid + id); const kindM = { tavern: "tavern", smithy: "smithy", mill: "mill", granary: "granary", barracks: "barracks", market: "market", timberyard: "yard", bakery: "tavern", weaver: "home", bloomery: "smithy" }[id];
        if (id === "quarry") { for (let i = 0; i < 16 + L9 * 6; i++) { const s9 = 0.5 + pr() * 0.5; M.box(mStone, X0 + 1 + pr() * (w - 2), s9 * 0.3 + (i > 14 ? 0.5 : 0), Z0 + 0.8 + pr() * (d - 2.4), s9 * 1.3, s9 * 0.6, s9, pr() * 0.5, shade(P.stone, 1 + pr() * 0.4)); } M.add("cyl", mBeam, cx, 2.4, cz, 0.2, 4.8, 0.2, 0, beamC); M.add("cyl", mBeam, cx + 1.1, 4.3, cz, 0.16, 3.4, 0.16, 0, beamC, 0, { rz: 1.2 }); M.box(cl, cx + 2.5, 3.6, cz, 0.05, 2.2, 0.05, 0, 0xc8b088); M.box(mStone, cx + 2.5, 2.3, cz, 0.9, 0.6, 0.7, 0.3, shade(P.stone, 1.3)); }
        else if (id === "beacon") { M.add("cyl", mStone, cx, 3.6, cz, 3.0, 7.2, 3.0, 0, shade(P.stone, 1.1)); M.add("cyl", mStone, cx, 7.3, cz, 3.7, 0.4, 3.7, 0, shade(P.stone, 1.25)); const f = new THREE.Mesh(kit.g.box, kit.flame()); f.scale.set(1.1, 1.3, 1.1); f.position.set(cx, 8.2, cz); grp.add(f); M.add("cone", SYp.mRoof, cx, 9.9, cz, 2.8, 1.8, 2.8, 0, P.roof); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) M.box(mBeam, cx + i * 0.9, 8.3, cz + j * 0.9, 0.12, 1.7, 0.12, 0, beamC); }
        else if (id === "palisade" || id === "walls" || id === "yard") { const wall = id === "walls"; if (id !== "yard") for (let x = X0 + 0.5; x < X0 + w - 0.3; x += wall ? 1.4 : 0.42) { if (wall) { M.box(mStone, x, 1.7, Z0 + 1, 1.4, 3.4, 1.2, 0, shade(P.stone, 1)); M.box(mStone, x, 3.7, Z0 + 1, 0.7, 0.6, 1.2, 0, shade(P.stone, 1.15)); } else { M.add("cyl", mBeam, x, 1.4, Z0 + 0.8, 0.36, 2.8, 0.36, 0, shade(0x7a5836, 0.8 + pr() * 0.4)); M.add("cone", mBeam, x, 3.0, Z0 + 0.8, 0.36, 0.6, 0.36, 0, 0xa8845a); } } fence(1.5); for (let i = 0; i < 3; i++) { const x = X0 + 1.8 + i * 2.6; M.add("cyl", mBeam, x, 0.8, cz + 0.4, 0.12, 1.6, 0.12, 0, beamC); M.add("cyl", cl, x, 1.15, cz + 0.4, 0.5, 0.9, 0.5, 0, 0xc8b080); M.box(mBeam, x, 1.3, cz + 0.4, 1.3, 0.09, 0.09, 0, beamC); M.add("cyl", cl, x, 1.8, cz + 0.4, 0.3, 0.34, 0.3, 0, 0xc8b080); } }
        else if (!(useModels && kindM !== "home" && modelHouse(cx, hz, hw, hd, kindM))) house(cx, hz, hw, hd, 3.2 + L9 * 0.4, kindM);
        BH.build(grp); const fz = Z0 + d - 1.0;
        if (id === "timberyard") { for (let i = 0; i < 4 + L9 * 2; i++) M.add("cyl", mBeam, X0 + 1.6, 0.25 + Math.floor(i / 3) * 0.4, fz - 0.4 + (i % 3) * 0.44, 0.42, 2.6, 0.42, 0, 0x7a5638, 0, { rz: Math.PI / 2 }); for (let i = 0; i < 5; i++) M.box(mPlank, X0 + w - 1.8, 0.1 + i * 0.12, fz, 2.4, 0.08, 0.7, 0.05 * i, 0xc09a64); }
        else if (id === "weaver") { for (let k = 0; k < 2; k++) { const x = X0 + 1.4 + k * (w - 3.4); M.add("cyl", mBeam, x, 1, fz, 0.1, 2, 0.1, 0, beamC); M.add("cyl", mBeam, x + 1.5, 1, fz, 0.1, 2, 0.1, 0, beamC); M.box(cl, x + 0.75, 1.3, fz, 1.4, 1.2, 0.04, 0, [0xb0402c, 0x3a5a7a][k]); } }
        else if (id === "bakery") { M.add("cyl", mStone, X0 + w - 1.6, 0.5, fz, 1.6, 1.0, 1.6, 0, 0x9a7050); M.add("cone", mStone, X0 + w - 1.6, 1.4, fz, 1.5, 1.0, 1.5, 0, 0xa87c58); const f = new THREE.Mesh(kit.g.box, kit.flame()); f.scale.set(0.5, 0.4, 0.1); f.position.set(X0 + w - 1.6, 1.0, fz + 0.72); grp.add(f); MP("bags", X0 + 1.2, fz, 0.9, 0.3); }
        else if (id === "bloomery") { M.add("cyl", mStone, X0 + 1.5, 1.3, fz - 0.2, 1.5, 2.6, 1.5, 0, 0x6a5448); M.add("cone", mStone, X0 + 1.5, 3.0, fz - 0.2, 1.4, 0.9, 1.4, 0, 0x5a463c); const f = new THREE.Mesh(kit.g.box, kit.flame()); f.scale.set(0.5, 0.5, 0.1); f.position.set(X0 + 1.5, 0.5, fz + 0.56); grp.add(f); for (let i = 0; i < 6; i++) M.box(mStone, X0 + w - 2 + (i % 3) * 0.42, 0.1 + (i > 2 ? 0.17 : 0), fz, 0.38, 0.16, 0.6, 0, 0x5a5e68); }
        else if (id === "market") for (const k of [-1, 1]) MP(k < 0 ? "stall1" : "stall2", cx + k * 2.4, fz, 2.1, Math.PI);
        else { MP("barrel", X0 + 0.9, fz, 0.62, 0); MP("crate", X0 + w - 1, fz, 0.66, 0.3); }
        const nn = Math.floor(l.w), mm9 = l.h - 2; for (let y = 0; y < mm9; y++) for (let x = 1; x < nn - 1; x++) { const tx = o.lot.tw.ox + l.x + x, ty = o.lot.tw.oy + l.y + y; if (g[ty] && id !== "yard" && id !== "quarry") { g[ty][tx] = 4; covered[ty * W + tx] = 1; solidH[ty * W + tx] = 4.5; } }
      }
    }
    M.build(grp, (q9) => { o.own.push(q9); return q9; }); B9.build(grp);
  }
  // cows and sheep in the pasture (the cow model, small and pale for sheep)
  function herdIn(o, id, L9, x1, x2, z1, z2, grp) {
    o.beasts = []; loadPack("cow").then((p) => { if (!p || !p.gltf || ctlGone() || o.plotG !== grp) return; const n = 2 + L9 * (id === "sheep" ? 3 : 1), wool = id === "sheep" ? st.track(new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 1 })) : null;
      for (let i = 0; i < n; i++) { const m9 = skClone(p.gltf.scene); m9.traverse((m) => { if (m.isMesh) { m.material = wool || wildMat; m.castShadow = true; m.frustumCulled = false; } }); m9.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(m9), k = (id === "sheep" ? 0.85 : 1.5) / ((bb.max.y - bb.min.y) || 1), w = new THREE.Group(); m9.scale.multiplyScalar(k); m9.position.y = -bb.min.y * k; w.add(m9); w.position.set(x1 + Math.random() * (x2 - x1), 0, z1 + Math.random() * (z2 - z1)); w.rotation.y = Math.random() * 6; grp.add(w);
        const mx = new THREE.AnimationMixer(m9), acts = {}; p.gltf.animations.forEach((c) => { acts[c.name] = mx.clipAction(c); }); const b = { g: w, mixer: mx, acts, cur: acts.Eating ? "Eating" : "Idle", t: Math.random() * 6, go: null }; if (acts[b.cur]) { acts[b.cur].play(); acts[b.cur].time = Math.random() * 3; } o.beasts.push(b); }
      o.pen = [x1, x2, z1, z2]; }, () => {}); }
  function tickPlot(o, dt, d) {
    if (frameN % 45 === 0 && d < 80) plotSync(o); if (!o.beasts || !o.pen || d > 45) return;
    for (const b of o.beasts) { b.mixer.update(dt); b.t -= dt; if (!b.go && b.t <= 0) { b.go = [o.pen[0] + Math.random() * (o.pen[1] - o.pen[0]), o.pen[2] + Math.random() * (o.pen[3] - o.pen[2])]; wildPlay(b, "Walk"); } if (b.go) { const p = b.g.position, dx = b.go[0] - p.x, dz = b.go[1] - p.z, L9 = Math.hypot(dx, dz); if (L9 < 0.2) { b.go = null; b.t = 3 + Math.random() * 9; wildPlay(b, b.acts.Eating ? "Eating" : "Idle"); } else { p.x += dx / L9 * 0.7 * dt; p.z += dz / L9 * 0.7 * dt; b.g.rotation.y = angLerp(b.g.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-dt * 4)); } } }
  }
  // the chair at the top of the Long Stair, and the reactors that listen behind it
  function ironThrone(x, z) {
    const g = new THREE.Group(), iron = st.track(new THREE.MeshStandardMaterial({ color: 0x34343a, metalness: 0.7, roughness: 0.45 })), dark = st.track(new THREE.MeshStandardMaterial({ color: 0x1c1b1f, metalness: 0.5, roughness: 0.6 })), hot = st.track(new THREE.MeshBasicMaterial({ color: 0xff7a34 })), unit = st.track(new THREE.BoxGeometry(1, 1, 1)), cyl = st.track(new THREE.CylinderGeometry(1, 1, 1, 18));
    const box = (m, px, py, pz, w, h, d, ry) => { const q = new THREE.Mesh(unit, m); q.position.set(px, py, pz); q.scale.set(w, h, d); if (ry) q.rotation.z = ry; q.castShadow = q.receiveShadow = true; g.add(q); return q; }, rod = (m, px, py, pz, r, h) => { const q = new THREE.Mesh(cyl, m); q.position.set(px, py, pz); q.scale.set(r, h, r); q.castShadow = true; g.add(q); return q; };
    for (let i = 0; i < 3; i++) box(dark, 0, 0.12 + i * 0.24, -0.3 - i * 0.25, 5.4 - i * 1.0, 0.24, 3.6 - i * 0.6);
    box(iron, 0, 1.35, -0.9, 1.9, 0.3, 1.5); box(dark, 0, 1.0, -0.9, 1.6, 0.6, 1.3); box(iron, 0, 2.9, -1.6, 1.9, 3.2, 0.24); for (const s of [-1, 1]) { box(iron, s * 0.95, 1.85, -0.85, 0.24, 0.22, 1.5); box(iron, s * 0.95, 1.55, -0.2, 0.2, 0.6, 0.2); rod(iron, s * 1.02, 3.2, -1.6, 0.1, 4.2); }
    for (let i = -2; i <= 2; i++) box(iron, i * 0.42, 4.75 - Math.abs(i) * 0.24, -1.6, 0.16, 0.9, 0.16, i * -0.12);
    for (const s of [-1, 1]) for (const k of [0, 1]) { const px = s * (3.9 + k * 2.5), pz = -2 + k * 0.7; rod(iron, px, 3.2, pz, 0.95, 6.4); rod(dark, px, 0.3, pz, 1.2, 0.6); for (const y of [1.3, 2.7, 4.1, 5.5]) rod(hot, px, y, pz, 0.975, 0.12); }
    for (const s of [-1, 1]) { const l = new Lamp(0xff7a34, 90, 20, 1.3); l.position.set(s * 4.2, 3.4, 0.6); g.add(l); }
    g.position.set(x, 0, z); scene.add(g); return g;
  }
  function npcObj(o) {
    const n = o.n, x = o.x, z = o.z;
    if (n.plot !== undefined) { o.obj = plotObj(o); return; }
    if (n.mycamp) o.obj = myCamp(x, z);
    else if (n.siege) o.obj = siegeGround(x, z);
    else if (n.chest || n.lbx || /chest|stash/.test(String(n.id || ""))) o.obj = chest(x, z);
    else if (n.gate || n.portal) o.obj = portal(x, z);
    else if (n.cell) o.obj = cage(x, z);
    else if (n.throne) o.obj = ironThrone(x, z);
    else if (n.id === "rvboard" && A._rv) o.obj = rvBoard3D(x, z);
    else if (n.bare) { o.obj = new THREE.Group(); scene.add(o.obj); }
    else if (n.draw) o.obj = signpost(x, z);
    else {
      // townsfolk wear their Realm's palette (premium/canon.js), blended with their own colours so each still reads apart
      const nm = n.name || "", female = n.fem !== undefined ? !!n.fem : FEMALE.test(nm), RL = realmLook(info.realm), cloth = RL ? mix(hex(n.col, 0x6a5a4a), (nm.length % 2 ? RL.cloth : RL.cloth2), 0.38).getHex() : hex(n.col, 0x6a5a4a), hair = hex(n.hair, 0x3a2a18);
      let ch;
      if (/kaelren/i.test(nm)) ch = kaelLook(false);
      else if (/elyndra/i.test(nm)) ch = { base: "woman", hood: 0xd8d8e0, cloth: 0xc8c8d0, cloth2: 0x8a90a8, legs: 0x4a4a58, skin: 0xe0c8b0, hair: 0xd8d0c0, lantern: 0xc8e0ff };
      else if (JOB[jobOf(n)]) ch = JOB[jobOf(n)](female, hashStr(nm));
      else ch = { base: female ? "woman" : /smith|guard|captain|sergeant|warden|marshal|knight/i.test(nm) ? "soldier" : "man", cloth, cloth2: shade(cloth, 0.6).getHex(), hood: shade(cloth, 0.75).getHex(), legs: 0x3a2e24, hair, skin: [0xd8b090, 0xb88a68, 0x8a5a3a, 0xc89a78][Math.floor(rand() * 4)], metal: 0x8a8e94, weapon: /smith/i.test(nm) ? "axe" : null, scale: n.small ? 0.68 : 0.94 + rand() * 0.1 };
      const f = figure(kit, { ch, cloth: ch.cloth, cloth2: ch.cloth2, skin: ch.skin }); f.position.set(x, 0, z); f.rotation.y = Math.random() * 0.6 - 0.3; scene.add(f); o.obj = f; o.fig = f;
    }
  }
  A.npcs.forEach((n) => {
    const o = { n, x: n.px * PX, z: n.py * PX, obj: null, mark: null, mk: -1, label: null };
    if (!big || n.portal || Math.hypot(o.x - A.p.x * PX, o.z - A.p.y * PX) < 70) npcObj(o);
    npcs.push(o);
  });
  function lazyNpcs(hx, hz) {
    for (const o of npcs) {
      if (o.n.portal) continue; const d = Math.hypot(o.x - hx, o.z - hz);
      if (!o.obj && d < 70) npcObj(o);
      else if (o.obj && d > 95) { scene.remove(o.obj); if (o.plotG) { (o.own || []).forEach((g9) => g9.dispose()); o.plotG = null; o.beasts = null; o.pen = null; o.pk = ""; } o.obj = null; o.fig = null; if (o.mark) { scene.remove(o.mark); o.mark = null; o.mk = -1; } }
    }
  }
  // the names of towns and villages built into the open world, high over their squares
  const townNames = [];
  if (big && sp.tnames) for (const tn of sp.tnames) { const l = labelSprite(st, tn.name, tn.sub); l.scale.set(6, 1.5, 1); l.position.set((tn.x + 0.5) * T, 9, (tn.y + 0.5) * T); scene.add(l); townNames.push(l); }
  // ---------- Realm Vision (November event): poster boards, the stage, the band and the lights ----------
  function rvCanvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = st.track(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; return t; }
  function rvBoard3D(x, z) {
    const R = window.__rvInfo && window.__rvInfo(A._rv.own); const grp = new THREE.Group(); if (!R) return grp;
    const I = R.I, wood = kit.mat(0x4a3624), bg = new THREE.BoxGeometry(1, 1, 1); st.track(bg);
    [-0.78, 0.78].forEach((dx) => { const p = new THREE.Mesh(bg, wood); p.scale.set(0.14, 2.5, 0.14); p.position.set(dx, 1.25, 0); p.castShadow = true; grp.add(p); });
    const tex = rvCanvasTex(512, 320, (g, w, h) => {
      g.fillStyle = "#14101a"; g.fillRect(0, 0, w, h); g.strokeStyle = I.c1; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20);
      g.textAlign = "center"; g.fillStyle = I.c2; g.font = "900 78px Georgia, serif"; g.fillText("REALM", w / 2, 108); g.fillText("VISION", w / 2, 188);
      g.fillStyle = I.c1; g.font = "700 30px Georgia, serif"; g.fillText("VOTE · MEET THE BAND · JOIN IN", w / 2, 240); g.font = "700 26px Georgia, serif"; g.fillStyle = "#f0e2b8"; g.fillText("NOVEMBER ONLY", w / 2, 284);
    });
    const pn = new THREE.Mesh(st.track(new THREE.PlaneGeometry(1.8, 1.125)), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); pn.position.set(0, 2.15, 0.1); grp.add(pn);
    const back = new THREE.Mesh(bg, wood); back.scale.set(1.9, 1.2, 0.08); back.position.set(0, 2.15, 0.0); grp.add(back);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTex, color: hex(I.c1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })); gl.scale.setScalar(3.2); gl.position.set(0, 2.15, 0.3); grp.add(gl);
    const sp0 = sp.spawn || [A.W / 2, A.H / 2]; grp.rotation.y = Math.atan2(sp0[0] * T + T / 2 - x, sp0[1] * T + T / 2 - z);
    grp.position.set(x, 0, z); scene.add(grp); return grp;
  }
  function rvStage3D() {
    const R = window.__rvInfo && window.__rvInfo(A._rv.own), s = A._rv.stage; if (!R || !s) return null;
    const I = R.I, songs = R.songs, x0 = s.x * PX, z0 = s.y * PX, w = s.w * PX, d = s.h * PX, cx = x0 + w / 2, grp = new THREE.Group(), bg = new THREE.BoxGeometry(1, 1, 1); st.track(bg);
    const c1 = hex(I.c1), c2 = hex(I.c2), dark = kit.mat(0x1a1620), metal = kit.mat(0x3a3440, { metalness: 0.5, roughness: 0.5 });
    function box(m, px, py, pz, sx, sy, sz, rot) { const b = new THREE.Mesh(bg, m); b.scale.set(sx, sy, sz); b.position.set(px, py, pz); if (rot) b.rotation.y = rot; b.castShadow = true; b.receiveShadow = true; grp.add(b); return b; }
    const glowM = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o == null ? 1 : o });
    box(kit.mat(0x2b2430), cx, 0.28, z0 + d * 0.46, w, 0.56, d * 0.92);
    box(glowM(c1), cx, 0.58, z0 + d * 0.46 + d * 0.46, w, 0.05, 0.06);
    for (let i = 0; i < 9; i++) box(glowM(i % 2 ? c2 : c1), x0 + 0.25 + i * ((w - 0.5) / 8), 0.3, z0 + d * 0.92 + 0.02, 0.18, 0.1, 0.04);
    box(kit.mat(0x14101a), cx, 2.3, z0 + 0.12, w * 0.9, 2.0, 0.14);
    const tex = rvCanvasTex(768, 256, (g, ww, hh) => {
      g.fillStyle = I.bg; g.fillRect(0, 0, ww, hh); const gr = g.createLinearGradient(0, 0, ww, 0); gr.addColorStop(0, I.c1 + "55"); gr.addColorStop(0.5, I.c2 + "33"); gr.addColorStop(1, I.c1 + "55"); g.fillStyle = gr; g.fillRect(0, 0, ww, hh);
      g.strokeStyle = I.c1; g.lineWidth = 8; g.strokeRect(8, 8, ww - 16, hh - 16); g.textAlign = "center"; g.fillStyle = I.c2; g.font = "900 96px Georgia, serif"; g.fillText("REALM VISION", ww / 2, 120);
      g.fillStyle = I.c1; g.font = "700 38px Georgia, serif"; g.fillText(songs.map((q) => q[1]).join("  ·  ").toUpperCase(), ww / 2, 180); g.fillStyle = "#f0e2b8"; g.font = "700 28px Georgia, serif"; g.fillText("LIVE ALL NOVEMBER", ww / 2, 224);
    });
    const scr = new THREE.Mesh(st.track(new THREE.PlaneGeometry(w * 0.84, w * 0.84 / 3)), new THREE.MeshBasicMaterial({ map: tex })); scr.position.set(cx, 2.35, z0 + 0.2); grp.add(scr);
    [x0 - 0.05, x0 + w + 0.05].forEach((px) => box(metal, px, 1.8, z0 + d * 0.9, 0.16, 3.6, 0.16));
    box(metal, cx, 3.55, z0 + d * 0.9, w + 0.3, 0.16, 0.16); box(metal, cx, 3.55, z0 + 0.12, w + 0.3, 0.16, 0.16);
    const beams = [], lamps = [], nL = Math.max(3, Math.round(w / 1.8));
    for (let i = 0; i < nL; i++) {
      const lx = x0 + 0.5 + i * ((w - 1) / (nL - 1)), col = i % 2 ? c2 : c1, pv = new THREE.Group(); pv.position.set(lx, 3.45, z0 + d * 0.88);
      const can = new THREE.Mesh(bg, glowM(col)); can.scale.set(0.3, 0.22, 0.3); can.position.y = -0.05; pv.add(can);
      const cone = new THREE.Mesh(st.track(new THREE.ConeGeometry(0.9, 3.4, 14, 1, true).translate(0, -1.7, 0)), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      pv.add(cone); grp.add(pv); beams.push({ pv, cone, i }); lamps.push(can);
    }
    [x0 - 0.7, x0 + w + 0.7].forEach((px) => { box(dark, px, 0.8, z0 + d * 0.75, 0.7, 1.6, 0.6); box(glowM(c1), px, 1.3, z0 + d * 0.75 + 0.31, 0.5, 0.06, 0.02); box(metal, px, 0.45, z0 + d * 0.75 + 0.31, 0.38, 0.38, 0.02); });
    const mk = (cloth, hair, skin, base) => ({ ch: { base: base || "man", cloth, cloth2: cloth, hood: cloth, legs: 0x2a2228, hair, skin }, cloth });
    const look = [[c1, hex(I.hair), 0xd8b090, "woman"], [c2, 0x2a1a14, 0xc89a78, "man"], [c1, 0x8a5a30, 0xb88a68, "man"], [c2, 0x14121c, 0xe0c8b0, "woman"]];
    const spots = [[cx, z0 + d * 0.78], [x0 + w * 0.22, z0 + d * 0.6], [x0 + w * 0.78, z0 + d * 0.6], [cx, z0 + d * 0.3]], band = [];
    for (let i = 0; i < 4; i++) {
      const q = look[i], f = figure(kit, { ch: { base: q[3], cloth: q[0], cloth2: shade(q[0], 0.6).getHex(), hood: shade(q[0], 0.75).getHex(), legs: 0x2a2228, hair: q[1], skin: q[2] }, cloth: q[0], cloth2: q[0], skin: q[2] });
      f.position.set(spots[i][0], 0.56, spots[i][1]); f.rotation.y = 0; grp.add(f); band.push({ f, y: 0.56, i });
    }
    const dm = [[-0.7, 0], [0.7, 0], [0, -0.45]]; dm.forEach((q) => { const c = new THREE.Mesh(st.track(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 14)), glowM(0x3a3040)); c.position.set(cx + q[0], 1.0, z0 + d * 0.42 + q[1] * 0.4); grp.add(c); const rim = new THREE.Mesh(st.track(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 14)), glowM(c1)); rim.position.set(cx + q[0], 1.27, z0 + d * 0.42 + q[1] * 0.4); grp.add(rim); });
    box(kit.mat(0x6a4a28), x0 + w * 0.22 - 0.05, 1.0, z0 + d * 0.6 + 0.35, 0.9, 0.12, 0.2, 0.5);
    box(kit.mat(0x1c1822), x0 + w * 0.78, 0.95, z0 + d * 0.6 + 0.45, 1.3, 0.12, 0.5);
    [-1, 1].forEach((sd, k) => {
      const px = sd < 0 ? x0 - 1.3 : x0 + w + 1.3, pz = z0 + d * 0.95, pole = new THREE.Group(); box(kit.mat(0x4a3624), px, 1.8, pz, 0.12, 3.6, 0.12);
      const cl = new THREE.Mesh(st.track(new THREE.PlaneGeometry(0.9, 2.2)), new THREE.MeshBasicMaterial({ map: rvCanvasTex(128, 320, (g, ww, hh) => { g.fillStyle = I.c1; g.fillRect(0, 0, ww, hh); g.fillStyle = I.bg; g.fillRect(0, hh - 60, ww, 60); g.fillStyle = I.c2; g.font = "900 70px Georgia, serif"; g.textAlign = "center"; g.fillText("R", ww / 2, 100); g.fillText("V", ww / 2, 190); }), side: THREE.DoubleSide }));
      cl.position.set(px + 0.5 * sd, 2.5, pz); grp.add(cl); band.push({ cl, k });
    });
    const lg = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTex, color: c1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 })); lg.scale.set(w * 1.6, 5, 1); lg.position.set(cx, 2.4, z0 + d * 0.7); grp.add(lg);
    scene.add(grp);
    return { update(t, dt) {
      const ph = (t * 2.15) % 1, pulse = Math.pow(1 - ph, 2);
      band.forEach((b) => {
        if (b.cl) { b.cl.rotation.y = Math.sin(t * 1.6 + b.k) * 0.35; return; }
        b.f.position.y = 0.56 + Math.abs(Math.sin(ph * Math.PI)) * 0.07; b.f.rotation.y = Math.sin(t * 1.2 + b.i) * 0.18;
        animFigure(b.f, t, 0, b.i === 0 || b.i === 3 ? Math.max(0, 1 - ph * 1.4) : 0, false, dt);
      });
      beams.forEach((b) => { b.pv.rotation.z = Math.sin(t * 0.9 + b.i * 1.3) * 0.42; b.pv.rotation.x = Math.cos(t * 0.7 + b.i) * 0.2; b.cone.material.opacity = 0.07 + 0.08 * pulse + 0.03 * Math.sin(t * 3 + b.i); });
      lg.material.opacity = 0.28 + 0.2 * pulse;
    } };
  }
  const rv3 = A._rv && A._rv.stage && window.__rvInfo && window.__rvInfo(A._rv.own) ? rvStage3D() : null;
  // an iron-bound strongbox: boarded sides on oak runners, straps and studs, a barrel lid on a hinge, a lock plate and rings
  function chest(x, z) {
    const grp = new THREE.Group(), B9 = new Merge(), L9 = new Merge(), lid = new THREE.Group(), iron = art.mat("plaster", { roughness: 0.42, metalness: 0.62 }), wd = 0x6a4830, dk = 0x4a3020, ir = 0x3c3a3c, br = 0xa8843e;
    for (const s of [-1, 1]) { B9.box(mPlank, 0, 0.29, s * 0.28, 0.9, 0.44, 0.05, 0, wd); B9.box(mPlank, s * 0.45, 0.29, 0, 0.05, 0.44, 0.54, 0, wd); B9.box(mBeam, s * 0.36, 0.035, 0, 0.1, 0.07, 0.66, 0, dk); }
    B9.box(mPlank, 0, 0.09, 0, 0.88, 0.05, 0.54, 0, dk); B9.box(art.mat("cloth"), 0, 0.3, 0, 0.84, 0.02, 0.5, 0, 0x1a100c);
    for (const s of [-1, 1]) for (const e of [-1, 1]) { B9.box(iron, s * 0.45, 0.29, e * 0.285, 0.07, 0.47, 0.055, 0, ir); B9.box(iron, s * 0.47, 0.29, e * 0.27, 0.035, 0.47, 0.07, 0, ir); }
    for (const s of [-0.22, 0.22]) { B9.box(iron, s, 0.29, 0.31, 0.055, 0.46, 0.014, 0, ir); for (const y of [0.14, 0.29, 0.44]) B9.add("sph", iron, s, y, 0.32, 0.03, 0.03, 0.02, 0, 0x5a585a); } B9.box(iron, 0, 0.5, 0.3, 0.92, 0.035, 0.03, 0, ir);
    B9.box(iron, 0, 0.4, 0.318, 0.15, 0.17, 0.02, 0, br); B9.box(iron, 0, 0.385, 0.33, 0.02, 0.05, 0.006, 0, 0x120c08); for (const s of [-1, 1]) { B9.add("cyl", iron, s * 0.5, 0.32, 0, 0.13, 0.02, 0.13, 0, ir, 0, { rz: Math.PI / 2 }); }
    // the lid: seven staves round a half barrel, end boards, straps that follow the curve. Its hinge is the group's origin.
    const RZ = 0.3, RY = 0.2; for (let i = 0; i < 7; i++) { const a = (i + 0.5) / 7 * Math.PI, y = Math.sin(a) * RY, zz = RZ + Math.cos(a) * RZ, ty = Math.cos(a) * RY, tz = -Math.sin(a) * RZ, tl = Math.atan2(-ty, tz); L9.add("box", mPlank, 0, y, zz, 0.94, 0.035, 0.148, 0, i % 2 ? wd : 0x735036, tl); for (const s of [-0.43, -0.22, 0.22, 0.43]) L9.add("box", iron, s, y + Math.sin(a) * 0.014, zz + Math.cos(a) * 0.014, 0.06, 0.035, 0.15, 0, ir, tl); }
    for (const s of [-1, 1]) for (const [h, w] of [[0.05, 0.56], [0.11, 0.46], [0.165, 0.28]]) L9.box(mPlank, s * 0.44, h, RZ, 0.04, 0.065, w, 0, dk); L9.box(iron, 0, 0.02, 0.6, 0.1, 0.16, 0.025, 0, br);
    B9.build(grp, (q) => st.track(q)); L9.build(lid, (q) => st.track(q)); lid.position.set(0, 0.52, -0.3); lid.userData.hinge = 1; grp.add(lid);
    grp.scale.setScalar(1.12); grp.position.set(x, 0, z); grp.userData.lid = lid; scene.add(grp);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTex, color: 0xffd890, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.setScalar(1.4); gl.position.y = 0.8; grp.add(gl); grp.userData.glow = gl;
    return grp;
  }
  function portal(x, z) {
    const grp = new THREE.Group(), M = new Merge();
    M.box(mStone, -1.1, 1.3, 0, 0.5, 2.6, 0.5, 0, shade(P.stone, 0.7)); M.box(mStone, 1.1, 1.3, 0, 0.5, 2.6, 0.5, 0, shade(P.stone, 0.7)); M.box(mStone, 0, 2.75, 0, 2.8, 0.4, 0.6, 0, shade(P.stone, 0.65));
    M.build(grp, (q) => st.track(q));
    const v = new THREE.Mesh(st.track(new THREE.PlaneGeometry(1.7, 2.4)), new THREE.MeshBasicMaterial({ color: VOIDC, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); v.position.y = 1.2; grp.add(v); grp.userData.veil = v;
    grp.position.set(x, 0, z - 0.3); scene.add(grp); return grp;
  }
  function cage(x, z) {
    const grp = new THREE.Group(), M = new Merge();
    for (let i = 0; i < 6; i++) M.box(mBeam, -0.6 + i * 0.24, 1.1, 0.5, 0.06, 2.2, 0.06, 0, 0x3a3a44);
    M.box(mStone, 0, 2.25, 0, 1.6, 0.2, 1.2, 0, 0x4a4a56); M.box(mStone, 0, 0.05, 0, 1.6, 0.1, 1.2, 0, 0x2a2a30); M.box(mStone, 0, 1.1, -0.55, 1.6, 2.2, 0.1, 0, 0x2a2a30);
    M.build(grp, (q) => st.track(q)); grp.position.set(x, 0, z); scene.add(grp); return grp;
  }
  function signpost(x, z) {
    const grp = new THREE.Group(), M = new Merge();
    M.box(mBeam, 0, 0.8, 0, 0.14, 1.6, 0.14, 0, beamC); M.box(mPlank, 0, 1.45, 0.06, 1.1, 0.55, 0.06, 0, 0x9a7a50);
    M.build(grp, (q) => st.track(q)); grp.position.set(x, 0, z); scene.add(grp); return grp;
  }

  // ---------- the hero ----------
  const era9 = window.__eraLook ? window.__eraLook() : null; const me = figure(kit, { ch: era9 || heroLook(info.banner, true) }); if (era9) window.__vhFem = era9.base === "woman"; let gk9 = window.__gearKey ? window.__gearKey() : "", gn9 = 0;
  function wearTick() { if (era9 || ++gn9 % 12 || !window.__gearKey) return; const k = window.__gearKey(); if (k === gk9) return; gk9 = k; const ch = me.userData.ch; if (ch && ch.redress && !ch.dead) ch.redress(heroLook(info.banner, true)); }
  // your likeness for the pack screen: the same figure in the same clothes, stood in front of a dark wall and drawn once each time the clothes change
  let like = null; const heroPic = () => {
    try {
      const k = window.__gearKey ? window.__gearKey() : ""; if (like && like.k === k && like.url) return like.url; const R = st.renderer, look = era9 || heroLook(info.banner, true);
      if (!like) { const sc = new THREE.Scene(); sc.background = new THREE.Color(0x15110c); const key = new THREE.DirectionalLight(0xffe2b8, 3.1); key.position.set(-1.6, 2.6, 2.6); const rim = new THREE.DirectionalLight(0x8fb0ff, 1.5); rim.position.set(2.2, 2.2, -2.4); sc.add(key, rim, new THREE.HemisphereLight(0xcabfae, 0x3a2c20, 1.5)); const f = figure(kit, { ch: look }); f.rotation.y = -0.32; sc.add(f); const cam = new THREE.PerspectiveCamera(21.5, 110 / 154, 0.1, 20); cam.position.set(0, 1.12, 5.1); cam.lookAt(0, 0.98, 0); like = { sc, f, cam }; }
      else if (like.f.userData.ch && like.f.userData.ch.redress) like.f.userData.ch.redress(look);
      const ch = like.f.userData.ch; if (ch) { if (ch.set) ch.set("idle", 0); if (ch.m) { ch.m.setTime(0.4); } if (ch.cloak && ch.cloak.tick) try { ch.cloak.tick(0.016); } catch (e) {} } like.sc.updateMatrixWorld(true);
      const pr = R.getPixelRatio(), cv = R.domElement, H = Math.min(462, cv.height), W = Math.round(H * 110 / 154), sz = new THREE.Vector2(), sh = R.shadowMap.enabled; R.getSize(sz);
      R.setRenderTarget(null); R.setScissorTest(true); R.setScissor(0, 0, W / pr, H / pr); R.setViewport(0, 0, W / pr, H / pr); R.shadowMap.enabled = false; R.render(like.sc, like.cam);
      const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(cv, 0, cv.height - H, W, H, 0, 0, W, H);
      R.shadowMap.enabled = sh; R.setScissorTest(false); R.setViewport(0, 0, sz.x, sz.y); like.k = k; like.url = c.toDataURL("image/jpeg", 0.9); return like.url;
    } catch (e) { console.warn("likeness", e); return null; } };
  window.__heroPic = heroPic; st.track({ dispose() { if (window.__heroPic === heroPic) window.__heroPic = null; like = null; } });
  let tallN = 0, tallD = 99;
  let goat9 = null; if (era9 && era9.goat) loadPack("deer").then((p) => { if (!p || !p.gltf || ctlGone()) return; const o = skClone(p.gltf.scene), wm = st.track(new THREE.MeshStandardMaterial({ color: 0xf2eee2, roughness: 0.95 })); o.traverse((m) => { if (m.isMesh) { m.material = wm; m.castShadow = true; m.frustumCulled = false; } }); o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o), sc = 1.15 / Math.max(0.01, bb.max.y - bb.min.y), g2 = new THREE.Group(); o.scale.multiplyScalar(sc); o.scale.x *= 1.25; o.position.y = -bb.min.y * sc; g2.add(o); scene.add(g2); const mixer = new THREE.AnimationMixer(o), acts = {}; p.gltf.animations.forEach((c) => { acts[c.name] = mixer.clipAction(c); }); goat9 = { g: g2, mixer, acts, cur: "" }; }, () => {});
  me.position.set(A.p.x * PX, 0, A.p.y * PX); scene.add(me);
  window.__vhCast = (t) => { const P9 = me.userData.ch && me.userData.ch.pose; if (P9) P9[t === "bow" ? "loose" : "cast"](); };
  let sh9, ca9, crouchK = 0, yaw = 0, pitch = cave ? 0.78 : 0.42, heroYaw = Math.PI, moveAmt = 0, atkPrev = 0, px0 = A.p.x, py0 = A.p.y;
  // start looking down the road you came in on: away from the nearest edge
  { const ex = A.p.x / (W * 16), ey = A.p.y / (H * 16), mx = Math.min(ex, 1 - ex), my = Math.min(ey, 1 - ey);
    if (mx > 0.3 && my > 0.3) yaw = 0; else if (mx < my) yaw = ex < 0.5 ? -Math.PI / 2 : Math.PI / 2; else yaw = ey < 0.5 ? Math.PI : 0;
    // underground and in walled places: never open with a wall between you and the camera, if some other way round is clear
    if (!big) { const shut9 = (x, z) => { const tx = Math.floor(x / T), ty = Math.floor(z / T); if (tx < 0 || ty < 0 || tx >= W || ty >= H) return 1; const q = g[ty][tx]; return q === 2 || q === 7 || q === 1 ? 1 : 0; };
      const sc9 = (y) => { const fx = -Math.sin(y), fz = -Math.cos(y); let n = 0; for (let d = 1; d <= 5; d += 0.5) n -= 3 * shut9(me.position.x - fx * d, me.position.z - fz * d); for (let d = 1; d <= 9; d++) { if (shut9(me.position.x + fx * d, me.position.z + fz * d)) break; n += 1; } return n; };
      const y0 = yaw; let bs = sc9(y0) + 2.5; for (let i = 1; i < 8; i++) { const y = y0 + i * Math.PI / 4, v = sc9(y); if (v > bs) { bs = v; yaw = y; } } }
    heroYaw = yaw + Math.PI; me.rotation.y = heroYaw; }
  followCam(camera, me.position.x, 0, me.position.z, yaw, pitch, 6 * st.distK, 0.45, 0, true);
  window.__vh3dLook = (y, p9) => { yaw = y; if (p9 !== undefined) pitch = p9; heroYaw = yaw + Math.PI; me.rotation.y = heroYaw; };

  // ---------- enemies, items, missiles, effects (pooled) ----------
  const foes = new Map(), itemMeshes = new Map(), projMeshes = new Map(), seenFx = new WeakSet();
  const lookCache = {}, orbC = {}, orbCol = (c) => orbC[c] || (orbC[c] = st.track(new THREE.MeshBasicMaterial({ color: new THREE.Color(c) })));
  function foeLook(e) {
    const t = e.type || "", d = e.d || {}, key = t + "|" + d.col + "|" + d.band + "|" + (e.gar ? d.com ? 3 : d.cap ? 2 : 1 : 0); if (lookCache[key]) return lookCache[key];
    const cloth = hex(d.col, 0x6a4a2a), band = hex(d.band, 0xd94a3a), big = d.big ? 1.16 : 1, ranged = !!d.ranged;
    let o;
    if (e.brl) o = { cloth, cloth2: 0x3a2e24, skin: [0xc89a78, 0x9a6a48, 0xd8b090][Math.floor(rand() * 3)], helm: "bare", weapon: null }; else if (d.kit && KIT_LOOK[d.kit]) o = { cloth, cloth2: 0x2a2018, ch: Object.assign({}, KIT_LOOK[d.kit], { kit: d.kit, weapon: "sword", scale: big, shieldKind: KIT_LOOK[d.kit].shield ? "round" : null }) }; // a Realm's champion wears its Realm
    else if (e.gar) o = { cloth: band, cloth2: 0x241c16, skin: [0xc89a78, 0x9a6a48, 0xd8b090][Math.floor(rand() * 3)], armour: true, metal: d.com ? 0xb89a5a : d.cap ? 0x8a8e96 : 0x5a5e66, tabard: band, helm: d.cap ? "spike" : "cap", weapon: ranged ? "bow" : "sword", shield: ranged || d.com ? null : band, cloak: d.cap ? band : null };
    else if (/ink|unwritten|void|hollow|herald/i.test(t)) o = { cloth, cloth2: 0x141018, skin: 0x3a2a4a, helm: "hood", hoodc: 0x16121e, eyes: VOIDC, weapon: ranged ? null : "sword", cloak: 0x241a34 };
    else if (/scout|wraith|quill|dravik|sable|ironjaw|iron|warden|reaper/i.test(t)) o = { cloth, cloth2: 0x2a2420, armour: true, metal: 0x3a3a40, tabard: band, helm: "spike", weapon: ranged ? "bow" : "sword", shield: ranged ? null : band };
    else if (/knife|shadow|assassin/i.test(t)) o = { cloth, cloth2: 0x1e1e22, helm: "hood", hoodc: shade(cloth, 0.7).getHex(), weapon: "sword" };
    else if (/barrow|ghost|echo/i.test(t)) o = { cloth: 0x6a6e80, cloth2: 0x3a3e50, armour: true, metal: 0x8a90a8, tabard: band, helm: "cap", weapon: "spear", shield: 0x5a6070 };
    else o = { cloth, cloth2: 0x2a2018, skin: [0xc89a78, 0x9a6a48, 0xd8b090][Math.floor(rand() * 3)], helm: rand() < 0.5 ? "hood" : rand() < 0.5 ? "cap" : "bare", hoodc: shade(cloth, 0.6).getHex(), weapon: ranged ? "bow" : "sword", shield: !ranged && rand() < 0.4 ? band : null, armour: d.boss || rand() < 0.2, tabard: d.boss ? band : null };
    o.scale = big; return (lookCache[key] = o);
  }
  const sparks = []; for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTex, color: 0xffd8a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); sparks.push({ s, t: 0 }); }
  let spi = 0; const spark = (x, y, z, col) => { const k = sparks[spi++ % sparks.length]; k.s.position.set(x, y, z); k.s.material.color.set(col || 0xffd8a0); k.s.visible = true; k.t = 0.28; if (st.gfx !== "low") burst.userData.emit(x, y, z, col); };
  const burst = bursts((x) => st.track(x), kit.glowTex, 180), arc = bladeArc((x) => st.track(x)), steel = strikeFx((x) => st.track(x), 200); scene.add(burst, arc, steel);
  // a blow lands: the one who's hit is thrown the way it went and shudders, and steel throws sparks. Held back a beat so it meets the blade, not the button
  const blows = [], still9 = () => !!(window.VHP2 && window.VHP2.still && window.VHP2.still()), few9 = (n) => (st.gfx === "low" ? Math.ceil(n * 0.6) : n);
  function struck(o, e, x, z, drop, dead) {
    const melee = (A.p.atk || 0) > 0, near = Math.hypot(x - HX9, z - HZ9) < 4, big = drop / Math.max(1, e.hpm || e.hp + drop); if (!dead && !melee && big < 0.012) return;
    let dx = x - HX9, dz = z - HZ9; if (e.kx || e.ky) { dx = e.kx; dz = e.ky; }
    blows.push({ t: melee && near ? 0.07 : 0, f: o.f, o, x, z, dx, dz, dead, me: melee && near, fist: !!e.brl, k: clamp(0.85 + big * 2.2, 0.85, 1.6) * (e.d && e.d.boss ? 0.6 : 1) });
  }
  function tickBlows(dt) {
    for (let i = blows.length - 1; i >= 0; i--) { const b = blows[i]; b.t -= dt; if (b.t > 0) continue; blows.splice(i, 1); const ch = b.f.userData.ch, d = Math.hypot(b.dx, b.dz) || 1; if (ch && ch.jolt && !b.dead) ch.jolt(b.dx, b.dz, b.o ? b.o.yaw : heroYaw, b.k); if (b.me && me.userData.ch && me.userData.ch.stick) me.userData.ch.stick(b.dead ? 0.1 : 0.06); if (st.gfx !== "low" || b.f === me) kick.userData.emit(b.x, hgt(b.x, b.z), b.z, 5, 1.5);
      if (!b.fist) steel.userData.sparks(b.x - b.dx / d * 0.35, 1.25, b.z - b.dz / d * 0.35, b.dx, b.dz, 0xffa640, few9(b.dead ? 30 : 20), b.dead ? 1.25 : 1); if (b.me && K2v && K2v.shake && !still9()) K2v.shake(b.dead ? 0.55 : 0.32, 0.24); }
  }
  let hurtAt = A.p.hurtT || 0;
  function meStruck(hx, hz) { // and the same for you
    const h = A.p.hurtT || 0; if (h === hurtAt) return; hurtAt = h; let n = null, nd = 5; for (const e of A.en) if (!e.dead && !e.gone && e.aggro) { const d = Math.hypot(e.x * PX - hx, e.y * PX - hz); if (d < nd) { nd = d; n = e; } }
    const dx = n ? hx - n.x * PX : -Math.sin(heroYaw), dz = n ? hz - n.y * PX : -Math.cos(heroYaw); blows.push({ t: 0, f: me, o: null, x: hx, z: hz, dx, dz, k: 1.35, fist: !!(n && n.brl) }); if (K2v && K2v.shake && !still9()) K2v.shake(0.95, 0.38); if (n) { const o9 = foes.get(n), c9 = o9 && o9.f.userData.ch; if (c9 && c9.stick) c9.stick(0.06); }
  }
  const gemGeo = st.track(new THREE.OctahedronGeometry(0.22, 0)), heartGeo = st.track(new THREE.SphereGeometry(0.16, 8, 6)), arrowGeo = st.track(new THREE.BoxGeometry(0.04, 0.04, 0.75)), orbGeo = st.track(new THREE.SphereGeometry(0.13, 8, 6));
  const gemMats = {}; const gemMat = (c) => gemMats[c] || (gemMats[c] = st.track(new THREE.MeshStandardMaterial({ color: hex(c, 0xffffff), emissive: hex(c, 0xffffff), emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.2 })));
  const heartMat = st.track(new THREE.MeshStandardMaterial({ color: 0xe84a5a, emissive: 0xa02030, emissiveIntensity: 0.8 })), arrowMat = st.track(new THREE.MeshStandardMaterial({ color: 0xe8d8a8, roughness: 0.8 }));
  const orbMat = st.track(new THREE.MeshBasicMaterial({ color: 0xffb070 })), boltMat = st.track(new THREE.MeshBasicMaterial({ color: 0xc8a8ff }));
  const waveRing = new THREE.Mesh(st.track(new THREE.RingGeometry(0.85, 1, 40)), new THREE.MeshBasicMaterial({ color: 0xc8b0ff, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); waveRing.rotation.x = -Math.PI / 2; waveRing.visible = false; scene.add(waveRing);
  // the objective: a soft pillar of light where the quest wants you
  // your goal: a pillar of light you can see over the rooftops, a marker on the screen that never leaves it, and a trail on the ground
  const bAlpha9 = (() => { const c = document.createElement("canvas"); c.width = 4; c.height = 64; const x = c.getContext("2d"), q = x.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, "#000"); q.addColorStop(0.55, "#999"); q.addColorStop(1, "#fff"); x.fillStyle = q; x.fillRect(0, 0, 4, 64); return st.track(new THREE.CanvasTexture(c)); })();
  const beacon = new THREE.Mesh(st.track(new THREE.CylinderGeometry(0.5, 0.5, 1, 12, 1, true)), st.track(new THREE.MeshBasicMaterial({ color: 0xff9a14, alphaMap: bAlpha9, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, fog: false })));
  // a shaft of light has no edge: brightest down the middle, nothing at the sides
  beacon.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("void main() {", "varying float vEd9; void main() {").replace("#include <project_vertex>", "#include <project_vertex>\n vEd9 = dot(normalize((normalMatrix * normal).xz), normalize(-mvPosition.xz));"); sh.fragmentShader = sh.fragmentShader.replace("void main() {", "varying float vEd9; void main() {").replace("#include <alphamap_fragment>", "#include <alphamap_fragment>\n diffuseColor.a *= pow(min(1.0, abs(vEd9)), 3.2);"); };
  beacon.renderOrder = 40; beacon.frustumCulled = false; beacon.visible = false; beacon.userData.hillBaked = 1; scene.add(beacon); let beaconOn = false;
  const goalEl = document.createElement("div"); goalEl.className = "v3-goal"; goalEl.hidden = true; goalEl.innerHTML = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><g class="ar"><path d="M19 0L9 -7V7z"/></g><path class="di" d="M0-10L10 0L0 10L-10 0z"/><path class="pt" d="M0-4.6L4.6 0L0 4.6L-4.6 0z"/></svg><b></b><span></span>'; st.root.appendChild(goalEl);
  const goalAr = goalEl.querySelector(".ar"), goalNm = goalEl.querySelector("b"), goalD = goalEl.querySelector("span"), gV = new THREE.Vector3(); let goal = null;
  const GLV = { full: 0, marker: 1, map: 2, off: 3 }; let gLv = 0; window.__vhGuide = (v) => { const r = api.guide ? api.guide(v) : "full"; gLv = GLV[r] || 0; return r; }; window.__vhGuide();
  function goalScreen() { // pinned over the goal when you can see it, sliding along the edge with an arrow when you can't
    const show = goal && gLv < 2 && !api.inDlg() && !api.sheetOpen(); if (goalEl.hidden === !!show) goalEl.hidden = !show; if (!show) return;
    const W9 = root.clientWidth, H9 = root.clientHeight, dx = goal.x - HX9, dz = goal.z - HZ9, d = Math.hypot(dx, dz);
    gV.set(goal.x, hgt(goal.x, goal.z) + (d > 40 ? 5 : 2.9), goal.z).applyMatrix4(camera.matrixWorldInverse); const back = gV.z > -0.1; gV.applyMatrix4(camera.projectionMatrix); let sx = (gV.x * 0.5 + 0.5) * W9, sy = (0.5 - gV.y * 0.5) * H9; const cx = W9 / 2, cy = H9 / 2; if (back) { sx = W9 - sx; sy = H9 + 400; }
    const port = H9 > W9, L = port ? 40 : 64, R = port ? W9 - 40 : W9 - 64, Tt = port ? 170 : 104, B = port ? H9 - 260 : H9 - 128, off = back || sx < L || sx > R || sy < Tt - 60 || sy > B; let ang = 0;
    if (off) { const vx = sx - cx, vy = sy - cy, k = Math.min(vx > 0 ? (R - cx) / vx : vx < 0 ? (L - cx) / vx : 1e9, vy > 0 ? (B - cy) / vy : vy < 0 ? (Tt - cy) / vy : 1e9); sx = cx + vx * k; sy = cy + vy * k; if (back) { sx = vx < 0 ? L : R; sy = port ? H9 * 0.4 : H9 * 0.42; } if (sx > W9 - 250 && sy > H9 - 250) { sy = H9 - 250 < Tt ? Tt : H9 - 250; if (sx < R - 90) sx = R; } ang = back ? (vx < 0 ? 180 : 0) : Math.atan2(vy, vx) * 180 / Math.PI; } // behind you: whichever way is the shorter turn; and never over the fighting buttons
    else sy = Math.max(sy, port ? 120 : 44);
    goalEl.style.transform = "translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px)"; goalEl.classList.toggle("off", off); if (off) goalAr.setAttribute("transform", "rotate(" + ang.toFixed(0) + ")");
    goalEl.style.opacity = off ? 1 : clamp((d - 2.2) / 2.5, 0, 1); const t9 = d < 995 ? Math.max(1, Math.round(d < 60 ? d : d / 5) * (d < 60 ? 1 : 5)) + " m" : (d / 1000).toFixed(1) + " km"; if (goalD.textContent !== t9) goalD.textContent = t9; const nm9 = d < 12 && !off ? "" : goal.lab; if (goalNm.textContent !== nm9) goalNm.textContent = nm9; /* up close their own name plate says it */
  }
  // the trail: a search over the walkable ground, a few hundred steps a frame so it never costs a stutter. Roads are cheaper, so it keeps to them
  window.__vhA3G = () => ({ route: route && route.P.length, none: route && route.none, lost: route && route.lost, srch: srch && srch.hp.length, beam: beacon.visible && [beacon.scale.x, beacon.scale.y, beacon.material.opacity], chev: chevs.filter((m) => m.visible).length, turn: turnAr.visible, at: route && route.i, P: route && route.P });
  let HX9 = 0, HZ9 = 0, route = null, srch = null, srchT = 0;
  const okT = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const t = g[y][x]; return !(t >= 2 && t <= 7); };
  function openNear(x, y) { for (let q = 0; q < 9; q++) for (let b = -q; b <= q; b++) for (let a = -q; a <= q; a++) if (Math.max(Math.abs(a), Math.abs(b)) === q && okT(x + a, y + b)) return [x + a, y + b]; return null; }
  function routeAsk(hx, hz) {
    const s = openNear(Math.floor(hx / T), Math.floor(hz / T)); let ex = Math.floor(goal.x / T), ey = Math.floor(goal.z / T); if (!s) return; const far = Math.hypot(ex - s[0], ey - s[1]); if (far > 620) { ex = Math.round(s[0] + (ex - s[0]) * 620 / far); ey = Math.round(s[1] + (ey - s[1]) * 620 / far); }
    const e = openNear(ex, ey); if (!e) return; const pad = far > 90 ? 110 : 60, x0 = Math.max(0, Math.min(s[0], e[0]) - pad), y0 = Math.max(0, Math.min(s[1], e[1]) - pad), x1 = Math.min(W, Math.max(s[0], e[0]) + pad), y1 = Math.min(H, Math.max(s[1], e[1]) + pad), w = x1 - x0, h = y1 - y0;
    srch = { x0, y0, w, h, s: (s[1] - y0) * w + s[0] - x0, e: (e[1] - y0) * w + e[0] - x0, ex: e[0] - x0, ey: e[1] - y0, G: new Float32Array(w * h), D: new Uint8Array(w * h), hp: [], gx: goal.x, gz: goal.z, n: 0, dr: !!A.drive }; srch.G[srch.s] = 1; srch.hp.push(0, srch.s);
  }
  const DX8 = [1, -1, 0, 0, 1, 1, -1, -1], DY8 = [0, 0, 1, -1, 1, -1, 1, -1];
  function hPush(A9, f, v) { let i = A9.length; A9.push(f, v); while (i > 0) { const q = ((i / 2 - 1) >> 1) * 2; if (A9[q] <= f) break; A9[i] = A9[q]; A9[i + 1] = A9[q + 1]; i = q; } A9[i] = f; A9[i + 1] = v; }
  function hPop(A9) { const v = A9[1], lv = A9.pop(), lf = A9.pop(), n = A9.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 2; if (c >= n) break; if (c + 2 < n && A9[c + 2] < A9[c]) c += 2; if (A9[c] >= lf) break; A9[i] = A9[c]; A9[i + 1] = A9[c + 1]; i = c; } A9[i] = lf; A9[i + 1] = lv; } return v; }
  function routeStep(n) {
    const q = srch; let done = false;
    for (; n > 0 && q.hp.length; n--) {
      const c = hPop(q.hp); if (q.D[c] & 128) continue; q.D[c] |= 128; if (c === q.e) { done = true; break; } const cx = c % q.w, cy = (c / q.w) | 0, g0 = q.G[c];
      for (let d = 0; d < 8; d++) { const x = cx + DX8[d], y = cy + DY8[d]; if (x < 0 || y < 0 || x >= q.w || y >= q.h) continue; const j = y * q.w + x; if (q.D[j] & 128) continue; const X = x + q.x0, Y = y + q.y0; if (!okT(X, Y)) continue; if (d > 3 && (!okT(X, cy + q.y0) || !okT(cx + q.x0, Y))) continue;
        const t = g[Y][X], g1 = g0 + (d > 3 ? 1.414 : 1) * (t === 1 || t === 9 ? 1 : q.dr ? 1.9 : 1.4) + (q.dr && (!okT(X + 1, Y) || !okT(X - 1, Y) || !okT(X, Y + 1) || !okT(X, Y - 1)) ? 2 : 0); if (q.G[j] && q.G[j] <= g1) continue; q.G[j] = g1; q.D[j] = d + 1; const hx = Math.abs(x - q.ex), hy = Math.abs(y - q.ey); hPush(q.hp, g1 + (Math.max(hx, hy) + 0.414 * Math.min(hx, hy)) * 1.25, j); }
    }
    if (done) { const P9 = []; let c = q.e; while (c !== q.s) { P9.push([(c % q.w + q.x0 + 0.5) * T, (((c / q.w) | 0) + q.y0 + 0.5) * T]); const d = (q.D[c] & 127) - 1; c -= DY8[d] * q.w + DX8[d]; } P9.reverse(); for (let k = 0; k < 2; k++) for (let i = 1; i < P9.length - 1; i++) { P9[i][0] = (P9[i - 1][0] + P9[i][0] * 2 + P9[i + 1][0]) / 4; P9[i][1] = (P9[i - 1][1] + P9[i][1] * 2 + P9[i + 1][1]) / 4; } route = { P: P9, i: 0, gx: q.gx, gz: q.gz, dr: q.dr }; srch = null; }
    else if (!q.hp.length) { route = { P: [], i: 0, gx: q.gx, gz: q.gz, none: 1, dr: q.dr }; srch = null; }
  }
  const NCH = 14, chevG = st.track(new THREE.BufferGeometry()); chevG.setAttribute("position", new THREE.Float32BufferAttribute([-0.34, 0, -0.2, 0, 0, 0.16, 0, 0, 0.42, -0.34, 0, -0.2, 0, 0, 0.42, -0.34, 0, 0.06, 0.34, 0, -0.2, 0, 0, 0.42, 0, 0, 0.16, 0.34, 0, -0.2, 0.34, 0, 0.06, 0, 0, 0.42], 3));
  const chevs = []; for (let i = 0; i < NCH; i++) { const m = new THREE.Mesh(chevG, st.track(new THREE.MeshBasicMaterial({ color: 0xffa012, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))); m.rotation.order = "YXZ"; m.visible = false; m.userData.hillBaked = 1; scene.add(m); chevs.push(m); }
  // on the cart: bigger arrows, further apart, starting past the horse's nose, and one over the horse when the road is behind you
  const arwG = (k) => { const h = new THREE.Shape(), q = k; h.moveTo(0, 1.5 + q * 1.5); h.lineTo(1.05 + q * 1.7, 0.25 - q * 0.6); h.lineTo(0.42 + q, 0.25 - q * 0.6); h.lineTo(0.42 + q, -1.3 - q); h.lineTo(-0.42 - q, -1.3 - q); h.lineTo(-0.42 - q, 0.25 - q * 0.6); h.lineTo(-1.05 - q * 1.7, 0.25 - q * 0.6); h.closePath(); const G = new THREE.ShapeGeometry(h); G.rotateX(Math.PI / 2); return st.track(G); };
  const turnAr = new THREE.Mesh(arwG(0), st.track(new THREE.MeshBasicMaterial({ color: 0xffb42a, transparent: true, opacity: 0.95, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }))); turnAr.renderOrder = 41; turnAr.visible = false; turnAr.userData.hillBaked = 1; turnAr.scale.setScalar(1.25); { const e = new THREE.Mesh(arwG(0.17), st.track(new THREE.MeshBasicMaterial({ color: 0x2a1604, transparent: true, opacity: 0.85, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }))); e.renderOrder = 40; turnAr.add(e); } scene.add(turnAr); let turnOn = false;
  function trailTick(t, hx, hz) {
    const DR = !!A.drive, on9 = DR ? gLv < 3 : !gLv, SP = DR ? 3.6 : 1.7, S0 = DR ? 5.5 : 0, BIG = DR ? 3 : 1; turnAr.visible = false; if (DR && srchT > 20) srchT = 20;
    if (srch) { const t0 = performance.now(); do routeStep(400); while (srch && performance.now() - t0 < 2.2); }
    if (goal && on9 && !srch && (srchT -= 1) <= 0 && (!route || !!route.dr !== DR || Math.hypot(route.gx - goal.x, route.gz - goal.z) > 6 || route.lost)) { srchT = 70; routeAsk(hx, hz); }
    const R9 = goal && on9 && route && !route.none && Math.hypot(route.gx - goal.x, route.gz - goal.z) < 6 ? route : null, gd = goal ? Math.hypot(goal.x - hx, goal.z - hz) : 0; let used = 0;
    if (R9 && gd > 5) {
      let b = R9.i, bd = 1e9; for (let i = Math.max(0, R9.i - 12); i < Math.min(R9.P.length, R9.i + 40); i++) { const d = Math.hypot(R9.P[i][0] - hx, R9.P[i][1] - hz); if (d < bd) { bd = d; b = i; } } R9.i = b; R9.lost = bd > (DR ? 16 : 11) || (b >= R9.P.length - 4 && gd > 16);
      if (DR && R9.P.length > 2) { // which way is the road from here? shown until the cart is pointing down it
        const q = R9.P[Math.min(R9.P.length - 1, b + 9)], w9 = Math.atan2(q[0] - hx, q[1] - hz), o9 = Math.abs(Math.atan2(Math.sin(w9 - A.drive.h), Math.cos(w9 - A.drive.h))); turnOn = o9 > (turnOn ? 0.45 : 0.8);
        if (turnOn && !api.inDlg()) { const b9 = Math.sin(t * 5) * 0.25; turnAr.position.set(hx + Math.sin(w9) * b9 + Math.sin(A.drive.h) * 1.2, hgt(hx, hz) + 3.5, hz + Math.cos(w9) * b9 + Math.cos(A.drive.h) * 1.2); turnAr.rotation.y = w9; turnAr.visible = true; } }
      if (!R9.lost || (DR && bd < 60)) { let s = S0 - ((t * (DR ? 2.6 : 1.5)) % SP) + SP, i = b, acc = 0; while (used < NCH && i < R9.P.length - 1) { const a = R9.P[i], c = R9.P[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 0.01; if (acc + l >= s) { const f = (s - acc) / l, x = a[0] + (c[0] - a[0]) * f, z = a[1] + (c[1] - a[1]) * f, m = chevs[used], ux = (c[0] - a[0]) / l, uz = (c[1] - a[1]) / l; m.position.set(x, hgt(x, z) + (DR ? 0.16 : 0.1), z); m.scale.set(BIG, 1, BIG); m.rotation.y = Math.atan2(ux, uz); m.rotation.x = -Math.atan((hgt(x + ux * 0.5, z + uz * 0.5) - hgt(x - ux * 0.5, z - uz * 0.5))); m.material.opacity = (DR ? 0.95 : 0.85) * clamp((s - S0) / 2.4, 0, 1) * clamp((S0 + NCH * SP - s) / 8, 0, 1); m.visible = true; used++; s += SP; } else { acc += l; i++; } } }
    }
    for (let i = used; i < NCH; i++) chevs[i].visible = false;
  }

  // particles (ash, snow, motes) and the Void glow on the horizon
  const fx = cave ? particles(st, "dust", 120, 40, 6) : particles(st, P.fx, info.realm === "frost" ? 400 : 200, 70, info.realm === "storm" ? 18 : 12, P.fxc); scene.add(fx);
  // shafts of low sun past the trees and roofs, in the Realms that wear the photographed surfaces (rays.js)
  const rays9 = PHOTO.on && !P.roofed && L.sky ? makeRays({ track: (x) => st.track(x), scene, sun: L.sun, T, n: st.coarse ? 9 : 14, hgt: HC ? hgt : () => 0, k: () => Math.min(1.1, L.sun.intensity / Math.max(0.5, tod.sunI || 2.5)) * (tod.moon ? 0.12 : 0.4) * (1 + 0.6 * (tod.mist || 0)),
    tile: (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return false; const t = g[y][x]; return t === 2; }, wall: (x, y) => { const t = at(x, y); return t === 4 || t === 5 || t === 6 || t === 7; }, free: (x, y) => { const t = at(x, y); return t === 0 || t === 1 || t === 8 || t === 9; } }) : null;
  const wx = !cave && !P.roofed && L.sky ? makeWeather({ st, scene, camera, realm: info.realm, L, sky: L.sky, range: L.range, fx, fxKind: P.fx, base: tod.base }) : null;
  // rooms and caves: the same sun, moon and weather, let in through windows, cracks and the way out (indoors.js)
  let indoor = null; if (cave) try { const q9 = { st, scene, camera, kit, art, L, Lamp, realm: info.realm, P, hour: () => (api.tod ? api.tod() : 12), day: () => (window.__vhDay ? window.__vhDay() : 14), buried: !!(api.buried && api.buried(A)) };
    if (room9 && room9.light) { indoor = roomLight(Object.assign(q9, { R: room9.light })); for (const o of exits) if (o.veil) o.veil.visible = false; } // the doorway shows the street now, so it needs no marker over it
    else if (!room9) { const s9 = rng("sky9" + (sp.name || "") + W); indoor = caveLight(Object.assign(q9, { rnd: s9, T, W, H, torches: caveT, noCracks: sp.th !== "cave", open: (x, y) => at(x, y) === 0 || at(x, y) === 1, mouths: exits.filter((o) => !api.daylit || api.daylit(o.e)).map((o) => ({ x: o.x, z: o.z, veil: o.veil, pool: o.pool })) })); } } catch (e) { console.warn("indoors", e); }
  if (window.__vh) window.__vhIn = indoor;
  // what the place sounds like (worldsound.js): who and what is near is looked up four times a second, the feet every frame
  const SND = window.VHSND || null, snd9 = SND ? SND.place() : null, ST9 = { x: 0, z: 0, people: [], water: 99, fire: 99, trees: 0, out: !cave && !P.roofed, room: room9 ? sp.room9 : null, asleep: !!(room9 && room9.light && room9.light.asleep), cave: cave && !room9, realm: info.realm }; let sndT = 0, wkT = 2;
  if (snd9) { st.track({ dispose: () => snd9.stop() }); ["step_" + (room9 && sp.room9 !== "arena" ? "wood" : cave ? "stone" : "grass"), "step_dirt", "step_stone"].forEach(SND.want); }
  const footing = (hx, hz) => { const X = Math.floor(hx / T), Z = Math.floor(hz / T), t = at(X, Z); if (room9) return sp.room9 === "arena" ? "dirt" : "wood"; if (cave) return t === 3 ? "water" : "stone"; if (t === 3 || (A.wet9 > 0.3)) return "water"; if (t === 1 && wetTile(X, Z)) return "wood"; if ((t === 1 || t === 9) && puddleAt(hx, hz, PUD(info.realm)) > 0.5) return "water"; const wa = wx && wx.amt ? wx.amt : {}, pv = t === 9 || (inTownT && inTownT[Z * W + X] === 2) || (t === 1 && !over && info.type && info.type !== "village"); if (pv) return "stone"; if (wa.snow > 0.45 || info.realm === "frost") return "snow"; return t === 1 ? "dirt" : wa.wet > 0.8 && t !== 0 ? "dirt" : "grass"; };
  function soundTick(dt, hx, hz, spd, ride, talk) {
    if (!snd9) return; if (spd > 0.4 && spd < 40 && !A.job && !A.climb && !rideNow9) SND.walk(spd * dt, footing(hx, hz), { ride, soft: !!(api.sneaking && api.sneaking()), run: spd > 4.6 });
    ST9.x = hx; ST9.z = hz; if (frameN % 30 === 0) { const h9 = api.tod ? api.tod() : 12; ST9.dawn = h9 > 5 && h9 < 8; ST9.town = info.type && info.type !== "over" ? true : TOWNS.some((q) => hx / T > q.ox - 6 && hz / T > q.oy - 6 && hx / T < q.ox + q.w + 6 && hz / T < q.oy + q.h + 6); } ST9.yaw = yaw; ST9.talk = talk; ST9.night = cave ? 0 : tod.night || 0; if (wx) { ST9.wind = Math.min(1, wx.amt.wind / 9); ST9.rain = wx.amt.wet > 0.05 ? wx.amt.amt : 0; }
    sndT -= dt; if (sndT <= 0) { sndT = 0.25; const Q = ST9.people; Q.length = 0; const add = (x, z, f) => { if (Math.abs(x - hx) < 30 && Math.abs(z - hz) < 30) Q.push({ x, z, f: !!(f && f.userData.fem9) }); }; for (const o of npcs) if (o.fig && o.fig.visible && !(o.n.vis && !o.n.vis()) && !o.n.chest && !o.n.down) add(o.x, o.z, o.fig); for (const c of crowd) add(c.x, c.z, c.f);
      let f9 = 99; for (const l of kit.lits || []) { if (!l.f.parent) continue; const p = l.f.position, dx = p.x - hx, dz = p.z - hz; if (Math.abs(dx) < 14 && Math.abs(dz) < 14) f9 = Math.min(f9, Math.hypot(dx, dz) + (l.f.scale.x > 1.3 || p.y < 1.4 ? 0 : 3)); } if (room9 && room9.light && room9.light.fires) for (const q of room9.light.fires) f9 = Math.min(f9, Math.hypot(q.x - hx, q.z - hz)); ST9.fire = f9;
      if (ST9.out) { const X = Math.floor(hx / T), Z = Math.floor(hz / T); let w9 = 99, tr = 0; for (let j = -9; j <= 9; j++) for (let i = -9; i <= 9; i++) { const x = X + i, y = Z + j; if (x < 0 || y < 0 || x >= W || y >= H) continue; const t = g[y][x]; if (t === 3) w9 = Math.min(w9, Math.hypot(i, j) * T); else if (t === 2 && !(inTownT && inTownT[y * W + x])) tr++; } ST9.water = w9; ST9.trees = info.realm === "ember" ? Math.min(0.3, tr / 60) : Math.min(1, tr / 34); } }
    // the yards at work: axes, picks, sickles and looms from where the foreman stands, by day
    wkT -= dt; if (wkT <= 0) { wkT = 0.7 + Math.random() * 1.5; if (ST9.out && ST9.night < 0.35 && !A.job) { const F9 = npcs.filter((o) => o.n.jobm && Math.hypot(o.x - hx, o.z - hz) < 46); const o = F9[Math.floor(Math.random() * F9.length)]; if (o && o.n.jobm !== "smith") { const k9 = { woodcutter: "chop", miner: "pick", farmer: "sickle", weaver: "loom", baker: "knead", cart: "crate" }[o.n.jobm]; if (k9) SND.at(k9, o.x + 3, o.z + 3, 0.6); } } }
    snd9.tick(dt, ST9);
  }
  // small life and moving air (life.js)
  let life = null; if (!cave && !P.roofed) try { life = makeLife({ st, scene, camera, realm: info.realm, hgt, wx, sun: L.sun, hemi: L.hemi, night: () => tod.night, mist: () => tod.mist || 0,
    tile: (x, z) => { const X = Math.floor(x / T), Z = Math.floor(z / T), t = at(X, Z); return t === 3 ? "water" : t === 1 || t === 9 ? "path" : t !== 0 && t !== 8 ? "" : (inTownT && inTownT[Z * W + X] === 2) || capT[Z * W + X] ? "path" : "grass"; },
    lamps: (x, z) => { const o = []; for (const f of kit.lits || []) { let q = f.f; if (!q.parent) continue; f.f.getWorldPosition(lnv); if (Math.abs(lnv.x - x) < 13 && Math.abs(lnv.z - z) < 13) o.push([lnv.x, lnv.z, lnv.y]); if (o.length > 5) break; } for (const k in LAMPS) { const l = LAMPS[k]; if (o.length > 6) break; if (l[3] > 0.8 && Math.abs(l[0] - x) < 13 && Math.abs(l[1] - z) < 13) o.push([l[0], l[1], hgt(l[0], l[1]) + 2.15]); } return o; } }); } catch (e) { console.warn("life", e); }
  if (window.__vh) window.__vhLife = life;
  // the Frostbound Titans (titan.js): the ice, the step, the climb. index.html says where and when
  let titans = null; if (sp.titans && sp.titans.length) try { titans = makeTitans({ st, scene, kit, camera, hgt, T, me, list: sp.titans, fog: () => scene.fog, sun: L.sun, hemi: L.hemi, shake: (a, s) => { if (K2v && K2v.shake && !still9()) K2v.shake(a, s); }, stepping: (i) => sp.ttnEv && sp.ttnEv("step", i), landed: (i, d) => sp.ttnEv && sp.ttnEv("land", i, d),
    moved: (i, x, z) => { if (sp.ttnEv) sp.ttnEv("moved", i); for (const q of npcs) if (q.n.ttn === i) { q.x = q.n.px * PX; q.z = q.n.py * PX; } } }); } catch (e) { console.warn("titans", e); }
  if (window.__vh) window.__vhTitans = titans;
  if (!cave && info.voidNear > 0.15) { const vs = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.coldTex, color: VOIDC, transparent: true, opacity: 0.5 * info.voidNear, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); vs.scale.set(120, 60, 1); vs.position.set(W * T / 2 - 40, 20, -150); scene.add(vs); }
  // grass tufts on High
  if (!cave && st.gfx !== "low" && !big) {
    const tint = GRASS_TINT[info.realm] || [0x6a8a3a, 0x9aa84a];
    const n = Math.min(over ? 5000 : 2600, Math.round(W * H * (st.coarse ? 0.9 : 1.6)));
    const gf = grassField((x) => st.track(x), n, () => { const x = Math.floor(rand() * W), y = Math.floor(rand() * H), t = g[y][x]; if (t !== 0 && t !== 8) return null; const gx = (x + rand()) * T, gz = (y + rand()) * T; if (capT[y * W + x] && !/light|spirit/.test(info.realm)) return null; return [gx, hgt(gx, gz), gz]; }, tint[0], tint[1]);
    if (gf) { scene.add(gf); st.onGfx.push((q) => { gf.visible = q !== "low"; }); }
  }

  // ---------- towns built into the open world look as they do when you enter them from the map (14 Nov) ----------
  // same trees and flower beds (the grid carries them), grass underfoot, cobbled streets in towns and castles, and the
  // clearer town air once you're inside
  const townBox = [];
  if (big && sp.SP) {
    for (const q of sp.SP) { const z = q.stamp; if (!z || !z.ts) continue; townBox.push({ x0: z.ox, y0: z.oy, x1: z.ox + z.ts.w, y1: z.oy + z.ts.h, town: !!(q.s && q.s.type && q.s.type !== "village") }); }
    if (!cave && townBox.some((b) => b.town)) {
      const cMat = st.track(groundMat(art, GT, "cobble", PUD(info.realm), null, info.realm === "frost")); cMat.polygonOffset = true; cMat.polygonOffsetFactor = -1; cMat.polygonOffsetUnits = -2;
      for (const b of townBox) if (b.town) { const m = new THREE.Mesh(st.track(groundGeo(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0)), cMat); m.position.y = 0.012; m.receiveShadow = true; m.userData.hillBaked = 1; scene.add(m); }
    }
  }
  // grass grows wherever you go, towns included (Medium and High)
  let ring = null;
  if (big && !cave && st.gfx !== "low") {
    const tint = GRASS_TINT[info.realm] || [0x6a8a3a, 0x9aa84a], dn = { frost: 0.3, shadow: 0.5, ember: 0.42, metal: 0.5, stone: 0.75 }[info.realm] || 0.95;
    ring = grassRing((x) => st.track(x), st.gfx === "high" ? (st.tier === "ultra" ? 116 : st.coarse ? 68 : 84) : 44, st.gfx === "high" ? 0.5 : 0.62, (x, z, h) => { const tx = Math.floor(x / T), tz = Math.floor(z / T); if (tx < 0 || tz < 0 || tx >= W || tz >= H) return null; const t = g[tz][tx], k = tz * W + tx; if ((t !== 0 && t !== 8) || (inTownT && inTownT[k] === 2 && (g[tz][tx] !== 8)) || (capT[k] && !/light|spirit/.test(info.realm))) return null; if (h > ((inTownT && inTownT[k]) ? 1 : dn) * (0.5 + 1.3 * vnoise(x * 0.11, z * 0.11))) return null; return hgt(x, z); }, tint[0], tint[1]);
    scene.add(ring); st.onGfx.push((q) => { ring.visible = q !== "low"; });
  }
  st.lampMax = st.gfx === "low" ? 2 : st.coarse ? 4 : 6; // a fixed number of real lights: lamps.js
  // dust, ash or snow from feet, hooves and wheels
  const kick = footDust((x) => st.track(x), kit.glowTex, info.realm === "frost" && !cave ? 0xdfe8f0 : cave ? 0x5a5450 : mix(P.path, 0xb0a48c, 0.35), st.coarse ? 80 : 130); scene.add(kick); let kickT = 0;
  function kickTick(dt, hx, hz, spd, ride) {
    kick.userData.tick(dt, 0.55 + 0.45 * (1 - tod.night), st.canvas.height * 0.9); if (st.gfx === "low" || p9k(spd, ride)) return; kickT -= dt; if (kickT > 0) return; kickT = ride ? 0.07 : 0.15; const y = hgt(hx, hz), t = at(Math.floor(hx / T), Math.floor(hz / T)), pv = t === 9 || (inTownT && inTownT[Math.floor(hz / T) * W + Math.floor(hx / T)] === 2);
    kick.userData.emit(hx, y, hz, pv ? 1 : ride ? 3 : 2, ride ? 1.7 : pv ? 0.6 : 0.9);
  }
  const p9k = (spd, ride) => spd < (ride ? 3.5 : 3.0) || spd > 40;
  const fogBase = scene.fog ? scene.fog.color.clone() : null, fogTown = scene.fog ? new THREE.Color(townTone(P, info.realm).fog) : null; let townK = 0, gradeTown = false;
  function townAir(dt, hx, hz) {
    if (!townBox.length || !scene.fog) return; const tx = hx / T, tz = hz / T; let k = 0, tn = false;
    for (const b of townBox) { const d = Math.max(b.x0 - tx, tx - b.x1, b.y0 - tz, tz - b.y1), kk = clamp(1 - d / 10, 0, 1); if (kk > k) { k = kk; tn = b.town; } }
    townK = lerp(townK, k, Math.min(1, dt * 1.5)); twn.k = tn ? townK : 0;
    scene.fog.density = lerp(0.02, tn ? 0.011 : 0.014, townK);
    if (fogBase) scene.fog.color.copy(fogBase).lerp(tn ? fogTown : fogBase, townK);
    const want = tn && townK > 0.6 ? true : townK < 0.4 ? false : gradeTown; if (want !== gradeTown) { gradeTown = want; st.setGrade(info.realm, { town: want }); }
  }

  // ---------- DOM overlays: damage numbers, health bars, item names, the Use button, the hurt flash ----------
  const root = st.root, flEls = [], hbEls = [];
  for (let i = 0; i < 14; i++) { const d = document.createElement("div"); d.className = "v3-fl"; d.hidden = true; root.appendChild(d); flEls.push(d); }
  for (let i = 0; i < 10; i++) { const d = document.createElement("div"); d.className = "v3-hb"; d.hidden = true; d.innerHTML = "<i></i><span></span>"; root.appendChild(d); hbEls.push(d); }
  const tagEl = document.createElement("div"); tagEl.className = "v3-tag"; tagEl.hidden = true; root.appendChild(tagEl);
  const nameEls = []; for (let i = 0; i < 3; i++) { const d = document.createElement("div"); d.className = "v3-tag v3-nm"; d.hidden = true; root.appendChild(d); nameEls.push(d); }
  const byD = [];
  const barkEl = document.createElement("div"); barkEl.className = "v3-bark"; barkEl.hidden = true; root.appendChild(barkEl);
  const barkPool = (BARKS[info.realm] || []).concat(BARKS.any || []); let barkO = null, barkT = 0;
  const hurtEl = document.createElement("div"); hurtEl.className = "v3-hurt"; root.appendChild(hurtEl);
  const fortEl = document.createElement("div"); fortEl.className = "v3-fort"; fortEl.hidden = true; root.appendChild(fortEl); const gripEl = document.createElement("div"); gripEl.className = "v3-grip"; gripEl.innerHTML = "<i></i>"; gripEl.hidden = true; root.appendChild(gripEl);
  const useBtn = document.createElement("button"); useBtn.className = "v3-use"; useBtn.hidden = true; root.appendChild(useBtn);
  // the scene's buttons sit hidden in .v3-top and show up in the corner menu; the stick pushed to its rim runs (no Run button)
  const top = st.$(".v3-top");
  top.innerHTML = info.siteId ? '<button data-v="menu">' + esc(info.menuLabel || "Town menu") + "</button>" : "";
  // the open world: a visible way to the world map for quick travel (third person is the default way to play)
  if (over) { const mq = document.createElement("button"); mq.className = "v3-mapq"; mq.setAttribute("data-v", "map"); mq.innerHTML = "Map<small>quick travel</small>"; st.root.appendChild(mq); st.track({ dispose: () => mq.remove() }); }
  st.gfxButton();
  const host = api.host();
  st.menuSrc = () => {
    const out = [], hb = host && host.querySelectorAll("#ahud .abtns button"), ic = { agear: "agear", quest: "quest", askills: "askills", abuild: "abuild", await: "await", aleave: "aleave", wkcraft: "wkcraft", wkfind: "wkfind", army: "army", mpopen: "mpopen" };
    (hb ? [...hb] : []).forEach((b) => {
      if (b.hidden || b.style.display === "none") return; let a = b.getAttribute("data-act") || (b.id === "sneakbtn" ? "sneak" : ""); if (b.getAttribute("data-a") === "party") a = "army";
      const sneak = b.id === "sneakbtn";
      out.push({ id: a, label: b.textContent.trim(), icon: sneak ? "sneak" : ic[a] || "dot", run: () => b.click(), on: sneak ? () => /ing$/i.test(b.textContent.trim()) : null });
    });
    return out;
  };
  st.menuToggles = [{ label: "Auto-run", sub: "Walks on by itself; steer with the camera", icon: "auto", on: () => autoRun, run: () => { autoRun = !autoRun; if (autoRun) st.msg("Auto-run: steer with the camera. Touch the stick to take over.", 2.6); } }];
  // the objective tracker (the 2D HUD's #aobj, restyled top-left under the hearts) fades when nothing has changed for a while
  const objEl = document.getElementById("aobj"), heartsEl = document.getElementById("ahearts");
  const vit = makeVitals(root, true), breadEl = document.getElementById("abread"); if (heartsEl) heartsEl.parentNode.insertBefore(vit.el, heartsEl); st.track({ dispose: () => { vit.dispose(); if (breadEl) breadEl.classList.remove("vt-need"); } });
  let objKey = "", objT = 0, toastK = "", toastT = 0;
  const toastEl = document.getElementById("atoast");
  if (toastEl) st.track({ dispose: () => toastEl.classList.remove("v3-tfade") });
  if (big) st.track({ dispose: () => { for (const c of live.values()) dropChunk(c); live.clear(); } });
  const objShow = (secs) => { objT = performance.now() + (secs || 6) * 1000; if (objEl) objEl.classList.add("v3-objon"); };
  const objPoke = (e) => { e.stopPropagation(); objShow(6); if (e.currentTarget === objEl) { e.preventDefault(); setTimeout(() => api.quests(), 30); } };
  if (objEl) { st.listen(objEl, "pointerdown", objPoke); st.listen(heartsEl, "pointerdown", objPoke); st.track({ dispose: () => objEl.classList.remove("v3-objon") }); }
  fadeKeys(st.$(".v3-keys"));
  st.$(".v3-keys").innerHTML = "WASD walk · Shift run · mouse look · click strike · Space dodge<br>C crouch · E use · R shoot · Q cast · T lock on · M map · Esc menu";
  // too much ale: the picture goes soft and doubles, and the horizon won't sit still. The buttons and health stay sharp
  let dkOn = false, dkT = 0, dkF = 0; const dkCalm = !!(window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches);
  function drunkLook(dt) {
    const k = window.__vhDrunk ? window.__vhDrunk() : 0, el = st.renderer.domElement; if (!k) { if (dkOn) { dkOn = false; el.style.filter = el.style.transform = ""; } return; } dkOn = true; dkT += dt; dkF -= dt;
    if (!dkCalm) { camera.rotateZ(Math.sin(dkT * 0.9) * 0.13 * k); camera.rotateY(Math.sin(dkT * 0.63 + 1) * 0.07 * k); camera.rotateX(Math.sin(dkT * 1.1) * 0.03 * k); }
    if (dkF <= 0) { dkF = 0.06; const b = k * (3.2 + (dkCalm ? 0 : Math.sin(dkT * 1.7) * 1.3)); el.style.filter = "blur(" + b.toFixed(2) + "px) saturate(" + (1 + k * 0.5).toFixed(2) + ")"; el.style.transform = "scale(" + (1 + k * 0.03).toFixed(3) + ")"; } }
  let autoRun = false, useAct = null, hintShown = false, fallK = 0, fallT9 = 0, fallYaw = 0;
  try { hintShown = localStorage.getItem("vh3d-hint-area") === "1"; } catch (e) {}
  st.listen(root, "click", (e) => {
    const b = e.target.closest("[data-v]"); if (!b) return; const v = b.getAttribute("data-v"); e.stopPropagation();
    if (v === "menu") api.openPlace(null);
    else if (v === "map") { inp.keys = {}; api.leave(); }
  });
  st.listen(useBtn, "pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); doUse(); });
  // what the Use button does from here: talk / open / enter / parley from the sim, or a door into the town's menus
  function refreshUse(hx, hz) {
    { const tk = api.takeInfo ? api.takeInfo() : null; if (tk) { nearDoor = null; useAct = { l: tk.l, n: tk.n, take: 1 }; const k2 = tk.l + "|" + tk.n; if (k2 !== (useBtn._k || "")) { useBtn._k = k2; useBtn.innerHTML = esc(tk.l) + "<small>" + esc(tk.n) + "</small>"; } return; } }
    const u = api.useInfo(); nearDoor = null;
    if (!u && doors.length) { let bd = 9; for (const dr of doors) { const d = Math.hypot(dr.x - hx, dr.z - hz); if (d < dr.r && d < bd) { bd = d; nearDoor = dr; } } }
    const act = u ? { l: u.l, n: u.n } : nearDoor ? { l: "Go in", n: nearDoor.label, door: nearDoor } : nearParty ? { l: "Talk", n: nearParty.q.name.split(" · ")[0], party: nearParty.q.talk } : null;
    if (!act && over && wildOn) { const c = wildCarcass(hx, hz); if (c) { useAct = { l: "Butcher", n: WNAME[c.k], butcher: c }; const k2 = "B|" + c.k; if (k2 !== (useBtn._k || "")) { useBtn._k = k2; useBtn.innerHTML = "Butcher<small>" + esc(WNAME[c.k]) + "</small>"; } return; } }
    if (!act && over && api.gatherInfo) { const c = api.gatherInfo(); if (c) { useAct = { l: c.l, n: c.n, gather: 1 }; const k2 = c.l + "|" + c.n; if (k2 !== (useBtn._k || "")) { useBtn._k = k2; useBtn.innerHTML = esc(c.l) + "<small>" + esc(c.n) + "</small>"; } return; } }
    if (!act && over && api.climbInfo) { const c = api.climbInfo(); if (c) { useAct = { l: c.l, n: c.n, climb: 1 }; const k2 = c.l + "|" + c.n; if (k2 !== (useBtn._k || "")) { useBtn._k = k2; useBtn.innerHTML = esc(c.l) + "<small>" + esc(c.n) + "</small>"; } return; } }
    const key = act ? act.l + "|" + act.n : "";
    if (key !== (useBtn._k || "")) { useBtn._k = key; useBtn.innerHTML = act ? esc(act.l) + (act.n ? "<small>" + esc(act.n) + "</small>" : "") : ""; }
    useAct = act;
  }
  // E / the button: re-check first, so a press right after arriving (or on a slow frame) still acts on what is here now
  function doUse() { refreshUse(A.p.x * PX, A.p.y * PX); if (!useAct) return; if (useAct.door) { api.sfx("door"); inp.keys = {}; api.openPlace(useAct.door.key, useAct.door.sid); } else if (useAct.party) { inp.keys = {}; api.partyUse(useAct.party); } else if (useAct.take) { api.take(); refreshUse(A.p.x * PX, A.p.y * PX); } else if (useAct.climb) { inp.keys = {}; api.climb(); } else if (useAct.butcher) { wildButcher(useAct.butcher); refreshUse(A.p.x * PX, A.p.y * PX); } else if (useAct.gather) { api.gather(); refreshUse(A.p.x * PX, A.p.y * PX); } else api.use(); }
  inp.blocked = () => api.sheetOpen(); inp.free = () => api.inDlg();
  // ---------- dodge, crouch and lock-on ----------
  let dodgeT = 0, dodgeCd = 0, dodgeV = null, lockE = null;
  function dodge() { if (dodgeCd > 0 || api.inDlg() || A.p.climb) return; const mv = moveIntent(inp, yaw); dodgeV = mv.amt > 0.1 ? { x: mv.x / mv.amt, z: mv.z / mv.amt } : { x: -Math.sin(heroYaw), z: -Math.cos(heroYaw) }; dodgeT = 0.3; if (window.__vhDodged) window.__vhDodged(); dodgeCd = 0.85 * (1 - (api.agi ? api.agi() : 0)); A.p.inv = Math.max(A.p.inv || 0, 0.34); api.sfx("swing"); if (window.__prac && A.en.some((e) => e.aggro && !e.dead && !e.gone && Math.hypot(e.x - A.p.x, e.y - A.p.y) < 90)) window.__prac("agi", 1.2); }
  function lockOn() { if (lockE) { lockE = null; inp.lock = null; return; } let best = null, bs = 1e9; const fx = -Math.sin(yaw), fz = -Math.cos(yaw); for (const e of A.en) { if (e.dead || e.gone || e.yield) continue; const dx = e.x * PX - A.p.x * PX, dz = e.y * PX - A.p.y * PX, d = Math.hypot(dx, dz); if (d > 26) continue; const s = d * (1.7 - (dx * fx + dz * fz) / (d || 1)); if (s < bs) { bs = s; best = e; } } lockE = best; if (!best) st.msg("Nobody near enough to lock on to.", 1.4); }
  const rbD = document.createElement("button"), rbC = document.createElement("button"); rbD.className = "v3-rb v3-dodge"; rbD.setAttribute("aria-label", "Dodge"); rbD.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 17c3-8 9-11 15-9M15 4l4 4-5 3M4 21h7"/></svg>'; rbC.className = "v3-rb v3-crouch"; rbC.setAttribute("aria-label", "Crouch"); rbC.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="2.4"/><path d="M8 10l5 2-2 5 4 4M13 12l5-1M11 15l-5 1-1 5"/></svg>';
  const rbH = document.createElement("button"); rbH.className = "v3-rb v3-horse"; rbH.hidden = true; rbH.setAttribute("aria-label", "Ride"); rbH.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 21c0-6 1-9 4-11l-1-5 3 2c4 0 6 3 8 7l-2 3-4-2c-1 2 1 4 1 6M13 9.5h.01M10 10c-3 1-5 3-6 6"/></svg>'; root.appendChild(rbH); st.listen(rbH, "pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); api.horse.toggle(); });
  let steed = null, steedK = "", steedW = 0; const seatQ = new Map();
  function horseTick(dt, hx, hz, mps) {
    const k = api.horse ? api.horse.has() : "", on = !!k && api.horse.on(); if (rbH.hidden !== !k) rbH.hidden = !k; if (rbH._on !== on) { rbH._on = on; rbH.classList.toggle("on", on); root.classList.toggle("v3-riding", on); }
    if (on && steedK !== k) { steedK = k; if (steed) scene.remove(steed.g); steed = null; mountMesh(k, (h) => { if (steedK !== k) return; steed = h; scene.add(h.g); h.step = (i, gal) => { if (window.VHSND && !api.sheetOpen()) VHSND.hoof(footing(me.position.x, me.position.z), i, gal, h.mps); }; }); }
    if (!steed) return false; steed.g.visible = on; if (!on) { const c9 = me.userData.ch; if (c9 && c9.onHorse) { c9.onHorse = false; unseat(me); } return false; } steed.g.position.set(hx, 0, hz); steed.g.rotation.y = heroYaw; const was9 = steed.mps; steed.tick(dt, mps); if (mps > 5) steed.ran = 1; if (steed.ran && steed.mps < 0.5 && was9 >= 0.5) { steed.ran = 0; if (window.VHSND) { VHSND.play("tack", 0.32); if (Math.random() < 0.12) VHSND.neigh(0.3, { wait: 0.3 }); } } return true; }
  // a rider's legs: bent once and held there, whatever the walk cycle wants
  function sitUp(f) { const L = []; let s = seatQ.get(f); if (!s) { f.updateMatrixWorld(true); const fq = f.getWorldQuaternion(new THREE.Quaternion()), ax = new THREE.Vector3(), az = new THREE.Vector3(), pq = new THREE.Quaternion(), rq = new THREE.Quaternion(); s = []; for (const [n, a, b] of [["UpperLegL", -1.05, 0.42], ["UpperLegR", -1.05, -0.42], ["LowerLegL", 1.2, 0], ["LowerLegR", 1.2, 0]]) { const o = f.getObjectByName(n); if (!o) continue; for (const [v, g] of [[ax.set(1, 0, 0), a], [az.set(0, 0, 1), b]]) { if (!g) continue; o.parent.getWorldQuaternion(pq); rq.setFromAxisAngle(v.applyQuaternion(fq), g); o.quaternion.premultiply(pq.clone().invert().multiply(rq).multiply(pq)); o.updateMatrixWorld(true); } s.push([o, o.quaternion.clone()]); } seatQ.set(f, s); return; } for (const [o, q] of s) o.quaternion.copy(q); void L; }
  root.appendChild(rbD); root.appendChild(rbC); st.listen(rbD, "pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); dodge(); }); st.listen(rbC, "pointerdown", (e) => { e.stopPropagation(); e.preventDefault(); api.sneak && api.sneak(); });
  inp.onKey = (k) => {
    if (k === "e" || k === "f") doUse();
    else if (k === " ") dodge(); else if (k === "c" || k === "control") { if (api.sneak) api.sneak(); } else if (k === "r") api.shoot && api.shoot(); else if (k === "q") api.cast && api.cast(); else if (k === "t" || k === "tab") lockOn();
    else if (k === "m") { inp.keys = {}; api.leave(); }
    else if (k === "escape") { if (api.inDlg()) api.closeDlg(); else st.menu.toggle(); }
  };
  if (!hintShown) { setTimeout(() => { if (!api.inDlg()) st.msg(st.coarse ? "Left thumb: move · drag on the right: look · the big buttons strike and talk" : "WASD to walk · mouse to look · click to strike · Space to dodge · C to crouch · E to use", 5); }, 1200); try { localStorage.setItem("vh3d-hint-area", "1"); } catch (e) {} }

  // ---------- light to hide from (John, 27 Dec): how lit a spot is by lamps, torches, fires and windows, 0 to 1. The sim asks through A.lit9 ----------
  const lnv = new THREE.Vector3(); let ln9 = [], lnT = -9, lnX = 0, lnZ = 0;
  function lit9(px, py) {
    const x = px * PX, z = py * PX, now = performance.now() / 1000; let b = 0;
    if (now - lnT > 1 || Math.hypot(x - lnX, z - lnZ) > 4) { lnT = now; lnX = x; lnZ = z; ln9 = []; for (const k in LAMPS) { const l = LAMPS[k]; if (Math.abs(l[0] - x) < 14 && Math.abs(l[1] - z) < 14) ln9.push(l); }
      for (const f of kit.lits || []) { let o = f.f; if (!o.parent) continue; while (o.parent) o = o.parent; if (o !== scene) continue; f.f.getWorldPosition(lnv); if (lnv.y - hgt(lnv.x, lnv.z) < 7 && Math.hypot(lnv.x - x, lnv.z - z) < 14) ln9.push([lnv.x, lnv.z, f.r, 1]); } if (kit.lits && kit.lits.length > 900) kit.lits = kit.lits.filter((f) => { let o = f.f; while (o.parent) o = o.parent; return o === scene; }); }
    for (const l of ln9) { const dx = l[0] - x, dz = l[1] - z, d = Math.hypot(dx, dz); let k = l[3] * clamp((l[2] - d) / (l[2] * 0.6), 0, 1); if (k <= b) continue; for (let s = 0.7; s < d - 1.3 && k; s += 0.7) if (solidAtW(x + dx * s / d, z + dz * s / d) > 1.2) k = 0; if (k > b) b = k; }
    return b;
  }
  A.lit9 = lit9; A.dark9 = cave; st.track({ dispose() { if (A.lit9 === lit9) A.lit9 = null; } }); // the game keeps hold of the last place, and this would keep its whole world in memory
  // the eye by the crouch button: how easy you are to see just now, and a word for it
  const eye9 = document.createElement("div"); eye9.className = "v3-eye"; eye9.hidden = true; eye9.innerHTML = '<svg viewBox="0 0 24 24"><path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg><div><b></b><u><s></s></u></div>'; root.appendChild(eye9); let eyeT = 0;
  function tickEye(dt) { eyeT -= dt; if (eyeT > 0) return; eyeT = 0.12; const v = api.vis && !api.inDlg() && !api.sheetOpen() ? api.vis() : null; if (eye9.hidden !== !v) eye9.hidden = !v; if (!v) return; const b = eye9.querySelector("b"); if (b.textContent !== v.t) b.textContent = v.t; eye9.querySelector("s").style.width = Math.round(v.v * 100) + "%"; eye9.classList.toggle("look", v.hot === 1); eye9.classList.toggle("seen", v.hot === 2); }

  // ---------- per-frame sync ----------
  const v3 = new THREE.Vector3();
  const proj = (x, y, z, el, dy) => {
    v3.set(x, y + hgt(x, z), z).project(camera);
    if (v3.z > 1 || v3.x < -1.2 || v3.x > 1.2 || v3.y < -1.2 || v3.y > 1.2) { el.hidden = true; return false; }
    const sx = (v3.x * 0.5 + 0.5) * root.clientWidth, sy = (-v3.y * 0.5 + 0.5) * root.clientHeight + (dy || 0);
    el.style.transform = "translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px)"; el.hidden = false; return true;
  };
  const flMap = new WeakMap();
  let frameN = 0, nearDoor = null, dlgCamT = 0, talkTo = null;
  function solidAtW(x, z) { const tx = Math.floor(x / T), tz = Math.floor(z / T); if (tx < 0 || tz < 0 || tx >= W || tz >= H) return 0; return solidH[tz * W + tx]; }

  const coneG = st.track(new THREE.CircleGeometry(1, 18, Math.PI / 2 - 0.95, 1.9).rotateX(Math.PI / 2));
  const mates = new Map(); // friends in co-op
  function syncMates(dt, t, pX, pZ) {
    const L = api.mates ? api.mates() : []; if (!L.length && !mates.size) return; const seen = new Set();
    for (const q of L) {
      if (!(q.x >= 0)) continue; seen.add(q.id); let o = mates.get(q.id); const x = q.x * PX, z = q.y * PX;
      if (o && o.pp !== q.pp + q.nm + q.gk) { scene.remove(o.f); scene.remove(o.lab); mates.delete(q.id); o = null; }
      if (!o) { const f = figure(kit, { ch: mateLook(q.pp, hex(q.bn, 0x4a6a9a), q.ge) }); f.position.set(x, 0, z); scene.add(f); const lab = labelSprite(st, q.nm); lab.scale.set(2.4, 0.6, 1); scene.add(lab); o = { f, lab, lx: x, lz: z, yaw: 0, mv: 0, atk: 0, pp: q.pp + q.nm + q.gk }; mates.set(q.id, o); }
      const d = Math.hypot(x - pX, z - pZ), mx = x - o.lx, mz = z - o.lz, sp = Math.hypot(mx, mz) / Math.max(dt, 1e-3); o.lx = x; o.lz = z; o.f.visible = d < 90; o.lab.visible = d < 90;
      o.mv = lerp(o.mv, Math.min(2, sp / 3.2), 0.2); const want = sp > 0.3 ? Math.atan2(mx, mz) : Math.atan2(q.fx || 0, q.fy || 1); o.yaw = angLerp(o.yaw, want, 1 - Math.exp(-dt * 10));
      if (q.at && o.atk < 0.2) o.atk = 1; o.atk = Math.max(0, o.atk - dt * 2.4); o.f.position.set(x, 0, z); o.f.rotation.y = o.yaw; const k = clamp(d / 9, 1, 3.2); o.lab.scale.set(2.4 * k, 0.6 * k, 1); o.lab.position.set(x, 2.35 + 0.25 * k, z);
      const dn = q.hp <= 0; if (dn && !o.dn && o.f.userData.ch) o.f.userData.ch.die(); if (!dn && o.dn) { scene.remove(o.f); scene.remove(o.lab); mates.delete(q.id); continue; } o.dn = dn;
      if (dn) { if (o.f.userData.ch) o.f.userData.ch.update(dt, 0, 0, false); } else if (o.f.visible) animFigure(o.f, t, o.mv, o.atk, false, dt, d > 30 ? 2 : 0);
    }
    for (const [id, o] of mates) if (!seen.has(id)) { scene.remove(o.f); scene.remove(o.lab); mates.delete(id); }
  }
  function syncFoes(dt, t, pX, pZ) {
    { // the rope between your hand and theirs, sagging when it's slack
      const R9 = window.__bhRp && window.__bhRp(); if (R9 && !ropeL) { ropeL = []; for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(ropeG, ropeM); m.userData.hillBaked = 1; m.castShadow = true; scene.add(m); ropeL.push(m); } }
      if (ropeL) for (const m of ropeL) m.visible = !!R9; if (R9) { const ax = pX + Math.sin(heroYaw) * 0.4 + Math.cos(heroYaw) * 0.22, az = pZ + Math.cos(heroYaw) * 0.4 - Math.sin(heroYaw) * 0.22, ay = hgt(pX, pZ) + 1.15, bx = R9.e.x * PX, bz = R9.e.y * PX, by = hgt(bx, bz) + 1.15, go = Math.min(1, R9.t / 0.22), sag = 0.5 * (1 - Math.min(1, R9.k)) + (R9.tug ? 0 : 0.12); const P9 = (k) => { const u = k / 9 * go; return [ax + (bx - ax) * u, ay + (by - ay) * u - Math.sin(u * Math.PI) * sag + (1 - go) * Math.sin(u * 9) * 0.2, az + (bz - az) * u]; }; for (let k = 0; k < 9; k++) { const p = P9(k), q = P9(k + 1), m = ropeL[k]; ropeA.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]); const L = ropeA.length() || 0.01; m.position.set((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(ropeU, ropeA.divideScalar(L)); } } }
    const all = A.al && A.al.length ? A.en.concat(A.al) : A.en;
    // a fighter the game has let go of (a new round, a cleared ring) takes his figure with him, standing or fallen
    { const keep = new Set(all); for (const [e, o] of foes) if (!keep.has(e)) { scene.remove(o.f); if (o.hs && o.hs.g) scene.remove(o.hs.g); foes.delete(e); if (lockE === e) lockE = null; } }
    // your own soldiers, when your army fights on the open world
    for (const e of all) {
      let o = foes.get(e);
      const ex = e.x * PX, ez = e.y * PX, dP = Math.hypot(ex - pX, ez - pZ);
      if (!o) {
        if (e.gone || e.dead || dP > 60) continue;
        const f = figure(kit, foeLook(e)); f.position.set(ex, 0, ez); scene.add(f);
        o = { f, lx: ex, lz: ez, yaw: 0, atk: 0, cd: e.cd, shot: e.shot, deadT: -1, mv: 0 }; foes.set(e, o);
      }
      if (e.raid && !o.hs) { o.hs = 1; mountMesh("bandit", (h) => { o.hs = h; scene.add(h.g); h.step = (i, gal) => { const d = Math.hypot(h.g.position.x - me.position.x, h.g.position.z - me.position.z); if (window.VHSND && d < 40) VHSND.hoof(footing(h.g.position.x, h.g.position.z), i, gal, h.mps, 0.95 / (1 + (d / 8) * (d / 8)), 0, d > 12 ? 2600 : 0); }; }); }
      if (o.hs && o.hs.g) { const up = !e.gone && !e.dead && e.raid; o.hs.g.visible = !e.gone && dP < 90 && (up || (e.dead && o.deadT < 3)); if (up) { o.hs.g.position.set(ex, 0, ez); o.hs.g.rotation.y = o.yaw; o.rs9 = lerp(o.rs9 || 0, Math.hypot(ex - o.lx, ez - o.lz) / Math.max(dt, 1e-3), 0.2); o.hs.tick(dt, o.rs9); } else if (e.dead) { o.hs.g.position.x += Math.sin(o.yaw) * dt * 8; o.hs.g.position.z += Math.cos(o.yaw) * dt * 8; o.hs.tick(dt, 9); } }
      if (e.gone) { o.f.visible = false; continue; }
      if (e.dead) { if (o.f.userData.ch && o.f.userData.ch.rider) unseat(o.f);
        if (o.deadT < 0) { o.deadT = 0; struck(o, e, ex, ez, 1, true); if (o.f.userData.ch && o.f.userData.ch.fling) { const kx9 = e.kx || 0, ky9 = e.ky || 0, far9 = Math.abs(kx9) + Math.abs(ky9) > 1; o.f.userData.ch.fling(far9 ? kx9 : ex - pX, far9 ? ky9 : ez - pZ, o.yaw, e.d && e.d.boss ? 0.6 : 1); } if (o.f.userData.ch) o.f.userData.ch.die(); else o.f.rotation.x = -Math.PI / 2; spark(ex, 1.1, ez, 0xff9a60); }
        o.deadT += dt; if (o.deadT > 6) o.f.visible = false; else if (o.f.userData.ch) o.f.userData.ch.update(dt, 0, 0, false);
        continue;
      }
      const vis = dP < 58; o.f.visible = vis; if (!vis) continue;
      const mx = ex - o.lx, mz = ez - o.lz, sp = Math.hypot(mx, mz) / Math.max(dt, 1e-3);
      o.mv = lerp(o.mv, Math.min(2, sp / 3.2), 0.25); o.lx = ex; o.lz = ez;
      const shoved = e.aggro && !e.ally && (e.flash > 0 || Math.abs(e.kx || 0) + Math.abs(e.ky || 0) > 6); if (shoved) o.mv *= 0.5; const want = sp > 0.3 && !shoved ? Math.atan2(mx, mz) : e.ally ? (e.tgx != null ? Math.atan2(e.tgx * PX - ex, e.tgy * PX - ez) : o.yaw) : (e.aggro ? Math.atan2(pX - ex, pZ - ez) : o.yaw);
      o.yaw = angLerp(o.yaw, want, 1 - Math.exp(-dt * 10));
      if (e.cd > o.cd + 0.2 && e.aggro && !e.d.ranged) o.atk = 1; o.cd = e.cd;
      if (e.d.ranged) { const P9 = o.f.userData.ch && o.f.userData.ch.pose, ink = /ink|void|hollow|herald/i.test(e.type || ""); if (e.shot > o.shot + 0.3) { if (!P9) o.atk = 1; else if (ink) P9.cast(0.7); else P9.loose(); } else if (P9 && !ink) P9.draw(e.aggro && !e.yield && dP < 20 && e.shot < 0.75 ? Math.max(0.02, Math.min(1, (0.75 - e.shot) / 0.5)) : 0); } o.shot = e.shot;
      o.atk = Math.max(0, o.atk - dt * 2.2);
      o.f.position.set(ex, 0, ez); o.f.rotation.y = o.yaw;
      if (e.bh) { // someone off the bounty wall: on his knees when he's beaten, roped when he's caught, over your shoulder or saddle after that
        const up = e.up9; o.kn9 = lerp(o.kn9 || 0, e.yield && !up ? 1 : 0, 1 - Math.exp(-dt * 6)); if (e.tied && !o.rp9) { const g9 = st.track(new THREE.TorusGeometry(0.235, 0.022, 6, 20)); o.rp9 = [1.0, 1.1, 1.2, 1.3].map((y, i) => { const m = new THREE.Mesh(g9, ropeM); m.rotation.set(Math.PI / 2 + (i % 2 ? 0.1 : -0.08), 0, 0); m.scale.set(0.92, 0.78, 1); m.position.y = y; m.castShadow = true; o.f.add(m); return m; }); }
        const P8 = o.f.userData.ch && o.f.userData.ch.pose; if (P8) { P8.bound(e.tied || up ? 1 : 0); P8.limp(up ? 1 : 0); } if (o.rp9) o.rp9.forEach((m, i) => { m.visible = !up || i < 2; m.position.y = 1.0 + i * 0.1 - 0.44 * o.kn9; });
        if (up) { const rd = A.p && rideNow9, s = Math.sin(heroYaw), c = Math.cos(heroYaw); if (P8) P8.kneel(0); o.f.rotation.order = "YXZ"; if (rd) { const h = 1.42, bk = -0.62; o.f.rotation.set(Math.PI / 2, heroYaw + Math.PI / 2, 0); o.f.position.set(pX + s * bk - c * 0.95, h, pZ + c * bk + s * 0.95); } // across the saddle
          else { const b9 = Math.abs(Math.sin(t * 7)) * 0.03 * Math.min(1, moveAmt); o.f.rotation.set(Math.PI / 2, heroYaw + Math.PI, 0); o.f.position.set(pX + c * 0.2 + s * 0.97, 1.6 + b9, pZ - s * 0.2 + c * 0.97); } } // over the left shoulder, head behind
        else { const P9 = o.f.userData.ch && o.f.userData.ch.pose; if (P9) P9.kneel(o.kn9); o.f.rotation.set(P9 ? 0 : o.kn9 * 0.12, o.yaw, 0); o.f.position.y = P9 ? 0 : -0.42 * o.kn9; if (e.yield) o.yaw = angLerp(o.yaw, Math.atan2(pX - ex, pZ - ez), 1 - Math.exp(-dt * 4)); } }
      if (o.hp9 !== undefined && e.hp < o.hp9 - 0.005) struck(o, e, ex, ez, o.hp9 - e.hp); o.hp9 = e.hp;
      if (e.gar || (e.lk !== undefined && !e.yield && !e.army)) {
        if (!e.aggro && sp < 0.3 && e.lk !== undefined) o.yaw = angLerp(o.yaw, e.lk, 1 - Math.exp(-dt * 6));
        if (e.aggro) o.ag9 = (o.ag9 || 0) + dt; else o.ag9 = 0; const st9 = e.aggro ? (e.gar || o.ag9 < 1.4 ? 1 : 0) : e.susp > 0.12 ? 2 : 0; if (!o.mk9 && st9) { o.mk9 = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex[1], transparent: true, depthWrite: false, depthTest: false, fog: false })); o.mk9.renderOrder = 13; o.f.add(o.mk9); }
        if (o.mk9) { o.mk9.visible = !!st9; if (st9 && o.st9 !== st9) { o.mk9.material.map = markTex[st9]; o.mk9.material.color.set(st9 === 1 ? 0xff5a3a : 0xffffff); } const s9 = st9 === 1 ? 0.95 : 0.45 + 0.5 * Math.min(1, e.susp || 0); o.mk9.scale.setScalar(s9 * clamp(Math.hypot(ex - camera.position.x, ez - camera.position.z) / 7, 0.12, 1.5)); o.mk9.position.set(0, 2.5, 0); }
        o.st9 = st9; const rch = clamp((e.gar ? 15 : e.d.boss ? 13.6 : 8.6) * (api.visK ? api.visK() : 1), 1.6, 13), cone = crouchK > 0.5 && !e.aggro && dP < 26; if (cone && !o.cone) { o.cone = new THREE.Mesh(coneG, new THREE.MeshBasicMaterial({ color: 0xffd890, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); o.cone.renderOrder = 3; o.f.add(o.cone); } if (o.cone) { o.cone.visible = cone; if (cone) { o.cone.position.y = 0.16; o.cone.scale.set(rch, 1, rch); o.cone.material.color.set(e.susp > 0.4 ? 0xff8a4a : 0xffd890); } } }
      if (e.raid && o.hs) { animFigure(o.f, t, 0, o.atk, false, dt, 0); if (o.hs.tk && dP < 90) { seat(o.f, o.hs.tk, dt, o.rs9 || 0, { x: o.f.position.x, keep: 1 }); reins(o.f, o.hs.tk, dP < 24); } continue; }
      animFigure(o.f, t, e.yield ? 0 : o.mv, o.atk, false, dt, dP > 30 ? 2 : 0);
    }
  }
  function syncItems(t) {
    const live = A.items;
    for (const [it, m] of itemMeshes) if (live.indexOf(it) < 0) { scene.remove(m); itemMeshes.delete(it); }
    let best = null, bd = 4.5;
    for (const it of live) {
      let m = itemMeshes.get(it);
      if (!m) { m = it.t === "item" ? new THREE.Mesh(gemGeo, gemMat(api.rarCol(it))) : it.t === "arrow" ? new THREE.Mesh(arrowGeo, arrowMat) : new THREE.Mesh(heartGeo, heartMat); scene.add(m); itemMeshes.set(it, m); }
      const x = it.x * PX, z = it.y * PX; m.position.set(x, 0.45 + Math.sin(t * 3 + x) * 0.1, z); m.rotation.y = t * 1.6;
      if (it.t === "item") { const d = Math.hypot(x - me.position.x, z - me.position.z); if (d < bd) { bd = d; best = it; } }
    }
    if (best) { const nm = api.itemName(best); if (tagEl._t !== nm) { tagEl._t = nm; tagEl.textContent = nm; tagEl.style.color = api.rarCol(best); tagEl.style.borderColor = api.rarCol(best); } if (!proj(best.x * PX, 1.0, best.y * PX, tagEl)) tagEl.hidden = true; else tagEl.style.transform += " translate(-50%,-100%)"; } else tagEl.hidden = true;
  }
  const hs9 = {}, c9f = new THREE.Color(), fire9 = (c) => { c9f.set(c).getHSL(hs9); return hs9.s > 0.75 && (hs9.h < 0.09 || hs9.h > 0.985); };
  function syncProj() {
    const live = A.proj;
    for (const [q, m] of projMeshes) if (live.indexOf(q) < 0) {
      scene.remove(m); projMeshes.delete(q); const x = m.position.x, z = m.position.z; if (Math.hypot(x - HX9, z - HZ9) > 30) continue; // where a shot lands
      let on = Math.hypot(x - HX9, z - HZ9) < 1.7; if (q.own) on = A.en.some((e) => !e.gone && Math.hypot(e.x * PX - x, e.y * PX - z) < 1.9); if (!on) continue;
      const arrow = q.own && !q.bolt, c = arrow ? 0xffc070 : m.material.color.getHex(); steel.userData.sparks(x, 1.2, z, q.vx, q.vy, c, few9(arrow ? 7 : 18), arrow ? 0.7 : 1); if (!arrow && fire9(c)) steel.userData.flames(x, 0.5, z, few9(9), 0.8, 0.3);
    }
    for (const q of live) {
      let m = projMeshes.get(q);
      if (!m) { m = q.own ? (q.bolt ? new THREE.Mesh(orbGeo, boltMat) : new THREE.Mesh(arrowGeo, arrowMat)) : new THREE.Mesh(orbGeo, q.col ? orbCol(q.col) : orbMat); scene.add(m); projMeshes.set(q, m); }
      m.position.set(q.x * PX, 1.25, (q.y + 6) * PX); if ((frameN & 3) === 0 && m.geometry === orbGeo && fire9(m.material.color)) steel.userData.flames(m.position.x, 1.05, m.position.z, 1, 0.5, 0.08); m.rotation.y = Math.atan2(q.vx, q.vy);
    }
  }
  function syncFx() {
    for (const f of A.fx) if (!seenFx.has(f)) { seenFx.add(f); spark(f.x * PX, 1.2, (f.y + 8) * PX); }
    let i = 0;
    for (const f of A.floats) {
      if (i >= flEls.length) break; const el = flEls[i++];
      let m = flMap.get(f); if (!m) { m = { y0: f.y }; flMap.set(f, m); }
      if (el._f !== f) { el._f = f; el.textContent = f.s; el.className = "v3-fl" + (f.hurt ? " h" : ""); el.style.color = f.col || ""; }
      const rise = (m.y0 - f.y) * PX * 2.2;
      if (proj(f.x * PX, 2.1 + rise, (m.y0 + 14) * PX, el)) el.style.opacity = Math.min(1, f.t * 2).toFixed(2);
    }
    for (; i < flEls.length; i++) if (!flEls[i].hidden) { flEls[i].hidden = true; flEls[i]._f = null; }
    // health bars over hurt foes and every boss
    let k = 0; const fn9 = api.foeName ? api.foeName() : null; // and the name of the one in front of you
    for (const e of A.en) {
      if (k >= hbEls.length) break; if (e.dead || e.gone || e.tied || !(e.hp < e.hpm || e.d.boss || fn9 && fn9.e === e)) continue;
      const ex = e.x * PX, ez = e.y * PX; if (Math.hypot(ex - me.position.x, ez - me.position.z) > 26) continue;
      const el = hbEls[k++]; el.className = "v3-hb" + (e.d.boss ? " boss" : "") + (e.yield ? " y" : "");
      if (proj(ex, e.d.big ? 2.55 : 2.2, ez, el)) el.firstChild.style.width = Math.round(100 * clamp(e.hp / e.hpm, 0, 1)) + "%";
      const nm = fn9 && fn9.e === e ? fn9.n : ""; if (el._nm !== nm) { el._nm = nm; el.lastChild.textContent = nm; }
    }
    for (; k < hbEls.length; k++) hbEls[k].hidden = true;
    if (A.wave) { waveRing.visible = true; const s = (1 - A.wave.t / 0.5) * 66 * PX + 0.5; waveRing.scale.setScalar(s); waveRing.position.set(A.wave.x * PX, 0.2, (A.wave.y + 6) * PX); waveRing.material.opacity = A.wave.t * 1.4; } else waveRing.visible = false;
  }

  // ---------- the living overland: the map's armies, bandits, hunters and caravans, walking the same roads ----------
  const parties = new Map();
  function partyMember(q, i) {
    const col = hex(q.col, 0x8a6a4a);
    let o;
    if (q.kind === "bandit") o = { cloth: [0x6a4a2a, 0x4a3a2a, 0x5a5040][i % 3], cloth2: 0x2a2018, skin: [0xc89a78, 0x9a6a48, 0xd8b090][i % 3], helm: i % 2 ? "hood" : "bare", hoodc: 0x3a2a1a, weapon: i % 3 === 2 ? "spear" : "sword" };
    else if (q.kind === "folk") o = { cloth: [0x7a6a4a, 0x5a6a7a, 0x8a5a4a, 0x6a7a5a][i % 4], cloth2: 0x3a2e22, skin: [0xc89a78, 0xe0b898, 0x9a6a48][i % 3], helm: i % 3 === 0 ? "hood" : "bare", hoodc: 0x5a4a3a, weapon: null };
    else if (q.kind === "void") o = { cloth: 0x2a2234, cloth2: 0x141018, skin: 0x3a2a4a, helm: "hood", hoodc: 0x16121e, eyes: VOIDC, weapon: "sword", cloak: 0x241a34 };
    else if (q.kind === "caravan") o = i < 2 ? { cloth: [0x8a6a3a, 0x6a5a7a][i], cloth2: 0x3a2a1a, skin: 0xc8a080, helm: "bare", weapon: null } : { cloth: col, cloth2: 0x2a2420, armour: true, metal: 0x6a6a70, tabard: col, helm: "cap", weapon: "spear" };
    else o = { cloth: col, cloth2: 0x2a2420, armour: true, metal: q.kind === "hunter" ? 0x3a3a40 : 0x7a7a84, tabard: col, helm: q.kind === "hunter" ? "spike" : "cap", weapon: i % 3 === 1 ? "spear" : "sword", shield: i % 2 ? shade(col, 0.7).getHex() : undefined };
    return figure(kit, o);
  }
  // a long-wagon: two linked carts, a carter on the bench and a pair of heavy horses that really walk (wagon.js)
  function wagon(col, carts, empty) {
    const grp = longWagon(hex(col, 0xc8873a), carts || 2), U = grp.userData; U.mix = [];
    if (!empty) { const dr = figure(kit, { cloth: 0x6a5238, cloth2: 0x3a2a1a, cloak: hex(col, 0x8a6a3a), skin: 0xc8a080, helm: "hood", hoodc: 0x4a3a2a, weapon: null }); dr.position.set(U.seat[0] - 0.25, U.seat[1] - 0.52, U.seat[2]); for (const n of ["UpperLegL", "UpperLegR"]) { const q = dr.getObjectByName(n); if (q) q.userData.sit = 1; } grp.add(dr); U.driver = dr; }
    loadPack("horse").then((p) => { if (!p || !p.gltf || ctlGone()) return; U.team.forEach((t, i) => { const o = skClone(p.gltf.scene); o.traverse((m) => { if (m.isMesh) { m.material = wildMat; m.castShadow = true; m.frustumCulled = false; } }); o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o), k = 1.95 / ((bb.max.y - bb.min.y) || 1), w = new THREE.Group(); o.scale.multiplyScalar(k); o.position.y = -bb.min.y * k; w.add(o); w.position.set(t[0], 0, t[1]); grp.add(w);
      const mx = new THREE.AnimationMixer(o), A = (n) => { const c = p.gltf.animations.find((q) => q.name === n); return c ? mx.clipAction(c) : null; }, walk = A("Walk"), idle = A("Idle"); if (walk) { walk.play(); walk.time = i * 0.37; walk.setEffectiveWeight(0); } if (idle) { idle.play(); idle.time = i * 1.1; } U.mix.push({ mx, walk, idle }); }); }).catch(() => {});
    return grp;
  }
  function tickWagon(o, dt, mv, dist) { const U = o.cart.userData; U.roll(dist); U.mw = lerp(U.mw || 0, mv > 0.06 ? 1 : 0, 0.12); for (const q of U.mix) { if (q.walk) { q.walk.setEffectiveWeight(U.mw); q.walk.timeScale = 0.7 + mv * 0.7; } if (q.idle) q.idle.setEffectiveWeight(1 - U.mw); q.mx.update(dt); } }
  // the scene round a roadside encounter: what they were doing when you came along
  function evScene(kind) {
    const grp = new THREE.Group(), B9 = new Batch(kit), M = new Merge(), cl = art.mat("cloth"), MP = (k, x, z, s9, ry, y) => { if (mm && kit.g["m:" + k]) modelProp(B9, k, k === "bush1" ? mm.sway : mm.solid, x, y || 0, z, s9, ry || 0); };
    const fire9 = (x, z) => { MP("campfire", x, z, 1.1, 0.4); const f = new THREE.Mesh(kit.g.flame, kit.flame()); f.position.set(x, 0.25, z); f.scale.setScalar(2.2); grp.add(f); };
    if (kind === "wagon") { MP("cart", 2.2, -0.6, 2.3, 0.7); MP("crate", 3.6, 0.8, 0.66, 0.3); MP("crate", 1.0, 1.4, 0.6, 1.1); MP("bags", 3.2, 1.6, 0.8, 0); MP("barrel", 0.6, -1.8, 0.62, 0); }
    else if (kind === "rest") { MP("bags", 1.5, -0.4, 0.9, 0.4); MP("woodlog", -1.4, 0.6, 1.5, 0.5); M.box(cl, 1.6, 0.07, 0.8, 1.7, 0.12, 0.8, 0.4, 0x6a5a48); fire9(0.1, 1.3); }
    else if (kind === "pack") { MP("bags", 1.2, 0.2, 1.0, 0.4); MP("crate", 1.6, -0.6, 0.6, 0.2); M.box(cl, -1.2, 0.03, 0.8, 1.9, 0.04, 1.3, 0.1, 0x7a3a2c); for (let i = 0; i < 6; i++) M.add("cyl", mPlank, -1.8 + (i % 3) * 0.6, 0.14, 0.5 + (i > 2 ? 0.55 : 0), 0.2, 0.2, 0.2, 0, [0xb8863a, 0x4a6a7a, 0x8a4a3a][i % 3]); }
    else if (kind === "rope") { for (const k of [-3.2, 3.2]) M.add("cyl", mBeam, k, 0.7, 1.3, 0.2, 1.5, 0.2, 0, 0x5a4028); M.box(cl, 0, 1.0, 1.3, 6.4, 0.06, 0.06, 0, 0xc8b088); for (let i = -2; i <= 2; i++) M.box(cl, i * 1.1, 0.8, 1.3, 0.18, 0.4, 0.03, 0, 0x9a2a1a); MP("barrel", 3.6, 0.4, 0.62, 0); }
    else if (kind === "oven") { M.add("cyl", mStone, 1.6, 0.4, 0, 1.6, 0.8, 1.6, 0, 0x8a6a50); M.add("cone", mStone, 1.6, 1.25, 0, 1.5, 1.0, 1.5, 0, 0xa07a58); M.box(mStone, 1.6, 0.92, 0.6, 0.86, 0.62, 0.34, 0, 0x7a5c44); M.box(mStone, 1.6, 0.9, 0.76, 0.52, 0.42, 0.06, 0, 0x120a06); { const f = new THREE.Mesh(kit.g.box, kit.flame()); f.scale.set(0.4, 0.13, 0.05); f.position.set(1.6, 0.77, 0.79); grp.add(f); } M.box(mPlank, -1.1, 0.75, 0.5, 1.5, 0.08, 0.7, 0, 0x8a6844); for (const k of [-1.7, -0.5]) M.box(mBeam, k, 0.37, 0.5, 0.08, 0.74, 0.5, 0, 0x5a4028); for (let i = 0; i < 4; i++) M.add("cyl", cl, -1.6 + i * 0.34, 0.83, 0.5, 0.3, 0.05, 0.3, 0, 0xc89a5a); MP("bags", 2.7, -0.8, 0.8, 0); }
    else if (kind === "grind") { M.add("cyl", mStone, 1.1, 0.9, 0, 0.9, 0.16, 0.9, 0, 0x9a968e, Math.PI / 2); for (const k of [0.8, 1.4]) for (const e of [-0.25, 0.25]) M.add("cyl", mBeam, k, 0.5, e, 0.08, 1.1, 0.08, 0, 0x5a4028, e * 0.9); M.box(mPlank, 2.2, 0.6, 0.2, 0.8, 0.08, 0.5, 0, 0x7a5a38); for (let i = 0; i < 4; i++) M.box(mStone, 1.95 + i * 0.17, 0.67, 0.2, 0.05, 0.03, 0.42, 0, 0xc8ccd4); MP("bags", -1.2, -0.3, 0.8, 1); }
    else if (kind === "fire") { fire9(0, 1.6); MP("woodlog", -1.5, 1.9, 1.5, 1.2); MP("woodlog", 1.5, 2.0, 1.5, 1.9); MP("bags", 1.9, 0.2, 0.7, 0); }
    else if (kind === "grave") { M.box(art.mat("dirt"), 1.8, 0.14, 0.4, 1.0, 0.3, 2.1, 0, 0x5a4634); M.box(art.mat("dirt"), 3.0, 0.3, 0.4, 0.9, 0.6, 1.7, 0.1, 0x6a523a); M.box(mPlank, 1.8, 0.7, -0.8, 0.5, 1.2, 0.08, 0, 0x7a5a38); M.add("cyl", mBeam, 3.1, 0.9, 0.9, 0.06, 1.7, 0.06, 0, 0x6a4c30, 0.3); MP("flowers", 1.3, -0.7, 0.4, 0); }
    else if (kind === "logs") { M.add("cyl", mBeam, 0, 0.45, 1.8, 0.85, 7.5, 0.85, 0.2, 0x5a4230, 0, { rz: Math.PI / 2 }); for (let i = 0; i < 5; i++) M.add("cyl", mBeam, -2.6 + i * 1.1, 1.0, 1.7, 0.16, 1.2, 0.16, 0, 0x4a3626, (i % 2 ? 1 : -1) * 0.6); MP("axe", 0.5, 1.4, 0.34, 0.6, 0.9); MP("stump", -4.4, 1.2, 1.4, 0); MP("cart", 3.6, -1.4, 2.1, 1.4); }
    else if (kind === "stones") { for (let i = 0; i < 11; i++) M.box(mStone, 1.4 + (i * 0.73) % 2.4, 0.2 + (i > 6 ? 0.4 : 0), -0.6 + (i * 0.51) % 1.8, 0.6, 0.4, 0.45, i * 0.8, shade(P.stone, 1 + (i % 3) * 0.1)); MP("cart", -2.2, -0.6, 2.1, 0.4); }
    else if (kind === "hides") { for (const k of [-1.1, 1.1]) M.add("cyl", mBeam, 1.6 + k, 1.0, -0.6, 0.12, 2.1, 0.12, 0, 0x5a4028); M.add("cyl", mBeam, 1.6, 2.0, -0.6, 0.09, 2.5, 0.09, 0, 0x5a4028, 0, { rz: Math.PI / 2 }); for (let i = 0; i < 3; i++) M.box(cl, 0.9 + i * 0.7, 1.4, -0.6, 0.56, 1.1, 0.04, 0, [0x8a6244, 0x6a4a34, 0xa8845c][i]); fire9(-1.2, 1.2); MP("tent", -2.2, -1.2, 2.2, 0.6); }
    else if (kind === "table") { M.box(mPlank, 0.9, 0.8, 0.9, 1.6, 0.08, 0.9, 0, 0x8a6844); for (const k of [0.25, 1.55]) M.box(mBeam, k, 0.4, 0.9, 0.08, 0.8, 0.7, 0, 0x5a4028); M.box(cl, 0.8, 0.86, 0.9, 0.9, 0.02, 0.6, 0.1, 0xe8dcb8); M.box(cl, 1.35, 0.9, 1.0, 0.3, 0.08, 0.22, 0.3, 0x5a2a1e); MP("bags", 2.2, 0.2, 0.8, 0); MP("bench", 0.9, 0, 1.1, 0); }
    else if (kind === "shelter") { MP("tent", 0.6, -1.4, 2.6, 0.3); fire9(-0.8, 1.0); M.box(cl, 1.9, 0.07, 0.6, 1.7, 0.12, 0.8, 0.9, 0x5a4a3c); for (let i = 0; i < 3; i++) M.add("cyl", mPlank, -1.7 + i * 0.4, 0.06, 1.7, 0.28, 0.12, 0.28, 0, 0x7a5a38); MP("woodlog", -2.0, 0.7, 1.4, 1.4); }
    else if (kind === "cairn") for (let i = 0; i < 46; i++) { const h9 = Math.pow(i / 46, 1.15), R = 1.35 * (1 - h9 * 0.9), a = i * 2.4; M.box(mStone, Math.cos(a) * R, 0.15 + h9 * 2.3, Math.sin(a) * R, 0.62 - h9 * 0.3, 0.3, 0.5 - h9 * 0.2, a, shade(P.stone, 0.85 + (i * 37 % 10) / 22)); }
    else if (kind === "well") { MP("well", 0, 0, 2.0, 0.4); MP("bush1", 1.8, -0.8, 0.8, 0); }
    else if (kind === "horse" || kind === "sheep") { const n9 = kind === "horse" ? 1 : 6, PK = kind === "horse" ? "horse" : "cow"; loadPack(PK).then((p) => { if (!p || !p.gltf || ctlGone()) return; for (let i = 0; i < n9; i++) { const o = skClone(p.gltf.scene); o.traverse((m) => { if (m.isMesh) { m.material = wildMat; m.castShadow = true; m.frustumCulled = false; } }); o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o), h9 = bb.max.y - bb.min.y, k = (kind === "horse" ? 2.0 : 1.45) / (h9 || 1), w = new THREE.Group(); o.scale.multiplyScalar(k); o.position.y = -bb.min.y * k; w.add(o); w.position.set(kind === "horse" ? 5 : -3 + (i % 3) * 2.6, 0, kind === "horse" ? 2 : 2 + Math.floor(i / 3) * 2.4); w.rotation.y = i * 1.3 + 1; const mx = new THREE.AnimationMixer(o), an = p.gltf.animations.find((a) => a.name === "Eating") || p.gltf.animations.find((a) => a.name === "Idle"); if (an) { mx.clipAction(an).play(); mx.update(i * 0.7); (grp.userData.mix = grp.userData.mix || []).push(mx); } grp.add(w); } }, () => {}); }
    else if (kind === "bones") { for (let i = 0; i < 4; i++) MP("rock2", -1.6 + i * 1.05, -0.6 + (i % 2) * 0.4, 1.7, i); M.box(mStone, 0, 0.5, -0.1, 1.2, 1.0, 0.5, 0, 0x040305); for (let i = 0; i < 6; i++) M.box(mPlank, -1.2 + i * 0.5, 0.05, 0.9 + (i % 3) * 0.35, 0.4, 0.07, 0.08, i * 1.1, 0xd8ccb0); MP("skull", 0.9, 1.3, 0.34, 0.5); MP("dead1", -2.2, -1.4, 4.2, 0); }
    M.build(grp, (x) => st.track(x)); B9.build(grp); return grp;
  }
  function makeParty(q) {
    // armies march as a column you can count: up to 16 in ranks of four behind the banner; bands and pilgrims stay small
    const army = q.kind !== "caravan" && q.kind !== "folk" && q.n >= 25;
    const grp = new THREE.Group(), n = army ? Math.max(6, Math.min(16, Math.round(q.n / 4))) : q.solo ? 0 : q.folk ? Math.min(6, q.folk) : Math.max(2, Math.min(q.kind === "caravan" ? 4 : 7, Math.round(q.n / 5))), mem = [];
    if (q.scene) { const sc9 = evScene(q.scene); grp.add(sc9); grp.userData.sc9 = sc9; }
    let cart = null; if (q.kind === "caravan") { cart = wagon(q.col); grp.add(cart); }
    for (let i = 0; i < n; i++) {
      const f = partyMember(q, i), row = Math.floor(i / 2), side = i % 2 ? 1 : -1;
      const ox = army ? ((i % 4) - 1.5) * 1.05 : cart ? side * 2.1 : (i === 0 ? 0 : side * 0.9), oz = army ? -Math.floor(i / 4) * 1.3 : cart ? 2.6 - row * 5.4 : -row * 1.3;
      f.position.set(ox, 0, oz); grp.add(f); mem.push({ f, ox, oz, ph: i * 0.7 });
    }
    // a banner on a pole, in the party's colours
    const pole = new THREE.Mesh(kit.g.cyl, kit.mat(0x4a3420)); pole.scale.set(0.08, 3.6, 0.08); pole.position.set(cart ? -0.8 : 0.5, cart ? 2.5 : 1.8, cart ? -1.45 : 0.3); grp.add(pole);
    const flag = new THREE.Mesh(kit.g.box, kit.mat(hex(q.col, 0xb2503c), { side: THREE.DoubleSide })); flag.scale.set(0.8, 0.55, 0.03); flag.position.set(pole.position.x + 0.42, cart ? 3.95 : 3.25, pole.position.z); grp.add(flag);
    if (q.folk || q.solo) { pole.visible = flag.visible = false; } // ordinary people don't march under a banner
    const lab = labelSprite(st, q.name, q.folk || q.solo ? (q.solo ? "have a look" : "stop and talk") : (q.hostile ? "hostile · " : "") + "about " + Math.max(2, Math.round(q.n / 2) * 2) + (q.kind === "caravan" ? " guards" : " men")); lab.scale.set(4.2, 1.05, 1); lab.position.set(0, 4.6, 0); grp.add(lab);
    if (q.hostile) { const ring = new THREE.Mesh(st.track(new THREE.RingGeometry(2.4, 2.7, 32)), new THREE.MeshBasicMaterial({ color: 0xd84a3a, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06; grp.add(ring); }
    scene.add(grp);
    return { grp, mem, cart, flag, lab, q, yaw: 0, mv: 0, init: false };
  }
  // your army, called on the road: your men form up behind you and march with you until the fight
  let escort = null;
  window.__vh3dEscort = (men) => {
    if (escort) { scene.remove(escort.grp); escort = null; } if (!men || ctlGone()) return;
    escort = makeParty({ kind: "lord", n: Math.max(28, Math.min(64, men * 4)), col: "#3aa0d8", name: "Your army", hostile: false });
    escort.grp.position.set(me.position.x, 0, me.position.z + 3); escort.yaw = 0;
  };
  function tickEscort(dt, t, hx, hz) {
    if (!escort) return; const p = escort.grp.position, yaw = me.rotation.y, tx = hx + Math.cos(yaw) * 4.2 + Math.sin(yaw) * 2.5, tz = hz - Math.sin(yaw) * 4.2 + Math.cos(yaw) * 2.5, dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d > 25) p.set(tx, 0, tz); else { const k = 1 - Math.exp(-dt * 3); p.x += dx * k; p.z += dz * k; }
    escort.mv = lerp(escort.mv, Math.min(1.4, d / 1.5), 0.1); if (d > 0.1) escort.yaw = angLerp(escort.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 4)); escort.grp.rotation.y = escort.yaw;
    for (const m of escort.mem) animFigure(m.f, t + m.ph, escort.mv, 0, false, dt, 0); escort.flag.rotation.y = Math.sin(t * 1.7) * 0.3; escort.lab.visible = false;
  }
  let nearParty = null;
  function syncParties(dt, t, hx, hz) {
    if (!over || !api.parties) return;
    if (frameN % 3 === 0) {
      const list = api.parties(), seen = new Set();
      for (const q of list) {
        seen.add(q.k); let o = parties.get(q.k);
        if (o && (o.q.hostile !== q.hostile || o.q.name !== q.name)) { scene.remove(o.grp); parties.delete(q.k); o = null; }
        if (!o) { if (Math.hypot(q.x * PX - hx, q.y * PX - hz) > 110) continue; o = makeParty(q); if (q.folk) o.yaw = (hashStr(q.k) % 628) / 100; parties.set(q.k, o); }
        o.q = q; o.tx = q.x * PX; o.tz = q.y * PX; if (!o.init) { o.init = true; o.grp.position.set(o.tx, 0, o.tz); }
      }
      for (const [k, o] of parties) if (!seen.has(k)) { scene.remove(o.grp); parties.delete(k); }
    }
    nearParty = null; let nd = 5;
    for (const o of parties.values()) {
      const p = o.grp.position, dx = o.tx - p.x, dz = o.tz - p.z, d = Math.hypot(dx, dz);
      if (d > 30) { p.set(o.tx, 0, o.tz); } else { const k = 1 - Math.exp(-dt * 3); p.x += dx * k; p.z += dz * k; }
      const sp = d / Math.max(0.3, 0.33); o.mv = lerp(o.mv, Math.min(1.4, sp / 3), 0.1);
      if (d > 0.05) o.yaw = angLerp(o.yaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 4));
      o.grp.rotation.y = o.yaw;
      const dh = Math.hypot(p.x - hx, p.z - hz), close = dh < 45;
      for (const m of o.mem) if (close || frameN % 4 === 0) animFigure(m.f, t + m.ph, o.mv, 0, false, close ? dt : dt * 4, dh > 30 ? 2 : 0);
      if (o.cart && close) tickWagon(o, dt, o.mv, Math.min(0.4, d * (1 - Math.exp(-dt * 3))));
      { const mx = o.grp.userData.sc9 && o.grp.userData.sc9.userData.mix; if (mx && close) mx.forEach((m) => m.update(dt)); }
      o.flag.rotation.y = Math.sin(t * 1.7 + p.x) * 0.3;
      o.lab.material.opacity = clamp(1.5 - dh / 50, 0, 1); o.lab.visible = o.lab.material.opacity > 0.02;
      if (o.q.talk && dh < nd) { nd = dh; nearParty = o; }
    }
  }
  st.track({ dispose: () => { for (const o of parties.values()) scene.remove(o.grp); parties.clear(); } });

  // the Realm Arts' effects (g3d/skills2.js): the sim casts, these pooled meshes draw it
  let K2v = null, work = null, near0 = 0;
  try { if (window.VHTOWNS && VHTOWNS.JOBS) { work = makeWork({ T, PX, st, kit, art, scene, me, A, api, root, hgt: HC ? hgt : null, wagon, stalks: () => kit.g.sheaf || (kit.g.sheaf = st.track(stalks())), stalkMat: (col) => cropMat(col), soft: st.track(radialTex("rgba(255,255,255,.9)", "rgba(255,255,255,0)")),
    prop: (k, h) => { if (!mm || !kit.g["m:" + k]) return null; const g = new THREE.Group(), B9 = new Batch(kit); modelProp(B9, k, mm.sway, 0, 0, 0, h, 0.6, 0xc8d8a0); B9.build(g); return g; } }); st.track({ dispose: () => work.dispose() }); } } catch (e) { console.warn("work", e); }
  try { if (api.sk2Fx) { K2v = api.sk2Fx({ THREE, Lamp, gh: hgt, still: still9, strike: steel.userData, scene, camera, root: st.root, glowTex: kit.glowTex, gfx: () => st.gfx, PX }); st.track({ dispose: () => K2v && K2v.dispose() }); } } catch (e) { K2v = null; }
  // the Realm's own great things: citadels on their chains, pillars, Hold doors, the glacier, lanterns, stacks and fire
  let land3 = null; if (big && !cave) try { const PP = sp.P || {}, K = (L, r) => (L || []).map((q) => [((q.x === undefined ? q.cx : q.x) + 0.5) * T, ((q.y === undefined ? q.cy : q.y) + 0.5) * T, typeof r === "function" ? r(q) : r]);
    const sites = [].concat(K(sp.SP, (q) => (q.stamp ? 4 : 12)), K(PP.caves, 12), K(PP.camps, (q) => (q.big ? 18 : 12)), K(sp.portals, 9), K(sp.titans, (q) => (q.R + 12) * T), exits.map((q) => [q.x, q.z, 9]), npcs.map((q) => [q.x, q.z, 4])), IN = (x, y) => { for (const z of sp.stamps || []) { const w = (z.ts && z.ts.w) || 0, h = (z.ts && z.ts.h) || 0; if (x > z.ox - 3 && y > z.oy - 3 && x < z.ox + w + 3 && y < z.oy + h + 3) return true; } return false; };
    land3 = makeRealmLand({ st, scene, camera, realm: info.realm, T, W, H, at: (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 3 : IN(x, y) ? (g[y][x] === 1 ? 1 : 9) : g[y][x]), inTown: IN, hgt, sites, hard, sky: L.sky, night: () => tod.night }); window.__vhLand3 = land3; } catch (e) { console.warn("realm land", e); }
  const hillSkip = new Set(), hillOn = new Map();
  // shallow water you can walk through: the tile by the bank, and all of a brook. Lava, ice and the deep stay shut (wade.js)
  const HOTL = over && /ember|metal/.test(info.realm), dry9 = (x, y) => { const t = at(x, y); return t === 0 || t === 1 || t === 8 || t === 9 || t === 10 || t === 11; };
  const shal9 = (x, y) => { if (!over || at(x, y) !== 3 || (HOTL && !(inTownT && inTownT[y * W + x]))) return false; if (liqT && liqT[y * W + x] && !/water|clear|silt|steam/.test(LQ[liqT[y * W + x] - 1])) return false; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (dry9(x + i, y + j)) return true; return false; };
  A.wade9 = shal9; st.track({ dispose() { if (A.wade9 === shal9) { A.wade9 = null; A.wet9 = 0; } } });
  const PK9 = cave ? 1 : PUD(info.realm), deep9 = (x, z) => { const X = Math.floor(x / T), Y = Math.floor(z / T), t = at(X, Y); if (t === 1 || t === 9 || (t !== 3 && !isWater(X - 1, Y) && !isWater(X + 1, Y) && !isWater(X, Y - 1) && !isWater(X, Y + 1))) return 0; return Math.min(0.42, 0.55 * sst(0.2, 0.85, wetF(x / T, z / T))); };
  const wade = room9 ? null : makeWade({ st, scene, deep: deep9, top: (x, z) => hgt(x, z) + (deep9(x, z) > 0.03 ? -0.11 : 0.01), pud: (x, z) => { const t = at(Math.floor(x / T), Math.floor(z / T)); return t === 1 || t === 9 ? puddleAt(x, z, PK9) : 0; }, sky: L.sky }), wadeL = []; window.__vhWade = wade;
  st.start((dt, t) => {
    if (wade) wade.undo(); if (HC) { for (const [o, off] of hillOn) o.position.y -= off; hillOn.clear(); }
    if (K2v) K2v.pre();
    frameN++;
    const p = A.p, inDlg = api.inDlg(), paused = api.sheetOpen() || inDlg;
    if (st.onFrame) st.onFrame(t);
    torches.forEach((x) => x.tick(t)); fires.forEach((x) => x.tick(t)); for (const q of TOWNS) if (q.lm) q.lm.tick(t); kit.tickStatics(dt);
    if (rv3) rv3.update(t, dt);
    { timeOfDay(); if (L.env && Math.abs(tod.night - (tod.envN === undefined ? -1 : tod.envN)) > 0.12) { tod.envN = tod.night; L.env.refresh(); } }
    // window glow breathes like a hearth behind the glass, stronger after dark
    winMat.emissiveIntensity = 0.5 * (1 + tod.night * 1.8) * (0.9 + 0.06 * Math.sin(t * 2.3) + 0.04 * Math.sin(t * 7.1 + 1.3));
    if (L.band) L.band.userData.tick(camera.position.x, camera.position.z); if (L.range) L.range.userData.tick(camera.position.x, camera.position.z); if (far9) far9.userData.tick(camera.position.x, camera.position.z);
    if (wx && tod.uT) wx.tick(dt); if (rays9) rays9.tick(dt, me.position.x, me.position.z); if (land3) land3.tick(dt, me.position.x, me.position.z);
    fx.userData.tick(dt, me.position.x, me.position.z); if (L.sky) L.sky.userData.tick(dt, camera.position.x, camera.position.z);
    burst.userData.tick(dt); steel.userData.tick(dt); tickBlows(dt); arc.userData.tick(dt, me.position.x, me.position.y, me.position.z, heroYaw);
    for (const k of sparks) if (k.s.visible) { k.t -= dt; k.s.scale.setScalar(0.5 + (0.28 - k.t) * 3); k.s.material.opacity = k.t * 3.5; if (k.t <= 0) k.s.visible = false; }

    // input: camera-relative intent becomes the sim's move vector
    dodgeCd = Math.max(0, dodgeCd - dt); rbD.classList.toggle("cool", dodgeCd > 0.05); if (frameN % 6 === 0) { const cb9 = document.getElementById("acast"); root.classList.toggle("v3-tray", !!cb9 && cb9.classList.contains("k2open")); }
    if (lockE && (lockE.dead || lockE.gone || Math.hypot(lockE.x - p.x, lockE.y - p.y) * PX > 32)) lockE = null; inp.lock = lockE && !paused ? { x: (lockE.x - p.x) * PX, z: (lockE.y - p.y) * PX } : null;
    yaw -= inp.turn * 0.006; inp.turn = 0; if (!paused) { let nf = null, nd9 = 7; if (frameN % 6 === 0) { for (const e of A.en) if (!e.dead && !e.gone && !e.yield && e.aggro) { const d9 = Math.hypot(e.x - p.x, e.y - p.y) * PX; if (d9 < nd9) { nd9 = d9; nf = e; } } A._nf = nf; } const e9 = A._nf; yaw = inp.assist(dt, yaw, null, e9 && !e9.dead ? { x: (e9.x - p.x) * PX, z: (e9.y - p.y) * PX } : null); } pitch = clamp(pitch + inp.pitch * 0.003, 0.1, 1.05); inp.pitch = 0;
    const k = inp.keys; if (k.arrowleft) yaw += dt * 2.2; if (k.arrowright) yaw -= dt * 2.2;
    let mv = moveIntent(inp, yaw);
    if (autoRun && mv.amt < 0.05) mv = { x: -Math.sin(yaw), z: -Math.cos(yaw), amt: 1 };
    if (inp.stick.on && autoRun) autoRun = false; // touching the stick takes over, as the message says
    // the stick pushed to its rim sprints (as in battle); Shift on a keyboard; auto-run jogs at full pace
    const rim = inp.stick.on && Math.hypot(inp.stick.x, inp.stick.y) > 0.92;
    const sprint = (k.shift || rim) ? 1.35 : 1;
    if (paused) api.move(0, 0, 1); else if (A.job) api.move(mv.amt > 0.3 ? mv.x : 0, mv.amt > 0.3 ? mv.z : 0, 1); else if (A.drive && work) heroYaw = work.drive(mv, dt); else if (dodgeT > 0) { dodgeT -= dt; api.move(dodgeV.x, dodgeV.z, 3.1); } else api.move(mv.amt > 0.05 ? mv.x * mv.amt : 0, mv.amt > 0.05 ? mv.z * mv.amt : 0, sprint);
    if (inp.click) { inp.click = 0; if ((!st.coarse || inp.dev !== "touch") && !paused) api.strike(); }

    // the hero follows the sim
    const hx = p.x * PX, hz = p.y * PX, dx = (p.x - px0) * PX, dz = (p.y - py0) * PX, spd = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    if (Math.hypot(dx, dz) > 4) { me.position.set(hx, 0, hz); } // fell and was dragged back, or a new spawn
    px0 = p.x; py0 = p.y;
    if (spd > 0.25 && !A.job && !A.drive && Math.hypot(dx, dz) < 4) heroYaw = angLerp(heroYaw, Math.atan2(dx, dz), 1 - Math.exp(-dt * 14));
    moveAmt = lerp(moveAmt, A.job || A.drive ? (work && A.job ? work.stepping() : 0) : spd / 3.2, 0.3);
    const cr9 = !!(api.sneaking && api.sneaking()); crouchK = lerp(crouchK, cr9 ? 1 : 0, 1 - Math.exp(-dt * 10)); if (cr9 !== !!rbC._on) { rbC._on = cr9; rbC.classList.toggle("on", cr9); }
    const dk = dodgeT > 0 ? Math.sin(Math.PI * (1 - dodgeT / 0.3)) : 0; me.rotation.order = "YXZ"; const cl9 = p.climb, cy9 = cl9 ? cl9.y : 0; if (cl9) { heroYaw = Math.atan2(cl9.d[0], cl9.d[1]) + (cl9.ph === "back" ? Math.PI : 0); moveAmt = cl9.ph === "up" && !(me.userData.ch && me.userData.ch.pose) ? 0.8 : 0.1; } me.position.set(hx, dk * 0.22 + cy9, hz); me.rotation.y = heroYaw; const ps9 = me.userData.ch && me.userData.ch.pose; if (ps9) { ps9.low(crouchK); ps9.tote(!rideNow9 && A.en.some((e) => e.bh && e.up9) ? 1 : 0); const c9 = p.climb; ps9.climb(c9 && (c9.ph === "up" || c9.ph === "down") ? { a: (c9.y || 0) * 5.5, rope: c9.rope } : null); } me.rotation.x = (ps9 ? 0 : crouchK * 0.26) + dk * 0.55; me.scale.y = 1 - (ps9 ? 0 : crouchK * 0.2) - dk * 0.16; if (ps9) { if (p.sh9 !== sh9) { if (sh9 !== undefined && p.sh9) ps9.loose(); sh9 = p.sh9 || 0; } if (p.ca9 !== ca9) { if (ca9 !== undefined && p.ca9) ps9.cast(); ca9 = p.ca9 || 0; } }
    const atkK = (p.atk || 0) > 0 ? p.atk / 0.2 : (p.atk2 || 0) > 0 && !(ps9 && ps9.busy) ? p.atk2 / 0.2 : 0; if ((p.atk || 0) > atkPrev + 0.05 && st.gfx !== "low") arc.userData.swing(me.userData.ch ? me.userData.ch.sw : undefined); atkPrev = p.atk || 0;
    // going down and getting up again
    { const f9 = A.fall, ch9 = me.userData.ch; if (f9 && !fallK) { fallK = 1; root.classList.add("v3-fall"); if (ch9) ch9.die(); fallYaw = 0; } if (f9 && f9.up && fallK === 1) { fallK = 2; fallT9 = 1.5; } if (fallK === 2) { fallT9 -= dt; if (fallT9 <= 0) { fallK = 3; if (ch9) ch9.rise(); } } if (!f9 && fallK) { if (fallK < 3 && ch9) ch9.rise(); fallK = 0; root.classList.remove("v3-fall"); }
      if (!ch9 && f9) me.rotation.x = f9.up ? 0 : -Math.min(1.5, f9.t * 2.4); }
    meStruck(hx, hz); animFigure(me, t, moveAmt, atkK, false, dt); arc.userData.trace(goat9 ? null : me); if (goat9) { me.visible = false; goat9.g.position.set(me.position.x, me.position.y, me.position.z); goat9.g.rotation.y = heroYaw; const hb = goat9.acts.Attack_Headbutt || goat9.acts.Attack_Kick, w9 = atkK > 0.05 && hb ? hb.getClip().name : moveAmt > 0.7 ? "Gallop" : moveAmt > 0.08 ? "Walk" : "Idle"; if (w9 !== goat9.cur && goat9.acts[w9]) { goat9.acts[w9].reset().fadeIn(0.15).play(); if (goat9.acts[goat9.cur]) goat9.acts[goat9.cur].fadeOut(0.15); goat9.cur = w9; } goat9.mixer.update(dt); } if (work) { work.tick(dt, t, hx, hz, frameN); const wy9 = work.pose(dt, heroYaw); if (wy9 !== null) heroYaw = wy9; }
    if (room9 && room9.mine) { const m9 = room9.mine(me, t, dt, sitUp); if (m9 !== null) { heroYaw = m9; me.rotation.y = m9; } }
    const rd9 = horseTick(dt, hx, hz, spd); rideNow9 = !!rd9; if (rd9) { if (me.userData.ch && !me.userData.ch.onHorse) { me.userData.ch.onHorse = true; if (window.VHSND) { VHSND.play("tack", 0.5); if (Math.random() < 0.6) VHSND.neigh(0.4, { wait: 0.25 }); } } if (seat(me, steed.tk, dt, steed.mps, { x: me.position.x, keep: 1 })) { reins(me, steed.tk, true); } } kickTick(dt, hx, hz, A.job ? 0 : spd, rd9 || A.drive); soundTick(dt, hx, hz, spd, !!(rd9 || A.drive), paused || api.inDlg()); if (ring) ring.userData.tick(hx, hz); if (life) life.tick(dt, hx, hz, spd); if (titans) titans.tick(api.sheetOpen() ? 0 : dt, t, hx, hz); for (const h of tethers) if (h.grp.parent && Math.hypot(h.x - hx, h.z - hz) < 45) h.tick(dt, 0);
    vit.set(p.hp, p.max, dt, (el) => proj(me.position.x, 2.25, me.position.z, el)); if (breadEl) breadEl.classList.toggle("vt-need", vit.low);
    hurtEl.style.opacity = p.flash > 0 ? Math.min(1, p.flash * 4).toFixed(2) : "0";
    if (room9) room9.tick(dt, t, hx, hz); if (indoor) indoor.tick(dt, t, hx, hz); if (lantern) { lantern.position.set(hx, 2.6, hz); lantern.intensity = lerp(42, 24, crouchK); lanternFill.intensity = lerp(8, 5, crouchK); } tickEye(dt);
    if (lanternFill) lanternFill.position.set(hx + Math.sin(heroYaw) * 2.2, 1.8, hz + Math.cos(heroYaw) * 2.2);

    // NPCs: markers, names, turning to look at you, chests that open
    let nearN = null, nd = 9;
    for (const o of npcs) {
      const n = o.n, vis = !n.vis || n.vis(); if (o.obj) o.obj.visible = vis; if (n.down && o.fig) { o.fig.position.set(o.x, 0.16, o.z + 0.8); o.fig.rotation.set(-Math.PI / 2, 0, 0); } if (n.wk9) { o.x = n.px * PX; o.z = n.py * PX; if (o.fig) { o.fig.position.set(o.x, 0, o.z); o.fig.rotation.set(0, n.fa, 0); if (n.lie) { o.fig.position.set(n.lie[0] * T, 0.72, (n.lie[1] + 0.75) * T); o.fig.rotation.set(-Math.PI / 2, 0, 0); } } }
      const d = Math.hypot(o.x - hx, o.z - hz);
      if (frameN % 10 === 0 || o.mk < 0) {
        const mk = vis && n.mk ? (n.mk() || 0) : 0;
        if (mk !== o.mk) { o.mk = mk; if (o.mark) { scene.remove(o.mark); o.mark = null; } if (markTex[mk]) { o.mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex[mk], transparent: true, depthWrite: false, fog: false })); o.mark.scale.setScalar(1.1); o.mark.renderOrder = 12; scene.add(o.mark); } }
        if ((n.chest || n.lbx) && o.obj && o.obj.userData.lid) { let open = false; try { open = n.open9 ? n.open9() : n.d() === "chest_empty"; } catch (e) {} o.obj.userData.lid.rotation.x = open ? -1.1 : 0; if (!o.obj.userData.lid.userData.hinge) o.obj.userData.lid.position.z = open ? -0.2 : 0; o.obj.userData.glow.visible = !open; }
      }
      if (o.plotG) { o.plotG.visible = vis && d < (st.coarse ? 52 : 90); if (vis) tickPlot(o, Math.min(dt, 0.1), d); o.d = 99; if (vis && d < nd) { nd = d; nearN = o; } continue; }
      if (o.mark) {
        o.mark.position.set(o.x, (n.small ? 2.3 : 2.95) + Math.sin(t * 3 + o.x) * 0.12, o.z);
        // on screen the marker stays between ~18px and ~12% of the screen height, whatever the camera distance; it fades out
        // once you are close (the Talk pill names who you are talking to) or the camera is right on top of it
        const dc = Math.max(0.5, camera.position.distanceTo(o.mark.position)), Hs = root.clientHeight || 390, k = 2 * dc * Math.tan(camera.fov * Math.PI / 360) / Hs;
        const px = o.mk > 2 ? clamp(1.5 / k, 30, 60) : clamp(1.1 / k, 18, Math.min(52, Hs * 0.12)); o.mark.scale.setScalar(px * k);
        const fade = Math.min(clamp((d - 2.4) / 2.2, 0, 1), clamp((dc - 2.2) / 2, 0, 1));
        o.mark.material.opacity = fade; o.mark.visible = vis && fade > 0.02;
      }
      o.d = vis && n.name ? d : 99; if (!vis && o.fig) continue;
      if (o.fig && vis) { const life = roams(o) && d < 60 ? npcLife(o, Math.min(dt, 0.1), t, d, paused) : null; if (d < 5 && !n.wk9 && !(room9 && room9.pose)) o.fig.rotation.y = angLerp(o.fig.rotation.y, Math.atan2(hx - o.x, hz - o.z), 1 - Math.exp(-dt * 4)); if (d < 40 || frameN % 4 === 0) animFigure(o.fig, t, n.wk9 ? n.mv9 || 0 : life ? life.mv : 0, life ? life.atk : 0, false, d < 40 ? dt : dt * 4, d > 25 ? 2 : 0); if (room9 && room9.pose) room9.pose(o, n, t, dt, sitUp); }
      if (o.obj && o.obj.userData.veil) o.obj.userData.veil.material.opacity = 0.35 + 0.15 * Math.sin(t * 3);
      if (vis && d < nd) { nd = d; nearN = o; }
    }
    if (CROWDN && TOWNS.length) tickCrowd(Math.min(dt, 0.1), t, hx, hz);
    // a passer-by speaks: era-checked barks per Realm, one at a time, never from a quest giver or mid-conversation
    if (barkO) { barkT -= dt; if (barkT <= 0 || paused || barkO.d > 6) { barkEl.hidden = true; barkO = null; } else if (proj(barkO.x, barkO.n.small ? 2.1 : 2.6, barkO.z, barkEl)) { // the words stay on the screen, and clear of the fighting buttons
      const W9 = root.clientWidth, H9 = root.clientHeight; let bx = (v3.x * 0.5 + 0.5) * W9, by = (-v3.y * 0.5 + 0.5) * H9; bx = clamp(bx, 130, W9 - 130); if (by > H9 - 90) by = H9 - 90; if (bx > W9 - 320) by = Math.min(by, H9 - 125); by = Math.max(by, 120); barkEl.style.transform = "translate(" + bx.toFixed(1) + "px," + by.toFixed(1) + "px) translate(-50%,-100%)"; } }
    else if (!paused && barkPool.length && frameN % 12 === 0) {
      for (const o of npcs) { if (!o.fig || o.n.lie || o.n.down || A.rob || A.tres || o.mk > 0 || o.d > 3.6 || (o.barkCd || 0) > t) continue; o.barkCd = t + 40; barkO = o; barkT = 4.5; barkEl.textContent = "“" + barkPool[Math.floor(Math.random() * barkPool.length)] + "”"; break; }
    }
    // name plates (people only: plots, signs and chests get none): the person the Talk pill points at (or the nearest), plus up to two others close by, dimmer;
    // a plate that would overlap one already placed is hidden, so they never stack
    byD.length = 0; for (const o of npcs) if (o.fig && o.d < 8 && !o.n.lie && !o.n.down) byD.push(o); byD.sort((a, b) => a.d - b.d);
    { const tn = useAct && !useAct.door ? useAct.n : ""; const ti = tn ? byD.findIndex((o) => o.n.name === tn) : -1; if (ti > 0) byD.unshift(byD.splice(ti, 1)[0]); }
    const placed = [];
    for (let i = 0; i < nameEls.length; i++) {
      const el = nameEls[i], o = byD[i];
      if (!o || paused || A.sit9 || A.dnc9 || (i > 0 && o.d > (room9 && room9.pose ? 2.6 : 4.5))) { el.hidden = true; continue; }
      if (el._o !== o) { el._o = o; el.textContent = o.n.name; el._w = 0; }
      v3.set(o.x, o.n.small ? 1.75 : 2.25, o.z).project(camera);
      if (v3.z > 1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1) { el.hidden = true; continue; }
      const sx = (v3.x * 0.5 + 0.5) * root.clientWidth, sy = (-v3.y * 0.5 + 0.5) * root.clientHeight;
      if (el.hidden) el.hidden = false;
      if (!el._w) { el._w = el.offsetWidth || 90; el._h = el.offsetHeight || 22; }
      const bx = { l: sx - el._w / 2 - 4, r: sx + el._w / 2 + 4, t: sy - el._h - 3, b: sy + 3 };
      if (placed.some((q) => bx.l < q.r && bx.r > q.l && bx.t < q.b && bx.b > q.t)) { el.hidden = true; continue; }
      placed.push(bx);
      el.style.transform = "translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px) translate(-50%,-100%)" + (i ? " scale(.86)" : "");
      el.style.opacity = i ? clamp(1.1 - o.d / 6, 0.3, 0.6).toFixed(2) : "1";
    }
    // the objective tracker: shown when it changes (the clock does not count), faded after a few quiet seconds
    if (objEl && frameN % 10 === 0) {
      const key = (objEl.textContent || "").replace(/Day \d+ \d\d:\d\d( night)?/, "").replace(/\d+ crowns/, "");
      if (key !== objKey) { objKey = key; objShow(6); }
    }
    if (objT && performance.now() > objT) { objT = 0; if (objEl) objEl.classList.remove("v3-objon"); }
    // tips (the area toast) fade after about three seconds of wall time, however slowly the sim's own timer runs
    if (toastEl && frameN % 3 === 0) {
      if (toastEl.hidden) { toastK = ""; toastEl.classList.remove("v3-tfade"); }
      else if (toastEl.textContent !== toastK) { toastK = toastEl.textContent; toastT = performance.now(); toastEl.classList.remove("v3-tfade"); }
      else if (performance.now() - toastT > (toastEl.classList.contains("tap9") ? 7000 : 3000)) toastEl.classList.add("v3-tfade");
    }
    // foes (create lazily near the player), items, missiles, effects
    wearTick(); syncFoes(dt, t, hx, hz); syncMates(dt, t, hx, hz); syncParties(dt, t, hx, hz); if (camps3.length) tickCamps(t); if (farMarks.length) tickFar(t, hx, hz); if (escort) tickEscort(dt, t, hx, hz); if (wildOn) { wildT -= dt; syncWild(Math.min(dt, 0.1), hx, hz, wildT <= 0); if (wildT <= 0) wildT = 1.5; } if (frameN % 10 === 0) { syncSigns(hx, hz); syncQuestBeams(hx, hz); if (places9.length) syncPlaces(hx, hz); if (camps3.length) syncCamps(hx, hz); if (big) lazyNpcs(hx, hz); for (const l of townNames) { const d = Math.hypot(l.position.x - hx, l.position.z - hz); l.material.opacity = clamp((110 - d) / 40, 0, 1) * clamp((d - 8) / 10, 0, 1); l.visible = l.material.opacity > 0.02; } }
    syncItems(t); syncProj(); syncFx();
    // exits: soft pulse; locked ones dim
    if (frameN % 15 === 0) for (const o of exits) { let lk = ""; try { lk = o.e.lock ? o.e.lock() : ""; } catch (e) {} o.locked = !!lk; if (o.veil) o.veil.material.color.set(lk ? 0xff6a5a : 0xfff0c0); if (o.sign) o.sign.material.opacity = lk ? 0.45 : 1; }
    for (const o of exits) { if (o.veil) o.veil.material.opacity = (o.locked ? 0.06 : 0.1) + 0.06 * Math.sin(t * 3 + o.x); if (o.flag) o.flag.rotation.y = Math.sin(t * 1.7 + o.x) * 0.25; if (o.sign) { const d = Math.hypot(o.x - hx, o.z - hz); o.sign.visible = d < (over ? 70 : 40) && !(o.live && o.e.live && !o.e.live()); if (o.live && o.e.live && frameN % 15 === 0) { const on = !!o.e.live(); for (const q of o.live) q.visible = on; } } }
    // house plates: only the nearest building's plate shows, so plates never stack up or crowd the screen edge
    tickMugs(t, hx, hz);
    { let si = -1, sd = 1e9; for (let i = 0; i < signs.length; i++) { const d = Math.hypot(signs[i].position.x - hx, signs[i].position.z - hz); if (d < sd) { sd = d; si = i; } }
      for (let i = 0; i < signs.length; i++) { const s = signs[i]; s.material.opacity = i === si ? clamp(1.6 - sd / 12, 0, 1) : 0; s.visible = s.material.opacity > 0.02; } }

    if (over && frameN % 12 === 0 && api.fort) { const fo = api.fort(), kf = fo ? [fo.st, fo.left, fo.com].join() : ""; if (kf !== fortEl._k) { fortEl._k = kf; fortEl.hidden = !fo; if (fo) { fortEl.className = "v3-fort " + fo.st.toLowerCase(); fortEl.innerHTML = "<b>" + fo.st + "</b>" + esc(fo.name) + " · " + fo.left + " of " + fo.all + " left" + (fo.com ? " · commander alive" : " · commander dead"); } } }
    if (over) { const c9 = p.climb; gripEl.hidden = !(c9 && c9.ph === "up"); if (c9 && c9.ph === "up") gripEl.firstChild.style.width = Math.max(0, c9.grip) + "%"; else if (c9 && c9.ph === "top" && !c9.told) { c9.told = 1; st.msg("Forward drops you inside. Back takes you down again. Wait here as long as you like.", 4); } }
    // the Use button: talk / open / enter / parley from the sim, or a door into the town's menus
    if (frameN % 2 === 0) { refreshUse(hx, hz); useBtn.hidden = !useAct || paused; }
    // your goal, wherever the story (or the quest you follow) has it
    HX9 = hx; HZ9 = hz;
    if (frameN % 12 === 1) { const tp = api.target(); goal = tp ? { x: tp.x * PX, z: (tp.y + 8) * PX, lab: tp.lab || "Your goal" } : null; beaconOn = !!goal; }
    if (goal && gLv < 2 && !inDlg) { // beyond the draw distance the pillar stands on the same bearing, nearer and to scale
      const d = Math.hypot(goal.x - hx, goal.z - hz), q = Math.min(1, 300 / Math.max(1, d)), k9 = Math.max(1.5, d * q / 30), x = hx + (goal.x - hx) * q, z = hz + (goal.z - hz) * q, h9 = 40 + d * q * 0.3; beacon.visible = d > 5; beacon.scale.set(k9, h9, k9);
      beacon.position.set(x, hgt(x, z) + h9 / 2 - 1 - d * q * 0.05, z); beacon.material.opacity = (0.62 + 0.08 * Math.sin(t * 2.2)) * clamp((d - 5) / 9, 0, 1);
    } else beacon.visible = false;
    trailTick(t, hx, hz); goalScreen();

    // culling: far chunks off
    if (big && frameN % 6 === 0) streamChunks(hx, hz, 2);
    if (frameN % 5 === 2 && hcells.size) streamHouses(hx, hz, 1);
    if (frameN % 20 === 7) syncTowns(hx, hz); if (tradeMarks.length) tickMarks(hx, hz);
    if (big) townAir(dt, hx, hz);
    if (hotL && frameN % 9 === 3) hotTick(hx, hz);
    if (frameN % 8 === 0) for (const c of chunks) { const d = Math.hypot(c.x - hx, c.z - hz); if (!small) c.grp.visible = d < SEE; if (c.near) { const nv = d < LODR; c.near.visible = nv; c.far.visible = !nv; } }

    // camera: over the shoulder; in a conversation, frame the speaker; never through a wall
    if (inDlg && !talkTo) { talkTo = nearN && nd < 4 ? nearN : null; dlgCamT = 0; } else if (!inDlg) talkTo = null;
    let cx = hx, cz = hz, dist = 6 * st.distK * (inp.zoom || 1), side = 0.45, pt = pitch, cy = 0;
    if (A.fall) { const f9 = A.fall; if (!f9.up) { const k9 = Math.min(1, f9.t / 2.6), e9 = k9 * k9 * (3 - 2 * k9); fallYaw = e9 * 0.5; dist = lerp(dist, 7.4, e9); pt = lerp(pitch, 0.85, e9); cy = -1.1 * e9; side = lerp(side, 0, e9); } else { const k9 = Math.min(1, Math.max(0, (f9.t - 4) / 1.7)); dist = lerp(4.2, dist, k9); pt = lerp(0.2, pitch, k9); cy = lerp(-0.9, 0, k9); fallYaw = 0; } }
    if (A.look) { heroYaw = Math.atan2((A.look.x - A.p.x), (A.look.y - A.p.y)); yaw = heroYaw + Math.PI; A.look = null; }
    { const w9 = work && work.cam(); if (w9) { if (!w9.soft || Math.abs(inp.turn || 0) < 0.5) yaw = angLerp(yaw, w9.yaw, 1 - Math.exp(-dt * (w9.soft ? 1.6 : 4))); dist = w9.dist * st.distK; pt = w9.pt; if (w9.soft) cy = 0.9; else side = 0; } }
    { const c9 = room9 && room9.cam && room9.cam(); if (c9) { dist = c9.dist * st.distK; pt = lerp(pt, c9.pt, 0.75); side = 0.15; if (Math.abs(inp.turn || 0) < 0.5) yaw += dt * 0.05; } }
    if (talkTo) { dlgCamT = Math.min(1, dlgCamT + dt * 2); const ty = Math.atan2(talkTo.x - hx, talkTo.z - hz); yaw = angLerp(yaw, ty + Math.PI + 0.45, dt * 2); cx = lerp(hx, talkTo.x, 0.7); cz = lerp(hz, talkTo.z, 0.7); dist = lerp(dist, 3.4, dlgCamT); pt = lerp(pitch, 0.1, dlgCamT); side = 0.15; cy = -1.0 * dlgCamT; }
    // pull in when a building or cave wall sits between the hero and the camera
    { const bx = Math.sin(yaw) * Math.cos(pt), bz = Math.cos(yaw) * Math.cos(pt); let free = dist;
      if (sp.over && !A.job && !(++tallN % 4)) { tallD = 99; for (let s = 1.4; s < dist; s += 0.45) { const h = hard.tall(cx + bx * s, cz + bz * s); if (h > 0 && 1.2 + s * Math.sin(pt) < h) { tallD = Math.max(1.6, s - 0.4); break; } } } if (tallD < free) free = tallD; // crates and the like: looked up every fourth frame
      if (!A.job) for (let s = 0.8; s < dist; s += 0.45) { const h = solidAtW(cx + bx * s, cz + bz * s); if (h > 0 && 1.2 + s * Math.sin(pt) < h) { free = Math.min(free, Math.max(1.6, s - 0.4)); break; } }
      dist = Math.min(dist, free); if (indoor && indoor.room && !A.job) dist = indoor.room(cx, cz, bx, bz, dist); }
    if (HC) {
      // everyone and everything that moves stands on the hills this frame (undone at the start of the next)
      if (!hillSkip.size) { [wx && wx.mesh, land3 && land3.grp, L.sky, L.band, L.range, far9, fx, kick, ring, L.sun, L.hemi, ...(life ? life.objs() : [])].forEach((o) => o && hillSkip.add(o)); for (const c of chunks) hillSkip.add(c.grp); }
      for (const o of scene.children) { if (hillSkip.has(o) || o.isCamera || o === L.sun.target || o.isDirectionalLight || o.isHemisphereLight || o.isAmbientLight || o.userData.hillBaked) continue; const off = hgt(o.position.x, o.position.z); if (off) { o.position.y += off; hillOn.set(o, off); } }
      cy = hgt(cx, cz) + (A.fall || A.drive ? cy : 0);
    }
    if (wade) { if (frameN % 12 === 1 || !wadeL.length) { wadeL.length = 0; for (const o of scene.children) if (o.userData && o.userData.ch && o.visible && Math.abs(o.position.x - hx) < 26 && Math.abs(o.position.z - hz) < 26) wadeL.push({ o, me: o === me }); if (steed && steed.g.visible) { const q9 = wadeL.find((w) => w.me); if (q9) q9.big = 1; wadeL.push({ o: steed.g, big: 1, me: 1 }); } if (wadeL.length > 26) wadeL.length = 26; }
      A.wet9 = A.ttn9 || p.climb || A.fall || A.drive ? 0 : wade.walk(dt, wadeL, hx, hz); wade.rain(dt, hx, hz, wx && wx.amt && !(wx.amt.snow > 0.3) && VH_WX.value.x > 0.2 ? wx.amt.amt : 0); wade.tick(dt, 0.35 + 0.65 * (1 - tod.night)); }
    const gz9 = titans && !A.ttn9 && !A.fall && !A.drive ? titans.gaze(hx, hz, yaw, dt) : 0; if (gz9 > 0.01) { pt = lerp(pt, -0.03, gz9); dist = lerp(dist, 7.6 * st.distK, gz9); }
    if (p.climb) { cy += p.climb.y; if (p.climb.ph === "up") pt = Math.min(pt, 0.2); }
    followCam(camera, cx, cy, cz, yaw + (A.fall ? fallYaw : 0), pt, dist, side, dt);
    drunkLook(dt);
    if (HC) { const gh = hgt(camera.position.x, camera.position.z) + 0.7; if (camera.position.y < gh) camera.position.y = gh; }
    if (gz9 > 0.01) camera.rotateX(gz9 * 0.27);
    if (titans) { const td9 = /^titan[a-z]*:(\d)/.exec(String(A.dlg || "")); titans.frame(td9 ? +td9[1] : -1, dt);
      if (A.ttn9) { if (titans.ride(A.ttn9, dt, yaw, Math.max(-0.35, pt - 0.12))) { hillOn.delete(me); if (scene.fog) scene.fog.density *= 1 - 0.62 * Math.min(1, A.ttn9.t / 11); } else { A.ttn9 = null; me.position.y = hillOn.get(me) || 0; } } titans.sync(); }
    if (!cave) { const hy9 = hgt(hx, hz); tod.place(hx, hy9, hz); }
    if (K2v) K2v.tick(dt, hx, hz, heroYaw);
    { if (!near0) near0 = camera.near; const n9 = A.job && work ? Math.max(near0, Math.min(dist - 1.8, 3.4)) : near0; if (Math.abs(camera.near - n9) > 0.01) { camera.near = n9; camera.updateProjectionMatrix(); } } // at work, nothing between you and the camera is drawn
  });

  return {
    me, A, npcs, exits, doors, foes, crowd, minds,
    near: () => (useAct ? (useAct.door ? useAct.door.key : "npc:" + (useAct.n || "")) : null),
    goTo(key) { // test hook: stand beside an NPC (by id or name) or a door; the sim position is moved, nothing else
      const n = A.npcs.find((q) => q.id === key || q.name === key); if (n) { A.p.x = n.px; A.p.y = n.py + 12; return true; }
      const d = doors.find((q) => q.key === key); if (d) { A.p.x = d.x / PX; A.p.y = d.z / PX; return true; } return false; },
    face() { return { x: Math.sin(heroYaw), y: Math.cos(heroYaw) }; },
    // light auto-target: the closest foe in front within reach (strike) or bow range (shot)
    aim(range) {
      if (lockE && !lockE.dead) { const lx = lockE.x - A.p.x, ly = lockE.y - A.p.y, ld = Math.hypot(lx, ly) || 1; if (ld < (range || 40)) { heroYaw = Math.atan2(lx, ly); return { x: lx / ld, y: ly / ld }; } }
      let best = null, bs = 1e9; const fx = Math.sin(heroYaw), fz = Math.cos(heroYaw), r = range || 34;
      for (const e of A.en) { if (e.dead || e.gone || e.yield) continue; const ddx = e.x - A.p.x, ddy = e.y - A.p.y, d = Math.hypot(ddx, ddy); if (d > r || d < 1) continue; const c = A.drive ? 1 : (ddx * fx + ddy * fz) / d; if (c < (range ? 0.55 : -0.2)) continue; const sc = d * (1.6 - c); if (sc < bs) { bs = sc; best = { x: ddx / d, y: ddy / d }; } }
      if (best) heroYaw = Math.atan2(best.x, best.y);
      return best || { x: fx, y: fz };
    },
    state: () => ({ x: A.p.x, y: A.p.y, hp: A.p.hp, foes: foes.size, npcs: npcs.length, marks: npcs.filter((o) => o.mark).length, beacon: beaconOn, chunks: chunks.length, doors: doors.length, use: useAct ? useAct.l + "|" + (useAct.n || "") : "", frames: st.frames, dlg: api.inDlg() })
  };
}
