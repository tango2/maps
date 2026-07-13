<?php

ini_set("auto_detect_line_endings", true);
header('Access-Control-Allow-Origin: *');

# Connect to the database
$dblink = mysqli_connect("localhost:3306", "dfl", "Dfl#123!");
@mysqli_select_db($dblink, "dfl2db");
mysqli_set_charset($dblink, "UTF8");

function addToHash($key, $val, &$hash) {
  if (array_key_exists($key, $hash)) {
    $hash[$key][] = $val;
  } else {
    $hash[$key] = array($val);
  }
}

$storiesString = htmlspecialchars($_GET["stories"]);
//$vectorName = "ETK_churches";
$storiesArray = explode("-", $storiesString);

$jsonOut = array();
$jsonOut['stories'] = array();

foreach ($storiesArray as $storyID) {

  $storyQuery = "SELECT story_pub_info.pub_info, story_pub_info.story_id, story_pub_info.danish_publication, etk_index_merged.heading_danish FROM story_pub_info, story_to_etk_index_merged, etk_index_merged WHERE story_pub_info.story_id=story_to_etk_index_merged.story_id AND story_to_etk_index_merged.etk_index_id=etk_index_merged.etk_merged_id AND story_pub_info.story_id=" . $storyID;
  $storyResult = mysqli_query($dblink, $storyQuery) or die("Story query failed " . mysqli_error() . "\n");
  $storyRow = mysqli_fetch_assoc($storyResult);

  $danishText = $storyRow['danish_publication'];

  $collectionDetailsArray = array();

  $collectionQuery = "SELECT informants.informant_id AS informant_id, informants.name AS informant_name, IFNULL(story_to_informant.place_id, 'NULL') as place_collected FROM story_to_informant, informants WHERE story_to_informant.informant_id=informants.informant_id AND story_to_informant.story_id=" . $storyID;
  $collectionResult = mysqli_query($dblink, $collectionQuery) or die("Collection query failed " . mysqli_error() . "\n");
  while ($collectionRow = mysqli_fetch_assoc($collectionResult)) {
    $collectionPlaceString = "none";
    if ($collectionRow['place_collected'] != "NULL") {
      $placeQuery = "SELECT name, lon, lat FROM geo_places WHERE place_id=" . $collectionRow['place_collected'];
      $placeResult = mysqli_query($dblink, $placeQuery) or die("Place query failed " . mysqli_error() . "\n");
      if ($placeRow = mysqli_fetch_assoc($placeResult)) {
        $collectionPlaceString = $collectionRow['place_collected'] . ' (' . $placeRow['name'] . ', ' . $placeRow['lat'] . 'N, ' . $placeRow['lon'] . 'E)' ;
      }
    }
    $collectionDetailsArray[] = '<b> Informant:</b> ' . $collectionRow['informant_id'] . ' (' . $collectionRow['informant_name'] . '), <b>collection place:</b> ' . $collectionPlaceString;
  }
  
  $collectionDetails = implode("<br>", $collectionDetailsArray);

  $mentionedDetailsArray = array();

  $mentionedQuery = "SELECT geo_places.place_id, geo_places.name, geo_places.lon, geo_places.lat FROM story_to_place_mentioned, geo_places WHERE story_to_place_mentioned.place_id=geo_places.place_id AND story_to_place_mentioned.story_id=" . $storyID;
  $mentionedResult = mysqli_query($dblink, $mentionedQuery) or die("Mentioned query failed " . mysqli_error() . "\n");
  while ($mentionedRow = mysqli_fetch_assoc($mentionedResult)) {
    $placeName = $mentionedRow['name'];
    $danishText = str_replace($placeName, '<b>'.$placeName.'</b>', $danishText);
    $mentionedDetailsArray[] = '<b>Place mentioned:</b> ' . $mentionedRow['place_id'] . ' (' . $mentionedRow['name'] . ', ' . $mentionedRow['lat'] . 'N, ' . $mentionedRow['lon'] . 'E)';
  }
  
  $mentionedDetails = implode("<br>", $mentionedDetailsArray);

  $storyData = array();

  $storyData['story_id'] = $storyID;
  $storyData['pub_info'] = $storyRow['pub_info'];
  $storyData['etk_index'] = $storyRow['heading_danish'];
  $storyData['danish_publication'] = $danishText;
  $storyData['collection_details'] = $collectionDetails;
  $storyData['places_mentioned'] = $mentionedDetails;
  
  $jsonOut['stories'][] = $storyData;

}

echo json_encode($jsonOut);

return;

?>
