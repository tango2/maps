console.log('elfyelp.js loading...');
var runningLocally = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
console.log('runningLocally:', runningLocally);

var tfData = null; // trollfinder data, loaded on demand

function loadTrollfFinderData(callback) {
  if (tfData) { callback(); return; }
  $.getJSON('../trollfinder_data.json', function(d) {
    tfData = d;
    callback();
  }).fail(function() {
    console.warn('Could not load trollfinder_data.json — region keyword search unavailable');
    tfData = {total_places_mentioned: 0, places: {}, place_kw: {}, keywords: {}};
    callback();
  });
}

function findKeywordsInBoxLocal(lat1, lon1, lat2, lon2, max, callback) {
  loadTrollfFinderData(function() {
    var minLat = Math.min(lat1, lat2), maxLat = Math.max(lat1, lat2);
    var minLon = Math.min(lon1, lon2), maxLon = Math.max(lon1, lon2);

    var placesInBox = {};
    for (var pid in tfData.places) {
      var p = tfData.places[pid];
      if (p.la >= minLat && p.la <= maxLat && p.lo >= minLon && p.lo <= maxLon)
        placesInBox[pid] = p;
    }

    var kwCounts = {}, totalPlaces = tfData.total_places_mentioned;
    for (var pid in placesInBox) {
      var pkw = tfData.place_kw[pid] || {};
      for (var kid in pkw)
        kwCounts[kid] = (kwCounts[kid] || 0) + pkw[kid];
    }

    var regionalTotal = Object.keys(placesInBox).length || 1;
    var scores = [];
    for (var kid in kwCounts) {
      var kw = tfData.keywords[kid];
      if (!kw) continue;
      var raw = kwCounts[kid];
      var rfipf = (raw / regionalTotal) * Math.log(totalPlaces / (kw.p || 1));
      scores.push({word: kw.t, raw: raw, rfipf: rfipf});
    }

    var rawSorted  = scores.slice().sort(function(a,b){return b.raw - a.raw;}).slice(0, max);
    var rfipfSorted = scores.slice().sort(function(a,b){return b.rfipf - a.rfipf;}).slice(0, max);

    var rawHTML   = '<b>Top keywords (raw count):</b><br>' + rawSorted.map(function(k){return k.word+' ('+k.raw+')';}).join('<br>');
    var rfipfHTML = '<b>Top keywords (RF-IPF):</b><br>' + rfipfSorted.map(function(k){return k.word+' ('+k.rfipf.toFixed(3)+')';}).join('<br>');

    var features = [];
    for (var pid in placesInBox) {
      var p = placesInBox[pid];
      features.push({type:'Feature', geometry:{type:'Point',coordinates:[p.lo,p.la]}, properties:{placeID:pid,name:p.st}});
    }

    callback({raw: rawHTML, rfipf: rfipfHTML, normalized: '', points: {type:'FeatureCollection',features:features}});
  });
}

var map;
var osmLayer, highBoardsLayer, lowBoardsLayer, prussianLayer;   // prussianLayer: "Danmark ca. 1900"
var showStoryTexts = 1;
var pointsMarkers = [];

var helpText = '<p><b>ElfYelp:</b></p>' +
  '<p>Red dots represent places mentioned in stories in the Tang Kristensen collection. ' +
  'A darker shade of red means more stories mention that place.</p>' +
  '<p>Yellow circles are representative regions of the geo-topics calculated for the ' +
  'collection. Click on any yellow circle for a summary of the topics in that area, ' +
  'and also to highlight other representative areas with similar topic mixtures.</p>';

function showHelp() {
  document.getElementById('infopane').innerHTML = helpText;
}

function initialize() {

  var topicWords = {};
  var topicLabels = {};
  var highlightedFeature;
  var emphasizedFeatureIDs = [];
  var regionFeatures = {};

  osmLayer = new ol.layer.Tile({
    title: 'Default OpenStreet Map',
    visible: true,
    source: new ol.source.OSM()
  });
  // Historical map sheets: self-hosted XYZ tiles first, Datafordeleren WMS as a
  // fallback (see ../basemaps.js). Drawn over OpenStreetMap.
  highBoardsLayer = historicalLayer(HISTORICAL_BASEMAPS.high);
  lowBoardsLayer = historicalLayer(HISTORICAL_BASEMAPS.low);
  // "Danmark ca. 1900": the High Boards with the Prussian sheets (WMS only) on top;
  // offered only when a Datafordeleren key is present.
  prussianLayer = null;
  if (HISTORICAL_BASEMAPS.ca1900Available) {
    var P = HISTORICAL_BASEMAPS.prussian;
    prussianLayer = new ol.layer.Tile({
      title: P.title,
      visible: false,
      extent: ol.proj.transformExtent(P.bounds, 'EPSG:4326', 'EPSG:3857'),
      source: new ol.source.TileWMS({
        url: P.wmsBase,
        params: {'LAYERS': P.wmsLayer, 'FORMAT': 'image/png', 'TRANSPARENT': true, 'VERSION': '1.1.1'},
        attributions: [new ol.Attribution({html: P.attribution})]
      })
    });
    var opt = document.createElement('option');
    opt.value = 'ca1900'; opt.textContent = HISTORICAL_BASEMAPS.ca1900Title;
    document.getElementById('basemap-select').appendChild(opt);
  }

  map = new ol.Map({
    target: document.getElementById('map'),
    controls: ol.control.defaults({attribution: true}).extend([
      new ol.control.ScaleLine(),
      new ol.control.MousePosition({projection: 'EPSG:4326'})
    ]),
    layers: [osmLayer, highBoardsLayer, lowBoardsLayer].concat(prussianLayer ? [prussianLayer] : []),
    view: new ol.View({
      center: ol.proj.transform([10.5, 56.25], 'EPSG:4326', 'EPSG:3857'),
      zoom: 7
    })
  });

  showHelp();

  var basicMarker = new ol.style.Circle({
    radius: 2,
    fill: new ol.style.Fill({color: 'rgba(128, 24, 24, 0.5)'})
  });

  var centroidMarker = new ol.style.Circle({
    radius: 9,
    fill: new ol.style.Fill({color: 'rgba(255, 153, 0, 0.5)'})
  });

  var centroidHighlight = new ol.style.Circle({
    radius: 15,
    fill: new ol.style.Fill({color: 'rgba(255, 100, 0, 0.9)'}),
    stroke: new ol.style.Stroke({color: 'rgba(0, 0, 0, 1)', width: 2})
  });

  var textFill   = new ol.style.Fill({color: '#fff'});
  var textStroke = new ol.style.Stroke({color: 'rgba(0,0,0,0.6)', width: 3});

  // ── story place points ───────────────────────────────────────────
  var pointsURL = 'geojson/points.json';

  var storyMarkers = new ol.layer.Vector({
    title: 'ElfYelp places',
    source: new ol.source.Vector({
      url: pointsURL,
      format: new ol.format.GeoJSON({extractStyles: false})
    }),
    style: function() {
      return [new ol.style.Style({image: basicMarker})];
    }
  });
  map.addLayer(storyMarkers);

  // ── geo-topic centroids ──────────────────────────────────────────
  var centroidsURL = 'geojson/elfdata.json';

  var centroidMarkers = new ol.layer.Vector({
    title: 'ElfYelp geo-topic centers',
    source: new ol.source.Vector({
      url: centroidsURL,
      format: new ol.format.GeoJSON({extractStyles: false})
    }),
    style: function() {
      return [new ol.style.Style({image: centroidMarker})];
    }
  });
  map.addLayer(centroidMarkers);

  centroidMarkers.on('postcompose', function() {
    var centroidFeatures = centroidMarkers.getSource().getFeatures();
    for (var r = 0; r < centroidFeatures.length; r++) {
      var rID = centroidFeatures[r].get('regionID');
      regionFeatures[rID] = centroidFeatures[r];
    }
  });

  // ── click handler ────────────────────────────────────────────────
  map.on('click', function(evt) {
    var feature = map.forEachFeatureAtPixel(evt.pixel, function(f) { return f; });
    if (!feature) return;

    var regionID  = feature.get('regionID');
    var keywords  = feature.get('keywords');
    var placeNames = feature.get('placeNames');
    var stories   = feature.get('stories');

    var geometry = feature.getGeometry();
    var coord    = geometry.getCoordinates();
    var lonlat   = ol.proj.transform(coord, 'EPSG:3857', 'EPSG:4326');
    var coordString = lonlat[1].toFixed(6) + 'N, ' + lonlat[0].toFixed(6) + 'E';

    if (typeof regionID !== 'undefined') {

      // clear old keyword points layer
      for (var l = 0; l < pointsMarkers.length; l++)
        map.removeLayer(pointsMarkers[l]);
      pointsMarkers = [];

      // reset highlighted feature
      if (typeof highlightedFeature !== 'undefined') {
        highlightedFeature.setStyle(function() {
          return [new ol.style.Style({image: centroidMarker})];
        });
      }
      // reset previously emphasized features
      for (var e = 0; e < emphasizedFeatureIDs.length; e++) {
        var eFeature = regionFeatures[emphasizedFeatureIDs[e]];
        if (eFeature) eFeature.setStyle(function() {
          return [new ol.style.Style({image: centroidMarker})];
        });
      }
      emphasizedFeatureIDs = [];

      feature.setStyle(function() {
        return [new ol.style.Style({image: centroidHighlight})];
      });
      highlightedFeature = feature;

      var blurbtext = '<b>Region ' + regionID + '</b>, centered at ' + coordString + '<br>';

      var regionTopics  = feature.get('topics');
      var similarRegions = feature.get('similarRegions');
      blurbtext += '<br><b>Regions with similar topic mixtures:</b><br>';

      for (var r = 0; r < similarRegions.length; r++) {
        var rID    = similarRegions[r]['regionID'];
        var sScore = similarRegions[r]['similarityScore'];
        if (sScore > 0.5 || r > 10) break;

        var relatedFeature = regionFeatures[rID];
        if (!relatedFeature) continue;

        var emphOpacity = sScore < 0.075 ? '0.3' : (sScore < 0.1 ? '0.5' : '0.8');
        relatedFeature.set('emphOpacity', emphOpacity);

        (function(rf, op) {
          rf.setStyle(function() {
            return [new ol.style.Style({
              image: new ol.style.Circle({
                radius: 13,
                fill: new ol.style.Fill({color: 'rgba(255,215,0,' + op + ')'}),
                stroke: new ol.style.Stroke({color: 'rgba(0,0,0,' + op + ')', width: 1})
              }),
              text: new ol.style.Text({
                text: rf.get('regionID'),
                fill: textFill,
                stroke: textStroke
              })
            })];
          });
        })(relatedFeature, emphOpacity);

        emphasizedFeatureIDs.push(rID);
        blurbtext += 'Region ' + rID + ', Hellinger distance: ' + sScore + '<br>';
      }

      blurbtext += '<br><b>Geo-topics around this area:</b>';
      for (var t = 0; t < regionTopics.length; t++) {
        var rtID    = regionTopics[t]['topicID'];
        var rtLabel = topicLabels[rtID];
        blurbtext += '<br><b>' + rtLabel + ' (' + regionTopics[t]['topicPercent'] + '%):</b><br>';
        var twords = topicWords[rtID] || [];
        for (var w = 0; w < Math.min(15, twords.length); w++) {
          blurbtext += twords[w]['word'] + ' (' + twords[w]['wordPercent'] + ')<br>';
        }
      }

      document.getElementById('infopane').innerHTML = blurbtext;

      // bounding box of a 15km circle around the clicked region
      var fc = highlightedFeature.getGeometry().getCoordinates();
      var featureCircle = new ol.geom.Circle(fc, 15000);
      var featureExtent = featureCircle.getExtent();
      var ce = ol.extent.applyTransform(featureExtent, ol.proj.getTransform('EPSG:3857', 'EPSG:4326'));
      // ce = [minLon, minLat, maxLon, maxLat]

      document.getElementById('storyinfo').innerHTML = '<p><b>Counting keywords in the selected region...</b></p>';

      function handleAreaResult(result) {
        document.getElementById('storyinfo').innerHTML =
          '<h3 class="sub-header">Information about the selected region</h3>' +
          '<p><b>Region bounding box:</b><br>Bottom left: ' + ce[1].toFixed(4) + 'N, ' + ce[0].toFixed(4) + 'E' +
          '<br>Top right: ' + ce[3].toFixed(4) + 'N, ' + ce[2].toFixed(4) + 'E</p>' +
          '<p>' + result.raw + '</p><p>' + result.rfipf + '</p>';

        if (!result.points || !result.points.features || result.points.features.length === 0) return;

        var pointsSource = new ol.source.Vector();
        pointsSource.on('addfeature', function(event) {
          var geom   = event.feature.getGeometry();
          var coords = geom.getCoordinates();
          geom.setCoordinates(ol.proj.transform(coords, 'EPSG:4326', 'EPSG:3857'));
          event.feature.set('geometry', geom);
        });
        pointsSource.addFeatures(
          (new ol.format.GeoJSON({extractStyles: false})).readFeatures(result.points)
        );

        var pointsLayer = new ol.layer.Vector({
          source: pointsSource,
          title: 'Story places',
          style: function() {
            return [new ol.style.Style({
              image: new ol.style.Circle({
                radius: 3,
                fill: new ol.style.Fill({color: 'red'}),
                stroke: new ol.style.Stroke({color: 'black', width: 1})
              })
            })];
          }
        });
        map.addLayer(pointsLayer);
        pointsMarkers.push(pointsLayer);
      }

      findKeywordsInBoxLocal(ce[1], ce[0], ce[3], ce[2], 10, handleAreaResult);
    }

    // TrollFinder-style place marker click
    if (typeof stories !== 'undefined') {
      var allStories = stories.split(' ');
      var uniqueStories = [];
      for (var i = 0; i < allStories.length; i++) {
        if ($.inArray(allStories[i], uniqueStories) === -1)
          uniqueStories.push(allStories[i]);
      }
      var uniqueStoriesString = uniqueStories.join('-');
      document.getElementById('storyinfo').innerHTML =
        '<h3 class="sub-header">Story relations for the selected place</h3>' +
        '<p><b>Place coordinates:</b> ' + coordString + '</p>' +
        '<p><b>Story IDs:</b> ' + uniqueStoriesString.replace(/-/g, ', ') + '</p>';
    }
  });

  map.on('pointermove', function(e) {
    var hit = map.hasFeatureAtPixel(map.getEventPixel(e.originalEvent));
    map.getTarget().style.cursor = hit ? 'pointer' : '';
  });

  // ── topic words (load last, in background) ───────────────────────
  var wordsURL = 'geojson/topicwords.json';

  $.getJSON(wordsURL, function(d) {
    for (var j = 0; j < d['topicWords'].length; j++) {
      var tid = d['topicWords'][j]['topicID'];
      topicLabels[tid] = d['topicWords'][j]['topicLabel'];
      topicWords[tid]  = d['topicWords'][j]['words'];
    }
  });

  // Force OL3 to re-read the container dimensions after layout settles
  setTimeout(function() { map.updateSize(); }, 100);
}

function historicalLayer(b) {
  return new ol.layer.Tile({
    title: b.title,
    visible: false,
    extent: ol.proj.transformExtent(b.bounds, 'EPSG:4326', 'EPSG:3857'),
    source: new ol.source.XYZ({
      url: b.xyz,
      maxZoom: b.maxzoom,
      attributions: [new ol.Attribution({html: b.attribution})]
    })
  });
}

// If the self-hosted tiles cannot be reached and a Datafordeleren key is
// present, swap in the WMS source (checked once per set, on first use).
function useFallbackIfNeeded(layer, b) {
  if (layer.get('fallbackChecked')) return;
  layer.set('fallbackChecked', true);
  HISTORICAL_BASEMAPS.choose(b, false, function (useWms) {
    if (!useWms) return;
    layer.setSource(new ol.source.TileWMS({
      url: b.wmsBase,
      params: {'LAYERS': b.wmsLayer, 'FORMAT': 'image/png', 'TRANSPARENT': true, 'VERSION': '1.1.1'},
      attributions: [new ol.Attribution({html: b.attribution})]
    }));
  });
}

function switchBasemap(value) {
  // OpenStreetMap stays underneath the historical sheets.
  var high = value === 'high' || (value === 'ca1900' && prussianLayer);
  highBoardsLayer.setVisible(!!high);
  lowBoardsLayer.setVisible(value === 'low');
  if (prussianLayer) prussianLayer.setVisible(value === 'ca1900');
  if (high) useFallbackIfNeeded(highBoardsLayer, HISTORICAL_BASEMAPS.high);
  if (value === 'low') useFallbackIfNeeded(lowBoardsLayer, HISTORICAL_BASEMAPS.low);
}
