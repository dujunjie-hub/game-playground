// Ember Vale — Lantern Courier. Boot, the one loop, and the screens:
// title over the living vale, the round itself, the big map, and dusk's end.
// ?shot=cover|route|map|dusk stages a screenshot scene (see shots.js).

import { createAudio } from './audio.js';
import { makeCamera } from './engine3d.js';
import { drawBigMap, drawFinish, drawHud, drawTitle } from './hud.js';
import { createInput } from './input.js';
import { createPlayer, stepCamera, stepPlayer } from './player.js';
import { createQuest } from './quests.js';
import { createRandom } from './random.js';
import { createRenderer } from './renderer.js';
import { stageShot } from './shots.js';
import { scatterFireflies, scatterProps } from './world-data.js';

const STEP = 1 / 60;
const DAY_RATE = 0.00155; // a full round of daylight lasts about six minutes

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261226;

function createState() {
  const random = createRandom(seed);
  return {
    time: 0,
    dayFraction: 0.30,
    screen: 'title',
    mapOpen: false,
    player: createPlayer(),
    camera: { ...makeCamera(), yaw: 2.65, pitch: -0.20, distance: 36, viewHeight: 720 },
    quest: createQuest(),
    props: scatterProps(),
    fireflies: scatterFireflies(random),
    audio: createAudio(),
    ambientTimer: 0,
  };
}

let state = createState();
const renderer = createRenderer(canvas);
const input = createInput(canvas);

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 1.6);
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  state.camera.viewHeight = canvas.height;
}
window.addEventListener('resize', resize);
resize();

function announce(text) {
  status.textContent = text;
}

function step(frame, dt) {
  state.time += dt;
  if (state.screen === 'title') {
    // Slow orbit over Hearthwick while the title card breathes.
    state.camera.yaw += dt * 0.045;
    stepCamera(state.camera, state.player, frame, dt, false);
    if (frame.anyKey) {
      state.screen = 'play';
      state.audio.unlock();
      announce('The lantern round begins. Light Hearthwick Shrine first.');
    }
    return;
  }
  if (frame.mapPressed) state.mapOpen = !state.mapOpen;
  if (frame.pausePressed && state.mapOpen) state.mapOpen = false;
  if (!state.mapOpen) {
    stepPlayer(state.player, frame, dt);
    state.dayFraction = Math.min(0.94, state.dayFraction + DAY_RATE * dt);
    const before = state.quest.stage;
    state.quest.update(state);
    if (state.quest.stage !== before) announce(state.quest.banner);
  }
  stepCamera(state.camera, state.player, frame, dt, false);
  // Ambient life: birdsong by day, crickets as the light goes.
  state.ambientTimer -= dt;
  if (state.ambientTimer <= 0) {
    state.ambientTimer = 2.6 + Math.random() * 3.4;
    if (state.dayFraction > 0.72) state.audio.crickets();
    else state.audio.birdsong();
  }
}

function paint() {
  renderer.render(state);
  const ctx = renderer.ctx;
  if (state.screen === 'title') {
    drawTitle(ctx, state);
  } else {
    drawHud(ctx, state);
    if (state.mapOpen) drawBigMap(ctx, state);
    else if (state.quest.finished) drawFinish(ctx, state);
  }
}

if (shot) {
  stageShot(state, shot);
  // Paint twice so caches warm and the frame is exactly the staged scene.
  paint();
  paint();
  window.__shotReady = true;
} else {
  let last = performance.now();
  let accumulator = 0;
  const loop = (now) => {
    requestAnimationFrame(loop);
    let frameTime = (now - last) / 1000;
    last = now;
    if (frameTime > 0.25) frameTime = 0.25;
    accumulator += frameTime;
    const frame = input.poll(state.camera.yaw);
    let first = true;
    while (accumulator >= STEP) {
      step(first ? frame : { ...frame, jumpPressed: false, mountPressed: false, mapPressed: false, pausePressed: false }, STEP);
      first = false;
      accumulator -= STEP;
    }
    paint();
  };
  requestAnimationFrame(loop);
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && state.quest.finished) {
      const keepAudio = state.audio;
      state = createState();
      state.audio = keepAudio;
      state.screen = 'play';
      resize();
    }
  });
}
