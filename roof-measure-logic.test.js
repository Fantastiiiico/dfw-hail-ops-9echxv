/* Node checks for Instant Roof Measure math. Run: node roof-measure-logic.test.js */
var assert = require('assert');
require('./roof-measure-logic.js');
var L = global.RoofMeasureLogic;
assert.ok(L, 'logic attached');

assert.strictEqual(L.M2_TO_FT2, 10.7639104);
assert.strictEqual(L.sqftFromM2(1), 10.7639104);
assert.strictEqual(L.sqftFromM2(200), 200 * 10.7639104);
assert.ok(Math.abs(L.slopeFactor(6) - Math.sqrt(1 + (6 / 12) * (6 / 12))) < 1e-12);
assert.ok(Math.abs(L.slopeFactor(4) - Math.sqrt(1 + (4 / 12) * (4 / 12))) < 1e-12);
assert.ok(Math.abs(L.pitchRise(Math.atan(6 / 12) * 180 / Math.PI) - 6) < 1e-9);
assert.strictEqual(L.pitchFromDegrees(Math.atan(6 / 12) * 180 / Math.PI), 6);
assert.strictEqual(L.pitchFromDegrees(Math.atan(4 / 12) * 180 / Math.PI), 4);
assert.strictEqual(L.pitchLabel(6), '6/12');
assert.strictEqual(L.pitchLabel(4.5), '4.5/12');
assert.strictEqual(L.azimuthLabel(0), 'N');
assert.strictEqual(L.azimuthLabel(180), 'S');
assert.strictEqual(L.azimuthLabel(90), 'E');
assert.strictEqual(L.recommendWaste(2), 7);
assert.strictEqual(L.recommendWaste(5), 10);
assert.strictEqual(L.recommendWaste(10), 11);
assert.strictEqual(L.recommendWaste(12), 12);
assert.strictEqual(L.recommendWaste(16), 15);
assert.strictEqual(L.slopeFactor(0), 1);
assert.strictEqual(L.squaresAt(1000, 0), 10);
assert.ok(Math.abs(L.squaresAt(2152.78, 0) - 2152.78 / 100) < 1e-9);
assert.ok(Math.abs(L.squaresAt(2152.78, 11) - (2152.78 / 100) * 1.11) < 1e-9);
assert.deepStrictEqual(L.WASTE_PCTS, [0, 7, 10, 11, 12, 15]);

var sample = L.sampleReport();
assert.strictEqual(sample.source, 'sample');
assert.strictEqual(sample.facetCount, 10);
assert.strictEqual(sample.wastePct, 11);
assert.strictEqual(sample.complexity, 'High');
assert.strictEqual(sample.pitchLabel, '6/12');
assert.strictEqual(sample.stories, 1);
assert.ok(sample.areaSqft > 1800 && sample.areaSqft < 4000, 'sample area ' + sample.areaSqft);
assert.ok(sample.perimeterFt > 50);
assert.deepStrictEqual(sample.waste.map(function (row) { return row.pct; }), [0, 7, 10, 11, 12, 15]);
assert.ok(sample.waste.some(function (row) { return row.pct === 11 && row.recommended; }));
sample.waste.forEach(function (row) {
  assert.ok(Math.abs(row.squares - (sample.areaSqft / 100) * (1 + row.pct / 100)) < 1e-9, 'waste ' + row.pct);
});
assert.ok(Math.abs(sample.baseSquares - sample.areaSqft / 100) < 1e-9);
assert.ok(Math.abs(sample.squares - sample.baseSquares * 1.11) < 1e-9);
var facetSum = 0, groundSum = 0;
sample.facets.forEach(function (f) {
  assert.ok(f.sqft > f.groundSqft, f.name + ' sloped area is larger than its footprint');
  assert.ok(Math.abs(f.areaM2 - f.planM2 * L.slopeFactor(f.pitch)) < 1e-9, f.name);
  assert.ok(Math.abs(f.sqft - f.areaM2 * 10.7639104) < 1e-6, f.name);
  assert.ok(Math.abs(f.groundSqft - f.planM2 * 10.7639104) < 1e-6, f.name);
  assert.ok(f.heights.length === f.poly.length, f.name);
  assert.ok(f.pitchLabel);
  assert.ok(f.azimuthLabel);
  facetSum += f.sqft;
  groundSum += f.groundSqft;
});
assert.ok(Math.abs(facetSum - sample.areaSqft) < 1e-6, 'facet surfaces match total roof area');
assert.ok(Math.abs(facetSum - sample.facetSqft) < 1e-6);
assert.ok(Math.abs(sample.facets[0].planM2 - 22.5) < 1e-9);
assert.ok(Math.abs(sample.facets[0].sqft - 22.5 * Math.sqrt(1.25) * 10.7639104) < 1e-6);
assert.ok(sample.groundSqft > 0);
assert.ok(Math.abs(groundSum - sample.groundSqft) < 1e-6);
var sumH = 0;
sample.facets.forEach(function (f) { f.heights.forEach(function (h) { sumH += h; }); });
assert.ok(sumH > 0);

var solar = L.fromSolar({
  imageryQuality: 'HIGH',
  imageryDate: { year: 2024, month: 6, day: 2 },
  center: { latitude: 33.01, longitude: -96.54 },
  solarPotential: {
    wholeRoofStats: { areaMeters2: 200, groundAreaMeters2: 170 },
    roofSegmentStats: [0, 45, 90, 135, 180, 225, 270, 315].map(function (az, i) {
      var lat = 33.01 + (i % 2 ? 0.00012 : -0.00012);
      var lon = -96.54 + (i < 4 ? -0.0001 : 0.0001);
      return {
        pitchDegrees: 26.565,
        azimuthDegrees: az,
        planeHeightAtCenterMeters: 5,
        center: { latitude: lat, longitude: lon },
        boundingBox: {
          sw: { latitude: lat - 0.00008, longitude: lon - 0.0001 },
          ne: { latitude: lat + 0.00008, longitude: lon + 0.0001 }
        },
        stats: { areaMeters2: 25, groundAreaMeters2: 22 }
      };
    })
  }
}, { address: '100 Main St, Wylie, TX', lat: 33.01, lon: -96.54 });

assert.ok(solar);
assert.strictEqual(solar.source, 'solar');
assert.strictEqual(solar.confidence, 'High');
assert.strictEqual(solar.imageryDate, 'Jun 2, 2024');
assert.strictEqual(solar.facetCount, 8);
var solarSum = solar.facets.reduce(function (s, f) { return s + f.sqft; }, 0);
assert.ok(Math.abs(solar.facets[0].sqft - 25 * 10.7639104) < 1e-6);
assert.ok(Math.abs(solar.facets[0].groundSqft - 22 * 10.7639104) < 1e-6);
assert.ok(solar.facets[0].sqft > solar.facets[0].groundSqft);
assert.strictEqual(solar.facets[0].pitchLabel, '6/12');
assert.ok(Math.abs(solarSum - 200 * 10.7639104) < 1e-4);
assert.ok(Math.abs(solar.areaSqft - solarSum) < 1e-6, 'solar facet surfaces match the report total');
assert.ok(Math.abs(solar.wholeRoofSqft - 200 * 10.7639104) < 1e-6);
assert.ok(Math.abs(solar.groundSqft - 170 * 10.7639104) < 1e-6);
assert.ok(Math.abs(solar.baseSquares - solar.areaSqft / 100) < 1e-9);
assert.deepStrictEqual(solar.waste.map(function (row) { return row.pct; }), [0, 7, 10, 11, 12, 15]);
solar.waste.forEach(function (row) {
  assert.ok(Math.abs(row.squares - (solar.areaSqft / 100) * (1 + row.pct / 100)) < 1e-8);
});
assert.strictEqual(solar.stories, null);
assert.strictEqual(solar.wastePct, 11);
assert.strictEqual(L.fromSolar({ solarPotential: {} }, {}), null);

var low = L.fromSolar({
  imageryQuality: 'BASE',
  center: { latitude: 32, longitude: -97 },
  solarPotential: {
    roofSegmentStats: [{
      pitchDegrees: 18.43,
      azimuthDegrees: 180,
      planeHeightAtCenterMeters: 4,
      center: { latitude: 32, longitude: -97 },
      boundingBox: {
        sw: { latitude: 31.9999, longitude: -97.0001 },
        ne: { latitude: 32.0001, longitude: -96.9999 }
      },
      stats: { areaMeters2: 40, groundAreaMeters2: 38 }
    }]
  }
}, { address: 'Base quality' });
assert.strictEqual(low.confidence, 'Low');
assert.strictEqual(low.wastePct, 7);
assert.strictEqual(low.pitchLabel, '4/12');

assert.strictEqual(L.DEFAULT_RATES.good, 475);
assert.strictEqual(L.DEFAULT_RATES.better, 525);
assert.strictEqual(L.DEFAULT_RATES.best, 650);
assert.strictEqual(L.roundEnd7(12207), 12207);
assert.strictEqual(L.roundEnd7(12208), 12207);
assert.strictEqual(L.roundEnd7(12200), 12197);
assert.strictEqual(L.roundEnd7(12202), 12207);
assert.strictEqual(L.roundEnd7(12203), 12207);
assert.strictEqual(L.roundEnd7(100), 97);
[12207, 97, 107, 4757, 17].forEach(function (n) { assert.strictEqual(L.roundEnd7(n) % 10, 7); });
var plain = L.ballpark({ squares: 10, rate: 475, steep: false, story: false });
assert.strictEqual(plain.raw, 4750);
assert.strictEqual(plain.total % 10, 7);
var steep = L.ballpark({ squares: 10, rate: 475, steep: true, story: true });
assert.ok(Math.abs(steep.raw - 4750 * (1 + L.STEEP_ADDER + L.STORY_ADDER)) < 1e-9);
assert.strictEqual(steep.total % 10, 7);
var order = L.materialTakeoff({
  totalSquares: 25.5, eave: 100, rake: 80, ridge: 40, hip: 20, valley: 30,
  flashing: 12, boots: 3.2, decking: 4.1, iceEaves: false
});
assert.strictEqual(order.shingles, Math.ceil(25.5 * 3));
assert.strictEqual(order.starter, Math.ceil((100 + 80) / 105));
assert.strictEqual(order.hipRidge, Math.ceil((40 + 20) / 30));
assert.strictEqual(order.underlayment, Math.ceil(25.5 / 10));
assert.strictEqual(order.iceWater, Math.ceil(30 / 65));
assert.strictEqual(order.dripEdge, Math.ceil(((100 + 80) * 1.05) / 10));
assert.strictEqual(order.coilNails, Math.ceil(25.5 / 16));
assert.strictEqual(order.capNails, Math.ceil(25.5 / 20));
assert.strictEqual(order.boots, 4);
assert.strictEqual(order.decking, 5);
var iced = L.materialTakeoff({ totalSquares: 25.5, eave: 100, rake: 0, ridge: 0, hip: 0, valley: 30, iceEaves: true });
assert.strictEqual(iced.iceWater, Math.ceil((30 + 100) / 65));
assert.strictEqual(L.materialTakeoff({ totalSquares: 0, eave: 0, rake: 0, ridge: 0, hip: 0, valley: 0 }).shingles, 0);

var simple = L.complexityQuote({ complexity: 'simple', sqft: 1000, rateLow: 400, rateHigh: 600 });
var medium = L.complexityQuote({ complexity: 'medium', sqft: 1000, rateLow: 400, rateHigh: 600 });
var complex = L.complexityQuote({ complexity: 'complex', sqft: 1000, rateLow: 400, rateHigh: 600 });
assert.strictEqual(simple.wastePct, 10);
assert.strictEqual(medium.wastePct, 15);
assert.strictEqual(complex.wastePct, 20);
assert.strictEqual(simple.complexityKey, 'simple');
assert.ok(simple.squaresHigh > simple.squaresLow);
assert.ok(simple.ballparkHigh > simple.ballparkLow);
assert.ok(complex.squaresHigh > medium.squaresHigh);
assert.strictEqual(medium.note, 'Ballpark only - final measurement after signing.');
assert.ok(String(medium.ballparkLow).indexOf('–') < 0);

assert.strictEqual(L.resolveSolarKey('  device-key  ', 'config-key'), 'device-key');
assert.strictEqual(L.resolveSolarKey('', ' config-key '), 'config-key');
assert.strictEqual(L.resolveSolarKey(null, null), '');
assert.strictEqual(L.resolveSolarKey('   ', ''), '');

assert.strictEqual(L.classifySolarCall('https://solar.googleapis.com/v1/buildingInsights:findClosest?key=x'), 'insights');
assert.strictEqual(L.classifySolarCall('https://solar.googleapis.com/v1/dataLayers:get?location.latitude=1'), 'layers');
assert.strictEqual(L.classifySolarCall('https://solar.googleapis.com/v1/geoTiff:get?id=abc'), '');
assert.strictEqual(L.classifySolarCall('https://places.googleapis.com/v1/places:autocomplete'), '');

function memStore() {
  var box = {};
  return {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(box, k) ? box[k] : null; },
    setItem: function (k, v) { box[k] = String(v); }
  };
}
var dayA = new Date('2026-12-13T05:30:00Z');
var dayB = new Date('2026-12-13T06:30:00Z');
assert.strictEqual(L.chicagoDay(dayA), '2026-12-12');
assert.strictEqual(L.chicagoDay(dayB), '2026-12-13');
var store = memStore();
var i;
for (i = 0; i < 300; i++) assert.strictEqual(L.takeSolarQuota(store, 'insights', dayA).ok, true);
assert.deepStrictEqual(L.takeSolarQuota(store, 'insights', dayA), { ok: false, message: L.SOLAR_CAP_MSG });
assert.strictEqual(L.takeSolarQuota(store, 'layers', dayA).ok, true);
assert.strictEqual(L.readSolarQuota(store, dayA).layers, 1);
assert.strictEqual(L.readSolarQuota(store, dayB).insights, 0);
assert.strictEqual(L.takeSolarQuota(store, 'insights', dayB).ok, true);
var layers = memStore();
for (i = 0; i < 50; i++) assert.strictEqual(L.takeSolarQuota(layers, 'layers', dayB).ok, true);
assert.strictEqual(L.takeSolarQuota(layers, 'layers', dayB).ok, false);
assert.strictEqual(L.takeSolarQuota(layers, 'layers', dayB).message, 'Daily roof-measure limit reached, resets tomorrow');
assert.strictEqual(L.takeSolarQuota(layers, 'insights', dayB).ok, true);

console.log('roof-measure-logic ok', 'sample sqft', Math.round(sample.areaSqft), 'squares', sample.squares.toFixed(1));
