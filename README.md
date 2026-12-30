# folklore-macroscope

Tools and interfaces used to populate the Danish folklore macroscope: **WitchHunter &
TrollFinder**, **GhostScope**, and **ElfYelp** — geospatial visualizations built on top
of the Evald Tang Kristensen (ETK) folklore collection, opened from the Nexus app's
Macroscope tab.

- `witchhunter.html` — story-count "histograms" as tiltable/rotatable 3D towers
  (MapLibre GL JS), plus TrollFinder's keyword-region search. Current default.
- `witchhunter_old.html` — the previous OpenLayers 3.5-based version, kept as a
  reference/fallback. Requires the vendored `OpenLayers3.5.0/` library (not tracked in
  this repo — see below).
- `ghostscope.html`, `elfyelp.html` (redirects to `ElfYelp/ElfYelp.html`) — related
  macroscope tools.

## Historical basemaps (High Boards / Low Boards)

Since 2026-12-30 the "High Boards" (Høje målebordsblade) and "Low Boards" (Lave
målebordsblade) layers in WitchHunter, GhostScope and ElfYelp load **self-hosted XYZ
tiles** first, and fall back to the Danish WMS only when those tiles cannot be reached
and an API key is configured. The settings for both live in `basemaps.js`.

- **Tiles:** WebP, Web Mercator (EPSG:3857), zoom 7–15, served from
  `https://scando.ist.berkeley.edu/basemap_tiles/high_20261229/` and `.../low_20261229/`
  (same-origin `/basemap_tiles/...` when the tools are served from that host). They are
  not in this repo (about 3.5 GB); they were cut from local copies of the sheets with the
  scripts in the Nexus workspace's `basemap_tiles/` folder.
- **Coverage:** High Boards cover Jutland including Sønderjylland; Low Boards cover all of
  Denmark except Bornholm. The sheets are drawn over OpenStreetMap, so areas without
  sheets still show a map.
- **Credit:** Høje / Lave målebordsblade, Klimadatastyrelsen, CC BY 4.0.
- **Local testing:** add `?tiles=http://localhost:PORT` to a tool's URL to load tiles from
  a local server instead (only localhost roots are accepted).

### Fallback: Datafordeleren WMS (optional)

The old dataforsyningen.dk services and tokens no longer work. The sheets are now
published through Datafordeleren (`wms.datafordeler.dk`), which needs an API key; creating
one requires a Danish MitID login. If you have a key:

1. Copy `wms-tokens.example.js` to `wms-tokens.js` (gitignored — never commit real keys).
2. Put the key in both fields. `wms-tokens.js` is loaded by `<script>` before
   `basemaps.js`. Without it everything works; there is simply no fallback.

The fallback is used only if the self-hosted tiles fail to load. Not yet verified with a
real key: the Low Boards layer name and EPSG:3857 support on Datafordeleren.

## Not tracked in this repo

- `OpenLayers3.5.0/` — the full vendored OpenLayers 3.5 source tree (~119MB),
  needed only by `witchhunter_old.html`. Deploy it alongside this repo's contents if
  you need the legacy tool to work.
- `wms-tokens.js` — see above.
- The basemap tiles — see above.
