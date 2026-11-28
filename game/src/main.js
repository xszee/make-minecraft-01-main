// Graviflip — gravity-flip voxel sandbox
// Boot: build the scene, the island, the body and the interfaces, then run the one loop — read the
// controls, advance the game in fixed 1/60 s steps, paint, and hand the HUD the numbers it shows.
// While the title screen is up the camera orbits the island; in play it sits in the player's eye,
// rolled half a turn whenever gravity points up.
//
// ?seed=N fixes the island. ?shot=start|play|flip|win stages a scene instead of running the loop,
// paints twice and sets window.__shotReady for a screenshot.
import { COLORS, PLAYER, WORLD } from './config.js';
import { createAtlas } from './textures.js';
import { createWorld } from './world.js';
import { createMesher } from './mesher.js';
import { createPlayer } from './player.js';
import { createControls } from './controls.js';
import { createAudio } from './audio.js';
import { createGame, MODE } from './game.js';
import { createHud } from './hud.js';
import { stageShot } from './shots.js';

const THREE = window.THREE;
const STEP = 1 / 60;
const MAX_FRAME = 0.2;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(COLORS.fog, 46, 150);

const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 500);
const eye = new THREE.Vector3();
const forward = new THREE.Vector3();

/** A vertical gradient in a canvas, stretched over the window: the sky, with no image file. */
function paintSky() {
  const sky = document.createElement('canvas');
  sky.width = 16;
  sky.height = 256;
  const ctx = sky.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 0, 256);
  gradient.addColorStop(0, COLORS.skyTop);
  gradient.addColorStop(0.55, '#16234a');
  gradient.addColorStop(1, COLORS.skyLow);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 16, 256);
  const texture = new THREE.CanvasTexture(sky);
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/** A fringe of stars, so the dark around the island has depth. */
function paintStars() {
  const count = 900;
  const points = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const radius = 120 + Math.random() * 180;
    const angle = Math.random() * Math.PI * 2;
    const shade = Math.random();
    points[i * 3] = Math.cos(angle) * radius;
    points[i * 3 + 1] = -80 + Math.random() * 320;
    points[i * 3 + 2] = Math.sin(angle) * radius;
    if (shade < 0.12) points[i * 3 + 1] *= 1.4;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: 0xc7e8ff, size: 1.7, sizeAttenuation: true, transparent: true, opacity: 0.85, fog: false }),
  );
}

scene.background = paintSky();
scene.add(paintStars());

const atlas = createAtlas();
const material = new THREE.MeshBasicMaterial({ map: atlas, vertexColors: true });
const world = createWorld(seed);
const mesher = createMesher(world, scene, material);
mesher.buildAll();

const player = createPlayer(world, world.spawn);
const audio = createAudio();

const hud = createHud({
  onStart: () => {
    game.start();
    controls.requestLock();
  },
  onRestart: () => {
    game.restart();
    controls.requestLock();
  },
  onResume: () => controls.requestLock(),
  onSlot: (index) => game.selectSlot(index),
});

const controls = createControls(canvas, {
  isFlipped: () => player.body.flipped,
  onPress: (code) => {
    if (code === 'Escape' && game.state.mode === MODE.PLAY) game.enter(MODE.PAUSED);
    else game.press(code);
  },
  onClick: (button) => game.click(button),
  onWheel: (step) => game.cycleSlot(step),
  onLockChange: (locked) => {
    if (!locked && game.state.mode === MODE.PLAY) game.enter(MODE.PAUSED);
    else if (locked && game.state.mode === MODE.PAUSED) game.enter(MODE.PLAY);
  },
});

const game = createGame({ world, player, mesher, scene, audio, hud, seed });
game.enter(MODE.TITLE);

function resize() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.fov = height > width ? 84 : 72;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

/** Where the camera sits and what it looks at while the title screen is up. */
function orbit(now) {
  const angle = 0.7 + now * 0.00004;
  camera.position.set(Math.cos(angle) * 44, 15 + Math.sin(now * 0.0002) * 3, Math.sin(angle) * 44);
  camera.lookAt(0, 9, 0);
}

function frame(now) {
  requestAnimationFrame(frame);
  const mode = game.state.mode;

  if (mode === MODE.TITLE) {
    orbit(now);
  } else {
    controls.applyTo(camera, eye.set(player.body.x, player.eyeY(), player.body.z));
  }
  camera.getWorldDirection(forward);

  if (mode === MODE.PLAY) {
    const wish = controls.wish();
    const jump = controls.jump();
    game.step(STEP, { origin: camera.position, dir: forward }, { x: wish.x, z: wish.z, jump });
  } else {
    game.step(0, null, { x: 0, z: 0, jump: false });
  }

  if ((game.state.mode === MODE.WIN || game.state.mode === MODE.OVER) && controls.state.locked) {
    document.exitPointerLock();
  }
  hud.sync(game.snapshot());
  renderer.render(scene, camera);
}

if (shotName) {
  const shot = stageShot(shotName, { game, world, player, controls, hud, camera, mesher, seed });
  shot.pose(camera, 0);
  const paint = (pass) => {
    hud.sync(game.snapshot());
    renderer.render(scene, camera);
    if (pass < 2) requestAnimationFrame(() => paint(pass + 1));
    else window.__shotReady = true;
  };
  requestAnimationFrame(() => paint(0));
} else {
  requestAnimationFrame(frame);
}
