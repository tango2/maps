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

## Setup: WMS API tokens

The "High Boards" / "Low Boards" historical basemap layers (available in WitchHunter,
GhostScope, and ElfYelp) load Danish historical map sheets via WMS from
[dataforsyningen.dk](https://dataforsyningen.dk/), the Danish geo-data directorate
(Styrelsen for Dataforsyning og Infrastruktur). This requires a free API token.

1. Register for a token at [dataforsyningen.dk](https://dataforsyningen.dk/).
2. Copy `wms-tokens.example.js` to `wms-tokens.js` (gitignored — never commit real
   tokens) and fill in your token values.
3. `wms-tokens.js` is loaded via `<script>` before each tool's main JS file. Without
   it, everything else works normally — only the High/Low Boards basemap options
   won't load imagery.

## Not tracked in this repo

- `OpenLayers3.5.0/` — the full vendored OpenLayers 3.5 source tree (~119MB),
  needed only by `witchhunter_old.html`. Deploy it alongside this repo's contents if
  you need the legacy tool to work.
- `wms-tokens.js` — see above.
