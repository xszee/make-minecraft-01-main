// The game's whole art direction, painted in code: a 4x4 atlas of 16x16 pixel tiles (turf, soil, rock,
// bark, canopy, crystal, bedrock) made on a canvas at load. No image file is loaded, so the game makes
// no request and its look stays its own.
import { createRandom } from './random.js';

const THREE = window.THREE;
const TILE = 16;
const GRID = 4;

const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
const css = (rgb) => `rgb(${clamp(rgb[0]) | 0},${clamp(rgb[1]) | 0},${clamp(rgb[2]) | 0})`;

function jitter(base, spread, random) {
  const n = (random() - 0.5) * spread;
  return [base[0] + n, base[1] + n, base[2] + n];
}

/** Paint every tile of the atlas and wrap it in a nearest-filtered texture. */
export function createAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = TILE * GRID;
  canvas.height = TILE * GRID;
  const ctx = canvas.getContext('2d');
  const random = createRandom(0x51ed270b);

  const px = (tile, x, y, color) => {
    ctx.fillStyle = color;
    ctx.fillRect((tile % GRID) * TILE + x, ((tile / GRID) | 0) * TILE + y, 1, 1);
  };
  const fillNoise = (tile, base, spread) => {
    for (let y = 0; y < TILE; y += 1) {
      for (let x = 0; x < TILE; x += 1) px(tile, x, y, css(jitter(base, spread, random)));
    }
  };

  // 0: turf, seen from above. 1: turf's side, a grass lip over soil. 2: soil.
  fillNoise(0, [104, 176, 74], 34);
  for (let i = 0; i < 26; i += 1) px(0, (random() * TILE) | 0, (random() * TILE) | 0, css(jitter([132, 200, 92], 20, random)));
  fillNoise(2, [132, 86, 52], 28);
  for (let y = 0; y < TILE; y += 1) {
    const lip = 4 + (y === 4 ? ((random() * 3) | 0) : 0);
    for (let x = 0; x < TILE; x += 1) {
      const grass = y < lip - (x % 4 === 0 ? 1 : 0);
      px(1, x, y, css(jitter(grass ? [94, 166, 70] : [130, 86, 52], grass ? 26 : 24, random)));
    }
  }

  // 3: rock, with a few darker seams.
  fillNoise(3, [140, 147, 160], 26);
  for (let seam = 0; seam < 5; seam += 1) {
    let y = (random() * TILE) | 0;
    for (let x = 0; x < TILE; x += 1) {
      px(3, x, y, css(jitter([112, 119, 132], 12, random)));
      if (random() < 0.35) y = Math.min(TILE - 1, Math.max(0, y + (random() < 0.5 ? -1 : 1)));
    }
  }

  // 4: bark's cut face (rings). 5: bark's side (streaks).
  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) {
      const ring = Math.hypot(x - 7.5, y - 7.5);
      const band = Math.sin(ring * 2.3) > 0.1 ? [126, 92, 58] : [104, 74, 46];
      px(4, x, y, css(jitter(band, 16, random)));
      const streak = Math.sin(x * 1.9 + 0.4) > 0.45 ? 1 : 0;
      px(5, x, y, css(jitter(streak ? [96, 68, 42] : [122, 88, 56], 14, random)));
    }
  }

  // 6: canopy, dark leaves with gaps. 7: crystal, bright faceted veins. 8: bedrock, near-black stone.
  fillNoise(6, [56, 122, 66], 30);
  for (let i = 0; i < 30; i += 1) px(6, (random() * TILE) | 0, (random() * TILE) | 0, css(jitter([34, 84, 48], 14, random)));
  for (let y = 0; y < TILE; y += 1) {
    for (let x = 0; x < TILE; x += 1) {
      const facet = Math.sin((x + y) * 0.9) * Math.cos((x - y) * 0.7);
      const warm = facet > 0.2;
      const base = warm ? [176, 126, 255] : [92, 238, 255];
      px(7, x, y, css(jitter(facet > 0.72 ? [236, 250, 255] : base, 22, random)));
    }
  }
  fillNoise(8, [48, 52, 64], 18);
  for (let i = 0; i < 22; i += 1) px(8, (random() * TILE) | 0, (random() * TILE) | 0, css(jitter([74, 80, 96], 14, random)));

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** The uv rectangle of atlas tile `index`, inset a hair so neighbouring tiles never bleed in. */
export function tileUV(index, uv) {
  const inset = 0.002;
  const col = index % GRID;
  const row = (index / GRID) | 0;
  const u0 = col / GRID + inset;
  const u1 = (col + 1) / GRID - inset;
  const v1 = 1 - row / GRID - inset;
  const v0 = 1 - (row + 1) / GRID + inset;
  uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
}
