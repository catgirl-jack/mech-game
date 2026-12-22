# Content

Mechs, weapons, enemies and contracts, stored as data. Adding a weapon should not need new code.

- `weapons.json`, `systems.json` and `chassis.json` hold the entries. Systems are equipment such as heat sinks.
- `schema.ts` defines what each entry needs and checks it. `npm test` runs those checks on the real files.
- The rest of the game imports content from `index.ts`, which refuses to load invalid entries.

Weight is in kilograms, range in metres and cost in credits. All values are whole numbers.
