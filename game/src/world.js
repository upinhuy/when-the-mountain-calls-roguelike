// world.js — builds the seeded mountain pass: nine connected regions in a chain, one quest
// (relic / curse / beast) with a true clue, gear placed before the danger it opens, and the
// changed pass the adventurer must cross again on the way back.
import { makeRng } from './rng.js';

export const W = 36, H = 18;
export const REGION_NAMES = [
  'Trailhead Pines', 'Goat Steps', 'Ropebridge Hollow', 'Frozen Tarn',
  'Ember Shelf', 'Wind Teeth', 'Lantern Caves', 'Avalanche Chute', 'The Listening Peak',
];
export const GEAR = {
  cloak:   { glyph: '(', name: 'Ember Cloak',   opens: 'melts the ICE GATE (region 4)', ability: 'Q: dash 3 tiles, shrug off fire' },
  rope:    { glyph: '(', name: 'Climber Rope',  opens: 'crosses chasms, pulls foes',   ability: 'Q: pull nearest foe beside you' },
  boots:   { glyph: '(', name: 'Stone Boots',   opens: 'stands in the WIND GATE (region 6)', ability: 'brace: never knocked back' },
  lantern: { glyph: '(', name: 'Storm Lantern', opens: 'breaks a curse safely',        ability: 'Q: flash — blind foes around you' },
};
const QUESTS = [
  { kind: 'relic', title: 'RECOVER THE RELIC', verb: 'take the Sun Relic (*) on the Listening Peak, then return west to the trailhead exit X' },
  { kind: 'curse', title: 'BREAK THE CURSE',   verb: 'shatter the curse altar (&) on the Listening Peak (the Storm Lantern makes it safe), then return west to X' },
  { kind: 'beast', title: 'DRIVE OUT THE BEAST', verb: 'defeat the Peak Beast (B) on the Listening Peak, then return west to the trailhead exit X' },
];

function blankRegion(rng, idx) {
  const g = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      let c = '.';
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) c = '#';
      else if (rng.chance(0.055)) c = '#';        // rock
      else if (rng.chance(0.045)) c = 'T';        // pine: cover, blocks a charge
      else if (rng.chance(0.03)) c = ':';         // scree: knockback slides further
      else if (rng.chance(0.02)) c = '~';         // ice / meltwater: slippery
      row.push(c);
    }
    g.push(row);
  }
  // Carve a guaranteed winding path west door -> east door so every seed is traversable.
  let y = 9;
  for (let x = 1; x < W - 1; x++) {
    g[y][x] = '.'; g[y - 1][x] = g[y - 1][x] === '#' ? '.' : g[y - 1][x];
    if (rng.chance(0.35)) y = Math.max(3, Math.min(H - 4, y + rng.range(-1, 1)));
    g[y][x] = '.';
  }
  g[9][0] = '<'; g[9][W - 1] = '>';
  for (let x = 1; x < 5; x++) g[9][x] = '.';
  for (let x = W - 5; x < W - 1; x++) g[9][x] = '.';
  return { idx, name: REGION_NAMES[idx], grid: g, foes: [], items: [], changed: false };
}

function freeTile(rng, region, avoid) {
  for (let tries = 0; tries < 200; tries++) {
    const x = rng.range(3, W - 4), y = rng.range(2, H - 3);
    if (region.grid[y][x] !== '.') continue;
    if (avoid && Math.abs(x - avoid.x) + Math.abs(y - avoid.y) < 6) continue;
    if (region.foes.some(f => f.x === x && f.y === y)) continue;
    if (region.items.some(i => i.x === x && i.y === y)) continue;
    return { x, y };
  }
  return { x: W - 4, y: 9 };
}

const FOE_TYPES = [
  { glyph: 'g', name: 'cliff goat', hp: 4, dmg: 3, trait: 'charges in a straight line' },
  { glyph: 'w', name: 'pass wolf', hp: 3, dmg: 2, trait: 'lunges at the wounded' },
  { glyph: 'c', name: 'ration crow', hp: 2, dmg: 1, trait: 'steals a ration, then flees' },
  { glyph: 'S', name: 'stone sentinel', hp: 7, dmg: 3, trait: 'slams the 3x3 around it' },
];

export function buildWorld(seed) {
  const rng = makeRng(seed * 2654435761);
  const quest = QUESTS[seed % 3];
  const regions = [];
  for (let i = 0; i < 9; i++) regions.push(blankRegion(rng, i));

  // Gear always lies BEFORE the danger it opens: cloak (r2) before ice gate (r4 exit),
  // rope (r3), boots (r5) before wind gate (r6 exit), lantern (r7) before the peak.
  const gearAt = [[1, 'cloak'], [2, 'rope'], [4, 'boots'], [6, 'lantern']];
  for (const [ri, key] of gearAt) {
    const p = freeTile(rng, regions[ri]);
    regions[ri].items.push({ x: p.x, y: p.y, kind: 'gear', gear: key, glyph: '(' });
  }
  // Gates block the east door until the right gear is carried.
  regions[3].grid[9][W - 2] = 'I'; regions[3].gate = { glyph: 'I', need: 'cloak', label: 'ICE GATE — needs Ember Cloak' };
  regions[5].grid[9][W - 2] = 'W'; regions[5].gate = { glyph: 'W', need: 'boots', label: 'WIND GATE — needs Stone Boots' };
  // A chasm shortcut in region 5 rewards the rope.
  for (let y = 4; y < 14; y++) if (y !== 9) regions[4].grid[y][18] = '=';

  // Ordinary foes in every region past the trailhead; the peak holds the quest itself.
  for (let i = 1; i < 9; i++) {
    const count = i === 8 ? 1 : 2 + (i > 4 ? 1 : 0);
    for (let k = 0; k < count; k++) {
      const t = FOE_TYPES[rng.int(i >= 5 ? 4 : 3)];
      const p = freeTile(rng, regions[i], { x: 2, y: 9 });
      regions[i].foes.push({ ...t, x: p.x, y: p.y, maxHp: t.hp, intent: null, blind: 0, stunned: 0 });
    }
    for (let k = 0; k < 2; k++) {
      const p = freeTile(rng, regions[i]);
      regions[i].items.push({ x: p.x, y: p.y, kind: rng.chance(0.5) ? 'stone' : 'ration', glyph: rng.chance(0.5) ? '*' : '%' });
    }
  }
  // Quest object on the peak, and the trailhead exit you must return to.
  const peak = regions[8];
  peak.grid[9][W - 3] = quest.kind === 'relic' ? '*' : quest.kind === 'curse' ? '&' : '.';
  if (quest.kind === 'beast') {
    peak.foes.push({ glyph: 'B', name: 'Peak Beast', hp: 14, maxHp: 14, dmg: 4, trait: 'charges and slams', x: W - 4, y: 9, intent: null, blind: 0, stunned: 0, boss: true });
  }
  regions[0].grid[9][1] = 'X';

  const clue = quest.kind === 'relic'
    ? 'True clue: the relic glints east, past the ICE GATE — the Ember Cloak (region 2) melts it.'
    : quest.kind === 'curse'
      ? 'True clue: the curse altar waits on the peak — carry the Storm Lantern (region 7) or it bites back.'
      : 'True clue: the beast charges in straight lines — pines and thrown stones break its charge.';
  return { seed, quest, clue, regions };
}

// The pass changes behind you: once the quest is settled, the return west is a new problem.
export function changePass(world) {
  const rng = makeRng(world.seed * 97 + 13);
  for (const region of world.regions) {
    region.changed = true;
    for (let k = 0; k < 7; k++) { // avalanche rockfall
      const x = rng.range(3, W - 4), y = rng.range(2, H - 3);
      if (region.grid[y][x] === '.') region.grid[y][x] = 'R';
    }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      if (region.grid[y][x] === '~') region.grid[y][x] = '≈'; // ice has melted: deeper, slower
      if (region.grid[y][x] === 'T' && rng.chance(0.4)) region.grid[y][x] = 't'; // snapped pines: no cover
    }
    if (region.idx > 0 && region.idx < 8) { // fresh foes move into the changed pass
      const t = FOE_TYPES[rng.int(4)];
      const p = freeTile(rng, region, { x: W - 3, y: 9 });
      region.foes.push({ ...t, x: p.x, y: p.y, maxHp: t.hp, intent: null, blind: 0, stunned: 0 });
    }
    for (let x = 1; x < W - 1; x++) region.grid[9][x] = region.grid[9][x] === 'R' ? '.' : region.grid[9][x];
  }
}
