// Keyboard and mouse, and the camera's orientation. While gravity is flipped the camera rolls a half
// turn, so the ceiling island reads as the floor; the look and strafe axes invert with it, which keeps
// the mouse and the keys pointing where the screen says they do.
import { PLAYER } from './config.js';

const THREE = window.THREE;
const LOOK_SPEED = 0.0022;

export function createControls(canvas, options) {
  const held = new Set();
  const state = { yaw: PLAYER.spawnLook.yaw, pitch: PLAYER.spawnLook.pitch, locked: false, dx: 0, dy: 0 };

  const flipped = () => options.isFlipped();
  const isDown = (code) => held.has(code);

  function look(dx, dy) {
    const sign = flipped() ? -1 : 1;
    state.yaw -= dx * LOOK_SPEED * sign;
    state.pitch -= dy * LOOK_SPEED * sign;
    state.pitch = Math.max(-1.52, Math.min(1.52, state.pitch));
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Tab') event.preventDefault();
    held.add(event.code);
    if (!event.repeat) options.onPress(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    if (!state.locked) {
      requestLock();
      return;
    }
    options.onClick(event.button);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('mousemove', (event) => {
    if (!state.locked) return;
    look(event.movementX, event.movementY);
  });

  window.addEventListener(
    'wheel',
    (event) => {
      if (!state.locked) return;
      event.preventDefault();
      options.onWheel(event.deltaY > 0 ? 1 : -1);
    },
    { passive: false },
  );

  document.addEventListener('pointerlockchange', () => {
    state.locked = document.pointerLockElement === canvas;
    options.onLockChange(state.locked);
  });

  function requestLock() {
    const result = canvas.requestPointerLock();
    if (result && typeof result.catch === 'function') result.catch(() => {});
  }

  /** The wish direction in world space: forward by the yaw, strafed so D is screen-right. */
  function wish() {
    const forward = (isDown('KeyW') || isDown('ArrowUp') ? 1 : 0) - (isDown('KeyS') || isDown('ArrowDown') ? 1 : 0);
    const strafe = (isDown('KeyD') || isDown('ArrowRight') ? 1 : 0) - (isDown('KeyA') || isDown('ArrowLeft') ? 1 : 0);
    if (forward === 0 && strafe === 0) return { x: 0, z: 0 };
    const sin = Math.sin(state.yaw);
    const cos = Math.cos(state.yaw);
    const side = strafe * (flipped() ? -1 : 1);
    const x = -sin * forward + cos * side;
    const z = -cos * forward - sin * side;
    const length = Math.hypot(x, z) || 1;
    return { x: x / length, z: z / length };
  }

  /** Put the camera at `position` facing along yaw and pitch, rolled with gravity. */
  function applyTo(camera, position) {
    camera.position.copy(position);
    camera.quaternion.setFromEuler(new THREE.Euler(state.pitch, state.yaw, flipped() ? Math.PI : 0, 'YXZ'));
  }

  function setLook(yaw, pitch) {
    state.yaw = yaw;
    state.pitch = pitch;
  }

  return {
    state,
    wish,
    look,
    applyTo,
    setLook,
    requestLock,
    isDown,
    jump: () => isDown('Space'),
    release: () => held.clear(),
  };
}
