<?php

ini_set("auto_detect_line_endings", true);
header('Access-Control-Allow-Origin: *');

function addToHash($key, $val, &$hash) {
  if (array_key_exists($key, $hash)) {
    $hash[$key][] = $val;
  } else {
    $hash[$key] = array($val);
  }
}

$vectorName = htmlspecialchars($_GET["vectorName"]);
//$vectorName = "ETK_churches";

//$inputFile = fopen("direction_vectors.csv", "r");
$inputFile = fopen("ETKvectors/" . $vectorName . ".csv", "r");

$geoJSON = '{ "type": "FeatureCollection", "features": [';
/*
    { "type": "Feature",
      "geometry": {"type": "Point", "coordinates": [102.0, 0.5]},
      "properties": {"prop0": "value0"}
    },
 */
$lineCount = 0;
while ($data = fgetcsv($inputFile)) {

  if ($data[0] == "Lon1") {
    continue;
  }

  if ($lineCount != 0) {
    $geoJSON .= ', ';
  }

  $geoJSON .=  '{ "type": "Feature", "geometry": {"type": "LineString", "coordinates": [ ';
  $geoJSON .= '[' . $data[0] . ', ' . $data[1] . '], ';
  $geoJSON .= '[' . $data[2] . ', ' . $data[3] . ']';
  $geoJSON .= ' ] }, "properties": {';
  $geoJSON .= '"id": ' . $lineCount . ', ';
//  $geoJSON .= '"id": "' . $data[0] . $data[1] . $data[2] . $data[3] . '", ';
  $geoJSON .= '"frequency": ' . $data[4] . ', ';
  $geoJSON .= '"bearing": ' . $data[5] . ', ';
  $geoJSON .= '"distance": ' . $data[6] . '} }';

/*  $geoJSON .= '"style": {';
  $geoJSON .= '"stroke-width": ' . $data[4] . ', ';
  $geoJSON .= '"fill-opacity": 0.6 ' . '} }';
 */

  $geoJSON .= ', { "type": "Feature", "geometry": {"type": "Point", "coordinates": [' . $data[2] . ', ' . $data[3] . ']}, "properties": {"frequency": ' . $data[4] . ', "bearing": ' . $data[5] . ', "distance": ' . $data[6] . ', "id" : ' . $lineCount . ' } }';
/*
    { "type": "Feature",
      "geometry": {"type": "Point", "coordinates": [102.0, 0.5]},
      "properties": {"prop0": "value0"}
    },
 */
   
  $lineCount++;

}

//$geoJSON .= '], "properties": {"indexName": "' . $indexName . '"}';
$geoJSON .= ']}';

echo $geoJSON;

fclose($inputFile);

return;

?>
