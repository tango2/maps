// Optional. Copy this file to wms-tokens.js (gitignored) and fill in a Datafordeleren
// API key to enable the WMS fallback for the "High Boards" / "Low Boards" layers in
// WitchHunter, GhostScope and ElfYelp (see basemaps.js and README.md). The tools load
// self-hosted tiles first; the key is only used if those cannot be reached. Without
// wms-tokens.js everything works normally, just without that fallback.
// Keys: https://datafordeler.dk/ (account creation needs a Danish MitID login).
var WMS_TOKENS = {
  highBoards: "YOUR_DATAFORDELER_API_KEY",
  lowBoards: "YOUR_DATAFORDELER_API_KEY"
};
