/* Node checks for Instant Roof Measure math. Run: node roof-measure-logic.test.js */
var assert = require('assert');
require('./roof-measure-logic.js');
var L = global.RoofMeasureLogic;
assert.ok(L, 'logic attached');

assert.strictEqual(L.pitchFromDegrees(Math.atan(6 / 12) * 180 / Math.PI), 6);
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
assert.ok(Math.abs(L.squaresAt(2152.78, 11) - 23.895858) < 1e-4);
assert.strictEqual(L.slopeFactor(0), 1);

var sample = L.sampleReport();
assert.strictEqual(sample.source, 'sample');
assert.strictEqual(sample.facetCount, 10);
assert.strictEqual(sample.wastePct, 11);
assert.strictEqual(sample.complexity, 'High');
assert.strictEqual(sample.pitchLabel, '6/12');
assert.strictEqual(sample.stories, 1);
assert.ok(sample.areaSqft > 1800 && sample.areaSqft < 4000, 'sample area ' + sample.areaSqft);
assert.ok(sample.perimeterFt > 50);
assert.strictEqual(sample.waste.length, 6);
assert.ok(sample.waste.some(function (row) { return row.pct === 11 && row.recommended; }));
assert.ok(sample.waste.every(function (row) { return row.squares > 0 && isFinite(row.sqft || row.squares); }));
sample.facets.forEach(function (f) {
  assert.ok(f.sqft > 0, f.name);
  assert.ok(f.heights.length === f.poly.length, f.name);
  assert.ok(f.pitchLabel);
  assert.ok(f.azimuthLabel);
});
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
assert.ok(Math.abs(solar.areaSqft - 200 * L.M2_TO_FT2) < 0.01);
assert.strictEqual(solar.stories, null);
assert.strictEqual(solar.wastePct, 11);
assert.ok(solar.facets[0].sqft > 200 && solar.facets[0].sqft < 300);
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

console.log('roof-measure-logic ok', 'sample sqft', Math.round(sample.areaSqft), 'squares', sample.squares.toFixed(1));
