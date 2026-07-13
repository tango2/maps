// Copy this file to wms-tokens.js (gitignored) and fill in real tokens to enable the
// "High Boards" / "Low Boards" historical basemap layers in WitchHunter, GhostScope,
// and ElfYelp. Register for free tokens at https://dataforsyningen.dk/ (Danish public
// geodata service). Without wms-tokens.js present, those two basemap options simply
// won't load imagery (the WMS request fails) — every other feature works normally.
var WMS_TOKENS = {
  highBoards: "YOUR_HIGH_BOARDS_TOKEN",
  lowBoards: "YOUR_LOW_BOARDS_TOKEN"
};
