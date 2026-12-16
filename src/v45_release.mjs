import { IMPACT_BEAT } from './v25_impact.mjs';

// Local failures within one expanding field. The release is global, never aimed at a target.
// Seconds on the song clock, world contact point, affected structure, radius of the damage.
export const strikes = {
  10: [
    [63.462875, -20, 10, -33, 'tower', 9],
    [64.597875, 20, 7, -23, 'tower', 8],
    [65.564875, 3.87, 1, -18, 'rail', 4],
    [66.470875, -3.87, 1, -12, 'rail', 4],
  ],
  14: [
    [86.34, -3.87, 1, -24, 'rail', 4],
    [87.302875, 3.87, 1, -18, 'rail', 5],
    [88.94, -3.87, 1, -12, 'rail', 4],
  ],
  20: [
    [129.16, -3.13, 1, -27, 'rail', 4],
    [130.144875, -10.87, 1, -21, 'rail', 5],
    [131.243875, -3.13, 1, -15, 'rail', 5],
    [132.31, -10.87, 1, -9, 'rail', 4],
  ],
  24: [
    [195.1, 18, 9, -27, 'tower', 10],
    [196.36, -18, 10, -37, 'tower', 10],
    [197.64, 6, 6, -18, 'truss', 6],
    [198.53, -2, 6, -6, 'truss', 5],
  ],
  25: [
    [200.25, 13, 4, -22, 'window', 6],
    [201.43, -13, 5, -18, 'window', 6],
    [202.65, 13, 4, -10, 'window', 7],
    [203.7, -13, 5, -6, 'window', 6],
  ],
  26: [
    [205.61, -19, 7, -20, 'tower', 10],
    [206.69, 19, 6, -36, 'tower', 10],
    [207.31, 7.87, 1, -16, 'rail', 4],
    [208.77, -7.87, 1, -10, 'rail', 5],
  ],
  27: [
    [210.43, -6, 2, -19, 'deck', 7],
    [211.06, 6, 2, -25, 'deck', 7],
    [211.77, 19, 6, -29, 'tower', 11],
  ],
  29: [
    [215.84, 11, 13, -15, 'tower', 9],
    [216.68, -2, 10, -33, 'tower', 11],
    [217.89, -11, 9, -12, 'tower', 9],
    [219.28, 4.5, 5, -19, 'catenary', 6],
  ],
  31: [
    [226.12, -7, 4, -17, 'vent', 6],
    [226.76, 7, 5, -24, 'vent', 7],
    [227.42, -7, 5, -31, 'vent', 7],
    [228.12, 7, 5, -38, 'vent', 8],
    [228.87, -7, 5, -59, 'vent', 7],
  ],
  32: [
    [230.14, -16, 12, -50, 'tower', 11],
    [230.63, 16, 12, -50, 'tower', 11],
    [IMPACT_BEAT, 0, 0.14, -38, 'ground', 27],
  ],
};
export const onset = {
  10: [62.452875, 62.955875, 63.462875, 64.058875, 64.597875, 65.080875, 65.564875, 66.083875],
  20: [128.580875, 129.158875, 129.656875, 130.144875, 130.724875, 131.243875, 131.707875, 132.308875],
};

// Anticipation, two-frame expansion and a softer recovery share the clock of the failures.
// Animate a circular front, not a direction or a destination.
export function releaseAt(id, t) {
  let charge = 0,
    attack = 0,
    phase = 1,
    punch = 0;
  for (const [time] of strikes[id] || []) {
    const age = t - time;
    if (age < -0.34 || age > 0.52) continue;
    if (age < -0.095) charge = Math.max(charge, Math.sin(((age + 0.34) / 0.245) * Math.PI));
    const sweep = Math.max(0, Math.min(1, (age + 0.1) / 0.39));
    if (age >= -0.1) {
      phase = sweep;
      attack = Math.max(attack, Math.min(1, (age + 0.1) * 19) * Math.exp(-Math.max(0, age) * 6));
    }
    if (age >= 0) punch += Math.exp(-age * 12) * Math.sin(age * 29);
  }
  return { charge, attack, phase, punch };
}
