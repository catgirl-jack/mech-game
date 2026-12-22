# Decisions

Newest first. Each entry says what was decided and why. To reverse one, add a new entry.

## 2026-12-22: Four limits are hard, and heat is a choice

A mech cannot go over its weight, power, space or armour limits. It can carry weapons that make more heat than it can cool. Running hot is a risk the player takes in a fight, not a mistake to block in the mech lab.

One point of armour stops one point of damage, weighs 20 kg and costs 500 credits. These are starting values.

## 2026-12-22: Fights run in rounds, and both sides act at once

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

## 2026-12-22: Automatic combat with orders

Players can be away while a fight happens, so depth comes from the build and the orders. Live commands should help only a little.

## 2026-12-22: Licence is AGPL-3.0

Anyone may use the code, but anyone hosting a modified version must share their source.
