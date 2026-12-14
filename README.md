# Emberfall Tactics — 6 Classes · 3 Maps · Initiative & Forecasts

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bexjeh/best-turn-based-tactics-game-20261213/rank.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bexjeh/best-turn-based-tactics-game-20261213/reward.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game that runs in a desktop browser from static
files — no network, no build step, keyboard and mouse. Built for the
[make.fun bounty "Make the best turn-based tactics game"](https://make.fun/c/best-turn-based-tactics-game-20261213-1600).

Six heroes — Banner Knight, Thorn Archer, Ember Mage, Dawn Cleric, Gloom
Rogue, Pike Lancer — fight the Ashen Host across a 3-map campaign on a 13×9
grid. Every unit acts in initiative (SPD) order; bright blue tiles show move
reach, the bright red ring shows attack range, and a damage forecast
(damage / hit% / crit% / counterattack) appears before you commit to a strike.

## Play

Open `game/index.html` in desktop Chrome, or serve the folder:

```sh
cd game && python3 -m http.server 8080   # then open http://localhost:8080
```

- Click a hero, click a blue tile to move, click a foe in the red ring for the
  forecast, click again to strike.
- Skills cost energy and have cooldowns: Shieldwall, Rain of Thorns, Cinder
  Nova (burn), Dawn Mend (heal + cleanse), Venom Kiss (poison), Skewer Charge.
- Terrain matters: Emberwood +2 DEF, Ruins +3 DEF, Cinder Hill +1 range,
  Banner Fort heals 6/turn, Ember Shrine +4 DEF, the Ashen River blocks all
  but the stone bridge.
- Status effects (poison, burn, stun, shield, guard), enemy AI that focuses
  wounded heroes and hunts your cleric, gold/XP/level-ups between maps,
  score + S/A/B/C rank, combat log, synthesized WebAudio sound with mute.
- Keyboard: arrows/WASD cursor, Enter confirm, Tab next hero, K skill,
  Space end turn, Esc cancel, H help, M mute. Clicks during animations are
  buffered, units glide tile-to-tile with eased motion, attacks lunge with
  particles and floating damage numbers.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` with
`buildDossier` from `vendor/makefun-game.ts`, copied unchanged from the kit:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page shell and HUD styling
- `game/src/data.js` — terrain, hero classes, enemy archetypes, 3 maps
- `game/src/engine.js` — rules: initiative, pathfinding, combat, skills, AI
- `game/src/render.js` — canvas renderer: procedural terrain and unit figures
- `game/src/ui.js` — turn-order bar, unit card, forecast, log, screens
- `game/src/audio.js` — WebAudio synth sound effects (no audio assets)
- `game/src/main.js` — game flow, animation, input, screenshot staging
- `screenshots/` — 4 real renders (`?shot=cover|battle|forecast|victory`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
