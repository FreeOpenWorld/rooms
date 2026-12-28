# Rooms

Rooms, corridors, doors and stairs that people have mapped inside houses in
[OpenStreetMap](https://www.openstreetmap.org), all over the world, gathered once a month into small files.

[Open World](https://freeopenworld.github.io/OpenWorld/) lets its visitors walk into every house whose rooms somebody has
mapped. It used to ask the public Overpass servers about each piece of ground a visitor came near. Those servers are run by
volunteers for the people who make the map, and ask that pages for everybody do not lean on them. So the question is asked
here, once a month and for everybody at once, and the answer lies as plain files on GitHub Pages:

- `https://freeopenworld.github.io/rooms/index.json`: which squares of the map hold rooms
- `https://freeopenworld.github.io/rooms/15/<x>/<y>.json`: one square (web mercator, level 15)

How the files are written stands at the top of `gather.mjs`. What the last run found stands in `last.json`.

A room that somebody maps today appears here after the next run, on the second day of each month. To have it sooner, start
the run by hand: *Actions*, *Gather the rooms*, *Run workflow*.

    node --test test.mjs      # checks the reading, asks nobody
    node gather.mjs out       # asks Postpass and writes the folder `out` (some minutes, about 1 GB of memory)

The data are © OpenStreetMap contributors, under the ODbL 1.0. See `LICENCE.md`.
