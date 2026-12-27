# Goals

Read this before choosing or designing any work.

## The game

A turn-based tactics game in the browser, seen from a 2D isometric view, with incremental progress between battles. The player commands a small squad of mechs, builds each one part by part, and out-thinks the enemy on a grid with height and cover.

Front Mission is the touchstone for the feel: slow, thoughtful fights where losing an arm or a leg changes the plan.

The core loop: choose a mission, plan and fight it turn by turn, collect salvage, let the workshop run, rebuild the squad.

It works if a player stops to think before a move, sees why a plan worked or failed, and wants to change something and try again.

## Rules that never bend

1. **Money never helps.** Paying must not affect power, progress, offline time, queues, storage, statistics, automation or company tools. Cosmetics only.
2. **No limits on play.** No stamina, energy, daily caps or reduced rewards. The tenth hour counts the same as the first.
3. **Always something to fly.** Damage and losses never leave a player without a usable squad.
4. **Nothing hidden.** Every stat shows its value, unit, formula and inputs. Before a player confirms an attack, they see its chances and likely results.
5. **Original work.** No names, art, lore or rules text from Front Mission, BattleTech or any other franchise.
6. **No pressure tricks.** No login streaks, expiring daily quests or false urgency.
7. **No busywork.** A mission already beaten never has to be played again by hand to make progress.

## Agreed design

| Topic | Decision |
| --- | --- |
| Player | A commander with a squad that grows from two mechs to four |
| Combat | Turn-based on a square grid with height and cover. The player gives every order |
| Turns | Action points, shared between moving, firing and cooling down |
| Damage | By part. Arms carry weapons, legs carry movement, and losing the torso or head ends that mech's fight |
| Aiming | A pilot can aim for a part, which is harder to hit and lands there about half the time |
| Luck | Shots roll dice, with the odds always shown |
| Sizes | Players field three: S (12' 6"), M (18' 6") and L (32' 6"). XL machines (62' 4") are bosses that players cannot own |
| Footprint | On 10-foot tiles, S and M stand on one tile, L on 2×2 and a boss on 4×4 |
| View | 2D isometric, turning in quarter steps |
| Look | Fine pixel art with smooth, moving light and reflections. See [the art guide](docs/ART.md) |
| Progress while away | The workshop builds, repairs and researches. Patrols repeat missions already beaten |
| Losing | Costs repairs, time and some parts. Mechs and pilots are never lost for good |
| Resets | Only by choice, by redeploying to a new war zone. No forced wipes |
| Version 1 | Single-player, in the browser, with no account |
| Setting | Original universe. One war fought across very different regions, such as an overgrown megacity and a frozen tundra |
| Playtime | A full day away is worth about three hours of active play |

## Version 1

| Area | Done when |
| --- | --- |
| Battles | A mission takes 10 to 15 minutes, and test players say they had to think |
| Mech lab | 6 chassis, two in each of the 3 sizes, and about 12 weapons. At least 4 clearly different squads can finish the war zone |
| Balance | No mech wins more than 60% against a mixed field of equal-weight rivals, with the computer playing both sides |
| Repeatable | The same squads, orders and seed always give the same result |
| Reports | Test players can say why they lost |
| Workshop and patrols | Both run while away. A seven-day absence is credited correctly |
| Progress | About 20 missions in at least 2 regions, a stronghold with a boss, and one redeployment. An hour a day finishes in 3 to 4 weeks |
| First session | A new player wins a battle and changes a mech within 15 minutes |
| Access | Works on desktop and phone, by keyboard, and without relying on colour |
| Saves | Automatic, with export and import, also in the middle of a battle. A save survives a game update |

The numbers are starting points to test.

**Not in version 1:** accounts, PvP, companies, trading, chat, subscriptions and a rotating 3D camera.
