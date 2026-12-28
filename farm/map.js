// Where everything on the family's farm sits in 3D. The camera always looks toward -Z, so +X is screen right and +Z comes toward you.
// The labeled farm map is turned so the long side fills a wide screen: map "down" is screen right, map "right" is into the screen.
import { MAPW, MAPH } from './core.js';
export const ROAD = { walk: '#4fb4ff', pen: '#4fb4ff', drive: '#ffd23f', field: '#35c964', truck: '#ff8a3d' };
export const K = 0.14; // board units per map pixel
export const wx = (mx, my) => (my - MAPH / 2) * K, wz = (mx, my) => (MAPW / 2 - mx) * K;
export const world = (mx, my) => [wx(mx, my), wz(mx, my)];
export const toMap = (x, z) => [MAPW / 2 - z / K, x / K + MAPH / 2];

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), soft = t => t * t * (3 - 2 * t);
export const EDGE = { x: 71, z: 57 }; // the board fits inside this box; hills start outside it
// Ground height. Nearly flat where people play, real hills around the outside.
export function height(x, z) {
  const inner = 0.28 * Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.13) + 0.2 * Math.sin(x * 0.05 - z * 0.07);
  const out = Math.hypot(Math.max(0, Math.abs(x) - EDGE.x), Math.max(0, Math.abs(z) - EDGE.z)), t = soft(clamp(out / 90));
  return inner * (1 - t * 0.7) + t * (7 + 5 * Math.sin(x * 0.035 + 2) * Math.cos(z * 0.028) + 3 * Math.sin(x * 0.07 + z * 0.05));
}

// Buildings, parked rides, animals and people that stand on the board. at = map pixels, ry = turn (0 faces the camera), clear = radius in map pixels kept free of trees and crops.
// kind is a makeProp / makeRide / makeCritter / makePerson name. loc is the board place it belongs to.
export const PLACES = [
  { is: 'prop', kind: 'home', at: [272, 12], loc: 'H', clear: 40 },
  { is: 'prop', kind: 'garage', at: [346, 95], loc: 'G', clear: 22 },
  { is: 'prop', kind: 'pool', at: [324, 131], loc: 'P', clear: 21 },
  { is: 'prop', kind: 'nanny', at: [396, 149], loc: 'N', clear: 32 },
  { is: 'prop', kind: 'carport', at: [455, 116], loc: 'PM', clear: 18 },
  { is: 'prop', kind: 'swings', at: [441, 184], loc: 'SW', clear: 16 },
  { is: 'critter', kind: 'ryder', at: [405, 194], ry: 0.4, loc: 'R', clear: 6 },
  { is: 'critter', kind: 'shadow', at: [160, 84], ry: 0.4, loc: 'CP', clear: 8 },
  { is: 'critter', kind: 'sprout', at: [182, 108], ry: -0.5, loc: 'CP', clear: 7 },
  { is: 'critter', kind: 'stormy', at: [152, 120], ry: 0.9, loc: 'CP', clear: 7 },
  { is: 'prop', kind: 'trough', at: [168, 101], ry: 0.3, loc: 'CP', clear: 8 },
  { is: 'ride', kind: 'tractor', at: [398, 520], ry: 0.5, loc: 'T', clear: 14 },
  { is: 'ride', kind: 'tractorRed', at: [420, 566], ry: -0.6, loc: 'T', clear: 14 },
  { is: 'ride', kind: 'truck', at: [392, 598], ry: 0.7, loc: 'FT', clear: 14 },
  { is: 'critter', kind: 'cow', at: [262, 668], ry: 0.6, loc: 'RL', clear: 8 },
  { is: 'critter', kind: 'cowBell', at: [276, 700], ry: -0.7, loc: 'RL', clear: 8 },
  { is: 'prop', kind: 'concon', at: [384, 677], loc: 'C', clear: 26 },
  { is: 'prop', kind: 'mulberry', at: [428, 648], loc: 'MT', clear: 16 },
  { is: 'prop', kind: 'shop', at: [430, 784], loc: 'SH', clear: 30 },
  { is: 'prop', kind: 'barn', at: [614, 668], loc: 'BARN', clear: 34 },
  { is: 'prop', kind: 'hehe', at: [812, 780], loc: 'HE', clear: 32 },
  { is: 'ride', kind: 'truck', at: [822, 852], ry: -0.7, loc: 'HE', clear: 14 },
  { is: 'prop', kind: 'bales', at: [560, 890], ry: 0.2, loc: 'B', clear: 14 },
  { is: 'critter', kind: 'cowBell', at: [606, 852], ry: 0.3, loc: 'CL', clear: 8 },
  { is: 'critter', kind: 'cow', at: [650, 870], ry: 1.0, loc: 'CL', clear: 8 },
  { is: 'critter', kind: 'cow', at: [692, 850], ry: -0.8, loc: 'CL', clear: 8 },
  { is: 'critter', kind: 'cow', at: [630, 816], ry: -0.3, loc: 'CL', clear: 8 },
  { is: 'critter', kind: 'calf', at: [606, 520], ry: 0.5, loc: 'Y', clear: 6 },
  { is: 'critter', kind: 'calf', at: [632, 580], ry: -0.9, loc: 'Y', clear: 6 },
  { is: 'critter', kind: 'calf', at: [598, 612], ry: 0.2, loc: 'Y', clear: 6 },
  { is: 'friend', kind: 'concon', at: [362, 651], ry: 0.3, loc: 'C', clear: 6 },
  { is: 'friend', kind: 'rooster', at: [407, 808], ry: 0.5, loc: 'SH', clear: 6 },
  { is: 'friend', kind: 'hehe', at: [796, 806], ry: 0.2, loc: 'HE', clear: 6 },
  { is: 'friend', kind: 'flip', at: [806, 815], ry: -0.2, loc: 'HE', clear: 6 },
  { is: 'friend', kind: 'kale', at: [789, 768], ry: 0.3, loc: 'HE', clear: 6 },
  { is: 'prop', kind: 'windmill', at: [556, 212], clear: 16 },
  { is: 'prop', kind: 'silos', at: [664, 262], clear: 26 },
  { is: 'prop', kind: 'watertank', at: [700, 560], clear: 14 },
  { is: 'prop', kind: 'pivot', at: [612, 318], ry: 0.1, clear: 0 },
];

// Outlines of the ground areas, in map pixels, taken from the roads that run around them.
export function zones(board) {
  const seg = (a, b) => { const r = board.roads.find(q => q.a === a && q.b === b); if (r) return r.pts; return board.roads.find(q => q.a === b && q.b === a).pts.slice().reverse(); };
  const poly = (...k) => { const out = []; for (let i = 0; i < k.length - 1; i++) out.push(...seg(k[i], k[i + 1])); return out; };
  return {
    field: poly('W', 'GW', 'J1', 'JER', 'GE', 'E', 'JR', 'JNS', 'W'),            // the big farm ground (crops, split by the green tractor path)
    yard: poly('HF', 'JG', 'JN', 'JPMT', 'JPMB', 'E', 'JR', 'JNS', 'W', 'JCP', 'HF'), // lawn around the houses
    pen: poly('GT', 'CP', 'GB', 'GT'),                                          // cow pen
    rl: poly('GR1', 'RL', 'GR2'),                                               // Ridgemont and Lucky's pen
    lotT: poly('TNW', 'T', 'TSE', 'JC0', 'FT', 'TNW'),                          // tractor yard
    con: poly('JCD', 'C', 'JS', 'JSH', 'JE', 'MT', 'TSE', 'JC0', 'JCD'),        // Con Con's lawn
    shop: poly('JSH', 'JE', 'JSHD', 'JSH'),                                     // gravel by the shop
    year: poly('CL', 'Y', 'BARN'),                                              // yearling pasture
    lot: [[552, 892], [556, 822], [600, 787], [658, 786], [690, 812], [740, 846], [752, 890]], // cattle lot
  };
}
export function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
