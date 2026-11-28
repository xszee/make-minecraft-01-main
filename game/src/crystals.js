// The eight loose crystals the island hides. They hang in the gap between the two islands, turn slowly,
// bob, and glow through a soft sprite; walking or falling into one pops it and counts it. Four sit just
// over the turf where a jump reaches them, four hang near the ceiling where only a fall upward does.
import { COLORS } from './config.js';

const THREE = window.THREE;

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  gradient.addColorStop(0, 'rgba(190,252,255,0.95)');
  gradient.addColorStop(0.35, 'rgba(95,240,255,0.5)');
  gradient.addColorStop(1, 'rgba(80,180,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function createCrystals(world, scene) {
  const group = new THREE.Group();
  scene.add(group);
  const glow = glowTexture();
  const core = new THREE.OctahedronGeometry(0.34, 0);
  const shell = new THREE.OctahedronGeometry(0.6, 0);
  const gems = [];
  let clock = 0;

  function buildGem(spot, index) {
    const node = new THREE.Group();
    node.position.set(spot.x, spot.y, spot.z);

    const bodyMaterial = new THREE.MeshBasicMaterial({ color: index % 2 ? COLORS.crystalWarm : COLORS.crystal, transparent: true });
    const shape = new THREE.Mesh(core, bodyMaterial);
    shape.scale.set(1, 1.5, 1);
    node.add(shape);

    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xd8fbff, wireframe: true, transparent: true, opacity: 0.7 });
    const ring = new THREE.Mesh(shell, ringMaterial);
    ring.scale.set(1, 1.35, 1);
    node.add(ring);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.9 }),
    );
    halo.scale.set(2.4, 2.4, 1);
    node.add(halo);

    group.add(node);
    return { spot, node, shape, ring, halo, bodyMaterial, ringMaterial, phase: index * 0.9, taken: false, pop: 0 };
  }

  /** Lay out the crystals of a freshly generated island, dropping the previous island's. */
  function rebuild() {
    for (const gem of gems) {
      group.remove(gem.node);
      gem.bodyMaterial.dispose();
      gem.ringMaterial.dispose();
      gem.halo.material.dispose();
    }
    gems.length = 0;
    world.crystals.forEach((spot, index) => gems.push(buildGem(spot, index)));
  }

  function update(dt) {
    clock += dt;
    for (const gem of gems) {
      gem.node.rotation.y += dt * 1.1;
      gem.node.rotation.x += dt * 0.35;
      gem.node.position.y = gem.spot.y + Math.sin(clock * 1.7 + gem.phase) * 0.16;
      gem.halo.material.opacity = 0.55 + Math.sin(clock * 2.4 + gem.phase) * 0.2;
      if (!gem.taken) continue;
      gem.pop += dt;
      const t = Math.min(1, gem.pop / 0.4);
      gem.node.scale.setScalar(1 + t * 1.8);
      gem.bodyMaterial.opacity = 1 - t;
      gem.ringMaterial.opacity = 0.7 * (1 - t);
      gem.halo.material.opacity = 0.8 * (1 - t);
      if (t >= 1) gem.node.visible = false;
    }
  }

  /** Take any crystal the body is touching; returns the gem taken, or null. */
  function collect(point) {
    for (const gem of gems) {
      if (gem.taken) continue;
      const dx = gem.node.position.x - point.x;
      const dy = gem.node.position.y - point.y;
      const dz = gem.node.position.z - point.z;
      if (dx * dx + dy * dy + dz * dz > 1.8) continue;
      gem.taken = true;
      return gem;
    }
    return null;
  }

  function reset() {
    for (const gem of gems) {
      gem.taken = false;
      gem.pop = 0;
      gem.node.visible = true;
      gem.node.scale.setScalar(1);
      gem.bodyMaterial.opacity = 1;
      gem.ringMaterial.opacity = 0.7;
    }
  }

  rebuild();

  return { group, gems, update, collect, reset, rebuild };
}
