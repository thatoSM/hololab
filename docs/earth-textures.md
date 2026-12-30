# Earth pictures

Built by `scripts/build-earth-textures.py` into `public/earth/` (about 8 MB). 2K loads first (about 1 MB), then 4K or 8K.

| File | Source | Licence |
|---|---|---|
| day | Blue Marble Next Generation, December, topography + bathymetry (assets.science.nasa.gov) | NASA imagery, free with credit |
| night | Black Marble 2016 3 km, lights only (assets.science.nasa.gov) | NASA imagery, free with credit |
| wat | OSM_Land_Water_Map through NASA GIBS | OpenStreetMap, ODbL |
| brc red (height) | AWS Terrain Tiles, zoom 4 | Attribution per tilezen/joerd |
| brc blue (stored clouds) | NASA GIBS, NOAA-20 VIIRS true colour, one day | GIBS acknowledgement |

## Clouds in the app

The browser asks GIBS for yesterday's picture (no key) and counts as cloud whatever is whiter than the cloud-free day picture. This is an estimate: thin cloud is left out so that sun glint on the sea is not drawn as cloud, some glint can still show, cloud over snow or ice is missed, and the polar night has none. Each place was seen once, in the early afternoon of that day. If GIBS cannot be reached, the stored clouds are shown and the page says so with their date.
