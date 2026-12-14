/* Instant Roof Measure math.
   Pure functions: sample roof, Google Solar buildingInsights normalization,
   waste table, and plan/3D geometry. No network and no secrets. */
(function (root) {
  var M2_TO_FT2 = 10.7639104;
  var M_TO_FT = 3.280839895013;
  var COLORS = ['#2F6FED', '#E85D4C', '#1F9D55', '#E39B12', '#7C5CBF', '#1497A6', '#E07A3D', '#3D7A5A', '#D4537E', '#3B5BDB', '#0CA678', '#C084FC'];
  var WASTE_PCTS = [0, 7, 10, 11, 12, 15];
  var AZ_NAMES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

  function num(v) { var n = +v; return isFinite(n) ? n : 0; }
  function round(n, d) {
    var p = Math.pow(10, d || 0);
    return Math.round((n + Number.EPSILON) * p) / p;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function polyArea(poly) {
    var a = 0, i, j;
    for (i = 0, j = poly.length - 1; i < poly.length; i++) {
      a += (poly[j][0] + poly[i][0]) * (poly[j][1] - poly[i][1]);
      j = i;
    }
    return Math.abs(a) / 2;
  }
  function polyPerim(poly) {
    var p = 0, i, n = poly.length, a, b, dx, dy;
    for (i = 0; i < n; i++) {
      a = poly[i]; b = poly[(i + 1) % n];
      dx = b[0] - a[0]; dy = b[1] - a[1];
      p += Math.sqrt(dx * dx + dy * dy);
    }
    return p;
  }
  function centroid(poly) {
    var a = 0, cx = 0, cy = 0, i, j, c;
    for (i = 0, j = poly.length - 1; i < poly.length; i++) {
      c = poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
      a += c;
      cx += (poly[j][0] + poly[i][0]) * c;
      cy += (poly[j][1] + poly[i][1]) * c;
      j = i;
    }
    a *= 0.5;
    if (!a) {
      var sx = 0, sy = 0;
      poly.forEach(function (p) { sx += p[0]; sy += p[1]; });
      return [sx / poly.length, sy / poly.length];
    }
    return [cx / (6 * a), cy / (6 * a)];
  }
  function slopeFactor(pitch12) {
    var t = num(pitch12) / 12;
    return Math.sqrt(1 + t * t);
  }
  function pitchRise(deg) {
    return Math.tan(num(deg) * Math.PI / 180) * 12;
  }
  function pitchFromDegrees(deg) {
    return Math.round(pitchRise(deg) * 2) / 2;
  }
  function pitchLabel(rise) {
    var r = Math.round(num(rise) * 2) / 2;
    if (!isFinite(r) || r < 0) r = 0;
    return (Math.abs(r - Math.round(r)) < 0.01 ? String(Math.round(r)) : r.toFixed(1)) + '/12';
  }
  function azimuthLabel(deg) {
    var d = ((num(deg) % 360) + 360) % 360;
    return AZ_NAMES[Math.round(d / 45) % 8];
  }
  function azimuthName(deg) {
    var map = { N: 'North', NE: 'Northeast', E: 'East', SE: 'Southeast', S: 'South', SW: 'Southwest', W: 'West', NW: 'Northwest' };
    return map[azimuthLabel(deg)] || 'Slope';
  }

  function toLocal(lat, lon, clat, clon) {
    var mLat = 110540;
    var mLon = 111320 * Math.cos(num(clat) * Math.PI / 180);
    return [(num(lon) - num(clon)) * mLon, (num(lat) - num(clat)) * mLat];
  }

  function heightsFor(facet) {
    var az = num(facet.azimuth) * Math.PI / 180;
    var dx = Math.sin(az), dy = Math.cos(az);
    var maxDown = -Infinity;
    facet.poly.forEach(function (p) {
      var down = p[0] * dx + p[1] * dy;
      if (down > maxDown) maxDown = down;
    });
    var tan = num(facet.pitch) / 12;
    return facet.poly.map(function (p) {
      var up = maxDown - (p[0] * dx + p[1] * dy);
      return num(facet.eaveM) + up * tan;
    });
  }

  function facetModel(raw, index) {
    var poly = raw.poly.map(function (p) { return [num(p[0]), num(p[1])]; });
    var plan = raw.groundM2 > 0 ? raw.groundM2 : polyArea(poly);
    var pitch = num(raw.pitch);
    var sloped = raw.areaM2 > 0 ? raw.areaM2 : plan * slopeFactor(pitch);
    var hs = raw.heights;
    if (!hs) {
      hs = heightsFor({ poly: poly, azimuth: raw.azimuth, pitch: pitch, eaveM: raw.eaveM == null ? 3.05 : raw.eaveM });
    }
    var c = centroid(poly);
    var letter = String.fromCharCode(65 + (index % 26));
    return {
      id: raw.id || letter,
      letter: letter,
      name: raw.name || (azimuthName(raw.azimuth) + ' slope'),
      color: raw.color || COLORS[index % COLORS.length],
      poly: poly,
      heights: hs,
      centroid: c,
      azimuth: ((num(raw.azimuth) % 360) + 360) % 360,
      pitch: pitch,
      pitchDeg: Math.atan(pitch / 12) * 180 / Math.PI,
      pitchLabel: pitchLabel(pitch),
      azimuthLabel: azimuthLabel(raw.azimuth),
      planM2: plan,
      areaM2: sloped,
      sqft: sqftFromM2(sloped),
      groundSqft: sqftFromM2(plan)
    };
  }

  function recommendWaste(facetCount) {
    var n = num(facetCount);
    if (n <= 3) return 7;
    if (n <= 6) return 10;
    if (n <= 10) return 11;
    if (n <= 14) return 12;
    return 15;
  }
  function complexityOf(facets) {
    var pitches = {};
    facets.forEach(function (f) { pitches[f.pitchLabel] = 1; });
    var np = Object.keys(pitches).length;
    if (facets.length >= 9 || np >= 3) return 'High';
    if (facets.length >= 5 || np >= 2) return 'Moderate';
    return 'Low';
  }
  function predominant(facets) {
    var buckets = {};
    facets.forEach(function (f) {
      var k = f.pitchLabel;
      buckets[k] = (buckets[k] || 0) + f.sqft;
    });
    var best = facets[0] ? facets[0].pitchLabel : '0/12', bestA = -1, k;
    for (k in buckets) if (buckets[k] > bestA) { bestA = buckets[k]; best = k; }
    return best;
  }
  function heightRangeFt(facets) {
    var lo = Infinity, hi = -Infinity;
    facets.forEach(function (f) {
      f.heights.forEach(function (h) {
        if (h < lo) lo = h;
        if (h > hi) hi = h;
      });
    });
    if (!isFinite(lo)) return null;
    return { lo: lo * M_TO_FT, hi: hi * M_TO_FT };
  }
  function squaresAt(sqft, wastePct) {
    return (num(sqft) / 100) * (1 + num(wastePct) / 100);
  }
  function sqftFromM2(m2) { return num(m2) * M2_TO_FT2; }
  var DEFAULT_RATES = { good: 475, better: 525, best: 650 };
  var STEEP_ADDER = 0.12;
  var STORY_ADDER = 0.08;
  function roundEnd7(n) {
    n = Math.round(num(n));
    var r = ((n % 10) + 10) % 10;
    if (r === 7) return n;
    var down = r >= 7 ? r - 7 : r + 3;
    var up = r <= 7 ? 7 - r : 17 - r;
    if (up < down || up === down) return n + up;
    return n - down;
  }
  var COMPLEXITY_CHOICES = {
    simple: { id: 'simple', label: 'Simple', hint: '1-2 slopes, gable', waste: 10 },
    medium: { id: 'medium', label: 'Medium', hint: 'Hips, a few valleys', waste: 15 },
    complex: { id: 'complex', label: 'Complex', hint: 'Many valleys, dormers, steep', waste: 20 }
  };
  function complexityQuote(o) {
    o = o || {};
    var choice = COMPLEXITY_CHOICES[o.complexity] || COMPLEXITY_CHOICES.medium;
    var sqft = num(o.sqft);
    var squaresLow = sqft / 100;
    var squaresHigh = squaresAt(sqft, choice.waste);
    var steep = !!o.steep;
    var story = !!o.story;
    var low = ballpark({ squares: squaresHigh, rate: num(o.rateLow), steep: steep, story: story }).total;
    var high = ballpark({ squares: squaresHigh, rate: num(o.rateHigh), steep: steep, story: story }).total;
    if (low > high) { var swap = low; low = high; high = swap; }
    return {
      complexityKey: choice.id,
      label: choice.label,
      hint: choice.hint,
      wastePct: choice.waste,
      squaresLow: squaresLow,
      squaresHigh: squaresHigh,
      ballparkLow: low,
      ballparkHigh: high,
      note: 'Ballpark only - final measurement after signing.'
    };
  }
  function ballpark(o) {
    o = o || {};
    var squares = num(o.squares);
    var rate = num(o.rate);
    var mult = 1 + (o.steep ? STEEP_ADDER : 0) + (o.story ? STORY_ADDER : 0);
    var raw = squares * rate * mult;
    return { squares: squares, rate: rate, mult: mult, raw: raw, total: roundEnd7(raw) };
  }
  function materialTakeoff(o) {
    o = o || {};
    var sq = num(o.totalSquares);
    var eave = num(o.eave), rake = num(o.rake), ridge = num(o.ridge), hip = num(o.hip), valley = num(o.valley);
    var iceLf = valley + (o.iceEaves ? eave : 0);
    function up(n) { return Math.ceil(num(n)); }
    return {
      shingles: up(sq * 3),
      starter: up((eave + rake) / 105),
      hipRidge: up((ridge + hip) / 30),
      underlayment: up(sq / 10),
      iceWater: up(iceLf / 65),
      dripEdge: up(((eave + rake) * 1.05) / 10),
      coilNails: up(sq / 16),
      capNails: up(sq / 20),
      boots: up(o.boots),
      decking: up(o.decking),
      flashing: num(o.flashing)
    };
  }
  function wasteTable(sqft, recommended) {
    return WASTE_PCTS.map(function (pct) {
      var squares = squaresAt(sqft, pct);
      return {
        pct: pct,
        squares: squares,
        bundles: squares * 3,
        recommended: pct === recommended
      };
    });
  }

  function boundsOf(facets, outline) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    function eat(p) {
      if (p[0] < minX) minX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] > maxY) maxY = p[1];
    }
    facets.forEach(function (f) { f.poly.forEach(eat); });
    (outline || []).forEach(eat);
    if (!isFinite(minX)) return { minX: -1, minY: -1, maxX: 1, maxY: 1 };
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY };
  }

  function assemble(opts) {
    var facets = (opts.facets || []).map(facetModel);
    var facetSqft = facets.reduce(function (s, f) { return s + f.sqft; }, 0);
    var facetGround = facets.reduce(function (s, f) { return s + f.groundSqft; }, 0);
    var wholeRoofSqft = opts.areaSqft > 0 ? opts.areaSqft : null;
    var sqft = facetSqft > 0 ? facetSqft : (wholeRoofSqft || 0);
    var ground = opts.groundSqft > 0 ? opts.groundSqft : facetGround;
    var outline = opts.outline || null;
    var perimM = outline && outline.length ? polyPerim(outline) : null;
    var waste = opts.wastePct != null ? opts.wastePct : recommendWaste(facets.length);
    if (WASTE_PCTS.indexOf(waste) < 0) waste = recommendWaste(facets.length);
    var hr = heightRangeFt(facets);
    var pitch = opts.pitchLabel || predominant(facets);
    var squares = squaresAt(sqft, waste);
    return {
      id: opts.id || '',
      address: opts.address || 'Roof',
      lat: opts.lat,
      lon: opts.lon,
      source: opts.source || 'sample',
      measuredAt: opts.measuredAt || new Date().toISOString(),
      confidence: opts.confidence || 'High',
      confidenceNote: opts.confidenceNote || '',
      imageryDate: opts.imageryDate || '',
      imageryQuality: opts.imageryQuality || '',
      stories: opts.stories == null ? null : opts.stories,
      storiesNote: opts.storiesNote || '',
      areaSqft: sqft,
      facetSqft: facetSqft,
      wholeRoofSqft: wholeRoofSqft,
      groundSqft: ground,
      baseSquares: sqft / 100,
      squares: squares,
      pitchLabel: pitch,
      facetCount: facets.length,
      complexity: complexityOf(facets),
      wastePct: waste,
      waste: wasteTable(sqft, waste),
      heightLo: hr ? hr.lo : null,
      heightHi: hr ? hr.hi : null,
      perimeterFt: perimM == null ? (opts.perimeterFt || null) : perimM * M_TO_FT,
      outline: outline,
      facets: facets,
      bounds: boundsOf(facets, outline),
      disclaimer: opts.disclaimer || 'Estimate for planning. Verify pitch, area, and waste on the roof before ordering material.'
    };
  }

  function sampleFacets() {
    var main = 3.05, gar = 2.74, porch = 2.90;
    function rect(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
    return [
      { name: 'North slope, west', azimuth: 0, pitch: 6, eaveM: main, poly: rect(-4.5, 0, 0, 5) },
      { name: 'North slope, east', azimuth: 0, pitch: 6, eaveM: main, poly: rect(0, 0, 4.5, 5) },
      { name: 'South slope, west', azimuth: 180, pitch: 6, eaveM: main, poly: [[-4.5, 0], [0, 0], [0, -5], [-4.5, -5]] },
      { name: 'South slope, east', azimuth: 180, pitch: 6, eaveM: main, poly: [[0, 0], [4.5, 0], [4.5, -5], [0, -5]] },
      { name: 'West hip', azimuth: 270, pitch: 6, eaveM: main, poly: [[-9.5, -5], [-4.5, 0], [-9.5, 5]] },
      { name: 'East hip', azimuth: 90, pitch: 6, eaveM: main, poly: [[9.5, -5], [9.5, 5], [4.5, 0]] },
      { name: 'Garage north', azimuth: 0, pitch: 4, eaveM: gar, poly: rect(9.5, -1.75, 16, 1.5) },
      { name: 'Garage south', azimuth: 180, pitch: 4, eaveM: gar, poly: [[9.5, -1.75], [16, -1.75], [16, -5], [9.5, -5]] },
      { name: 'Front porch', azimuth: 0, pitch: 3, eaveM: porch, poly: rect(-2, 5, 3, 7) },
      { name: 'South bay', azimuth: 180, pitch: 8, eaveM: main, poly: [[-1.2, -5], [1.2, -5], [1.2, -6.4], [-1.2, -6.4]] }
    ];
  }

  function sampleReport() {
    return assemble({
      id: 'sample',
      address: '1842 Brookhaven Dr, Wylie, TX 75098',
      lat: 33.0151,
      lon: -96.5387,
      source: 'sample',
      confidence: 'High',
      confidenceNote: 'Sample roof for preview. Not a measurement of this address.',
      imageryDate: 'Sample model',
      imageryQuality: 'SAMPLE',
      stories: 1,
      storiesNote: 'Set on the sample model.',
      facets: sampleFacets(),
      outline: [
        [-9.5, -5], [-1.2, -5], [-1.2, -6.4], [1.2, -6.4], [1.2, -5],
        [9.5, -5], [16, -5], [16, 1.5], [9.5, 1.5], [9.5, 5],
        [3, 5], [3, 7], [-2, 7], [-2, 5], [-9.5, 5]
      ],
      disclaimer: 'Sample roof so the report, diagrams, and PDF can be previewed before a Google Solar API key is saved. Numbers come from this built-in model, not from Google and not from 1842 Brookhaven Dr.'
    });
  }

  function solarBox(seg, clat, clon) {
    var bb = seg.boundingBox || {};
    var sw = bb.sw || {};
    var ne = bb.ne || {};
    if (sw.latitude == null || ne.latitude == null) {
      var c = seg.center || {};
      if (c.latitude == null) return null;
      var o = toLocal(c.latitude, c.longitude, clat, clon);
      var side = Math.sqrt(Math.max(1, num(seg.stats && seg.stats.groundAreaMeters2) || num(seg.stats && seg.stats.areaMeters2) || 12));
      var h = side / 2;
      return [[o[0] - h, o[1] - h], [o[0] + h, o[1] - h], [o[0] + h, o[1] + h], [o[0] - h, o[1] + h]];
    }
    var a = toLocal(sw.latitude, sw.longitude, clat, clon);
    var b = toLocal(sw.latitude, ne.longitude, clat, clon);
    var c2 = toLocal(ne.latitude, ne.longitude, clat, clon);
    var d = toLocal(ne.latitude, sw.longitude, clat, clon);
    return [a, b, c2, d];
  }

  function solarHeights(poly, seg, clat, clon) {
    var center = seg.center || {};
    var c = center.latitude != null ? toLocal(center.latitude, center.longitude, clat, clon) : centroid(poly);
    var h0 = num(seg.planeHeightAtCenterMeters);
    if (!h0 && seg.planeHeightAtCenterMeters !== 0) h0 = 4;
    var pitchDeg = num(seg.pitchDegrees);
    var az = num(seg.azimuthDegrees) * Math.PI / 180;
    var dx = Math.sin(az), dy = Math.cos(az);
    var tan = Math.tan(pitchDeg * Math.PI / 180);
    return poly.map(function (p) {
      var down = (p[0] - c[0]) * dx + (p[1] - c[1]) * dy;
      return h0 - down * tan;
    });
  }

  function dateText(d) {
    if (!d || !d.year) return '';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[(d.month || 1) - 1] + ' ' + (d.day || 1) + ', ' + d.year;
  }
  function qualityConfidence(q) {
    var s = String(q || '').toUpperCase();
    if (s === 'HIGH') return 'High';
    if (s === 'MEDIUM') return 'Medium';
    if (s === 'LOW' || s === 'BASE') return 'Low';
    return 'Medium';
  }

  function fromSolar(json, meta) {
    meta = meta || {};
    var sp = (json && json.solarPotential) || {};
    var segs = sp.roofSegmentStats || [];
    var center = json.center || {};
    var clat = center.latitude != null ? center.latitude : meta.lat;
    var clon = center.longitude != null ? center.longitude : meta.lon;
    var facets = [];
    segs.forEach(function (seg) {
      var poly = solarBox(seg, clat, clon);
      if (!poly) return;
      facets.push({
        name: azimuthName(seg.azimuthDegrees) + ' facet',
        azimuth: num(seg.azimuthDegrees),
        pitch: pitchFromDegrees(seg.pitchDegrees),
        poly: poly,
        heights: solarHeights(poly, seg, clat, clon),
        areaM2: num(seg.stats && seg.stats.areaMeters2),
        groundM2: num(seg.stats && seg.stats.groundAreaMeters2)
      });
    });
    var whole = sp.wholeRoofStats || {};
    var areaSqft = num(whole.areaMeters2) > 0 ? sqftFromM2(whole.areaMeters2) : 0;
    var groundSqft = num(whole.groundAreaMeters2) > 0 ? sqftFromM2(whole.groundAreaMeters2) : 0;
    if (!facets.length && !(areaSqft > 0)) return null;
    var q = qualityConfidence(json.imageryQuality);
    return assemble({
      address: meta.address || 'Measured roof',
      lat: clat,
      lon: clon,
      source: 'solar',
      confidence: q,
      confidenceNote: 'Google Solar imagery quality: ' + (json.imageryQuality || 'not provided') + '.',
      imageryDate: dateText(json.imageryDate),
      imageryQuality: json.imageryQuality || '',
      stories: null,
      storiesNote: 'Story count is not in the Solar building insights.',
      areaSqft: areaSqft || undefined,
      groundSqft: groundSqft || undefined,
      facets: facets,
      disclaimer: 'Roof area, pitch, and facets are from Google Solar buildingInsights for the nearest building. Segment drawings use each segment’s bounding box. Waste percent is a planning allowance, not a Solar field. Confirm on site before you order.'
    });
  }

  var SOLAR_CAP_MSG = 'Daily roof-measure limit reached, resets tomorrow';
  var SOLAR_CAPS = { insights: 300, layers: 50 };
  var SOLAR_QUOTA_KEY = 'varro_solar_quota_v1';

  function chicagoDay(now) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(now || new Date());
  }
  function readSolarQuota(storage, now) {
    var q = { day: chicagoDay(now), insights: 0, layers: 0 };
    if (!storage || !storage.getItem) return q;
    try {
      var saved = JSON.parse(storage.getItem(SOLAR_QUOTA_KEY) || 'null');
      if (saved && saved.day === q.day) {
        q.insights = Math.max(0, Math.floor(+saved.insights || 0));
        q.layers = Math.max(0, Math.floor(+saved.layers || 0));
      }
    } catch (e) {}
    return q;
  }
  function classifySolarCall(url) {
    var u = String(url || '');
    if (u.indexOf('buildingInsights:findClosest') !== -1) return 'insights';
    if (u.indexOf('dataLayers:get') !== -1) return 'layers';
    return '';
  }
  function takeSolarQuota(storage, kind, now) {
    if (kind !== 'insights' && kind !== 'layers') return { ok: true, message: '' };
    var q = readSolarQuota(storage, now);
    if (q[kind] >= SOLAR_CAPS[kind]) return { ok: false, message: SOLAR_CAP_MSG };
    q[kind] += 1;
    if (storage && storage.setItem) {
      try { storage.setItem(SOLAR_QUOTA_KEY, JSON.stringify(q)); } catch (e) {}
    }
    return { ok: true, message: '' };
  }
  function resolveSolarKey(device, config) {
    var saved = String(device == null ? '' : device).trim();
    if (saved) return saved;
    return String(config == null ? '' : config).trim();
  }

  function fmtFt(n) {
    if (n == null || !isFinite(n)) return '—';
    return Math.round(n).toLocaleString('en-US');
  }
  function fmtNum(n, d) {
    if (n == null || !isFinite(n)) return '—';
    return round(n, d == null ? 1 : d).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  }

  root.RoofMeasureLogic = {
    COLORS: COLORS,
    WASTE_PCTS: WASTE_PCTS,
    M2_TO_FT2: M2_TO_FT2,
    sqftFromM2: sqftFromM2,
    pitchRise: pitchRise,
    DEFAULT_RATES: DEFAULT_RATES,
    STEEP_ADDER: STEEP_ADDER,
    STORY_ADDER: STORY_ADDER,
    roundEnd7: roundEnd7,
    ballpark: ballpark,
    COMPLEXITY_CHOICES: COMPLEXITY_CHOICES,
    complexityQuote: complexityQuote,
    materialTakeoff: materialTakeoff,
    polyArea: polyArea,
    polyPerim: polyPerim,
    slopeFactor: slopeFactor,
    pitchFromDegrees: pitchFromDegrees,
    pitchLabel: pitchLabel,
    azimuthLabel: azimuthLabel,
    recommendWaste: recommendWaste,
    squaresAt: squaresAt,
    wasteTable: wasteTable,
    sampleReport: sampleReport,
    fromSolar: fromSolar,
    assemble: assemble,
    toLocal: toLocal,
    fmtFt: fmtFt,
    fmtNum: fmtNum,
    esc: esc,
    SOLAR_CAP_MSG: SOLAR_CAP_MSG,
    SOLAR_CAPS: SOLAR_CAPS,
    SOLAR_QUOTA_KEY: SOLAR_QUOTA_KEY,
    chicagoDay: chicagoDay,
    readSolarQuota: readSolarQuota,
    classifySolarCall: classifySolarCall,
    takeSolarQuota: takeSolarQuota,
    resolveSolarKey: resolveSolarKey
  };
})(typeof window !== 'undefined' ? window : globalThis);
