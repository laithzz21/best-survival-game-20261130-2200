// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps,
// and the renderer paints what is there. The game moves between five screens: title, play,
// paused, game over and win.
// ?seed=N fixes the random pattern. ?shot=day|gather|night|build (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, stepWorld, EVENT_BUILD, EVENT_DAWN, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_OVER, EVENT_WIN, EVENT_WOLF_DIE, EVENT_BITE } from './world.js';
import { ACTION_BUILD_FIRE, ACTION_BUILD_SHELTER, ACTION_CONFIRM, ACTION_EAT, ACTION_GATHER, ACTION_JUMP, ACTION_PAUSE, ACTION_SWING, blankInput, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

// What the headless play-test reads: the live world and screen (both paths).
window.__game = { world, screen: SCREEN_TITLE, get best() { return 0; } };

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* storage off: best lasts this visit only */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__game.screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // What the headless play-test reads: the live world and screen.
  window.__game = { world, get screen() { return screen; }, get best() { return best; } };

  function announce(message) { status.textContent = message; }

  function startGame() {
    sound.unlock();
    resetWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Emberfall Vale. Gather, build, and survive the night.');
  }

  function playEvents(events) {
    if (events & EVENT_GATHER) sound.chop();
    if (events & EVENT_EAT) sound.eat();
    if (events & EVENT_BUILD) sound.build();
    if (events & EVENT_HIT) sound.hit();
    if (events & EVENT_BITE) sound.growl();
    if (events & EVENT_WOLF_DIE) sound.wolfDie();
    if (events & EVENT_DAWN) sound.dawn();
    if (events & EVENT_WIN) sound.win();
    if (events & EVENT_OVER) sound.lose();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    }
    if ((actions & ACTION_CONFIRM) || click) {
      sound.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
        startGame();
        return;
      }
    }
    if (screen === SCREEN_PLAY) {
      const step = blankInput();
      step.move = input.direction();
      step.jump = Boolean(actions & ACTION_JUMP);
      step.gather = Boolean(actions & ACTION_GATHER);
      step.eat = Boolean(actions & ACTION_EAT);
      if (actions & ACTION_BUILD_FIRE) step.build = 'campfire';
      else if (actions & ACTION_BUILD_SHELTER) step.build = 'shelter';
      step.swing = Boolean(actions & ACTION_SWING) || click !== null;
      if (click) {
        const mouse = input.mousePos();
        step.swingAt = mouse.x + world.cameraX;
      }
      while (accumulator >= STEP) {
        const events = stepWorld(world, STEP, step);
        playEvents(events);
        step.jump = false;
        step.gather = false;
        step.eat = false;
        step.build = null;
        step.swing = false;
        step.swingAt = null;
        accumulator -= STEP;
        if (world.over) {
          screen = SCREEN_OVER;
          if (world.score > best) { best = world.score; saveBest(best); }
          announce(`The vale claims you. Score ${world.score}. Best ${best}.`);
          break;
        }
        if (world.won) {
          screen = SCREEN_WIN;
          if (world.score > best) { best = world.score; saveBest(best); }
          announce(`You survived the vale! Score ${world.score}. Best ${best}.`);
          break;
        }
      }
    } else if (screen === SCREEN_TITLE) {
      // The title screen idles the vale behind it so the scene stays alive.
      while (accumulator >= STEP) {
        stepWorld(world, STEP, blankInput());
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });

  announce('Emberfall Vale. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
