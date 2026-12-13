/* Draws the hail-hypothesis layer on the phone map. Off until Layers turns it on. */
(function () {
  var H = window.HailHypothesis;
  if (!H || window.HailHypothesisMap) return;
  var on = false;
  var lookup = null;
  var swaths = null;
  var paths = [];
  var layer = null;
  var roofLayer = null;
  var builtFor = '';

  function today() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
  }
  function hook(name, slot) {
    var prev = window[name];
    window[name] = function (o) {
      if (typeof prev === 'function') prev(o);
      if (slot === 'lookup') lookup = o;
      if (slot === 'swath') swaths = o;
      builtFor = '';
      if (on) draw();
    };
  }
  hook('HAILLOOKUP', 'lookup');
  hook('HAILSW24', 'swath');

  function ensure() {
    if (!window.L || !window.M) return false;
    if (!layer) layer = L.layerGroup();
    if (!roofLayer) roofLayer = L.layerGroup();
    return true;
  }
  function loadScript(src) {
    return new Promise(function (res) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { res(true); };
      s.onerror = function () { res(false); };
      document.head.appendChild(s);
    });
  }
  function ensureData() {
    var jobs = [];
    if (!lookup) jobs.push(loadScript('dashboard/data/pts/lookup.js'));
    if (!swaths) jobs.push(loadScript('dashboard/data/pts/sw24.js'));
    return Promise.all(jobs);
  }
  function swathGeom(date) {
    var d = swaths && swaths.d;
    if (!d || !d[date]) return null;
    return d[date][1] || null;
  }
  function stylePoly(opacity) {
    return { color: '#1d4ed8', weight: 0, fillColor: '#60a5fa', fillOpacity: opacity, interactive: false };
  }
  function draw() {
    if (!ensure() || !on || !lookup) return;
    var key = today();
    if (builtFor !== key) {
      paths = H.pathsFromReports(lookup, key).slice(0, 12);
      builtFor = key;
    }
    layer.clearLayers();
    paths.forEach(function (path) {
      var mesh = swathGeom(path.date);
      if (mesh) {
        L.geoJSON(mesh, { interactive: false, style: { color: '#93c5fd', weight: 0, fillColor: '#93c5fd', fillOpacity: 0.08 } }).addTo(layer);
      }
      [[path.outer, 0.12], [path.mid, 0.22], [path.inner, 0.38]].forEach(function (pair) {
        if (!pair[0] || pair[0].length < 3) return;
        L.polygon(pair[0], stylePoly(pair[1])).addTo(layer);
      });
      if (path.points.length > 1) {
        L.polyline(path.points.map(function (p) { return [p.lat, p.lon]; }), { color: '#1e3a8a', weight: 2, opacity: 0.55, interactive: false }).addTo(layer);
      }
      var tip = path.points[Math.floor(path.points.length / 2)] || path.points[0];
      if (!tip) return;
      L.circleMarker([tip.lat, tip.lon], {
        radius: 7, color: '#1e3a8a', weight: 1, fillColor: '#bfdbfe', fillOpacity: 0.95
      }).bindPopup('<b>Hail hypothesis</b><br>' + H.disclaimer(path.date).replace(/</g, '') + '<br><span>Largest report that day: ' + path.maxInches + '". ' + path.count + ' confirmed reports. Radar shading, when shown, is the same day’s MESH swath blended under this estimate.</span>').addTo(layer);
    });
    if (!layer._map) layer.addTo(window.M);
    drawRoof();
  }
  function drawRoof() {
    if (!ensure()) return;
    roofLayer.clearLayers();
    var p = window.CurrentProperty && CurrentProperty.get();
    if (!on || !p) { if (roofLayer._map) window.M.removeLayer(roofLayer); return; }
    var cover = H.cover(p.lat, p.lon, paths);
    L.circleMarker([p.lat, p.lon], { radius: 6, color: '#0A2748', weight: 2, fillColor: '#fff', fillOpacity: 1 })
      .bindPopup('<b>' + (p.address || 'This house') + '</b><br>' + cover.text).addTo(roofLayer);
    if (p.roofRing && p.roofRing.length) {
      L.polygon(p.roofRing, { color: '#0A2748', weight: 2, fillColor: '#0A2748', fillOpacity: 0.08 })
        .bindPopup('Roof outline from ' + (p.roofSource || 'saved bounds') + '. Not confirmed hail damage. Inspect to confirm.').addTo(roofLayer);
    }
    if (!roofLayer._map) roofLayer.addTo(window.M);
    if (!p.roofRing) fetchFootprint(p);
  }
  var footprintSeq = 0;
  function fetchFootprint(p) {
    var my = ++footprintSeq;
    var url = 'https://services2.arcgis.com/FiaPA4ga0iQKduv3/ArcGIS/rest/services/USA_Structures_View/FeatureServer/0/query?geometry=' +
      p.lon + ',' + p.lat + '&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&where=OCC_CLS%3D%27Residential%27&outFields=OBJECTID&returnGeometry=true&outSR=4326&f=geojson&resultRecordCount=1';
    fetch(url).then(function (r) { return r.json(); }).then(function (j) {
      if (my !== footprintSeq || !on) return;
      var g = j.features && j.features[0] && j.features[0].geometry;
      var ring = g && g.type === 'Polygon' && g.coordinates && g.coordinates[0];
      if (!ring) return;
      var latlng = ring.map(function (c) { return [c[1], c[0]]; });
      L.polygon(latlng, { color: '#0A2748', weight: 2, dashArray: '4 3', fill: false })
        .bindPopup('Building outline from USA Structures. Not confirmed hail damage. Inspect to confirm.').addTo(roofLayer);
    }).catch(function () {});
  }
  function setOn(flag) {
    on = !!flag;
    if (!ensure()) return;
    if (!on) {
      if (layer) window.M.removeLayer(layer);
      if (roofLayer) window.M.removeLayer(roofLayer);
      return;
    }
    ensureData().then(draw);
  }
  function coverText(lat, lon) {
    if (!paths.length && lookup) paths = H.pathsFromReports(lookup, today()).slice(0, 12);
    if (!paths.length) return 'Turn on Hail hypothesis in Layers for an estimated path. Not confirmed damage.';
    return H.cover(lat, lon, paths).text;
  }
  function boot() {
    if (window.CurrentProperty) CurrentProperty.on(function () { if (on) drawRoof(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.HailHypothesisMap = { setOn: setOn, coverText: coverText, redraw: draw };
})();
