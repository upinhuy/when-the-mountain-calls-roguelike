// combat.js — ordinary encounters as tactical choices. Every foe telegraphs its intent a
// turn ahead (a charge line, a slam footprint, a lunge), so the player always chooses with
// full information: attack, step behind cover, throw a stone to interrupt, brace, use gear,
// or eat and risk it. The choice panel prices each option with its real outcome.
import { W, H } from './world.js';

export const SOLID = new Set(['#', 'T', 't', 'I', 'W', 'R']);
export function tileAt(region, x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return '#';
  return region.grid[y][x];
}
export function foeAt(region, x, y) { return region.foes.find(f => f.x === x && f.y === y && f.hp > 0); }

// What a foe will do next turn, shown to the player before they commit.
export function telegraph(region, foe, player) {
  if (foe.hp <= 0 || foe.stunned > 0 || foe.blind > 0) return null;
  const dx = player.x - foe.x, dy = player.y - foe.y;
  const dist = Math.abs(dx) + Math.abs(dy);
  if (foe.glyph === 'g' || foe.glyph === 'B') {
    if ((dx === 0 || dy === 0) && dist >= 2 && dist <= 6) {
      const sx = Math.sign(dx), sy = Math.sign(dy), tiles = [];
      let blocked = false;
      for (let i = 1; i < dist; i++) {
        const tx = foe.x + sx * i, ty = foe.y + sy * i;
        tiles.push([tx, ty]);
        if (SOLID.has(tileAt(region, tx, ty))) blocked = true;
      }
      return { kind: 'charge', tiles, blocked, dmg: foe.dmg,
        text: blocked ? `${foe.name} will charge — but cover blocks the line` :
          `${foe.name} CHARGES next turn for ${foe.dmg} + knockback` };
    }
  }
  if (foe.glyph === 'S' || foe.glyph === 'B') {
    if (dist <= 2) {
      const tiles = [];
      for (let y = foe.y - 1; y <= foe.y + 1; y++) for (let x = foe.x - 1; x <= foe.x + 1; x++) tiles.push([x, y]);
      return { kind: 'slam', tiles, dmg: foe.dmg, text: `${foe.name} SLAMS the 3x3 around it for ${foe.dmg}` };
    }
  }
  if (dist === 1) return { kind: 'bite', tiles: [[player.x, player.y]], dmg: foe.dmg,
    text: `${foe.name} bites for ${foe.dmg} if you stay beside it` };
  if (foe.glyph === 'c' && dist <= 3) return { kind: 'steal', tiles: [[player.x, player.y]], dmg: 0,
    text: `ration crow will steal a ration if it reaches you` };
  return null;
}

export function threatTiles(region, player) {
  const set = new Map();
  for (const foe of region.foes) {
    const t = telegraph(region, foe, player);
    foe.intent = t;
    if (t && !t.blocked) for (const [x, y] of t.tiles) set.set(x + ',' + y, t.kind);
    if (t && t.kind !== 'charge') set.set(player.x + ',' + player.y, t.kind);
  }
  return set;
}

// The priced options for the nearest telegraphed encounter — the heart of the game.
export function choicePanel(region, player, state) {
  const foes = region.foes.filter(f => f.hp > 0);
  if (!foes.length) return null;
  foes.sort((a, b) => (Math.abs(a.x - player.x) + Math.abs(a.y - player.y)) -
                      (Math.abs(b.x - player.x) + Math.abs(b.y - player.y)));
  const foe = foes[0];
  const t = telegraph(region, foe, player);
  const dist = Math.abs(foe.x - player.x) + Math.abs(foe.y - player.y);
  const opts = [];
  opts.push(dist === 1
    ? `bump-attack the ${foe.name} (${foe.hp} HP): deal 2${foe.hp <= 2 ? ' — it dies, no reply' : `, it replies for ${foe.dmg}`}`
    : `close in on the ${foe.name} (${foe.hp} HP, ${foe.trait})`);
  if (t && t.kind === 'charge' && !t.blocked)
    opts.push(`step off the charge line / behind a pine T: charge misses, ${foe.name} is stunned 1 turn`);
  if (t && t.kind === 'slam')
    opts.push(`step out of the 3x3 footprint: slam hits empty stone, sentinel is open`);
  opts.push(state.stones > 0
    ? `throw a stone (T, ${state.stones} left): 1 damage and INTERRUPTS its intent`
    : `throw a stone (T): none left — find * on the ground`);
  opts.push(`brace (B): take ${Math.max(0, (t ? t.dmg : foe.dmg) - 2)} instead of ${t ? t.dmg : foe.dmg}, no knockback${state.gear.boots ? ' (Stone Boots)' : ''}, costs stamina`);
  if (state.gear.lantern) opts.push(`flash the Storm Lantern (Q): blind every foe beside you`);
  else if (state.gear.rope) opts.push(`rope-pull (Q): drag the ${foe.name} beside you, off its line`);
  else if (state.gear.cloak) opts.push(`ember-dash (Q): slip 3 tiles through danger`);
  opts.push(`eat a ration (R, ${state.rations} left): heal 4, but you stand still for its move`);
  return { foe, intent: t, opts };
}
