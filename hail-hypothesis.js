/* Estimated hail-path corridors from confirmed ground reports.
   An estimate only. It is not damage at a roof. */
(function (root) {
  var DISCLAIMER = 'Our hypothesis: estimated hail path based on confirmed reports from {date}. Not confirmed damage at this address. Inspect to confirm.';

  function ymdParts(s) {
    var p = String(s || '').split('-');
    if (p.length < 3) return null;
    var y = +p[0], m = +p[1], d = +p[2];
    if (!y || !m || !d) return null;
    return Date.UTC(y, m - 1, d);
  }
  function daysLeft(storm, today) {
    var a = ymdParts(storm), b = ymdParts(today);
    if (a == null || b == null) return null;
    return Math.round((a + 365 * 86400000 - b) / 86400000);
  }
  function dateLabel(ymd) {
    var p = String(ymd || '').split('-');
    if (p.length < 3) return ymd || '';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0];
  }
  function disclaimer(ymd) {
    return DISCLAIMER.replace('{date}', dateLabel(ymd));
  }
  function expand(lookup) {
    if (!lookup) return [];
    if (lookup.reps) return lookup.reps;
    var days = lookup.days || (lookup.mi && lookup.mi.days) || [];
    return (lookup.rp || []).map(function (r) {
      var day = typeof r[3] === 'number' ? days[r[3]] : r[3];
      return [r[0], r[1], r[2], day, r[4], r[5]];
    });
  }
  function reportsInWindow(lookup, today) {
    return expand(lookup).filter(function (r) {
      var left = daysLeft(r[3], today);
      return left != null && left >= 0 && left <= 365 && r[2] > 0 && isFinite(r[0]) && isFinite(r[1]);
    }).map(function (r) {
      return { lat: +r[0], lon: +r[1], inches: +r[2], date: r[3] };
    });
  }
  function toXY(lat, lon, lat0) {
    var kx = 69.05 * Math.cos(lat0 * Math.PI / 180);
    return [lon * kx, lat * 69.05];
  }
  function fromXY(x, y, lat0) {
    var kx = 69.05 * Math.cos(lat0 * Math.PI / 180);
    return [y / 69.05, x / kx];
  }
  function orderAlongTrack(points) {
    if (!points || points.length < 2) return (points || []).slice();
    var lat0 = points[0].lat;
    var xy = points.map(function (p) { return toXY(p.lat, p.lon, lat0); });
    var mx = 0, my = 0;
    xy.forEach(function (p) { mx += p[0]; my += p[1]; });
    mx /= xy.length; my /= xy.length;
    var xx = 0, yy = 0, xyv = 0;
    xy.forEach(function (p) {
      var dx = p[0] - mx, dy = p[1] - my;
      xx += dx * dx; yy += dy * dy; xyv += dx * dy;
    });
    var ang = 0.5 * Math.atan2(2 * xyv, xx - yy);
    var ux = Math.cos(ang), uy = Math.sin(ang);
    var scored = points.map(function (p, i) {
      return { p: p, t: (xy[i][0] - mx) * ux + (xy[i][1] - my) * uy };
    });
    scored.sort(function (a, b) { return a.t - b.t; });
    return scored.map(function (s) { return s.p; });
  }
  function halfWidthMiles(inches) {
    var n = +inches;
    if (!isFinite(n) || n < 0) n = 0;
    return 0.35 + n * 0.22;
  }
  function bufferRing(points, miles) {
    if (!points.length) return [];
    var lat0 = points[0].lat;
    var xy = points.map(function (p) { return toXY(p.lat, p.lon, lat0); });
    if (xy.length === 1) {
      var ring = [], steps = 16;
      for (var s = 0; s < steps; s++) {
        var a = (Math.PI * 2 * s) / steps;
        ring.push(fromXY(xy[0][0] + Math.cos(a) * miles, xy[0][1] + Math.sin(a) * miles, lat0));
      }
      ring.push(ring[0]);
      return ring;
    }
    var normals = [];
    for (var i = 0; i < xy.length; i++) {
      var a = xy[Math.max(0, i - 1)], b = xy[Math.min(xy.length - 1, i + 1)];
      var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
      normals.push([-dy / len, dx / len]);
    }
    var left = [], right = [];
    for (var j = 0; j < xy.length; j++) {
      left.push(fromXY(xy[j][0] + normals[j][0] * miles, xy[j][1] + normals[j][1] * miles, lat0));
      right.push(fromXY(xy[j][0] - normals[j][0] * miles, xy[j][1] - normals[j][1] * miles, lat0));
    }
    return left.concat(right.reverse());
  }
  function ringHas(lat, lon, ring) {
    if (!ring || ring.length < 3) return false;
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var yi = ring[i][0], xi = ring[i][1], yj = ring[j][0], xj = ring[j][1];
      if ((yi > lat) !== (yj > lat)) {
        var x = (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi;
        if (lon < x) inside = !inside;
      }
    }
    return inside;
  }
  function pathsFromReports(lookup, today) {
    var groups = {};
    reportsInWindow(lookup, today).forEach(function (r) {
      (groups[r.date] = groups[r.date] || []).push(r);
    });
    var paths = Object.keys(groups).map(function (date) {
      var ordered = orderAlongTrack(groups[date]);
      var maxIn = 0;
      ordered.forEach(function (p) { if (p.inches > maxIn) maxIn = p.inches; });
      var half = halfWidthMiles(maxIn);
      return {
        date: date,
        label: dateLabel(date),
        count: ordered.length,
        maxInches: maxIn,
        halfMiles: half,
        points: ordered,
        inner: bufferRing(ordered, half),
        mid: bufferRing(ordered, half * 1.7),
        outer: bufferRing(ordered, half * 2.6),
        text: disclaimer(date)
      };
    });
    paths.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    return paths;
  }
  function cover(lat, lon, paths) {
    var hit = null, band = '';
    (paths || []).forEach(function (path) {
      var here = '';
      if (ringHas(lat, lon, path.inner)) here = 'near the reports';
      else if (ringHas(lat, lon, path.mid)) here = 'inside the estimate';
      else if (ringHas(lat, lon, path.outer)) here = 'on the edge of the estimate';
      if (here && !hit) { hit = path; band = here; }
    });
    if (!hit) {
      return { inside: false, text: 'Outside the estimated hail paths drawn from confirmed reports in the last year. That is not a promise the roof was missed. Inspect to confirm.' };
    }
    return { inside: true, date: hit.date, label: hit.label, band: band, inches: hit.maxInches, text: hit.text };
  }
  function solarRing(json) {
    var segs = (((json || {}).solarPotential || {}).roofSegmentStats) || [];
    var s = 90, n = -90, w = 180, e = -180, any = false;
    segs.forEach(function (seg) {
      var bb = seg.boundingBox || {};
      var sw = bb.sw || {}, ne = bb.ne || {};
      if (sw.latitude == null || ne.latitude == null) return;
      any = true;
      s = Math.min(s, sw.latitude, ne.latitude);
      n = Math.max(n, sw.latitude, ne.latitude);
      w = Math.min(w, sw.longitude, ne.longitude);
      e = Math.max(e, sw.longitude, ne.longitude);
    });
    if (!any) return null;
    return [[s, w], [s, e], [n, e], [n, w], [s, w]];
  }

  root.HailHypothesis = {
    DISCLAIMER: DISCLAIMER,
    daysLeft: daysLeft,
    dateLabel: dateLabel,
    disclaimer: disclaimer,
    reportsInWindow: reportsInWindow,
    orderAlongTrack: orderAlongTrack,
    halfWidthMiles: halfWidthMiles,
    pathsFromReports: pathsFromReports,
    cover: cover,
    ringHas: ringHas,
    solarRing: solarRing
  };
})(typeof window !== 'undefined' ? window : global);
