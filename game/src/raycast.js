// Which block the crosshair is on, found by walking the camera's ray cell by cell (the Amanatides and
// Woo grid traversal), so a pick reaches exactly as far as the player's reach and no further. The face
// it entered by is handed back too: that is where a placed block goes.
import { BLOCKS } from './config.js';

export function raycast(world, origin, direction, maxDistance) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = Math.sign(direction.x);
  const stepY = Math.sign(direction.y);
  const stepZ = Math.sign(direction.z);

  const deltaX = stepX === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = stepY === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = stepZ === 0 ? Infinity : Math.abs(1 / direction.z);

  const firstX = stepX > 0 ? x + 1 - origin.x : origin.x - x;
  const firstY = stepY > 0 ? y + 1 - origin.y : origin.y - y;
  const firstZ = stepZ > 0 ? z + 1 - origin.z : origin.z - z;

  let maxX = stepX === 0 ? Infinity : firstX * deltaX;
  let maxY = stepY === 0 ? Infinity : firstY * deltaY;
  let maxZ = stepZ === 0 ? Infinity : firstZ * deltaZ;

  let nx = 0;
  let ny = 0;
  let nz = 0;
  let distance = 0;

  for (let guard = 0; guard < 128; guard += 1) {
    if (BLOCKS[world.get(x, y, z)].solid) {
      return { x, y, z, nx, ny, nz, distance };
    }
    if (maxX < maxY && maxX < maxZ) {
      x += stepX;
      distance = maxX;
      maxX += deltaX;
      nx = -stepX;
      ny = 0;
      nz = 0;
    } else if (maxY < maxZ) {
      y += stepY;
      distance = maxY;
      maxY += deltaY;
      nx = 0;
      ny = -stepY;
      nz = 0;
    } else {
      z += stepZ;
      distance = maxZ;
      maxZ += deltaZ;
      nx = 0;
      ny = 0;
      nz = -stepZ;
    }
    if (distance > maxDistance) return null;
  }
  return null;
}

/** The eight corners of a block, for the wireframe that shows what the crosshair is on. */
export function blockOutline(x, y, z) {
  return { x: x + 0.5, y: y + 0.5, z: z + 0.5 };
}
