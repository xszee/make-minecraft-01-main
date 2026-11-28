// The floating island: one seeded height field of turf, soil, rock and a bedrock core, trees on its
// back, then the whole thing mirrored across y = 8 into the upside-down island overhead. Eight crystals
// float in the gap between the two, and the mirror is what makes them reachable: flip gravity and the
// far island becomes the floor. `generate(seed)` builds a fresh island in place, which is what a
// restart uses — no page reload, no new objects for the mesher or the body to relearn.
import { AIR, BEDROCK, BLOCKS, CRYSTAL, DIRT, GRASS, LEAVES, STONE, WOOD, WORLD, CRYSTALS } from './config.js';
import { between, createRandom, pick } from './random.js';

export function createWorld(seed) {
  const { size, minY, maxY, radius, depth, mirrorY } = WORLD;
  const half = size / 2;
  const columns = size * size;
  const cells = new Uint8Array(columns * (maxY - minY));
  const tops = new Int16Array(columns);

  let random = createRandom(seed);
  let hillA = 0;
  let hillB = 0;
  let hillC = 0;
  let wobbleA = 0;
  let wobbleB = 0;

  const column = (x, z) => (z + half) * size + (x + half);
  const index = (x, y, z) => (y - minY) * columns + column(x, z);
  const inside = (x, y, z) => x >= -half && x < half && z >= -half && z < half && y >= minY && y < maxY;

  const get = (x, y, z) => (inside(x, y, z) ? cells[index(x, y, z)] : AIR);
  const isSolid = (x, y, z) => BLOCKS[get(x, y, z)].solid;
  function set(x, y, z, id) {
    if (inside(x, y, z)) cells[index(x, y, z)] = id;
  }

  /** The block y of the top block of the bottom island's column, or minY when the column is void. */
  function topAt(x, z) {
    const ix = Math.max(-half, Math.min(half - 1, Math.floor(x)));
    const iz = Math.max(-half, Math.min(half - 1, Math.floor(z)));
    const value = tops[column(ix, iz)];
    return value === 0 ? minY : value;
  }

  /** The island's outline: a ragged disc, its rim pulled down and thinned so the edge is a cliff. */
  function shapeAt(x, z) {
    const rr = Math.hypot(x, z) / radius;
    const angle = Math.atan2(z, x);
    const wobble = 0.06 * Math.sin(angle * 3 + wobbleA) + 0.04 * Math.sin(angle * 7 + wobbleB);
    if (rr > 1 + wobble) return null;
    const hills = 1.05 * Math.sin(x * 0.26 + hillA) * Math.cos(z * 0.22 + hillB) + 0.85 * Math.sin((x + z) * 0.13 + hillC) + 0.35;
    const drop = Math.max(0, rr - 0.66) * 13;
    const top = Math.max(-2, Math.min(2, Math.round(hills - drop)));
    const deep = Math.max(4, depth - Math.round(Math.max(0, rr - 0.5) * 14));
    return { rr, top, deep };
  }

  function generateTerrain() {
    cells.fill(AIR);
    tops.fill(0);
    for (let x = -half; x < half; x += 1) {
      for (let z = -half; z < half; z += 1) {
        const shape = shapeAt(x, z);
        if (!shape) continue;
        tops[column(x, z)] = shape.top + 1;
        for (let d = 0; d < shape.deep; d += 1) {
          let id = d === 0 ? GRASS : d < 4 ? DIRT : STONE;
          if (d >= shape.deep - 2) id = BEDROCK;
          else if (shape.rr < 0.24 && d >= shape.deep - 5) id = BEDROCK;
          set(x, shape.top - d, z, id);
        }
      }
    }
  }

  /** A handful of crystal blocks, seeded in the rock so digging turns them up. */
  function seedVeins() {
    for (let vein = 0; vein < 22; vein += 1) {
      const x = pick(random, -half + 4, half - 5);
      const z = pick(random, -half + 4, half - 5);
      const top = tops[column(x, z)];
      if (!top) continue;
      const y = top - pick(random, 5, 11);
      for (let i = 0; i < 3; i += 1) {
        const ox = pick(random, -1, 1);
        const oz = pick(random, -1, 1);
        if (get(x + ox, y + i, z + oz) === STONE) set(x + ox, y + i, z + oz, CRYSTAL);
      }
    }
  }

  /** Trees: a trunk of bark with a lumpy canopy. Their crowns rise into the gap and come back as the
   *  hanging trees of the ceiling island, so the mirror shows in the silhouette. */
  function seedTrees() {
    const planted = [];
    for (let attempt = 0; attempt < 260 && planted.length < 11; attempt += 1) {
      const x = pick(random, -half + 5, half - 6);
      const z = pick(random, -half + 5, half - 6);
      const top = tops[column(x, z)];
      if (!top || get(x, top, z) !== GRASS) continue;
      if (Math.hypot(x, z) / radius > 0.68) continue;
      if (planted.some((p) => Math.hypot(p[0] - x, p[1] - z) < 6)) continue;
      if (Math.abs(x) < 3 && Math.abs(z) < 3) continue;
      planted.push([x, z]);
      const trunk = pick(random, 4, 6);
      for (let i = 1; i <= trunk; i += 1) set(x, top + i, z, WOOD);
      const crown = top + trunk;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -3; dx <= 3; dx += 1) {
          for (let dz = -3; dz <= 3; dz += 1) {
            const dist = Math.hypot(dx, dz) + Math.abs(dy) * 0.7;
            if (dist > 2.9) continue;
            if (dist > 2.1 && random() < 0.45) continue;
            const y = crown + dy;
            if (get(x + dx, y, z + dz) !== AIR) continue;
            if (dx === 0 && dz === 0 && dy < 1) continue;
            set(x + dx, y, z + dz, LEAVES);
          }
        }
      }
    }
  }

  /** Reflect the island, its trees and its crystal veins across y = 8: the island overhead. */
  function mirrorIsland() {
    for (let y = minY; y <= mirrorY - 2; y += 1) {
      for (let x = -half; x < half; x += 1) {
        for (let z = -half; z < half; z += 1) {
          const id = get(x, y, z);
          if (id === AIR) continue;
          const mirrored = mirrorY * 2 - y;
          if (!inside(x, mirrored, z) || get(x, mirrored, z) !== AIR) continue;
          set(x, mirrored, z, id);
        }
      }
    }
  }

  /** A spot in the air, clear of the island, the trees and the ceiling: somewhere a crystal can hang. */
  function clearSpot(x, y, z) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          if (get(x + dx, y + dy, z + dz) !== AIR) return false;
        }
      }
    }
    return true;
  }

  /** Eight loose crystals: four a jump above the turf can reach, four only a fall upward can. */
  function seedCrystals() {
    const gems = [];
    const start = between(random, 0, Math.PI * 2);
    for (let i = 0; i < CRYSTALS; i += 1) {
      const high = i % 2 === 1;
      for (let attempt = 0; attempt < 80; attempt += 1) {
        const angle = start + (i * Math.PI * 2) / CRYSTALS + between(random, -0.28, 0.28);
        const ring = between(random, 4.5, 14);
        const x = Math.round(Math.cos(angle) * ring);
        const z = Math.round(Math.sin(angle) * ring);
        const top = tops[column(x, z)] || 0;
        const y = high ? Math.round(between(random, 10, 12)) : top + 2;
        if (!clearSpot(x, y, z)) continue;
        if (gems.some((gem) => Math.hypot(gem.x - x, gem.z - z) < 4)) continue;
        gems.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, high, taken: false });
        break;
      }
    }
    return gems;
  }

  function spawnPoint() {
    for (let ring = 0; ring < 8; ring += 1) {
      for (let a = 0; a < 12; a += 1) {
        const angle = (a / 12) * Math.PI * 2;
        const x = Math.round(Math.cos(angle) * ring);
        const z = Math.round(Math.sin(angle) * ring);
        const top = topAt(x, z);
        if (top === minY) continue;
        if (get(x, top + 1, z) !== AIR || get(x, top + 2, z) !== AIR) continue;
        return { x: x + 0.5, y: top + 1, z: z + 0.5 };
      }
    }
    return { x: 0.5, y: 1, z: 0.5 };
  }

  /** Break a block; returns its id, or AIR when it is air, out of reach or bedrock. */
  function dig(x, y, z) {
    const id = get(x, y, z);
    if (id === AIR || BLOCKS[id].unbreakable) return AIR;
    set(x, y, z, AIR);
    return id;
  }

  /** Place a block into empty space; false when the cell is taken or outside the world. */
  function place(x, y, z, id) {
    if (!inside(x, y, z) || get(x, y, z) !== AIR) return false;
    set(x, y, z, id);
    return true;
  }

  const api = {
    seed,
    get,
    set,
    isSolid,
    topAt,
    dig,
    place,
    generate: null,
    spawn: null,
    crystals: null,
    minY,
    maxY,
    size,
  };

  /** Build a whole new island from `nextSeed`, leaving this world object (and its mesher) in place. */
  function generate(nextSeed) {
    random = createRandom(nextSeed >>> 0);
    hillA = between(random, 0, Math.PI * 2);
    hillB = between(random, 0, Math.PI * 2);
    hillC = between(random, 0, Math.PI * 2);
    wobbleA = between(random, 0, Math.PI * 2);
    wobbleB = between(random, 0, Math.PI * 2);
    generateTerrain();
    seedVeins();
    seedTrees();
    mirrorIsland();
    api.seed = nextSeed >>> 0;
    api.spawn = spawnPoint();
    api.crystals = seedCrystals();
  }

  api.generate = generate;
  generate(seed);
  return api;
}
