# Rooms and lists

Two things lie here, both gathered once a month into small files for [Open World](https://freeopenworld.github.io/OpenWorld/):
the rooms that people have mapped inside houses in [OpenStreetMap](https://www.openstreetmap.org), all over the world, and the
lists in which towns have written down their trees and the years of their houses, as far as no web page can ask for them itself.

## Rooms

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

## Lists

Wherever a town's own server lets a page ask for the trees or the houses round a spot, Open World asks it, live. Some towns have
opened their list all the same and cannot be asked: it is handed out as one large file, its server lets no other page read it, or
an answer takes half a minute. Those lists are fetched here, for everybody at once, on the fourth day of each month:

- `https://freeopenworld.github.io/rooms/lists/index.json`: which lists there are, whose each is, its page, its licence, the day on which it was fetched
- `https://freeopenworld.github.io/rooms/lists/<id>/index.json`: one list, and which squares it has
- `https://freeopenworld.github.io/rooms/lists/<id>/14/<x>/<y>.json`: one square (web mercator, level 14)

How the files are written stands at the top of `lists.mjs`. A list is one row there: who made it, its page, its licence, and how it
is read. `names.mjs` knows what the trees of Japan, Taiwan and Finland are called in Latin, and `japan.py` takes the years of
Japan's houses out of a file of six gigabytes. Only the place, the kind, the size and the year are kept: no owner, no address, no
price. Lists of owners who have not said in so many words that anybody may use them, in trade too, have no place here.

A list that gives no answer, or much less than it should, keeps the files of the last time.

Barcelona and Cali hand their lists to a person at a browser only and turn every machine away. Those two are fetched by hand.
`given.mjs` takes out of them what is needed and puts it into the folder `given`, and that is what `lists.mjs` reads. How old each
is stands in `of` in its `index.json`.

    node --test lists.test.mjs        # checks the reading, asks nobody
    node lists.mjs out                # asks all of them and writes the folder `out/lists`
    node lists.mjs out linz,plzen     # asks these two; the others are taken over from the folder `was`
    node given.mjs barcelona new.csv  # takes a new list of Barcelona in; then start the run by hand with `only`: barcelona

If you are the owner of one of these lists and would rather not see it here, write to the address on
[Open World's page on privacy](https://freeopenworld.github.io/OpenWorld/privacy.html), and it goes.

The rooms are © OpenStreetMap contributors, under the ODbL 1.0. Each list stands under the licence of its owner. See `LICENCE.md`.
