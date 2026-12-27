# Decisions

Newest first. Each entry says what was decided and why. To reverse one, add a new entry.

## 2026-12-27: The first playable battle

- **The field is drawn once and lit live.** Colour, direction and depth are stored, and the browser works out light, shadow and reflections. A test scene took 4 ms a frame on the owner's phone, against the 16.7 ms that smooth motion allows.
- **Shadows from buildings use a map of heights, and shadows from mechs use the picture.** Using only the picture gave jagged edges and streaks of light.
- **The picture is made from the same map as the rules.** They cannot disagree.
- **A mech behind a building shows as a flat shape.** The view also turns, but nobody should have to turn it to find an enemy.
- **Before a move, the game says who will see the mech there and how much cover it has.** On a touch screen the first tap shows this and the second tap moves.
- **Moves can be taken back until something rolls dice.** Nothing is hidden on this map, so a move reveals nothing.
- **The report shows where action points went.** That replaces the duels' count of possible damage, because in a battle the player decides how to spend each turn.
- **The duels are gone**, with their contracts, automatic orders and replay.
- **Movement was cut by almost half after trying it.** A medium mech could cross half the map in a turn, so position hardly mattered.
- **The starting Tinker carries a long beam.** With short-range guns it had to stand next to bigger mechs, and it lost.

With the computer on both sides, each allowed pair of starting mechs wins First light between 39% and 60% of the time.

Known gaps: mechs always show the same guns, whatever is fitted. Closer zoom enlarges the same picture.

## 2026-12-27: How the battlefield works

- **Six action points a turn.** One carries a mech 2 to 4 tiles, depending on its speed, and weapons cost 1 to 3. A small number can be planned in your head.
- **Cover is worked out from real heights.** A line runs from the shooter's eye over whatever is in the way, and the share of the target it hides comes straight off the chance to hit. A small mech ducks, so a car hides it far better than a medium one. No tile needs a hand-written cover value.
- **Sight always works both ways.** If they can shoot you, you can shoot them.
- **A mech turns to face the last thing it shot at, or the closest enemy it can see after walking.** Hits are likelier from the side, and likelier still from behind, so splitting up around an enemy pays off without a separate order for turning.
- **Walking makes a mech harder to hit** until its next turn.
- **Shallow water is slow to cross but cools a mech faster.**
- **Every attack has its own dice.** Moving first or taking a move back never changes a roll, so undo cannot be used to fish for luck.
- **A side loses when nobody on it can shoot.** That avoids chasing a harmless mech around the map.
- **The computer uses the same orders and odds as the player.** It weighs the damage it could do from each spot against the damage it might take.
- **Missions have a weight limit for the squad.** Otherwise two large mechs would always be the best answer.

## 2026-12-27: Art style, mech sizes and regions

The owner chose these after seeing samples of each.

- **Fine pixel art with real light.** Woodblock, ink comic and screenprint styles were tried and rejected. So were larger pixels, which made the mechs look out of focus, and speckled light edges, which looked grainy. [The art guide](docs/ART.md) has the rules.
- **Three playable sizes.** S was first planned at 9' 2". At that height it was easy to lose in a fight and its damage was hard to read, so it is 12' 6". It is still a suit that somebody wears.
- **XL machines are bosses only.** Building one would cost far more than a squad could ever earn.
- **Size is a trade, not a ladder.** S gets full cover from cars and low walls and fits through gaps. L is stronger, but takes four tiles and needs a building to hide behind. The balance rule in `GOALS.md` applies to sizes too.
- **Many regions, one war.** Each region should change how a fight is played, not only how it looks. The megacity comes first, because height, cover and reflections all matter there.

Ideas for regions, not yet promised:

| Region | What it could change |
| --- | --- |
| Overgrown megacity | Height, collapsing cover, narrow streets that stop an L |
| Frozen tundra | Cold air cools mechs faster, but open ground and thin ice punish heavy ones |
| Desert canyons | Heat builds faster, and dust hides distant targets |
| Border towns | Balanced ground with farms, bridges and rail yards |

A pack of 9-foot suits sharing one tile is a possible later enemy.

Many regions also suit the long-term aim of a shared, always-running war over territory. See [the plan](docs/PLAN.md#long-term-direction-a-living-war). It does not change what version 1 contains.

## 2026-12-27: The game becomes turn-based tactics

After M1, the owner chose to move from automatic duels to a 2D isometric tactics game with incremental elements, in the spirit of Front Mission. This replaces "Automatic combat with orders" and "Fights run in rounds, and both sides act at once" below.

How it will work, and why:

- **A squad, not one mech.** Flanking, covering and choosing who takes the hit need more than one piece on the board. Starting with two keeps the first battle simple.
- **The player gives every order in a new mission.** Automatic play is kept for patrols, which repeat missions already beaten. An idle game that also plays the interesting part has nothing left for the player to do.
- **Aiming stays a gamble.** In Front Mission, choosing the exact part every time made fights too easy, and having no say felt unfair. Our existing rule, where about half of aimed hits land as intended, sits between the two.
- **Dice stay, but nothing is a surprise.** The odds and likely results are shown before an attack is confirmed.
- **Small maps.** They fit on a screen, and a mission fits into 10 to 15 minutes, so an hour a day still means several battles.
- **The view turns in quarter steps.** Tall ground hides what is behind it in an isometric view, and four fixed angles solve that without a free camera.

## 2026-12-22: First balance changes

`npm run balance` samples random mechs, has them fight each other, and searches for the best answer to each contract. Its first run led to these changes:

- **Slug cannons** hit less hard, weigh more and run hotter. Four of them on a Drover had won 92% of equal-weight fights.
- **Scattergun** accuracy went down slightly. **Cutters, rockets and mortars** got a little better or lighter.
- **The Old Wall** swapped its scattergun and cutter for a slug cannon. The starting Drover had beaten it 97% of the time, and now wins 37%.
- **The Gatehouse** gained a long beam. A light mech with two mortars had been able to back away and win every time.

The best sampled mechs still win over 80% of equal-weight fights. Bringing that down to 60% is the goal of M2, not M1.

## 2026-12-22: How the report finds the cause of a loss

It adds up all the damage a mech could have done if every weapon fired every round at its listed accuracy. Each point was either done or lost for a named reason, such as being out of range or shut down. The cause is the biggest gap between the two sides, counting firepower and armour as well.

It also runs the same fight with 100 fixed sets of dice and shows how many the mech wins. That separates bad luck from a bad plan, and lets a player see whether a change to a build really helped.

Advice is one short line, and only after a loss. It says what to fix, never which parts to fit.

## 2026-12-22: Watching a fight

- The whole fight is worked out before the replay starts. Watching, skipping and stepping back never change the result.
- Each round shows both mechs, the distance to scale and a plain-English list of what happened. Every shot opens to show how its chance was worked out.
- The enemy's full build and orders are shown before the fight. Working out an answer is the game, and hidden information would turn it into guesswork.
- The replay does not start by itself for anyone who has asked their device for less motion.

## 2026-12-22: The game looks like a workshop service sheet

Galvanised grey, printed paper and three machine enamels: teal for working, yellow for exposed and oxide red for lost or over a limit. The player is an engineer first, and dark screens with one glowing accent are what most games in this genre already use.

One drawing of the mech is shared by the lab, the replay and the report, so players learn to read it once. Colour is never the only signal: parts also show numbers, dashes and hatching.

The type is Barlow, under the Open Font Licence, and is hosted with the game.

## 2026-12-22: The first mechs, weapons and enemies

- **Setting:** scrapyards, salt roads and company-owned valleys. Mechs are named after working people and working things (Tinker, Drover, Millstone), because they are tools first and weapons second.
- **Contracts set a weight limit.** Otherwise the heaviest mech would always be the right choice.
- **Each enemy has a weakness its description hints at.** The Night Kiln overheats, and the Old Wall cannot aim up close.
- **Head armour was raised** after one slug could destroy a light mech's head outright. That had been deciding up to a quarter of some fights.
- A test keeps one winning mech for each enemy, and checks that none of the five beats everything.

The easiest two contracts are meant to be forgiving: about half of random sensible mechs beat the first one, against 7% for the last.

## 2026-12-22: How orders work

- **Range:** a mech walks to the distance it was ordered to fight at. Backing away is half speed, so it delays a mech that wants to be close but cannot hold it off forever. Otherwise, one kiting build would beat everything short-ranged.
- **Speed** is the chassis's drive divided by the mech's weight. Unused weight is never wasted, because a lighter mech is faster and harder to hit.
- **Heat:** the pilot fires whatever does the most for its heat first, and holds the rest to stay under the ordered level.
- **Retreat:** getting away takes four rounds without firing. At first it depended on outrunning the enemy, but two mechs of equal speed could then never part, which made the order useless.
- A mech with no weapons withdraws. If it cannot walk either, it surrenders.

## 2026-12-22: How heat works

Heat carries over between rounds. From half its limit a mech aims 10% worse. Going over the limit shuts it down: it cannot move or fire and is 25% easier to hit, until it cools to 40% of its limit. Every chassis has some cooling, so a shutdown always ends.

Heat never damages the mech. Being helpless for a round or two is punishment enough, and it is easy to see in a report.

## 2026-12-22: How hits and damage work

- The chance to hit starts from the weapon's accuracy. Range, the target's speed, aiming and heat add to it or take away, and every step is shown.
- It is always from 5% to 95%, so nothing is certain and nothing is hopeless.
- A hit takes armour, then structure. Losing an arm loses everything in it. Damage left over carries on into the torso, so stripping limbs is never wasted.
- A mech is out when it loses its torso or its head. The head is hit only 4% of the time, so lucky shots happen but rarely decide a fight.
- Aiming costs 12% accuracy, and half the hits then land where intended.

## 2026-12-22: Four limits are hard, and heat is a choice

A mech cannot go over its weight, power, space or armour limits. It can carry weapons that make more heat than it can cool. Running hot is a risk the player takes in a fight, not a mistake to block in the mech lab.

One point of armour stops one point of damage, weighs 20 kg and costs 500 credits. These are starting values.

## 2026-12-22: Fights run in rounds, and both sides act at once (replaced on 2026-12-27)

A round is five seconds. Rounds make the numbers easy to explain ("24 heat made, 18 cooled"), which matters more here than smooth motion. Both mechs act on how things stood when the round began, so neither gains from going first. A fight still going after 60 rounds is a draw.

## 2026-12-22: Each fighter has its own stream of rolls

Changing one mech never alters the other one's luck. Players and balance tests can then compare two builds on the same seed and see the effect of the change, not of different dice.

## 2026-12-22: Content uses whole numbers and real units

Weight is in kilograms, range in metres and cost in credits. Whole numbers give the same result on every machine, and kilograms allow small differences between parts without fractions.

Content is checked by our own short code instead of a library. The rules are simple, and the messages can name the exact entry and value that is wrong.

## 2026-12-22: Technology for version 1

TypeScript, React, Vite, Vitest and Playwright, hosted on GitHub Pages. The game is mostly panels and numbers, needs no server, and can be hosted for free. One language covers the game, the tests and a later PvP server.

## 2026-12-22: The engine is separate and repeatable

Fights depend only on their inputs and a seed. That gives exact replays, automated balance tests and, later, a server that can check PvP results.

## 2026-12-22: No limits on playtime

An early draft reduced rewards after a set number of hours. The owner rejected it because it felt like stamina. Every hour now counts in full. The workshop, worth about three hours of play a day, keeps short sessions competitive. In a simple model, eight hours a day gives 2.75 times the progress of one.

## 2026-12-22: Single-player first

Version 1 proves that building and fighting is fun before accounts, PvP or companies exist. Browser saves can be edited, so they will never carry over into PvP.

## 2026-12-22: Automatic combat with orders (replaced on 2026-12-27)

Players can be away while a fight happens, so depth comes from the build and the orders. Live commands should help only a little.

## 2026-12-22: Licence is AGPL-3.0

Anyone may use the code, but anyone hosting a modified version must share their source.
