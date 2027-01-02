// Lamps: fires, torches and lanterns that ask for light instead of being lights.
// three.js builds its shaders for an exact number of lights, so when a camp or a street torch came or went, every material in
// view was compiled again at once: a freeze of a second or more on a phone (John, 28 Dec). A Lamp is only a place and a colour.
// Each scene keeps a fixed set of real lights and lends them to the lamps that matter most, fading them across.
import * as THREE from "./three.module.min.js";

const ALL = new Set();
// a place is closing: let go of every lamp in it now, or each lamp keeps its whole world in memory
export function dropLamps(scene) { for (const l of ALL) { let o = l; while (o.parent) o = o.parent; if (o === scene || o === l) ALL.delete(l); } }
export class Lamp extends THREE.Object3D {
  constructor(color, intensity, distance, decay) { super(); this.color = new THREE.Color(color); this.intensity = intensity === undefined ? 1 : intensity; this.distance = distance || 0; this.decay = decay === undefined ? 2 : decay; this.miss = 0; ALL.add(this); }
}
export function lampPool(scene, max) {
  const P = new THREE.Vector3(), F = new THREE.Vector3(), slots = [];
  // the lamps that hang in this scene and can be seen; ones left behind in a dropped group are forgotten after a while
  const mine = () => { const out = []; for (const l of ALL) { let o = l, vis = true; while (o.parent) { if (!o.visible) vis = false; o = o.parent; } if (o !== scene) { if (++l.miss > 240) ALL.delete(l); continue; } l.miss = 0; if (vis && l.intensity > 0) out.push(l); } return out; };
  const n = max || Math.min(6, mine().length);
  for (let i = 0; i < n; i++) { const q = new THREE.PointLight(0xffffff, 0, 10, 2); q.userData.hillBaked = 1; scene.add(q); slots.push({ q, l: null, k: 0 }); }
  return { size: n, tick(camera, dt) {
    if (!n) return; camera.getWorldDirection(F).multiplyScalar(6).add(camera.position); const L = mine();
    for (const l of L) { l.updateWorldMatrix(true, false); P.setFromMatrixPosition(l.matrixWorld); l.px = P.x; l.py = P.y; l.pz = P.z; const d = P.distanceTo(F); l.sc = l.intensity / (1 + d * d * 0.02) * (l.distance && d > l.distance + 45 ? 0.01 : 1) * (l.held ? 1.35 : 1); l.held = 0; }
    L.sort((a, b) => (b.now ? 1e6 : 0) + b.sc - (a.now ? 1e6 : 0) - a.sc);
    // a spell's flash can't wait for a torch to fade out: it takes the dimmest slot at once
    for (const l of L) if (l.now) { l.now = 0; let s = slots.find((q) => q.l === l); if (!s) { s = slots.reduce((a, b) => ((b.l ? b.l.sc || 0 : -1) < (a.l ? a.l.sc || 0 : -1) ? b : a)); s.l = l; } s.k = 1; }
    const want = new Set(L.slice(0, n)), first = slots.every((s) => !s.l);
    for (const s of slots) if (s.l && want.has(s.l)) { want.delete(s.l); s.keep = 1; } else s.keep = 0;
    const next = [...want];
    for (const s of slots) {
      if (!s.keep) { s.k = first ? 0 : Math.max(0, s.k - dt * 5); if (s.k <= 0) { s.l = next.shift() || null; if (s.l && first) s.k = 1; } } else s.k = Math.min(1, s.k + dt * 4);
      const l = s.l, q = s.q; if (!l) { q.intensity = 0; continue; } l.held = 1; if (l.px !== undefined) q.position.set(l.px, l.py, l.pz); q.color.copy(l.color); q.distance = l.distance; q.decay = l.decay; q.intensity = l.intensity * s.k;
    }
  } };
}
