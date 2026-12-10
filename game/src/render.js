// render.js — draws the ASCII map and the side panel. The panel always names the seed,
// the region (of 9), the quest, the true clue and the gear carried, so the map and the
// quest read at a glance; the choice box prices the ordinary encounter in front of you.
import { W, H, GEAR } from './world.js';
import { threatTiles, choicePanel } from './combat.js';

const COLORS = {
  '#': '#5b7186', 'T': '#4caf7d', 't': '#7a8a6a', '.': '#33404f', ':': '#8a7a5a',
  '~': '#7fd4ff', '≈': '#3f8fd2', '=': '#1c2733', 'I': '#bfefff', 'W': '#e8e8ff',
  'R': '#c98a5a', '<': '#ffd98a', '>': '#ffd98a', 'X': '#ffe9a8', '*': '#ffe66d',
  '%': '#ffb35c', '(': '#b8ffb0', '&': '#ff7bd5', '@': '#ffffff',
  'g': '#ffb35c', 'd': '#ff9a8a', 'c': '#c9a8ff', 'S': '#ff6b6b', 'B': '#ff3b6b',
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function render(state) {
  const region = state.world.regions[state.region];
  const threats = threatTiles(region, state.player);
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let ch = region.grid[y][x];
      const item = region.items.find(i => i.x === x && i.y === y);
      if (item) ch = item.glyph;
      const foe = region.foes.find(f => f.x === x && f.y === y && f.hp > 0);
      if (foe) ch = foe.glyph;
      if (state.player.x === x && state.player.y === y) ch = '@';
      const threatened = threats.has(x + ',' + y) && ch !== '@';
      const bg = threatened ? 'background:#5a1f1f;' : (ch === '@' ? 'background:#3d5a73;' : '');
      const bold = '@gdcSB&X'.includes(ch) ? 'font-weight:bold;' : '';
      html += `<span style="color:${COLORS[ch] || '#e8e3d3'};${bg}${bold}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  document.getElementById('map').innerHTML = html;

  const p = state.player;
  const hearts = '♥'.repeat(Math.max(0, p.hp)) + '·'.repeat(Math.max(0, p.maxHp - p.hp));
  const gearList = Object.keys(GEAR).map(k =>
    state.gear[k] ? `<span class="gear">✓ ${GEAR[k].name}</span> — ${GEAR[k].opens}`
                  : `<span style="color:#5b7186">· ${GEAR[k].name} (not yet found)</span>`).join('<br>');
  const choice = state.over ? null : choicePanel(region, p, state);
  const choiceHtml = choice ? `<div id="choice"><h2>⚔ ORDINARY ENCOUNTER — YOUR CHOICE</h2>
    ${choice.intent ? `<div class="danger">${esc(choice.intent.text)}</div>` : `<div>The ${esc(choice.foe.name)} (${choice.foe.hp} HP) ${esc(choice.foe.trait)}.</div>`}
    ${choice.opts.map((o, i) => `<div><b>${i + 1}.</b> ${esc(o)}</div>`).join('')}</div>` : '';
  const phase = state.returning
    ? `<span class="danger">RETURN WEST — THE PASS HAS CHANGED: avalanche rockfall R, melted ice ≈, snapped pines t (no cover), fresh foes. Reach X in region 1.</span>`
    : `Cross east through 9 regions, settle the quest, then return west.`;
  document.getElementById('panel').innerHTML = `
    <h2>SEED ${state.world.seed} · REGION ${state.region + 1} OF 9 — ${esc(region.name)}${region.changed ? ' (CHANGED)' : ''}</h2>
    <div class="big quest">QUEST: ${esc(state.world.quest.title)}</div>
    <div>${esc(state.world.quest.verb)}.</div>
    <div class="clue">${esc(state.world.clue)}</div>
    <div>${phase}</div>
    ${region.gate && !state.gear[region.gate.need] ? `<div class="danger">East door blocked: ${esc(region.gate.label)}.</div>` : ''}
    <h2>@ ADVENTURER — turn ${state.turn}</h2>
    <div>HP <span class="hpbar">${hearts}</span> ${p.hp}/${p.maxHp} · stamina ${p.stamina}/5 · stones * ${state.stones} · rations % ${state.rations}</div>
    <h2>GEAR (opens the way)</h2><div>${gearList}</div>
    ${choiceHtml}
    <h2>LOG</h2><div id="log">${state.log.slice(-4).map(esc).join('<br>')}</div>
    <div id="credits">Credits: all ASCII art, names and code are original to this game; no external asset packs, libraries or fonts are used. Legend: @ you · g goat · d wolf · c crow · S sentinel · T pine cover · # rock · I/W gates · &gt; east &lt; west.</div>`;
}
