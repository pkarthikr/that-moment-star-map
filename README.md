# That Moment: Star Map

A [TRMNL](https://trmnl.com) plugin that draws the sky over one place at one special moment, day or night.

![Evening star map with a title, date and place](docs/evening.png)

By day it adds the Sun, along with the stars hidden behind the daylight.

![Daytime star map with the Sun](docs/daytime.png)

## Install
1. Run `npm install`, then `npm run zip`.
2. In TRMNL, open Plugins > Private Plugin and choose **Import new**.
3. Select `that-moment-trmnl.zip`, fill in the date and location, and save.

Add the plugin once per date to keep several moments in one playlist.

## Settings
| Setting | Notes |
|---|---|
| Special date | Any date, past or future |
| Time | Local time at the location. Defaults to 9:00 PM |
| Location | City search or `latitude,longitude` |
| Title, Place name | Optional text beside the map |
| Background | White paper or black |
| Ink | Automatic (red and yellow where the screen has them), or choose |
| Show title bar | On by default. Shows the copy's own name once you rename it |

## How it works
Everything is drawn in the markup when TRMNL renders the screen. There is no server or API.

- Stars to magnitude 4.9 and constellation lines, precessed to the date
- Sun, Moon (real phase and tilt, drawn larger than life) and the five naked-eye planets
- Local time converted with the place's own historical daylight saving rules
- North is up and east is left, because you are looking up

See [docs/accuracy.md](docs/accuracy.md) for how positions were checked.

## Development
Edit `src/`, then run `npm run build`. Never edit `plugin/`, which is generated.

- `src/map.js`: astronomy and drawing
- `src/style.css`: sizes the map beside or above the text. Text styling comes from the TRMNL Framework
- `src/settings.yml`: plugin settings form
- `src/tz.js`: offline time zone lookup, unmodified
- `data/`: star catalog and constellation lines

Text uses the TRMNL Framework's title and label classes, so fonts and sizes follow the device. No fonts are bundled.

TRMNL allows 100 KB per file. `shared.liquid` is about 97 KB, mostly the time zone lookup.

## Credits
See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt).
