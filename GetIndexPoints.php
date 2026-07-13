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

$indexName = htmlspecialchars($_GET["indexName"]);
//$indexName = "ETK_churches";

$inputFile = fopen("ETKvalues/" . $indexName . "_vals.csv", "r");

$geoJSON = '{ "type": "FeatureCollection", "features": [';
/*
    { "type": "Feature",
      "geometry": {"type": "Point", "coordinates": [102.0, 0.5]},
      "properties": {"prop0": "value0"}
    },
 */
$lineCount = 0;
while ($data = fgetcsv($inputFile)) {

  if ($data[0] == "0") {
    continue;
  }
  if ($data[0] == "freq") {
    continue;
  }

  if ($lineCount != 0) {
    $geoJSON .= ',';
  }

  $geoJSON .=  '{ "type": "Feature", "geometry": {"type": "Point", "coordinates": [';
  $geoJSON .= $data[1] . ', ' . $data[2] . ']}, "properties": {';
  $geoJSON .= '"count": "' . $data[0] . '", ';
  $geoJSON .= '"places": "' . trim($data[3], '"') . '"}}'; 

  $lineCount++;

}

$geoJSON .= '], "properties": {"indexName": "' . $indexName . '"}';
$geoJSON .= '}';

echo $geoJSON;

fclose($inputFile);

return;

?>
