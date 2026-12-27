# Art guide

Fine, hard-edged pixels, lit by real light. The mechs are machines that people built, climb over and repair.

![A person beside an S, an M, an L and an XL boss](art/sizes.webp)

![A squad facing an XL boss in a street at dusk](art/street.webp)

These are samples of the style. The street shows scale and is not a finished map.

## Scale

A tile is 10 feet across. Everything on the map is drawn to the same scale.

| | Height | Tiles | Must feel like |
| --- | --- | --- | --- |
| Person | 6' | | |
| S | 12' 6" | 1 | A suit somebody wears |
| M | 18' 6" | 1 | A vehicle that walks |
| L | 32' 6" | 2×2 | A small building that walks |
| XL boss | 62' 4" | 4×4 | A place with people on it |

Heights leave out aerials. Never make a big machine by enlarging a small one. Ladders, railings, doors and lamps stay the same size on every machine, and that is what makes a boss look huge.

![The same street with the tiles each machine stands on](art/footprints.webp)

## Pixels

- A tile is 48 art pixels wide on screen. At normal zoom each art pixel is a 2×2 block.
- Only ever enlarge by whole numbers. Anything else blurs.
- Mechs have a dark outline, a light edge where the sun catches them, and shading in clear steps.
- Never average colours inside a pixel. Pick one.

## Light

- Light fades smoothly. No speckled or checkerboard edges.
- Lamps, fires and gunfire light whatever is near them. Water and wet ground reflect it.
- Daytime, dusk and night use the same artwork with different light.
- Light never hides anything the player needs for a decision.

## Reading the battlefield

- The player's mechs are pale with orange. Enemies are dark with red. They differ in brightness, so colour is never the only signal.
- Ground stays quieter than mechs.
- Move and target markers sit on the tiles, under the mechs.

## Making it

Models are built in code, then turned into pixels before the game is published. Each picture is stored with its depth and surface direction, so the game can light it live. No image generators, and no art, names or designs from other games.
