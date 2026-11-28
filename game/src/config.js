// Graviflip — gravity-flip voxel sandbox
// Every tuning number of Graviflip in one place: the island's shape, the block kinds, the player's
// body and the crystal hunt. Lengths are in blocks, time in seconds, angles in radians.
//
// The world is one floating island. Everything generated below y = 8 is mirrored across that line,
// which is how the upside-down ceiling island above it comes to exist: the same rock, the same trees,
// hanging root-side up, exactly one gravity flip away.

/** Blocks per chunk on the ground plane: breaking a block rebuilds only its own chunk's mesh. */
export const CHUNK = 16;

/** The world's box. x and z run -24..23; y runs -20..35 and holds both islands. */
export const WORLD = { size: 48, minY: -20, maxY: 36, radius: 18, depth: 13, mirrorY: 8 };

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const WOOD = 4;
export const LEAVES = 5;
export const CRYSTAL = 6;
export const BEDROCK = 7;

// Each block's atlas tiles (top, side, bottom) and whether a pickaxe touches it at all.
export const BLOCKS = [
  { name: 'Air', solid: false, tiles: null },
  // Turf is grass on its underside too: the mirrored island's floor is made of these, and it has to
  // read as walkable ground from below.
  { name: 'Turf', solid: true, tiles: [0, 1, 0] },
  { name: 'Soil', solid: true, tiles: [2, 2, 2] },
  { name: 'Rock', solid: true, tiles: [3, 3, 3] },
  { name: 'Bark', solid: true, tiles: [4, 5, 4] },
  { name: 'Canopy', solid: true, tiles: [6, 6, 6] },
  { name: 'Crystal', solid: true, tiles: [7, 7, 7] },
  { name: 'Bedrock', solid: true, tiles: [8, 8, 8], unbreakable: true },
];

/** The blocks the player can place, in hotbar order; keys 1 to 4 pick one. */
export const HOTBAR = [GRASS, DIRT, STONE, WOOD];

/** How many loose crystals the island hides, and how many lives the fall into the void costs. */
export const CRYSTALS = 8;
export const LIVES = 3;

/** The player's box (half extents), eye offset, and how the body answers input. */
export const PLAYER = {
  halfWidth: 0.32,
  halfHeight: 0.85,
  eye: 0.58,
  speed: 5.6,
  accel: 46,
  friction: 12,
  gravity: 26,
  jump: 9.4,
  reach: 6,
  step: 1.02,
  spawnLook: { yaw: 0.55, pitch: -0.12 },
};

export const COLORS = {
  skyTop: '#0b1026',
  skyLow: '#2b3d6b',
  fog: '#26345c',
  crystal: '#5ff0ff',
  crystalWarm: '#b47bff',
  hudInk: '#dff6ff',
};
