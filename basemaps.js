// Historical basemaps (High Boards / Low Boards) for the macroscope tools.
//
// Added 2026-12-30. The dataforsyningen.dk WMS services these tools used until
// 2026 stopped working (the old tokens expired when the platform moved, and the
// målebordsblade moved to Datafordeleren, which needs a MitID-backed API key).
// The tools now load self-hosted XYZ tiles first, cut from local copies of the
// sheets (see Danish_Folklore_nexus/basemap_tiles/ and lab_notebook.md), and
// fall back to the Datafordeleren WMS only if the self-hosted tiles cannot be
// reached AND an API key is present in wms-tokens.js.
//
// "Danmark ca. 1900" (added 2026-12-30): the High Boards with the Preussiske
// målebordsblade drawn on top for Sønderjylland. The Prussian sheets exist only on
// Datafordeleren, so that option is offered only when a key is present
// (WMS_TOKENS.prussian, or else the highBoards key). Checked 2026-12-30 with Tim's
// key: all three Datafordeleren services answer GetCapabilities/GetMap, offer
// EPSG:3857, and the layer names below are the ones they list; the Prussian layer
// is transparent outside its sheets (clean edge along the Kongeå), the Høje layer is
// not (blank sheet paper south of the Kongeå), hence Prussian on top.
//
// Coverage of the self-hosted tiles (checked in the browser 2026-12-30), zoom 7-15:
//   high_20261230: all of Denmark. Jutland from the local D20H sheets, Sønderjylland
//     from the D20L sheets (joined at the Kongeå), and the 17 sheets along the
//     border, Fyn, Sjælland, Lolland-Falster, Møn, Samsø, Bornholm and Christiansø
//     from Datafordeleren WMS blocks harvested 2026-12-30. 163,017 tiles.
//   low_20261230: all of Denmark; Bornholm from WMS blocks harvested 2026-12-30.
//     232,838 tiles.
// (The first cut, high_20261229 / low_20261229, lacked the islands and Bornholm.)
//
// Tile root: same-origin "/basemap_tiles" when served from scando.ist.berkeley.edu,
// otherwise the absolute URL (e.g. the Docker image on localhost). For local
// testing a different root can be given with ?tiles=http://localhost:PORT/...
// (accepted only for localhost/127.0.0.1 roots).

var HISTORICAL_BASEMAPS = (function () {
  var PUBLIC_HOST = "scando.ist.berkeley.edu";
  var root = (location.hostname === PUBLIC_HOST) ? "/basemap_tiles" : "https://" + PUBLIC_HOST + "/basemap_tiles";
  var m = /[?&]tiles=([^&]+)/.exec(location.search);
  if (m) {
    var t = decodeURIComponent(m[1]).replace(/\/+$/, "");
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(t)) root = t;
  }

  // Keys come from wms-tokens.js (gitignored). Only treated as usable if they
  // look like real values, not the template placeholders.
  var tokens = (typeof WMS_TOKENS !== "undefined") ? WMS_TOKENS : {};
  function usableKey(k) { return (typeof k === "string" && k.length > 8 && k.indexOf("YOUR_") !== 0) ? k : ""; }

  // Bounds of the tiles (lon/lat), a little generous; used to avoid requesting
  // tiles far outside Denmark.
  var BOUNDS = [7.7, 54.4, 15.3, 57.9];

  function set(id, dir, title, wmsBase, wmsLayer, key) {
    return {
      id: id,
      title: title,
      xyz: root + "/" + dir + "/{z}/{x}/{y}.webp",
      minzoom: 7,
      maxzoom: 15,
      bounds: BOUNDS,
      probe: root + "/" + dir + "/7/67/39.webp",   // a tile that exists in both sets
      attribution: title + ", Klimadatastyrelsen, CC BY 4.0",
      // Fallback: Datafordeleren WMS (addresses and layer names verified with a
      // key 2026-12-30, see above).
      wmsKey: key,
      wmsBase: wmsBase + "?apikey=" + encodeURIComponent(key),
      wmsLayer: wmsLayer
    };
  }

  var high = set("high", "high_20261230", "Høje målebordsblade",
    "https://wms.datafordeler.dk/HoejeMaalebordsblade/topo20_hoeje_maalebordsblade/1.0.0/wms",
    "dtk_hoeje_maalebordsblade", usableKey(tokens.highBoards));
  var low = set("low", "low_20261230", "Lave målebordsblade",
    "https://wms.datafordeler.dk/LaveMaalebordsblade/topo20_lave_maalebordsblade/1.0.0/wms",
    "dtk_lave_maalebordsblade", usableKey(tokens.lowBoards));

  // Preussiske målebordsblade: WMS only, no self-hosted tiles. Bounds from the
  // service's GetCapabilities (2026-12-30).
  var prussianKey = usableKey(tokens.prussian) || usableKey(tokens.highBoards);
  var prussian = {
    id: "prussian",
    title: "Preussiske målebordsblade",
    bounds: [7.98706, 54.5019, 10.2028, 55.4961],
    attribution: "Preussiske målebordsblade, Klimadatastyrelsen, CC BY 4.0",
    wmsKey: prussianKey,
    wmsBase: "https://wms.datafordeler.dk/PreussiskeMaalebordsblade/topo25_preussen_maalebordsblade/1.0.0/wms" +
      "?apikey=" + encodeURIComponent(prussianKey),
    wmsLayer: "dtk_preussen_maalebordsblade"
  };
  var CA1900_TITLE = "Danmark ca. 1900";

  // WMS GetMap URL template with MapLibre's {bbox-epsg-3857} token.
  function wmsTemplate(b) {
    return b.wmsBase + "&SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=" + b.wmsLayer +
      "&STYLES=&FORMAT=image/png&TRANSPARENT=true&SRS=EPSG:3857&WIDTH=256&HEIGHT=256&BBOX={bbox-epsg-3857}";
  }

  // Calls done(useWms) once: false if the self-hosted tiles load (or if there is
  // no key, so there is nothing better to switch to), true if they fail and a
  // key is present. cors=true tests with crossOrigin="anonymous", which WebGL
  // (MapLibre) needs; canvas/img based libraries can pass false.
  var cache = {};
  function choose(b, cors, done) {
    var ck = b.id + (cors ? ":cors" : "");
    if (cache[ck] !== undefined) { done(cache[ck]); return; }
    if (!b.wmsKey) { cache[ck] = false; done(false); return; }
    var img = new Image(), finished = false;
    function finish(useWms) {
      if (finished) return; finished = true; cache[ck] = useWms;
      if (useWms && window.console) console.warn("Self-hosted " + b.title + " tiles unavailable; using Datafordeleren WMS.");
      done(useWms);
    }
    if (cors) img.crossOrigin = "anonymous";
    img.onload = function () { finish(false); };
    img.onerror = function () { finish(true); };
    setTimeout(function () { finish(true); }, 8000);
    img.src = b.probe;
  }

  return { high: high, low: low, prussian: prussian, ca1900Title: CA1900_TITLE,
           ca1900Available: !!prussianKey, root: root, wmsTemplate: wmsTemplate, choose: choose };
})();
