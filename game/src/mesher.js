// Turning blocks into triangles, one 16x16 chunk at a time: a face is drawn only where the block
// beside it is not solid, each face takes its tile from the atlas, and the face's direction sets its
// shade, so the island reads as stone without a single light. Breaking a block rebuilds only the chunk
// it stood in.
import { BLOCKS, CHUNK, WORLD } from './config.js';
import { tileUV } from './textures.js';

const THREE = window.THREE;

// Corners of each face, counter-clockwise seen from outside, with the uv corner each one takes.
const FACES = [
  { step: [0, 1, 0], shade: 1.0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { step: [0, -1, 0], shade: 0.52, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { step: [1, 0, 0], shade: 0.86, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { step: [-1, 0, 0], shade: 0.74, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { step: [0, 0, 1], shade: 0.94, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { step: [0, 0, -1], shade: 0.7, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

const UV_CORNERS = [0, 0, 1, 0, 1, 1, 0, 1];

export function createMesher(world, scene, material) {
  const half = WORLD.size / 2;
  const lo = Math.floor(-half / CHUNK);
  const hi = Math.floor((half - 1) / CHUNK);
  const meshes = new Map();

  function build(cx, cz) {
    const positions = [];
    const uvs = [];
    const colors = [];
    const indices = [];
    const x0 = cx * CHUNK;
    const z0 = cz * CHUNK;
    const x1 = Math.min(x0 + CHUNK, half);
    const z1 = Math.min(z0 + CHUNK, half);

    for (let x = x0; x < x1; x += 1) {
      for (let z = z0; z < z1; z += 1) {
        for (let y = WORLD.minY; y < WORLD.maxY; y += 1) {
          const id = world.get(x, y, z);
          if (id === 0) continue;
          const block = BLOCKS[id];
          for (const face of FACES) {
            if (world.isSolid(x + face.step[0], y + face.step[1], z + face.step[2])) continue;
            const tile = face.step[1] > 0 ? block.tiles[0] : face.step[1] < 0 ? block.tiles[2] : block.tiles[1];
            const base = positions.length / 3;
            for (let i = 0; i < 4; i += 1) {
              const corner = face.corners[i];
              positions.push(x + corner[0], y + corner[1], z + corner[2]);
              colors.push(face.shade, face.shade, face.shade);
            }
            tileUV(tile, uvs);
            indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeBoundingSphere();
    return geometry;
  }

  function rebuild(cx, cz) {
    const key = `${cx},${cz}`;
    const before = meshes.get(key);
    if (before) {
      scene.remove(before);
      before.geometry.dispose();
      meshes.delete(key);
    }
    const geometry = build(cx, cz);
    if (geometry.getAttribute('position').count === 0) {
      geometry.dispose();
      return;
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = true;
    scene.add(mesh);
    meshes.set(key, mesh);
  }

  function chunkOf(value) {
    return Math.floor(value / CHUNK);
  }

  /** Rebuild whichever chunks the block at (x, y, z) touches: its own, and its neighbours across a seam. */
  function touch(x, y, z) {
    const cx = chunkOf(x);
    const cz = chunkOf(z);
    rebuild(cx, cz);
    if (x % CHUNK === 0 && cx - 1 >= lo) rebuild(cx - 1, cz);
    if (x % CHUNK === CHUNK - 1 && cx + 1 <= hi) rebuild(cx + 1, cz);
    if (z % CHUNK === 0 && cz - 1 >= lo) rebuild(cx, cz - 1);
    if (z % CHUNK === CHUNK - 1 && cz + 1 <= hi) rebuild(cx, cz + 1);
    if (y === WORLD.minY || y === WORLD.maxY - 1) rebuild(cx, cz);
  }

  function buildAll() {
    for (let cx = lo; cx <= hi; cx += 1) {
      for (let cz = lo; cz <= hi; cz += 1) rebuild(cx, cz);
    }
  }

  return { buildAll, touch, meshes };
}
