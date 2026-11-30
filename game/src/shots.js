// Deterministic screenshot scenes behind ?shot=day|gather|night|build.
// Each one plays the real rules forward from a fresh world for a fixed number of steps, steered
// by a small scripted pilot (walk to the nearest tree, chop it, pick berries, build by the fire,
// stand and fight), so every frame is what a short game really looks like and the same seed
// always gives the same frame. Staging may set the clock, the day and the pack directly — the
// gathering, building and fighting that follow are the real rules.
import { STEP } from './config.js';
import { groundYAt, nearestGatherableFor, nearestResourceFor, stepWorld } from './world.js';
import { SCREEN_PLAY } from './render.js';
import { blankInput } from './input.js';

function run(world, seconds, makeInput) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, STEP, makeInput(i, world));
  }
}

/** Walk toward `x`, gather when something is in reach, swing when a wolf is. */
function toward(world, x, opts = {}) {
  const input = blankInput();
  const p = world.player;
  const dx = x - p.x;
  input.move = Math.abs(dx) > 12 ? Math.sign(dx) : 0;
  if (opts.gather) {
    const near = nearestGatherableFor(world);
    if (near && Math.abs(near.x - p.x) < 80) input.gather = true;
  }
  if (opts.fight) {
    const wolf = world.wolves[0];
    if (wolf && Math.abs(wolf.x - p.x) < 80) {
      input.swing = true;
      input.swingAt = wolf.x;
    }
  }
  return input;
}

export function stageShot(name, world) {
  if (name === 'gather') {
    // Chop a pine down, then pick a berry bush clean: wood and berries in the pack.
    const tree = nearestResourceFor(world, 'tree');
    run(world, 5, () => toward(world, tree.x, { gather: true }));
    run(world, 5, () => toward(world, tree.x, { gather: true }));
    const bush = nearestResourceFor(world, 'bush');
    run(world, 4, () => toward(world, bush.x, { gather: true }));
    run(world, 3, () => toward(world, bush.x, { gather: true }));
    return { screen: SCREEN_PLAY };
  }
  if (name === 'night') {
    // Dusk, a campfire lit, and a wolf circling the firelight: the night threat on screen.
    world.timeOfDay = 0.5;
    world.inv = { wood: 10, stone: 6, berries: 4, meat: 0 };
    world.player.hunger = 58;
    run(world, 1, (i) => {
      const input = blankInput();
      if (i === 0) input.build = 'campfire';
      return input;
    });
    run(world, 2, () => toward(world, world.player.x + 140));
    // Night is falling and the wolf is already close; the survivor stands by the fire,
    // which holds the wolf at the edge of the light.
    world.timeOfDay = 0.62;
    const fireX = world.campfires[0].x;
    world.wolves.push({
      x: world.player.x + 300,
      y: groundYAt(world.player.x + 300),
      hp: 100,
      speed: 148,
      facing: -1,
      attackCd: 0,
      biteCd: 0,
      stun: 0,
      walkPhase: 0,
      growled: true,
    });
    world.message = 'A wolf is hunting in the dark…';
    world.messageTime = 3;
    run(world, 3, () => toward(world, fireX + 30));
    run(world, 7, () => toward(world, fireX + 30, { fight: false }));
    return { screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    // Morning of day two: a campfire and a lean-to stand, the pack is full, and a wolf just
    // paid for coming too close — its meat is in the inventory.
    world.day = 2;
    world.timeOfDay = 0.1;
    world.inv = { wood: 16, stone: 10, berries: 6, meat: 0 };
    run(world, 1, (i) => {
      const input = blankInput();
      if (i === 0) input.build = 'campfire';
      return input;
    });
    run(world, 2, () => toward(world, world.player.x + 150));
    run(world, 1, (i) => {
      const input = blankInput();
      if (i === 0) input.build = 'shelter';
      return input;
    });
    const tree = nearestResourceFor(world, 'tree');
    run(world, 4, () => toward(world, tree.x, { gather: true }));
    run(world, 4, () => toward(world, tree.x, { gather: true }));
    world.wolves.push({
      x: world.player.x + 200,
      y: groundYAt(world.player.x + 200),
      hp: 100,
      speed: 160,
      facing: -1,
      attackCd: 0,
      biteCd: 0,
      stun: 0,
      walkPhase: 0,
      growled: true,
    });
    run(world, 10, () => toward(world, world.wolves[0] ? world.wolves[0].x : world.player.x, { fight: true }));
    // End standing between the campfire and the shelter so both builds are in frame.
    const fireX = world.campfires[0].x;
    const shelterX = world.shelters[0].x;
    run(world, 3, () => toward(world, (fireX + shelterX) / 2 + 40));
    return { screen: SCREEN_PLAY };
  }
  // day: the first morning — walk into the pines, take a first swing at a tree.
  const tree = nearestResourceFor(world, 'tree');
  run(world, 4, () => toward(world, tree.x, { gather: true }));
  run(world, 3, () => toward(world, tree.x, { gather: true }));
  return { screen: SCREEN_PLAY };
}
