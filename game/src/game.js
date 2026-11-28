// Graviflip — gravity-flip voxel sandbox
// The rules of Graviflip in one place: the run's clock, lives and crystals, what a click breaks and
// builds, what pressing G does to gravity, and how a run is won, lost or started again. The body, the
// blocks and the crystals each keep their own file; this is the layer that ties them together.
import { BLOCKS, CRYSTALS, HOTBAR, LIVES, PLAYER } from './config.js';
import { createCrystals } from './crystals.js';
import { raycast } from './raycast.js';

const THREE = window.THREE;

export const MODE = { TITLE: 'title', PLAY: 'play', PAUSED: 'paused', WIN: 'win', OVER: 'over' };

const MESSAGE_TIME = 2.6;

export function createGame({ world, player, mesher, scene, audio, hud, seed }) {
  const crystals = createCrystals(world, scene);
  const state = {
    mode: MODE.TITLE,
    time: 0,
    lives: LIVES,
    collected: 0,
    score: 0,
    slot: 0,
    target: null,
    nearest: 0,
    message: '',
    messageAge: 0,
    run: 0,
    seed,
  };

  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)),
    new THREE.LineBasicMaterial({ color: 0xe9fcff, transparent: true, opacity: 0.35 }),
  );
  highlight.visible = false;
  scene.add(highlight);

  const say = (text) => {
    state.message = text;
    state.messageAge = 0;
  };

  const snapshot = () => ({
    mode: state.mode,
    collected: state.collected,
    total: CRYSTALS,
    lives: state.lives,
    gravity: player.body.flipped ? 'UP' : 'DOWN',
    block: BLOCKS[HOTBAR[state.slot]].name,
    slot: state.slot,
    time: state.time,
    score: state.score,
    nearest: state.nearest,
    message: state.messageAge < MESSAGE_TIME ? state.message : '',
  });

  function enter(mode) {
    state.mode = mode;
    if (hud) hud.show(snapshot());
  }

  /** Start a fresh run on `nextSeed`: new island, full lives, empty hands, clock at zero. */
  function newRun(nextSeed, mode = MODE.PLAY) {
    state.seed = nextSeed >>> 0;
    state.run += 1;
    world.generate(state.seed);
    mesher.buildAll();
    crystals.rebuild();
    crystals.reset();
    player.respawn(world.spawn);
    state.time = 0;
    state.lives = LIVES;
    state.collected = 0;
    state.score = 0;
    state.target = null;
    state.nearest = 0;
    say('Fall up. Eight crystals. Nothing holds you.');
    enter(mode);
  }

  function start() {
    audio.unlock();
    newRun(state.seed + state.run * 7919 + 1);
  }

  function restart() {
    audio.unlock();
    newRun((state.seed + state.run * 7919 + 1) >>> 0);
  }

  function win() {
    state.score = 1000 + Math.max(0, 300 - Math.floor(state.time)) * 4 + state.lives * 350;
    audio.win();
    enter(MODE.WIN);
  }

  function loseLife() {
    state.lives -= 1;
    audio.voidFall();
    if (state.lives <= 0) {
      state.score = state.collected * 100;
      audio.gameOver();
      say('The void keeps what falls.');
      enter(MODE.OVER);
      return;
    }
    player.respawn(world.spawn);
    say(`The void took a life. ${state.lives} left.`);
  }

  function flipGravity() {
    player.flip();
    audio.flip();
    say(player.body.flipped ? 'Gravity: UP — the ceiling is the floor.' : 'Gravity: DOWN — the island is the floor.');
  }

  function blockAtPlayer(x, y, z) {
    const b = player.body;
    return (
      x < b.x + PLAYER.halfWidth &&
      x + 1 > b.x - PLAYER.halfWidth &&
      y < b.y + PLAYER.halfHeight &&
      y + 1 > b.y - PLAYER.halfHeight &&
      z < b.z + PLAYER.halfWidth &&
      z + 1 > b.z - PLAYER.halfWidth
    );
  }

  function mine() {
    const hit = state.target;
    if (!hit) return;
    const id = world.get(hit.x, hit.y, hit.z);
    if (BLOCKS[id].unbreakable) {
      audio.deny();
      say('Bedrock holds the island together.');
      return;
    }
    if (world.dig(hit.x, hit.y, hit.z) === 0) return;
    mesher.touch(hit.x, hit.y, hit.z);
    audio.dig();
  }

  function build() {
    const hit = state.target;
    if (!hit) return;
    const x = hit.x + hit.nx;
    const y = hit.y + hit.ny;
    const z = hit.z + hit.nz;
    if (blockAtPlayer(x, y, z)) {
      audio.deny();
      say('No room for that block.');
      return;
    }
    if (!world.place(x, y, z, HOTBAR[state.slot])) {
      audio.deny();
      return;
    }
    mesher.touch(x, y, z);
    audio.place();
  }

  function selectSlot(index) {
    if (index < 0 || index >= HOTBAR.length) return;
    state.slot = index;
  }

  function cycleSlot(step) {
    state.slot = (state.slot + step + HOTBAR.length) % HOTBAR.length;
  }

  /** A key that acts once (not a held movement key). */
  function press(code) {
    if (code === 'KeyG') {
      if (state.mode === MODE.PLAY) flipGravity();
      return true;
    }
    if (code === 'KeyR') {
      if (state.mode !== MODE.TITLE) restart();
      return true;
    }
    if (code.startsWith('Digit')) {
      selectSlot(Number(code.slice(5)) - 1);
      return true;
    }
    return false;
  }

  /** Left click breaks the block under the crosshair, right click builds against its face. */
  function click(button) {
    if (state.mode !== MODE.PLAY) return;
    if (button === 0) mine();
    else if (button === 2) build();
  }

  function step(dt, view, movement) {
    state.messageAge += dt;
    crystals.update(dt);

    if (state.mode !== MODE.PLAY) {
      highlight.visible = false;
      return;
    }

    state.time += dt;
    const fell = player.update(dt, movement);
    if (fell) {
      loseLife();
      return;
    }

    const body = player.body;
    const gem = crystals.collect({ x: body.x, y: body.y, z: body.z });
    if (gem) {
      state.collected += 1;
      audio.collect(state.collected);
      say(`Crystal ${state.collected} of ${CRYSTALS}`);
      if (state.collected >= CRYSTALS) {
        win();
        return;
      }
    }

    const hit = view ? raycast(world, view.origin, view.dir, PLAYER.reach) : null;
    state.target = hit;
    if (hit) {
      highlight.visible = true;
      highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    } else {
      highlight.visible = false;
    }

    let nearest = Infinity;
    for (const crystal of crystals.gems) {
      if (crystal.taken) continue;
      nearest = Math.min(nearest, Math.hypot(crystal.node.position.x - body.x, crystal.node.position.y - body.y, crystal.node.position.z - body.z));
    }
    state.nearest = Number.isFinite(nearest) ? nearest : 0;
  }

  return {
    state,
    crystals,
    snapshot,
    enter,
    start,
    restart,
    step,
    press,
    click,
    selectSlot,
    cycleSlot,
    mine,
    build,
    flipGravity,
    win,
    loseLife,
    highlight,
  };
}
