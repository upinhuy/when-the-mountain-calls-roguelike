# When the Mountain Calls — ASCII Roguelike

![make.fun bounty](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)
![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/upinhuy/when-the-mountain-calls-roguelike/rank.svg)
![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/upinhuy/when-the-mountain-calls-roguelike/reward.svg)

An original desktop-browser ASCII roguelike. One `@` adventurer crosses a seeded mountain
pass of **nine connected regions**, one keyboard turn at a time. Each seed sets exactly one
quest — recover a relic, break a curse, or drive out a beast — with a true clue pointing the
way. Gear found in the pass opens the danger ahead (Ember Cloak melts the ice gate, Stone
Boots stand in the wind gate, Climber Rope crosses chasms, Storm Lantern breaks a curse
safely), and once the quest is settled the pass **changes behind you** for the journey back:
avalanche rockfall, melted ice, snapped pines, fresh foes. Death ends the run.

## The tactical core

Ordinary encounters are the game. Every foe telegraphs its intent a turn ahead — a cliff
goat's charge line, a stone sentinel's 3×3 slam footprint, a crow coming for your rations —
and the choice panel prices your real options: bump-attack, step behind pine cover so the
charge misses and stuns, throw a stone to interrupt, brace to halve damage and hold your
ground, use a gear ability, or eat a ration and risk standing still. Terrain matters:
scree slides knockback further, ice slides you, pines block charges.

## Play

Open `game/index.html` in a desktop browser, or run `node serve.ts` and visit
http://localhost:8080. Add `?seed=7` to replay a seed. Keys: arrows/WASD/HJKL move and
attack, `.` wait, `B` brace, `T` throw stone, `Q` gear ability, `R` eat ration, `N` new seed.

## Structure

- `game/src/world.js` — seeded nine-region pass, quest, clue, gear gates, changed return
- `game/src/combat.js` — telegraphed intents and the priced choice panel
- `game/src/render.js` — ASCII map and the seed/region/quest/clue/gear panel
- `game/src/main.js` — keyboard turns, foe turns, death and outcome
- `game/src/rng.js` — deterministic seeded randomness
- `main.ts` — hands the game and screenshots in as a dossier

Credits: all ASCII art, names and code are original to this game; no external asset packs,
libraries or fonts are used.

Built for the make.fun bounty
[When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).
Join make.fun: https://make.fun/r/hv9zk8y5
