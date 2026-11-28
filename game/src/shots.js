// Graviflip — gravity-flip voxel sandbox
// The screenshot scenes behind ?shot=start|play|flip|win. Each sets a real game state — a body standing
// on the turf or hanging from the ceiling, blocks mined and placed, crystals taken — and aims the real
// camera, so a shot is a render of the game playing, not a drawing of it.
import { GRASS, PLAYER, STONE, WOOD } from './config.js';
import { MODE } from './game.js';

const THREE = window.THREE;

/** The block y of the ceiling island's lowest block over (x, z): the underside the body hangs from. */
function ceilingAt(world, x, z) {
  for (let y = 9; y < 34; y += 1) {
    if (world.isSolid(x, y, z)) return y;
  }
  return 15;
}

/** A column of the bottom island's rim, with its top block, chosen so the shot looks across the island. */
function rimColumn(world) {
  for (let angle = 0.2; angle < Math.PI * 2; angle += 0.12) {
    const x = Math.round(Math.cos(angle) * 13.5);
    const z = Math.round(Math.sin(angle) * 13.5);
    const top = world.topAt(x, z);
    if (top === world.minY) continue;
    if (world.get(x, top + 1, z) !== 0 || world.get(x, top + 2, z) !== 0) continue;
    return { x, z, top, angle };
  }
  const top = world.topAt(0, 0);
  return { x: 0, z: 0, top, angle: 0 };
}

/** A patch of the ceiling island's turf with open air around it, so the shot is not nose-to-bark. */
function ceilingSpot(world, radius) {
  for (let angle = 0.2; angle < Math.PI * 2; angle += 0.15) {
    const x = Math.round(Math.cos(angle) * radius);
    const z = Math.round(Math.sin(angle) * radius);
    const under = ceilingAt(world, x, z);
    if (world.get(x, under, z) !== GRASS) continue;
    let clear = true;
    for (let dx = -7; dx <= 8 && clear; dx += 1) {
      for (let dz = -7; dz <= 7 && clear; dz += 1) {
        for (let dy = 1; dy <= 6 && clear; dy += 1) {
          if (world.isSolid(x + dx, under - dy, z + dz)) clear = false;
        }
      }
    }
    if (clear) return { x, z, under, angle };
  }
  return { x: 0, z: 0, under: 15, angle: 0 };
}

/** Mine a shaft and stack a little stone stair a few blocks in front of the body, so a shot shows both verbs. */
function buildInFront(world, mesher, x, z, dirX, dirZ) {
  const rightX = -dirZ;
  const rightZ = dirX;
  const near = { x: x + Math.round(dirX * 4), z: z + Math.round(dirZ * 4) };
  const top = world.topAt(near.x, near.z);
  if (top === world.minY) return;
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = 0; dz <= 1; dz += 1) {
      world.dig(near.x + dx, top, near.z + dz);
      world.dig(near.x + dx, top - 1, near.z + dz);
      mesher.touch(near.x + dx, top, near.z + dz);
    }
  }
  const bx = near.x + Math.round(rightX * 2);
  const bz = near.z + Math.round(rightZ * 2);
  for (let step = 0; step < 3; step += 1) {
    for (let h = 0; h <= step; h += 1) {
      world.place(bx, top + 1 + h, bz, h === step ? GRASS : STONE);
      mesher.touch(bx, top + 1 + h, bz);
    }
  }
  world.place(bx + 1, top + 1, bz, WOOD);
  mesher.touch(bx + 1, top + 1, bz);
}

/** Keep the HUD's "nearest crystal" honest for a staged frame, since the loop is not running. */
function measureNearest(game, body) {
  let best = Infinity;
  for (const gem of game.crystals.gems) {
    if (gem.taken) continue;
    best = Math.min(best, Math.hypot(gem.node.position.x - body.x, gem.node.position.y - body.y, gem.node.position.z - body.z));
  }
  game.state.nearest = Number.isFinite(best) ? best : 0;
}

export function stageShot(name, ctx) {
  const { game, world, player, controls, mesher } = ctx;
  const eye = new THREE.Vector3();

  const fromBody = (yaw, pitch) => {
    controls.setLook(yaw, pitch);
    measureNearest(game, player.body);
    return {
      pose: (cam) => {
        eye.set(player.body.x, player.eyeY(), player.body.z);
        controls.applyTo(cam, eye);
      },
    };
  };

  if (name === 'start') {
    game.enter(MODE.TITLE);
    return {
      pose: (cam) => {
        cam.position.set(19, 12, 26);
        cam.lookAt(0, 9, 0);
      },
    };
  }

  if (name === 'play') {
    game.enter(MODE.PLAY);
    const spot = rimColumn(world);
    const inwardX = -Math.cos(spot.angle);
    const inwardZ = -Math.sin(spot.angle);
    player.body.flipped = false;
    player.body.x = spot.x + 0.5;
    player.body.y = spot.top + 1 + PLAYER.halfHeight;
    player.body.z = spot.z + 0.5;
    player.body.vx = 0;
    player.body.vy = 0;
    player.body.vz = 0;
    player.body.grounded = true;
    buildInFront(world, mesher, spot.x, spot.z, inwardX, inwardZ);
    game.crystals.gems.slice(0, 2).forEach((gem) => {
      gem.taken = true;
      gem.node.visible = false;
    });
    game.state.collected = 2;
    game.state.time = 47;
    game.state.lives = 3;
    game.state.slot = 0;
    game.state.target = null;
    // Face the island's middle: the turf in the foreground, the gap and the mirror overhead.
    return fromBody(Math.atan2(spot.x, spot.z), 0.09);
  }

  if (name === 'flip') {
    game.enter(MODE.PLAY);
    const spot = ceilingSpot(world, 9);
    player.body.flipped = true;
    player.body.x = spot.x + 0.5;
    player.body.y = spot.under - PLAYER.halfHeight - 0.02;
    player.body.z = spot.z + 0.5;
    player.body.vx = 0;
    player.body.vy = 0;
    player.body.vz = 0;
    player.body.grounded = true;
    player.body.coyote = 0.12;
    const inX = -Math.cos(spot.angle);
    const inZ = -Math.sin(spot.angle);
    // A small paved patch hung from the ceiling, well ahead of the eye: blocks placed from the floor
    // above, which is what building on this island looks like.
    const px = spot.x + Math.round(inX * 8);
    const pz = spot.z + Math.round(inZ * 8);
    for (let i = -1; i <= 2; i += 1) {
      for (let j = 0; j <= 1; j += 1) {
        world.place(px + i, spot.under - 1, pz + j, (i + j) % 2 === 0 ? STONE : GRASS);
        mesher.touch(px + i, spot.under - 1, pz + j);
      }
    }
    world.place(px + 1, spot.under - 2, pz + 1, WOOD);
    mesher.touch(px + 1, spot.under - 2, pz + 1);
    game.crystals.gems.slice(0, 5).forEach((gem) => {
      gem.taken = true;
      gem.node.visible = false;
    });
    game.state.collected = 5;
    game.state.lives = 2;
    game.state.time = 112;
    game.state.slot = 2;
    game.state.target = null;
    // Look across this island's turf; the camera's half turn puts it underfoot and the void overhead,
    // which is what a flipped world looks like.
    return fromBody(Math.atan2(spot.x, spot.z), 0.26);
  }

  if (name === 'win') {
    game.enter(MODE.PLAY);
    player.respawn(world.spawn);
    game.crystals.gems.forEach((gem) => {
      gem.taken = true;
      gem.node.visible = false;
    });
    game.state.collected = 8;
    game.state.lives = 2;
    game.state.time = 168.4;
    game.state.nearest = 0;
    game.win();
    return {
      pose: (cam) => {
        cam.position.set(16, 13, 27);
        cam.lookAt(0, 10, 0);
      },
    };
  }

  game.enter(MODE.TITLE);
  return {
    pose: (cam) => {
      cam.position.set(19, 12, 26);
      cam.lookAt(0, 9, 0);
    },
  };
}
