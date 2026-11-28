// The body in the block world: a box that collides with solid cells, walks and jumps in whichever
// direction gravity currently points, and climbs a one-block step instead of stopping dead at it.
// Flipping gravity is one field: falling, landing and the eye the camera sits in all read from it, so
// the ceiling island is walked exactly like the floor.
import { PLAYER, WORLD } from './config.js';

const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);

export function createPlayer(world, spawn) {
  const body = {
    x: spawn.x,
    y: spawn.y + PLAYER.halfHeight,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    flipped: false,
    grounded: false,
    coyote: 0,
    bump: false,
  };

  /** +1 when gravity pulls down (the island below), -1 when it pulls up (the island overhead). */
  const pull = () => (body.flipped ? 1 : -1);
  /** +1 when "up" is world up: the way the body jumps and the way its head points. */
  const up = () => (body.flipped ? -1 : 1);
  /** Where the eye sits: above the body's centre, or below it when the body hangs from the ceiling. */
  const eyeY = () => body.y + up() * PLAYER.eye;

  const toCell = (value) => Math.floor(value);

  function boxHits(x, y, z) {
    const minX = toCell(x - PLAYER.halfWidth);
    const maxX = toCell(x + PLAYER.halfWidth);
    const minY = toCell(y - PLAYER.halfHeight);
    const maxY = toCell(y + PLAYER.halfHeight);
    const minZ = toCell(z - PLAYER.halfWidth);
    const maxZ = toCell(z + PLAYER.halfWidth);
    for (let bx = minX; bx <= maxX; bx += 1) {
      for (let by = minY; by <= maxY; by += 1) {
        for (let bz = minZ; bz <= maxZ; bz += 1) {
          if (world.isSolid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  /** Move along y in slices; stop against the first solid cell and say which side it was. */
  function fall(delta) {
    if (delta === 0) return;
    const steps = Math.max(1, Math.ceil(Math.abs(delta) / 0.25));
    const slice = delta / steps;
    for (let i = 0; i < steps; i += 1) {
      body.y += slice;
      if (!boxHits(body.x, body.y, body.z)) continue;
      body.y -= slice;
      // A stop against the direction of "up" is a landing; the other way is a bump on the head.
      if (slice * up() < 0) body.grounded = true;
      else body.bump = true;
      body.vy = 0;
      return;
    }
  }

  /** Walk on one axis, lifting the body over a single block if that is all that stands in the way. */
  function walk(axis, distance) {
    if (distance === 0) return;
    const before = axis === 'x' ? body.x : body.z;
    if (axis === 'x') body.x += distance;
    else body.z += distance;
    if (!boxHits(body.x, body.y, body.z)) return;
    const restingY = body.y;
    body.y += up() * PLAYER.step;
    if (!boxHits(body.x, body.y, body.z)) return;
    body.y = restingY;
    if (axis === 'x') {
      body.x = before;
      body.vx = 0;
    } else {
      body.z = before;
      body.vz = 0;
    }
  }

  /** Advance one fixed step: `input` is a world-space wish direction plus the jump button. */
  function update(dt, input) {
    const rate = body.grounded ? PLAYER.accel : PLAYER.accel * 0.4;
    const damp = body.grounded ? PLAYER.friction : PLAYER.friction * 0.2;
    const targetX = clamp(input.x, -1, 1) * PLAYER.speed;
    const targetZ = clamp(input.z, -1, 1) * PLAYER.speed;
    const approach = (target, current) =>
      target === 0 ? current * Math.max(0, 1 - damp * dt) : current + (target - current) * Math.min(1, rate * dt);
    body.vx = approach(targetX, body.vx);
    body.vz = approach(targetZ, body.vz);

    body.vy += pull() * PLAYER.gravity * dt;
    body.vy = clamp(body.vy, -44, 44);

    if (input.jump && body.coyote > 0) {
      body.vy = up() * PLAYER.jump;
      body.coyote = 0;
      body.grounded = false;
    }

    body.grounded = false;
    body.bump = false;
    fall(body.vy * dt);
    walk('x', body.vx * dt);
    walk('z', body.vz * dt);

    // The ground probe sits just past the soles, so standing on the edge of a block still counts.
    const standing = boxHits(body.x, body.y - up() * 0.14, body.z);
    if (standing) {
      body.grounded = true;
      body.coyote = 0.12;
      if (body.vy * up() < 0) body.vy = 0;
    } else {
      body.coyote = Math.max(0, body.coyote - dt);
    }

    return fellInVoid();
  }

  function fellInVoid() {
    return body.y < WORLD.minY - 8 || body.y > WORLD.maxY + 8;
  }

  function respawn(point) {
    body.x = point.x;
    body.y = point.y + PLAYER.halfHeight;
    body.z = point.z;
    body.vx = 0;
    body.vy = 0;
    body.vz = 0;
    body.flipped = false;
    body.grounded = false;
    body.coyote = 0;
  }

  function flip() {
    body.flipped = !body.flipped;
    body.vy = 0;
    body.grounded = false;
    body.coyote = 0;
  }

  return { body, update, respawn, flip, eyeY, pull, up, boxHits };
}
