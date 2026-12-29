# curling-game

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Ahs10086/curling-game/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Ahs10086/curling-game/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Button & Broom** — a complete ten-end curling match in the browser against
Skip Nova, an AI who simulates candidate draws, guards, freezes and take-outs
through the real stone physics before choosing her shot.

- Real curling rules: six stones a side per end, hog line, guards, the house
  count, blank ends, and the hammer passing to whoever did not score
  (tied after ten ends? An extra end decides it).
- Believable ice: friction, handle curl that grows as the stone slows,
  elastic granite collisions, and sweeping that carries a stone farther and
  holds it straighter — with brush trails and brooms scrubbing on screen.
- Aim preview drawn from the same integrator that delivers the stone, a
  weight meter marked for guard / draw / take-out, in-turn and out-turn.
- Three skip difficulties (Club, Pro, Champion), broadcast scoreboard with
  per-end scores and stones left, synthesised granite clicks and broom
  swishes, pause / mute / speed controls.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Mouse or ←/→ aims, Q/E sets the handle turn, hold SPACE or the mouse to
build weight and release to deliver, hold S while your stone slides to sweep.
P pauses, M mutes, F cycles game speed, R restarts.

## Hand in

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library. The game itself is
plain static files under `game/` — no build step, no network requests.

Source layout: `game/src/config.js` (sheet and physics constants),
`physics.js` (friction, curl, collisions), `rules.js` (counting, hammer),
`ai.js` (Skip Nova's shot search), `render.js` (ice, stones, scoreboard),
`audio.js` (synthesised rink sound), `shots.js` (staged screenshot scenes),
`main.js` (match flow and input).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
