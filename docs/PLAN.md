# Plan

Work is tracked in [issues](https://github.com/catgirl-jack/mech-game/issues) and [milestones](https://github.com/catgirl-jack/mech-game/milestones). Work stops at the end of each milestone until the owner approves the next.

| Milestone | What it delivers | Approved when |
| --- | --- | --- |
| M0 Foundations | Repository, automated checks and a live page | A merged change appears on the live site by itself |
| M1 Combat proof | 3 chassis, 6 weapons, a small mech lab, automatic fights and full reports | The owner plays it, understands each loss and wants another go |
| M2 Mech lab and balance | 6 chassis, about 12 weapons, orders, live commands and the balance tester | At least 4 different builds work, and none wins more than 60% |
| M3 Workshop and saves | Repair, build and research queues, offline progress and saves | A seven-day absence is credited correctly, and saves survive an update |
| M4 War zone | About 30 contracts, the stronghold and redeployment | Simulated play at an hour a day finishes in 3 to 4 weeks |
| M5 First session and polish | Guided opening, phone layout, accessibility, art and sound | A new player wins and rebuilds within 10 minutes |
| M6 Version 1 release | Outside playtests, fixes and a public launch | The owner approves the release |

M1 is the real test of the idea. If it is not fun, combat changes before anything else is built.

Later milestones are broken into issues only once the one before them is approved. PvP, companies and subscriptions get their own discovery phase after M6.

## How the parts fit together

Content files feed the engine. The engine decides every fight. The browser game, the balance tester and a later PvP server all use that same engine.

Offline progress is calculated when the player returns, by jumping from one finished job to the next. The queue holds up to seven days of work.
