# Art

Every mech, building and prop is a model written in code. This folder turns them into pictures for the game.

```sh
python3 art/build.py          # everything, about 4 minutes
python3 art/build.py maps     # only the fields
python3 art/build.py mechs    # only the mechs
```

It needs `gcc`, Python 3, numpy and Pillow. The results go in `public/art` and are committed, so nobody needs these tools to play or to work on the rules.

- `shapes.h`: boxes, cylinders and blobs.
- `mechs.h`: the mechs, their walk and how they fall. The XL boss is here but not in the game yet.
- `town.h`: the megacity, drawn from the same map the rules use.
- `render.c`: turns models into pixels.
- `build.py`: runs it all and packs the results.

Each picture is stored as four layers: colour, surface direction, depth and material. The game lights them live in `src/ui/field`. See [the art guide](../docs/ART.md) for the style.

`preview.webp`, on the briefing screen, is a screenshot of the game at night.
