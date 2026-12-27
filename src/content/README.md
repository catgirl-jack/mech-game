# Content

Mechs, weapons, fields and missions, stored as data. Adding a weapon should not need new code.

- `weapons.json`, `systems.json` and `chassis.json` hold the parts. Systems are equipment such as heat sinks.
- `fields.json` holds the maps, drawn with one letter for each tile. `src/engine/battle/field.ts` says what each letter means. After changing a map, run `python3 art/build.py maps`, or its picture will be wrong.
- `missions.json` says where each battle is fought, who is waiting, and how heavy a squad may be.
- `schema.ts` defines what each entry needs and checks it. `npm test` runs those checks on the real files.
- The rest of the game imports content from `index.ts`, which refuses to load invalid entries.

Weight is in kilograms, range in tiles and cost in credits. All values are whole numbers.
