/* node hail-hypothesis.test.js */
var assert = require('assert');
global.window = global;
require('./hail-hypothesis.js');
var H = global.HailHypothesis;

var today = '2026-12-13';
var lookup = {
  days: ['2026-04-27', '2020-01-01'],
  rp: [
    [32.90, -96.70, 1.0, 0, 1, 0],
    [32.92, -96.40, 2.0, 0, 1, 1],
    [32.88, -96.10, 1.5, 0, 1, 2],
    [32.50, -97.20, 1.25, 1, 1, 0]
  ]
};
var rows = H.reportsInWindow(lookup, today);
assert.strictEqual(rows.length, 3);
assert.ok(rows.every(function (r) { return r.date === '2026-04-27'; }));

var ordered = H.orderAlongTrack(rows);
var ends = [ordered[0].lon, ordered[ordered.length - 1].lon].sort(function (a, b) { return a - b; });
assert.deepStrictEqual(ends, [-96.70, -96.10]);

assert.ok(H.halfWidthMiles(2.75) > H.halfWidthMiles(1));

var paths = H.pathsFromReports(lookup, today);
assert.strictEqual(paths.length, 1);
assert.strictEqual(paths[0].count, 3);
assert.ok(/estimated hail path/.test(paths[0].text));
assert.ok(/Not confirmed damage at this address/.test(paths[0].text));
assert.ok(/Inspect to confirm/.test(paths[0].text));
assert.ok(paths[0].text.indexOf('Apr 27, 2026') >= 0);

var mid = H.cover(32.90, -96.40, paths);
assert.strictEqual(mid.inside, true);
assert.ok(/Not confirmed damage/.test(mid.text));
var far = H.cover(30.1, -99.5, paths);
assert.strictEqual(far.inside, false);

var ring = H.solarRing({
  solarPotential: {
    roofSegmentStats: [{ boundingBox: { sw: { latitude: 32.88, longitude: -96.42 }, ne: { latitude: 32.89, longitude: -96.41 } } }]
  }
});
assert.strictEqual(ring.length, 5);
assert.strictEqual(H.solarRing({ solarPotential: { roofSegmentStats: [{}] } }), null);

console.log('hail-hypothesis: checks passed');
