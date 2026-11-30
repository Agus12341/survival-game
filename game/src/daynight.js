// daynight.js - the 7 day/night cycles: 90 s day, 60 s night.
// One job: know what time it is, how bright the world is, and when the
// sun sets, the wolves come, and dawn breaks.

import { DAY_SECONDS, NIGHT_SECONDS, CYCLE_SECONDS, TOTAL_NIGHTS } from './config.js';

export function createClock() {
  return {
    day: 1,              // 1..7; day 8 means the win dawn arrived
    t: 0,                // seconds into the current cycle (0..150)
    totalElapsed: 0,
    dawnsSurvived: 0,   // nights fully survived
  };
}

// 0..1 across the whole cycle; < DAY/CYCLE is daylight.
export function cyclePhase(clock) {
  return clock.t / CYCLE_SECONDS;
}

export function isNight(clock) {
  return clock.t >= DAY_SECONDS;
}

export function isDusk(clock) {
  return clock.t >= DAY_SECONDS - 12 && clock.t < DAY_SECONDS;
}

export function isDawn(clock) {
  return clock.t < 10;
}

// 0 = pitch dark, 1 = full daylight. Smooth at the edges.
export function lightLevel(clock) {
  const t = clock.t;
  if (t < DAY_SECONDS - 10) return 1;
  if (t < DAY_SECONDS) return 1 - (t - (DAY_SECONDS - 10)) / 10 * 0.55;
  if (t < DAY_SECONDS + 8) return 0.45 - (t - DAY_SECONDS) / 8 * 0.45;
  if (t < CYCLE_SECONDS - 12) return 0;
  if (t < CYCLE_SECONDS) return (t - (CYCLE_SECONDS - 12)) / 12 * 0.55;
  return 0.55;
}

// Sun/moon dial: angle in radians, 0 = sunrise (left horizon), PI = sunset.
export function dialAngle(clock) {
  return cyclePhase(clock) * Math.PI;
}

export function phaseLabel(clock) {
  if (isDawn(clock)) return 'Dawn';
  if (isNight(clock)) return 'Night';
  if (isDusk(clock)) return 'Dusk';
  return 'Day';
}

// Advance the clock. Returns 'dusk' when night starts, 'dawn' when a new
// day breaks, 'win' when dawn of day 8 arrives, otherwise null.
export function advanceClock(clock, dt) {
  clock.t += dt;
  clock.totalElapsed += dt;
  if (clock.t >= CYCLE_SECONDS) {
    clock.t -= CYCLE_SECONDS;
    clock.day += 1;
    if (clock.day > TOTAL_NIGHTS) return 'win';
    clock.dawnsSurvived += 1;
    return 'dawn';
  }
  if (Math.abs(clock.t - DAY_SECONDS) < dt / 2 + 0.001 && dt > 0) {
    // crossed into night this step
  }
  return null;
}

// True on the exact step the clock crosses into night.
export function crossedDusk(prevT, clock) {
  return prevT < DAY_SECONDS && clock.t >= DAY_SECONDS;
}
