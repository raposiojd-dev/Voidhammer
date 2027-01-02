// Voidhammer: The Shattered Realms. Field battles and sieges you fight yourself, Bannerlord-style.
// You control your hero directly (stick, look, Strike / Block / Shoot with light auto-target); your men stand in
// formations by troop type (infantry line, shield wall, archers, cavalry) and take orders from a thumb-sized order fan:
// Follow me, Hold, Charge, Advance, Shield wall, Fire at will / Hold fire. Archers loose arcing volleys you can see,
// cavalry charge home with impact and knockback, morale breaks lines, and Kaelren fights at your side (as on the
// battle sheet: wounded, never killed). Sieges add walls, a gate, towers, ladders and a ram (siege3d.js builds the walls).
// The scene never touches game numbers: it reports how much of each side is left, and the bridge feeds that to
// finishBattle exactly as the 2D field does.
import { makeDaylight } from "./daylight.js";
import { makeVitals } from "./vitals.js";
import { K3 } from "./scene3d.js";
import { tack, seat, reins, footfalls } from "./rider.js";
import { Lamp } from "./lamps.js";
import { KIT_LOOK } from "./outfit.js";
import { setBiome, pack as mpack, modelProp, biomeOf, pickW } from "./models.js";
import { clone as skClone } from "./lib/SkeletonUtils.js";
import { makeWeather } from "./weather.js";
import { makeLife } from "./life.js";
import { skyline, landReady } from "./land.js";
import { bursts, bladeArc, strikeFx, Merge, paintedSky, grassField, groundMat, horizonBand, loadArt, useSkyEnv, footDust, grassRing } from "./art.js";
import { buildSiege } from "./siege3d.js";
import { FORM, formNow, decide, plansFor } from "./tactics.js";
const { THREE, REALMS, VOIDC, GROUND_TEX, GRASS_TINT, GRASS_N, PUD, CLOUD, COLD, tree, hashStr, rng, vnoise, clamp, lerp, angLerp, shade, mix,
  makeStage, makeKit, whenChars, heroLook, canonPal, kaelLook, figure, animFigure, Batch, lights, particles, followCam, moveIntent, esc } = K3;

const G = 9.8;
const ORD = { follow: "Follow me", hold: "Hold", charge: "Charge!", advance: "Advance", wall: "Shield wall", back: "Fall back", go: "Go there", hill: "Take the hill", flank: "Flank", flankl: "Flank left", flankr: "Flank right", tinf: "At their foot", tarch: "At their bows", tcav: "At their horse", rally: "Rally!" };
let styled = false;
function styleOnce() {
  if (styled) return; styled = true;
  const st = document.createElement("style");
  st.textContent = `
#vh3d .b3-btns{position:absolute;right:calc(.7rem + var(--vh-sr,0px));bottom:calc(1rem + var(--vh-sb,env(safe-area-inset-bottom,0px)));display:grid;grid-template-columns:auto auto;grid-template-rows:auto auto;gap:.55rem;align-items:end;justify-items:center}
#vh3d .b3-btns button{border-radius:50%;border:2px solid #c8a060;color:#fff2cf;font:700 .74rem 'Cinzel',Georgia,serif;letter-spacing:.06em;text-shadow:0 1px 2px #000;box-shadow:0 4px 14px #000a;touch-action:none;cursor:pointer;padding:0}
#vh3d .b3-btns [data-b=atk]{grid-column:2;grid-row:2;width:5.6rem;height:5.6rem;background:radial-gradient(circle at 40% 30%,#c23a2a,#5a120c 70%)}
#vh3d .b3-btns [data-b=blk]{grid-column:1;grid-row:2;width:4.4rem;height:4.4rem;background:radial-gradient(circle at 40% 30%,#6a7a8a,#1e2630 70%)}
#vh3d .b3-btns [data-b=shoot]{grid-column:2;grid-row:1;width:4.2rem;height:4.2rem;background:radial-gradient(circle at 40% 30%,#8a7a3a,#2a240c 70%)}
#vh3d .b3-btns .b3-use{position:absolute!important;right:calc(100% + .7rem);bottom:4.4rem;min-width:8.6rem;min-height:3rem;border:2px solid #e3c27a!important;border-radius:999px!important;background:radial-gradient(circle at 50% 30%,#4a3214,#1a1208 80%)!important;font-size:.74rem!important;padding:.6rem 1rem!important;justify-content:center!important}#vh3d .b3-btns .b3-use[hidden]{display:none!important}#vh3d .b3-btns .b3-use:before{display:none!important}
#vh3d .b3-btns .b3-dge{position:absolute!important;right:calc(100% + .7rem);bottom:.4rem;width:3.4rem!important;height:3.4rem!important;justify-content:center!important;border:2px solid #b8923a!important;border-radius:50%!important;background:radial-gradient(circle at 38% 30%,#3c3226,#120d08 72%)!important}#vh3d .b3-btns .b3-dge:before{display:none!important}#vh3d .b3-btns .b3-dge svg{width:1.6rem;height:1.6rem;fill:none;stroke:#f0e0b8;stroke-width:1.8;stroke-linecap:round}#vh3d:not(.touch) .b3-dge{display:none!important}
#vh3d .b3-btns button.on{filter:brightness(1.5);transform:scale(.95)}
/* the same painted medallions as the field and the caves: a bronze ring with the label on a plate below */
#vh3d .b3-btns button{background:none!important;border:0!important;box-shadow:none!important;border-radius:0!important;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:0 0 .05rem;color:#f3e6c6;font:700 .56rem/1 'Cinzel',Georgia,serif;letter-spacing:.08em;text-transform:uppercase;text-shadow:0 1px 2px #000;filter:none}
#vh3d .b3-btns button:before{content:'';position:absolute;left:0;top:0;width:100%;aspect-ratio:1/1;background:var(--bimg) center/contain no-repeat;transition:transform .08s;filter:drop-shadow(0 5px 8px rgba(0,0,0,.7))}
#vh3d .b3-btns button>span{position:relative;display:inline-block;padding:.12rem .45rem;border-radius:2px;background:rgba(10,7,4,.78);border:1px solid rgba(201,162,74,.45);white-space:nowrap}
#vh3d .b3-btns button:active:before,#vh3d .b3-btns button.on:before{transform:scale(.93);filter:brightness(1.35)}
#vh3d .b3-btns button.on{transform:none}
#vh3d .b3-btns [data-b=atk]{--bimg:url(img/btn_strike.webp);width:5.4rem!important;height:6.4rem!important}
#vh3d .b3-btns [data-b=blk]{--bimg:url(img/btn_block.webp);width:4.2rem!important;height:5.1rem!important}
#vh3d .b3-btns [data-b=shoot]{--bimg:url(img/btn_shoot.webp);width:4.2rem!important;height:5.1rem!important}
#vh3d .b3-btns [data-b=cast]{--bimg:url(img/btn_cast.webp);width:4.2rem!important;height:5.1rem!important}
#vh3d .b3-btns [hidden]{display:none!important}
#vh3d .b3-btns button{outline:0}#vh3d .b3-btns button:after{display:none!important}
#vh3d .b3-btns button{outline:0}#vh3d .b3-btns button:after{display:none!important}
#vh3d .b3-ordbtn{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(1rem + env(safe-area-inset-bottom,0px));padding:.85rem 1.5rem;border-radius:999px;border:2px solid #e3c27a;background:radial-gradient(circle at 50% 30%,#4a3214,#1a1208 70%);color:#fff2cf;font:700 .95rem 'Cinzel',Georgia,serif;letter-spacing:.08em;box-shadow:0 0 18px #c8873a66,0 6px 16px #000;touch-action:none;cursor:pointer}
#vh3d .b3-ordbtn small{display:block;font:500 .6rem 'IBM Plex Mono',monospace;letter-spacing:.12em;color:#e8d8a8;text-transform:uppercase}
#vh3d .b3-fan{position:absolute;left:50%;bottom:calc(5.6rem + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:none;flex-direction:column;align-items:center;gap:.45rem;padding:.6rem;background:#0c0906e6;border:1px solid #8a6a30;border-radius:8px;box-shadow:0 10px 30px #000c;max-width:94vw}
#vh3d .b3-fan.on{display:flex}
#vh3d .b3-fan .row{display:flex;gap:.35rem;flex-wrap:wrap;justify-content:center}
#vh3d .b3-fan button{min-width:5.6rem;padding:.75rem .6rem;border-radius:6px;border:1px solid #6a5535;background:#1a1610;color:#efe6cf;font:600 .78rem 'Cinzel',Georgia,serif;cursor:pointer;touch-action:none}
#vh3d .b3-fan button small{display:block;font:500 .55rem 'IBM Plex Mono',monospace;color:#b8a07a;margin-top:.15rem}
#vh3d .b3-fan .grp button{min-width:4.4rem;padding:.5rem .4rem;font-size:.66rem}
#vh3d .b3-fan{left:0!important;right:0;margin:0 auto;width:max-content;transform:none!important;box-sizing:border-box;gap:.3rem;padding:.5rem .7rem;z-index:7}#vh3d .b3-fan .row{padding:0!important;margin:0!important;border:0!important;background:none!important;box-shadow:none!important;gap:.3rem}#vh3d .b3-fan .row:before,#vh3d .b3-fan .row:after{display:none!important}#vh3d .b3-fan button{min-width:5.7rem;padding:.3rem .5rem;min-height:42px;font-size:.7rem}#vh3d .b3-fan .grp button{min-width:5rem;padding:.3rem .4rem}#vh3d .b3-fan.plan{background:linear-gradient(#0c090600,#0c0906e0 30%);border-color:transparent;box-shadow:none}#vh3d .b3-fan.plan{bottom:calc(.5rem + env(safe-area-inset-bottom,0px))!important}#vh3d.b3-pl .b3-btns,#vh3d.b3-pl .b3-ordbtn,#vh3d.b3-pl .v3-touch,#vh3d.b3-pl .v3-msg,#vh3d.b3-pl .v3-ord,#vh3d.b3-pl .v3-hp{display:none!important}#vh3d .b3-fan i{flex:0 0 .8rem}#vh3d .b3-fan [hidden]{display:none!important}#vh3d .b3-fan button:disabled{opacity:.32}#vh3d .b3-fan .go{background:#c8873a;color:#1a1208;border-color:#ffd884;min-width:10rem}#vh3d .b3-hd{text-align:center;font:500 .74rem Inter,system-ui,sans-serif;color:#d8ccb0}#vh3d .b3-hd b{display:block;font:700 1rem 'Cinzel',Georgia,serif;color:#ffe2a0;letter-spacing:.06em;margin-bottom:.15rem}#vh3d .b3-groups i{font-style:normal;color:#ffb45a}#vh3d .b3-groups i.x{color:#ff6a5a}
#vh3d .b3-fan button.on{background:#c8873a;color:#1a1208;border-color:#ffd884}
#vh3d .b3-groups{position:absolute;left:.8rem;top:calc(5.2rem + env(safe-area-inset-top,0px));pointer-events:none;font:500 .62rem 'IBM Plex Mono',monospace;color:#e8d8b0;text-shadow:0 1px 2px #000;line-height:1.6;letter-spacing:.06em}
#vh3d .b3-groups b{color:#ffd884;font-weight:600}
#vh3d .v3-keys.b3k{bottom:auto;top:calc(3.6rem + env(safe-area-inset-top,0px));right:1rem;transition:opacity 1s}
@media (max-width:600px){#vh3d .b3-groups{top:calc(7.4rem + env(safe-area-inset-top,0px))}#vh3d .b3-ordbtn{bottom:calc(7.2rem + env(safe-area-inset-bottom,0px));padding:.7rem 1.1rem;font-size:.85rem}#vh3d .b3-fan{bottom:calc(11.6rem + env(safe-area-inset-bottom,0px))}#vh3d .b3-fan button{min-width:4.6rem;padding:.65rem .4rem;font-size:.7rem}}
`;
  document.head.appendChild(st);
}

export function battle(api, info, done) {
  styleOnce();
  let st;
  try { st = makeStage(info.siege ? "The walls are manned…" : "The lines are forming…", { keys: ["w", "a", "s", "d", "q", "e", "f", "c", "h", "r", "v", "b", "x", "g", "1", "2", "3", "4", "5", "6", "7", "8", "9", "l", " ", "shift", "control", "arrowup", "arrowdown", "arrowleft", "arrowright", "escape", "t", "tab", "m"] }); }
  catch (e) { api.fail(e); setTimeout(() => done({ how: "fail" }), 0); return null; }
  loadArt(st, info.realm);
  const ctl = { ready: false, stop() { if (ctl.ready) return; ctl.off = true; st.dispose(); done({ how: "fail" }); }, fast() {}, state: () => ({}) };
  whenChars(() => {
    if (ctl.off) return;
    try { Object.assign(ctl, buildBattle(st, api, info, done)); ctl.ready = true; }
    catch (e) { api.fail(e); st.dispose(); setTimeout(() => done({ how: "fail" }), 0); }
  }, info.siege ? ["nature", "castle", "horse"] : ["nature", "horse"]);
  return ctl;
}

// the field is lit from the side and a little behind the enemy, so both lines stand out from the ground and throw long shadows
const BSUN = [38, 27, -14];
function buildBattle(st, api, info, done) {
  setBiome(info.realm);
  const isVoid = info.kind === "void" || info.kind === "rift";
  const P = REALMS[info.realm] || REALMS.ember, kit = makeKit(st), { scene, camera, inp } = st, rand = rng((info.title || "") + "|" + Math.floor(info.p0 * 100));
  if (kit.ck) kit.ck.lod = 2; // a line of men: simpler heads, except the hero's
  const white = kit.mat(0xffffff), art = kit.art;
  const fogC = isVoid ? mix(P.fog, 0x2a2040, 0.6) : new THREE.Color(P.fog);
  scene.fog = new THREE.FogExp2(fogC, isVoid ? 0.018 : 0.011);
  const SUNB = info.siege ? [30, 25, 24] : BSUN; // a siege is lit from behind the attackers, so the wall face reads
  const L = lights(st, P, new THREE.Vector3(0, 0, 0), 32, { dim: isVoid, cold: isVoid || COLD[info.realm], sun: SUNB });
  const sky = paintedSky(isVoid ? mix(P.sky, 0x1a1030, 0.6) : P.sky, mix(fogC, 0xffffff, 0.1), L.sun.position.clone(), L.sun.color, Math.max(info.voidNear, isVoid ? 1 : 0), VOIDC, isVoid ? 0.8 : CLOUD[info.realm]); scene.add(sky);
  // the Realm's painted horizon behind the field (not in the Void), and its colour grade on High
  const band = isVoid ? null : horizonBand(info.realm, fogC, (x) => st.track(x), { amt: 0.42 }); if (band) scene.add(band);
  st.setGrade(isVoid ? "shadow" : info.realm);
  // High: image-based light from the painted sky on the people and horses
  st.track(useSkyEnv(st, scene, sky));
  if (isVoid) { L.sun.color = mix(P.sun, 0xb8a8ff, 0.5); const vl = new THREE.PointLight(VOIDC, 80, 70, 1.4); vl.position.set(0, 10, -34); scene.add(vl); }

  // ---------- terrain (flat where the lines meet, hills beyond; a siege flattens the approach to the walls) ----------
  let siegeOn = !!info.siege;
  // an open field has a rise or two on it, near the middle: men on higher ground hit harder and shoot better
  const HILLS = []; if (!siegeOn) { const hs9 = hashStr((info.title || "") + "|hill" + Math.floor(info.p0 * 10)), n9 = 1 + (hs9 % 3 === 0 ? 1 : 0); for (let i = 0; i < n9; i++) { const q = (hs9 >>> (i * 7 + 3)) % 100; HILLS.push({ x: (i ? -1 : 1) * (hs9 & 1 ? 1 : -1) * (13 + q % 9), z: (q % 7) - 3, r: 9 + q % 4, h: 2.6 + (q % 10) * 0.08 }); } }
  const H0 = (x, z) => { let up = 0; for (const q of HILLS) { const d = ((x - q.x) ** 2 + (z - q.z) ** 2) / (q.r * q.r); if (d < 4) up += q.h * Math.exp(-d * 1.6); } return up + H00(x, z); };
  const H00 = (x, z) => { const e = clamp((Math.max(Math.abs(x) - 30, Math.abs(z) - 38, 0)) / 30, 0, 1); return (vnoise(x * 0.05, z * 0.05) - 0.5) * (1.0 + e * 10) + (vnoise(x * 0.18 + 9, z * 0.18) - 0.5) * 0.3 + e * e * 6; };
  let SG = null; // the siege layout (walls, gate, ladders) once built
  const H = (x, z) => { const h = H0(x, z) * (siegeOn ? 0.35 : 1); return SG ? SG.height(x, z, h) : h; };
  const tg = new THREE.PlaneGeometry(260, 260, siegeOn ? 96 : 130, siegeOn ? 96 : 130); tg.rotateX(-Math.PI / 2);
  { const pos = tg.attributes.position, uv = tg.attributes.uv, col = [], c0 = new THREE.Color(isVoid ? mix(P.ground, 0x3a2a4a, 0.4) : P.ground), c = new THREE.Color(), cv = new THREE.Color(0x4a2a6a), cd = shade(P.path, 0.9);
    for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), y = H0(x, z) * (siegeOn ? 0.35 : 1); pos.setY(i, y); uv.setXY(i, x / 6, z / 6); const n = vnoise(x * 0.1, z * 0.1); c.copy(c0).multiplyScalar(0.8 + n * 0.32 + y * 0.012); if (!isVoid && vnoise(x * 0.06 + 7, z * 0.06) > 0.66) c.lerp(cd, 0.45); if (isVoid && vnoise(x * 0.07 + 3, z * 0.07) > 0.62) c.lerp(cv, 0.5); col.push(c.r, c.g, c.b); }
    tg.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); tg.setAttribute("aBlend", new THREE.BufferAttribute(new Float32Array(pos.count), 1)); tg.computeVertexNormals(); }
  const BGT = isVoid ? "dirt" : GROUND_TEX[info.realm] || "grass";
  const terr = new THREE.Mesh(tg, groundMat(art, BGT, BGT === "grass" || BGT === "plaster" ? "dirt" : "grass", isVoid ? 0 : PUD(info.realm), null, info.realm === "frost" && !isVoid)); scene.userData.vhWet = !isVoid && !!PUD(info.realm); terr.receiveShadow = true; scene.add(terr); st.track(tg);
  const B = new Batch(kit), M = new Merge();
  // The soldiers' weapons, timings and spacing come from the same seeded stream as the scenery. The model scenery draws
  // its own choices from a second stream, while the battle stream takes exactly the draws the simple scenery always took,
  // so a battle plays out the same as before, on every preset.
  const srand = rng((info.title || "") + "|" + Math.floor(info.p0 * 100) + "|scenery"), Bdry = kit.mm ? new Batch(Object.assign({}, kit, { mm: null })) : null;
  const tc = info.realm === "frost" ? 0x3a5048 : info.realm === "light" ? 0x7a8a3a : isVoid ? 0x2a2434 : 0x2e4a2a;
  for (let i = 0; i < 150; i++) { const x = (rand() - 0.5) * 220, z = (rand() - 0.5) * 220; if (Math.abs(x) < 34 && Math.abs(z) < (siegeOn ? 62 : 42) && rand() < 0.94) continue; const y0 = H0(x, z) * (siegeOn ? 0.35 : 1), th = (3 + rand() * 5) * 2.1; if (Bdry) { tree(Bdry, white, x, y0, z, th, tc, rand); tree(B, white, x, y0, z, th, tc, srand); } else tree(B, white, x, y0, z, th, tc, rand); }
  for (let i = 0; i < 36; i++) {
    const x = (rand() - 0.5) * 120, z = (rand() - 0.5) * 140; if (siegeOn && z < -20) continue; const s = 0.6 + rand() * 1.6, y = H0(x, z) * (siegeOn ? 0.35 : 1);
    if (kit.mm) { const ry = rand() * 6, sh = 0.75 + rand() * 0.3; modelProp(B, pickW(biomeOf().rock, null, srand()), kit.mm.solid, x, y - 0.1, z, s * 1.5, ry, shade(P.stone, sh * 1.9)); }
    else B.add("rock", white, x, y + s * 0.25, z, s, s * 0.8, s, rand() * 6, shade(P.stone, 0.75 + rand() * 0.3));
  }
  // Medium/High: bushes, ferns, stumps and wild flowers out on the flanks and beyond the lines (never where the lines meet)
  if (kit.mm && !isVoid) for (let i = 0; i < 90; i++) {
    const x = (srand() - 0.5) * 150, z = (srand() - 0.5) * 160; if (Math.abs(x) < 26 && Math.abs(z) < (siegeOn ? 60 : 34)) continue; if (siegeOn && z < -20) continue;
    const y = H0(x, z) * (siegeOn ? 0.35 : 1), k = srand(), bo = biomeOf();
    if (k < 0.45) modelProp(B, pickW(bo.bush, null, srand()), kit.mm.sway, x, y, z, 1 + srand() * 0.9, srand() * 6, shade(bo.tint, 0.85 + srand() * 0.25));
    else if (k < 0.65 && info.realm !== "frost") modelProp(B, "fern", kit.mm.sway, x, y, z, 0.6 + srand() * 0.4, srand() * 6, shade(bo.tint, 0.85));
    else if (k < 0.75) modelProp(B, srand() < 0.5 ? "stump" : "log", kit.mm.solid, x, y, z, 1 + srand() * 0.6, srand() * 6, 0xffffff);
    else modelProp(B, srand() < 0.5 ? "flowers" : "grass", kit.mm.sway, x, y, z, 0.35 + srand() * 0.25, srand() * 6, srand() < 0.5 ? shade(bo.tint, 0.9) : [0xffe070, 0xffffff, 0xc8a0ff][Math.floor(srand() * 3)]);
  }
  if (isVoid) for (let i = 0; i < 14; i++) { const a = rand() * Math.PI * 2, r = 16 + rand() * 40, x = Math.cos(a) * r, z = Math.sin(a) * r - 10; const m = new THREE.Mesh(kit.g.cone, kit.mat(0x6a4aa0, { emissive: VOIDC, emissiveIntensity: 0.8, roughness: 0.3 })); const s = 0.6 + rand() * 1.4; m.scale.set(s, s * 3, s); m.position.set(x, H0(x, z) + s * 1.2, z); m.rotation.set(rand() - 0.5, 0, rand() - 0.5); m.castShadow = true; scene.add(m); }
  for (let i = 0; i < 16 * 5; i++) rand(); // (the old cones took these draws; the battle plays out the same)
  const range = skyline((x) => st.track(x), info.realm, isVoid ? Object.assign({}, P, { stone: 0x2a2438 }) : P, fogC, L.sun.position, hashStr(info.realm || "x") % 97, { q: st.tier }); scene.add(range);
  B.build(scene); M.build(scene, (g) => st.track(g));
  let ring = null;
  { const tint = isVoid ? [0x3a3048, 0x5a4a6a] : GRASS_TINT[info.realm] || [0x6a8a3a, 0x9aa84a];
    const n = Math.round((st.gfx === "low" ? 0 : st.coarse ? 4200 : 7000) * (isVoid ? 0.5 : GRASS_N[info.realm] || 1));
    const gf = grassField((x) => st.track(x), n, () => { const x = (rand() - 0.5) * 110, z = (rand() - 0.5) * 120; if (siegeOn && z < -26) return null; return [x, H0(x, z) * (siegeOn ? 0.35 : 1), z]; }, tint[0], tint[1]);
    if (gf) { scene.add(gf); st.onGfx.push((q) => { gf.visible = q !== "low"; }); }
    // and a thicker carpet that keeps with you across the field
    if (st.gfx !== "low" && !isVoid) { const dn = (GRASS_N[info.realm] || 1) * 0.75; ring = grassRing((x) => st.track(x), st.gfx === "high" ? (st.coarse ? 46 : 72) : 38, 0.7, (x, z, h) => (siegeOn && z < -24) || Math.abs(x) > 120 || Math.abs(z) > 120 || h > dn * (0.2 + 1.2 * vnoise(x * 0.11, z * 0.11)) ? null : H0(x, z) * (siegeOn ? 0.35 : 1), tint[0], tint[1]); scene.add(ring); st.onGfx.push((q) => { ring.visible = q !== "low"; }); } }
  // dust off the horses and the runners nearest you: looks only, its own random numbers
  const kick = footDust((x) => st.track(x), kit.glowTex, isVoid ? 0x5a4a78 : info.realm === "frost" ? 0xdfe8f0 : mix(P.path, 0xb0a48c, 0.35), st.coarse ? 150 : 240); scene.add(kick); let kickT = 0, kickI = 0;
  const kickTick = (dt) => { kick.userData.tick(dt, 1, st.canvas.height * 0.9); if (st.gfx === "low") return; kickT -= dt; if (kickT > 0) return; kickT = 0.05; let n = 0; for (let i = 0; i < units.length && n < 3; i++) { const u = units[kickI++ % units.length], v = Math.hypot(u.vx || 0, u.vz || 0); if (u.dead || u.gone || u.onWall || v < (u.cls === "cav" ? 2.5 : 2.2) || Math.hypot(u.x - hero.x, u.z - hero.z) > 32) continue; n++; kick.userData.emit(u.x, u.y || H(u.x, u.z), u.z, u.cls === "cav" ? 3 : 1, u.cls === "cav" ? 2 : 1); } };
  const burst = bursts((x) => st.track(x), kit.glowTex, st.coarse ? 200 : 320), arc = bladeArc((x) => st.track(x)), steel = strikeFx((x) => st.track(x), st.coarse ? 200 : 320); scene.add(burst, arc, steel);
  const fx = particles(st, isVoid ? "void" : P.fx, isVoid ? 240 : info.realm === "frost" ? 380 : 180, 80, 14, isVoid ? null : P.fxc); scene.add(fx);
  // the battle keeps the hour you met it at, and the clock runs on while you fight
  const h9 = window.__vhHour ? window.__vhHour() : 12, t9 = performance.now(), dl = isVoid ? null : makeDaylight({ L, sky, range, realm: info.realm, scene, fight: 1, hour: () => (h9 + (performance.now() - t9) / 30000) % 24, day: () => (window.__vhDay ? window.__vhDay() : 14) });
  const wb9 = dl ? null : { sun: L.sun.intensity, hemi: L.hemi.intensity, top: sky.material.uniforms.top.value.clone(), hor: sky.material.uniforms.hor.value.clone() }, wx = isVoid ? null : makeWeather({ st, scene, camera, realm: info.realm, L, sky, range, fx, fxKind: P.fx, base: dl ? dl.base : () => wb9 });
  let life = null; if (!isVoid) try { life = makeLife({ st, scene, camera, realm: info.realm, bugs: false, wx, sun: L.sun, hemi: L.hemi, night: () => (dl ? dl.night : 0), mist: () => (dl ? dl.mist : 0), hgt: (x, z) => H0(x, z) * (siegeOn ? 0.35 : 1), tile: (x, z) => (siegeOn && z < -24 ? "" : "path") }); } catch (e) { console.warn("life", e); }

  // ---------- sides and who is attacking (sieges) ----------
  // In a siege the defenders hold the walls at -Z. info.defend: the player holds the walls (their own hold is attacked).
  let defendP = siegeOn && !!info.defend;
  if (siegeOn) { SG = buildSiege(st, kit, art, P, info, H0, defendP); if (!SG) { siegeOn = false; defendP = false; } }
  const pDir = defendP ? -1 : 1; // the player's side starts at +Z (attacking or open field) or behind the walls at -Z (defending)

  // ---------- forces ----------
  const cap = st.coarse ? 44 : 70;
  const allyN = info.allies.reduce((a, h) => a + Math.max(2, Math.round(h.s)), 0);
  const nAllyU = info.allyS > 0 ? clamp(Math.min(16, allyN), 1, 16) : 0;
  const nOwnU = clamp(Math.round(info.t0), 1, cap - nAllyU), NE = clamp(Math.round(info.en0), 3, cap);
  const units = [], groups = { p: {}, e: {} };
  const ec = new THREE.Color(info.ecol), bc = new THREE.Color(info.banner), ecol2 = Math.abs(ec.r - bc.r) + Math.abs(ec.g - bc.g) + Math.abs(ec.b - bc.b) < 0.35 ? shade(info.ecol, 0.5).getHex() : info.ecol;
  // troop types: own from the roster mix (bridge), enemies by kind
  const ownMix = info.mix || { inf: 1 }, mm = info.mult || {};
  const eMix = isVoid ? { inf: 1 } : info.kind === "bandit" ? { inf: 0.72, arch: 0.28 } : siegeOn ? { inf: 0.5, spear: 0.12, arch: 0.3, cav: 0.08 } : { inf: 0.5, spear: 0.1, arch: 0.25, cav: 0.15 };
  function split(n, fr) { const keys = ["cav", "arch", "spear", "inf"], out = {}; let left = n; keys.forEach((k, i) => { const v = i === keys.length - 1 ? left : Math.min(left, Math.round(n * (fr[k] || 0))); out[k] = v; left -= v; }); return out; }
  const ownSplit = split(nOwnU, ownMix), eSplit = split(NE, eMix);
  if (siegeOn) { /* no horses on the walls: defenders' cavalry fight as infantry */ if (!defendP) { eSplit.inf += eSplit.cav; eSplit.cav = 0; } else { ownSplit.inf += ownSplit.cav; ownSplit.cav = 0; } }
  const sumMult = ["inf", "spear", "arch", "cav"].reduce((a, k) => a + (ownSplit[k] || 0) * (mm[k] || 1), 0) || 1;
  const ownBase = (info.p0 - (info.allyS || 0)) / sumMult;
  const enemyLook = (cls) => {
    const wpn = cls === "arch" ? "bow" : cls === "spear" ? "spear" : rand() < 0.3 ? "spear" : "sword";
    if (isVoid) return { cloth: 0x1e1828, cloth2: 0x141018, skin: 0x3a2a4a, helm: "hood", hoodc: 0x16121e, eyes: VOIDC, weapon: wpn === "bow" ? null : wpn, cloak: 0x241a34 };
    if (info.fac) { const r = REALMS[info.fac] || P; return { cloth: r.cloth[0], cloth2: r.cloth[3] || 0x2a2420, armour: cls !== "arch", metal: info.fac === "metal" ? 0x2c2c30 : info.fac === "light" ? 0xd0b050 : info.fac === "frost" ? 0x6a7a8a : 0x8a8e94, tabard: ecol2, helm: info.fac === "metal" ? "spike" : info.fac === "shadow" ? "hood" : "cap", weapon: wpn, shield: cls === "arch" || info.fac === "shadow" ? null : ecol2 }; }
    return { cloth: [0x6a4a2a, 0x4a3a2a, 0x5a3a24, 0x3a3020][Math.floor(rand() * 4)], cloth2: 0x2a2018, skin: [0xc89a78, 0x9a6a48, 0xd8b090][Math.floor(rand() * 3)], helm: rand() < 0.5 ? "hood" : rand() < 0.5 ? "cap" : "bare", hoodc: 0x3a2a1c, weapon: wpn, shield: cls !== "arch" && rand() < 0.4 ? 0x6a4a2a : null, armour: rand() < 0.2 };
  };
  const RP = canonPal();
  const ownLook = (cls, ally) => {
    const wpn = cls === "arch" ? "bow" : cls === "spear" ? "spear" : rand() < 0.3 ? "spear" : "sword";
    if (ally) return { cloth: 0x3a3428, cloth2: 0x2a2420, armour: cls !== "arch", tabard: ally.col, helm: "cap", weapon: wpn, shield: cls === "arch" ? null : ally.col };
    // premium P2: your column wears your people's colours (surcoat, hose, metal); shields keep your banner so the line reads as yours.
    // Against your own Realm's lords the surcoat stays the banner colour, so the two sides never look alike.
    if (RP && RP.id !== info.fac) { const L = RP.look; return { cloth: L.cloth, cloth2: L.legs, armour: cls !== "arch" && rand() < 0.65, tabard: L.cloth, metal: L.metal, helm: rand() < 0.7 ? "cap" : "bare", weapon: wpn, shield: cls === "arch" ? null : rand() < 0.75 ? info.banner : RP.a }; } // same rolls, same order as below
    return { cloth: 0x4a3e30, cloth2: 0x2a2420, armour: cls !== "arch" && rand() < 0.65, tabard: info.banner, helm: rand() < 0.7 ? "cap" : "bare", weapon: wpn, shield: cls === "arch" ? null : rand() < 0.75 ? info.banner : null };
  };
  const ringGeo = st.track(new THREE.RingGeometry(0.3, 0.42, 16));
  const ringMat = (c, o) => st.track(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }));
  const ringP = ringMat(0xffd884, 0.5), ringHero = ringMat(0xffffff, 0.9), ringE = ringMat(isVoid ? 0xb89cff : 0xff3a2a, 0.55), ringSel = ringMat(0x9fe8ff, 0.75);
  // a horse: a few boxes and four swinging legs (no extra download); the rider sits on it
  const horseMat = [kit.mat(0x5a3c24), kit.mat(0x3a2818), kit.mat(0x2a1e14), kit.mat(0x7a5a3a)];
  // Medium/High: the Quaternius rigged horse (Idle, Walk, Gallop, Death), four coats from one vertex-coloured mesh
  const HP = kit.mm ? mpack("horse") : null, horseProto = HP ? HP.gltf.scene : null;
  let horseK = 1, horseLift = 0;
  const horseCoats = horseProto ? [1, 0.62, 1.35, 0.38].map((k) => { const m = st.track(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: false, roughness: 0.8, metalness: 0, color: new THREE.Color(k, k * 0.97, k * 0.94) })); m.userData.vhEnv = 1; return m; }) : null;
  if (horseProto) { horseProto.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(horseProto); const hgt = bb.max.y - bb.min.y; if (hgt > 0.01) { horseK = 2.15 / hgt; horseLift = -bb.min.y * horseK; } }
  function modelHorse(col) {
    const g = new THREE.Group(), o = skClone(horseProto), mat = horseCoats[col % horseCoats.length];
    o.traverse((m) => { if (m.isMesh) { m.material = mat; m.castShadow = true; m.frustumCulled = false; } });
    o.scale.multiplyScalar(horseK); o.position.y = horseLift; g.add(o);
    const mixer = new THREE.AnimationMixer(o), acts = {};
    HP.gltf.animations.forEach((c) => { acts[c.name] = mixer.clipAction(c); });
    if (acts.Death) { acts.Death.setLoop(THREE.LoopOnce); acts.Death.clampWhenFinished = true; }
    if (acts.Idle) { acts.Idle.play(); acts.Idle.time = Math.random() * 2; }
    g.userData.mixer = mixer; g.userData.acts = acts; g.userData.cur = "Idle"; g.userData.acc = 0; mixer.update(0); g.userData.tk = tack(g, o);
    return g;
  }
  function horseAnim(hs, mv, dt, skip) {
    const ud = hs.userData, want = mv > 1.2 ? "Gallop" : mv > 0.12 ? "Walk" : "Idle";
    if (want !== ud.cur && ud.acts[want]) { const a = ud.acts[want]; a.reset().setEffectiveWeight(1).fadeIn(0.25).play(); if (ud.acts[ud.cur]) ud.acts[ud.cur].fadeOut(0.25); ud.cur = want; }
    ud.acc += dt * (want === "Walk" ? 0.7 + mv * 0.4 : 1); if (skip && (ud.n = (ud.n || 0) + 1) % skip) return;
    ud.mixer.update(ud.acc); ud.acc = 0; if (ud.tk) ud.tk.follow(); if (ud.step && want !== "Idle") footfalls(ud.acts[want], want === "Gallop", ud, ud.step);
  }
  function horseDie(hs) { const ud = hs.userData; if (!ud.mixer) { hs.rotation.z = 1.4; return; } if (ud.acts.Death) { ud.acts.Death.reset().fadeIn(0.15).play(); if (ud.acts[ud.cur]) ud.acts[ud.cur].fadeOut(0.15); ud.cur = "Death"; } else hs.rotation.z = 1.4; }
  function horse(col) {
    if (horseProto) return modelHorse(col);
    const g = new THREE.Group(), m = horseMat[col % horseMat.length], dark = horseMat[2];
    const body = new THREE.Mesh(kit.g.box, m); body.scale.set(0.62, 0.62, 1.55); body.position.y = 1.18; g.add(body);
    const neck = new THREE.Mesh(kit.g.box, m); neck.scale.set(0.32, 0.75, 0.38); neck.position.set(0, 1.62, 0.72); neck.rotation.x = 0.55; g.add(neck);
    const head = new THREE.Mesh(kit.g.box, m); head.scale.set(0.26, 0.28, 0.58); head.position.set(0, 1.98, 1.02); head.rotation.x = 0.35; g.add(head);
    const tail = new THREE.Mesh(kit.g.box, dark); tail.scale.set(0.1, 0.55, 0.1); tail.position.set(0, 1.15, -0.85); tail.rotation.x = -0.4; g.add(tail);
    const legs = [];
    for (const [lx, lz] of [[-0.2, 0.6], [0.2, 0.6], [-0.2, -0.6], [0.2, -0.6]]) { const pv = new THREE.Group(); pv.position.set(lx, 0.98, lz); const lg = new THREE.Mesh(kit.g.box, dark); lg.scale.set(0.14, 0.98, 0.16); lg.position.y = -0.49; pv.add(lg); g.add(pv); legs.push(pv); }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.userData.legs = legs; return g;
  }
  // in the saddle: weapon out, moving with the horse
  function inSaddle(u, dt) { const tk = u.hs && u.hs.userData.tk; if (!tk) return; const v = u.mv > 1.2 ? 8 : u.mv * 2.4; seat(u.f, tk, dt, v, { drawn: 1 }); const cp = camera.position; reins(u.f, tk, st.gfx !== "low" && Math.hypot(u.x - cp.x, u.z - cp.z) < 16); }
  function addUnit(side, cls, w, look, extra) {
    const root = new THREE.Group(); scene.add(root);
    let f, hs = null;
    if (cls === "cav") { hs = horse(units.length); root.add(hs); hs.userData.step = (i, gal) => { const m9 = camera.matrixWorld.elements, dx = root.position.x - camera.position.x, dz = root.position.z - camera.position.z, d = Math.hypot(dx, dz); if (window.VHSND && st.substeps === 1 && d < 38) VHSND.hoof("dirt", i, gal, gal ? 10 : 3, 0.9 / (1 + (d / 9) * (d / 9)), clamp((dx * m9[0] + dz * m9[2]) / (d + 3), -0.8, 0.8), d > 12 ? Math.max(1400, 5000 - d * 120) : 0); }; f = figure(kit, look); f.position.y = hs.userData.mixer ? 0.74 : 0.98; f.scale.multiplyScalar(0.92); root.add(f); }
    else { f = figure(kit, look); root.add(f); }
    const ring = new THREE.Mesh(ringGeo, side === "p" ? (extra && extra.hero ? ringHero : ringP) : ringE); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; if (cls === "cav") ring.scale.setScalar(1.8); root.add(ring);
    const hpm = w * 3.2 * (cls === "cav" ? 1.3 : cls === "arch" ? 0.85 : 1);
    const u = Object.assign({ root, f, hs, ring, side, cls, w, hp: hpm, hpm, x: 0, z: 0, y: 0, yaw: side === "p" ? Math.PI : 0, tgt: null, cd: 0.4 + rand() * 0.8, atk: 0, rout: false, dead: false, gone: false, deadT: 0, t: rand() * 10, mv: 0, retarget: rand() * 0.3,
      reach: look.weapon === "spear" ? 1.8 : 1.35, shot: 1 + rand() * 2, kx: 0, kz: 0, stag: 0, cs: "form", csT: 0, morale: 1, sx: 0, sz: 0, slot: -1, onWall: false, climb: null }, extra || {});
    units.push(u); return u;
  }
  // own troops
  for (const k of ["inf", "spear", "arch", "cav"]) for (let i = 0; i < (ownSplit[k] || 0); i++) addUnit("p", k === "spear" ? "inf" : k, ownBase * (mm[k] || 1), ownLook(k), { spear: k === "spear" });
  info.allies.forEach((a) => { const n = Math.max(1, Math.round(nAllyU * a.s / Math.max(0.001, info.allyS))); for (let j = 0; j < n; j++) { const k = j % 4 === 3 ? "arch" : "inf"; addUnit("p", k, info.allyS / Math.max(1, nAllyU), ownLook(k, a), { ally: true }); } });
  const we = info.e0 / NE;
  for (const k of ["inf", "spear", "arch", "cav"]) for (let i = 0; i < (eSplit[k] || 0); i++) addUnit("e", k === "spear" ? "inf" : k, we, enemyLook(k), { spear: k === "spear" });
  const sumW = (s) => units.filter((u) => u.side === s && !u.hero && !u.kael && !u.lord).reduce((a, u) => a + u.w, 0);
  const p0w = sumW("p"), e0w = sumW("e");
  const hero = addUnit("p", "hero", info.heroW, { ch: heroLook(info.banner, true) }, { hero: true });
  hero.hp = hero.hpm = info.heroHp; hero.reach = 1.9;
  let kael = null;
  if (info.kaelAlive) { kael = addUnit("p", "kael", info.hb * 3, { ch: kaelLook(true) }, { kael: true }); kael.hp = kael.hpm = info.hb * 3 * 3.2 * 1.6; }

  // their lord, in his Realm's harness, behind the line: he fights with his Realm's art (John, 25 Dec)
  let lord = null; const LD = info.lord;
  if (LD) { const kt = KIT_LOOK[LD.fac]; lord = addUnit("e", "inf", we * 1.9, kt ? { ch: Object.assign({}, kt, { kit: LD.fac, weapon: "sword", scale: 1.16, shieldKind: kt.shield ? "round" : null }), cloth: ecol2 } : Object.assign(enemyLook("inf"), { cloak: ecol2, weapon: "sword" }), { lord: true }); lord.hp = lord.hpm = Math.max(info.hb * 27.5, we * 24) * (info.lordK || 1); lord.reach = 1.7; lord.ring.scale.setScalar(1.7); }

  // ---------- formations ----------
  // a group: its order, anchor, facing and layout; units take slots in rows
  const order = { p: { inf: "hold", arch: "hold", cav: "hold" }, e: { inf: "hold", arch: "hold", cav: "hold" } };
  const form = { p: { inf: "line", arch: "line", cav: "line" }, e: { inf: "line", arch: "line", cav: "line" } }, focus = { p: {}, e: {} }, way = { p: {}, e: {} }, shock = { p: { inf: 0, arch: 0, cav: 0 }, e: { inf: 0, arch: 0, cav: 0 } };
  const shapeOf = (s, g) => (order[s][g] === "wall" ? "wall" : formNow(form[s][g], order[s][g])), walled = (s) => shapeOf(s, "inf") === "wall";
  const fire = { p: true, e: true };
  const anchor = { p: {}, e: {} };
  const front = (s) => (s === "p" ? pDir : -pDir); // +1: deployed at +Z facing -Z
  function deploy() {
    for (const s of ["p", "e"]) {
      const d = front(s), fy = d > 0 ? Math.PI : 0;
      if (siegeOn && ((s === "p") === defendP)) {
        // defenders: archers and a line of infantry on the wall walk, the rest behind the gate
        const dsp = s === "p" ? ownSplit : eSplit, fewBows = (dsp.arch || 0) < 6; /* few archers: the foot man the walk too, so the wall is never empty */ anchor[s].inf = fewBows ? { x: 0, z: SG.wallZ - 0.2, yaw: 0, wall: true } : { x: 0, z: SG.innerZ - 4, yaw: 0 }; anchor[s].arch = { x: 0, z: SG.wallZ - 0.2, yaw: 0, wall: true }; anchor[s].cav = { x: 10, z: SG.innerZ - 8, yaw: 0 };
      } else {
        const z0 = siegeOn ? SG.front : 15 * d;
        anchor[s].inf = { x: 0, z: z0, yaw: fy }; anchor[s].arch = { x: 0, z: z0 + 5 * (siegeOn ? 1 : d), yaw: fy }; anchor[s].cav = { x: 15 * (s === "p" ? 1 : -1), z: z0 + 1 * d, yaw: fy };
      }
    }
  }
  deploy();
  function layout(s, g) {
    const list = units.filter((u) => u.side === s && u.cls === g && !u.dead && !u.gone && !u.rout && !u.climb && !u.k2echo && !u.lord);
    const A = anchor[s][g]; if (!A || !list.length) return;
    const fm = shapeOf(s, g), wall = fm === "wall", lo = fm === "loose" ? 1.6 : 1, n = list.length;
    let cols, sp, sr;
    if (g === "arch") { cols = A.wall ? Math.min(n, Math.ceil(SG.wallW / 1.6)) : Math.ceil(Math.sqrt(n * 4)); sp = A.wall ? Math.min(1.8, SG.wallW / Math.max(1, cols)) : 1.8; sr = 1.6; }
    else if (g === "cav") { cols = Math.ceil(Math.sqrt(n * 1.5)); sp = 2.0 * lo; sr = 2.6; }
    else if (A.wall) { cols = Math.min(n, Math.ceil(SG.wallW / 1.2)); sp = Math.min(1.5, SG.wallW / Math.max(1, cols)); sr = 0.6; } // a single file along the walk
    else { cols = wall ? Math.ceil(Math.sqrt(n * 2.2)) : Math.ceil(Math.sqrt(n * 3.2)); sp = (wall ? 0.95 : 1.35) * lo; sr = (wall ? 1.0 : 1.5) * lo; }
    if (g === "arch" && !A.wall) { sp *= lo; sr *= lo; }
    // spears in the front rank against horse; the rest behind
    if (g === "inf") list.sort((a, b) => (b.spear ? 1 : 0) - (a.spear ? 1 : 0));
    const fx = Math.sin(A.yaw), fz = Math.cos(A.yaw), rx = Math.cos(A.yaw), rz = -Math.sin(A.yaw);
    if (fm === "square" && !A.wall) { // ranks facing out on all four sides, spears outermost
      let i = 0; for (let k = Math.max(1, Math.ceil(Math.sqrt(n) / 2)); i < n; k = Math.max(0.5, k - 1)) { const per = Math.max(1, Math.round(k * 8 * 0.9)); for (let j = 0; j < per && i < n; j++, i++) { const t = j / per * 4, e = Math.floor(t), f = (t - e) * 2 - 1, R = k * 1.15, lx = e === 0 ? f * R : e === 1 ? R : e === 2 ? -f * R : -R, lz = e === 0 ? R : e === 1 ? -f * R : e === 2 ? -R : f * R, u = list[i]; u.sx = A.x + rx * lx + fx * lz; u.sz = A.z + rz * lx + fz * lz; u.slot = i; u.slotYaw = A.yaw + [0, Math.PI / 2, Math.PI, -Math.PI / 2][e]; u.onWallSlot = false; } if (k <= 0.5) break; }
      return; }
    if (fm === "wedge" && !A.wall) { const W9 = g === "cav" ? 2.1 : 1.25; list.forEach((u, i) => { const row = Math.floor(Math.sqrt(i)), col = i - row * row, off = (col - row) * W9 * 0.8; u.sx = A.x + rx * off + fx * (3 - row * W9); u.sz = A.z + rz * off + fz * (3 - row * W9); u.slot = i; u.slotYaw = A.yaw; u.onWallSlot = false; }); return; }
    list.forEach((u, i) => { const row = Math.floor(i / cols), col = i % cols, inRow = Math.min(cols, n - row * cols), off = (col - (inRow - 1) / 2) * sp; u.sx = A.x + rx * off - fx * row * sr; u.sz = A.z + rz * off - fz * row * sr; u.slot = i; u.slotYaw = A.yaw; u.onWallSlot = !!A.wall; });
  }
  function layoutAll() { for (const s of ["p", "e"]) for (const g of ["inf", "arch", "cav"]) layout(s, g); }
  layoutAll();
  for (const u of units) { if (u.hero) { u.x = 0; u.z = (siegeOn ? (defendP ? SG.innerZ - 1 : SG.front - 4) : 11.5 * pDir); } else if (u.kael) { u.x = -2.2; u.z = hero.z + 0.9 * pDir; } else if (u.lord) { const A = anchor.e.inf; u.sx = u.x = A.x + 1.5; u.sz = u.z = A.wall ? SG.innerZ - 4 : A.z - 5 * front("p"); u.slotYaw = A.yaw; } else { u.x = u.sx; u.z = u.sz; } u.yaw = u.slotYaw !== undefined ? u.slotYaw : (pDir > 0 ? Math.PI : 0); u.y = H(u.x, u.z); u.root.position.set(u.x, u.y, u.z); u.root.rotation.y = u.yaw; }
  hero.yaw = defendP ? 0 : Math.PI;

  // ---------- arrows (pooled, visible arcs) ----------
  const NAR = st.coarse ? 70 : 110, arrows = [];
  const arGeo = st.track(new THREE.BoxGeometry(0.035, 0.035, 0.8)), arMat = kit.mat(0xe8dcc0), arMatE = kit.mat(0xd8c8a0);
  for (let i = 0; i < NAR; i++) { const m = new THREE.Mesh(arGeo, arMat); m.visible = false; m.rotation.order = "YXZ"; scene.add(m); arrows.push({ m, on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, side: "p", w: 0, life: 0, stuck: 0 }); }
  let ari = 0, flying = 0;
  function shoot(from, tx, ty, tz, w) {
    let a = null; for (let k = 0; k < NAR; k++) { const c = arrows[(ari + k) % NAR]; if (!c.on && c.stuck <= 0) { a = c; ari = (ari + k + 1) % NAR; break; } }
    if (!a) { a = arrows[ari]; ari = (ari + 1) % NAR; }
    const sx = from.x, sy = from.y + 1.5, sz = from.z, dx = tx - sx, dz = tz - sz, d = Math.hypot(dx, dz), T = clamp(d / 24, 0.7, 2.4);
    a.x = sx; a.y = sy; a.z = sz; a.vx = dx / T + (rand() - 0.5) * 1.2; a.vz = dz / T + (rand() - 0.5) * 1.2; a.vy = (ty + 1.1 - sy + 0.5 * G * T * T) / T; a.side = from.side; a.w = w; a.on = true; a.life = T + 1.2; a.stuck = 0; a.from = from;
    a.m.material = from.side === "p" ? arMat : arMatE; a.m.visible = true;
  }

  // ---------- sparks, dust ----------
  const sparks = []; for (let i = 0; i < 24; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowTex, color: 0xffd8a0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; s.scale.setScalar(0.7); scene.add(s); sparks.push({ s, t: 0 }); }
  let spi = 0; const spark = (x, y, z, col, big) => { const k = sparks[spi++ % sparks.length]; k.s.position.set(x, y, z); k.s.material.color.set(col || 0xffd8a0); k.s.visible = true; k.t = big ? 0.45 : 0.25; k.big = big; if (st.gfx !== "low") burst.userData.emit(x, y, z, col, big); };

  // ---------- standards ----------
  const flags = [];
  const standard = (x, z, col) => { const y = H(x, z); const pole = new THREE.Mesh(kit.g.cyl, kit.mat(0x4a3420)); pole.scale.set(0.12, 5, 0.12); pole.position.set(x, y + 2.5, z); pole.castShadow = true; scene.add(pole); const fl = new THREE.Mesh(kit.g.box, kit.mat(col, { side: THREE.DoubleSide })); fl.scale.set(1.4, 0.9, 0.04); fl.position.set(x + 0.72, y + 4.4, z); fl.castShadow = true; scene.add(fl); flags.push(fl); };
  // premium P2: your standard flies your people's accent with a band of your banner colour and a finial in their third colour
  const standardP = (x, z) => { if (!RP) { standard(x, z, info.banner); return; } standard(x, z, RP.a); const fl = flags[flags.length - 1], y = H(x, z); const band = new THREE.Mesh(kit.g.box, kit.mat(info.banner, { side: THREE.DoubleSide })); band.scale.set(1.4, 0.2, 0.05); band.position.set(x + 0.72, y + 3.86, z); scene.add(band); flags.push(band); const fin = new THREE.Mesh(kit.g.box, kit.mat(RP.c)); fin.scale.set(0.26, 0.26, 0.26); fin.rotation.set(0.6, 0.6, 0); fin.position.set(x, y + 5.08, z); scene.add(fin); void fl; };
  if (siegeOn) { standardP(-3, (defendP ? SG.innerZ - 9 : SG.wallZ + 50)); standard(4, (defendP ? SG.wallZ + 50 : SG.innerZ - 9), info.ecol); }
  else { standardP(-3, 25 * pDir); standard(3, -25 * pDir, info.ecol); }

  // ---------- HUD and controls ----------
  st.$(".v3-hud").innerHTML = '<h3 style="text-align:center">' + esc(info.title) + '</h3><div class="v3-bars"><div class="v3-bar"><i id="v3p" style="width:100%;background:linear-gradient(90deg,#8a5a24,' + info.banner + ')"></i></div><div class="v3-ord" id="v3o">Hold</div><div class="v3-bar e"><i id="v3e" style="width:100%;background:linear-gradient(90deg,' + (isVoid ? "#9a7cd0" : info.ecol) + ',#4a2a1a)"></i></div></div>';
  const hpEl = st.$(".v3-hp"); hpEl.hidden = false; hpEl.innerHTML = (kael ? '<div style="margin-top:6px">KAELREN</div><div class="v3-bar"><i id="v3k" style="width:100%;background:linear-gradient(90deg,#6a2a10,#d4562c)"></i></div>' : "");
  const vit = makeVitals(st.root, false), vitV = new THREE.Vector3(); hpEl.prepend(vit.el); st.track({ dispose: () => vit.dispose() });
  st.$(".v3-keys").innerHTML = "WASD move · mouse look · click strike · right click block · Space dodge · R shoot · Q cast · E use<br>F orders: 1 Follow · 2 Hold · 3 Charge · 4 Advance · 5 Shield wall · 6 Fire / hold fire · G group · Esc menu";
  st.$(".v3-keys").classList.add("b3k"); setTimeout(() => { const kk = st.$(".v3-keys"); if (kk) kk.style.opacity = "0"; }, 15000);
  st.$(".v3-top").innerHTML = '<button data-v="flee">Fall back</button>';
  st.$(".v3-act").innerHTML = "";
  st.gfxButton();
  const root = st.root;
  const btns = document.createElement("div"); btns.className = "b3-btns"; btns.innerHTML = '<button data-b="shoot"' + (info.hasBow ? "" : " hidden") + '><span>Shoot</span></button><button data-b="blk"><span>Block</span></button><button data-b="use" class="b3-use" hidden></button><button data-b="dge" class="b3-dge" aria-label="Dodge"><svg viewBox="0 0 24 24"><path d="M4 17c3-8 9-11 15-9M15 4l4 4-5 3M4 21h7"/></svg></button><button data-b="atk"><span>Strike</span></button>' + (api.sk2 ? '<button data-b="cast"><span>✦ Cast</span></button>' : ""); root.appendChild(btns);
  const ordBtn = document.createElement("button"); ordBtn.className = "b3-ordbtn" + (api.sk2 ? " k2left" : ""); ordBtn.innerHTML = 'Orders<small id="b3og">all · hold</small>'; root.appendChild(ordBtn);
  const fan = document.createElement("div"); fan.className = "b3-fan";
  const OB = (o, sub) => '<button data-o="' + o + '">' + ORD[o] + (sub ? "<small>" + sub + "</small>" : "") + "</button>", FB = (f) => '<button data-f="' + f + '">' + FORM[f].n + "<small>" + FORM[f].s + "</small></button>";
  fan.innerHTML = '<div class="b3-hd" hidden><b></b><span></span></div><div class="row grp"><button data-g="all" class="on">All</button><button data-g="inf">Infantry</button><button data-g="arch">Archers</button><button data-g="cav">Cavalry</button><i></i><button data-o="fire">Hold fire</button><button data-o="rally">Rally</button></div>' +
    '<div class="row b3-mv">' + OB("follow") + OB("hold") + OB("advance") + OB("back") + (siegeOn ? "" : OB("go", "where you look") + (HILLS.length ? OB("hill", "hit harder") : "")) + "</div>" +
    '<div class="row b3-at">' + OB("charge") + (siegeOn ? "" : OB("flankl") + OB("flankr") + OB("tinf") + OB("tarch") + OB("tcav")) + "</div>" +
    '<div class="row b3-fm">' + FB("line") + FB("wall") + (siegeOn ? "" : FB("square") + FB("wedge")) + FB("loose") + "</div>" +
    '<div class="row b3-dp" hidden><button data-n="f">Forward</button><button data-n="b">Back</button><button data-n="l">Left</button><button data-n="r">Right</button><button data-n="go" class="go">Begin the battle</button></div>';
  root.appendChild(fan);
  const grpEl = document.createElement("div"); grpEl.className = "b3-groups"; root.appendChild(grpEl);
  const elP = st.$("#v3p"), elE = st.$("#v3e"), elO = st.$("#v3o"), elK = st.$("#v3k"), elOG = st.$("#b3og");
  let K2 = null;
  let sel = "all", t0 = 0, over = null, overT = 0, paused = false, fleeAsk = 0, blockHeld = false, kdead = false, vowDone = !info.kael, heroDown = false, speedK = 1, yaw = defendP ? Math.PI : 0, pitch = info.siege && !defendP ? 0.24 : 0.45, ended = false, enemyPlan = 0;
  const grpName = { all: "all", inf: "infantry", arch: "archers", cav: "cavalry" };
  const RX = pDir > 0 ? 1 : -1; // your right hand, looking at them
  function giveForm(f, g) { g = g || sel; for (const k of g === "all" ? ["inf", "arch", "cav"] : [g]) { if (k !== "inf" && (f === "wall" || f === "square")) continue; if (k === "arch" && f === "wedge") continue; form.p[k] = f; if (order.p[k] === "wall") order.p[k] = "hold"; if (order.p[k] === "charge" && (f === "wall" || f === "square")) { order.p[k] = "hold"; const A = anchor.p[k], c = groupCentre("p", k); if (A && c) { A.x = c.x; A.z = c.z; A.yaw = facingToEnemy(A); } } } layoutAll(); if (plan) snap(); st.msg(FORM[f].n + (g === "all" ? "" : " (" + grpName[g] + ")"), 1.2); mark(); }
  function mark() { const k = sel === "all" ? "inf" : sel; fan.querySelectorAll("[data-f]").forEach((b) => { const f = b.getAttribute("data-f"); b.classList.toggle("on", f === (order.p[k] === "wall" ? "wall" : form.p[k])); b.disabled = (sel === "arch" || sel === "cav") && (f === "wall" || f === "square") || sel === "arch" && f === "wedge"; }); fan.querySelectorAll(".b3-mv [data-o],.b3-at [data-o]").forEach((b) => b.classList.toggle("on", !plan && b.getAttribute("data-o") === shown[k])); }
  const shown = { inf: "hold", arch: "hold", cav: "hold" };
  let rallyCd = 0;
  function rally(s, x, z, r, k) { let n = 0; for (const u of units) if (u.side === s && u.rout && alive(u) && !u.climb && Math.hypot(u.x - x, u.z - z) < r && Math.random() < k) { u.rout = false; u.hp = Math.max(u.hp, u.hpm * 0.4); n++; } for (const g of ["inf", "arch", "cav"]) shock[s][g] = Math.max(0, shock[s][g] - 0.35); return n; }
  function giveOrder(o, g, late) { if (!plan) { sent9 = true; ordBtn.classList.remove("cotip9"); const cb9 = fan.querySelector("[data-o=charge]"); if (cb9) cb9.classList.remove("cotip9"); }
    g = g || sel;
    if (o === "rally") { if (heroDown) return; if (rallyCd > t0) { st.msg("Your voice needs a moment. " + Math.ceil(rallyCd - t0) + " s.", 1.4); return; } rallyCd = t0 + 22; const n = rally("p", hero.x, hero.z, 28, 0.85); api.sfx && api.sfx("horn"); st.msg(n ? n + (n === 1 ? " man turns" : " men turn") + " back to the line." : "They hear you, and they stand a little straighter.", 2); fan.classList.remove("on"); return; }
    if (K2 && !late && K2.orderDelay()) { const d = K2.orderDelay(); later(d, () => giveOrder(o, g, true)); st.msg("Your name does not land. The order reaches them late.", 1.4); fan.classList.remove("on"); return; } const gs = g === "all" ? ["inf", "arch", "cav"] : [g];
    if (o === "fire") { fire.p = !fire.p; st.msg(fire.p ? "Archers: fire at will!" : "Archers: hold your fire!", 1.4); fan.querySelector("[data-o=fire]").firstChild.textContent = fire.p ? "Hold fire" : "Fire at will"; return; }
    const HL = o === "hill" ? HILLS.slice().sort((a, b) => Math.hypot(a.x - hero.x, a.z - hero.z) - Math.hypot(b.x - hero.x, b.z - hero.z))[0] : null, d9 = front("p");
    for (const k of gs) {
      if (o === "wall" && k !== "inf") continue;
      const A = anchor.p[k], ga = groupCentre("p", k); if (!A) continue; focus.p[k] = null; way.p[k] = null; shown[k] = o;
      if (o === "wall") form.p.inf = "wall";
      if (siegeOn && defendP && A.wall && (o === "hold" || o === "wall")) continue;
      if (o === "hold" || o === "wall") { if (ga) { A.x = ga.x; A.z = ga.z; } A.yaw = facingToEnemy(A); }
      if (o === "advance" && ga) { A.x = ga.x; A.z = ga.z; A.yaw = facingToEnemy(A); }
      if (o === "back" && ga) { const c = enemyCentre("p"), dx = ga.x - c.x, dz = ga.z - c.z, d = Math.hypot(dx, dz) || 1; A.x = clamp(ga.x + dx / d * 14, -55, 55); A.z = clamp(ga.z + dz / d * 14, -55, 55); A.yaw = Math.atan2(-dx, -dz); }
      if (o === "go") { const D = 24; A.x = clamp(hero.x - Math.sin(yaw) * D + (g === "all" && k === "cav" ? 12 * RX : 0), -55, 55); A.z = clamp(hero.z - Math.cos(yaw) * D + (g === "all" && k === "arch" ? 5 * d9 : 0), -55, 55); A.yaw = facingToEnemy(A); }
      if (HL) { A.x = HL.x + (k === "cav" ? 8 * Math.sign(HL.x) : 0); A.z = HL.z + (k === "arch" ? 2.5 * d9 : k === "cav" ? 4 * d9 : -2 * d9); A.yaw = facingToEnemy(A); }
      A.wall = A.wall && (o === "hold" || o === "wall");
      if (o === "flankl" || o === "flankr") { if (ga) { A.x = ga.x; A.z = ga.z; } way.p[k] = { side: (o === "flankl" ? -1 : 1) * RX, stage: 0, tgt: null }; order.p[k] = "flank"; }
      else if (o === "tinf" || o === "tarch" || o === "tcav") { focus.p[k] = o.slice(1); order.p[k] = "charge"; }
      else order.p[k] = o === "go" || o === "hill" || o === "wall" ? "hold" : o;
      for (const u of units) if (u.side === "p" && u.cls === k) u.retarget = 0;
    }
    mark();
    layoutAll();
    elO.textContent = (g === "all" ? "" : grpName[g] + ": ") + ORD[o]; elOG.textContent = grpName[g] + " · " + ORD[o].toLowerCase().replace("!", "");
    if (order.p[g === "all" ? "inf" : g] === "charge") { api.sfx && api.sfx("horn"); api.sfx && api.sfx("warcry"); st.msg(ORD[o], 1.4); } else st.msg(ORD[o] + (g === "all" ? "" : " (" + grpName[g] + ")"), 1.3);
    fan.classList.remove("on");
  }
  function setSel(g) { sel = g; fan.querySelectorAll("[data-g]").forEach((b) => b.classList.toggle("on", b.getAttribute("data-g") === g)); elOG.textContent = grpName[g] + " · " + ORD[shown[g === "all" ? "inf" : g]].toLowerCase().replace("!", ""); mark(); for (const u of units) if (u.side === "p" && !u.hero && !u.kael) u.ring.material = (g !== "all" && u.cls === g) ? ringSel : ringP; }
  st.listen(root, "click", (e) => {
    const b = e.target.closest("[data-v],[data-o],[data-g],[data-f],[data-n]"); if (!b || b.disabled) return; e.stopPropagation();
    if (b.hasAttribute("data-f")) { giveForm(b.getAttribute("data-f")); return; } if (b.hasAttribute("data-n")) { nudge(b.getAttribute("data-n")); return; }
    if (b.hasAttribute("data-o")) giveOrder(b.getAttribute("data-o"));
    else if (b.hasAttribute("data-g")) setSel(b.getAttribute("data-g"));
    else if (b.getAttribute("data-v") === "flee") askFlee();
  });
  st.listen(ordBtn, "click", (e) => { e.stopPropagation(); fan.classList.toggle("on"); mark(); });
  st.listen(btns, "pointerdown", (e) => { const b = e.target.closest("[data-b]"); if (!b) return; e.stopPropagation(); e.preventDefault(); const k = b.getAttribute("data-b"); if (k === "atk") strike(); else if (k === "shoot") heroShoot(); else if (k === "cast") return; else if (k === "dge") dodge(); else if (k === "use") { if (SG && SG.use) SG.use(hero); } else if (k === "blk") { blockHeld = true; b.classList.add("on"); } });
  const blkUp = () => { blockHeld = false; const b = btns.querySelector("[data-b=blk]"); if (b) b.classList.remove("on"); };
  st.listen(btns, "pointerup", blkUp); st.listen(btns, "pointercancel", blkUp); st.listen(btns, "pointerleave", blkUp);
  inp.onKey = (k) => {
    if (paused || over) return; if (plan) { if (k === "e" || k === " ") begin(); return; }
    if (k === "1") giveOrder("follow"); else if (k === "2" || k === "h") giveOrder("hold"); else if (k === "3" || k === "c") giveOrder("charge"); else if (k === "4" || k === "v") giveOrder("advance"); else if (k === "5" || k === "b") giveOrder("wall"); else if (k === "6" || k === "x") giveOrder("fire");
    else if (k === "g") setSel(sel === "all" ? "inf" : sel === "inf" ? "arch" : sel === "arch" ? "cav" : "all");
    else if (k === " ") dodge(); else if (k === "r") heroShoot(); else if (k === "f") fan.classList.toggle("on"); else if (k === "escape") { if (fan.classList.contains("on")) fan.classList.remove("on"); else st.menu.toggle(); } else if (k === "e") { if (SG && SG.use) SG.use(hero); } else if (k === "t" || k === "tab") lockOn(); else if (k === "q") { if (K2) K2.toggle(); }
    else if (K2 && (k === "7" || k === "8" || k === "9")) K2.cast(+k - 7); else if (K2 && k === "l") K2.toggle();
  };
  inp.free = () => paused || !!over;
  // ---------- before the first horn: you see their line and set your own (open field) ----------
  let plan = !siegeOn && !info.noPlan, planT = 0; const hd = fan.querySelector(".b3-hd");
  function snap() { for (const u of units) if (u.side === "p" && !u.hero && !u.kael && u.sx !== undefined && u.slot >= 0) { u.x = u.sx; u.z = u.sz; u.yaw = u.slotYaw; } }
  function nudge(n) { if (!plan) return; if (n === "go") { begin(); return; } const d = front("p"); for (const k of sel === "all" ? ["inf", "arch", "cav"] : [sel]) { const A = anchor.p[k]; if (n === "f") A.z -= 3 * d; if (n === "b") A.z += 3 * d; if (n === "l") A.x -= 5 * RX; if (n === "r") A.x += 5 * RX; A.x = clamp(A.x, -34, 34); A.z = d * clamp(A.z * d, 8, 32); } layoutAll(); snap(); }
  // you stand at the right-hand end of your foot, where every sergeant can see you
  function heroSpot() { const L9 = units.filter((u) => u.side === "p" && u.cls === "inf" && !u.dead && u.slot >= 0), A = anchor.p.inf; hero.x = (L9.length ? Math.max(...L9.map((u) => u.sx * RX)) * RX : A.x) + 2.4 * RX; hero.z = A.z; }
  function begin() { if (!plan) return; plan = false; fan.classList.remove("on", "plan"); hd.hidden = true; fan.querySelector(".b3-dp").hidden = true; fan.querySelectorAll(".b3-mv,.b3-at").forEach((q) => { q.hidden = false; }); fan.querySelectorAll(".grp [data-o]").forEach((q) => { q.hidden = false; }); root.classList.remove("b3-pl"); opening(); heroSpot(); api.sfx && api.sfx("horn"); mark(); }
  if (plan) { fan.classList.add("on", "plan"); hd.hidden = false; const cn = (s, k) => units.filter((u) => u.side === s && u.cls === k && !u.lord).length; hd.firstChild.textContent = "Set your line"; let new9 = false; try { new9 = +(localStorage.getItem("vh3d-hint-battle3") || 0) < 3; } catch (e) {} hd.lastChild.textContent = "Theirs: " + [["inf", "foot"], ["arch", "bows"], ["cav", "horse"]].filter((q) => cn("e", q[0])).map((q) => cn("e", q[0]) + " " + q[1]).join(", ") + ". Yours: " + [["inf", "foot"], ["arch", "bows"], ["cav", "horse"]].filter((q) => cn("p", q[0])).map((q) => cn("p", q[0]) + " " + q[1]).join(", ") + "." + (new9 ? " New to this? Tap Begin the battle." : ""); fan.querySelector(".b3-dp").hidden = false; fan.querySelectorAll(".b3-mv,.b3-at").forEach((q) => { q.hidden = true; }); fan.querySelectorAll(".grp [data-o]").forEach((q) => { q.hidden = true; }); root.classList.add("b3-pl"); mark(); }
  let dodgeT = 0, dodgeCd = 0, dodgeV = null, lockU = null;
  function dodge() { if (heroDown || dodgeCd > 0 || hero.climb) return; if (window.__prac && units.some((o) => o.side === "e" && fighting(o) && Math.hypot(o.x - hero.x, o.z - hero.z) < 7)) window.__prac("agi", 1.2); const mv = moveIntent(inp, yaw); dodgeV = mv.amt > 0.1 ? { x: mv.x / mv.amt, z: mv.z / mv.amt } : { x: -Math.sin(hero.yaw), z: -Math.cos(hero.yaw) }; dodgeT = 0.3; dodgeCd = 0.95; if (K2 && K2.dodged) K2.dodged(); api.sfx && api.sfx("swing"); }
  function lockOn() { if (lockU) { lockU = null; inp.lock = null; return; } lockU = nearestFoe(hero, 24); if (!lockU) st.msg("Nobody near enough to lock on to.", 1.4); }
  function askFlee() { if (over) return; if (K2) { const nf = K2.noFlee(); if (nf) { st.msg(nf, 2.4); return; } } if (fleeAsk > 0) { finish("flee"); return; } fleeAsk = 2.2; st.msg("Fall back? Press again to pull your men off the field.", 2.2); }
  // the first three fights remind you to give an order, and keep reminding you until you do
  let seen9 = 0, sent9 = false; try { seen9 = +(localStorage.getItem("vh3d-hint-battle3") || 0); localStorage.setItem("vh3d-hint-battle3", String(seen9 + 1)); } catch (e) {} const hinted = seen9 >= 3;
  function remind9() { if (over || sent9 || !root.isConnected) return; ordBtn.classList.add("cotip9"); const cb9 = fan.querySelector("[data-o=charge]"); if (cb9) cb9.classList.add("cotip9"); if (!fan.classList.contains("on")) st.msg(st.coarse ? "Your men are waiting. Tap Orders, then Charge." : "Your men are waiting. Press 3 to charge, 2 to hold, 5 for a shield wall.", 5); setTimeout(remind9, 9000); }
  function opening() {
  st.msg(info.allies.length ? info.allies.map((a) => a.name).join(" and ") + " fight beside you." : siegeOn ? (defendP ? "They are coming for the walls. Hold them." : "Take the wall or break the gate.") : "The horn goes. Your orders.", 3.2);
  if (!hinted) setTimeout(remind9, 3400);
  }
  if (!plan) opening();
  api.sfx && api.sfx("horn");

  // ---------- helpers ----------
  const alive = (u) => !u.dead && !u.gone;
  const fighting = (u) => alive(u) && !u.rout;
  function sideW(s, fightOnly) { let w = 0; for (const u of units) if (u.side === s && !u.hero && !u.kael && !u.lord && !u.k2echo && (fightOnly ? fighting(u) : alive(u))) w += u.w; return w; }
  function groupCentre(s, g) { let x = 0, z = 0, n = 0; for (const u of units) if (u.side === s && u.cls === g && fighting(u)) { x += u.x; z += u.z; n++; } return n ? { x: x / n, z: z / n, n } : null; }
  function enemyCentre(s) { let x = 0, z = 0, n = 0; for (const u of units) if (u.side !== s && fighting(u) && !u.hero) { x += u.x; z += u.z; n++; } return n ? { x: x / n, z: z / n } : { x: 0, z: -front(s) * 20 }; }
  function facingToEnemy(A) { const c = enemyCentre(A === anchor.p.inf || A === anchor.p.arch || A === anchor.p.cav ? "p" : "e"); return Math.atan2(c.x - A.x, c.z - A.z); }
  function nearestFoe(u, maxD) {
    let best = null, bd = (maxD || 1e4) ** 2;
    for (const o of units) { if (o.side === u.side || !fighting(o) || o.climb) continue; const d = (o.x - u.x) ** 2 + (o.z - u.z) ** 2 - (o.hero ? 2 : 0) + (Math.abs((o.y || 0) - (u.y || 0)) > 2.5 ? 400 : 0); if (d < bd) { bd = d; best = o; } }
    return best;
  }
  function frontal(v, from, cone) { let d = Math.atan2(from.x - v.x, from.z - v.z) - v.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d) < (cone || 1.2); }
  // what the ground, the shape a man stands in and the side he's hit from do to a blow
  function blow(v, from, kind) {
    const F = FORM[shapeOf(v.side, v.cls)], sq = F === FORM.square, fr = sq || frontal(v, from, 1.25), up = (from.y || 0) - (v.y || 0), O = !from.hero && !from.kael && !from.lord && form[from.side][from.cls] ? FORM[shapeOf(from.side, from.cls)] : null; let m = up > 0.9 ? 1.2 : up < -0.9 ? 0.88 : 1; if (SG) m = 1; else if (!from.hero && !from.kael && !from.lord) m *= kind === "arrow" ? 0.85 : kind === "cav" ? 0.7 : 0.5; // open battles run long enough to be fought with your head
    if (kind === "arrow") return m * (fr || F.arrow >= 1 ? F.arrow : 1);
    if (kind === "cav") m *= F.cav; else { m *= fr ? F.melee : 1; if (O) m *= O.dealt; }
    if (!fr) { const back = !frontal(v, from, 2.2); m *= (back ? 1.6 : 1.3) * (F.flank || 1); const S9 = shock[v.side], n = Math.max(6, units.reduce((a, u) => a + (u.side === v.side && u.cls === v.cls && fighting(u) ? 1 : 0), 0)); S9[v.cls] = Math.min(1, S9[v.cls] + (kind === "cav" ? 1.6 : back ? 0.7 : 0.45) / n); }
    return m;
  }
  // looks only: whoever is hit is thrown the way the blow went and shudders
  function jolt(v, from, kind, k) { const ch = v.f && v.f.userData.ch; if (!ch || !ch.jolt || kind === "burn" || st.substeps > 1) return; const dx = from ? v.x - from.x : -Math.sin(v.yaw), dz = from ? v.z - from.z : -Math.cos(v.yaw); ch.jolt(dx, dz, v.yaw, k || (kind === "cav" ? 1.7 : kind === "arrow" ? 0.7 : from && from.hero ? 1.35 : 0.9) * (v.lord ? 0.6 : 1)); }
  function clash(v, from, n, k, col) { if (st.substeps > 1) return; const dx = v.x - from.x, dz = v.z - from.z, d = Math.hypot(dx, dz) || 1; steel.userData.sparks(v.x - dx / d * 0.35, (v.y || 0) + 1.25, v.z - dz / d * 0.35, dx, dz, col || 0xffa640, st.gfx === "low" ? Math.ceil(n * 0.6) : n, k || 1); }
  function hurt(v, dmg, from, kind) {
    if (!alive(v)) return; if (v.lord && LA.ward > t0) { dmg *= 0.3; if (K2 && Math.random() < 0.3) K2.vfx.ring(v.x, v.z, 1.4, LD.col2, 0.25); }
    if (v.hero) {
      if (dodgeT > 0) return; dmg = info.hb * (0.8 + Math.random() * 0.4) * Math.min(1.6, Math.max(info.lv > 5 ? 0.8 : 0, (from && from.w ? from.w : info.hb) / info.hb)) * (info.bite || 1) * (kind === "arrow" ? 0.6 : kind === "cav" ? 2 : kind === "oil" || kind === "fall" ? 1.6 : 1);
      const blocking = (inp.rmb || inp.keys.control || blockHeld) && !(K2 && K2.noBlock());
      const blocked = blocking && from && frontal(v, from, 1.3);
      if (blocked) { dmg *= kind === "cav" ? 0.5 : 0.2; spark(v.x, v.y + 1.3, v.z, 0xfff0c0); const bx = v.x + Math.sin(v.yaw) * 0.55, bz = v.z + Math.cos(v.yaw) * 0.55; spark(bx, v.y + 1.45, bz, 0xdff0ff, true); flashAt(bx, v.y + 1.4, bz, "block"); if (from) clash(from, v, 14, 0.9, 0xffc070); jolt(v, from, kind, kind === "cav" ? 1 : 0.35); if (api.sfx && st.substeps === 1) api.sfx("block"); shake(kind === "cav" ? 0.16 : 0.06); if (kind === "cav") hitStop(0.045); }
      if (K2) { dmg = K2.heroHurt(dmg, from, !from || frontal(v, from, 1.4)); if (dmg <= 0) return; }
      if (!blocked && api.sfx) api.sfx("hurt"); if (window.__thump && st.substeps === 1) window.__thump(blocked ? 1 : 3); if (from && from.f && from.f.userData.ch && from.f.userData.ch.stick) from.f.userData.ch.stick(0.06);
      if (!blocked) jolt(v, from, kind, kind === "cav" ? 1.8 : kind === "arrow" ? 0.8 : 1.35);
      if (!blocked && P2 && st.substeps === 1) { P2.hurtPulse(st.root); shake(kind === "cav" ? 0.6 : 0.42); hitStop(kind === "cav" ? 0.07 : 0.04); kick.userData.emit(v.x, v.y || 0, v.z, 6, 1.6); }
    } else if (from && !v.kael && !v.lord && FORM[form[v.side][v.cls]]) dmg *= blow(v, from, kind);
    if (K2 && !v.hero) { if (from && from.side === "p" && !from.hero) dmg *= K2.allyMul(); if (v.side === "p") dmg *= 1 - K2.allyRed(); }
    else if (kind === "arrow" && v.onWall) dmg *= 0.55; // the battlements cover the men on the walk
    if (from && from.hero && !v.lord && info.lv >= 3) { const c9 = v.hpm * 0.45; if (dmg > c9) dmg = c9 + (dmg - c9) * 0.2; } // no soldier drops to one plain blow
    v.hp -= dmg; if (!v.hero && v.hp > 0) jolt(v, from, kind);
    if (v.hp <= 0) {
      if (v.hero && K2 && K2.refuse && K2.refuse()) { v.hp = v.hpm * 0.25; return; }
      if (v.hero) { v.hp = 0; heroDown = true; v.dead = true; v.deadT = 0; v.ring.visible = false; st.msg("You are struck down. Your sergeants drag you behind the line. The men fight on.", 4); speedK = 2; return; }
      v.dead = true; v.deadT = 0; { const c9 = v.f && v.f.userData.ch; if (c9 && c9.fling && from && !v.hs) c9.fling(v.x - from.x, v.z - from.z, v.yaw, kind === "cav" ? 1.8 : from.hero ? 1.2 : 0.7); }
      if (v.lord) { st.msg(LD.name + " is down. Their line wavers.", 3.5); LA.fell = 1; if (K2) K2.vfx.slam(v.x, v.z, 5, LD.col); for (const u of units) if (u.side === "e" && fighting(u) && !u.climb && Math.hypot(u.x - v.x, u.z - v.z) < 12 && Math.random() < 0.3) u.rout = true; }
      if (v.kael) { kdead = true; st.msg("Kaelren is down. Four men carry him back on a shield.", 3.5); }
      if (from && from.hero && api.sfx) api.sfx("kill");
      if (!(isVoid && v.side === "e") && window.VHSND && Math.random() < 0.6) { const m9 = camera.matrixWorld.elements, d9 = Math.hypot(v.x - hero.x, v.z - hero.z); VHSND.cry("dying", d9, ((v.x - camera.position.x) * m9[0] + (v.z - camera.position.z) * m9[2]) / (d9 + 3)); }
    }
  }
  function strike() {
    if (heroDown || paused || over || hero.cd > 0) return;
    hero.cd = 0.55 * (K2 && K2.cdMul ? K2.cdMul() : 1); hero.atk = 1; if (st.gfx !== "low") later(0.08, () => { const ch = hero.f.userData.ch; arc.userData.swing(ch ? ch.last : undefined); }); api.sfx && api.sfx("swing");
    // light auto-target: turn to the nearest foe in front within reach
    const t = nearestFoe(hero, 3.2); if (t && frontal(hero, t, 1.6)) hero.yaw = Math.atan2(t.x - hero.x, t.z - hero.z);
    later(0.16, () => {
      let n = 0, kills = 0;
      for (const o of units) {
        if (o.side !== "e" || !fighting(o)) continue; const d = Math.hypot(o.x - hero.x, o.z - hero.z); if (d > hero.reach + 0.6 || Math.abs(o.y - hero.y) > 2) continue;
        if (!frontal(hero, o, 1.0)) continue;
        hurt(o, info.heroW * (0.9 + Math.random() * 0.3) * (K2 ? K2.strikeMul(o) : 1), hero); spark(o.x, o.y + 1.2, o.z); clash(o, hero, o.dead ? 22 : 15, o.dead ? 1.25 : 1); if (K2) K2.onStrikeHit(o); if (o.dead) kills++; flashAt(o.x, o.y + 1.2, o.z, o.dead ? "kill" : "hit"); o.kx += Math.sin(hero.yaw) * 2.2; o.kz += Math.cos(hero.yaw) * 2.2; o.stag = Math.max(o.stag, 0.25);
        if (++n >= 3) break;
      }
      if (n && api.sfx) api.sfx(isVoid ? "hit" : "steel");
      // a heavy strike (two or more men, or a kill) lands with a short freeze and a jolt
      if (n) { const c9 = hero.f.userData.ch; if (c9 && c9.stick) c9.stick(kills ? 0.09 : 0.06); if (window.__thump) window.__thump(kills ? 3 : 2); }
      if (n === 1 && !kills) { shake(0.18); hitStop(0.03); }
      if (n >= 2 || kills) { hitStop(kills >= 2 || n >= 3 ? 0.06 : 0.045); shake(0.12 + 0.05 * Math.min(3, n)); flashAt(hero.x + Math.sin(hero.yaw) * 1.4, hero.y + 1.25, hero.z + Math.cos(hero.yaw) * 1.4, "heavy"); }
    });
  }
  let heroShotCd = 0;
  window.__vhCast = (t) => { const P9 = hero && hero.f && hero.f.userData.ch && hero.f.userData.ch.pose; if (P9 && !heroDown) P9[t === "bow" ? "loose" : "cast"](); };
  function heroShoot() {
    if (!info.hasBow || heroDown || paused || over || heroShotCd > 0) return;
    heroShotCd = 1.1; { const P9 = hero.f.userData.ch && hero.f.userData.ch.pose; if (P9) P9.loose(); else hero.atk = 0.8; } api.sfx && api.sfx("swing");
    // aim assist: the foe nearest the camera's line of sight
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw); let best = null, bs = 1e9;
    for (const o of units) { if (o.side !== "e" || !fighting(o)) continue; const dx = o.x - hero.x, dz = o.z - hero.z, d = Math.hypot(dx, dz); if (d < 2 || d > 60) continue; const c = (dx * fx + dz * fz) / d; if (c < 0.9) continue; const sc = d * (1.2 - c) * 4 + d * 0.1; if (sc < bs) { bs = sc; best = o; } }
    if (best) { hero.yaw = Math.atan2(best.x - hero.x, best.z - hero.z); shoot(hero, best.x + best.vx * 0.8, best.y, best.z + best.vz * 0.8, info.heroW * 0.8); }
    else shoot(hero, hero.x + fx * 30, hero.y, hero.z + fz * 30, info.heroW * 0.8);
  }
  function finish(how) {
    if (over) return; over = how; overT = 0;
    const end = st.$(".v3-end");
    end.innerHTML = how === "win" ? (siegeOn ? (defendP ? "The walls hold!<small>they fall back from the gate</small>" : SG.breached ? "The gate is down!<small>the hold is yours</small>" : "The wall is taken!<small>the hold is yours</small>") : "They break!<small>the field is yours</small>")
      : how === "lose" ? (siegeOn && defendP ? "The walls are lost<small>fall back to the keep</small>" : "Your line breaks<small>fall back, fall back</small>") : "You pull back<small>the men follow your banner off the field</small>";
    if (P2) { const parts = end.innerHTML.split("<small>"); P2.stinger(end, how, parts[0], (parts[1] || "").replace("</small>", "")); }
    end.classList.add("on"); if (how === "win" && api.sfx) { api.sfx("horn"); api.sfx("huzzah"); } fan.classList.remove("on");
    // "They break!": the field slows for a heartbeat, the camera kicks, and a flash of gold rolls over the line
    if (how === "win" && P2 && st.substeps === 1) { if (!calm()) slowT = 0.9; shake(0.28); hitStop(0.06); const fl = document.createElement("i"); fl.className = "p2-break"; st.root.appendChild(fl); setTimeout(() => fl.remove(), 1200); }
  }
  function report() {
    if (ended) return; ended = true;
    const pf = clamp(sideW("p", false) / Math.max(1e-6, p0w), 0, 1), ef = clamp(sideW("e", false) / Math.max(1e-6, e0w), 0, 1);
    st.root.style.transition = "opacity .4s"; st.root.style.opacity = "0";
    if (K2) K2.dispose();
    setTimeout(() => { st.dispose(); done({ how: over, pf, ef, kdead, breach: SG ? (SG.breached ? "gate" : SG.wallTaken ? "wall" : "") : "" }); }, 420);
  }
  // Kaelren's charge, as on the battle sheet: the line is breaking and he is about to ride
  function vowModal() {
    paused = true; vowDone = true; inp.keys = {}; fan.classList.remove("on");
    const m = document.createElement("div"); m.className = "v3-modal";
    m.innerHTML = '<div><p><b style="font-weight:400;color:#c8873a">Kaelren’s horse screams.</b> The line is breaking. He has seen a man go down, and no one is closer. In three seconds he will ride.</p>' + api.vowChoices().map((c) => '<button data-vow="' + c.id + '">' + esc(c.t) + "</button>").join("") + "</div>";
    st.root.appendChild(m);
    m.addEventListener("click", (e) => {
      const b = e.target.closest("[data-vow]"); if (!b) return; const id = b.getAttribute("data-vow"); m.remove();
      const r = api.vow(id, sideW("p", true) / Math.max(1e-6, p0w));
      if (r.end) { over = "done"; ended = true; if (K2) K2.dispose(); st.root.style.transition = "opacity .4s"; st.root.style.opacity = "0"; setTimeout(() => { st.dispose(); done({ how: "done" }); }, 420); return; }
      paused = false;
      if (kael && id === "hold") kael.pinned = true;
      if (r.lost) { const k = Math.min(Math.round(r.lost * units.filter((u) => u.side === "p" && !u.hero && !u.kael).length / Math.max(1, info.t0)), 12); units.filter((u) => u.side === "p" && fighting(u) && !u.hero && !u.kael && !u.ally).sort((a, b) => b.x - a.x).slice(0, k).forEach((u) => { u.dead = true; u.deadT = 0; }); st.msg("The right flank never heard the order.", 3); }
      if (r.ride && kael && alive(kael)) {
        st.msg("Kaelren rides. The line breaks around him.", 3.5);
        const foes = units.filter((u) => u.side === "e" && fighting(u)); let w = 0; const half = foes.reduce((a, u) => a + u.w, 0) / 2;
        foes.sort((a, b) => Math.hypot(a.x - kael.x, a.z - kael.z) - Math.hypot(b.x - kael.x, b.z - kael.z));
        let delay = 0; for (const u of foes) { if (w >= half) break; w += u.w; const uu = u; delay += 0.12; later(delay, () => { if (alive(uu)) { uu.dead = true; uu.deadT = 0; spark(uu.x, uu.y + 1.2, uu.z, 0xff8a3a); } }); }
        kael.ride = true; kael.rideT = 2.6;
      }
    });
  }

  // ---------- premium P2 juice: hit-stop, camera shake, impact flashes, the break. Looks only: no number, roll or order changes,
  // and none of it runs while the battle is fast-forwarded (st.substeps > 1), so results are the same on every preset ----------
  const P2 = window.VHP2 || null, p2v = new THREE.Vector3(), shk = { x: 0, y: 0, a: 0, t: 0, s: 12345 }; // its own tiny generator: the shake never touches Math.random
  let stopT = 0, slowT = 0;
  const calm = () => !!(P2 && P2.still());
  function hitStop(s) { if (st.substeps === 1) stopT = Math.max(stopT, s); }
  function shake(a) { if (calm() || st.substeps > 1) return; shk.a = Math.max(shk.t > 0 ? shk.a : 0, a); shk.t = shk.T = 0.2 + Math.min(0.22, a * 0.5); }
  function flashAt(x, y, z, kind) {
    if (!P2 || st.substeps > 1) return; p2v.set(x, y, z).project(camera); if (p2v.z > 1 || Math.abs(p2v.x) > 1.1 || Math.abs(p2v.y) > 1.1) return;
    const w = st.root.clientWidth, h = st.root.clientHeight; P2.flash(st.root, (p2v.x + 1) / 2 * w, (1 - p2v.y) / 2 * h, kind);
  }
  const pend = [];
  function later(s, fn) { pend.push({ t: t0 + s, fn }); }
  followCam(camera, hero.x, hero.y, hero.z, yaw, 0.5, 8 * st.distK, 0.7, 0, true);
  let relayT = 0, moraleT = 0, sideM = { p: 1, e: 1 };

  // ---------- enemy plan: bandits rush; armies advance the line, loose volleys, then send the horse round a flank ----------
  function enemyThink() {
    const t = t0, atk = siegeOn ? defendP : true; // in a siege the enemy attacks only when the player holds the walls
    if (siegeOn && !atk) { // enemy defends the walls: hold; their infantry sally if you are through the gate
      if (enemyPlan < 1) { enemyPlan = 1; order.e.inf = "hold"; order.e.arch = "hold"; }
      if (SG.breached && enemyPlan < 2) { enemyPlan = 2; order.e.inf = "charge"; }
      return;
    }
    if (siegeOn) { if (isVoid || info.kind === "bandit") { if (t > 2.5 && enemyPlan < 1) { enemyPlan = 1; order.e.inf = "charge"; order.e.cav = "charge"; order.e.arch = "advance"; } return; }
      if (t > 3 && enemyPlan < 1) { enemyPlan = 1; order.e.inf = "advance"; order.e.arch = "advance"; } if (t > 7 && enemyPlan < 2) { enemyPlan = 2; order.e.cav = "charge"; } const pc = enemyCentre("e"), ec2 = groupCentre("e", "inf"); if (enemyPlan < 3 && ec2 && Math.hypot(pc.x - ec2.x, pc.z - ec2.z) < 10) { enemyPlan = 3; order.e.inf = "charge"; } if (enemyPlan < 4 && t > 40) { enemyPlan = 4; order.e.inf = "charge"; order.e.arch = "charge"; } return; }
    command();
  }
  // Their commander looks again every couple of seconds: he reckons each plan he knows against what you're doing now, and against
  // you simply charging, and takes the one that leaves him best off (tactics.js). A lord reckons better than a bandit chief.
  const skill = info.lord || LD ? 0.95 : isVoid ? 0.7 : info.kind === "bandit" ? 0.55 : 0.85; let cmdT = 1.2, now = null, nowT = -9, eRally = 14, callT = -9;
  let din = 0, dinT = 0; const dinL = window.VHSND ? VHSND.loops() : null; if (dinL) st.track({ dispose: () => dinL.stop() });
  // thrown off a ladder or killed on one: down to the ground, never left hanging in the air
  function dropTo(u, sdt) { const gy = SG.yAt(u.x, u.z, null); if (u.y <= gy + 0.02) { u.fallV = 0; u.fallZ = 0; return; } u.fallV = (u.fallV || 0) + 20 * sdt; u.y = Math.max(gy, u.y - u.fallV * sdt); u.z += (u.fallZ || 0) * sdt; u.root.position.set(u.x, u.y, u.z); }
  function sides() { const G = []; for (const s of ["p", "e"]) for (const g of ["inf", "arch", "cav"]) { let W = 0, x = 0, z = 0, n = 0, sp = 0; for (const u of units) if (u.side === s && u.cls === g && fighting(u) && !u.climb) { W += u.w * (0.35 + 0.65 * u.hp / u.hpm); x += u.x; z += u.z; n++; if (u.spear) sp++; } if (!n) continue; if (s === "p" && g === "inf" && !heroDown) W += info.heroW * 1.5; if (s === "e" && g === "inf" && lord && fighting(lord)) W += we * 3; const w9 = way[s][g]; G.push({ s, g, W, W0: Math.max(W, W0[s + g] = Math.max(W0[s + g] || 0, W)), x: x / n, z: z / n, spear: sp / n, form: order[s][g] === "wall" ? "wall" : form[s][g], ord: order[s][g] === "wall" || order[s][g] === "follow" ? "hold" : order[s][g], side: w9 ? w9.side : 0, stage: w9 ? w9.stage : 0, focus: focus[s][g], fire: fire[s] }); } return G; }
  const W0 = {}; let forceP = null; // (test hook)
  function command() {
    if (t0 < cmdT) return; cmdT = t0 + (skill > 0.8 ? 2 : 4.5); const G = sides(), kind = isVoid ? "void" : info.kind === "bandit" ? "bandit" : "army"; if (!G.some((q) => q.s === "e") || !G.some((q) => q.s === "p")) return;
    const c = groupCentre("e", "inf") || groupCentre("e", "arch") || { x: 0, z: 0 }, pcn = groupCentre("p", "inf") || groupCentre("p", "arch") || { x: 0, z: 0 }, hl = HILLS.filter((q) => Math.hypot(q.x - c.x, q.z - c.z) < Math.hypot(q.x - pcn.x, q.z - pcn.z) + 6).sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0] || null;
    const b = decide(G, "e", kind, { h: H, hill: hl, back: -front("p"), late: clamp((t0 - 50) * 0.012, 0, 0.8) }, skill, now);
    if (forceP) { const q = plansFor(G, "e", "army", { h: H, hill: hl, back: -1 }).find((z) => z.id === forceP); if (q) { q.v = 0; Object.assign(b, q); } }
    if (now && b.id !== now.id && t0 - nowT < 5) return;
    // a beaten commander doesn't throw good men after bad
    const eW = sideW("e", true) / e0w, pW = sideW("p", true) / p0w; if (!isVoid && eW < 0.42 && b.v < -0.75 && pW > eW * 1.6) { st.msg(LD && lord && fighting(lord) ? LD.name + " has seen enough. They're leaving the field." : "They've seen enough. They're leaving the field.", 3); for (const u of units) if (u.side === "e" && fighting(u) && !u.climb) u.rout = true; return; }
    if (eRally < t0 && lord && fighting(lord)) { eRally = t0 + 24; const n = rally("e", lord.x, lord.z, 16, 0.5); if (n > 1) st.msg(LD.name + " turns " + n + " of his men around.", 2.2); }
    const fresh = !now || now.id !== b.id; if (!fresh && now.inf.form === b.inf.form) { now.v = b.v; return; } now = b; if (fresh) nowT = t0; enemyPlan++;
    for (const g of ["inf", "arch", "cav"]) { const m = b[g], A = anchor.e[g], ga = groupCentre("e", g); if (!A) continue; form.e[g] = m.form; focus.e[g] = m.focus || null; if (!fresh) continue; if (ga && m.ord !== "go") { A.x = ga.x; A.z = ga.z; } A.yaw = facingToEnemy(A); way.e[g] = m.ord === "flank" ? { side: m.side, stage: 0, tgt: m.focus || null } : null;
      if (m.ord === "go") { A.x = m.tx; A.z = m.tz; } if (m.ord === "back" && ga) { const q = enemyCentre("e"), dx = ga.x - q.x, dz = ga.z - q.z, d = Math.hypot(dx, dz) || 1; A.x = clamp(ga.x + dx / d * 11, -50, 50); A.z = clamp(ga.z + dz / d * 11, -50, 50); }
      order.e[g] = m.ord === "go" ? "hold" : m.ord; }
    layoutAll(); if (fresh && t0 - callT > 4) { callT = t0; const sd = (k) => (k * RX > 0 ? "right" : "left"); const say = typeof b.call === "number" ? (b.cav.ord === "flank" ? "Their horse is going round your " + sd(b.call) + "!" : "They're swinging round your " + sd(b.call) + "!") : b.call; if (say) st.msg(say, 3); }
  }
  // marching round a flank: out wide first, then past the end of their line, then in from the side
  function flankStep(s, g, A) {
    const w = way[s][g], os = s === "p" ? "e" : "p"; if (!w) { order[s][g] = "charge"; return; } const T9 = (w.tgt && groupCentre(os, w.tgt)) || groupCentre(os, "inf") || groupCentre(os, "arch") || groupCentre(os, "cav"); if (!T9) return; if (w.dz === undefined) w.dz = Math.sign(T9.z - A.z) || 1;
    const px = clamp(T9.x + w.side * 20, -52, 52), tx = px, tz = w.stage ? T9.z + w.dz * 5 : A.z, dx = tx - A.x, dz = tz - A.z, d = Math.hypot(dx, dz) || 1, k = Math.min(d, g === "cav" ? 7.6 : 3.7); A.x += dx / d * k; A.z += dz / d * k; A.yaw = d > 2 ? Math.atan2(dx, dz) : A.yaw; const c = groupCentre(s, g);
    if (!w.stage && Math.abs(tx - A.x) < 3) w.stage = 1; else if (w.stage === 1 && c && Math.hypot(c.x - tx, c.z - tz) < 8) { order[s][g] = "charge"; focus[s][g] = w.tgt; way[s][g] = null; if (s === "p") { st.msg("They're round the side. In they go!", 2); api.sfx && api.sfx("horn"); } }
  }
  // a word from your sergeants when a group is in trouble
  let warnT = 0; function warn() { if (t0 < warnT || over) return; for (const g of ["inf", "arch", "cav"]) if (shock.p[g] > 0.42 && groupCentre("p", g)) { warnT = t0 + 9; st.msg({ inf: "They're in the side of your infantry!", arch: "Your archers are being cut down!", cav: "Your horse is caught!" }[g], 2.4); return; } if (shock.e.inf > 0.5) { warnT = t0 + 12; st.msg("Their line's coming apart!", 2); } }

  // ---------- the enemy lord's art: the same eight Realm sets the boss of each Realm uses, thrown at you and at your men.
  // Every blow is marked on the ground first, so you can dodge it, block it, or pull a group out of the way ----------
  const LA = { cd: 5, ward: -1, fast: -1, fell: 0, last: null, zones: [], temp: [] };
  const lordEl = document.createElement("div"); lordEl.className = "b3-lord"; lordEl.hidden = true; if (LD) { lordEl.innerHTML = "<b></b><i><u></u></i><em></em>"; lordEl.firstChild.textContent = LD.name; lordEl.style.setProperty("--lc", LD.col); st.root.appendChild(lordEl); }
  if (!document.getElementById("b3lord-css")) { const s9 = document.createElement("style"); s9.id = "b3lord-css"; s9.textContent = ".b3-lord{position:absolute;left:0;top:0;z-index:4;pointer-events:none;text-align:center;font:600 .74rem Inter,system-ui,sans-serif;color:#fff;text-shadow:0 1px 3px #000,0 0 6px #000;white-space:nowrap;will-change:transform}.b3-lord[hidden]{display:none}.b3-lord b{font-weight:600}.b3-lord i{display:block;width:74px;height:5px;margin:3px auto 0;border-radius:3px;background:rgba(0,0,0,.65);overflow:hidden}.b3-lord u{display:block;height:100%;background:var(--lc);text-decoration:none}.b3-lord em{display:block;margin-top:2px;font-style:normal;font-size:.8rem;color:var(--lc);opacity:0;transition:opacity .2s}.b3-lord em.on{opacity:1}"; document.head.appendChild(s9); }
  const lv3 = new THREE.Vector3(); let castT = 0;
  function lordHit(v, k, o) { if (!alive(v) || v.side !== "p") return; if (K2) K2.vfx.impact(v.x, v.z, v.x - lord.x, v.z - lord.z, LD.col); hurt(v, we * 0.9 * k, lord, "k2"); if (v.hero) { if (K2 && dodgeT <= 0) { if (o.slow) K2.core.buff("spd", -0.4, o.slow >= 1 ? o.slow : 1.2); if (o.stun) K2.core.buff("spd", -0.85, o.stun); } return; }
    if (!fighting(v)) return; const d = Math.hypot(v.x - lord.x, v.z - lord.z) || 1; if (o.kb) { v.kx = (v.x - lord.x) / d * 4 * o.kb; v.kz = (v.z - lord.z) / d * 4 * o.kb; v.stag = Math.max(v.stag, 0.45); } if (o.stun) { v.stag = Math.max(v.stag, o.stun); v.kx = v.kx || 0; v.kz = v.kz || 0; } if (o.slow && K2) { v.k2 = v.k2 || {}; v.k2.slowT = K2.core.t + Math.max(1, o.slow); v.k2.slowK = 0.5; } }
  function lordArea(x, z, r, k, o) { for (const v of units) if (v.side === "p" && alive(v) && Math.hypot(v.x - x, v.z - z) < r) lordHit(v, k, o); }
  function lordCast() {
    const fx = K2.vfx, col = LD.col, low = lord.hp / lord.hpm < 0.5, near = units.filter((v) => v.side === "p" && fighting(v) && !v.climb && Math.hypot(v.x - lord.x, v.z - lord.z) < 24); if (!near.length) return false;
    const hd = heroDown ? 99 : Math.hypot(hero.x - lord.x, hero.z - lord.z); let T9 = hd < 22 && Math.random() < 0.5 ? hero : null; if (!T9) { let bs = -1; for (let i = 0; i < 6; i++) { const c = near[Math.floor(Math.random() * near.length)], n = near.filter((v) => Math.hypot(v.x - c.x, v.z - c.z) < 3.5).length; if (n > bs) { bs = n; T9 = c; } } }
    const td = Math.hypot(T9.x - lord.x, T9.z - lord.z) || 1, pool = (low ? LD.arts : LD.arts.slice(0, Math.max(3, LD.arts.length - 1))).filter((a) => a !== LA.last && !(a[1] === "nova" && td > a[2].r + 2) && !(a[1] === "line" && td > a[2].len + 1) && !(SG && (a[1] === "blink" || a[1] === "dash"))), s = pool[Math.floor(Math.random() * pool.length)]; if (!s) return false; LA.last = s;
    const k = s[1], o = s[2], w = o.t && /nova|rain/.test(k) ? o.t : 1.05, big = o.big || 1, ok = () => fighting(lord) && !over, ux = (T9.x - lord.x) / td, uz = (T9.z - lord.z) / td; lord.yaw = Math.atan2(ux, uz); lord.atk = 1; lord.hold = t0 + Math.min(1.4, w);
    lordEl.lastChild.textContent = s[0]; lordEl.lastChild.classList.add("on"); castT = 1.8; try { api.sfx && api.sfx(LD.snd); } catch (e) {} fx.gather(lord.x, lord.z, col, Math.min(0.9, w));
    const disc = (x, z, r, t, end) => fx.zone({ kind: "disc", x, z, r, t, col, end: end || 0 });
    if (k === "nova") { const x = lord.x, z = lord.z; disc(x, z, o.r, w); later(w, () => { if (!ok()) return; fx.slam(x, z, o.r, col); fx.shake(0.3, 0.35); lordArea(x, z, o.r, 1.3 * big, o); }); }
    else if (k === "rain") { for (let j = 0; j < o.n; j++) later(j * 0.28, () => { if (!ok()) return; const x = T9.x + (j ? (Math.random() - 0.5) * 8 : 0), z = T9.z + (j ? (Math.random() - 0.5) * 8 : 0); disc(x, z, o.r, w); fx.target(x, z, col, w); later(w, () => { if (over) return; fx.pillar(x, z, col, 0.5); lordArea(x, z, o.r, 1.1 * big * (o.n > 1 ? 0.8 : 1.2), o); }); }); }
    else if (k === "line" || k === "dash") { const len = k === "dash" ? Math.min(td + 3, 12) : o.len, W9 = o.w || 1.4, x1 = lord.x, z1 = lord.z, x2 = x1 + ux * len, z2 = z1 + uz * len, seg = (kk) => { for (const v of units) { if (v.side !== "p" || !alive(v)) continue; const q = clamp(((v.x - x1) * ux + (v.z - z1) * uz) / len, 0, 1); if (Math.hypot(v.x - x1 - ux * len * q, v.z - z1 - uz * len * q) < W9) lordHit(v, kk, o); } }; fx.zone({ kind: "line", x1, z1, x2, z2, w: W9, t: w + (o.stay || 0), col }); later(w, () => { if (!ok()) return; if (k === "dash") { lord.x = clamp(x2, -70, 70); lord.z = clamp(z2, -70, 70); fx.trail(x1, z1, x2, z2, col); } else fx.bolt(x1, z1, x2, z2, col, 0.35, LD.tree === "storm" || LD.tree === "metal"); fx.shake(0.22, 0.3); seg(1.3); if (o.stay) LA.zones.push({ end: t0 + o.stay, n: 0.6, hit: () => seg(0.3) }); }); }
    else if (k === "blink") { later(0.5, () => { if (!ok() || !alive(T9)) return; const x0 = lord.x, z0 = lord.z; fx.echo(x0, z0, 0.8); lord.x = T9.x - Math.sin(T9.yaw) * 1.8; lord.z = T9.z - Math.cos(T9.yaw) * 1.8; fx.burst(lord.x, lord.z, col, 16, 1.4); fx.target(lord.x, lord.z, col, 0.6); later(0.65, () => { if (ok()) { fx.slam(lord.x, lord.z, 2.6, col); lordArea(lord.x, lord.z, 2.6, 1.5, o); } }); }); }
    else if (k === "orb") { const hit = near.slice().sort(() => Math.random() - 0.5).slice(0, o.n + (low ? 2 : 0)); if (hit.indexOf(T9) < 0) hit[0] = T9; for (const v of hit) fx.target(v.x, v.z, col, 0.7); hit.forEach((v, i) => { const x = v.x, z = v.z; later(0.7 + i * 0.08, () => { if (!ok()) return; fx.bolt(lord.x, lord.z, x, z, col, 0.3, true); fx.burst(x, z, col, 10, 1.2); lordArea(x, z, 1.3, 1.4, o); }); }); }
    else if (k === "field") { const x = o.at ? T9.x : lord.x, z = o.at ? T9.z : lord.z; fx.target(x, z, col, 0.9); later(0.9, () => { if (over) return; disc(x, z, o.r, o.t); LA.zones.push({ end: t0 + o.t, n: 0, hit: () => lordArea(x, z, o.r, o.burn ? 0.35 : 0.12, { slow: o.slow || o.hush || o.weak ? 1 : 0 }) }); }); }
    else if (k === "ward") { LA.ward = t0 + o.t + 2; fx.ring(lord.x, lord.z, 2.2, col, 0.7); fx.shield && fx.shield(lord.x, lord.z, o.t, col); }
    else if (k === "haste") { LA.fast = t0 + o.t; fx.ring(lord.x, lord.z, 8, col, 0.7); for (const v of units) if (v.side === "e" && fighting(v) && Math.hypot(v.x - lord.x, v.z - lord.z) < 8) { v.hp = Math.min(v.hpm, v.hp + v.hpm * 0.25); fx.burst(v.x, v.z, col, 4, 1); } }
    else if (k === "ghosts") { for (let g = 0; g < o.n + 1; g++) { const a = g * 2.1, u = addUnit("e", "inf", we * 0.8, enemyLook("inf"), { k2echo: true }); u.x = lord.x + Math.cos(a) * 2; u.z = lord.z + Math.sin(a) * 2; u.y = H(u.x, u.z); u.root.position.set(u.x, u.y, u.z); fx.echo(u.x, u.z, 0.8); LA.temp.push({ u, end: t0 + 14 }); } }
    return true; }
  function lordTick(sdt, dt) {
    if (!lord) return; for (const q of LA.temp) if (!q.done && (t0 > q.end || q.u.dead)) { q.done = 1; q.u.gone = true; q.u.root.visible = false; if (K2) K2.vfx.burst(q.u.x, q.u.z, LD.col, 8, 1); }
    LA.zones = LA.zones.filter((z) => { if (z.end < t0 || over) return false; z.n -= sdt; if (z.n <= 0) { z.n = 0.6; z.hit(); } return true; });
    if (castT > 0) { castT -= dt; if (castT <= 0) lordEl.lastChild.classList.remove("on"); }
    const live = fighting(lord); if (live) { // he keeps a few paces behind his line until it's joined, then comes to find you
      const c = groupCentre("e", "inf") || groupCentre("e", "arch"), pc = enemyCentre("e"); if (c) { const dx = c.x - pc.x, dz = c.z - pc.z, d = Math.hypot(dx, dz) || 1; if (!(SG && !defendP)) { lord.sx = c.x + dx / d * 4; lord.sz = c.z + dz / d * 4; } lord.slotYaw = Math.atan2(-dx, -dz); }
      if (!over && K2 && st.substeps === 1 || !over && K2) { LA.cd -= sdt * (LA.fast > t0 ? 1.6 : 1); if (LA.cd <= 0 && lord.stag <= 0 && !K2.silenced(lord)) LA.cd = lordCast() ? (lord.hp / lord.hpm < 0.5 ? 4.6 : 6.2) + Math.random() * 1.8 : 1; } }
    if (!live || over) { lordEl.hidden = true; return; }
    lv3.set(lord.x, H(lord.x, lord.z) + 2.6 + (lord.onWall ? 3 : 0), lord.z).project(camera); const vis = lv3.z < 1 && Math.abs(lv3.x) < 1.05 && Math.abs(lv3.y) < 1.05 && Math.hypot(lord.x - hero.x, lord.z - hero.z) < 48; lordEl.hidden = !vis; if (vis) { lordEl.style.transform = "translate(" + ((lv3.x + 1) / 2 * st.root.clientWidth).toFixed(1) + "px," + ((1 - lv3.y) / 2 * st.root.clientHeight).toFixed(1) + "px) translate(-50%,-100%)"; lordEl.children[1].firstChild.style.width = Math.max(0, lord.hp / lord.hpm * 100).toFixed(0) + "%"; } }

  // ---------- the Realm Arts (g3d/skills2.js): three ability buttons behind Cast, the price meter, pooled VFX ----------
  try {
    if (api.sk2) K2 = api.sk2.battle({ THREE, Lamp, still: () => !!(window.VHP2 && window.VHP2.still && window.VHP2.still()), strike: steel.userData, scene, camera, root: st.root, kit, hero, units, H: (x, z) => H(x, z), hurt, spark, giveOrder, addUnit, look: () => ownLook(rand() < 0.5 ? "inf" : "spear"), info, arrows,
      msg: (t, s) => st.msg(t, s), sfx: (n) => api.sfx && api.sfx(n), gfx: () => st.gfx, castBtn: btns.querySelector("[data-b=cast]"), isVoid, fac: info.fac, heroDown: () => heroDown, over: () => !!over, pause: (v) => { paused = v; if (v) inp.keys = {}; },
      canStand: (x, z, u) => !SG || SG.canStand(x, z, u) });
  } catch (e) { K2 = null; api.fail && api.fail(e); }
  function planTick(dt) { // the field from behind your line, everyone standing easy
    for (const u of units) { if (u.dead || u.gone) continue; u.t += dt; u.y = H(u.x, u.z); u.root.position.set(u.x, u.y, u.z); u.root.rotation.y = u.yaw; if (u.hs && u.hs.userData.mixer) horseAnim(u.hs, 0, dt, 0); animFigure(u.f, u.t, 0, 0, u.cls === "inf" && shapeOf(u.side, "inf") === "wall", dt); inSaddle(u, dt); }
    const A = anchor.p.inf, d = front("p"); heroSpot(); hero.root.position.set(hero.x, H(hero.x, hero.z), hero.z); followCam(camera, A.x * 0.5, H(A.x * 0.5, 0), 6 * d, d > 0 ? 0 : Math.PI, 0.66, 31, 0, dt); if (dl) dl.place(0, 0, 0); else { L.sun.position.set(SUNB[0], SUNB[1], SUNB[2]); L.sun.target.position.set(0, 0, 0); }; if (st.substeps > 1) begin(); }
  st.start((dt, time) => {
    if (K2) K2.pre();
    for (const k of sparks) if (k.s.visible) { k.t -= dt; k.s.scale.setScalar((k.big ? 1.2 : 0.5) + ((k.big ? 0.45 : 0.25) - k.t) * 3); k.s.material.opacity = k.t * 4; if (k.t <= 0) k.s.visible = false; }
    burst.userData.tick(dt); steel.userData.tick(dt); arc.userData.tick(dt, hero.x, hero.y, hero.z, hero.yaw); range.userData.tick(camera.position.x, camera.position.z);
    din *= Math.exp(-dt / 2.2); if (dinL && (dinT -= dt) <= 0) { dinT = 0.25; dinL.set("lp_battle", paused || over ? 0 : Math.min(0.3, din * 0.011)); dinL.set("lp_shout", paused || over ? 0 : Math.min(0.34, din * 0.013)); } // the roar of it, as loud as there are men at it
    { const S9 = window.VHSND; if (S9) { if (hero.sx9 !== undefined && !paused) { const d9 = Math.hypot(hero.x - hero.sx9, hero.z - hero.sz9); if (d9 < 2) S9.walk(d9, wx && wx.amt.snow > 0.45 ? "snow" : wx && wx.amt.wet > 0.6 ? "dirt" : "grass", { ride: !!hero.mounted, run: d9 > dt * 4.6 }); } hero.sx9 = hero.x; hero.sz9 = hero.z; } }
    if (dl) dl.tick(); if (wx) wx.tick(dt); fx.userData.tick(dt, hero.x, hero.z); sky.userData.tick(dt, camera.position.x, camera.position.z); if (band) band.userData.tick(camera.position.x, camera.position.z); flags.forEach((f, i) => { f.rotation.y = Math.sin(time * 2 + i) * 0.25; });
    if (paused) return;
    if (plan) { planT += dt; planTick(dt); return; }
    if (fan.classList.contains("on") && !over && st.substeps === 1) dt *= 0.25; // time runs slow while you think
    if (stopT > 0) { stopT -= dt; return; }
    if (slowT > 0) { slowT -= dt; dt *= 0.25 + 0.75 * Math.max(0, 1 - slowT / 0.9); }
    if (SG) SG.tick(dt * speedK, time);
    if (fleeAsk > 0) fleeAsk -= dt;
    const sdt = dt * speedK; t0 += sdt; if (heroShotCd > 0) heroShotCd -= dt;
    for (let i = pend.length - 1; i >= 0; i--) if (pend[i].t <= t0) { const p = pend.splice(i, 1)[0]; p.fn(); }

    // the hero
    if (!heroDown && !over && hero.climb) {
      yaw -= inp.turn * 0.006; inp.turn = 0; pitch = clamp(pitch + inp.pitch * 0.003, 0.12, 0.95); inp.pitch = 0; const k = inp.keys, fw = clamp((k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0) - (inp.stick.on ? inp.stick.y : 0), -1, 1), bl = inp.rmb || k.control || blockHeld; hero.block = bl;
      if (hero.climb.L && !inp.lookT9) yaw = angLerp(yaw, 0, 1 - Math.exp(-dt * 2)); SG.heroIn = { fwd: fw, run: k.shift || fw > 0.95, block: bl }; SG.climb(hero, dt); hero.mv = Math.abs(fw) > 0.1 || !hero.climb || !hero.climb.L ? 1 : 0; if (inp.click) { inp.click = 0; if (!st.coarse || inp.dev !== "touch") strike(); } if (hero.cd > 0) hero.cd -= 0; }
    else if (!heroDown && !over) {
      const k = inp.keys;
      dodgeCd = Math.max(0, dodgeCd - dt); if (lockU && (!fighting(lockU) || Math.hypot(lockU.x - hero.x, lockU.z - hero.z) > 30)) lockU = null; inp.lock = lockU ? { x: lockU.x - hero.x, z: lockU.z - hero.z } : null;
      yaw -= inp.turn * 0.006; inp.turn = 0; { const nf = lockU ? null : nearestFoe(hero, 6); yaw = inp.assist(dt, yaw, null, nf ? { x: nf.x - hero.x, z: nf.z - hero.z } : null); } pitch = clamp(pitch + inp.pitch * 0.003, 0.12, 0.95); inp.pitch = 0;
      if (k.arrowleft) yaw += dt * 2.4; if (k.arrowright) yaw -= dt * 2.4;
      const blocking = (inp.rmb || k.control || blockHeld) && !(K2 && K2.noBlock());
      const mv = moveIntent(inp, yaw), run = (k.shift || (st.coarse && mv.amt > 0.92)) && !blocking, sp = (dodgeT > 0 ? 9.5 : (blocking ? 1.8 : run ? 6.2 : 4.0) * mv.amt) * (K2 ? K2.speedMul() : 1);
      if (dodgeT > 0) { dodgeT -= dt; mv.x = dodgeV.x; mv.z = dodgeV.z; mv.amt = 1; hero.dodge = Math.sin(Math.PI * (1 - Math.max(0, dodgeT) / 0.3)); } else hero.dodge = 0;
      if (mv.amt > 0.05) { const nx = hero.x + mv.x * sp * dt, nz = hero.z + mv.z * sp * dt; if (SG) { SG.heroClimb(hero, mv); if (hero.onWall !== hero.wasOn) { hero.wasOn = hero.onWall; hero.downT = -0.6; } if (hero.onWall && Math.abs(mv.z) > 0.55 && Math.abs(mv.z) > Math.abs(mv.x)) { hero.downT = (hero.downT || 0) + dt; if (hero.downT > 0.3) { hero.downT = 0; SG.heroDown(hero, mv.z < 0 ? -1 : 1); } } else hero.downT = 0; if (hero.onWall && !hero.wallTip) { hero.wallTip = true; st.msg("On the wall. Push off either edge to climb down.", 3); } } if (!SG) { hero.x = nx; hero.z = nz; } else { const q = SG.slide(hero, nx, nz); if (q) { hero.x = q[0]; hero.z = q[1]; } } hero.mv = mv.amt * (run ? 1.6 : 1.2); if (hero.atk <= 0) hero.yaw = angLerp(hero.yaw, Math.atan2(mv.x, mv.z), 1 - Math.exp(-dt * 12)); }
      else { hero.mv = 0; if (blocking) hero.yaw = angLerp(hero.yaw, yaw + Math.PI, 1 - Math.exp(-dt * 10)); }
      if (inp.click) { inp.click = 0; if (!st.coarse || inp.dev !== "touch") { hero.yaw = yaw + Math.PI; strike(); } }
      hero.block = blocking;
      hero.x = clamp(hero.x, -75, 75); hero.z = clamp(hero.z, -75, 75);
    }
    if (hero.cd > 0) hero.cd -= dt;
    if (frameOK()) enemyThink(); warn();
    relayT -= sdt; if (relayT <= 0) { relayT = 1; for (const s of ["p", "e"]) for (const g of ["inf", "arch", "cav"]) { const o = order[s][g], A = anchor[s][g]; if (!A) continue; if (o === "follow" && s === "p") { const bx = -Math.sin(hero.yaw), bz = -Math.cos(hero.yaw); A.x = hero.x + bx * (g === "arch" ? 7 : g === "cav" ? 5 : 3.5) + (g === "cav" ? 5 : 0); A.z = hero.z + bz * (g === "arch" ? 7 : 3.5); A.yaw = hero.yaw; } if (o === "advance") { const c = enemyCentre(s), dx = c.x - A.x, dz = c.z - A.z, d = Math.hypot(dx, dz) || 1, stop = g === "arch" ? 26 : 7; if (d > stop) { const k9 = Math.min(3 * FORM[shapeOf(s, g)].sp, d - stop); A.x += dx / d * k9; A.z += dz / d * k9; } A.yaw = Math.atan2(dx, dz); } if (o === "flank") flankStep(s, g, A); if (o === "back") { const c = groupCentre(s, g); if (c && Math.hypot(c.x - A.x, c.z - A.z) < 3) { order[s][g] = "hold"; A.yaw = facingToEnemy(A); } } if (o === "hold" && s === "p" && shown[g] !== "hold" && A.yaw !== undefined) A.yaw = facingToEnemy(A); shock[s][g] = Math.max(0, shock[s][g] - 0.07); } layoutAll(); }

    // morale: each side weighs what is left against what it started with; frightened men run
    moraleT -= sdt;
    const pW = sideW("p", true), eW = sideW("e", true);
    if (moraleT <= 0) {
      moraleT = 0.5;
      sideM.p = clamp(0.25 + 0.75 * pW / p0w + 0.25 * (pW / p0w - eW / e0w) + (K2 ? K2.moraleAdd("p") : 0), K2 ? K2.moraleFloor() : 0, 1); sideM.e = clamp(0.25 + 0.75 * eW / e0w + 0.25 * (eW / e0w - pW / p0w) + (K2 ? K2.moraleAdd("e") : 0) - (LA.fell ? 0.12 : 0), 0, 1);
      for (const u of units) {
        if (!fighting(u) || u.hero || u.kael || u.lord || u.climb || u.k2echo || (K2 && K2.noRout(u))) continue;
        const M = sideM[u.side], near = u.side === "p" && Math.hypot(u.x - hero.x, u.z - hero.z) < 9 && !heroDown;
        let pr = (u.hp / u.hpm < 0.35 ? 0.12 : 0) + (M < 0.4 ? (0.4 - M) * 0.9 : 0) - (near ? 0.12 : 0) - (u.cls === "inf" && (walled(u.side) || shapeOf(u.side, "inf") === "square") ? 0.05 : 0) + Math.max(0, (shock[u.side][u.cls] || 0) - 0.3) * 0.45;
        if (pr > 0 && Math.random() < pr * 0.35) { u.rout = true; if (u.side === "e" && Math.random() < 0.3) spark(u.x, u.y + 2, u.z, 0xffffff); }
      }
    }
    // Kaelren's charge
    if (!vowDone && !over && kael && fighting(kael) && (pW / p0w < 0.62 || kael.hp < kael.hpm * 0.4)) { vowModal(); return; }

    // ---- every soldier ----
    for (const u of units) {
      if (u.hero) continue;
      u.t += sdt;
      if (u.dead) {
        u.ring.visible = false;
        // a man killed on a ladder falls to the foot of it
        if (SG && u.climb) { u.fallZ = u.climb.L ? 1.6 : 0; u.climb = null; }
        if (SG && !u.onWall && !u.hs) dropTo(u, sdt); if (u.hs && u.f.position.y > 0) { u.fv9 = (u.fv9 || 0) + 9 * sdt; u.f.position.y = Math.max(0, u.f.position.y - u.fv9 * sdt); u.f.position.x += sdt * 0.9 * (u.f.position.y > 0 ? 1 : 0); }
        if (u.f.userData.ch) { if (u.deadT === 0) { u.f.userData.ch.die(); u.deadT = 0.001; if (u.hs) horseDie(u.hs); } u.f.userData.ch.update(sdt, 0, 0, false); if (u.hs && u.hs.userData.mixer && u.deadT < 3) { u.deadT += sdt; u.hs.userData.mixer.update(sdt); } continue; }
        if (u.deadT < 1) { u.deadT += sdt * 2.2; u.root.rotation.x = -Math.PI / 2 * Math.min(1, u.deadT); } continue;
      }
      if (u.gone) continue;
      if (u.ride) { u.rideT -= sdt; u.z -= sdt * 9 * pDir; u.x += Math.sin(u.t * 2) * sdt * 2; u.mv = 1.6; if (u.rideT <= 0) { u.gone = true; u.root.visible = false; } u.root.position.set(u.x, H(u.x, u.z), u.z); u.root.rotation.y = pDir > 0 ? Math.PI : 0; if (u.hs && u.hs.userData.mixer) horseAnim(u.hs, 1.6, sdt, 0); animFigure(u.f, u.t, u.hs ? 0 : 1.6, 0, false, sdt); inSaddle(u, sdt); continue; }
      const k2s = K2 ? K2.slowK(u) : 1;
      if (u.cd > 0) u.cd -= sdt * k2s; if (u.atk > 0) u.atk = Math.max(0, u.atk - sdt * 2.4);
      // knocked back and staggered
      if (u.stag > 0) { if (SG && !u.onWall && !u.climb && !u.hs) dropTo(u, sdt); u.stag -= sdt; u.x += u.kx * sdt; u.z += u.kz * sdt; u.kx *= 0.9; u.kz *= 0.9; u.mv = 0; continue; }
      const sideRatio = u.side === "p" ? pW / p0w : eW / e0w;
      if (!u.rout && !u.kael && !u.k2echo && sideRatio < 0.3 && Math.random() < sdt * 0.6 && !(K2 && K2.noRout(u))) u.rout = true;
      if (u.decoy) { u.mv = 0; continue; }
      if (u.lord && u.hold > t0) { u.mv = 0; u.vx = u.vz = 0; continue; }
      // siege climbing (ladders) is handled by the siege layout
      if (u.climb) { SG.climb(u, sdt); u.root.position.set(u.x, u.y, u.z); u.root.rotation.y = u.yaw; animFigure(u.f, u.t, 1, 0, false, sdt); continue; }
      let tx = u.x, tz = u.z, want = false, sp = 3.2;
      const g = u.cls === "kael" ? "inf" : u.cls, ord = u.kael ? "kael" : u.k2echo ? "charge" : order[u.side][g];
      if (u.rout) {
        const c = enemyCentre(u.side), dx = u.x - c.x, dz = u.z - c.z, d = Math.hypot(dx, dz) || 1;
        tx = u.x + dx / d * 10; tz = u.z + dz / d * 10; want = true; sp = u.cls === "cav" ? 7 : 4.3;
        if (Math.abs(u.z) > 66 || Math.abs(u.x) > 66) { u.gone = true; u.root.visible = false; continue; }
      } else {
        u.retarget -= sdt;
        if (u.retarget <= 0 || !u.tgt || !fighting(u.tgt)) { u.tgt = nearestFoe(u); const fc = focus[u.side][u.cls]; if (fc && u.tgt && Math.hypot(u.tgt.x - u.x, u.tgt.z - u.z) > 2.6) { let b9 = null, d9 = 1e9; for (const o of units) if (o.side !== u.side && o.cls === fc && !o.lord && fighting(o)) { const d = (o.x - u.x) ** 2 + (o.z - u.z) ** 2; if (d < d9) { d9 = d; b9 = o; } } if (b9) u.tgt = b9; } u.retarget = 0.35 + Math.random() * 0.3; if (K2 && u.side === "e") { const dc = K2.decoyFor(u); if (dc) u.tgt = dc; } }
        const foe = u.tgt, fd = foe ? Math.hypot(foe.x - u.x, foe.z - u.z) : 1e9, dy = foe ? Math.abs((foe.y || 0) - (u.y || 0)) : 0;
        if (u.cls === "cav") { if (cavalry(u, foe, fd, ord, sdt)) continue; }
        // siege attackers head for a ladder or the breach before they can reach the wall's defenders
        if (SG && SG.route(u, foe, ord)) { tx = u.rx; tz = u.rz; want = true; sp = 3.4; }
        else {
          const engageR = ord === "charge" ? 1e9 : ord === "kael" ? 7 : ord === "advance" ? 5 : ord === "back" ? 1.4 : ord === "flank" ? 2.4 : u.cls === "arch" ? 3.2 : ord === "wall" ? 2.2 : u.cls === "inf" && !SG ? 4 : 3.2;
          const melee = foe && dy < 2.2 && (fd < engageR || (u.kael && Math.hypot(foe.x - hero.x, foe.z - hero.z) < 7)) && !(u.pinned && fd > 1.6);
          if (u.cls === "arch" && !melee && foe && fire[u.side] && ord !== "charge" && !(K2 && u.side === "e" && K2.silenced(u))) {
            // archers loose from their place when the enemy is in range, staggered into volleys
            u.shot -= sdt; { const P9 = u.f.userData.ch && u.f.userData.ch.pose; if (P9) P9.draw(fd < 52 && u.shot < 1.05 ? Math.max(0.02, Math.min(1, (1.05 - u.shot) / 0.6)) : 0); } if (fd < 52 && u.shot <= 0) { u.shot = 2.6 + Math.random() * 1.6; const P9 = u.f.userData.ch && u.f.userData.ch.pose; if (P9) P9.loose(); else u.atk = 1; const lead = Math.min(1.5, fd / 24); shoot(u, foe.x + (foe.vx || 0) * lead, foe.y || 0, foe.z + (foe.vz || 0) * lead, u.w * 0.75); u.yaw = Math.atan2(foe.x - u.x, foe.z - u.z); }
          }
          else if (u.cls === "arch" && u.f.userData.ch && u.f.userData.ch.pose) u.f.userData.ch.pose.draw(0);
          if (melee) {
            if (fd > u.reach) { tx = foe.x; tz = foe.z; want = true; sp = ord === "charge" ? 4.2 : 3.4; }
            else {
              u.yaw = angLerp(u.yaw, Math.atan2(foe.x - u.x, foe.z - u.z), 0.2);
              if (u.cd <= 0) { u.cd = 0.85 + Math.random() * 0.5; u.atk = 1; const ff = foe, uu = u; later(0.18, () => { if (fighting(uu) && alive(ff) && Math.hypot(ff.x - uu.x, ff.z - uu.z) < uu.reach + 0.6) { hurt(ff, uu.w * (0.8 + Math.random() * 0.4) * (uu.cls === "arch" ? 0.6 : 1) * (uu.spear && ff.cls === "cav" ? 1.8 : 1), uu); if (Math.random() < 0.35) spark((ff.x + uu.x) / 2, (ff.y || 0) + 1.2, (ff.z + uu.z) / 2); { const cd9 = Math.hypot(ff.x - camera.position.x, ff.z - camera.position.z); if (cd9 < 22) clash(ff, uu, 6, 0.8); if (!isVoid) din = Math.min(40, din + 1); if (!ff.hero && window.VHSND && st.substeps === 1) { if (isVoid) { if (cd9 < 16) api.sfx && api.sfx("thud"); } else { const m9 = camera.matrixWorld.elements; VHSND.melee(cd9, ((ff.x - camera.position.x) * m9[0] + (ff.z - camera.position.z) * m9[2]) / (cd9 + 3)); } } } } }); }
            }
          } else if (u.kael) { tx = hero.x - 2 * Math.cos(hero.yaw); tz = hero.z + 2 * Math.sin(hero.yaw); want = Math.hypot(tx - u.x, tz - u.z) > 1.5; sp = 4.4; }
          else if (ord === "charge" && foe) { tx = foe.x; tz = foe.z; want = true; sp = 4.2; }
          else { tx = u.sx; tz = u.sz; const d = Math.hypot(tx - u.x, tz - u.z); want = d > 0.35; const F9 = (FORM[shapeOf(u.side, g)] || FORM.line).sp; sp = u.cls === "cav" ? (d > 3 ? 7.6 : 3) : (d > 4 ? 4.2 : 2.8) * (ord === "back" ? Math.max(0.8, F9) : d > 9 ? Math.max(0.7, F9) : Math.max(0.55, F9)); if (!want) u.yaw = angLerp(u.yaw, u.slotYaw, 0.1); }
        }
      }
      if (want) {
        sp *= k2s;
        const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz) || 1, step = Math.min(d, sp * sdt);
        const nx = u.x + dx / d * step, nz = u.z + dz / d * step;
        const q = SG ? SG.slide(u, nx, nz) : [nx, nz];
        if (q) { u.vx = (q[0] - u.x) / Math.max(sdt, 1e-3); u.vz = (q[1] - u.z) / Math.max(sdt, 1e-3); u.x = q[0]; u.z = q[1]; } else { u.vx = u.vz = 0; }
        u.mv = sp > 3.6 ? 1.5 : 1;
        u.yaw = angLerp(u.yaw, Math.atan2(dx, dz), 0.15);
      } else { u.mv = Math.max(0, u.mv - sdt * 4); u.vx = u.vz = 0; }
    }
    // cavalry: charge home, burst through with impact and knockback, ride out, wheel, charge again
    function cavalry(u, foe, fd, ord, dt2) {
      if (!foe || ord !== "charge" && !(ord === "hold" && !SG && fd < 7 && (u.side === "e" || shown.cav !== "back"))) { u.cs = "form"; return false; }
      if (u.cs === "form") u.cs = "charge";
      let dirx, dirz;
      if (u.cs === "charge") {
        const dx = foe.x - u.x, dz = foe.z - u.z, d = Math.hypot(dx, dz) || 1; dirx = dx / d; dirz = dz / d;
        if (d < 1.6) {
          // impact: the target and anyone beside it are hit and thrown back; braced spears answer
          const sqr = foe.cls === "inf" && shapeOf(foe.side, "inf") === "square", braced = foe.spear && order[foe.side].inf !== "charge" && order[foe.side].inf !== "flank" && (sqr || frontal(foe, u, 1.0)) || sqr && !foe.spear && Math.random() < 0.5;
          if (braced) { hurt(u, foe.w * 2.6, foe); u.stag = 0.8; u.kx = -dirx * 3; u.kz = -dirz * 3; spark(u.x, 1.6, u.z, 0xffffff, true); u.cs = "wheel"; u.csT = 2.5; return true; }
          for (const o of units) { if (o.side === u.side || !fighting(o)) continue; const od = Math.hypot(o.x - foe.x, o.z - foe.z); if (od > 1.7) continue; hurt(o, u.w * (o === foe ? 2.2 : 1.1), u, "cav"); if (!o.hero) { o.kx = dirx * 6; o.kz = dirz * 6; o.stag = 0.7; } else { hero.x += dirx * 1.2; hero.z += dirz * 1.2; } }
          spark(foe.x, 1.2, foe.z, 0xffe0b0, true); api.sfx && api.sfx(isVoid ? "hit" : "block"); u.atk = 1;
          u.cs = "through"; u.csT = 1.1; u.dx = dirx; u.dz = dirz;
        }
      } else if (u.cs === "through") { dirx = u.dx; dirz = u.dz; u.csT -= dt2; if (u.csT <= 0) { u.cs = "wheel"; u.csT = 2.2; } }
      else { // wheel: ride out wide and come round
        u.csT -= dt2; const a = Math.atan2(u.dx || 0, u.dz || 1) + 1.6; dirx = Math.sin(a); dirz = Math.cos(a); if (u.csT <= 0) u.cs = "charge";
      }
      const spd = u.cs === "charge" ? 9 : 7.5, nx = u.x + dirx * spd * dt2, nz = u.z + dirz * spd * dt2;
      if (!SG || SG.canStand(nx, nz, u)) { u.vx = dirx * spd; u.vz = dirz * spd; u.x = clamp(nx, -70, 70); u.z = clamp(nz, -70, 70); } else { u.cs = "wheel"; u.csT = 1.5; u.dx = -dirx; u.dz = -dirz; }
      u.mv = 1.6; u.yaw = angLerp(u.yaw, Math.atan2(dirx, dirz), 0.2);
      return true;
    }
    // keep bodies apart (spatial hash keeps it cheap with 140 men)
    sepGrid();
    // arrows: fly, fall, hit, stick
    flying = 0;
    for (const a of arrows) {
      if (a.stuck > 0) { a.stuck -= sdt; if (a.stuck <= 0) a.m.visible = false; continue; }
      if (!a.on) continue; flying++;
      a.vy -= G * sdt; a.x += a.vx * sdt; a.y += a.vy * sdt; a.z += a.vz * sdt; a.life -= sdt;
      a.m.position.set(a.x, a.y, a.z); a.m.rotation.y = Math.atan2(a.vx, a.vz); a.m.rotation.x = -Math.atan2(a.vy, Math.hypot(a.vx, a.vz));
      const gy = H(a.x, a.z);
      if (a.vy < 0 && a.y < gy + 2.1) {
        let hit = null;
        for (const o of units) { if (o.side === a.side || !fighting(o)) continue; if (a.y < (o.y || 0) || a.y > (o.y || 0) + 2.1) continue; const dx = o.x - a.x, dz = o.z - a.z; if (dx * dx + dz * dz < (o.cls === "cav" ? 0.8 : 0.36)) { hit = o; break; } }
        if (hit) { hurt(hit, a.w * (0.7 + Math.random() * 0.5), a.from, "arrow"); if (a.from === hero && window.__prac) window.__prac("bow", hit.dead ? 4 : 1.8); a.on = false; a.stuck = 0.01; a.m.visible = false; continue; }
      }
      if ((SG && SG.blocks(a)) || a.y <= gy + 0.05 || a.life <= 0) { a.on = false; a.stuck = 3.5; a.y = Math.max(a.y, gy + 0.1); a.m.position.y = a.y; }
    }
    // pose everyone
    const cpx = camera.position.x, cpz = camera.position.z;
    for (const u of units) {
      if (u.dead || u.gone || u.ride || u.hero) continue;
      if (!u.climb) u.y = SG ? SG.yAt(u.x, u.z, u) : H(u.x, u.z);
      u.root.position.set(u.x, u.y, u.z); u.root.rotation.y = u.yaw;
      const cd = Math.hypot(u.x - cpx, u.z - cpz), skip = cd > 50 ? 4 : cd > 28 ? 2 : 0;
      if (u.hs) { if (u.hs.userData.mixer) horseAnim(u.hs, u.mv, sdt, skip); else { const sw = Math.sin(u.t * (u.mv > 1.2 ? 13 : 7)) * Math.min(1, u.mv) * 0.7, L4 = u.hs.userData.legs; L4[0].rotation.x = sw; L4[3].rotation.x = sw; L4[1].rotation.x = -sw; L4[2].rotation.x = -sw; } animFigure(u.f, u.t, 0, u.atk, false, sdt, skip); inSaddle(u, sdt); }
      else animFigure(u.f, u.t, u.mv, u.atk, u.cls === "inf" && u.mv < 0.8 && (walled(u.side) || shapeOf(u.side, "inf") === "square"), sdt, skip);
    }
    if (SG && SG.useLabel) { const ul = heroDown ? "" : SG.useLabel(hero), ub = btns.querySelector(".b3-use"); if (ub._l !== ul) { ub._l = ul; ub.textContent = ul; ub.hidden = !ul; } }
    if (!heroDown && SG && !hero.climb) hero.y = SG.yAt(hero.x, hero.z, hero); else if (!heroDown && !SG) hero.y = H(hero.x, hero.z);
    hero.root.position.set(hero.x, hero.y, hero.z); hero.root.rotation.y = hero.yaw; hero.root.rotation.order = "YXZ"; hero.root.rotation.x = (hero.dodge || 0) * 0.55 + (hero.climb && hero.climb.L ? 0.18 : 0);
    if (hero.atk > 0) hero.atk = Math.max(0, hero.atk - dt * 3);
    hero.t += dt; if (!heroDown) { animFigure(hero.f, hero.t, hero.mv, hero.atk, hero.block, dt); arc.userData.trace(hero.f); }
    else if (hero.f.userData.ch) { if (hero.deadT === 0) { hero.f.userData.ch.die(); hero.deadT = 0.001; } hero.f.userData.ch.update(dt, 0, 0, false); }

    // the outcome (a siege also ends when the gate is broken or the wall is taken and held)
    if (!over) {
      const pf = pW / p0w, ef = eW / e0w;
      if (SG) { const r = SG.outcome(units, defendP); if (r) finish(r); }
      if (!over) { if (ef < 0.2 || eW <= e0w * 0.03) finish("win"); else if (pf < 0.2 || pW <= p0w * 0.03) finish("lose"); else if (t0 > (siegeOn ? 600 : 300)) finish(pf / Math.max(0.01, ef) >= 1 ? (siegeOn && !defendP ? "lose" : "win") : "lose"); }
    } else { overT += dt; if (overT > 2.2) report(); }
    if (over === "win") for (const u of units) if (u.side === "e" && fighting(u)) u.rout = true;
    if (over === "lose") for (const u of units) if (u.side === "p" && fighting(u) && !u.hero) u.rout = true;
    elP.style.width = Math.round(100 * clamp(pW / p0w, 0, 1)) + "%"; elE.style.width = Math.round(100 * clamp(eW / e0w, 0, 1)) + "%";
    vit.set(hero.hp, hero.hpm, dt, (el) => { vitV.set(hero.x, (hero.y || 0) + 2.35, hero.z).project(camera); if (vitV.z > 1 || Math.abs(vitV.x) > 1 || Math.abs(vitV.y) > 1) return false; el.style.transform = "translate(" + ((vitV.x * 0.5 + 0.5) * st.root.clientWidth).toFixed(1) + "px," + ((-vitV.y * 0.5 + 0.5) * st.root.clientHeight).toFixed(1) + "px)"; return true; }); if (elK && kael) elK.style.width = Math.round(100 * clamp(kael.dead ? 0 : kael.hp / kael.hpm, 0, 1)) + "%";
    if (st.frames % 15 === 0) { const c = (s, g) => units.filter((u) => u.side === s && u.cls === g && fighting(u) && !u.lord).length, md = (s, g) => { const v = sideM[s] - shock[s][g] * 0.7; return v > 0.62 ? "" : v > 0.38 ? " · <i>shaken</i>" : " · <i class=\"x\">breaking</i>"; }, ln = (g, n) => (c("p", g) ? "<b>" + n + "</b> " + c("p", g) + " " + FORM[shapeOf("p", g)].n.toLowerCase() + " · " + ORD[shown[g]].toLowerCase().replace("!", "") + (g === "arch" && !fire.p ? " · not shooting" : "") + md("p", g) + "<br>" : "");
      grpEl.innerHTML = ln("inf", "Foot") + ln("arch", "Bows") + ln("cav", "Horse") + "<b>Theirs</b> " + ["inf", "arch", "cav"].filter((g) => c("e", g)).map((g) => c("e", g) + " " + { inf: "foot", arch: "bows", cav: "horse" }[g]).join(", ") + (sideM.e - shock.e.inf * 0.7 > 0.62 ? "" : sideM.e - shock.e.inf * 0.7 > 0.38 ? " · <i>shaken</i>" : " · <i class=\"x\">breaking</i>"); }
    kickTick(dt); if (ring) ring.userData.tick(hero.x, hero.z); if (life) life.tick(dt, hero.x, hero.z, 0);
    if (shk.r || shk.n) { camera.rotateZ(-shk.r); camera.rotateX(-shk.n); shk.r = shk.n = 0; }
    if (shk.x || shk.y) { camera.position.x -= shk.x; camera.position.y -= shk.y; shk.x = shk.y = 0; }
    // camera: over the shoulder, or a slow look over the field once you are down
    if (!heroDown) followCam(camera, hero.x, hero.y, hero.z, yaw, pitch, 8 * st.distK, 0.7, dt);
    else { let cx = 0, cz = 0, n = 0; for (const u of units) if (fighting(u)) { cx += u.x; cz += u.z; n++; } if (n) { cx /= n; cz /= n; } yaw += dt * 0.15; followCam(camera, cx, H(cx, cz), cz, yaw, 0.6, 24, 0, dt); }
    if (dl) dl.place(hero.x, 0, hero.z); else { L.sun.position.set(hero.x + SUNB[0], SUNB[1], hero.z + SUNB[2]); L.sun.target.position.set(hero.x, 0, hero.z); }
    if (shk.t > 0) { shk.t -= dt; const q = shk.T - shk.t, k = shk.a * Math.exp(-3.2 * q / shk.T) * Math.max(0, shk.t / shk.T); shk.x = k * 0.5 * Math.sin(q * 104); shk.y = -k * 0.9 * Math.cos(q * 82); camera.position.x += shk.x; camera.position.y += shk.y; shk.r = k * 0.11 * Math.sin(q * 73 + 0.9); shk.n = k * 0.07 * Math.cos(q * 82); camera.rotateX(shk.n); camera.rotateZ(shk.r); }
    if (K2 && !paused) K2.tick(dt); if (!paused) lordTick(dt * speedK, dt);
  });
  function frameOK() { return true; }
  // spatial hash separation
  const cell = 1.6, grid = new Map();
  function sepGrid() {
    grid.clear();
    for (const u of units) { if (!alive(u) || u.climb) continue; const k = Math.floor(u.x / cell) + "," + Math.floor(u.z / cell); let a = grid.get(k); if (!a) { a = []; grid.set(k, a); } a.push(u); }
    for (const u of units) {
      if (!alive(u) || u.climb) continue; const cx = Math.floor(u.x / cell), cz = Math.floor(u.z / cell);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = grid.get((cx + i) + "," + (cz + j)); if (!a) continue; for (const o of a) { if (o === u || o.id < u.id) continue; const r = (u.cls === "cav" || o.cls === "cav") ? 1.25 : 0.82, dx = o.x - u.x, dz = o.z - u.z, d2 = dx * dx + dz * dz; if (d2 >= r * r || d2 < 1e-6 || Math.abs((o.y || 0) - (u.y || 0)) > 1.5) continue; const mu = u.hero ? 0 : 1, mo = o.hero ? 0 : 1; if (!mu && !mo) continue; const d = Math.sqrt(d2), push = (r - d) / (mu + mo), nx = dx / d, nz = dz / d; u.x -= nx * push * mu; u.z -= nz * push * mu; o.x += nx * push * mo; o.z += nz * push * mo; } }
    }
  }
  if (SG && defendP) { hero.onWall = true; hero.x = 4; hero.z = SG.wallZ; hero.y = SG.yAt(hero.x, hero.z, hero); if (kael) { kael.onWall = true; kael.x = 6; kael.z = SG.wallZ; } }
  units.forEach((u, i) => { u.id = i; u.vx = 0; u.vz = 0; if (u.onWallSlot && SG) { u.onWall = true; u.y = SG.yAt(u.x, u.z, u); u.root.position.y = u.y; } });
  if (SG) {
    SG.units = units; SG.hurt = hurt; SG.spark = spark; SG.shoot = shoot; SG.later = later; SG.shake = (a) => shake(a); SG.msg = (t, s) => st.msg(t, s); SG.sfx = (n) => api.sfx && api.sfx(n);
    SG.onHit = () => { spark(0, 1.8, SG.wallZ + 2.2, 0xffd8a0, true); api.sfx && api.sfx("hit"); if (Math.random() < 0.4) st.msg("The ram strikes the gate.", 1.2); };
    SG.onBreach = () => { st.msg("The gate breaks!", 2.6); api.sfx && api.sfx("horn"); spark(0, 2.5, SG.wallZ, 0xffffff, true); };
  }
  return {
    H, sides: () => sides(), force: (id) => { forceP = id; }, begin: () => begin(), planning: () => plan, form: giveForm, tac: () => ({ now: now && { id: now.id, form: now.inf.form, v: +now.v.toFixed(2), n: now.n }, o: Object.assign({}, order.e), f: Object.assign({}, form.e), pf: Object.assign({}, form.p), po: Object.assign({}, order.p), shock, hills: HILLS }),
    stop: () => finish("flee"), fast(n) { st.substeps = Math.max(1, n | 0); }, hero, scene: st, info, units, order: giveOrder, siege: SG,
    state: () => ({ over, t: t0, order: order.p.inf, orders: Object.assign({}, order.p), fire: fire.p, pW: sideW("p", true) / p0w, eW: sideW("e", true) / e0w, heroDown, NP: units.filter((u) => u.side === "p" && !u.hero && !u.kael).length, NE,
      groups: { inf: units.filter((u) => u.side === "p" && u.cls === "inf").length, arch: units.filter((u) => u.side === "p" && u.cls === "arch").length, cav: units.filter((u) => u.side === "p" && u.cls === "cav").length, earch: units.filter((u) => u.side === "e" && u.cls === "arch").length, ecav: units.filter((u) => u.side === "e" && u.cls === "cav").length },
      arrows: flying, routed: units.filter((u) => u.rout && !u.gone).length + units.filter((u) => u.gone && !u.ride).length, morale: Object.assign({}, sideM), kael: !!kael, kdead,
      siege: SG ? SG.state() : null, k2: K2 ? K2.state() : null }),
    _finish: finish, k2: () => K2, lord: () => (lord ? { hp: lord.hp / lord.hpm, dead: lord.dead, rout: lord.rout, x: lord.x, z: lord.z, art: LA.last && LA.last[0], tree: LD.tree, name: LD.name, cast: (i) => { LA.last = LD.arts.filter((_, j) => j !== i)[0]; const A9 = LD.arts; LD.arts = [A9[i], A9[i], A9[i]]; const r = lordCast(); LD.arts = A9; return r; } } : null)
  };
}
