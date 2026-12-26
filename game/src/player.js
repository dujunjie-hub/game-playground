// The courier and her sail cart: weighted movement on foot, momentum and
// steering in the cart, slope and water resistance, and the follow camera.

import { WORLD, groundHeight } from './world-data.js';
import { clamp, lerp } from './random.js';

export function createPlayer() {
  const spawnY = groundHeight(WORLD.spawn.x, WORLD.spawn.z);
  return {
    x: WORLD.spawn.x, y: spawnY, z: WORLD.spawn.z,
    heading: 2.65, speed: 0, vy: 0, grounded: true,
    mounted: false, stamina: 1,
    cart: {
      x: WORLD.spawn.x + 9, y: groundHeight(WORLD.spawn.x + 9, WORLD.spawn.z + 4),
      z: WORLD.spawn.z + 4, heading: 2.65, speed: 0, wheelSpin: 0,
    },
  };
}

function groundAt(x, z) {
  return Math.max(groundHeight(x, z), WORLD.waterLevel - 0.4);
}

function clampToVale(body) {
  body.x = clamp(body.x, -WORLD.half + 18, WORLD.half - 18);
  body.z = clamp(body.z, -WORLD.half + 18, WORLD.half - 18);
}

/** Advance the courier (and cart) one fixed step from the input state. */
export function stepPlayer(player, input, dt) {
  const cart = player.cart;
  if (input.mountPressed) {
    if (player.mounted) {
      player.mounted = false;
      player.x = cart.x + Math.cos(cart.heading) * 5;
      player.z = cart.z + Math.sin(cart.heading) * 5;
      player.y = groundAt(player.x, player.z);
      player.speed = 0;
    } else if (Math.hypot(player.x - cart.x, player.z - cart.z) < 13) {
      player.mounted = true;
    }
  }

  if (player.mounted) {
    // Sail cart: throttle builds momentum, steering bites harder at speed,
    // hills bleed speed and the lake drags like treacle.
    const throttle = (input.forward ? 1 : 0) - (input.back ? 0.55 : 0);
    const slope = (groundAt(cart.x + Math.sin(cart.heading) * 8, cart.z - Math.cos(cart.heading) * 8)
      - groundAt(cart.x, cart.z)) / 8;
    cart.speed += (throttle * 26 - slope * 34 - cart.speed * 0.32) * dt;
    if (groundHeight(cart.x, cart.z) < WORLD.waterLevel) cart.speed -= cart.speed * 1.5 * dt;
    cart.speed = clamp(cart.speed, -13, 47);
    const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    cart.heading += steer * dt * clamp(Math.abs(cart.speed) / 17, 0, 1.5) * Math.sign(cart.speed || 1);
    cart.x += Math.sin(cart.heading) * cart.speed * dt;
    cart.z -= Math.cos(cart.heading) * cart.speed * dt;
    clampToVale(cart);
    cart.y = lerp(cart.y, groundAt(cart.x, cart.z), Math.min(1, dt * 7));
    cart.wheelSpin += (cart.speed / 2.85) * dt;
    player.x = cart.x; player.z = cart.z; player.y = cart.y;
    player.heading = cart.heading;
    player.speed = Math.abs(cart.speed);
    player.stamina = clamp(player.stamina + dt * 0.22, 0, 1);
    return;
  }

  // On foot: camera-relative WASD, sprint drains stamina, jump has hang time.
  const moveX = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const moveZ = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
  const moving = moveX !== 0 || moveZ !== 0;
  const wantSprint = input.sprint && moving && player.stamina > 0.02;
  player.stamina = clamp(player.stamina + (wantSprint ? -dt * 0.24 : dt * 0.17), 0, 1);
  const inWater = groundHeight(player.x, player.z) < WORLD.waterLevel;
  const topSpeed = (wantSprint ? 27 : 15.5) * (inWater ? 0.52 : 1);
  player.speed = lerp(player.speed, moving ? topSpeed : 0, Math.min(1, dt * (moving ? 5.2 : 8)));
  if (moving) {
    const wish = input.cameraYaw + Math.atan2(moveX, moveZ);
    let turn = wish - player.heading;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    player.heading += clamp(turn, -dt * 9, dt * 9);
  }
  player.x += Math.sin(player.heading) * player.speed * dt;
  player.z -= Math.cos(player.heading) * player.speed * dt;
  clampToVale(player);
  const floor = groundAt(player.x, player.z);
  if (input.jumpPressed && player.grounded) {
    player.vy = 15.5;
    player.grounded = false;
  }
  if (!player.grounded) {
    player.vy -= 42 * dt;
    player.y += player.vy * dt;
    if (player.y <= floor) { player.y = floor; player.vy = 0; player.grounded = true; }
  } else {
    player.y = lerp(player.y, floor, Math.min(1, dt * 14));
    if (Math.abs(player.y - floor) < 0.05) player.y = floor;
  }
  // The parked cart settles onto the grass.
  cart.y = lerp(cart.y, groundAt(cart.x, cart.z), Math.min(1, dt * 7));
}

/** Third-person follow camera: mouse orbits, wheel zooms, ground never clips. */
export function stepCamera(camera, player, input, dt, shotMode) {
  if (!shotMode) {
    camera.yaw += input.orbitX;
    camera.pitch = clamp(camera.pitch + input.orbitY, -0.72, 0.34);
    camera.distance = clamp((camera.distance ?? 34) * (1 + input.zoom * 0.09), 15, 68);
    if (player.mounted && Math.abs(player.cart.speed) > 9 && !input.orbiting) {
      let drift = player.heading - camera.yaw;
      while (drift > Math.PI) drift -= Math.PI * 2;
      while (drift < -Math.PI) drift += Math.PI * 2;
      camera.yaw += drift * Math.min(1, dt * 0.55);
    }
  }
  const dist = camera.distance ?? 34;
  const focusY = player.y + 7.5;
  const backX = Math.sin(camera.yaw) * Math.cos(camera.pitch);
  const backZ = -Math.cos(camera.yaw) * Math.cos(camera.pitch);
  const targetX = player.x - backX * dist;
  const targetZ = player.z - backZ * dist;
  const targetY = focusY - Math.sin(camera.pitch) * dist;
  const ease = shotMode ? 1 : Math.min(1, dt * 6.5);
  camera.x = lerp(camera.x, targetX, ease);
  camera.z = lerp(camera.z, targetZ, ease);
  camera.y = lerp(camera.y, Math.max(targetY, groundAt(targetX, targetZ) + 4.2), ease);
  camera.focal = camera.viewHeight * 0.92;
}
