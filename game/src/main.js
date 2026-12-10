// main.js — keyboard turns, one at a time: move or bump-attack, brace, throw, gear ability,
// eat, wait. Then every foe acts on the intent it telegraphed. Death ends the run and the
// outcome is reported; settling the quest changes the pass for the journey back west.
import { buildWorld, changePass, GEAR, W, H } from './world.js';
import { SOLID, tileAt, foeAt } from './combat.js';
import { render } from './render.js';
import { seedFromQuery } from './rng.js';

const state = {
  world: null, region: 0, turn: 0, stones: 3, rations: 2,
  gear: {}, returning: false, over: null, log: [],
  player: { x: 2, y: 9, hp: 12, maxHp: 12, stamina: 5, braced: false },
  facing: { x: 1, y: 0 },
};
const region = () => state.world.regions[state.region];
const say = (m) => { state.log.push(m); if (state.log.length > 30) state.log.shift(); };

function newRun(seed) {
  state.world = buildWorld(seed);
  state.region = 0; state.turn = 0; state.stones = 3; state.rations = 2;
  state.gear = {}; state.returning = false; state.over = null; state.log = [];
  state.player = { x: 2, y: 9, hp: 12, maxHp: 12, stamina: 5, braced: false };
  say(`Seed ${seed}: ${state.world.quest.title}. The mountain calls.`);
  say(state.world.clue);
  render(state);
}

function hurt(dmg, why) {
  if (state.player.braced) dmg = Math.max(0, dmg - 2);
  state.player.hp -= dmg;
  say(`${why}: -${dmg} HP.`);
  if (state.player.hp <= 0) endRun(false, why);
}
function endRun(won, why) {
  state.over = won ? 'won' : 'dead';
  say(won ? `🏔 QUEST SETTLED AND HOME — you crossed the changed pass in ${state.turn} turns. Seed ${state.world.seed}. Press N for a new seed.`
          : `☠ DEATH ENDS THE RUN — ${why}. Region ${state.region + 1} of 9, turn ${state.turn}, seed ${state.world.seed}. Press N to try another seed.`);
  render(state);
}
function settleQuest() {
  if (state.returning) return;
  state.returning = true;
  changePass(state.world);
  say('⚠ Quest settled — an avalanche answers. THE PASS HAS CHANGED BEHIND YOU. Return west to X!');
}

function foeTurn() {
  const r = region(), p = state.player;
  for (const foe of r.foes) {
    if (state.over) return;
    if (foe.hp <= 0) continue;
    if (foe.stunned > 0) { foe.stunned--; say(`${foe.name} is stunned.`); continue; }
    if (foe.blind > 0) { foe.blind--; continue; }
    const t = foe.intent;
    const dist = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (t && t.kind === 'charge' && !t.blocked && foe.x !== p.x && foe.y !== p.y) {
      foe.stunned = 1; say(`The ${foe.name} charges past you into the rock — stunned!`); continue;
    }
    if (t && t.kind === 'charge' && !t.blocked && (foe.x === p.x || foe.y === p.y)) {
      const sx = Math.sign(p.x - foe.x), sy = Math.sign(p.y - foe.y);
      foe.x = p.x - sx; foe.y = p.y - sy;
      hurt(t.dmg, `${foe.name} charges into you`);
      if (!state.player.braced && !state.gear.boots) {
        const nx = p.x + sx * (tileAt(r, p.x, p.y) === ':' ? 2 : 1), ny = p.y + sy;
        if (!SOLID.has(tileAt(r, nx, ny)) && !foeAt(r, nx, ny)) { p.x = nx; p.y = ny; say('Knocked back!'); }
      }
      continue;
    }
    if (t && t.kind === 'slam' && dist <= 1) { hurt(t.dmg, `${foe.name} slams the ground`); continue; }
    if (dist === 1) {
      if (foe.glyph === 'c' && state.rations > 0) { state.rations--; say('The crow steals a ration and flees!'); foe.hp = 0; }
      else hurt(foe.dmg, `${foe.name} bites`);
      continue;
    }
    // Otherwise step toward the adventurer (wolves hurry when you are wounded).
    const steps = foe.glyph === 'w' && p.hp <= 5 ? 2 : 1;
    for (let s = 0; s < steps; s++) {
      const opts = [[Math.sign(p.x - foe.x), 0], [0, Math.sign(p.y - foe.y)]]
        .filter(([dx, dy]) => dx || dy);
      let moved = false;
      for (const [dx, dy] of opts) {
        const nx = foe.x + dx, ny = foe.y + dy;
        if (!SOLID.has(tileAt(r, nx, ny)) && !foeAt(r, nx, ny) && !(nx === p.x && ny === p.y)) {
          foe.x = nx; foe.y = ny; moved = true; break;
        }
      }
      if (!moved) break;
    }
  }
  r.foes = r.foes.filter(f => f.hp > 0);
}

function afterTurn() {
  state.turn++;
  state.player.stamina = Math.min(5, state.player.stamina + 1);
  foeTurn();
  state.player.braced = false;
  render(state);
}

function tryMove(dx, dy) {
  const r = region(), p = state.player;
  state.facing = { x: dx, y: dy };
  const nx = p.x + dx, ny = p.y + dy;
  const foe = foeAt(r, nx, ny);
  if (foe) {
    foe.hp -= 2; say(`You strike the ${foe.name} for 2 (${Math.max(0, foe.hp)} HP left).`);
    if (foe.hp <= 0) { say(`The ${foe.name} is driven off.`); if (foe.boss) settleQuest(); }
    afterTurn(); return;
  }
  const tile = tileAt(r, nx, ny);
  if (tile === 'I' || tile === 'W') {
    const need = tile === 'I' ? 'cloak' : 'boots';
    if (state.gear[need]) { r.grid[ny][nx] = '.'; say(`Your ${GEAR[need].name} opens the way.`); }
    else { say(tile === 'I' ? 'ICE GATE: frozen shut. Find the Ember Cloak (region 2).' : 'WIND GATE: the gale throws you back. Find the Stone Boots (region 5).'); render(state); return; }
  }
  if (tile === '=' && !state.gear.rope) { say('A chasm. The Climber Rope (region 3) would cross it.'); render(state); return; }
  if (SOLID.has(tile)) { say(tile === 'T' ? 'A pine — good cover against a charge.' : 'Rock blocks the way.'); render(state); return; }
  if (tile === '>' && state.region < 8) { state.region++; p.x = 1; p.y = 9; say(`Region ${state.region + 1} of 9: ${region().name}.`); afterTurn(); return; }
  if (tile === '<' && state.region > 0) { state.region--; p.x = W - 2; p.y = 9; say(`Region ${state.region + 1} of 9: ${region().name}.`); afterTurn(); return; }
  p.x = nx; p.y = ny;
  if (tile === '~') { const sx = nx + dx, sy = ny + dy; if (!SOLID.has(tileAt(r, sx, sy)) && !foeAt(r, sx, sy)) { p.x = sx; p.y = sy; say('Ice! You slide one extra tile.'); } }
  const idx = r.items.findIndex(i => i.x === p.x && i.y === p.y);
  if (idx >= 0) {
    const item = r.items.splice(idx, 1)[0];
    if (item.kind === 'gear') { state.gear[item.gear] = true; say(`⚙ Found the ${GEAR[item.gear].name} — ${GEAR[item.gear].opens}. ${GEAR[item.gear].ability}.`); }
    else if (item.kind === 'stone') { state.stones++; say('Picked up a throwing stone *.'); }
    else { state.rations++; say('Picked up a ration %.'); }
  }
  if (tile === '*' && state.world.quest.kind === 'relic' && state.region === 8) { r.grid[ny][nx] = '.'; say('✦ You take the Sun Relic!'); settleQuest(); }
  if (tile === '&') {
    r.grid[ny][nx] = '.';
    if (state.gear.lantern) say('✦ The Storm Lantern drinks the curse. It breaks!');
    else { say('✦ You shatter the altar bare-handed — it bites back!'); hurt(4, 'curse backlash'); }
    if (!state.over) settleQuest();
  }
  if (tile === 'X' && state.returning) { endRun(true); return; }
  if (tile === 'X') say('The trailhead exit. Settle the quest first, then return here.');
  afterTurn();
}

function act(key) {
  if (key === 'n') { newRun(Math.floor(Math.random() * 90000) + 1000); return; }
  if (state.over) return;
  const p = state.player, r = region();
  if (key === '.') { say('You wait, watching its intent.'); afterTurn(); }
  else if (key === 'b') {
    if (p.stamina < 2) { say('Too winded to brace.'); render(state); return; }
    p.stamina -= 2; p.braced = true; say('You brace behind your pack.'); afterTurn();
  } else if (key === 't') {
    if (state.stones <= 0) { say('No stones left.'); render(state); return; }
    state.stones--;
    let x = p.x, y = p.y, hit = null;
    for (let i = 0; i < 7; i++) { x += state.facing.x; y += state.facing.y; if (SOLID.has(tileAt(r, x, y))) break; hit = foeAt(r, x, y); if (hit) break; }
    if (hit) { hit.hp -= 1; hit.stunned = 1; say(`Stone hits the ${hit.name}: 1 damage, intent INTERRUPTED.`); if (hit.hp <= 0 && hit.boss) settleQuest(); }
    else say('The stone clatters off the rock.');
    afterTurn();
  } else if (key === 'r') {
    if (state.rations <= 0) { say('No rations left.'); render(state); return; }
    state.rations--; p.hp = Math.min(p.maxHp, p.hp + 4); say('You eat a ration: +4 HP, standing still.'); afterTurn();
  } else if (key === 'q') {
    if (state.gear.lantern) { let n = 0; for (const f of r.foes) if (Math.abs(f.x - p.x) + Math.abs(f.y - p.y) <= 3) { f.blind = 2; n++; } say(`Storm Lantern flash: ${n} foe(s) blinded.`); }
    else if (state.gear.rope) {
      const foes = r.foes.filter(f => f.hp > 0).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x));
      if (foes[0]) { foes[0].x = p.x + state.facing.x; foes[0].y = p.y + state.facing.y; foes[0].stunned = 1; say(`Rope-pull: the ${foes[0].name} is dragged off its line.`); }
    } else if (state.gear.cloak) {
      for (let i = 0; i < 3; i++) { const nx = p.x + state.facing.x, ny = p.y + state.facing.y; if (SOLID.has(tileAt(r, nx, ny)) || foeAt(r, nx, ny)) break; p.x = nx; p.y = ny; }
      say('Ember-dash: you slip through the danger.');
    } else { say('No gear ability yet — find gear in the pass.'); render(state); return; }
    afterTurn();
  }
}

const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], h: [-1, 0], j: [0, 1], k: [0, -1], l: [1, 0] };
addEventListener('keydown', (e) => {
  if (KEYS[e.key]) { e.preventDefault(); tryMove(...KEYS[e.key]); }
  else if ('.btrqn'.includes(e.key.toLowerCase())) act(e.key.toLowerCase());
});

// Screenshot setups (?shot=...): real game states, arranged so each required thing is visible.
function shotSetup(name) {
  if (name === 'encounter') {           // cover: an ordinary encounter with a priced choice
    state.region = 3; state.gear = { cloak: true, rope: true }; state.stones = 3; state.rations = 2;
    state.player.x = 14; state.player.y = 9; state.player.hp = 9; state.turn = 41;
    const r = region();
    r.foes = [{ glyph: 'g', name: 'cliff goat', hp: 4, maxHp: 4, dmg: 3, trait: 'charges in a straight line', x: 19, y: 9, intent: null, blind: 0, stunned: 0 },
              { glyph: 'w', name: 'pass wolf', hp: 3, maxHp: 3, dmg: 2, trait: 'lunges at the wounded', x: 11, y: 5, intent: null, blind: 0, stunned: 0 }];
    r.grid[8][13] = 'T'; r.grid[10][13] = 'T';
    say('The goat lowers its horns — the red tiles are its charge line.');
    say('Choose: attack, cover, stone, brace, rope or ration.');
  } else if (name === 'gate') {         // gear gating danger, quest + clue panel
    state.region = 3; state.gear = { cloak: true, rope: true }; state.turn = 58;
    state.player.x = W - 5; state.player.y = 9;
    say('The ICE GATE blocks the east door — your Ember Cloak will melt it.');
  } else if (name === 'return') {       // the changed pass on the way back
    state.gear = { cloak: true, rope: true, boots: true, lantern: true };
    settleQuest();
    state.region = 4; state.player.x = W - 4; state.player.y = 9; state.player.hp = 7; state.turn = 132;
    say('Avalanche rockfall, melted ice, snapped pines: the way back is not the way in.');
  } else if (name === 'end') {          // death ends the run, outcome shown
    state.region = 6; state.gear = { cloak: true, rope: true, boots: true };
    state.player.x = 18; state.player.y = 9; state.player.hp = 0; state.turn = 97;
    const r = region();
    r.foes = [{ glyph: 'S', name: 'stone sentinel', hp: 5, maxHp: 7, dmg: 3, trait: 'slams the 3x3 around it', x: 19, y: 9, intent: null, blind: 0, stunned: 0 }];
    endRun(false, 'stone sentinel slam');
    return;
  }
  render(state);
}

newRun(seedFromQuery());
const shot = new URLSearchParams(location.search).get('shot');
if (shot) shotSetup(shot);
