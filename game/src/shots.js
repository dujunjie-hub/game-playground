// Screenshot scenes behind ?shot=cover|route|map|dusk. Each stages a real
// moment of the round — same world, same renderer, same HUD — with the
// courier placed mid-journey so the frame shows the game being played.
// Compositions are chosen so the courier, the cart, the golden route and
// at least two named landmarks share every frame, clear of foreground trees.

import { groundHeight } from './world-data.js';
import { stepCamera } from './player.js';

function place(state, x, z, heading, cameraYaw, pitch, distance) {
  const player = state.player;
  player.x = x; player.z = z;
  player.y = groundHeight(x, z);
  player.heading = heading;
  player.speed = 12;
  state.camera.yaw = cameraYaw;
  state.camera.pitch = pitch;
  state.camera.distance = distance;
  stepCamera(state.camera, player, {}, 1, true);
}

function parkCartBesideCourier(state, x, z, heading) {
  const cart = state.player.cart;
  cart.x = x; cart.z = z;
  cart.y = groundHeight(x, z);
  cart.heading = heading;
  cart.speed = 0;
}

function lightShrines(state, count) {
  state.quest.shrines.forEach((shrine, i) => { shrine.lit = i < count; });
  state.quest.stage = count;
  state.quest.score = 400 * count + 360;
  state.quest.fireflies = 7 + count * 4;
}

export function stageShot(state, shot) {
  state.screen = 'play';
  state.time = 42;
  if (shot === 'cover') {
    // Morning on the road south of Hearthwick: courier and sail cart large
    // in the foreground, clock tower and village ahead, Barleywind Mill on
    // the left horizon, golden route dots running to the first shrine.
    // No banner — the quest card carries the objective, the view stays open.
    state.dayFraction = 0.335;
    lightShrines(state, 0);
    state.quest.discovered.add('village');
    place(state, 132, 176, 1.88, 0.30, 0.025, 26);
    parkCartBesideCourier(state, 170, 162, 1.48);
  } else if (shot === 'route') {
    // Mid-round in the sail cart, three-quarter view on the dirt road,
    // Barleywind Mill and its shrine ahead, route dots streaming onward,
    // wheat fields and autumn trees either side.
    state.dayFraction = 0.47;
    lightShrines(state, 1);
    state.quest.discovered.add('village');
    state.quest.discovered.add('windmill');
    state.quest.toast = 'Discovered Barleywind Mill +120';
    state.quest.toastUntil = state.time + 30;
    place(state, 116, -168, -0.34, -0.86, -0.03, 28);
    const player = state.player;
    player.mounted = true;
    player.cart.x = player.x; player.cart.z = player.z;
    player.cart.y = player.y;
    player.cart.heading = -0.34;
    player.cart.speed = 34;
    player.cart.wheelSpin = 2.1;
    player.speed = 34;
    stepCamera(state.camera, player, {}, 1, true);
  } else if (shot === 'map') {
    // The full vale map over the living valley: road, landmarks, lit shrines
    // and the dashed route to the next delivery, all matching the world.
    // The rest of the HUD steps aside while the map is open.
    state.dayFraction = 0.63;
    lightShrines(state, 2);
    for (const id of ['village', 'windmill', 'arch']) state.quest.discovered.add(id);
    place(state, 138, 152, 0.34, 0.30, -0.06, 30);
    parkCartBesideCourier(state, 152, 150, 0.34);
    state.mapOpen = true;
  } else {
    // Dusk on the Mirror Lake shore: three shrines lit, the lake shrine's
    // beacon across the water, Gullspire Lighthouse sweeping its beam,
    // Lantern Harbor glowing on the left, fireflies up.
    // state.time is set so the lighthouse beam rakes across the frame.
    state.dayFraction = 0.80;
    state.time = 83.8; // lighthouse beam rakes toward the courier
    lightShrines(state, 3);
    for (const id of ['village', 'windmill', 'arch', 'lighthouse']) state.quest.discovered.add(id);
    state.quest.toast = 'Three shrines lit — one waits across the lake';
    state.quest.toastUntil = state.time + 30;
    place(state, -146, 164, -1.42, -2.36, -0.02, 28);
    parkCartBesideCourier(state, -139, 171, -1.85);
  }
}
