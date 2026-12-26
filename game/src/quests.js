// The courier's round: light five shrines before full dark, gather fireflies
// on the way, and discover the vale's landmarks. Score rewards a good route.

import { LANDMARKS, SHRINES } from './world-data.js';

export function createQuest() {
  const shrines = SHRINES.map((s) => ({ ...s, lit: false }));
  const discovered = new Set();
  return {
    shrines,
    discovered,
    stage: 0,
    fireflies: 0,
    score: 0,
    finished: false,
    toast: '',
    toastUntil: 0,
    banner: '',
    bannerUntil: 0,

    currentTarget() {
      return this.shrines.find((s) => !s.lit) ?? null;
    },

    /** Check deliveries, discoveries and pickups around the courier. */
    update(state) {
      const { player, time } = state;
      const target = this.currentTarget();
      if (target && Math.hypot(player.x - target.x, player.z - target.z) < 15) {
        target.lit = true;
        this.stage += 1;
        const remaining = this.shrines.filter((s) => !s.lit).length;
        this.score += 400;
        this.banner = remaining > 0
          ? `${target.name} lit — ${remaining} shrine${remaining === 1 ? '' : 's'} to go`
          : 'Every shrine in Ember Vale burns bright';
        this.bannerUntil = time + 4.2;
        if (remaining === 0) {
          this.finished = true;
          this.score += Math.round(Math.max(0, (0.86 - state.dayFraction)) * 4000);
        }
        state.audio?.chime();
      }
      for (const place of LANDMARKS) {
        if (this.discovered.has(place.id)) continue;
        if (Math.hypot(player.x - place.x, player.z - place.z) < 72) {
          this.discovered.add(place.id);
          this.score += 120;
          this.toast = `Discovered ${place.name}  +120`;
          this.toastUntil = time + 3.4;
          state.audio?.discover();
        }
      }
      for (const mote of state.fireflies) {
        if (mote.taken) continue;
        if (Math.hypot(player.x - mote.x, player.z - mote.z) < 6.5
          && Math.abs(player.y + 4 - mote.y) < 9) {
          mote.taken = true;
          this.fireflies += 1;
          this.score += 25;
          state.audio?.sparkle();
        }
      }
    },
  };
}
