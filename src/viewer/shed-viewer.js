/*!
 * ShedViewer v0.5 (placeholder geometry)
 * Parametric shed configurator scene built on three.js (MIT).
 * Environment HDRIs: Poly Haven via @pmndrs/assets (CC0).
 *
 * Every swappable part is generated from the catalogs below. To use real
 * components later, replace the builder for that part (e.g. buildOpening)
 * with a loaded model positioned at the same opening.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import hdrDay from '@pmndrs/assets/hdri/park.exr.js';
import hdrDusk from '@pmndrs/assets/hdri/sunset.exr.js';
import hdrNight from '@pmndrs/assets/hdri/night.exr.js';
import hdrStudio from '@pmndrs/assets/hdri/studio.exr.js';

const IN = 0.0254;
const FT = 0.3048;
const OC = 16 * IN;      // framing spacing
const S = 1.5 * IN;      // lumber thickness
const deg = THREE.MathUtils.degToRad;

/* ---------------- assemblies (metres) ---------------- */

// wall, interior to exterior
const WL = { drywall: 0.625 * IN, vb: 0.003, studs: 5.5 * IN, sheath: 2 * IN, air: 1 * IN, clad: 0.75 * IN };
const T = WL.drywall + WL.vb + WL.studs + WL.sheath + WL.air + WL.clad;
const CT = 0.03; // visible cladding skin in the assembled model

// floor, top to bottom
const FL = { sub: 0.75 * IN, joist: 7.25 * IN, under: 0.5 * IN };
const FLOOR_T = FL.sub + FL.joist + FL.under;
const BEAM = { w: 3 * IN, h: 7.25 * IN };
const CAP_TOP = 0.12;
const FLOOR = CAP_TOP + BEAM.h + FLOOR_T; // top of subfloor above grade
const PILE = { r: 1.4375 * IN, depth: 2.45 };
const DECK_D = 1.25;
const CUT = 4 * FT; // plan cut height above finished floor

// roof, interior to exterior
const RF = { drywall: 0.625 * IN, vb: 0.003, rafter: 7.25 * IN, sheath: 0.625 * IN, strap: 0.75 * IN, metal: 1 * IN };
const TH = RF.drywall + RF.vb + RF.rafter + RF.sheath + RF.strap + RF.metal;

/* ---------------- catalogs ---------------- */

export const SIZES = {
  s: { wFt: 10, dFt: 8 },
  m: { wFt: 10, dFt: 10 },
  l: { wFt: 12, dFt: 10 },
};

const FINISH = {
  carbon: '#1d1d1d', bone: '#e4dfd3', concrete: '#9a978f',
  cedar: '#a8683f', oxide: '#7a3920', moss: '#4b5541',
};

const TRIM = {
  black: { c: '#151515', m: 0.3, r: 0.48, name: 'Black' },
  aluminium: { c: '#b4b6b9', m: 0.85, r: 0.3, name: 'Aluminium' },
  bronze: { c: '#5b4330', m: 0.7, r: 0.36, name: 'Bronze' },
};

const CLAD = {
  vboard: { m: 0.0, r: 0.82, bump: 2.2, name: 'Board and batten' },
  hlap: { m: 0.0, r: 0.8, bump: 2.0, name: 'Lap siding' },
  seam: { m: 0.5, r: 0.36, bump: 1.4, name: 'Standing seam steel' },
  panel: { m: 0.0, r: 0.9, bump: 0.9, name: 'Fibre cement panel' },
};

const MODES = {
  day: {
    hemi: 0.3, hemiSky: '#ffffff', hemiGround: '#b5afa3',
    sun: 2.4, sunColor: '#fff3e2', sunPos: [5.5, 9, 7],
    env: 0.9, glassEnv: 1.1, interior: 0, glassEm: 0, sconce: 0, pot: 0, shadow: 0.28,
    exposure: 1.0, glow: 0,
  },
  dusk: {
    hemi: 0.22, hemiSky: '#ffd9bd', hemiGround: '#6b5547',
    sun: 1.7, sunColor: '#ff9d5c', sunPos: [-7, 3.8, 6],
    env: 0.45, glassEnv: 0.9, interior: 5, glassEm: 0.35, sconce: 9, pot: 7, shadow: 0.34,
    exposure: 1.05, glow: 0.45,
  },
  night: {
    hemi: 0.18, hemiSky: '#56709c', hemiGround: '#101218',
    sun: 0.4, sunColor: '#a9bcff', sunPos: [-4, 8, -6],
    env: 1.4, glassEnv: 0.7, interior: 9, glassEm: 1.0, sconce: 14, pot: 12, shadow: 0.3,
    exposure: 1.15, glow: 1.0,
  },
};

const VIEWS = {
  hero: { az: 38, el: 14 },
  front: { az: 0, el: 5 },
  side: { az: 90, el: 5 },
  rear: { az: 180, el: 5 },
  top: { az: 0, el: 89.5 },
};

const WALL_NAMES = { front: 'Front wall', rear: 'Rear wall', left: 'Left wall', right: 'Right wall' };

/* ---------------- geometry rules ---------------- */

function dims(size) {
  const s = SIZES[size] || SIZES.m;
  return { W: s.wFt * FT, D: s.dFt * FT, wFt: s.wFt, dFt: s.dFt };
}

function roofGeom(type, W, D) {
  const R = { type, slabs: [], ridge: null, th: TH };
  const th = TH;
  if (type !== 'skillion' && type !== 'gable') {
    const H = 2.6, os = 0.05, ob = 0.05, of = 0.5;
    R.front = of;
    R.top = () => H;
    R.slabs.push({ size: [W + 2 * os, th, D + ob + of], pos: [0, FLOOR + H + th / 2, (of - ob) / 2], rot: [0, 0, 0], main: true });
  } else if (type === 'skillion') {
    const hb = 2.35, hf = 3.05, os = 0.12, ob = 0.15, of = 0.55;
    R.front = of;
    const k = (hf - hb) / D, a = Math.atan(k);
    R.top = (x, z) => hb + k * (z + D / 2);
    const z0 = -D / 2 - ob, z1 = D / 2 + of;
    const y0 = FLOOR + R.top(0, z0), y1 = FLOOR + R.top(0, z1);
    const L = Math.hypot(z1 - z0, y1 - y0);
    const ny = Math.cos(a), nz = -Math.sin(a);
    R.slabs.push({ size: [W + 2 * os, th, L], pos: [0, (y0 + y1) / 2 + ny * th / 2, (z0 + z1) / 2 + nz * th / 2], rot: [-a, 0, 0], main: true });
  } else if (type === 'gable') {
    const eave = 2.3, p = deg(32), o = 0.28, oz = 0.3, ozb = 0.18;
    R.front = oz;
    const t = Math.tan(p);
    R.top = (x) => eave + (W / 2 - Math.abs(x)) * t;
    const ridgeY = FLOOR + eave + (W / 2) * t;
    const ext = th * t; // lengthen each slab so the top faces meet at the ridge
    const L = (W / 2 + o) / Math.cos(p) + ext;
    for (const s of [1, -1]) {
      const x1 = s * (W / 2 + o), y1 = ridgeY - (W / 2 + o) * t;
      const nx = s * Math.sin(p), ny = Math.cos(p);
      const cx = x1 / 2 + nx * th / 2 - s * Math.cos(p) * ext / 2, cy = (ridgeY + y1) / 2 + ny * th / 2 + Math.sin(p) * ext / 2;
      R.slabs.push({ size: [L, th, D + oz + ozb], pos: [cx, cy, (oz - ozb) / 2], rot: [0, 0, -s * p], main: s === 1 });
    }
    R.ridge = { size: [0.16, 0.05, D + oz + ozb + 0.002], pos: [0, ridgeY + th / Math.cos(p) - 0.012, (oz - ozb) / 2] };
  }
  let peak = 0;
  const v = new THREE.Vector3(), e = new THREE.Euler();
  for (const sl of R.slabs) {
    e.set(sl.rot[0], sl.rot[1], sl.rot[2]);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      v.set(sx * sl.size[0] / 2, sy * sl.size[1] / 2, sz * sl.size[2] / 2).applyEuler(e);
      peak = Math.max(peak, v.y + sl.pos[1]);
    }
  }
  if (R.ridge) peak = Math.max(peak, R.ridge.pos[1] + R.ridge.size[1] / 2);
  R.peak = peak;
  return R;
}

/** Walls that get the picture or round window. Front only works beside the offset solid door. */
export function winWalls(cfg) {
  const raw = Array.isArray(cfg.winWalls) ? cfg.winWalls : [cfg.winWall || 'right'];
  const order = ['front', 'right', 'rear', 'left'];
  const list = order.filter((w) => raw.includes(w) && !(w === 'front' && cfg.door !== 'solid'));
  return list.length ? list : ['right'];
}

/** Openings by wall, in wall-local coords (u along wall, y above floor). */
function openings(cfg, W, D) {
  const list = [];
  const door = cfg.door || 'french';
  let dw = 1.5, dh = 2.05, du = 0;
  if (door === 'solid') { dw = 0.95; dh = 2.1; du = -W / 2 + 0.5 + dw / 2; }
  if (door === 'slider') { dw = Math.min(2.4, W - 0.8); dh = 2.2; du = 0; }
  if (door === 'rollup') { dw = 2.0; dh = 2.0; du = 0; }
  list.push({ wall: 'front', kind: 'door-' + door, u: du, y: 0, w: dw, h: dh });

  const win = cfg.win || 'none';
  const sideLen = D - 2 * T;
  let frontWin = false;
  if (win === 'clerestory') {
    if (cfg.roof === 'skillion') {
      list.push({ wall: 'front', kind: 'win-strip', u: 0, y: 2.38, w: W - 0.9, h: 0.38 });
    } else {
      const R = roofGeom(cfg.roof, W, D);
      const sideTop = R.top(W / 2, 0);
      const h = 0.34, y = sideTop - h - 0.26;
      for (const wall of ['right', 'left']) list.push({ wall, kind: 'win-strip', u: 0, y, w: sideLen - 0.7, h });
    }
  } else if (win === 'picture' || win === 'round') {
    for (const wall of winWalls(cfg)) {
      let u = 0, maxW = wall === 'rear' ? 1.3 : Math.min(1.3, sideLen - 0.6);
      if (wall === 'front') {
        const l = du + dw / 2 + 0.35, r = W / 2 - 0.4;
        u = (l + r) / 2; maxW = Math.min(1.3, r - l);
        frontWin = true;
      }
      if (win === 'picture') list.push({ wall, kind: 'win-picture', u, y: 0.85, w: maxW, h: 1.2 });
      else list.push({ wall, kind: 'win-round', u, y: 1.05, w: 0.8, h: 0.8 });
    }
  }
  const sconce = { u: du + dw / 2 + 0.3, y: 1.95 };
  if (frontWin || sconce.u > W / 2 - 0.2) sconce.u = Math.max(-W / 2 + 0.2, du - dw / 2 - 0.3);
  return { list, sconce, door: list[0] };
}

function pileLayout(W, D, deck) {
  const zs = D > 2.8 ? [-(D / 2 - 0.3), 0, D / 2 - 0.3] : [-(D / 2 - 0.3), D / 2 - 0.3];
  const xs = W > 3.3 ? [-(W / 2 - 0.45), 0, W / 2 - 0.45] : [-(W / 2 - 0.45), W / 2 - 0.45];
  const piles = [];
  for (const z of zs) for (const x of xs) piles.push([x, z]);
  const deckZ = D / 2 + DECK_D - 0.15;
  const deckPiles = deck ? [[-(W / 2 - 0.45), deckZ], [W / 2 - 0.45, deckZ]] : [];
  return { zs, xs, piles, deckPiles, deckZ };
}

export function specs(cfg) {
  const { W, D, wFt, dFt } = dims(cfg.size);
  const R = roofGeom(cfg.roof || 'flat', W, D);
  const P = pileLayout(W, D, !!cfg.deck);
  return { w: W, d: D, wFt, dFt, areaFt2: wFt * dFt, areaM2: W * D, peak: R.peak, piles: P.piles.length + P.deckPiles.length, floor: FLOOR };
}

/** Layer lists for the assembly panel. Numbers match the tags drawn in 3D. */
export function assembly(cfg, id) {
  const batt = cfg.batt !== false;
  const { W, D } = dims(cfg.size);
  if (id && id.indexOf('wall-') === 0) {
    const side = id.slice(5);
    return {
      id, title: WALL_NAMES[side] || 'Wall', order: 'Interior to exterior', total: T,
      layers: [
        { n: 1, key: 'drywall', name: '5/8″ drywall', spec: '16 mm gypsum board' },
        { n: 2, key: 'vb', name: 'Vapour barrier', spec: '6 mil polyethylene' },
        { n: 3, key: 'studs', name: '2×6 wood studs', spec: '16″ o.c. · 140 mm' },
        { n: 4, key: 'batt', name: 'Batt insulation', spec: 'Between the studs', optional: true, on: batt },
        { n: 5, key: 'sheath', name: '2″ ZIP System R-sheathing', spec: 'Insulated sheathing · 51 mm' },
        { n: 6, key: 'air', name: '1″ air space', spec: 'Vertical 1×3 strapping · 25 mm' },
        { n: 7, key: 'clad', name: 'Cladding', spec: (CLAD[cfg.clad] || CLAD.vboard).name + ' · 19 mm' },
      ],
    };
  }
  if (id === 'roof') {
    const flat = cfg.roof === 'flat';
    return {
      id, title: 'Roof', order: 'Interior to exterior', total: TH,
      layers: [
        { n: 1, key: 'drywall', name: '5/8″ drywall ceiling', spec: '16 mm gypsum board' },
        { n: 2, key: 'vb', name: 'Vapour barrier', spec: '6 mil polyethylene' },
        { n: 3, key: 'rafters', name: flat ? '2×8 roof joists' : '2×8 rafters', spec: '16″ o.c. · 184 mm' },
        { n: 4, key: 'batt', name: 'Batt insulation', spec: flat ? 'Between the joists' : 'Between the rafters', optional: true, on: batt },
        { n: 5, key: 'sheath', name: '5/8″ ZIP System roof sheathing', spec: 'Integrated underlayment · 16 mm' },
        flat ? { n: 6, key: 'taper', name: 'Tapered rigid insulation', spec: 'Slopes to drain' }
          : { n: 6, key: 'strap', name: '1×4 strapping', spec: 'Vent space · 19 mm' },
        flat ? { n: 7, key: 'membrane', name: 'EPDM membrane', spec: 'Fully adhered' }
          : { n: 7, key: 'metal', name: 'Standing seam metal', spec: (TRIM[cfg.trim] || TRIM.black).name + ' finish' },
      ],
    };
  }
  if (id === 'floor') {
    return {
      id, title: 'Floor', order: 'Top to bottom', total: FLOOR_T,
      layers: [
        { n: 1, key: 'sub', name: '3/4″ T&G plywood subfloor', spec: 'Glued and screwed · 19 mm' },
        { n: 2, key: 'joists', name: '2×8 floor joists', spec: '16″ o.c. · 184 mm' },
        { n: 3, key: 'batt', name: 'Batt insulation', spec: 'Between the joists', optional: true, on: batt },
        { n: 4, key: 'under', name: '1/2″ plywood underside', spec: 'Closes the cavity · 13 mm' },
      ],
    };
  }
  if (id === 'foundation') {
    const P = pileLayout(W, D, false);
    return {
      id, title: 'Foundation', order: 'Top to bottom', total: null, count: P.piles.length,
      layers: [
        { n: 1, key: 'beams', name: '2-ply 2×8 beams', spec: 'Pressure treated' },
        { n: 2, key: 'caps', name: 'Pile caps and brackets', spec: 'Galvanized steel' },
        { n: 3, key: 'piles', name: P.piles.length + ' helical piles', spec: '2 7/8″ shaft · double helix' },
      ],
    };
  }
  return null;
}

/* ---------------- procedural textures ---------------- */

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(n) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c;
}

const g = (v, a = 1) => `rgba(${Math.round(v * 255)},${Math.round(v * 255)},${Math.round(v * 255)},${a})`;

function grainLines(ctx, r, x0, y0, w, h, vertical, count, alpha) {
  for (let i = 0; i < count; i++) {
    ctx.strokeStyle = g(r() < 0.5 ? 0.2 : 1, alpha * (0.4 + r()));
    ctx.lineWidth = 0.6 + r() * 1.8;
    ctx.beginPath();
    const p = r(), amp = 1 + r() * 4, freq = 0.004 + r() * 0.01, ph = r() * 6;
    for (let s = 0; s <= 1.0001; s += 0.02) {
      if (vertical) {
        const y = y0 + s * h, x = x0 + p * w + Math.sin(y * freq + ph) * amp;
        s === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      } else {
        const x = x0 + s * w, y = y0 + p * h + Math.sin(x * freq + ph) * amp;
        s === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }
}

function texVboard() {
  const N = 1024, c = canvas(N), x = c.getContext('2d'), r = rng(7);
  const bw = N / 4, bat = 36;
  for (let i = 0; i < 4; i++) {
    x.fillStyle = g(0.88 + r() * 0.1); x.fillRect(i * bw, 0, bw, N);
    grainLines(x, r, i * bw, 0, bw, N, true, 46, 0.08);
  }
  for (let i = 0; i <= 4; i++) {
    const cx = i * bw;
    x.fillStyle = g(0.96); x.fillRect(cx - bat / 2, 0, bat, N);
    grainLines(x, r, cx - bat / 2, 0, bat, N, true, 6, 0.06);
    const sh = x.createLinearGradient(cx + bat / 2, 0, cx + bat / 2 + 12, 0);
    sh.addColorStop(0, g(0, 0.45)); sh.addColorStop(1, g(0, 0));
    x.fillStyle = sh; x.fillRect(cx + bat / 2, 0, 12, N);
    x.fillStyle = g(0, 0.25); x.fillRect(cx - bat / 2 - 2, 0, 2, N);
  }
  return c;
}

function texHlap() {
  const N = 1024, c = canvas(N), x = c.getContext('2d'), r = rng(11);
  const bh = N / 8;
  for (let i = 0; i < 8; i++) {
    x.fillStyle = g(0.86 + r() * 0.12); x.fillRect(0, i * bh, N, bh);
    grainLines(x, r, 0, i * bh, N, bh, false, 26, 0.08);
    const sh = x.createLinearGradient(0, (i + 1) * bh - 14, 0, (i + 1) * bh);
    sh.addColorStop(0, g(0, 0)); sh.addColorStop(1, g(0, 0.5));
    x.fillStyle = sh; x.fillRect(0, (i + 1) * bh - 14, N, 14);
    x.fillStyle = g(1, 0.5); x.fillRect(0, i * bh, N, 2);
  }
  return c;
}

function texSeam() {
  const N = 1024, c = canvas(N), x = c.getContext('2d'), r = rng(3);
  x.fillStyle = g(0.92); x.fillRect(0, 0, N, N);
  for (let i = 0; i < 18; i++) {
    x.fillStyle = g(r() < 0.5 ? 0.85 : 1, 0.05);
    x.fillRect(r() * N, 0, 20 + r() * 80, N);
  }
  const pw = N / 3;
  for (let i = 0; i <= 3; i++) {
    const cx = i * pw;
    x.fillStyle = g(1); x.fillRect(cx - 5, 0, 5, N);
    x.fillStyle = g(0.35); x.fillRect(cx, 0, 4, N);
    const sh = x.createLinearGradient(cx + 4, 0, cx + 22, 0);
    sh.addColorStop(0, g(0, 0.3)); sh.addColorStop(1, g(0, 0));
    x.fillStyle = sh; x.fillRect(cx + 4, 0, 18, N);
  }
  return c;
}

function texPanel() {
  const N = 1024, c = canvas(N), x = c.getContext('2d'), r = rng(5);
  x.fillStyle = g(0.93); x.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) {
    const rad = 4 + r() * 40;
    x.fillStyle = g(r() < 0.5 ? 0.78 : 1, 0.035);
    x.beginPath(); x.arc(r() * N, r() * N, rad, 0, Math.PI * 2); x.fill();
  }
  x.fillStyle = g(0.3);
  for (const cx of [0, N / 2, N]) x.fillRect(cx - 3, 0, 6, N);
  for (const cy of [0, N]) x.fillRect(0, cy - 3, N, 6);
  x.fillStyle = g(0.55);
  for (const px of [40, N / 2 - 40, N / 2 + 40, N - 40])
    for (const py of [40, N / 2, N - 40]) { x.beginPath(); x.arc(px, py, 4, 0, Math.PI * 2); x.fill(); }
  return c;
}

function texGrain() {
  const N = 512, c = canvas(N), x = c.getContext('2d'), r = rng(19);
  x.fillStyle = g(0.92); x.fillRect(0, 0, N, N);
  grainLines(x, r, 0, 0, N, N, false, 90, 0.09);
  return c;
}

function texOSB() {
  const N = 512, c = canvas(N), x = c.getContext('2d'), r = rng(23);
  x.fillStyle = g(0.9); x.fillRect(0, 0, N, N);
  for (let i = 0; i < 1400; i++) {
    x.save();
    x.translate(r() * N, r() * N); x.rotate(r() * Math.PI);
    x.fillStyle = g(0.7 + r() * 0.3, 0.35);
    x.fillRect(-14 - r() * 18, -3 - r() * 3, 28 + r() * 36, 6 + r() * 6);
    x.restore();
  }
  return c;
}

function texBatt() {
  const N = 512, c = canvas(N), x = c.getContext('2d'), r = rng(31);
  x.fillStyle = g(0.92); x.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i++) {
    x.strokeStyle = g(r() < 0.5 ? 0.72 : 1, 0.22);
    x.lineWidth = 0.6 + r();
    const px = r() * N, py = r() * N, a = r() * Math.PI, l = 6 + r() * 26;
    x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 1) * l * 0.5, py + Math.sin(a + 1) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  return c;
}

function texSolar() {
  const N = 512, c = canvas(N), x = c.getContext('2d');
  x.fillStyle = '#c9ced6'; x.fillRect(0, 0, N, N);
  x.fillStyle = '#0f1828'; x.fillRect(10, 10, N - 20, N - 20);
  x.strokeStyle = 'rgba(160,175,200,0.55)'; x.lineWidth = 2;
  for (let i = 1; i < 6; i++) { const p = 10 + i * (N - 20) / 6; x.beginPath(); x.moveTo(p, 10); x.lineTo(p, N - 10); x.stroke(); }
  for (let i = 1; i < 10; i++) { const p = 10 + i * (N - 20) / 10; x.beginPath(); x.moveTo(10, p); x.lineTo(N - 10, p); x.stroke(); }
  return c;
}

function texRadial() {
  const N = 256, c = canvas(N), x = c.getContext('2d');
  const gr = x.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, N, N);
  return c;
}

function texTag(n, hot) {
  const N = 128, c = canvas(N), x = c.getContext('2d');
  x.fillStyle = hot ? '#ff4f00' : '#111111';
  x.fillRect(0, 0, N, N);
  x.fillStyle = hot ? '#111111' : '#f4f3f0';
  x.font = '600 60px ui-monospace, Menlo, Consolas, monospace';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(String(n).padStart(2, '0'), N / 2, N / 2 + 3);
  return c;
}

function texLabel(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#111111'; x.fillRect(0, 0, 256, 64);
  x.fillStyle = '#f4f3f0';
  x.font = '600 30px ui-monospace, Menlo, Consolas, monospace';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(text, 128, 34);
  return c;
}

function dataUrlToBuffer(url) {
  const b64 = url.slice(url.indexOf(',') + 1);
  const bin = atob(b64);
  const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a.buffer;
}

function helixGeometry(r0, r1, pitch, segs = 56) {
  const pos = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2, y = (i / segs) * pitch;
    pos.push(Math.cos(a) * r0, y, Math.sin(a) * r0, Math.cos(a) * r1, y, Math.sin(a) * r1);
    if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/* ---------------- viewer ---------------- */

class Viewer {
  constructor(canvasEl, opts = {}) {
    this.canvas = canvasEl;
    this.opts = opts;
    this.cfg = {};
    this.geos = [];
    this.disposed = false;

    // Performance: high-density screens skip MSAA (pixels are already small), phones skip the
    // drawing-buffer copy, and the pixel ratio drops while the camera moves if frames run slow.
    const dpr = window.devicePixelRatio || 1;
    this.mobile = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: dpr < 2, alpha: true, preserveDrawingBuffer: !this.mobile, powerPreference: 'high-performance' });
    this.maxPR = Math.min(dpr, 2);
    this.pr = this.maxPR;
    renderer.setPixelRatio(this.pr);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = this.mobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false; // shadows only re-render when the scene changes, not when the camera moves
    this.shadowDirty = true;
    this.ft = 1 / 60;
    this.motionFrames = 0;
    this.lastMotion = 0;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envs = {};

    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 200);
    this.camera = camera;

    const controls = new OrbitControls(camera, canvasEl);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.rotateSpeed = 0.7;
    controls.zoomSpeed = 0.7;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.autoRotateSpeed = 0.55;
    controls.addEventListener('start', () => {
      this.camTween = null;
      if (this.opts.onInteract) this.opts.onInteract();
    });
    this.controls = controls;

    // plan view: orthographic camera looking straight down, section cut 4 ft above the floor
    this.ortho = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 100);
    this.ortho.up.set(0, 0, -1);
    this.plan = false;
    this.planPan = { x: 0, z: 0 };
    this.cutPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), FLOOR + CUT);
    this.planGroup = new THREE.Group();
    this.planGroup.visible = false;
    scene.add(this.planGroup);
    this.planGeos = [];

    // lights
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xbbbbbb, 1);
    scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 2.5);
    sun.castShadow = true;
    const big = Math.min(window.innerWidth || 0, window.innerHeight || 0) > 700 && renderer.capabilities.maxTextureSize >= 4096;
    const sm = big && !this.mobile ? 4096 : 2048;
    sun.shadow.mapSize.set(sm, sm);
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.02;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 50;
    scene.add(sun, sun.target);
    this.sun = sun;
    this.interior = new THREE.PointLight(0xffb46b, 0, 0, 2);
    scene.add(this.interior);

    this.textures = {};
    this.tagTex = {};
    this.makeMaterials();

    // ground: shadow catcher + soft contact shadow + warm light pool
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.26 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    this.ground = ground;
    const radial = new THREE.CanvasTexture(texRadial());
    this.textures.radial = radial;
    this.contact = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radial, color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
    this.contact.rotation.x = -Math.PI / 2;
    this.contact.position.y = 0.002;
    this.contact.renderOrder = 1;
    scene.add(this.contact);
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radial, color: 0xffb066, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.pool.rotation.x = -Math.PI / 2;
    this.pool.position.y = 0.004;
    this.pool.renderOrder = 2;
    scene.add(this.pool);

    // hover outline for picking
    this.hoverBox = new THREE.Box3Helper(new THREE.Box3(), 0xff4f00);
    this.hoverBox.material.depthTest = false;
    this.hoverBox.material.transparent = true;
    this.hoverBox.material.toneMapped = false;
    this.hoverBox.renderOrder = 20;
    this.hoverBox.visible = false;
    scene.add(this.hoverBox);

    this.mode = this.paramsFor('day');
    this.modeTarget = this.paramsFor('day');
    this.applyMode();

    this.explode = 0;
    this.explodeTarget = 0;
    this.spread = 0;
    this.spreadTarget = 1;
    this.detail = null;
    this.isoKey = null;

    // picking
    this.ray = new THREE.Raycaster();
    this.ptr = new THREE.Vector2();
    this.ptrIn = false;
    this.ptrDirty = false;
    this.handlers = {
      pointermove: (e) => {
        if (this.plan && this.panning && e.buttons) {
          const o = this.ortho, r = this.canvas.getBoundingClientRect();
          const k = (o.right - o.left) / o.zoom / Math.max(1, r.width);
          this.planPan.x -= (e.clientX - this.panning.x) * k;
          this.planPan.z -= (e.clientY - this.panning.y) * k;
          this.panning = { x: e.clientX, y: e.clientY };
          this.fitOrtho();
          return;
        }
        this.setPtr(e); this.ptrIn = true; this.ptrDirty = true;
      },
      pointerleave: () => { this.ptrIn = false; this.ptrDirty = true; },
      pointerdown: (e) => {
        this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
        if (this.plan) this.panning = { x: e.clientX, y: e.clientY };
      },
      pointerup: (e) => {
        this.panning = null;
        const d = this.down; this.down = null;
        if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 600) return;
        this.setPtr(e);
        this.click();
      },
    };
    for (const k in this.handlers) canvasEl.addEventListener(k, this.handlers[k]);
    this.onWheel = (e) => {
      if (!this.plan) return;
      e.preventDefault();
      const f = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      this.ortho.zoom = Math.min(6, Math.max(1, this.ortho.zoom * f));
      this.ortho.updateProjectionMatrix();
      this.dirty = true;
    };
    canvasEl.addEventListener('wheel', this.onWheel, { passive: false });

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvasEl.parentElement || canvasEl);
    this.resize();

    this.last = performance.now();
    this.dirty = true;
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  envFor(name) {
    if (this.envs[name]) return this.envs[name];
    const src = { studio: hdrStudio, park: hdrDay, sunset: hdrDusk, night: hdrNight }[name] || hdrStudio;
    let tex = null;
    try {
      const loader = new EXRLoader();
      loader.setDataType(THREE.HalfFloatType);
      const d = loader.parse(dataUrlToBuffer(src));
      const eq = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type);
      eq.mapping = THREE.EquirectangularReflectionMapping;
      eq.colorSpace = THREE.LinearSRGBColorSpace;
      eq.minFilter = eq.magFilter = THREE.LinearFilter;
      eq.generateMipmaps = false;
      eq.flipY = false;
      eq.needsUpdate = true;
      tex = this.pmrem.fromEquirectangular(eq).texture;
      eq.dispose();
    } catch (err) {
      tex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    }
    this.envs[name] = tex;
    return tex;
  }

  /** Studio light for the day look; real outdoor HDRIs for dusk, night and all glass reflections. */
  useEnv(mode) {
    const light = this.envFor(mode === 'dusk' ? 'sunset' : mode === 'night' ? 'night' : 'studio');
    const refl = this.envFor(mode === 'dusk' ? 'sunset' : mode === 'night' ? 'night' : 'park');
    this.scene.environment = light;
    this.M.trim.envMap = light; this.M.trimIn.envMap = light; this.M.galv.envMap = light;
    this.M.glass.envMap = refl;
    for (const m of [this.M.trim, this.M.trimIn, this.M.galv, this.M.glass]) m.needsUpdate = true;
  }

  paramsFor(name) {
    const m = MODES[name] || MODES.day;
    return {
      hemi: m.hemi, hemiSky: new THREE.Color(m.hemiSky), hemiGround: new THREE.Color(m.hemiGround),
      sun: m.sun, sunColor: new THREE.Color(m.sunColor), sunPos: new THREE.Vector3(...m.sunPos),
      env: m.env, glassEnv: m.glassEnv, interior: m.interior, glassEm: m.glassEm, sconce: m.sconce, pot: m.pot, shadow: m.shadow,
      exposure: m.exposure, glow: m.glow,
    };
  }

  tex(kind) {
    if (this.textures[kind]) return this.textures[kind];
    const make = { vboard: texVboard, hlap: texHlap, seam: texSeam, panel: texPanel, grain: texGrain, solar: texSolar, osb: texOSB, batt: texBatt }[kind];
    const t = new THREE.CanvasTexture(make());
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(this.mobile ? 4 : 8, this.renderer.capabilities.getMaxAnisotropy());
    if (['vboard', 'hlap', 'seam', 'panel'].includes(kind)) t.repeat.set(1 / 1.2, 1 / 1.2);
    this.textures[kind] = t;
    return t;
  }

  makeMaterials() {
    const M = {};
    const std = (o) => new THREE.MeshStandardMaterial(o);
    M.clad = std({ color: FINISH.carbon, map: this.tex('vboard'), bumpMap: this.tex('vboard'), bumpScale: 2, roughness: 0.82 });
    M.cladEdge = std({ color: FINISH.carbon, roughness: 0.82 });
    M.lining = std({ color: '#e7e3da', roughness: 0.92 });
    M.trim = std({ color: TRIM.black.c, roughness: TRIM.black.r, metalness: TRIM.black.m });
    M.trimIn = std({ color: TRIM.black.c, roughness: TRIM.black.r, metalness: TRIM.black.m, side: THREE.BackSide });
    M.ceil = std({ color: '#cdb38c', roughness: 0.8, map: this.tex('grain') });
    M.glass = new THREE.MeshPhysicalMaterial({ color: '#1a242c', roughness: 0.03, metalness: 0.0, ior: 1.5, transparent: true, opacity: 0.62, emissive: '#ffb46b', emissiveIntensity: 0, envMapIntensity: 1.6, depthWrite: false });
    M.wood = std({ color: '#9b6b45', roughness: 0.62, map: this.tex('grain') });
    M.deck = std({ color: '#8a6446', roughness: 0.85, map: this.tex('grain') });
    M.steel = std({ color: '#c9c9c9', roughness: 0.28, metalness: 1 });
    M.galv = std({ color: '#a5a9ac', roughness: 0.42, metalness: 0.85, side: THREE.DoubleSide });
    M.beam = std({ color: '#a8976a', roughness: 0.85, map: this.tex('grain') });
    M.rim = std({ color: '#1b1b1b', roughness: 0.85 });
    M.ply = std({ color: '#d4b484', roughness: 0.85, map: this.tex('grain') });
    M.dark = std({ color: '#1a1a1a', roughness: 0.9 });
    M.solar = std({ color: '#ffffff', map: this.tex('solar'), roughness: 0.18, metalness: 0.35 });
    M.sconceEm = std({ color: '#222222', emissive: '#ffcf96', emissiveIntensity: 0 });
    M.potTrim = std({ color: '#e8e8e8', roughness: 0.4 });
    M.potEm = new THREE.MeshBasicMaterial({ color: '#2a2a2a' });
    M.hvac = std({ color: '#e9e8e4', roughness: 0.45, metalness: 0.05 });
    M.hvacDark = std({ color: '#2a2b2c', roughness: 0.6 });
    M.meter = std({ color: '#9a9ea1', roughness: 0.4, metalness: 0.7 });
    M.meterGlass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false });
    M.dial = std({ color: '#f2f1ec', roughness: 0.6 });
    M.poche = new THREE.MeshBasicMaterial({ color: '#111111', toneMapped: false, side: THREE.DoubleSide });
    M.planLine = new THREE.MeshBasicMaterial({ color: '#2b2b2b', toneMapped: false, side: THREE.DoubleSide });
    this.M = M;
  }

  /* ---------- public ---------- */

  set(cfg) {
    const prev = this.cfg;
    this.cfg = Object.assign({}, cfg);
    const first = !this.model;
    if (first) { this.mode = this.paramsFor(cfg.mode); this.modeTarget = this.paramsFor(cfg.mode); this.useEnv(cfg.mode); }
    else if (cfg.mode !== prev.mode) { this.modeTarget = this.paramsFor(cfg.mode); this.useEnv(cfg.mode); }

    const modelKey = [cfg.size, cfg.roof, cfg.door, cfg.win, winWalls(cfg).join(','), cfg.deck, cfg.light, cfg.solar, cfg.pot, !!cfg.heated].join('|');
    let modelChanged = false;
    if (modelKey !== this.modelKey) {
      this.modelKey = modelKey;
      this.build();
      modelChanged = true;
    }
    if (cfg.clad !== prev.clad) {
      const c = CLAD[cfg.clad] || CLAD.vboard;
      const t = this.tex(cfg.clad in CLAD ? cfg.clad : 'vboard');
      Object.assign(this.M.clad, { map: t, bumpMap: t, bumpScale: c.bump, roughness: c.r, metalness: c.m });
      Object.assign(this.M.cladEdge, { roughness: c.r, metalness: c.m });
      this.M.clad.needsUpdate = true;
    }
    if (cfg.colour !== prev.colour) { this.M.clad.color.set(FINISH[cfg.colour] || FINISH.carbon); this.M.cladEdge.color.copy(this.M.clad.color).multiplyScalar(0.9); }
    if (cfg.trim !== prev.trim) {
      const t = TRIM[cfg.trim] || TRIM.black;
      for (const m of [this.M.trim, this.M.trimIn]) { m.color.set(t.c); m.roughness = t.r; m.metalness = t.m; }
    }

    const ex = cfg.explode ? 1 : 0;
    const exChanged = ex !== this.explodeTarget;
    this.explodeTarget = ex;

    // isolated assembly
    const iso = cfg.explode && cfg.iso ? cfg.iso : null;
    const isoKey = iso ? [iso, modelKey, cfg.batt !== false, cfg.clad, cfg.colour, cfg.trim].join('|') : null;
    const prevIso = this.isoKey ? this.isoKey.split('|')[0] : null;
    if (isoKey !== this.isoKey) {
      this.isoKey = isoKey;
      this.buildDetail(iso, iso !== prevIso);
    }
    this.spreadTarget = cfg.spread === false ? 0 : 1;
    this.highlight(typeof cfg.layer === 'number' ? cfg.layer : -1);

    // camera
    const viewAsked = cfg.view && (cfg.viewNonce !== prev.viewNonce || cfg.view !== prev.view);
    const plan = cfg.view === 'top' && !cfg.explode;
    if (plan !== this.plan) this.setPlan(plan);
    else if (plan && viewAsked) { this.planPan = { x: 0, z: 0 }; this.ortho.zoom = 1; this.fitOrtho(); }
    if (first) { const f = this.frame(); this.controls.target.copy(f.center); this.placeCamera(VIEWS.hero, false); }
    else if (iso && iso !== prevIso) this.placeCamera(this.detail.view, true);
    else if (viewAsked && !plan) this.placeCamera(VIEWS[cfg.view] || VIEWS.hero, true);
    else if (!iso && prevIso) this.refit();
    else if (exChanged) this.refit();
    else if (modelChanged && !iso) this.refit(true);

    this.controls.autoRotate = !!cfg.spin;
    this.dirty = true;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    for (const k in this.handlers) this.canvas.removeEventListener(k, this.handlers[k]);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.planGeos.forEach((g2) => g2.dispose());
    this.controls.dispose();
    this.clearDetail();
    this.clearModel();
    Object.values(this.M).forEach((m) => m.dispose());
    Object.values(this.textures).forEach((t) => t.dispose());
    Object.values(this.tagTex).forEach((t) => t.dispose());
    Object.values(this.envs).forEach((t) => t.dispose());
    this.pmrem.dispose();
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); });
    // keep the context alive so a remount on the same canvas can reuse it
    this.renderer.dispose();
  }

  /* ---------- camera ---------- */

  frame() {
    if (this.detail) return { center: this.detail.sphere.center.clone(), radius: this.detail.sphere.radius, k: 1.02 };
    const sp = this.explodeTarget ? this.bounds1 : this.bounds0;
    const c = sp.center.clone();
    if (!this.explodeTarget) c.y = Math.min(c.y, this.peak * 0.5);
    return { center: c, radius: sp.radius, k: 1.1 };
  }

  fitDistance(f) {
    const vf = deg(this.camera.fov);
    const hf = 2 * Math.atan(Math.tan(vf / 2) * this.camera.aspect);
    return (f.radius / Math.sin(Math.min(vf, hf) / 2)) * f.k;
  }

  setLimits(dist) {
    this.controls.minDistance = dist * 0.35;
    this.controls.maxDistance = dist * 1.9;
  }

  placeCamera(view, animate) {
    const f = this.frame();
    const dist = this.fitDistance(f);
    const to = { r: dist, theta: deg(view.az), phi: deg(90 - view.el) };
    this.setLimits(dist);
    if (!animate) { this.controls.target.copy(f.center); this.setSpherical(to); return; }
    const from = this.getSpherical();
    let dT = to.theta - from.theta;
    dT = ((dT + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    to.theta = from.theta + dT;
    this.camTween = { from, to, t: 0, dur: 1.0, tFrom: this.controls.target.clone(), tTo: f.center };
  }

  refit(onlyIfChanged) {
    const f = this.frame();
    const s = this.getSpherical();
    const dist = this.fitDistance(f);
    if (onlyIfChanged && Math.abs(dist - this.lastFit) / this.lastFit < 0.02 && this.controls.target.distanceTo(f.center) < 0.05) return;
    this.lastFit = dist;
    this.setLimits(dist);
    this.camTween = { from: s, to: { r: dist, theta: s.theta, phi: s.phi }, t: 0, dur: 0.8, tFrom: this.controls.target.clone(), tTo: f.center };
  }

  getSpherical() {
    const off = this.camera.position.clone().sub(this.controls.target);
    const sp = new THREE.Spherical().setFromVector3(off);
    return { r: sp.radius, theta: sp.theta, phi: sp.phi };
  }

  setSpherical(s) {
    this.lastFit = s.r;
    const v = new THREE.Vector3().setFromSphericalCoords(s.r, Math.max(0.0005, s.phi), s.theta);
    this.camera.position.copy(this.controls.target).add(v);
    this.camera.lookAt(this.controls.target);
    this.controls.update();
  }

  resize() {
    const el = this.canvas.parentElement || this.canvas;
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.model) this.setLimits(this.fitDistance(this.frame()));
    if (this.plan) this.fitOrtho();
    this.dirty = true;
  }

  /* ---------- plan view ---------- */

  setPlan(on) {
    this.plan = on;
    this.shadowDirty = true;
    this.renderer.clippingPlanes = on ? [this.cutPlane] : [];
    this.controls.enabled = !on;
    this.planGroup.visible = on;
    this.hoverBox.visible = false;
    this.applyPlanVis();
    if (on) { this.planPan = { x: 0, z: 0 }; this.ortho.zoom = 1; this.fitOrtho(); }
    this.dirty = true;
  }

  applyPlanVis() {
    if (!this.model) return;
    this.parts.roof.visible = !this.plan;
    for (const w of this.walls) for (const c of w.children) if (c.userData.unit) c.visible = !this.plan;
  }

  fitOrtho() {
    if (!this.dims) return;
    const { W, D } = this.dims;
    const front = (this.cfg.deck ? DECK_D : 0) + 0.56 + 0.15;
    const x0 = -W / 2 - 0.4, x1 = W / 2 + 0.4, z0 = -D / 2 - 0.4, z1 = D / 2 + front + 0.2;
    const cx = (x0 + x1) / 2 + this.planPan.x, cz = (z0 + z1) / 2 + this.planPan.z;
    const aspect = this.camera.aspect || 1;
    const halfH = Math.max((z1 - z0) / 2, (x1 - x0) / 2 / aspect) * 1.34;
    const o = this.ortho;
    o.left = -halfH * aspect; o.right = halfH * aspect; o.top = halfH; o.bottom = -halfH;
    o.position.set(cx, 30, cz);
    o.lookAt(cx, 0, cz);
    o.updateProjectionMatrix();
    this.dirty = true;
  }

  /** Section poché and opening symbols drawn just under the cut plane. */
  buildPlan(defs) {
    for (const c of [...this.planGroup.children]) this.planGroup.remove(c);
    this.planGeos.forEach((g2) => g2.dispose());
    this.planGeos = [];
    const M = this.M, h = CUT, gl = this.planGeos;
    const flat = (w, d, mat, x, z) => {
      const m = new THREE.Mesh(this.addGeo(new THREE.PlaneGeometry(Math.max(0.001, w), Math.max(0.001, d)), gl), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0, z);
      return m;
    };
    const arc = (x, z, r, start) => {
      const m = new THREE.Mesh(this.addGeo(new THREE.RingGeometry(r - 0.006, r + 0.006, 40, 1, start, Math.PI / 2), gl), M.planLine);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.0005, z);
      return m;
    };
    const interiorDepth = this.dims.D - 2 * T;
    for (const d of defs) {
      const g2 = new THREE.Group();
      g2.position.set(d.pos[0], FLOOR + h - 0.003, d.pos[2]);
      g2.rotation.y = d.rotY;
      this.planGroup.add(g2);
      const cuts = [];
      for (const o of d.ops) {
        if (!(o.y < h && o.y + o.h > h)) continue;
        let l = o.u - o.w / 2, r = o.u + o.w / 2;
        if (o.kind === 'win-round') {
          const rr = o.w / 2, dy = h - (o.y + rr);
          if (Math.abs(dy) >= rr) continue;
          const hc = Math.sqrt(rr * rr - dy * dy);
          l = o.u - hc; r = o.u + hc;
        }
        cuts.push({ o, l, r });
      }
      cuts.sort((a, b) => a.l - b.l);
      let start = d.u0;
      for (const c of cuts) {
        if (c.l > start) g2.add(flat(c.l - start, T, M.poche, (start + c.l) / 2, -T / 2));
        start = c.r;
      }
      if (d.u1 > start) g2.add(flat(d.u1 - start, T, M.poche, (start + d.u1) / 2, -T / 2));
      for (const c of cuts) {
        const o = c.o, w = c.r - c.l, mid = (c.l + c.r) / 2;
        if (o.kind.startsWith('win')) {
          for (const z of [-0.006, -0.06, -T + 0.006]) g2.add(flat(w, 0.012, M.planLine, mid, z));
          continue;
        }
        if (o.kind === 'door-solid') {
          const L = o.w - 0.1, hx = c.l + 0.03;
          g2.add(flat(0.04, L, M.planLine, hx + 0.02, -T - L / 2));
          g2.add(arc(hx, -T, L, 0));
        } else if (o.kind === 'door-french') {
          const L = o.w / 2 - 0.05;
          g2.add(flat(0.04, L, M.planLine, c.l + 0.05, -T - L / 2));
          g2.add(arc(c.l + 0.03, -T, L, 0));
          g2.add(flat(0.04, L, M.planLine, c.r - 0.05, -T - L / 2));
          g2.add(arc(c.r - 0.03, -T, L, Math.PI / 2));
        } else if (o.kind === 'door-slider') {
          const pw = o.w / 2 + 0.05;
          g2.add(flat(pw, 0.03, M.planLine, c.l + pw / 2, -0.05));
          g2.add(flat(pw, 0.03, M.planLine, c.r - pw / 2, -0.11));
        } else if (o.kind === 'door-rollup') {
          g2.add(flat(w, 0.03, M.planLine, mid, -0.05));
          const run = Math.min(2.0, interiorDepth - 0.1);
          for (let z = 0; z < run; z += 0.24) {
            const len = Math.min(0.14, run - z);
            g2.add(flat(0.012, len, M.planLine, c.l + 0.05, -T - z - len / 2));
            g2.add(flat(0.012, len, M.planLine, c.r - 0.05, -T - z - len / 2));
          }
          for (let u = c.l + 0.05; u < c.r - 0.05; u += 0.24) g2.add(flat(Math.min(0.14, c.r - 0.05 - u), 0.012, M.planLine, u + Math.min(0.14, c.r - 0.05 - u) / 2, -T - run));
        }
      }
    }
  }

  /* ---------- picking ---------- */

  setPtr(e) {
    const r = this.canvas.getBoundingClientRect();
    this.ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  pick() {
    if (this.plan || !this.cfg.explode || !this.model) return null;
    this.ray.setFromCamera(this.ptr, this.camera);
    if (this.detail) {
      const hits = this.ray.intersectObject(this.detail.group, true);
      for (const h of hits) if (h.object.userData.layerN) return { kind: 'layer', n: h.object.userData.layerN };
      return null;
    }
    if (this.explode < 0.98) return null;
    const hits = this.ray.intersectObject(this.model, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.assembly) o = o.parent;
      if (o) return { kind: 'asm', id: o.userData.assembly, obj: o };
    }
    return null;
  }

  updateHover() {
    this.ptrDirty = false;
    const p = this.ptrIn ? this.pick() : null;
    const box = this.hoverBox;
    let show = false;
    if (p && p.kind === 'asm') { box.box.setFromObject(p.obj); show = true; }
    if (p && p.kind === 'layer') {
      box.box.makeEmpty();
      for (const L of this.detail.layers) if (L.n === p.n) for (const part of L.parts) box.box.expandByObject(part.obj);
      show = !box.box.isEmpty();
    }
    if (show) box.box.expandByScalar(0.03);
    if (box.visible !== show || show) this.dirty = true;
    box.visible = show;
    const cur = p ? 'pointer' : '';
    if (this._cursor !== cur) { this.canvas.style.cursor = cur; this._cursor = cur; }
  }

  click() {
    const p = this.pick();
    if (!p) return;
    if (p.kind === 'asm' && this.opts.onSelect) this.opts.onSelect(p.id);
    if (p.kind === 'layer' && this.opts.onLayer) this.opts.onLayer(p.n);
  }

  /* ---------- build helpers ---------- */

  addGeo(geo, list) { (list || this.geos).push(geo); return geo; }

  box(w, h, d, mat, x = 0, y = 0, z = 0, cast = true, list) {
    const m = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(w, h, d), list), mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    return m;
  }

  /** Merge every single-material mesh under a group into one mesh per material (fewer draw calls). */
  mergeGroup(group, list) {
    group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const buckets = new Map();
    group.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material) || o.children.length) return;
      const gm = o.geometry;
      const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, !!gm.index, Object.keys(gm.attributes).sort().join(',')].join('|');
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(o);
    });
    const m4 = new THREE.Matrix4();
    for (const meshes of buckets.values()) {
      if (meshes.length < 2) continue;
      const geos = meshes.map((m) => { const c = m.geometry.clone(); c.applyMatrix4(m4.multiplyMatrices(inv, m.matrixWorld)); return c; });
      let merged = null;
      try { merged = mergeGeometries(geos, false); } catch (e) { merged = null; }
      geos.forEach((c) => c.dispose());
      if (!merged) continue;
      const first = meshes[0];
      const mm = new THREE.Mesh(this.addGeo(merged, list), first.material);
      mm.castShadow = first.castShadow; mm.receiveShadow = first.receiveShadow; mm.renderOrder = first.renderOrder;
      for (const m of meshes) m.parent.remove(m);
      group.add(mm);
    }
  }

  /** Box with softly rounded edges so highlights catch the corners. */
  rbox(w, h, d, mat, x = 0, y = 0, z = 0, r = 0.008, list) {
    const rr = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
    const m = new THREE.Mesh(this.addGeo(new RoundedBoxGeometry(w, h, d, 2, Math.max(0.0005, rr)), list), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  extrude(shape, depth, z0, mats, list) {
    const geo = this.addGeo(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 40 }), list);
    geo.translate(0, 0, z0);
    const m = new THREE.Mesh(geo, mats);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  clearModel() {
    if (this.model) this.scene.remove(this.model);
    this.geos.forEach((g2) => g2.dispose());
    this.geos = [];
    this.model = null;
  }

  wallShape(u0, u1, top, ops) {
    const shape = new THREE.Shape();
    const notches = ops.filter((o) => o.y <= 0.001).sort((a, b) => a.u - b.u);
    shape.moveTo(u0, 0);
    for (const n of notches) {
      shape.lineTo(n.u - n.w / 2, 0); shape.lineTo(n.u - n.w / 2, n.h);
      shape.lineTo(n.u + n.w / 2, n.h); shape.lineTo(n.u + n.w / 2, 0);
    }
    shape.lineTo(u1, 0);
    shape.lineTo(u1, top(u1));
    if (u0 < 0 && u1 > 0) shape.lineTo(0, top(0));
    shape.lineTo(u0, top(u0));
    shape.closePath();
    for (const o of ops) {
      if (o.y <= 0.001) continue;
      const p = new THREE.Path();
      if (o.kind === 'win-round') p.absarc(o.u, o.y + o.h / 2, o.w / 2, 0, Math.PI * 2, true);
      else { p.moveTo(o.u - o.w / 2, o.y); p.lineTo(o.u + o.w / 2, o.y); p.lineTo(o.u + o.w / 2, o.y + o.h); p.lineTo(o.u - o.w / 2, o.y + o.h); p.closePath(); }
      shape.holes.push(p);
    }
    return shape;
  }

  /* ---------- assembled model ---------- */

  build() {
    this.clearModel();
    const cfg = this.cfg;
    const { W, D } = dims(cfg.size);
    const R = roofGeom(cfg.roof || 'flat', W, D);
    const { list, sconce, door } = openings(cfg, W, D);
    const P = pileLayout(W, D, !!cfg.deck);
    const M = this.M;
    const model = new THREE.Group();
    this.parts = {};
    this.spot = null;
    this.pots = [];
    this.peak = R.peak;
    this.R = R;
    this.dims = { W, D };

    // foundation: pile stubs, caps, beams
    const fnd = new THREE.Group();
    fnd.userData.assembly = 'foundation';
    for (const [x, z] of P.piles) this.addPileTop(fnd, x, z);
    for (const z of P.zs) fnd.add(this.box(W - 0.2, BEAM.h, BEAM.w, M.beam, 0, CAP_TOP + BEAM.h / 2, z));
    model.add(fnd);
    this.parts.foundation = fnd;

    // floor
    const floor = new THREE.Group();
    floor.userData.assembly = 'floor';
    const fm = new THREE.Mesh(this.addGeo(new THREE.BoxGeometry(W, FLOOR_T, D)), [M.rim, M.rim, M.ceil, M.ply, M.rim, M.rim]);
    fm.position.y = FLOOR - FLOOR_T / 2;
    fm.castShadow = true; fm.receiveShadow = true;
    floor.add(fm);
    model.add(floor);
    this.parts.floor = floor;

    // walls
    const defs = [
      { id: 'front', pos: [0, FLOOR, D / 2], rotY: 0, u0: -W / 2 + 0.001, u1: W / 2 - 0.001, w2: (u) => [u, D / 2], out: [0, 0, 1], side: false },
      { id: 'rear', pos: [0, FLOOR, -D / 2], rotY: Math.PI, u0: -W / 2 + 0.001, u1: W / 2 - 0.001, w2: (u) => [-u, -D / 2], out: [0, 0, -1], side: false },
      { id: 'right', pos: [W / 2, FLOOR, 0], rotY: Math.PI / 2, u0: -D / 2 + 0.001, u1: D / 2 - 0.001, w2: (u) => [W / 2, -u], out: [1, 0, 0], side: true },
      { id: 'left', pos: [-W / 2, FLOOR, 0], rotY: -Math.PI / 2, u0: -D / 2 + 0.001, u1: D / 2 - 0.001, w2: (u) => [-W / 2, u], out: [-1, 0, 0], side: true },
    ];
    this.walls = [];
    this.wallDefs = {};
    for (const d of defs) {
      const ops = list.filter((o) => o.wall === d.id);
      const top = (u) => R.top(...d.w2(u));
      d.ops = ops; d.top = top;
      this.wallDefs[d.id] = d;
      const grp = new THREE.Group();
      grp.add(this.extrude(this.wallShape(d.u0, d.u1, top, ops), CT, -CT, [M.clad, M.cladEdge]));
      grp.add(this.extrude(this.wallShape(d.u0 + T, d.u1 - T, top, ops), T - CT, -T, [M.lining, M.lining]));
      for (const o of ops) { const u = this.buildOpening(o); u.userData.unit = true; grp.add(u); }
      if (d.id === 'front' && cfg.light) { const sc = this.buildSconce(sconce); sc.userData.unit = true; grp.add(sc); }
      d.grp = grp;
      grp.position.set(...d.pos);
      grp.rotation.y = d.rotY;
      grp.userData.assembly = 'wall-' + d.id;
      grp.userData.home = grp.position.clone();
      grp.userData.out = new THREE.Vector3(...d.out);
      model.add(grp);
      this.walls.push(grp);
    }

    if (cfg.heated) this.buildServices(defs);

    // roof
    const roof = new THREE.Group();
    roof.userData.assembly = 'roof';
    const roofMats = [M.trim, M.trim, M.trim, M.ceil, M.trim, M.trim];
    for (const sl of R.slabs) {
      const m = new THREE.Mesh(this.addGeo(new RoundedBoxGeometry(...sl.size, 2, 0.012)), roofMats);
      m.position.set(...sl.pos);
      m.rotation.set(...sl.rot);
      m.castShadow = true; m.receiveShadow = true;
      roof.add(m);
      if (sl.main && cfg.solar) m.add(this.buildSolar(sl.size));
    }
    if (R.ridge) roof.add(this.box(...R.ridge.size, M.trim, ...R.ridge.pos));
    if (cfg.pot) {
      const zc = D / 2 + R.front / 2;
      const xs = [-Math.min(0.85, W / 4), Math.min(0.85, W / 4)];
      for (const x of xs) roof.add(this.buildPot(x, FLOOR + R.top(x, zc), zc));
    }
    model.add(roof);
    this.parts.roof = roof;

    // deck or entry steps
    const deck = new THREE.Group();
    const rise = FLOOR / 3, run = 0.28;
    if (cfg.deck) {
      const bw = 0.13, gap = 0.012;
      const n = Math.floor(DECK_D / (bw + gap));
      for (let i = 0; i < n; i++) deck.add(this.rbox(W + 0.2, 0.035, bw, M.deck, 0, FLOOR - 0.0175, D / 2 + 0.01 + i * (bw + gap) + bw / 2, 0.005));
      deck.add(this.box(W - 0.1, FL.joist, DECK_D - 0.12, M.dark, 0, FLOOR - 0.035 - FL.joist / 2, D / 2 + DECK_D / 2 - 0.04));
      deck.add(this.box(W - 0.2, BEAM.h, BEAM.w, M.beam, 0, CAP_TOP + BEAM.h / 2, P.deckZ));
      for (const [x, z] of P.deckPiles) this.addPileTop(deck, x, z);
      const z0 = D / 2 + DECK_D;
      deck.add(this.rbox(1.2, 2 * rise, run, M.deck, door.u, rise, z0 + run / 2, 0.01));
      deck.add(this.rbox(1.2, rise, run, M.deck, door.u, rise / 2, z0 + run * 1.5, 0.01));
    } else {
      const sw = door.w + 0.4;
      deck.add(this.rbox(sw, 2 * rise, run, M.deck, door.u, rise, D / 2 + run / 2, 0.01));
      deck.add(this.rbox(sw, rise, run, M.deck, door.u, rise / 2, D / 2 + run * 1.5, 0.01));
    }
    model.add(deck);
    this.parts.deck = deck;

    // interior light + ground effects
    this.interior.position.set(0, FLOOR + 1.95, 0);
    this.interior.distance = Math.max(W, D) * 1.1;
    this.pool.scale.set(Math.max(2.2, door.w * 1.6) * 1.3, 3.2, 1);
    this.pool.position.set(door.u, 0.004, D / 2 + (cfg.deck ? 1.7 : 1.0));

    // fewer draw calls: merge same-material parts within each static group
    this.mergeGroup(fnd);
    this.mergeGroup(deck);
    this.mergeGroup(roof);
    for (const w of this.walls) for (const c of w.children) if (c.isGroup) this.mergeGroup(c);

    this.scene.add(model);
    this.model = model;
    this.shadowDirty = true;

    // bounds: assembled and exploded
    const keep = this.explode;
    this.explode = 1; this.applyExplode();
    this.bounds1 = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
    this.explode = 0; this.applyExplode();
    this.bounds0 = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
    this.explode = keep; this.applyExplode();

    this.contact.scale.set(W * 1.7, D * 1.7 + (cfg.deck ? 1.0 : 0), 1);
    this.contact.position.z = cfg.deck ? 0.45 : 0;
    const sc = this.sun.shadow.camera;
    const ext = this.bounds1.radius * 1.6;
    sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext;
    sc.updateProjectionMatrix();
    model.visible = !this.detail;
    this.buildPlan(defs);
    this.applyPlanVis();
    if (this.plan) this.fitOrtho();
    this.applyMode();
    this.dirty = true;
  }

  addPileTop(grp, x, z) {
    const M = this.M;
    const shaft = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(PILE.r, PILE.r, CAP_TOP - 0.012, 20)), M.galv);
    shaft.position.set(x, (CAP_TOP - 0.012) / 2, z);
    shaft.castShadow = true;
    grp.add(shaft);
    grp.add(this.box(0.2, 0.012, 0.2, M.galv, x, CAP_TOP - 0.006, z));
    for (const s of [-1, 1]) grp.add(this.box(0.15, 0.13, 0.008, M.galv, x, CAP_TOP + 0.065, z + s * (BEAM.w / 2 + 0.004)));
  }

  frame3(o, f, opts = {}) {
    const g2 = new THREE.Group();
    const M = this.M, d = 0.1, zc = -0.04;
    g2.add(this.box(o.w, f, d, M.trim, o.u, o.y + o.h - f / 2, zc));
    const sideH = opts.sill === false ? o.h - f : o.h - 2 * f;
    const sideY = opts.sill === false ? o.y + (o.h - f) / 2 : o.y + o.h / 2;
    g2.add(this.box(f, sideH, d, M.trim, o.u - o.w / 2 + f / 2, sideY, zc));
    g2.add(this.box(f, sideH, d, M.trim, o.u + o.w / 2 - f / 2, sideY, zc));
    if (opts.sill !== false) {
      g2.add(this.box(o.w, f, d, M.trim, o.u, o.y + f / 2, zc));
      if (opts.ledge) g2.add(this.box(o.w + 0.06, 0.03, 0.07, M.trim, o.u, o.y - 0.015, 0.035));
    }
    return g2;
  }

  glass(w, h, x, y, z = -0.06) {
    const m = this.box(w, h, 0.012, this.M.glass, x, y, z, false);
    m.receiveShadow = false;
    m.renderOrder = 3;
    return m;
  }

  buildOpening(o) {
    const M = this.M, g2 = new THREE.Group();
    if (o.kind === 'win-round') {
      const r = o.w / 2, cy = o.y + r;
      const ring = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(r - 0.004, r - 0.004, 0.1, 64, 1, true)), M.trimIn);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(o.u, cy, -0.04);
      ring.castShadow = true;
      g2.add(ring);
      const lip = new THREE.Mesh(this.addGeo(new THREE.RingGeometry(r - 0.001, r + 0.045, 64)), M.trim);
      lip.position.set(o.u, cy, 0.012);
      g2.add(lip);
      const gl = new THREE.Mesh(this.addGeo(new THREE.CircleGeometry(r, 64)), M.glass);
      gl.position.set(o.u, cy, -0.06);
      gl.renderOrder = 3;
      g2.add(gl);
      return g2;
    }
    if (o.kind.startsWith('win')) {
      const f = 0.05;
      g2.add(this.frame3(o, f, { ledge: o.kind === 'win-picture' }));
      g2.add(this.glass(o.w - 2 * f, o.h - 2 * f, o.u, o.y + o.h / 2));
      if (o.kind === 'win-strip') {
        const n = Math.max(1, Math.round(o.w / 0.95)) - 1;
        for (let i = 1; i <= n; i++) {
          const x = o.u - o.w / 2 + (o.w * i) / (n + 1);
          g2.add(this.box(0.04, o.h - 2 * f, 0.07, M.trim, x, o.y + o.h / 2, -0.05));
        }
      }
      return g2;
    }
    const f = o.kind === 'door-rollup' ? 0.07 : 0.05;
    g2.add(this.frame3(o, f, { sill: false }));
    const iw = o.w - 2 * f, ih = o.h - f, cy = o.y + ih / 2;
    if (o.kind === 'door-solid') {
      g2.add(this.rbox(iw - 0.006, ih - 0.006, 0.045, M.wood, o.u, cy, -0.04, 0.006));
      g2.add(this.box(0.025, 0.7, 0.03, M.steel, o.u + iw / 2 - 0.12, 1.05, 0.0));
    } else if (o.kind === 'door-french') {
      const kick = 0.3;
      g2.add(this.glass(iw, ih - kick, o.u, o.y + kick + (ih - kick) / 2));
      g2.add(this.box(iw, kick, 0.05, M.trim, o.u, o.y + kick / 2, -0.06));
      g2.add(this.box(0.09, ih, 0.06, M.trim, o.u, cy, -0.06));
      for (const s of [-1, 1]) g2.add(this.box(0.022, 0.3, 0.03, M.steel, o.u + s * 0.11, 1.05, -0.015));
    } else if (o.kind === 'door-slider') {
      g2.add(this.glass(iw, ih - 0.04, o.u, o.y + 0.04 + (ih - 0.04) / 2));
      g2.add(this.box(iw, 0.04, 0.1, M.trim, o.u, o.y + 0.02, -0.04));
      g2.add(this.box(0.055, ih, 0.08, M.trim, o.u, cy, -0.06));
      g2.add(this.box(0.02, 0.9, 0.03, M.steel, o.u - 0.09, 1.05, -0.005));
    } else if (o.kind === 'door-rollup') {
      const sh = 0.1, n = Math.floor(ih / sh);
      for (let i = 0; i < n; i++) g2.add(this.box(iw, sh - 0.012, 0.03, M.trim, o.u, o.y + i * sh + sh / 2, -0.05));
      g2.add(this.box(iw, 0.05, 0.05, M.steel, o.u, o.y + 0.025, -0.045));
    }
    return g2;
  }

  /** Heated and occupied: ductless heat pump (indoor head, outdoor unit, line set) and a hydro meter. */
  buildServices(defs) {
    const M = this.M;
    const HW = 0.82, HH = 0.29;
    const clash = (d, u, w, y, h) => d.ops.some((o) => Math.abs(o.u - u) < (o.w + w) / 2 + 0.08 && o.y < y + h / 2 + 0.08 && o.y + o.h > y - h / 2 - 0.08);
    let pick = null;
    for (const id of ['rear', 'left', 'right', 'front']) {
      const d = defs.find((x) => x.id === id);
      const lim = (d.u1 - d.u0) / 2 - T - HW / 2 - 0.1;
      for (const u of [lim, -lim, 0]) {
        const top = Math.min(d.top(u - HW / 2), d.top(u + HW / 2));
        const y = Math.min(2.15, top - 0.2 - HH / 2);
        if (y - HH / 2 < 1.7 || clash(d, u, HW, y, HH)) continue;
        pick = { d, u, y };
        break;
      }
      if (pick) break;
    }
    if (pick) {
      const { d, u, y } = pick, g2 = new THREE.Group();
      // indoor head on the inside face
      g2.add(this.rbox(HW, HH, 0.2, M.hvac, u, y, -T - 0.1, 0.03));
      g2.add(this.box(HW - 0.1, 0.012, 0.012, M.dark, u, y - HH / 2 + 0.03, -T - 0.2, false));
      // outdoor unit on pads at grade, line set cover up the wall
      const gy = -FLOOR;
      g2.add(this.box(0.95, 0.1, 0.4, M.concrete, u, gy + 0.05, 0.27));
      g2.add(this.rbox(0.8, 0.55, 0.3, M.hvac, u, gy + 0.1 + 0.275, 0.24, 0.015));
      const fan = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.012, 40)), M.dark);
      fan.rotation.x = Math.PI / 2; fan.position.set(u - 0.12, gy + 0.375, 0.395);
      g2.add(fan);
      const ring = new THREE.Mesh(this.addGeo(new THREE.RingGeometry(0.19, 0.205, 40)), M.hvacDark);
      ring.position.set(u - 0.12, gy + 0.375, 0.402);
      g2.add(ring);
      const lx = u + 0.3, y0 = gy + 0.66;
      g2.add(this.box(0.08, y - y0, 0.06, M.hvac, lx, (y0 + y) / 2, 0.03));
      g2.add(this.box(0.08, 0.08, 0.2, M.hvac, lx, y0 - 0.02, 0.12));
      d.grp.add(g2);
    }
    // hydro meter near the front corner of a side wall, about 1.6 m above grade
    for (const [id, sign] of [['right', -1], ['left', 1]]) {
      const d = defs.find((x) => x.id === id);
      const u = sign * (d.u1 - 0.32), y = 1.6 - FLOOR;
      if (clash(d, u, 0.3, y, 0.44)) continue;
      const g2 = new THREE.Group();
      g2.add(this.rbox(0.28, 0.42, 0.11, M.meter, u, y, 0.055, 0.02));
      const glass = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.1, 40)), M.meterGlass);
      glass.rotation.x = Math.PI / 2; glass.position.set(u, y + 0.04, 0.16);
      g2.add(glass);
      const dial = new THREE.Mesh(this.addGeo(new THREE.CircleGeometry(0.07, 40)), M.dial);
      dial.position.set(u, y + 0.04, 0.12);
      g2.add(dial);
      const pipe = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(0.025, 0.025, y - 0.21 + FLOOR, 16)), M.meter);
      pipe.position.set(u, (y - 0.21 - FLOOR) / 2, 0.04);
      g2.add(pipe);
      d.grp.add(g2);
      break;
    }
  }

  buildSconce(s) {
    const g2 = new THREE.Group();
    g2.add(this.box(0.1, 0.26, 0.1, this.M.trim, s.u, s.y, 0.05));
    g2.add(this.box(0.08, 0.008, 0.08, this.M.sconceEm, s.u, s.y - 0.131, 0.05, false));
    const spot = new THREE.SpotLight(0xffc68a, 0, 7, 1.0, 0.85, 2);
    spot.position.set(s.u, s.y - 0.14, 0.06);
    spot.target.position.set(s.u, -FLOOR, 1.1);
    g2.add(spot, spot.target);
    this.spot = spot;
    return g2;
  }

  buildPot(x, y, z) {
    const g2 = new THREE.Group();
    const ring = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 32)), this.M.potTrim);
    ring.position.set(x, y - 0.006, z);
    g2.add(ring);
    const disc = new THREE.Mesh(this.addGeo(new THREE.CircleGeometry(0.04, 32)), this.M.potEm);
    disc.rotation.x = Math.PI / 2;
    disc.position.set(x, y - 0.0125, z);
    g2.add(disc);
    const spot = new THREE.SpotLight(0xffd29e, 0, 7, 0.95, 0.9, 2);
    spot.position.set(x, y - 0.03, z);
    spot.target.position.set(x, 0, z + 0.7);
    g2.add(spot, spot.target);
    this.pots.push(spot);
    return g2;
  }

  buildSolar(size) {
    const g2 = new THREE.Group();
    const [sx, sy, sz] = size;
    const p = 0.95, gap = 0.04, m = 0.2;
    const nx = Math.max(1, Math.floor((sx - 2 * m + gap) / (p + gap)));
    const nz = Math.max(1, Math.floor((sz - 2 * m + gap) / (p + gap)));
    const ox = -((nx - 1) * (p + gap)) / 2, oz = -((nz - 1) * (p + gap)) / 2;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++)
      g2.add(this.box(p, 0.035, p, this.M.solar, ox + i * (p + gap), sy / 2 + 0.06, oz + j * (p + gap)));
    return g2;
  }

  applyExplode() {
    if (!this.model) return;
    this.shadowDirty = true;
    const e = this.explode, k = e * e * (3 - 2 * e);
    const lift = 0.6 * k;
    for (const w of this.walls) { w.position.copy(w.userData.home).addScaledVector(w.userData.out, k * 2.1); w.position.y += lift; }
    this.parts.floor.position.y = lift;
    this.parts.roof.position.y = k * 3.1;
    this.parts.deck.position.z = k * 3.0;
  }

  /* ---------- isolated assemblies ---------- */

  clearDetail() {
    if (!this.detail) return;
    this.scene.remove(this.detail.group);
    this.detail.geos.forEach((g2) => g2.dispose());
    this.detail.mats.forEach((m) => m.dispose());
    this.detail = null;
  }

  buildDetail(iso, entering) {
    this.clearDetail();
    this.hoverBox.visible = false;
    this.shadowDirty = true;
    if (!iso || !this.model) {
      if (this.model) this.model.visible = true;
      this.contact.visible = true;
      this.pool.visible = true;
      return;
    }
    const info = assembly(this.cfg, iso);
    const d = { group: new THREE.Group(), layers: [], geos: [], mats: [], info };
    this.detail = d;
    if (iso.indexOf('wall-') === 0) this.detailWall(d, this.wallDefs[iso.slice(5)]);
    else if (iso === 'roof') this.detailRoof(d);
    else if (iso === 'floor') this.detailFloor(d);
    else this.detailFoundation(d);

    // merge each layer's parts by material, then number the layers
    for (const L of d.layers) for (const part of L.parts) if (part.obj.isGroup) this.mergeGroup(part.obj, d.geos);
    this.shadowDirty = true;
    d.layers = d.layers.filter((L) => L.parts.some((pt) => { let c = 0; pt.obj.traverse((o) => { if (o.isMesh) c++; }); return c > 0; }));
    for (const L of d.layers) {
      L.mats = [];
      for (const part of L.parts) {
        part.base = part.obj.position.clone();
        part.obj.traverse((o) => {
          if (o.isMesh) {
            o.userData.layerN = L.n;
            for (const m of [].concat(o.material)) if (!L.mats.includes(m)) L.mats.push(m);
          }
        });
      }
      L.tag = this.makeTag(L, d);
    }
    this.model.visible = false;
    this.contact.visible = false;
    this.pool.visible = false;
    this.scene.add(d.group);
    const prevSpread = this.spread;
    this.spread = 1; this.applySpread();
    d.group.updateMatrixWorld(true);
    d.sphere = new THREE.Box3().setFromObject(d.group).getBoundingSphere(new THREE.Sphere());
    this.spread = entering ? 0 : prevSpread;
    this.applySpread();
    this.lastHighlight = null;
    this.dirty = true;
  }

  dmat(base) {
    const m = base.clone();
    this.detail.mats.push(m);
    return m;
  }

  dstd(o) {
    const m = new THREE.MeshStandardMaterial(o);
    this.detail.mats.push(m);
    return m;
  }

  layer(d, n, parts) {
    const info = d.info.layers.find((l) => l.n === n);
    if (!info || info.on === false) {
      for (const p of parts) p.obj.parent && p.obj.parent.remove(p.obj);
      return;
    }
    d.layers.push({ n, parts });
  }

  makeTag(L, d) {
    const part = L.parts[0];
    const b = new THREE.Box3();
    part.obj.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(part.obj.matrixWorld).invert();
    part.obj.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      b.union(o.geometry.boundingBox.clone().applyMatrix4(m));
    });
    if (b.isEmpty()) return null;
    const mat = new THREE.SpriteMaterial({ map: this.tagTexture(L.n, false), depthTest: false, depthWrite: false, sizeAttenuation: false, toneMapped: false, transparent: true });
    d.mats.push(mat);
    const sp = new THREE.Sprite(mat);
    sp.scale.set(0.026, 0.026, 1);
    sp.renderOrder = 30;
    sp.userData.layerN = L.n;
    const ax = part.anchorX !== undefined ? part.anchorX : b.min.x + 0.12;
    const az = part.anchorZ !== undefined ? part.anchorZ : b.max.z;
    sp.position.set(ax, b.max.y + (part.tagUp || 0.2), az);
    part.obj.add(sp);
    return sp;
  }

  tagTexture(n, hot) {
    const k = n + (hot ? 'h' : '');
    if (!this.tagTex[k]) {
      const t = new THREE.CanvasTexture(texTag(n, hot));
      t.colorSpace = THREE.SRGBColorSpace;
      this.tagTex[k] = t;
    }
    return this.tagTex[k];
  }

  applySpread() {
    if (!this.detail) return;
    this.shadowDirty = true;
    const e = this.spread, k = e * e * (3 - 2 * e);
    const n = this.detail.layers.length;
    this.detail.layers.forEach((L, j) => {
      for (const p of L.parts) {
        const rank = p.reverse ? n - 1 - j : j;
        p.obj.position.copy(p.base).addScaledVector(p.dir, rank * k);
      }
    });
  }

  highlight(n) {
    if (!this.detail || this.lastHighlight === n) return;
    this.lastHighlight = n;
    for (const L of this.detail.layers) {
      const on = n < 0 || L.n === n;
      for (const m of L.mats) {
        if (m.userData.baseT === undefined) m.userData.baseT = m.transparent;
        if (m.userData.baseO === undefined) m.userData.baseO = m.opacity;
        const t = on ? m.userData.baseT : true;
        if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; }
        m.opacity = on ? m.userData.baseO : 0.1;
        m.depthWrite = on && !m.userData.baseT;
      }
      if (L.tag) {
        L.tag.material.map = this.tagTexture(L.n, n >= 0 && L.n === n);
        L.tag.material.opacity = on ? 1 : 0.35;
        L.tag.material.needsUpdate = true;
      }
    }
    this.dirty = true;
  }

  /* walls: interior to exterior */
  detailWall(d, def) {
    const cfg = this.cfg, gl = d.geos;
    const { u0, u1, top, ops, side } = def;
    const grp = d.group;
    grp.position.set(...def.pos);
    grp.rotation.y = def.rotY;
    const dir = new THREE.Vector3(0, 0.2, 1.05);
    const eSheath = WL.clad + WL.air;
    const eCore = side ? T - WL.drywall - WL.vb : eSheath + WL.sheath;
    const zClad = -WL.clad, zAir = zClad - WL.air, zSh = zAir - WL.sheath, zSt = zSh - WL.studs, zVb = zSt - WL.vb, zDw = zVb - WL.drywall;
    const part = (obj) => { grp.add(obj); return [{ obj, dir, anchorX: u0 + 0.15 }]; };

    const mDry = this.dstd({ color: '#ecebe6', roughness: 0.95 });
    const mVb = this.dstd({ color: '#cfe0e6', roughness: 0.25, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    const mStud = this.dstd({ color: '#d9bd8f', roughness: 0.82, map: this.tex('grain') });
    const mBatt = this.dstd({ color: '#e7cf8c', roughness: 1, map: this.tex('batt') });
    const mZip = this.dstd({ color: '#5e7a4d', roughness: 0.8, map: this.tex('osb') });
    const mFoam = this.dstd({ color: '#e9e1c6', roughness: 0.9 });
    const mStrap = this.dstd({ color: '#c49a6c', roughness: 0.85, map: this.tex('grain') });
    const mClad = this.dmat(this.M.clad);
    const mCladE = this.dmat(this.M.cladEdge);

    this.layer(d, 1, part(this.extrude(this.wallShape(u0 + T, u1 - T, top, ops), WL.drywall, zDw, [mDry, mDry], gl)));
    this.layer(d, 2, part(this.extrude(this.wallShape(u0 + T, u1 - T, top, ops), WL.vb, zVb, [mVb, mVb], gl)));
    const fr = this.frameWall(u0 + eCore, u1 - eCore, top, ops, mStud, WL.studs, zSt + WL.studs / 2, gl);
    this.layer(d, 3, part(fr.group));
    this.layer(d, 4, part(this.battWall(fr, u0 + eCore, u1 - eCore, top, mBatt, WL.studs - 0.008, zSt + WL.studs / 2, gl)));
    this.layer(d, 5, part(this.extrude(this.wallShape(u0 + eSheath, u1 - eSheath, top, ops), WL.sheath, zSh, [mZip, mFoam], gl)));
    this.layer(d, 6, part(this.strapWall(u0, u1, top, ops, false, mStrap, zAir + WL.air / 2, WL.air, gl)));
    this.layer(d, 7, part(this.extrude(this.wallShape(u0, u1, top, ops), WL.clad, zClad, [mClad, mCladE], gl)));

    const out = new THREE.Vector3(...def.out);
    const az = Math.atan2(out.x, out.z) * 180 / Math.PI;
    d.view = { az: az + 52, el: 16 };
  }

  frameWall(a, b, top, ops, mat, depth, zc, gl) {
    const g2 = new THREE.Group();
    const PL = 2 * S;
    const slope = (u) => { const l = Math.max(a, u - 0.01), r = Math.min(b, u + 0.01); return (top(r) - top(l)) / (r - l); };
    const pb = (u) => top(u) - PL * Math.sqrt(1 + slope(u) ** 2);
    const add = (w, h, x, y) => { if (w > 0.005 && h > 0.005) g2.add(this.box(w, h, depth, mat, x, y, zc, true, gl)); };
    const stud = (u, y0, y1) => add(S, y1 - y0, u, (y0 + y1) / 2);
    // bottom plate, cut at doors
    let cur = a;
    for (const o of ops.filter((p) => p.y <= 0.001).sort((p, q) => p.u - q.u)) {
      add(o.u - o.w / 2 - cur, S, (cur + o.u - o.w / 2) / 2, S / 2);
      cur = o.u + o.w / 2;
    }
    add(b - cur, S, (cur + b) / 2, S / 2);
    // double top plate following the roof line
    const pts = [a]; if (a < 0 && b > 0) pts.push(0); pts.push(b);
    for (let i = 0; i < pts.length - 1; i++) {
      const ua = pts[i], ub = pts[i + 1], ha = top(ua), hb = top(ub);
      const L = Math.hypot(ub - ua, hb - ha), ang = Math.atan2(hb - ha, ub - ua);
      const m = this.box(L, PL, depth, mat, (ua + ub) / 2 + Math.sin(ang) * PL / 2, (ha + hb) / 2 - Math.cos(ang) * PL / 2, zc, true, gl);
      m.rotation.z = ang;
      g2.add(m);
    }
    const members = [];
    const rough = ops.map((o) => ({ o, l: o.u - o.w / 2, r: o.u + o.w / 2 }));
    const grid = [];
    for (let u = a + S / 2; u < b - S / 2; u += OC) grid.push(u);
    grid.push(b - S / 2);
    for (const u of grid) {
      if (rough.some((R) => u > R.l - 3 * S && u < R.r + 3 * S)) continue;
      stud(u, S, pb(u)); members.push(u);
    }
    for (const R of rough) {
      const o = R.o, head = o.y + o.h;
      for (const s of [-1, 1]) {
        const uj = o.u + s * (o.w / 2 + S / 2), uk = o.u + s * (o.w / 2 + 1.5 * S);
        stud(uj, S, head); members.push(uj);
        stud(uk, S, pb(uk)); members.push(uk);
      }
      const room = Math.min(pb(R.l - S), pb(R.r + S), pb(o.u)) - head;
      const hh = Math.min(9.25 * IN, room);
      if (hh > 0.02) add(o.w + 2 * S, hh, o.u, head + hh / 2);
      R.hdrTop = head + Math.max(0, hh);
      if (o.y > 0.001) add(o.w, S, o.u, o.y - S / 2);
      for (let u = R.l + OC / 2; u < R.r - S; u += OC) {
        if (o.y > 0.001) stud(u, S, o.y - S);
        if (pb(u) - R.hdrTop > 0.04) stud(u, R.hdrTop, pb(u));
      }
    }
    return { group: g2, members: members.sort((p, q) => p - q), pb, rough };
  }

  battWall(fr, a, b, top, mat, depth, zc, gl) {
    const g2 = new THREE.Group();
    const ms = [a - S / 2, ...fr.members, b + S / 2];
    const add = (w, h, x, y) => { if (w > 0.03 && h > 0.03) g2.add(this.box(w, h, depth, mat, x, y, zc, true, gl)); };
    for (let i = 0; i < ms.length - 1; i++) {
      const ba = ms[i] + S / 2 + 0.002, bb = ms[i + 1] - S / 2 - 0.002;
      if (bb - ba < 0.03) continue;
      const uc = (ba + bb) / 2, w = bb - ba;
      const topY = Math.min(fr.pb(ba), fr.pb(bb)) - 0.004;
      const R = fr.rough.find((q) => uc > q.l && uc < q.r);
      if (!R) { add(w, topY - S - 0.004, uc, (S + topY) / 2); continue; }
      if (R.o.y > 0.001) add(w, R.o.y - 2 * S - 0.004, uc, (S + R.o.y - S) / 2);
      if (topY - R.hdrTop > 0.03) add(w, topY - R.hdrTop - 0.004, uc, (R.hdrTop + topY) / 2);
    }
    return g2;
  }

  strapWall(u0, u1, top, ops, horizontal, mat, zc, depth, gl) {
    const g2 = new THREE.Group();
    const SW = 2.5 * IN;
    const blocked = (ua, ub, y0, y1) => ops.some((o) => ub > o.u - o.w / 2 - 0.02 && ua < o.u + o.w / 2 + 0.02 && y1 > o.y - 0.02 && y0 < o.y + o.h + 0.02);
    const add = (w, h, x, y) => { if (w > 0.02 && h > 0.02 && Math.max(w, h) > 0.08) g2.add(this.box(w, h, depth, mat, x, y, zc, true, gl)); };
    let maxTop = 0;
    for (let u = u0; u <= u1; u += 0.05) maxTop = Math.max(maxTop, top(u));
    const step = 0.02;
    if (horizontal) {
      for (let y = 0.04; y + SW < maxTop - 0.02; y += OC) {
        let start = null;
        for (let u = u0 + 0.01; u <= u1 - 0.01 + 1e-9; u += step) {
          const ok = top(u) > y + SW + 0.015 && !blocked(u - step / 2, u + step / 2, y, y + SW);
          const last = u + step > u1 - 0.01;
          if (ok && start === null) start = u;
          if (start !== null && (!ok || last)) { const end = ok ? u : u - step; add(end - start, SW, (start + end) / 2, y + SW / 2); start = null; }
        }
      }
    } else {
      const us = [];
      for (let u = u0 + SW / 2 + 0.01; u < u1 - SW / 2 - 0.01; u += OC) us.push(u);
      us.push(u1 - SW / 2 - 0.01);
      for (const u of us) {
        const ceil = Math.min(top(u - SW / 2), top(u + SW / 2)) - 0.015;
        let start = null;
        for (let y = 0.01; y <= ceil + 1e-9; y += step) {
          const ok = !blocked(u - SW / 2, u + SW / 2, y - step / 2, y + step / 2);
          const last = y + step > ceil;
          if (ok && start === null) start = y;
          if (start !== null && (!ok || last)) { const end = ok ? y : y - step; add(SW, end - start, u, (start + end) / 2); start = null; }
        }
      }
    }
    return g2;
  }

  /* roof: interior to exterior, per slab */
  detailRoof(d) {
    const cfg = this.cfg, gl = d.geos, R = this.R;
    const { W, D } = this.dims;
    const flat = cfg.roof === 'flat';
    const slopeX = cfg.roof === 'gable';
    const mDry = this.dstd({ color: '#ecebe6', roughness: 0.95 });
    const mVb = this.dstd({ color: '#cfe0e6', roughness: 0.25, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    const mRaf = this.dstd({ color: '#d9bd8f', roughness: 0.82, map: this.tex('grain') });
    const mBatt = this.dstd({ color: '#e7cf8c', roughness: 1, map: this.tex('batt') });
    const mZip = this.dstd({ color: '#7a3b33', roughness: 0.8, map: this.tex('osb') });
    const mStrap = this.dstd({ color: '#c49a6c', roughness: 0.85, map: this.tex('grain') });
    const mTaper = this.dstd({ color: '#e8dfbf', roughness: 0.9 });
    const mMem = this.dstd({ color: '#262626', roughness: 0.75 });
    const mMetal = this.dmat(this.M.trim);
    const buckets = {};
    const put = (n, obj, dir, extra) => { (buckets[n] = buckets[n] || []).push(Object.assign({ obj, dir }, extra || {})); };

    R.slabs.forEach((sl, si) => {
      const fr = new THREE.Group();
      fr.position.set(...sl.pos);
      fr.rotation.set(...sl.rot);
      d.group.add(fr);
      const [sx, , sz] = sl.size;
      // every layer rises straight up so the roof keeps its shape as it comes apart
      const dir = new THREE.Vector3(0, 0.85, 0).applyQuaternion(fr.quaternion.clone().invert());
      const tagX = -sx / 2 + 0.25;
      const put0 = put;
      const putS = (n, obj) => put0(n, obj, dir, { anchorX: tagX, anchorZ: sz / 2, tagUp: 0.14 });
      // interior footprint in slab coordinates
      fr.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(fr.matrixWorld).invert();
      const s = Math.sign(sl.pos[0]) || 1;
      const xr = slopeX ? (s > 0 ? [0, W / 2 - T] : [-(W / 2 - T), 0]) : [-(W / 2 - T), W / 2 - T];
      const zr = [-(D / 2 - T), D / 2 - T];
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const x of xr) for (const z of zr) {
        const p = new THREE.Vector3(x, FLOOR + R.top(x, z), z).applyMatrix4(inv);
        x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
      }
      const ix = (x0 + x1) / 2, iz = (z0 + z1) / 2, iw = x1 - x0, id = z1 - z0;
      let y = -TH / 2;
      const grpAt = () => { const g2 = new THREE.Group(); fr.add(g2); return g2; };
      // 1 drywall, 2 vb
      let gp = grpAt(); gp.add(this.box(iw, RF.drywall, id, mDry, ix, y + RF.drywall / 2, iz, true, gl)); putS(1, gp); y += RF.drywall;
      gp = grpAt(); gp.add(this.box(iw, RF.vb, id, mVb, ix, y + RF.vb / 2, iz, false, gl)); putS(2, gp); y += RF.vb;
      // 3 rafters, 4 batt
      const yc = y + RF.rafter / 2;
      gp = grpAt();
      const across = slopeX ? sz : sx;
      const pos = [];
      for (let c = -across / 2 + S / 2 + 0.01; c < across / 2 - S / 2 - 0.01; c += OC) pos.push(c);
      pos.push(across / 2 - S / 2 - 0.01);
      for (const c of pos) gp.add(slopeX ? this.box(sx, RF.rafter, S, mRaf, 0, yc, c, true, gl) : this.box(S, RF.rafter, sz, mRaf, c, yc, 0, true, gl));
      putS(3, gp);
      gp = grpAt();
      for (let i = 0; i < pos.length - 1; i++) {
        let a = pos[i] + S / 2 + 0.002, b = pos[i + 1] - S / 2 - 0.002;
        const lo = slopeX ? z0 : x0, hi = slopeX ? z1 : x1;
        a = Math.max(a, lo); b = Math.min(b, hi);
        if (b - a < 0.03) continue;
        const c = (a + b) / 2, w = b - a;
        if (slopeX) gp.add(this.box(iw, RF.rafter - 0.008, w, mBatt, ix, yc, c, true, gl));
        else gp.add(this.box(w, RF.rafter - 0.008, id, mBatt, c, yc, iz, true, gl));
      }
      putS(4, gp);
      y += RF.rafter;
      // 5 sheathing
      gp = grpAt(); gp.add(this.box(sx, RF.sheath, sz, mZip, 0, y + RF.sheath / 2, 0, true, gl)); putS(5, gp); y += RF.sheath;
      const rest = TH / 2 - y;
      if (flat) {
        gp = grpAt(); gp.add(this.box(sx - 0.03, rest - 0.009, sz - 0.03, mTaper, 0, y + (rest - 0.009) / 2, 0, true, gl)); putS(6, gp);
        gp = grpAt(); gp.add(this.box(sx, 0.009, sz, mMem, 0, TH / 2 - 0.0045, 0, true, gl)); putS(7, gp);
      } else {
        gp = grpAt();
        const along = slopeX ? sx : sz;
        for (let c = -along / 2 + 0.06; c < along / 2; c += 0.6)
          gp.add(slopeX ? this.box(3.5 * IN, RF.strap, sz, mStrap, c, y + RF.strap / 2, 0, true, gl) : this.box(sx, RF.strap, 3.5 * IN, mStrap, 0, y + RF.strap / 2, c, true, gl));
        putS(6, gp); y += RF.strap;
        gp = grpAt();
        gp.add(this.box(sx, 0.004, sz, mMetal, 0, y + 0.002, 0, true, gl));
        const ribH = TH / 2 - y - 0.004;
        for (let c = -across / 2 + 0.2; c < across / 2 - 0.05; c += 0.42)
          gp.add(slopeX ? this.box(sx, ribH, 0.014, mMetal, 0, y + 0.004 + ribH / 2, c, true, gl) : this.box(0.014, ribH, sz, mMetal, c, y + 0.004 + ribH / 2, 0, true, gl));
        putS(7, gp);
      }
    });
    if (R.ridge) {
      const rg = new THREE.Group();
      rg.add(this.box(...R.ridge.size, mMetal, ...R.ridge.pos, true, gl));
      d.group.add(rg);
      put(7, rg, new THREE.Vector3(0, 0.85, 0));
    }
    for (let n = 1; n <= 7; n++) if (buckets[n]) this.layer(d, n, buckets[n]);
    d.view = { az: 34, el: 22 };
  }

  /* floor: top to bottom */
  detailFloor(d) {
    const gl = d.geos;
    const { W, D } = this.dims;
    const mPly = this.dstd({ color: '#d4b484', roughness: 0.85, map: this.tex('grain') });
    const mJ = this.dstd({ color: '#d9bd8f', roughness: 0.82, map: this.tex('grain') });
    const mBatt = this.dstd({ color: '#e7cf8c', roughness: 1, map: this.tex('batt') });
    const mUnder = this.dstd({ color: '#c9a878', roughness: 0.88, map: this.tex('grain') });
    const dir = new THREE.Vector3(0, 0.75, -0.5);
    const P = (obj) => { d.group.add(obj); return [{ obj, dir, reverse: true, anchorX: -W / 2 + 0.15, anchorZ: D / 2, tagUp: 0.14 }]; };
    const top = FLOOR, yJ = top - FL.sub - FL.joist / 2;
    let gp = new THREE.Group(); gp.add(this.box(W, FL.sub, D, mPly, 0, top - FL.sub / 2, 0, true, gl));
    this.layer(d, 1, P(gp));
    gp = new THREE.Group();
    const xs = [];
    for (let x = -W / 2 + S / 2; x < W / 2 - S / 2; x += OC) xs.push(x);
    xs.push(W / 2 - S / 2);
    for (const x of xs) gp.add(this.box(S, FL.joist, D - 2 * S, mJ, x, yJ, 0, true, gl));
    for (const s of [-1, 1]) gp.add(this.box(W, FL.joist, S, mJ, 0, yJ, s * (D / 2 - S / 2), true, gl));
    this.layer(d, 2, P(gp));
    gp = new THREE.Group();
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i] + S / 2 + 0.002, b = xs[i + 1] - S / 2 - 0.002;
      if (b - a > 0.03) gp.add(this.box(b - a, FL.joist - 0.008, D - 2 * S - 0.01, mBatt, (a + b) / 2, yJ, 0, true, gl));
    }
    this.layer(d, 3, P(gp));
    gp = new THREE.Group(); gp.add(this.box(W, FL.under, D, mUnder, 0, top - FLOOR_T + FL.under / 2, 0, true, gl));
    this.layer(d, 4, P(gp));
    d.view = { az: 32, el: 30 };
  }

  /* foundation: top to bottom, full pile length shown */
  detailFoundation(d) {
    const gl = d.geos;
    const { W, D } = this.dims;
    const P = pileLayout(W, D, false);
    const mBeam = this.dmat(this.M.beam);
    const mG = this.dstd({ color: '#a5a9ac', roughness: 0.42, metalness: 0.85, side: THREE.DoubleSide });
    const mCap = this.dstd({ color: '#9da1a4', roughness: 0.45, metalness: 0.85 });
    const dir = new THREE.Vector3(0, 0.95, 0);
    const part = (obj) => { d.group.add(obj); return [{ obj, dir, reverse: true }]; };
    let gp = new THREE.Group();
    for (const z of P.zs) for (const s of [-1, 1]) gp.add(this.box(W - 0.2, BEAM.h, S - 0.002, mBeam, 0, CAP_TOP + BEAM.h / 2, z + s * S / 2, true, gl));
    this.layer(d, 1, part(gp));
    gp = new THREE.Group();
    for (const [x, z] of P.piles) {
      gp.add(this.box(0.2, 0.012, 0.2, mCap, x, CAP_TOP - 0.006, z, true, gl));
      for (const s of [-1, 1]) gp.add(this.box(0.15, 0.13, 0.008, mCap, x, CAP_TOP + 0.065, z + s * (BEAM.w / 2 + 0.004), true, gl));
    }
    this.layer(d, 2, part(gp));
    gp = new THREE.Group();
    const len = CAP_TOP - 0.012 + PILE.depth;
    for (const [x, z] of P.piles) {
      const sh = new THREE.Mesh(this.addGeo(new THREE.CylinderGeometry(PILE.r, PILE.r, len, 20), gl), mG);
      sh.position.set(x, CAP_TOP - 0.012 - len / 2, z); sh.castShadow = true;
      gp.add(sh);
      const tip = new THREE.Mesh(this.addGeo(new THREE.ConeGeometry(PILE.r, 0.16, 20), gl), mG);
      tip.rotation.x = Math.PI; tip.position.set(x, -PILE.depth - 0.08, z);
      gp.add(tip);
      [[5 * IN, -PILE.depth + 0.25], [6 * IN, -PILE.depth + 0.95]].forEach(([r, y]) => {
        const hx = new THREE.Mesh(this.addGeo(helixGeometry(PILE.r, r, 3 * IN), gl), mG);
        hx.position.set(x, y, z); hx.castShadow = true;
        gp.add(hx);
      });
    }
    this.layer(d, 3, part(gp));
    // grade reference
    const grade = new THREE.Mesh(this.addGeo(new THREE.PlaneGeometry(W + 2.4, D + 2.4), gl), this.dstd({ color: '#8b7d66', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    grade.rotation.x = -Math.PI / 2; grade.position.y = 0.001; grade.renderOrder = 4;
    d.group.add(grade);
    const lt = new THREE.CanvasTexture(texLabel('GRADE'));
    lt.colorSpace = THREE.SRGBColorSpace;
    const lm = new THREE.SpriteMaterial({ map: lt, depthTest: false, sizeAttenuation: false, toneMapped: false });
    d.mats.push(lm);
    d.geos.push(lt);
    const lab = new THREE.Sprite(lm);
    lab.scale.set(0.064, 0.016, 1);
    lab.position.set(-(W / 2 + 1.1), 0.05, D / 2 + 1.1);
    lab.renderOrder = 30;
    d.group.add(lab);
    d.view = { az: 30, el: 14 };
  }

  /* ---------- lighting ---------- */

  applyMode() {
    const p = this.mode, M = this.M;
    this.hemi.intensity = p.hemi;
    this.hemi.color.copy(p.hemiSky);
    this.hemi.groundColor.copy(p.hemiGround);
    this.sun.intensity = p.sun;
    this.sun.color.copy(p.sunColor);
    const tg = this.bounds0 ? this.bounds0.center : new THREE.Vector3();
    this.sun.position.copy(tg).add(p.sunPos);
    this.sun.target.position.copy(tg);
    this.interior.intensity = p.interior;
    this.interior.visible = p.interior > 0.02;
    this.shadowDirty = true;
    M.glass.emissiveIntensity = p.glassEm * 0.55;
    M.glass.opacity = 0.62 - p.glow * 0.28;
    M.sconceEm.emissiveIntensity = p.sconce > 0 ? p.sconce * 0.35 : 0;
    M.potEm.color.setRGB(0.16 + p.glow * 1.4, 0.16 + p.glow * 1.15, 0.16 + p.glow * 0.8);
    if (this.spot) { this.spot.intensity = this.cfg.light ? p.sconce : 0; this.spot.visible = this.spot.intensity > 0.02; }
    for (const s of this.pots || []) { s.intensity = p.pot; s.visible = p.pot > 0.02; }
    this.ground.material.opacity = p.shadow;
    this.pool.material.opacity = p.glow * 0.55;
    this.renderer.toneMappingExposure = p.exposure;
    this.scene.environmentIntensity = p.env;
    const ink = this.cfg.mode === 'night' ? '#d8d5ce' : '#111111';
    M.poche.color.set(ink);
    M.planLine.color.set(this.cfg.mode === 'night' ? '#d8d5ce' : '#2b2b2b');
    M.trim.envMapIntensity = M.trimIn.envMapIntensity = p.env * 0.5;
    M.galv.envMapIntensity = p.env;
    M.glass.envMapIntensity = p.glassEnv;
  }

  /* ---------- loop ---------- */

  loop(now) {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    let busy = false;

    const k = 1 - Math.exp(-dt * 4.5);
    const a = this.mode, b = this.modeTarget;
    let diff = 0;
    for (const key of ['hemi', 'sun', 'env', 'glassEnv', 'interior', 'glassEm', 'sconce', 'pot', 'shadow', 'exposure', 'glow']) {
      diff += Math.abs(b[key] - a[key]);
      a[key] += (b[key] - a[key]) * k;
    }
    a.hemiSky.lerp(b.hemiSky, k); a.hemiGround.lerp(b.hemiGround, k); a.sunColor.lerp(b.sunColor, k); a.sunPos.lerp(b.sunPos, k);
    diff += a.sunPos.distanceTo(b.sunPos);
    if (diff > 0.002) { this.applyMode(); busy = true; }

    if (Math.abs(this.explodeTarget - this.explode) > 0.0005) {
      const step = dt / 0.9;
      this.explode += Math.sign(this.explodeTarget - this.explode) * Math.min(step, Math.abs(this.explodeTarget - this.explode));
      this.applyExplode();
      busy = true;
    }

    if (this.detail && Math.abs(this.spreadTarget - this.spread) > 0.0005) {
      if (this.spreadDelay === undefined) this.spreadDelay = 0.25;
      this.spreadDelay -= dt;
      if (this.spreadDelay <= 0) {
        const step = dt / 1.1;
        this.spread += Math.sign(this.spreadTarget - this.spread) * Math.min(step, Math.abs(this.spreadTarget - this.spread));
        this.applySpread();
      }
      busy = true;
    } else this.spreadDelay = undefined;

    if (this.camTween) {
      const c = this.camTween;
      c.t = Math.min(1, c.t + dt / c.dur);
      const e = c.t < 0.5 ? 4 * c.t * c.t * c.t : 1 - Math.pow(-2 * c.t + 2, 3) / 2;
      this.controls.target.lerpVectors(c.tFrom, c.tTo, e);
      this.setSpherical({ r: c.from.r + (c.to.r - c.from.r) * e, theta: c.from.theta + (c.to.theta - c.from.theta) * e, phi: c.from.phi + (c.to.phi - c.from.phi) * e });
      if (c.t >= 1) this.camTween = null;
      busy = true;
    }

    const moved = this.plan ? false : this.controls.update();
    if (!this.plan && !this.down && (this.ptrDirty || (busy && this.ptrIn))) this.updateHover();
    const motion = moved || busy;
    if (motion) {
      this.lastMotion = now;
      this.ft = this.ft * 0.85 + dt * 0.15;
      if (++this.motionFrames > 10 && this.ft > 0.024 && this.pr > 1) {
        this.setPR(Math.max(1, this.pr * 0.75));
        this.motionFrames = 0;
        this.ft = 1 / 60;
      }
    } else {
      this.motionFrames = 0;
      if (this.pr < this.maxPR && now - this.lastMotion > 350) { this.setPR(this.maxPR); this.ft = 1 / 60; }
    }
    if (motion || this.dirty) {
      if (this.shadowDirty) { this.renderer.shadowMap.needsUpdate = true; this.shadowDirty = false; }
      this.renderer.render(this.scene, this.plan ? this.ortho : this.camera);
      this.dirty = false;
      if (!this.readyFired) { this.readyFired = true; if (this.opts.onReady) this.opts.onReady(); }
    }
  }
}

Viewer.prototype.setPR = function (pr) {
  this.pr = pr;
  this.renderer.setPixelRatio(pr);
  this.dirty = true;
};

export function create(canvasEl, opts) {
  return new Viewer(canvasEl, opts);
}
