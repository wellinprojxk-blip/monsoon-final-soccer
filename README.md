# THE MONSOON FINAL

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/wellinprojxk-blip/monsoon-final-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/wellinprojxk-blip/monsoon-final-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete five-a-side football game played in daylight monsoon rain at **Stadion Gelora Hujan**.
**Pelangi FC** in bright orange take on **Petir United** in navy. Canvas 2D, no dependencies, no
external art or audio: every line of the pitch, every player and every whistle is generated here.

## Play

Open `game/index.html` through any static server, or use the included one:

```sh
node serve.ts --port 8080   # then open http://localhost:8080
```

| Input | Action |
| --- | --- |
| `WASD` / arrow keys | Move the player you control |
| `Space` | Pass — a dashed arc shows the ball's path to the receiver |
| `X` | Shoot — the ball rises, bends with curl and leaves a trail |
| `Shift` | Sprint (drains that player's stamina) |
| `Q` | Switch to the teammate nearest the ball |
| Mouse move | Aim the next pass or shot |
| Mouse click | Pass to a teammate near the click, or shoot if you click the box |
| `A` / `D` (free kick) | Bend the shot left or right |
| `R` (full-time) | Play again |

## The match

- **2 × 45-second halves.** The clock counts down, the whistle goes for half-time and full-time.
- **5 v 5:** a goalkeeper and four outfield players per side. AI teammates make runs, opponents
  press the ball carrier, goalkeepers dive, and defenders slide in with a spray of mud.
- **Wet-pitch football:** the ball skids and bounces, shots rise with a shadow underneath, passes
  travel on an arc, and slide tackles throw mud.
- **Full-time report:** final score, goal scorers with minutes, Man of the Match, shots,
  possession, fouls and saves, plus a mini Monsoon Cup league table. The crowd roars, raises
  its arms and does a wave when the ball crosses the line.
- **Broadcast layer:** a live commentary ticker, named tactical callouts on the pitch
  (`PRESS TRAP`, `OVERLAP RUN`, `SHAPED MOVE ×2`) and a tactic sheet on the cover.
- Fouls stop play for a free kick with a defensive wall, an aim arc and a curl meter. The
  screenshot set also stages a golden-goal penalty: taker on the spot, keeper set to dive and
  a pressure meter.

## Repository

```
game/
  index.html          the cabinet: one canvas, one module entry
  style.css           centres the pitch on a dark, rainy page
  src/main.js         boot, camera, input intent, game loop and render order
  src/pitch.js        perspective projection, wet pitch, goals, rain, crowd
  src/players.js      kits, stamina, AI runs and pressing, tackles, mud, sprites
  src/ball.js         ball physics: friction, bounce, curl, pass arcs, trail
  src/match.js        clock, halves, goals, fouls, free kicks, Man of the Match
  src/input.js        keyboard and mouse
  src/hud.js          scoreboard, meters, minimap, banners, full-time report
  src/audio.js        synthesised whistle, kicks, tackles and crowd
  src/shots.js        deterministic states for the four screenshots (cover, rising shot, penalty, full-time)
main.ts               builds /output: game/, screenshots/ and dossier.json
serve.ts              tiny static server for game/
shots.json            screenshot list
```

Screenshots are real renders of the running game (`?shot=cover|goal|penalty|fulltime`).

## Build the entry

```sh
node main.ts
```

This writes a fresh `/output` containing the playable `game/`, the four screenshots and
`dossier.json` (built with `buildDossier` from `vendor/makefun-game.ts`, which is left untouched).

---

MIT licensed. All team names, players, art and sounds are original to this game.
