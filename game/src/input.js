// Keyboard and mouse: WASD to travel, drag to orbit the camera, wheel to
// zoom, E for the sail cart, M for the big map, Space to hop.

export function createInput(canvas) {
  const keys = new Set();
  const input = {
    forward: false, back: false, left: false, right: false, sprint: false,
    jumpPressed: false, mountPressed: false, mapPressed: false, pausePressed: false,
    orbitX: 0, orbitY: 0, zoom: 0, orbiting: false, cameraYaw: 0,
    anyKey: false,
  };
  let jumpQueued = false, mountQueued = false, mapQueued = false, pauseQueued = false;
  let dragging = false, lastX = 0, lastY = 0;

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (!event.repeat) {
      if (code === 'Space') jumpQueued = true;
      if (code === 'KeyE' || code === 'KeyF') mountQueued = true;
      if (code === 'KeyM' || code === 'Tab') { mapQueued = true; event.preventDefault(); }
      if (code === 'KeyP' || code === 'Escape') pauseQueued = true;
    }
    keys.add(code);
    input.anyKey = true;
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (event) => {
    dragging = true;
    input.orbiting = true;
    lastX = event.clientX; lastY = event.clientY;
    canvas.setPointerCapture(event.pointerId);
    input.anyKey = true;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    input.orbitX += (event.clientX - lastX) * 0.0052;
    input.orbitY += (event.clientY - lastY) * 0.0042;
    lastX = event.clientX; lastY = event.clientY;
  });
  const endDrag = () => { dragging = false; input.orbiting = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.zoom += Math.sign(event.deltaY);
  }, { passive: false });

  /** Fold raw events into one frame of intent; call once per frame. */
  input.poll = (cameraYaw) => {
    input.cameraYaw = cameraYaw;
    input.forward = keys.has('KeyW') || keys.has('ArrowUp');
    input.back = keys.has('KeyS') || keys.has('ArrowDown');
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    input.jumpPressed = jumpQueued; jumpQueued = false;
    input.mountPressed = mountQueued; mountQueued = false;
    input.mapPressed = mapQueued; mapQueued = false;
    input.pausePressed = pauseQueued; pauseQueued = false;
    const frame = { ...input };
    input.orbitX = 0; input.orbitY = 0; input.zoom = 0;
    return frame;
  };
  return input;
}
