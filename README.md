# Mech Game

A free, turn-based tactics game in the browser. Build a squad of mechs part by part, out-think the enemy on an isometric battlefield, and let the workshop run while you are away.

**[Play it here.](https://catgirl-jack.github.io/mech-game/)** This is the first playable battle: pick and refit two mechs, then take a flooded megacity street from three salvagers. Nothing is saved yet. Progress is tracked in the [milestones](https://github.com/catgirl-jack/mech-game/milestones).

"Mech Game" is a working title.

## What to expect

- Real numbers everywhere, with the formula behind each one.
- An hour a day is enough to compete. Playing longer always counts in full.
- No stamina, no daily caps and no pay-to-win.

## How it is built

Claude, an AI model made by Anthropic, plans and writes most of this project. The owner sets the direction and approves each milestone. See [GOALS.md](GOALS.md) for the aims, [DECISIONS.md](DECISIONS.md) for the reasoning and [docs/PLAN.md](docs/PLAN.md) for the plan.

## Run it yourself

You need Node.js 22 or later.

```sh
npm install
npm run dev
```

`npm run check` runs every check except the browser tests. Those run with `npm run build && npm run test:browser`. `npm run balance` plays every squad through every mission many times, with the computer on both sides.

The pictures in `public/art` are made from models written in code. After changing a map or a model, run `python3 art/build.py`. See [art/README.md](art/README.md).

## Licence

[AGPL-3.0](LICENSE). If you host a modified version, you must share its source code.
