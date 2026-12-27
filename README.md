# Mech Game

A free, turn-based tactics game in the browser. Build a squad of mechs part by part, out-think the enemy on an isometric battlefield, and let the workshop run while you are away.

**[Play it here.](https://catgirl-jack.github.io/mech-game/)** This is an early test of the mech rules: five automatic duels, three mechs and nothing saved yet. The tactical battles are being built next. Progress is tracked in the [milestones](https://github.com/catgirl-jack/mech-game/milestones).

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

`npm run check` runs every check except the browser tests. Those run with `npm run build && npm run test:browser`. `npm run balance` runs thousands of fights and prints how each weapon and contract is doing.

## Licence

[AGPL-3.0](LICENSE). If you host a modified version, you must share its source code.
