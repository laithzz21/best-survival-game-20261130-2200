// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The world is wider than the screen; the camera follows the player. */
export const WORLD_WIDTH = 3200;

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn) in seconds of play. */
export const DAY_LENGTH = 75;

/** Survive this many dawns and the vale is yours. */
export const WIN_DAY = 4;

export const PLAYER = {
  width: 34,
  height: 56,
  speed: 265,
  jumpVelocity: -540,
  gravity: 1450,
  maxHp: 100,
  maxHunger: 100,
  axeDamage: 34,
  axeRange: 82,
  swingSeconds: 0.28,
  swingCooldown: 0.38,
  gatherRange: 86,
  hurtInvulnerable: 0.9,
};

/** Hunger drains this fast per second; starving drains health instead. */
export const NEEDS = {
  hungerPerSecond: 0.55,
  shelterHungerFactor: 0.5,
  starveHpPerSecond: 2.5,
  wellFedHpPerSecond: 0.6,
  wellFedAbove: 60,
  campfireHpPerSecond: 1.2,
  campfireRadius: 170,
  shelterRadius: 200,
};

export const COSTS = {
  campfire: { wood: 5, stone: 2 },
  shelter: { wood: 8, stone: 4 },
};

export const WOLF = {
  hp: 100,
  speed: 148,
  speedPerDay: 12,
  biteDamage: 9,
  biteCooldown: 1.0,
  biteRange: 48,
  /** Wolves will not come closer than this to a lit campfire. */
  fireKeepAway: 225,
};

export const SCORE = {
  gather: 10,
  build: 25,
  wolf: 50,
  dawn: 100,
};

export const PALETTE = {
  panel: 'rgba(16, 20, 28, 0.78)',
  panelEdge: '#3a4556',
  text: '#eef1f5',
  muted: '#aab3c2',
  health: '#e5534b',
  healthBack: '#3a1d1d',
  hunger: '#f2a33c',
  hungerBack: '#3a2c17',
  wood: '#b07a45',
  stone: '#9aa3ad',
  berry: '#d94f6a',
  meat: '#c98a6b',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-vale.best';
