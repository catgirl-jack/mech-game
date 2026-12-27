# Plan

Work is tracked in [issues](https://github.com/catgirl-jack/mech-game/issues) and [milestones](https://github.com/catgirl-jack/mech-game/milestones). Work stops at the end of each milestone until the owner approves the next.

| Milestone | What it delivers | Approved when |
| --- | --- | --- |
| M0 Foundations | Repository, automated checks and a live page | Done |
| M1 Rules proof | Mechs, weapons, heat, damage by part, the mech lab and reports, shown in automatic duels | Done. The duels led to the change to tactics |
| M2 Tactics proof | One isometric battlefield with height and cover, mechs in all three sizes, two mechs against three, action points and an enemy that thinks. Drawn in the agreed style | The owner plays it, has to think, and wants another go |
| M3 Squad and missions | Four mechs, 6 chassis, about 12 weapons, several kinds of mission and the balance tester for squads | At least 4 different squads work, and no mech wins more than 60% |
| M4 Workshop, patrols and saves | Repair, build and research queues, patrols, offline progress and saves | A seven-day absence is credited correctly, and saves survive an update |
| M5 War zone | About 20 missions in at least 2 regions, the stronghold and its boss, and redeployment | Simulated play at an hour a day finishes in 3 to 4 weeks |
| M6 First session and polish | Guided opening, phone layout, accessibility, art and sound | A new player wins and rebuilds within 15 minutes |
| M7 Version 1 release | Outside playtests, fixes and a public launch | The owner approves the release |

M2 takes place in the megacity and has no boss. Bosses need the ordinary fight to work first.

M2 is the real test of the idea. If it is not fun, combat changes before anything else is built.

Later milestones are broken into issues only once the one before them is approved. PvP, companies and subscriptions get their own discovery phase after M7.

## Long-term direction: a living war

The owner's long-term aim is a shared war that never stops. Large groups fight for control of territory across a world of many regions, and the front line moves with what players do. This is well after version 1, needs servers and accounts, and gets its own discovery phase and approval.

Three choices now keep that door open at little cost:

- **The war zone is a map of linked territories.** Each belongs to a region and has neighbours. Version 1 uses the same map with one player and computer-run factions.
- **Every battle can be replayed from its squads, orders and seed.** A server can then check a result instead of trusting a player's browser.
- **Taking a territory is a result of battles, not a special case.** Later, many players' battles can count towards the same territory.

Questions for that phase: how to stop a group losing ground only because its members were asleep, how to keep outnumbered sides in the fight, and how turn-based battles add up to one front. The rules in `GOALS.md` still apply, including no pay to win and no pressure tricks.

## What carries over from the duels

| Part | What happens to it |
| --- | --- |
| Dice, explained stats, heat, damage by part | Kept as they are |
| Mech model, content checks and the mech lab | Kept. Movement and ranges change from metres to tiles |
| Chance to hit | Kept, with height, cover and facing added |
| Battle report | Kept, and widened to a squad |
| Balance run | Kept, with the computer playing whole squads |
| Orders | Become the instructions for patrols |
| The one-on-one fight and its replay | Replaced by the battlefield. The live site keeps the duels until M2 is ready |

## How the parts fit together

Content files feed the engine. The engine decides every fight. The browser game, the balance tester and a later PvP server all use that same engine.

Patrols are ordinary battles that the computer plays for the player, using the same rules. Offline progress is calculated when the player returns, by jumping from one finished job to the next. The queue holds up to seven days of work.
