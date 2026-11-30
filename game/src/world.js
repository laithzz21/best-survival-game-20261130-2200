// The vale itself: a side-view strip of pine woodland 3200 units wide, with one survivor, the
// things they can gather and build, and the wolves that come out at night. The world advances in
// fixed 1/60 s steps from plain input objects, so the live game and the screenshot autopilot run
// exactly the same rules.
import { COSTS, DAY_LENGTH, FIELD, NEEDS, PLAYER, SCORE, STEP, WIN_DAY, WOLF, WORLD_WIDTH } from './config.js';

export const EVENT_GATHER = 1;
export const EVENT_HIT = 2;
export const EVENT_WOLF_DIE = 4;
export const EVENT_BUILD = 8;
export const EVENT_EAT = 16;
export const EVENT_DAWN = 32;
export const EVENT_OVER = 64;
export const EVENT_WIN = 128;
export const EVENT_BITE = 256;

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';

/** The ground's height at a world x: gentle rolling hills, the same every seed. */
export function groundYAt(x) {
  return FIELD.groundY + 22 * Math.sin(x * 0.0035 + 1.7) + 9 * Math.sin(x * 0.009 + 0.4);
}

function scatter(random, count, minX, maxX, minGap) {
  const xs = [];
  let guard = 0;
  while (xs.length < count && guard < 400) {
    guard += 1;
    const x = minX + random() * (maxX - minX);
    if (xs.every((other) => Math.abs(other - x) > minGap)) xs.push(x);
  }
  return xs.sort((a, b) => a - b);
}

export function createWorld(random) {
  const world = {
    random,
    time: 0,
    day: 1,
    /** 0 at dawn, 1 at the next dawn. Night is 0.52 to 0.95. */
    timeOfDay: 0.06,
    over: false,
    won: false,
    score: 0,
    gathered: 0,
    built: 0,
    wolvesSlain: 0,
    message: '',
    messageTime: 0,
    banner: '',
    bannerTime: 0,
    spawnTimer: 0,
    cameraX: 0,
    player: {
      x: 420,
      y: groundYAt(420),
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      hp: PLAYER.maxHp,
      hunger: PLAYER.maxHunger,
      swing: 0,
      swingCd: 0,
      gatherCd: 0,
      hurt: 0,
      walkPhase: 0,
    },
    inv: { wood: 0, stone: 0, berries: 0, meat: 0 },
    trees: [],
    rocks: [],
    bushes: [],
    campfires: [],
    shelters: [],
    wolves: [],
    particles: [],
    floats: [],
  };
  for (const x of scatter(random, 14, 150, WORLD_WIDTH - 150, 150)) {
    world.trees.push({ kind: KIND_TREE, x, y: groundYAt(x), hp: 3, maxHp: 3, sway: random() * Math.PI * 2, size: 0.85 + random() * 0.35 });
  }
  for (const x of scatter(random, 8, 200, WORLD_WIDTH - 200, 220)) {
    world.rocks.push({ kind: KIND_ROCK, x, y: groundYAt(x), hp: 3, maxHp: 3, size: 0.8 + random() * 0.5 });
  }
  for (const x of scatter(random, 10, 180, WORLD_WIDTH - 180, 180)) {
    world.bushes.push({ kind: KIND_BUSH, x, y: groundYAt(x), hp: 2, maxHp: 2, regrow: 0, size: 0.9 + random() * 0.3 });
  }
  return world;
}

export function resetWorld(world) {
  const fresh = createWorld(world.random);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

/** True while the sun is down. */
export function isNight(world) {
  return world.timeOfDay >= 0.52 && world.timeOfDay < 0.95;
}

/** Morning, day, dusk or night, for the HUD clock. */
export function phaseName(world) {
  const t = world.timeOfDay;
  if (t < 0.12) return 'MORNING';
  if (t < 0.45) return 'DAY';
  if (t < 0.55) return 'DUSK';
  if (t < 0.95) return 'NIGHT';
  return 'DAWN';
}

function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color, life: 1.4 });
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.random() * Math.PI * 2;
    const v = speed * (0.4 + world.random() * 0.8);
    world.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: 0.5 + world.random() * 0.5, color, size: 3 + world.random() * 4 });
  }
}

function nearestResource(world, kind, maxDist) {
  const p = world.player;
  let best = null;
  let bestD = maxDist;
  const lists = kind === KIND_TREE ? world.trees : kind === KIND_ROCK ? world.rocks : world.bushes;
  for (const r of lists) {
    if (r.hp <= 0) continue;
    const d = Math.abs(r.x - p.x);
    if (d < bestD) { bestD = d; best = r; }
  }
  return best;
}

function nearestGatherable(world) {
  const p = world.player;
  let best = null;
  let bestD = PLAYER.gatherRange;
  for (const list of [world.trees, world.rocks, world.bushes]) {
    for (const r of list) {
      if (r.hp <= 0) continue;
      const d = Math.abs(r.x - p.x);
      if (d < bestD) { bestD = d; best = r; }
    }
  }
  return best;
}

function nearCampfire(world) {
  const p = world.player;
  return world.campfires.some((f) => Math.abs(f.x - p.x) < NEEDS.campfireRadius);
}

function nearShelter(world) {
  const p = world.player;
  return world.shelters.some((s) => Math.abs(s.x - p.x) < NEEDS.shelterRadius);
}

function tryGather(world) {
  const p = world.player;
  if (p.gatherCd > 0) return 0;
  const target = nearestGatherable(world);
  if (!target) return 0;
  p.gatherCd = 0.42;
  p.swing = PLAYER.swingSeconds;
  target.hp -= 1;
  let gained = '';
  if (target.kind === KIND_TREE) {
    world.inv.wood += 1;
    gained = '+1 WOOD';
    burst(world, target.x, target.y - 70, '#b07a45', 8, 160);
    if (target.hp === 0) {
      world.inv.wood += 2;
      gained = '+3 WOOD — TREE DOWN!';
      burst(world, target.x, target.y - 40, '#5d8a3c', 16, 220);
    }
  } else if (target.kind === KIND_ROCK) {
    world.inv.stone += 1;
    gained = '+1 STONE';
    burst(world, target.x, target.y - 20, '#9aa3ad', 8, 160);
    if (target.hp === 0) {
      world.inv.stone += 1;
      gained = '+2 STONE — BOULDER SPLIT!';
    }
  } else {
    world.inv.berries += 2;
    gained = '+2 BERRIES';
    burst(world, target.x, target.y - 24, '#d94f6a', 10, 140);
    if (target.hp === 0) {
      target.regrow = 45;
      gained = '+2 BERRIES — BUSH PICKED CLEAN';
    }
  }
  world.gathered += 1;
  world.score += SCORE.gather;
  addFloat(world, target.x, target.y - 96, gained, '#f2c94c');
  return EVENT_GATHER;
}

function tryEat(world) {
  const p = world.player;
  if (world.inv.berries > 0) {
    world.inv.berries -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 22);
    p.hp = Math.min(PLAYER.maxHp, p.hp + 4);
    addFloat(world, p.x, p.y - 80, '+22 HUNGER', '#f2a33c');
    return EVENT_EAT;
  }
  if (world.inv.meat > 0) {
    world.inv.meat -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 30);
    p.hp = Math.min(PLAYER.maxHp, p.hp + 2);
    addFloat(world, p.x, p.y - 80, '+30 HUNGER', '#f2a33c');
    return EVENT_EAT;
  }
  world.message = 'Nothing to eat — pick berries from a bush (E).';
  world.messageTime = 2.5;
  return 0;
}

function tryBuild(world, kind) {
  const p = world.player;
  const cost = COSTS[kind];
  const list = kind === 'campfire' ? world.campfires : world.shelters;
  if (list.some((s) => Math.abs(s.x - p.x) < 70)) {
    world.message = 'Too close to another build — step aside.';
    world.messageTime = 2.5;
    return 0;
  }
  if (world.inv.wood < cost.wood || world.inv.stone < cost.stone) {
    world.message = `Need ${cost.wood} wood and ${cost.stone} stone for a ${kind}.`;
    world.messageTime = 2.5;
    return 0;
  }
  world.inv.wood -= cost.wood;
  world.inv.stone -= cost.stone;
  const y = groundYAt(p.x);
  if (kind === 'campfire') world.campfires.push({ x: p.x, y, flame: 0 });
  else world.shelters.push({ x: p.x, y });
  world.built += 1;
  world.score += SCORE.build;
  addFloat(world, p.x, y - 90, kind === 'campfire' ? 'CAMPFIRE BUILT!' : 'SHELTER BUILT!', '#f2c94c');
  burst(world, p.x, y - 30, '#f2c94c', 12, 180);
  return EVENT_BUILD;
}

function trySwing(world, atX) {
  const p = world.player;
  if (p.swingCd > 0) return 0;
  p.swingCd = PLAYER.swingCooldown;
  p.swing = PLAYER.swingSeconds;
  if (atX !== null && atX !== undefined) p.facing = atX >= p.x ? 1 : -1;
  let events = 0;
  // The axe also chops whatever resource is in reach.
  const target = nearestGatherable(world);
  if (target && Math.abs(target.x - p.x) < PLAYER.axeRange) {
    events |= tryGather(world);
  }
  for (const wolf of world.wolves) {
    const dx = wolf.x - p.x;
    if (Math.abs(dx) < PLAYER.axeRange && Math.sign(dx) === p.facing) {
      wolf.hp -= PLAYER.axeDamage;
      wolf.x += p.facing * 26;
      wolf.stun = 0.35;
      burst(world, wolf.x, wolf.y - 34, '#e5534b', 8, 200);
      addFloat(world, wolf.x, wolf.y - 70, `-${PLAYER.axeDamage}`, '#ff8a80');
      events |= EVENT_HIT;
    }
  }
  return events;
}

function spawnWolf(world, x) {
  const p = world.player;
  const side = x === undefined ? (world.random() < 0.5 ? -1 : 1) : 0;
  const wx = x !== undefined ? x : Math.max(60, Math.min(WORLD_WIDTH - 60, p.x + side * (560 + world.random() * 240)));
  world.wolves.push({
    x: wx,
    y: groundYAt(wx),
    hp: WOLF.hp,
    speed: WOLF.speed + WOLF.speedPerDay * (world.day - 1),
    facing: wx > p.x ? -1 : 1,
    attackCd: 0,
    biteCd: 0,
    stun: 0,
    walkPhase: world.random() * 6,
    growled: false,
  });
  world.message = 'A wolf is hunting in the dark…';
  world.messageTime = 3;
  return EVENT_BITE;
}

/** Advance the world one fixed step. Returns an event bitmask for sounds. */
export function stepWorld(world, dt, input) {
  if (world.over || world.won) return 0;
  let events = 0;
  const p = world.player;
  world.time += dt;

  // --- the clock: a day passes, dawn breaks, the count rises ---
  const before = world.timeOfDay;
  world.timeOfDay += dt / DAY_LENGTH;
  if (world.timeOfDay >= 1) {
    world.timeOfDay -= 1;
    world.day += 1;
    world.score += SCORE.dawn;
    if (world.day >= WIN_DAY) {
      world.won = true;
      world.banner = 'YOU SURVIVED THE VALE!';
      world.bannerTime = 6;
      return EVENT_WIN;
    }
    world.banner = `DAWN OF DAY ${world.day} — YOU SURVIVED!  +${SCORE.dawn}`;
    world.bannerTime = 4;
    events |= EVENT_DAWN;
  }
  // Dusk falls: the first wolf of the night slips out of the trees.
  if (before < 0.52 && world.timeOfDay >= 0.52) {
    spawnWolf(world);
  }
  // Later in the night, more wolves, up to one per day survived plus one.
  if (isNight(world)) {
    world.spawnTimer -= dt;
    if (world.spawnTimer <= 0 && world.wolves.length < world.day) {
      spawnWolf(world);
      world.spawnTimer = 18 + world.random() * 8;
    }
  }

  // --- the survivor: run, jump, swing, gather, eat, build ---
  if (input.move !== 0) p.facing = input.move;
  p.vx = input.move * PLAYER.speed;
  p.x = Math.max(30, Math.min(WORLD_WIDTH - 30, p.x + p.vx * dt));
  if (p.onGround && input.jump) {
    p.vy = PLAYER.jumpVelocity;
    p.onGround = false;
  }
  p.vy += PLAYER.gravity * dt;
  p.y += p.vy * dt;
  const ground = groundYAt(p.x);
  if (p.y >= ground) {
    p.y = ground;
    p.vy = 0;
    p.onGround = true;
  }
  if (p.vx !== 0 && p.onGround) p.walkPhase += dt * 11;
  if (p.swing > 0) p.swing -= dt;
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.gatherCd > 0) p.gatherCd -= dt;
  if (p.hurt > 0) p.hurt -= dt;
  if (input.gather) events |= tryGather(world);
  if (input.eat) events |= tryEat(world);
  if (input.build) events |= tryBuild(world, input.build);
  if (input.swing) events |= trySwing(world, input.swingAt);

  // --- needs: hunger falls, starvation bites, a full belly mends ---
  const sheltered = nearShelter(world);
  p.hunger -= NEEDS.hungerPerSecond * (sheltered ? NEEDS.shelterHungerFactor : 1) * dt;
  if (p.hunger < 0) p.hunger = 0;
  if (p.hunger <= 0) {
    p.hp -= NEEDS.starveHpPerSecond * dt;
  } else if (p.hunger > NEEDS.wellFedAbove) {
    p.hp = Math.min(PLAYER.maxHp, p.hp + NEEDS.wellFedHpPerSecond * dt);
  }
  if (nearCampfire(world)) {
    p.hp = Math.min(PLAYER.maxHp, p.hp + NEEDS.campfireHpPerSecond * dt);
  }

  // --- wolves: stalk, circle the firelight, bite ---
  for (const wolf of world.wolves) {
    if (wolf.stun > 0) wolf.stun -= dt;
    if (wolf.biteCd > 0) wolf.biteCd -= dt;
    if (wolf.attackCd > 0) wolf.attackCd -= dt;
    const dx = p.x - wolf.x;
    const dist = Math.abs(dx);
    if (!wolf.growled && dist < 420) {
      wolf.growled = true;
      events |= EVENT_BITE;
    }
    const fire = world.campfires.find((f) => Math.abs(f.x - wolf.x) < WOLF.fireKeepAway);
    if (wolf.stun <= 0) {
      if (fire) {
        // A lit campfire holds the wolf off: it paces outside the firelight and never bites
        // while the flames stand between it and the survivor.
        const dFire = Math.abs(fire.x - wolf.x);
        if (dFire < 130) {
          wolf.x += Math.sign(wolf.x - fire.x || 1) * wolf.speed * 0.5 * dt;
        } else if (dist > WOLF.biteRange) {
          const nextX = wolf.x + Math.sign(dx) * wolf.speed * dt;
          if (Math.abs(fire.x - nextX) >= 130) wolf.x = nextX;
          wolf.facing = Math.sign(dx);
          wolf.walkPhase += dt * 12;
        }
      } else if (dist > WOLF.biteRange) {
        wolf.x += Math.sign(dx) * wolf.speed * dt;
        wolf.facing = Math.sign(dx);
        wolf.walkPhase += dt * 12;
      } else if (wolf.biteCd <= 0 && p.hurt <= 0) {
        wolf.biteCd = WOLF.biteCooldown;
        p.hp -= WOLF.biteDamage;
        p.hurt = PLAYER.hurtInvulnerable;
        p.x += Math.sign(dx) * -18;
        burst(world, p.x, p.y - 40, '#e5534b', 8, 180);
        addFloat(world, p.x, p.y - 80, `-${WOLF.biteDamage}`, '#ff8a80');
        events |= EVENT_BITE;
      }
    }
    wolf.y = groundYAt(wolf.x);
  }
  // The dead leave meat behind.
  for (let i = world.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = world.wolves[i];
    if (wolf.hp <= 0) {
      world.wolves.splice(i, 1);
      world.inv.meat += 2;
      world.wolvesSlain += 1;
      world.score += SCORE.wolf;
      addFloat(world, wolf.x, wolf.y - 70, '+2 MEAT', '#c98a6b');
      burst(world, wolf.x, wolf.y - 30, '#8a8f96', 14, 200);
      events |= EVENT_WOLF_DIE;
    }
  }

  // --- regrowth, embers, floating words ---
  for (const bush of world.bushes) {
    if (bush.hp <= 0 && bush.regrow > 0) {
      bush.regrow -= dt;
      if (bush.regrow <= 0) bush.hp = bush.maxHp;
    }
  }
  for (const fire of world.campfires) fire.flame += dt;
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const pt = world.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 500 * dt;
    if (pt.life <= 0) world.particles.splice(i, 1);
  }
  for (let i = world.floats.length - 1; i >= 0; i -= 1) {
    const f = world.floats[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) world.floats.splice(i, 1);
  }
  if (world.messageTime > 0) world.messageTime -= dt;
  if (world.bannerTime > 0) world.bannerTime -= dt;

  // --- the end of the road ---
  if (p.hp <= 0) {
    p.hp = 0;
    world.over = true;
    world.banner = `THE VALE CLAIMS ANOTHER TRAVELER — DAY ${world.day}`;
    world.bannerTime = 6;
    return events | EVENT_OVER;
  }

  // The camera trails the survivor.
  const targetCam = Math.max(0, Math.min(WORLD_WIDTH - FIELD.width, p.x - FIELD.width / 2));
  world.cameraX += (targetCam - world.cameraX) * Math.min(1, dt * 6);
  return events;
}

/** The nearest thing the survivor can gather, for hints and the autopilot. */
export function nearestGatherableFor(world) {
  return nearestGatherable(world);
}

export function nearestResourceFor(world, kind) {
  return nearestResource(world, kind, 4000);
}
