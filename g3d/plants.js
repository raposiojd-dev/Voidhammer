// Undergrowth cut from photographed plants (Poly Haven, CC0): ferns, nettles, flowering spikes, willow shrubs, seeding grass and grass clumps
// (John, 2 Jan: "add in more plants and boulders"). Each is a handful of cards, bent and turned so they never read as a flat cut-out.
import * as THREE from "./three.module.min.js";
// where each one sits on the sheet: x, y, w, h of the 512 px square in the bottom right of the leaf sheet
const S = { shrub: [0, 0, 256, 256], nettle: [256, 0, 128, 256], spike: [384, 0, 128, 256], frond: [0, 256, 80, 256], tall: [80, 256, 112, 256], clump: [192, 256, 256, 128], tuft: [192, 384, 256, 128] };
export const UNDER = { // what grows under the trees of each Realm, how big, and what its light and soil do to the colour
  ember: { k: ["shrub", "tall", "tuft"], t: [0xd8785a, 0xd09a5a, 0xc07848] }, stone: { k: ["ferns", "clump", "nettle"], t: [0xe4ead8, 0xe0e4d0, 0xdce6d0] }, storm: { k: ["tall", "clump", "ferns"], t: [0xd8e4d0, 0xc8dcd0, 0xc8dcd0] },
  light: { k: ["spike", "tall", "clump"], t: [0xfff0c0, 0xffe8a8, 0xfff0b8] }, frost: { k: ["shrub"], t: [0xf0f4ff] }, spirit: { k: ["ferns", "spike", "clump"], t: [0xa8d0d0, 0xc8d4f0, 0xa8ccc8] },
  shadow: { k: ["ferns", "shrub"], t: [0x8f86b8, 0xa090b8] }, metal: { k: ["shrub", "tall"], t: [0xb89a80, 0xc0a480] }, march: { k: ["ferns", "nettle", "spike", "clump", "tall"], t: [0xffffff, 0xffffff, 0xffffff, 0xf4f8e0, 0xf8f4d8] } };
export function plantSheet(x, done) { // paint them on once the picture arrives
  const im = new Image(); im.onload = () => { x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(512, 512, 512, 512); x.drawImage(im, 512, 512, 512, 512); x.restore(); done(); }; im.src = new URL("./assets/models/plants.webp", import.meta.url).href; }
const G = {};
export function plant(kind) {
  if (G[kind]) return G[kind]; const pos = [], nor = [], col = [], uv = [], role = [], idx = []; let q = 77; for (const c of kind) q = (q * 31 + c.charCodeAt(0)) >>> 0; const r = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; };
  // a card of n steps up from the ground, leaning out and drooping as it goes
  const strip = (s, px, pz, a, h, lean, droop, n, off) => { const [X, Y, W, H] = S[s], u0 = 0.5 + (X + 1.5) / 1024, u1 = 0.5 + (X + W - 1.5) / 1024, v0 = 0.5 - (Y + H - 1) / 1024, v1 = 0.5 - (Y + 1.5) / 1024, w = h * W / H / 2, ca = Math.cos(a), sa = Math.sin(a), b = pos.length / 3; let y = 0, o = off || 0, an = lean;
    for (let i = 0; i <= n; i++) { const t = i / n; for (const k of [-1, 1]) { pos.push(px + sa * o + ca * w * k, y - 0.02, pz + ca * o - sa * w * k); const nx = sa * 0.45 + ca * k * 0.25, nz = ca * 0.45 - sa * k * 0.25, L = Math.hypot(nx, 0.85, nz); nor.push(nx / L, 0.85 / L, nz / L); const sh = 0.62 + 0.5 * Math.min(1, t * 1.4); col.push(sh, sh, sh); uv.push(k < 0 ? u0 : u1, v0 + (v1 - v0) * t); role.push(6); } y += Math.cos(an) * h / n; o += Math.sin(an) * h / n; an += droop / n; if (i < n) { const c = b + i * 2; idx.push(c, c + 1, c + 3, c, c + 3, c + 2); } } };
  if (kind === "ferns") for (let i = 0; i < 9; i++) strip("frond", 0, 0, i * 0.698 + r() * 0.35, 0.95 + r() * 0.35, 0.35 + r() * 0.35, 1.25 + r() * 0.35, 4, 0.03);
  else if (kind === "shrub" || kind === "clump" || kind === "tuft") { const h = kind === "shrub" ? 1.15 : 0.44; for (let i = 0; i < 3; i++) strip(kind, 0, 0, i * 1.047 + r() * 0.3, h * (0.9 + r() * 0.2), 0.08, 0.16, kind === "shrub" ? 2 : 1, 0); if (kind !== "shrub") for (let i = 0; i < 3; i++) strip(kind === "clump" ? "tuft" : "clump", (r() - 0.5) * 0.6, (r() - 0.5) * 0.6, r() * 6.28, 0.34 + r() * 0.1, 0.1, 0.2, 1, 0); }
  else for (let i = 0; i < 5; i++) { const a = r() * 6.28, d = i ? 0.14 + r() * 0.24 : 0, h = (kind === "tall" ? 1.15 : 0.85) * (0.7 + r() * 0.45); for (const k of [0, 1.57]) strip(kind, Math.sin(a) * d, Math.cos(a) * d, a + k, h, 0.05 + d * 0.35, 0.16, 2, 0); }
  const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F("position", pos, 3); F("normal", nor, 3); F("color", col, 3); F("uv", uv, 2); g.setAttribute("_role", new THREE.Uint8BufferAttribute(role, 1)); g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox(); g.userData = { info: { kind: "plant" } }; return (G[kind] = g);
}
