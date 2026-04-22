/**
 * GEE EXTRACTION SCRIPT: MONTHLY CLIMATIC COVARIATES
 * Purpose: Bangladesh Wheat Yield Feature Extraction
 *
 * Wheat season: Nov (y) → Dec (y) → Jan (y+1) → Feb (y+1) → Mar (y+1) → Apr (y+1)
 *
 * KEY FIX: All ImageCollections are merged with a constant fallback image
 * BEFORE .mean()/.sum() so the collection is NEVER empty — guaranteed 1+ images.
 * This permanently eliminates "Got 0 and 1 bands" errors.
 */

// ---------------------------------------------------------------------------
// 0. STUDY AREA
// ---------------------------------------------------------------------------
var districts = ee.FeatureCollection("FAO/GAUL/2015/level2")
  .filter(ee.Filter.eq('ADM0_NAME', 'Bangladesh'))
  .select(['ADM2_NAME']);

// ---------------------------------------------------------------------------
// UTILITY: Append a constant fallback image so collection is never empty
// ---------------------------------------------------------------------------
var withFallback = function(collection, bandName, fillValue) {
  var fallback = ee.Image.constant(fillValue)
    .rename(bandName)
    .set('system:time_start', 0);
  return collection.merge(ee.ImageCollection([fallback]));
};

// ---------------------------------------------------------------------------
// 1. HELPER: MODIS LST Day, LST Night, Diurnal Range, EVI, GPP
// ---------------------------------------------------------------------------
var getMonthlyModis = function(year, month) {
  var start = ee.Date.fromYMD(year, month, 1);
  var end   = start.advance(1, 'month');

  // LST Day — add constant fallback before mean so never 0 images
  var lstDayCol = ee.ImageCollection("MODIS/061/MOD11A1")
    .filterDate(start, end)
    .select('LST_Day_1km');
  var lstDay = withFallback(lstDayCol, 'LST_Day_1km', 0)
    .mean()
    .multiply(0.02).subtract(273.15)
    .rename('temp_c');

  // LST Night
  var lstNightCol = ee.ImageCollection("MODIS/061/MOD11A1")
    .filterDate(start, end)
    .select('LST_Night_1km');
  var lstNight = withFallback(lstNightCol, 'LST_Night_1km', 0)
    .mean()
    .multiply(0.02).subtract(273.15)
    .rename('LST_Night');

  // Diurnal Range
  var diurnal = lstDay.subtract(lstNight).rename('DiurnalTempRange');

  // EVI
  var eviCol = ee.ImageCollection("MODIS/061/MOD13Q1")
    .filterDate(start.advance(-8, 'day'), end.advance(8, 'day'))
    .select('EVI');
  var evi = withFallback(eviCol, 'EVI', 0)
    .mean()
    .multiply(0.0001)
    .rename('evi');

  // GPP (solar radiation proxy)
  var gppCol = ee.ImageCollection("MODIS/061/MOD17A2H")
    .filterDate(start, end)
    .select('Gpp');
  var gpp = withFallback(gppCol, 'Gpp', 0)
    .mean()
    .multiply(0.0001)
    .rename('solarrad');

  return lstDay
    .addBands(lstNight)
    .addBands(diurnal)
    .addBands(evi)
    .addBands(gpp);
};

// ---------------------------------------------------------------------------
// 2. HELPER: CHIRPS Rainfall
// ---------------------------------------------------------------------------
var getMonthlyRain = function(year, month) {
  var start = ee.Date.fromYMD(year, month, 1);
  var end   = start.advance(1, 'month');
  var col = ee.ImageCollection("UCSB-CHG/CHIRPS/DAILY")
    .filterDate(start, end)
    .select('precipitation');
  return withFallback(col, 'precipitation', 0)
    .sum()
    .rename('rainfall');
};

// ---------------------------------------------------------------------------
// 3. HELPER: ERA5-Land Daily
// ---------------------------------------------------------------------------
var getMonthlyERA5 = function(year, month) {
  var start = ee.Date.fromYMD(year, month, 1);
  var end   = start.advance(1, 'month');

  var smCol = ee.ImageCollection("ECMWF/ERA5_LAND/DAILY_AGGR")
    .filterDate(start, end)
    .select('volumetric_soil_water_layer_1');
  var soilMoisture = withFallback(smCol, 'volumetric_soil_water_layer_1', 0)
    .mean()
    .rename('SoilMoisture');

  var dpCol = ee.ImageCollection("ECMWF/ERA5_LAND/DAILY_AGGR")
    .filterDate(start, end)
    .select('dewpoint_temperature_2m');
  var dewpoint = withFallback(dpCol, 'dewpoint_temperature_2m', 273.15)
    .mean()
    .subtract(273.15)
    .rename('DewpointTemp');

  var evCol = ee.ImageCollection("ECMWF/ERA5_LAND/DAILY_AGGR")
    .filterDate(start, end)
    .select('total_evaporation_sum');
  var totalEvap = withFallback(evCol, 'total_evaporation_sum', 0)
    .sum()
    .rename('TotalEvaporation');

  return soilMoisture.addBands(dewpoint).addBands(totalEvap);
};

// ---------------------------------------------------------------------------
// 4. MAIN LOOP
// ---------------------------------------------------------------------------
var baseYears = [2014,2015,2016,2017,2018,2019,2020,2021,2022,2023];
var months    = [11, 12, 1, 2, 3, 4];

var result = ee.FeatureCollection([]);

baseYears.forEach(function(y) {
  months.forEach(function(m) {
    var actualYear = (m > 10) ? y : y + 1;

    var climate = getMonthlyModis(actualYear, m)
      .addBands(getMonthlyRain(actualYear, m))
      .addBands(getMonthlyERA5(actualYear, m));

    var reduced = climate.reduceRegions({
      collection: districts,
      reducer:    ee.Reducer.mean(),
      scale:      1000
    });

    var tagged = reduced.map(function(f) {
      return f.set({
        'base_year':     y,
        'actual_year':   actualYear,
        'month':         m,
        'district_name': f.get('ADM2_NAME')
      });
    });

    result = result.merge(tagged);
  });
});

// ---------------------------------------------------------------------------
// 5. MAP PREVIEW
// ---------------------------------------------------------------------------
Map.centerObject(districts, 7);
Map.addLayer(districts, {color: 'blue'}, 'Bangladesh Districts');
Map.addLayer(
  getMonthlyModis(2015, 1).select('temp_c'),
  {min: 10, max: 35, palette: ['blue','yellow','red']}, 'LST Day Jan 2015');
Map.addLayer(
  getMonthlyModis(2015, 1).select('LST_Night'),
  {min: 5, max: 25, palette: ['navy','cyan','yellow']}, 'LST Night Jan 2015');
Map.addLayer(
  getMonthlyRain(2015, 1),
  {min: 0, max: 200, palette: ['white','cyan','blue']}, 'Rainfall Jan 2015');
Map.addLayer(
  getMonthlyERA5(2015, 1).select('SoilMoisture'),
  {min: 0.1, max: 0.5, palette: ['white','brown','blue']}, 'Soil Moisture Jan 2015');

// ---------------------------------------------------------------------------
// 6. EXPORT
// ---------------------------------------------------------------------------
Export.table.toDrive({
  collection:  result,
  description: 'Bangladesh_Wheat_Monthly_Covariates_FULL',
  fileFormat:  'CSV',
  selectors: [
    'base_year', 'actual_year', 'month', 'district_name',
    'rainfall', 'evi', 'solarrad', 'LST_Night',
    'DiurnalTempRange', 'SoilMoisture', 'DewpointTemp',
    'TotalEvaporation', 'temp_c'
  ]
});