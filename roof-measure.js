/* Instant Roof Measure. Google Solar buildingInsights when a key is saved on this device.
   Sample roof works with no key. Nothing here is committed as a secret. */
(function () {
  if (window.RoofMeasure) return;
  var Lgc = window.RoofMeasureLogic;
  if (!Lgc) return;
  var KEY = 'varro_solar_api_key';
  var HIST = 'varro_roof_history_v1';
  var CACHE = 'varro_roof_cache_v1';
  var MASK = 'name,center,imageryDate,imageryQuality,solarPotential.wholeRoofStats,solarPotential.roofSegmentStats';

  var css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'roof-measure.css?v=20261230t';
  document.head.appendChild(css);

  var root = document.createElement('div');
  root.id = 'rmv';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Instant Roof Measure');
  root.innerHTML = ''
    + '<div class="rm-top no-print"><div class="rm-toprow"><button type="button" class="rm-x" id="rm_close" aria-label="Close">&times;</button><b>Instant Roof Measure</b><button type="button" class="rm-x" id="rm_gear" aria-label="Solar API key">&#9881;</button></div>'
    + '<div class="rm-tabs" role="tablist"><button type="button" id="rm_tab_m" class="on" data-screen="home">Measure</button><button type="button" id="rm_tab_h" data-screen="hist">History</button></div></div>'
    + '<div class="rm-body"><div class="rm-col">'
    + '<section id="rm_home">'
    + '<div class="rm-card"><h2>Measure a roof</h2><p class="rm-sub">Search an address, use your location, or drop the pin. Measure calls Google Solar when a key is available.</p>'
    + '<div class="rm-search"><input id="rm_q" type="search" enterkeyhint="search" placeholder="Street, city, ZIP, or address" autocomplete="off" aria-label="Address"><div class="rm-sugg" id="rm_sugg"></div></div>'
    + '<div id="rm_map" aria-label="Roof location"></div>'
    + '<div class="rm-actions"><button type="button" class="rm-btn ghost" id="rm_loc">Current location</button><button type="button" class="rm-btn go" id="rm_go">Measure</button></div>'
    + '<p class="rm-msg" id="rm_msg"></p></div>'
    + '<button type="button" class="rm-btn navy wide" id="rm_sample">Preview sample roof</button>'
    + '<p class="rm-sub">Sample mode draws a full report, 2D and 3D views, and a proposal PDF with no API key.</p>'
    + '<div class="rm-card" id="rm_keybox"><h3>Google Solar API key</h3><p class="rm-sub" id="rm_keystate"></p>'
    + '<input class="rm-key" id="rm_key" type="password" autocomplete="off" spellcheck="false" placeholder="Paste key. Stored on this device only.">'
    + '<div class="rm-row" style="margin-top:8px"><button type="button" class="rm-btn go" id="rm_keysave">Save key</button><button type="button" class="rm-btn ghost" id="rm_keyclear">Remove</button></div></div>'
    + '</section>'
    + '<section id="rm_hist" hidden></section>'
    + '<section id="rm_report" hidden></section>'
    + '</div></div>'
    + '<div class="rm-modal no-print" id="rm_modal" role="alertdialog" aria-label="Measuring"><div class="rm-dialog"><div class="rm-spin"></div><h3 id="rm_modal_t">Measuring roof</h3><ul class="rm-steps" id="rm_steps"></ul><div class="rm-bar"><i id="rm_bar"></i></div></div></div>';
  document.body.appendChild(root);

  var map, marker, pin = null, seq = 0, cam = { yaw: -0.7, pitch: 1.05, zoom: 18 }, report = null, selected = -1;
  var $ = function (id) { return document.getElementById(id); };

  function deviceKey() { try { return (localStorage.getItem(KEY) || '').trim(); } catch (e) { return ''; } }
  function configKey() {
    var k = window.VARRO_SOLAR_KEY;
    return k == null ? '' : String(k).trim();
  }
  function apiKey() { return Lgc.resolveSolarKey(deviceKey(), configKey()); }
  function setKey(v) {
    try {
      if (v) localStorage.setItem(KEY, v);
      else localStorage.removeItem(KEY);
    } catch (e) {}
    paintKey();
    if (window.__paintSolarKey) window.__paintSolarKey();
  }
  function readJson(k, fallback) {
    try { var v = JSON.parse(localStorage.getItem(k) || ''); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function writeJson(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function history() { var h = readJson(HIST, []); return Array.isArray(h) ? h : []; }
  function say(text, warn) {
    var el = $('rm_msg');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'rm-msg' + (warn ? ' warn' : '');
  }
  function paintKey() {
    var device = !!deviceKey();
    var on = !!apiKey();
    var none = 'Add a Google Solar key in Settings to ballpark real roofs. The sample roof still works.';
    var t = device
      ? 'A key is saved on this device only. It is sent only to Google from this browser.'
      : (on ? 'This site has a Solar key. A key saved here overrides it on this phone.' : none);
    var a = $('rm_keystate'); if (a) a.textContent = t;
    var b = $('solar_key_state'); if (b) b.textContent = device ? 'Key saved on this device only.' : (on ? 'Using the site Solar key. Save one here to override it on this phone.' : none);
  }
  window.__paintSolarKey = paintKey;

  function showScreen(name) {
    $('rm_home').hidden = name !== 'home';
    $('rm_hist').hidden = name !== 'hist';
    $('rm_report').hidden = name !== 'report';
    $('rm_tab_m').classList.toggle('on', name === 'home' || name === 'report');
    $('rm_tab_h').classList.toggle('on', name === 'hist');
    if (name === 'hist') renderHistory();
    if (name === 'home' && map) setTimeout(function () { map.invalidateSize(); }, 60);
    if (name === 'report') requestAnimationFrame(function () { requestAnimationFrame(function () { draw2d(); draw3d(); }); });
  }

  function open(lat, lon, label) {
    root.classList.add('on');
    document.body.style.overflow = 'hidden';
    paintKey();
    showScreen('home');
    ensureMap();
    if (lat == null && window.CurrentProperty) {
      var here = CurrentProperty.get();
      if (here && here.lat != null) { lat = here.lat; lon = here.lon; label = here.address || label; }
    }
    if (lat != null && lon != null) setPin(lat, lon, label || 'Selected pin', false);
    else if (!pin) setPin(33.015, -96.539, 'Wylie, TX', false);
    if (!apiKey()) say('Add a Google Solar key in Settings to ballpark real roofs. The sample roof still works.', false);
  }
  function close() {
    root.classList.remove('on');
    document.body.style.overflow = '';
    var fs = $('rm_stage'); if (fs) fs.classList.remove('fs');
    root.style.zIndex = '';
    if (window.FVmark) window.FVmark('map');
  }

  function ensureMap() {
    if (map || !window.L) return;
    map = L.map('rm_map', { zoomControl: false, attributionControl: true, tap: true }).setView([33.015, -96.539], 18);
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 20, maxNativeZoom: 19, attribution: 'Imagery &copy; Esri'
    }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    map.on('click', function (e) { setPin(e.latlng.lat, e.latlng.lng, 'Dropped pin', true); });
    setTimeout(function () { map.invalidateSize(); if (pin) map.setView([pin.lat, pin.lon], 18); }, 80);
  }
  function setPin(lat, lon, label, reverse) {
    pin = { lat: lat, lon: lon, label: label || 'Pin' };
    if ($('rm_q') && label && label !== 'Dropped pin') $('rm_q').value = label;
    if (!map) return;
    if (!marker) {
      marker = L.marker([lat, lon], { icon: L.divIcon({ className: '', html: '<div class="pin"></div>', iconSize: [22, 22], iconAnchor: [11, 22] }) }).addTo(map);
    } else marker.setLatLng([lat, lon]);
    map.setView([lat, lon], Math.max(map.getZoom(), 17));
    if (reverse) reverseLabel(lat, lon);
  }
  function reverseLabel(lat, lon) {
    var my = ++seq;
    fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lon), {
      headers: { Accept: 'application/json' }, referrerPolicy: 'strict-origin-when-cross-origin'
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (my !== seq || !pin) return;
      var name = (j && (j.display_name || '')).split(',').slice(0, 3).join(',').trim();
      if (name) { pin.label = name; if ($('rm_q')) $('rm_q').value = name; }
    }).catch(function () {});
  }

  function hideSugg() { $('rm_sugg').style.display = 'none'; }
  function renderSugg(items) {
    var box = $('rm_sugg');
    box.innerHTML = '';
    if (!items.length) { box.style.display = 'none'; return; }
    items.forEach(function (item) {
      var b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<b>' + Lgc.esc(item.label) + '</b>' + (item.full ? '<small>' + Lgc.esc(item.full) + '</small>' : '');
      b.onmousedown = function (e) { e.preventDefault(); };
      b.onclick = function () { pickItem(item); };
      box.appendChild(b);
    });
    box.style.display = 'block';
  }
  function placesSuggest(q, key) {
    return fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text'
      },
      body: JSON.stringify({
        input: q,
        includedRegionCodes: ['us'],
        locationBias: { circle: { center: { latitude: 33.015, longitude: -96.539 }, radius: 80000 } }
      })
    }).then(function (r) { if (!r.ok) throw new Error('places'); return r.json(); }).then(function (j) {
      return ((j && j.suggestions) || []).map(function (s) {
        var p = s.placePrediction || {};
        var text = (p.text && p.text.text) || '';
        return text ? { label: text, placeId: p.placeId, full: 'Google Places' } : null;
      }).filter(Boolean).slice(0, 5);
    });
  }
  function suggest(q) {
    var jobs = [];
    if (window.AddrSearch && AddrSearch.esriSuggest) jobs.push(AddrSearch.esriSuggest(q).catch(function () { return []; }));
    var key = apiKey();
    if (key) jobs.push(placesSuggest(q, key).catch(function () { return []; }));
    if (!jobs.length && window.AddrSearch && AddrSearch.suggest) jobs.push(AddrSearch.suggest(q).catch(function () { return []; }));
    return Promise.all(jobs).then(function (parts) {
      var out = [], seen = {};
      parts.forEach(function (list) {
        (list || []).forEach(function (item) {
          var k = (item.label || '') + '|' + (item.placeId || item.magicKey || '');
          if (!item.label || seen[k]) return;
          seen[k] = 1;
          out.push(item);
        });
      });
      return out.slice(0, 6);
    });
  }
  function pickItem(item) {
    hideSugg();
    $('rm_q').value = item.label;
    if (item.lat != null) { setPin(item.lat, item.lon, item.label, false); return; }
    say('Finding that address…');
    var key = apiKey();
    var job;
    if (item.placeId && key) {
      job = fetch('https://places.googleapis.com/v1/places/' + encodeURIComponent(item.placeId), {
        headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'location,formattedAddress' }
      }).then(function (r) { if (!r.ok) throw new Error('place'); return r.json(); }).then(function (j) {
        var loc = j.location || {};
        if (loc.latitude == null) throw new Error('place');
        return { lat: loc.latitude, lon: loc.longitude, label: j.formattedAddress || item.label };
      });
    } else if (window.AddrSearch && AddrSearch.esriFind) {
      job = AddrSearch.esriFind(item.label, item.magicKey).then(function (hits) {
        var h = (hits || [])[0];
        if (!h) throw new Error('miss');
        return { lat: h.lat, lon: h.lon, label: h.label || item.label };
      });
    } else job = Promise.reject(new Error('miss'));
    job.then(function (hit) { say(''); setPin(hit.lat, hit.lon, hit.label, false); }).catch(function () {
      if (window.AddrSearch && AddrSearch.searchAll) {
        AddrSearch.searchAll(item.label).then(function (rows) {
          if (rows && rows[0]) { say(''); setPin(rows[0].lat, rows[0].lon, rows[0].label, false); }
          else say('No match for that address.', true);
        }).catch(function () { say('Address lookup did not answer.', true); });
      } else say('Address lookup did not answer.', true);
    });
  }
  function submitQuery() {
    var q = $('rm_q').value.trim();
    hideSugg();
    if (!q) return;
    var m = q.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
    if (m) { setPin(+m[1], +m[2], q, true); return; }
    say('Searching…');
    var job = (window.AddrSearch && AddrSearch.searchAll) ? AddrSearch.searchAll(q) : Promise.resolve([]);
    job.then(function (rows) {
      say('');
      if (!rows || !rows.length) { say('No Texas match. Try a city, ZIP, or street.', true); return; }
      if (rows.length === 1 || rows[0].prec === 'house') setPin(rows[0].lat, rows[0].lon, rows[0].label, false);
      else renderSugg(rows);
    }).catch(function () { say('Address lookup did not answer.', true); });
  }

  var sugT = null;
  $('rm_q').addEventListener('input', function () {
    var q = $('rm_q').value.trim();
    clearTimeout(sugT);
    if (q.length < 3) { hideSugg(); return; }
    sugT = setTimeout(function () { suggest(q).then(renderSugg).catch(function () {}); }, 250);
  });
  $('rm_q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submitQuery(); } });
  $('rm_q').addEventListener('blur', function () { setTimeout(hideSugg, 180); });

  function showModal(steps, idx) {
    $('rm_modal').classList.add('on');
    $('rm_steps').innerHTML = steps.map(function (s, i) {
      return '<li class="' + (i < idx ? 'done' : i === idx ? 'on' : '') + '">' + Lgc.esc(s) + '</li>';
    }).join('');
    $('rm_bar').style.width = Math.round(((idx + 1) / steps.length) * 100) + '%';
  }
  function hideModal() { $('rm_modal').classList.remove('on'); }
  function withProgress(work) {
    var steps = ['Finding the building', 'Reading roof planes', 'Measuring facets', 'Drawing the model'];
    var i = 0;
    showModal(steps, 0);
    var timer = setInterval(function () { if (i < steps.length - 1) { i++; showModal(steps, i); } }, 480);
    var wait = new Promise(function (r) { setTimeout(r, 1500); });
    return Promise.all([Promise.resolve().then(work), wait]).then(function (xs) {
      clearInterval(timer);
      showModal(steps, steps.length - 1);
      $('rm_bar').style.width = '100%';
      return new Promise(function (r) { setTimeout(function () { hideModal(); r(xs[0]); }, 260); });
    }, function (err) { clearInterval(timer); hideModal(); throw err; });
  }

  function cacheGet(lat, lon) {
    var all = readJson(CACHE, {});
    var hit = all[lat.toFixed(4) + ',' + lon.toFixed(4)];
    if (!hit || !hit.report) return null;
    if (Date.now() - hit.t > 14 * 864e5) return null;
    return hit.report;
  }
  function cachePut(lat, lon, rep) {
    var all = readJson(CACHE, {});
    var keys = Object.keys(all);
    if (keys.length > 24) delete all[keys[0]];
    all[lat.toFixed(4) + ',' + lon.toFixed(4)] = { t: Date.now(), report: rep };
    writeJson(CACHE, all);
  }
  function remember(rep) {
    var row = {
      id: Date.now().toString(36),
      at: new Date().toISOString(),
      address: rep.address,
      lat: rep.lat,
      lon: rep.lon,
      source: rep.source,
      areaSqft: rep.areaSqft,
      pitchLabel: rep.pitchLabel,
      facetCount: rep.facetCount,
      confidence: rep.confidence,
      report: rep
    };
    var list = history();
    list.unshift(row);
    if (list.length > 40) list.length = 40;
    if (!writeJson(HIST, list)) say('Measured, but this device could not store history.', true);
    return row;
  }

  function solarError(status, body, key) {
    var msg = '';
    try { msg = (JSON.parse(body).error || {}).message || ''; } catch (e) { msg = ''; }
    if (key) msg = msg.split(key).join('');
    if (status === 404 || /not found/i.test(msg)) return 'Google Solar has no building at this pin. Move the pin onto a house, or preview the sample roof.';
    if (status === 400 || status === 403) return 'Google did not accept this key. Enable the Solar API for it, then save the key again. ' + (msg ? '(' + msg.slice(0, 140) + ')' : '');
    return 'Google Solar did not answer (HTTP ' + status + '). You can still preview the sample roof.';
  }
  function solarFetch(url, opts) {
    var kind = Lgc.classifySolarCall(url);
    if (kind) {
      var gate = Lgc.takeSolarQuota(localStorage, kind);
      if (!gate.ok) {
        var err = new Error(gate.message);
        err.solar = true;
        err.cap = true;
        return Promise.reject(err);
      }
    }
    return fetch(url, opts);
  }
  function fetchSolar(lat, lon, key, mask) {
    var url = 'https://solar.googleapis.com/v1/buildingInsights:findClosest?location.latitude='
      + encodeURIComponent(lat) + '&location.longitude=' + encodeURIComponent(lon)
      + '&requiredQuality=LOW&key=' + encodeURIComponent(key);
    var headers = { Accept: 'application/json' };
    if (mask) headers['X-Goog-FieldMask'] = mask;
    return solarFetch(url, { headers: headers }).then(function (r) {
      return r.text().then(function (text) {
        if (r.ok) return JSON.parse(text);
        if (mask && r.status === 400) return fetchSolar(lat, lon, key, '');
        var err = new Error(solarError(r.status, text, key));
        err.solar = true;
        throw err;
      });
    });
  }
  function measurePin() {
    if (!pin) { say('Search an address or drop a pin first.', true); return; }
    var key = apiKey();
    if (!key) { say('Add a Google Solar key in Settings to ballpark real roofs. The sample roof still works.', true); $('rm_key').focus(); return; }
    var cached = cacheGet(pin.lat, pin.lon);
    if (!cached && Lgc.readSolarQuota(localStorage).insights >= Lgc.SOLAR_CAPS.insights) {
      say(Lgc.SOLAR_CAP_MSG, true);
      return;
    }
    say('');
    withProgress(function () {
      if (cached) return cached;
      return fetchSolar(pin.lat, pin.lon, key, MASK).then(function (json) {
        if (window.HailHypothesis && window.CurrentProperty) {
          var ring = HailHypothesis.solarRing(json);
          if (ring) CurrentProperty.set({ lat: pin.lat, lon: pin.lon, address: pin.label || '', roofRing: ring, roofSource: 'Google Solar building bounds' });
        }
        var rep = Lgc.fromSolar(json, { address: pin.label, lat: pin.lat, lon: pin.lon });
        if (!rep) throw new Error('Solar returned no roof segments for this building.');
        rep.address = pin.label || rep.address;
        cachePut(pin.lat, pin.lon, rep);
        return rep;
      });
    }).then(function (rep) {
      rep.measuredAt = new Date().toISOString();
      remember(rep);
      showReport(rep);
    }).catch(function (err) { say(err && err.message ? err.message : 'Measure failed.', true); });
  }
  function measureSample() {
    say('');
    withProgress(function () { return Lgc.sampleReport(); }).then(function (rep) {
      rep.measuredAt = new Date().toISOString();
      remember(rep);
      showReport(rep);
    });
  }

  function tile(label, value, note, conf) {
    return '<div class="rm-tile"><span>' + Lgc.esc(label) + '</span><b>' + value + '</b>'
      + (note ? '<em class="' + Lgc.esc(conf || '') + '">' + Lgc.esc(note) + '</em>' : '') + '</div>';
  }
  var RATE_KEY = 'varro_shingle_rates_v1';
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function pitchNum(label) {
    var m = String(label || '').match(/(\d+(?:\.\d+)?)\s*\/\s*12/);
    return m ? +m[1] : 0;
  }
  function loadRates() {
    var d = { good: Lgc.DEFAULT_RATES.good, better: Lgc.DEFAULT_RATES.better, best: Lgc.DEFAULT_RATES.best };
    try {
      var s = JSON.parse(localStorage.getItem(RATE_KEY) || 'null');
      if (s) ['good', 'better', 'best'].forEach(function (k) { if (+s[k] > 0) d[k] = +s[k]; });
    } catch (e) {}
    return d;
  }
  function saveRates() {
    var r = {
      good: +$('rm_rate_good').value,
      better: +($('rm_rate_better') ? $('rm_rate_better').value : 0),
      best: +$('rm_rate_best').value
    };
    try { localStorage.setItem(RATE_KEY, JSON.stringify(r)); } catch (e) {}
    return r;
  }
  function estimateHtml(rep) {
    var rates = loadRates();
    var steep = pitchNum(rep.pitchLabel) >= 8;
    var story = rep.stories >= 2;
    var choices = Lgc.COMPLEXITY_CHOICES;
    var choiceBtns = ['simple', 'medium', 'complex'].map(function (id) {
      var c = choices[id];
      return '<button type="button" data-cx="' + id + '"' + (id === 'medium' ? ' class="on"' : '') + '>' + c.label + '<small>' + c.waste + '% · ' + c.hint + '</small></button>';
    }).join('');
    return '<section class="rm-card" id="rm_calc"><h3>Quick estimate</h3>'
      + '<div class="rm-modes" role="tablist"><button type="button" class="on" data-mode="ball">Ballpark</button><button type="button" data-mode="take">Material Takeoff</button></div>'
      + '<div id="rm_ball"><p class="rm-sub">Pick the roof by eye. Waste is added to the Solar squares. Steep is +' + Math.round(Lgc.STEEP_ADDER * 100) + '% and 2-story is +' + Math.round(Lgc.STORY_ADDER * 100) + '% when checked.</p>'
      + '<div class="rm-complex" role="group" aria-label="Roof complexity">' + choiceBtns + '</div>'
      + '<p class="rm-sub" id="rm_sqline"></p>'
      + '<p class="rm-range" id="rm_range">—</p>'
      + '<div class="rm-togs"><label><input type="checkbox" id="rm_steep"' + (steep ? ' checked' : '') + '> Steep pitch (8/12+)</label>'
      + '<label><input type="checkbox" id="rm_story"' + (story ? ' checked' : '') + '> 2-story</label></div>'
      + '<div class="rm-prices">'
      + priceRow('good', 'Good', 'Low rate', rates.good)
      + priceRow('best', 'Best', 'High rate', rates.best)
      + '</div><p class="rm-sub" id="rm_ballnote">Ballpark only - final measurement after signing.</p></div>'
      + '<div id="rm_take" hidden><p class="rm-sub">For ordering from a verified Roofr or EagleView report. Google Solar gives roof area and pitch. Edge lengths come from that verified report before materials are ordered.</p>'
      + '<div class="rm-grid">'
      + numField('rm_tsq', 'Total squares (w/ waste)', '')
      + numField('rm_eave', 'Eave (LF)', '0')
      + numField('rm_rake', 'Rake (LF)', '0')
      + numField('rm_ridge', 'Ridge (LF)', '0')
      + numField('rm_hip', 'Hip (LF)', '0')
      + numField('rm_valley', 'Valley (LF)', '0')
      + numField('rm_flash', 'Step/wall flashing (LF)', '0')
      + numField('rm_boots', 'Pipe boots / vents (qty)', '0')
      + numField('rm_deck', 'Decking sheets', '0')
      + '</div>'
      + '<label class="rm-togs"><span><input type="checkbox" id="rm_ice"> Ice &amp; water on eaves too</span></label>'
      + '<ul class="rm-order" id="rm_order"></ul>'
      + '<button type="button" class="rm-btn go wide" id="rm_copy">Copy order list</button>'
      + '<p class="rm-sub" id="rm_copy_msg"></p>'
      + '<p class="rm-sub">Order a verified report: <a href="https://roofr.com" target="_blank" rel="noopener">Roofr</a> · <a href="https://www.eagleview.com" target="_blank" rel="noopener">EagleView</a></p>'
      + '</div></section>';
  }
  function priceRow(id, tier, name, rate) {
    return '<div class="rm-price"><div class="tier">' + tier + ' · ' + name + '</div><div style="display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-top:4px">'
      + '<label class="rm-sub">$/sq <input id="rm_rate_' + id + '" type="number" min="0" step="1" inputmode="decimal" value="' + rate + '"></label></div></div>';
  }
  function numField(id, label, val) {
    return '<label>' + label + '<input id="' + id + '" type="number" min="0" step="any" inputmode="decimal" value="' + val + '"></label>';
  }
  function wireEstimate(rep) {
    var takeoffEdited = false;
    var complexity = 'medium';
    function paintBall() {
      var cxOn = $('rm_calc') && $('rm_calc').querySelector('[data-cx].on');
    if (cxOn) complexity = cxOn.getAttribute('data-cx') || complexity;
    var quote = Lgc.complexityQuote({
        complexity: complexity,
        sqft: rep.areaSqft,
        rateLow: +$('rm_rate_good').value,
        rateHigh: +$('rm_rate_best').value,
        steep: $('rm_steep').checked,
        story: $('rm_story').checked
      });
      $('rm_sqline').textContent = Lgc.fmtNum(quote.squaresLow, 1) + '–' + Lgc.fmtNum(quote.squaresHigh, 1) + ' squares · ' + quote.wastePct + '% waste';
      $('rm_range').textContent = money(quote.ballparkLow) + '–' + money(quote.ballparkHigh);
      $('rm_ballnote').textContent = quote.note;
      if (typeof persistEstimate === 'function') persistEstimate();
      if (!takeoffEdited) $('rm_tsq').value = String(Math.round(quote.squaresHigh * 100) / 100);
      saveRates();
      try {
        localStorage.setItem('varro_ballpark_v1', JSON.stringify({
          address: rep.address || '',
          lat: rep.lat, lon: rep.lon,
          complexity_key: quote.complexityKey,
          roof_squares_low: Math.round(quote.squaresLow * 10) / 10,
          roof_squares_high: Math.round(quote.squaresHigh * 10) / 10,
          ballpark_low: quote.ballparkLow,
          ballpark_high: quote.ballparkHigh
        }));
      } catch (e) {}
    }
    function readTake() {
      return Lgc.materialTakeoff({
        totalSquares: +$('rm_tsq').value, eave: +$('rm_eave').value, rake: +$('rm_rake').value,
        ridge: +$('rm_ridge').value, hip: +$('rm_hip').value, valley: +$('rm_valley').value,
        flashing: +$('rm_flash').value, boots: +$('rm_boots').value, decking: +$('rm_deck').value,
        iceEaves: $('rm_ice').checked
      });
    }
    function paintTake() {
      var t = readTake();
      var rows = [
        ['Shingles', t.shingles + ' bundles'],
        ['Starter strip', t.starter + ' bundles'],
        ['Hip & ridge cap', t.hipRidge + ' bundles'],
        ['Synthetic underlayment', t.underlayment + ' rolls'],
        ['Ice & water', t.iceWater + ' rolls'],
        ['Drip edge', t.dripEdge + ' sticks'],
        ['Coil roofing nails', t.coilNails + ' boxes'],
        ['Cap nails', t.capNails + ' boxes'],
        ['Step/wall flashing', Lgc.fmtNum(t.flashing, 0) + ' LF'],
        ['Pipe boots / vents', t.boots],
        ['Decking sheets', t.decking]
      ];
      $('rm_order').innerHTML = rows.map(function (r) { return '<li><span>' + r[0] + '</span><b>' + r[1] + '</b></li>'; }).join('');
    }
    function orderText() {
      var t = readTake();
      return [
        'Varro Restoration material order',
        rep.address,
        'Total squares with waste: ' + ($('rm_tsq').value || '0'),
        'Shingles: ' + t.shingles + ' bundles',
        'Starter strip: ' + t.starter + ' bundles',
        'Hip & ridge cap: ' + t.hipRidge + ' bundles',
        'Synthetic underlayment: ' + t.underlayment + ' rolls',
        'Ice & water: ' + t.iceWater + ' rolls',
        'Drip edge: ' + t.dripEdge + ' sticks (10 ft)',
        'Coil roofing nails: ' + t.coilNails + ' boxes',
        'Cap nails: ' + t.capNails + ' boxes',
        'Step/wall flashing: ' + ($('rm_flash').value || '0') + ' LF',
        'Pipe boots / vents: ' + t.boots,
        'Decking sheets: ' + t.decking,
        'Edge lengths are from a verified report. Google Solar supplies area and pitch only.'
      ].join('\n');
    }
    $('rm_calc').querySelectorAll('[data-mode]').forEach(function (b) {
      b.onclick = function () {
        var mode = b.getAttribute('data-mode');
        $('rm_ball').hidden = mode !== 'ball';
        $('rm_take').hidden = mode !== 'take';
        $('rm_calc').querySelectorAll('[data-mode]').forEach(function (x) { x.classList.toggle('on', x === b); });
      };
    });
    ['rm_steep', 'rm_story', 'rm_rate_good', 'rm_rate_best'].forEach(function (id) {
      $(id).addEventListener('input', paintBall);
      $(id).addEventListener('change', paintBall);
    });
    $('rm_calc').querySelectorAll('[data-cx]').forEach(function (b) {
      b.onclick = function () {
        complexity = b.getAttribute('data-cx');
        $('rm_calc').querySelectorAll('[data-cx]').forEach(function (x) { x.classList.toggle('on', x === b); });
        paintBall();
      };
    });
    ['rm_tsq', 'rm_eave', 'rm_rake', 'rm_ridge', 'rm_hip', 'rm_valley', 'rm_flash', 'rm_boots', 'rm_deck', 'rm_ice'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        if (id === 'rm_tsq') takeoffEdited = true;
        paintTake();
        persistEstimate();
      });
    });
    $('rm_copy').onclick = function () {
      var text = orderText();
      var done = function () { $('rm_copy_msg').textContent = 'Order list copied.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { window.prompt('Copy this order list:', text); });
      else window.prompt('Copy this order list:', text);
    };
    function persistEstimate() {
      var snap = readEstimate();
      if (report) report.estimate = snap;
      var list = history();
      var changed = false;
      list.forEach(function (row) {
        if (row && row.report && report && row.address === report.address && row.lat === report.lat && row.lon === report.lon) {
          row.estimate = snap;
          row.report.estimate = snap;
          changed = true;
        }
      });
      if (changed) writeJson(HIST, list);
    }
    ['rm_tsq', 'rm_eave', 'rm_rake', 'rm_ridge', 'rm_hip', 'rm_valley', 'rm_flash', 'rm_boots', 'rm_deck', 'rm_ice'].forEach(function (id) {
      $(id).addEventListener('change', persistEstimate);
    });
    $('rm_calc').querySelectorAll('[data-mode]').forEach(function (b) {
      b.addEventListener('click', persistEstimate);
    });
    if (report && report.estimate) {
      if (report.estimate.complexity) complexity = report.estimate.complexity;
      if (report.estimate.takeoffInput && report.estimate.takeoffInput.totalSquares) takeoffEdited = true;
      restoreEstimate(report.estimate);
    }
    paintBall();
    paintTake();
    persistEstimate();
  }
  function readEstimate() {
    if (!$('rm_calc')) return report && report.estimate ? report.estimate : null;
    var modeBtn = $('rm_calc').querySelector('[data-mode].on');
    var cxBtn = $('rm_calc').querySelector('[data-cx].on');
    var quote = Lgc.complexityQuote({
      complexity: cxBtn ? cxBtn.getAttribute('data-cx') : 'medium',
      sqft: report ? report.areaSqft : 0,
      rateLow: +$('rm_rate_good').value,
      rateHigh: +$('rm_rate_best').value,
      steep: $('rm_steep').checked,
      story: $('rm_story').checked
    });
    var take = Lgc.materialTakeoff({
      totalSquares: +$('rm_tsq').value, eave: +$('rm_eave').value, rake: +$('rm_rake').value,
      ridge: +$('rm_ridge').value, hip: +$('rm_hip').value, valley: +$('rm_valley').value,
      flashing: +$('rm_flash').value, boots: +$('rm_boots').value, decking: +$('rm_deck').value,
      iceEaves: $('rm_ice').checked
    });
    return {
      mode: modeBtn ? modeBtn.getAttribute('data-mode') : 'ball',
      complexity: quote.complexityKey,
      wastePct: quote.wastePct,
      squaresLow: Math.round(quote.squaresLow * 10) / 10,
      squaresHigh: Math.round(quote.squaresHigh * 100) / 100,
      squares: report ? report.squares : '',
      pitchLabel: report ? report.pitchLabel : '',
      steep: $('rm_steep').checked,
      story: $('rm_story').checked,
      quoteLow: quote.ballparkLow,
      quoteHigh: quote.ballparkHigh,
      takeoff: take,
      takeoffInput: {
        totalSquares: $('rm_tsq').value, eave: $('rm_eave').value, rake: $('rm_rake').value,
        ridge: $('rm_ridge').value, hip: $('rm_hip').value, valley: $('rm_valley').value,
        flashing: $('rm_flash').value, boots: $('rm_boots').value, decking: $('rm_deck').value,
        iceEaves: $('rm_ice').checked
      }
    };
  }
  function restoreEstimate(est) {
    if (!est || !$('rm_calc')) return;
    if (est.complexity) {
      $('rm_calc').querySelectorAll('[data-cx]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-cx') === est.complexity); });
    }
    if ($('rm_steep')) $('rm_steep').checked = !!est.steep;
    if ($('rm_story')) $('rm_story').checked = !!est.story;
    var input = est.takeoffInput || {};
    Object.keys(input).forEach(function (k) {
      var id = { totalSquares: 'rm_tsq', eave: 'rm_eave', rake: 'rm_rake', ridge: 'rm_ridge', hip: 'rm_hip', valley: 'rm_valley', flashing: 'rm_flash', boots: 'rm_boots', decking: 'rm_deck' }[k];
      if (id && $(id) && input[k] != null && input[k] !== '') $(id).value = input[k];
    });
    if ($('rm_ice')) $('rm_ice').checked = !!input.iceEaves;
    if (est.mode) {
      $('rm_ball').hidden = est.mode !== 'ball';
      $('rm_take').hidden = est.mode !== 'take';
      $('rm_calc').querySelectorAll('[data-mode]').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-mode') === est.mode); });
    }
  }
  function showReport(rep) {
    report = rep;
    selected = -1;
    cam = defaultCam(rep);
    var src = rep.source === 'sample' ? '<span class="rm-badge sample">Sample</span>' : '<span class="rm-badge ' + Lgc.esc(rep.confidence) + '">' + Lgc.esc(rep.confidence) + ' confidence</span>';
    var when = '';
    try { when = new Date(rep.measuredAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { when = ''; }
    var height = (rep.heightLo != null && rep.heightHi != null) ? (Lgc.fmtNum(rep.heightLo, 1) + '–' + Lgc.fmtNum(rep.heightHi, 1) + ' ft') : '—';
    var h = '<article class="rm-card"><div class="rm-head"><div><h2>' + Lgc.esc(rep.address) + '</h2><p class="rm-sub">'
      + (rep.imageryDate ? Lgc.esc(rep.imageryDate) + ' · ' : '') + (when || '') + '</p></div>' + src + '</div>'
      + '<p class="rm-sub">' + Lgc.esc(rep.confidenceNote || '') + '</p></article>';
    h += '<div class="rm-metrics">';
    h += tile('Total Roof Area', Lgc.fmtFt(rep.areaSqft) + ' ft²', rep.confidence + ' confidence', rep.confidence);
    h += tile('Recommended Squares', Lgc.fmtNum(rep.squares, 1), rep.wastePct + '% waste included');
    h += tile('Predominant Pitch', Lgc.esc(rep.pitchLabel), 'Largest area');
    h += tile('Facet Count', String(rep.facetCount), rep.complexity + ' complexity');
    h += tile('Roof Height', height, 'Eave to ridge');
    h += tile('Building Footprint', Lgc.fmtFt(rep.groundSqft) + ' ft²', 'Plan area');
    h += tile('Material Waste', rep.wastePct + '%', 'Recommended tier');
    h += tile('Perimeter', rep.perimeterFt ? Lgc.fmtFt(rep.perimeterFt) + ' ft' : '—', rep.perimeterFt ? 'Outline' : 'Not in this result');
    h += tile('Roof Complexity', Lgc.esc(rep.complexity), rep.facetCount + ' facets');
    h += tile('# of Stories', rep.stories == null ? '—' : String(rep.stories), rep.storiesNote || (rep.stories == null ? 'Not in Solar data' : ''));
    h += '</div>';
    h += '<section class="rm-card"><h3>Waste calculation</h3><p class="rm-sub">Squares include the waste percent. One square is 100 sq ft. Bundles assume 3 bundles per square.</p>';
    h += '<table class="rm-waste"><thead><tr><th>Waste</th><th>Squares</th><th>Bundles</th></tr></thead><tbody>';
    rep.waste.forEach(function (row) {
      h += '<tr class="' + (row.recommended ? 'rec' : '') + '"><td>' + row.pct + '%' + (row.recommended ? ' · recommended' : '') + '</td><td>'
        + Lgc.fmtNum(row.squares, 1) + '</td><td>' + Lgc.fmtNum(row.bundles, 0) + '</td></tr>';
    });
    h += '</tbody></table></section>';
    h += estimateHtml(rep);
    var facetSum = rep.facets.reduce(function (s, f) { return s + f.sqft; }, 0);
    var sumNote = 'Facet surfaces add to ' + Lgc.fmtFt(facetSum) + ' sq ft, the total roof area above. Letters on the plan match the list. Areas are sloped surface, not the flat footprint.';
    if (rep.wholeRoofSqft && Math.abs(rep.wholeRoofSqft - facetSum) > 1) {
      sumNote += ' Google’s whole-roof figure is ' + Lgc.fmtFt(rep.wholeRoofSqft) + ' sq ft.';
    }
    h += '<section class="rm-card"><h3>2D roof facets</h3><p class="rm-sub">Plan view, north up. Tap a shape to highlight its card.</p><div class="rm-canvas-wrap"><canvas id="rm_c2" width="640" height="420" aria-label="2D roof facet plan, north up"></canvas></div><p class="rm-sub">' + Lgc.esc(sumNote) + '</p></section>';
    h += '<div class="rm-facets" id="rm_facets"></div>';
    h += '<section class="rm-card" id="rm_stage"><div class="rm-stage-h"><b>3D roof</b><button type="button" class="rm-btn ghost" id="rm_reset">Reset</button><button type="button" class="rm-btn go" id="rm_full">Full screen</button></div>'
      + '<canvas id="rm_c3" width="640" height="420"></canvas><p class="rm-sub">Drag to rotate. Scroll or pinch to zoom.</p></section>';
    h += '<p class="rm-sub">' + Lgc.esc(rep.disclaimer) + '</p>';
    h += '<button type="button" class="rm-btn navy wide no-print" id="rm_pdf">Export PDF</button>';
    h += '<button type="button" class="rm-btn ghost wide no-print" id="rm_again">New measure</button>';
    $('rm_report').innerHTML = h;
    renderFacets();
    showScreen('report');
    wireEstimate(rep);
    $('rm_pdf').onclick = openProposal;
    $('rm_again').onclick = function () { showScreen('home'); };
    $('rm_full').onclick = function () {
      var stage = $('rm_stage');
      stage.classList.toggle('fs');
      root.style.zIndex = stage.classList.contains('fs') ? '4500' : '';
      requestAnimationFrame(draw3d);
    };
    $('rm_reset').onclick = function () { cam = defaultCam(report); draw3d(); };
    wire3d($('rm_c3'));
    $('rm_c2').addEventListener('click', on2dClick);
  }
  function renderFacets() {
    var box = $('rm_facets');
    if (!box || !report) return;
    box.innerHTML = report.facets.map(function (f, i) {
      return '<button type="button" class="rm-facet' + (i === selected ? ' on' : '') + '" data-i="' + i + '"><i class="rm-sw" style="background:' + f.color + '"></i><span><b>'
        + Lgc.esc(f.letter + ' · ' + f.name) + '</b><small>' + Lgc.esc(f.pitchLabel) + ' · ' + Lgc.esc(f.azimuthLabel) + ' ' + Math.round(f.azimuth) + '°</small></span><span class="sq">'
        + Lgc.fmtFt(f.sqft) + ' ft²</span></button>';
    }).join('');
    box.querySelectorAll('[data-i]').forEach(function (b) {
      b.onclick = function () { selected = +b.getAttribute('data-i'); renderFacets(); draw2d(); };
    });
  }

  function fit2d(canvas) {
    var b = report.bounds;
    var pad = 28, w = canvas.width, h = canvas.height;
    var bw = Math.max(0.001, b.maxX - b.minX), bh = Math.max(0.001, b.maxY - b.minY);
    var s = Math.min((w - pad * 2) / bw, (h - pad * 2) / bh);
    return {
      x: function (mx) { return pad + (mx - b.minX) * s; },
      y: function (my) { return h - pad - (my - b.minY) * s; },
      s: s
    };
  }
  function prep(canvas) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.clientWidth || 320;
    var h = Math.max(220, Math.round(w * 0.66));
    if (canvas.parentNode && canvas.parentNode.classList.contains('fs')) h = Math.max(280, canvas.parentNode.clientHeight - 88);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }
  function draw2d() {
    var canvas = $('rm_c2');
    if (!canvas || !report) return;
    var o = prep(canvas), ctx = o.ctx, g = fit2d({ width: o.w, height: o.h });
    ctx.clearRect(0, 0, o.w, o.h);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, o.w, o.h);
    report.facets.forEach(function (f, i) {
      ctx.beginPath();
      f.poly.forEach(function (p, k) { var x = g.x(p[0]), y = g.y(p[1]); if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.closePath();
      ctx.globalAlpha = selected < 0 || selected === i ? 0.92 : 0.35;
      ctx.fillStyle = f.color;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = selected === i ? 3 : 1.5;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      var c = f.centroid;
      var label = f.letter;
      var wide = Math.abs(g.s) > 8;
      ctx.fillStyle = '#fff';
      ctx.font = '700 13px system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, g.x(c[0]), g.y(c[1]) + (wide ? -2 : 4));
      if (wide) {
        ctx.font = '600 10px system-ui,sans-serif';
        ctx.fillText(Math.round(f.sqft) + ' ft²', g.x(c[0]), g.y(c[1]) + 11);
      }
    });
    ctx.fillStyle = '#1c1917';
    ctx.font = '700 12px system-ui,sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('N', 16, 18);
    ctx.font = '600 11px system-ui,sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Plan · north up', o.w - 12, 18);
    ctx.textAlign = 'left';
    ctx.beginPath(); ctx.moveTo(22, 26); ctx.lineTo(22, 48); ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(22, 26); ctx.lineTo(17, 34); ctx.lineTo(27, 34); ctx.closePath(); ctx.fill();
  }
  function on2dClick(e) {
    if (!report) return;
    var canvas = $('rm_c2');
    var rect = canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left) * (canvas.clientWidth / rect.width);
    var y = (e.clientY - rect.top) * ((canvas.height / (window.devicePixelRatio || 1) > 0 ? (canvas.clientHeight || rect.height) : rect.height) / rect.height);
    y = e.clientY - rect.top;
    var g = fit2d({ width: canvas.clientWidth || rect.width, height: canvas.clientHeight || rect.height });
    var mx = null, my = null;
    var b = report.bounds;
    var pad = 28, w = canvas.clientWidth || rect.width, h = canvas.clientHeight || rect.height;
    var bw = Math.max(0.001, b.maxX - b.minX), bh = Math.max(0.001, b.maxY - b.minY);
    var s = Math.min((w - pad * 2) / bw, (h - pad * 2) / bh);
    mx = b.minX + (x - pad) / s;
    my = b.minY + (h - pad - y) / s;
    var hit = -1;
    report.facets.forEach(function (f, i) { if (pointIn(mx, my, f.poly)) hit = i; });
    selected = hit;
    renderFacets();
    draw2d();
    if (hit >= 0) {
      var el = $('rm_facets').querySelector('[data-i="' + hit + '"]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
  function pointIn(x, y, poly) {
    var inside = false, i, j;
    for (i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 1e-9) + xi)) inside = !inside;
    }
    return inside;
  }

  function defaultCam(rep) {
    var b = (rep && rep.bounds) || { minX: 0, maxX: 20, minY: 0, maxY: 12 };
    var span = Math.max(b.maxX - b.minX, b.maxY - b.minY, 1);
    return { yaw: -0.85, pitch: 1.05, zoom: Math.max(14, Math.min(42, 460 / span)) };
  }
  function project(x, y, z, w, h) {
    var cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
    var x1 = x * cy - y * sy, y1 = x * sy + y * cy;
    var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    var y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
    var dist = 42;
    var f = cam.zoom * (dist / (dist + y2 + 8));
    return { x: w / 2 + x1 * f, y: h * 0.56 - z2 * f, depth: y2 };
  }
  function shade(hex, light) {
    var n = parseInt(String(hex).slice(1), 16);
    if (!isFinite(n)) n = 0x888888;
    var f = Math.max(0.35, Math.min(1, 0.42 + 0.7 * light));
    return 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map(function (c) { return Math.round(c * f); }).join(',') + ')';
  }
  function draw3d() {
    var canvas = $('rm_c3');
    if (!canvas || !report) return;
    var o = prep(canvas), ctx = o.ctx, w = o.w, hgt = o.h;
    ctx.clearRect(0, 0, w, hgt);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, hgt);
    var b = report.bounds;
    var cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
    var minH = Infinity;
    report.facets.forEach(function (f) { f.heights.forEach(function (z) { if (z < minH) minH = z; }); });
    if (!isFinite(minH)) minH = 0;
    var faces = report.facets.map(function (f) {
      var pts = f.poly.map(function (p, i) {
        return project(p[0] - cx, p[1] - cy, (f.heights[i] - minH) * 1.85, w, hgt);
      });
      var depth = pts.reduce(function (s, p) { return s + p.depth; }, 0) / pts.length;
      var ax = f.poly[1][0] - f.poly[0][0], ay = f.poly[1][1] - f.poly[0][1], az = f.heights[1] - f.heights[0];
      var bx = f.poly[2] ? f.poly[2][0] - f.poly[0][0] : 0, by = f.poly[2] ? f.poly[2][1] - f.poly[0][1] : 0, bz = f.heights[2] != null ? f.heights[2] - f.heights[0] : 0;
      var nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; }
      var lx = 0.35, ly = -0.25, lz = 0.9, ll = Math.sqrt(lx * lx + ly * ly + lz * lz);
      var light = Math.max(0, (nx * lx + ny * ly + nz * lz) / (len * ll));
      return { pts: pts, depth: depth, color: shade(f.color, light), edge: f.color };
    });
    faces.sort(function (a, b2) { return b2.depth - a.depth; });
    faces.forEach(function (f) {
      ctx.beginPath();
      f.pts.forEach(function (p, i) { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      ctx.closePath();
      ctx.fillStyle = f.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
    });
  }
  function wire3d(canvas) {
    var drag = null, pinch = null;
    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' && canvas._p && canvas._p !== e.pointerId) {
        pinch = { d: Math.hypot(e.clientX - drag.x, e.clientY - drag.y), zoom: cam.zoom };
      }
      drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, id: e.pointerId };
      canvas._p = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      cam.yaw = drag.yaw + (e.clientX - drag.x) * 0.008;
      cam.pitch = Math.max(0.25, Math.min(1.35, drag.pitch + (e.clientY - drag.y) * 0.005));
      if (pinch) {
        var d = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
        cam.zoom = Math.max(8, Math.min(70, pinch.zoom * (d / (pinch.d || 1))));
      }
      draw3d();
    });
    canvas.addEventListener('pointerup', function () { drag = null; pinch = null; });
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      cam.zoom = Math.max(8, Math.min(70, cam.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
      draw3d();
    }, { passive: false });
  }

  function renderHistory() {
    var list = history();
    var el = $('rm_hist');
    if (!list.length) {
      el.innerHTML = '<div class="rm-card rm-empty"><b>No measurements yet</b><p>Measure a roof or preview the sample. History stays on this device.</p></div>';
      return;
    }
    el.innerHTML = list.map(function (row, i) {
      var when = '';
      try { when = new Date(row.at).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) {}
      return '<button type="button" class="hist-item" data-h="' + i + '"><b>' + Lgc.esc(row.address) + '</b><span>'
        + Lgc.esc(when) + ' · ' + Lgc.fmtFt(row.areaSqft) + ' ft² · ' + Lgc.esc(row.pitchLabel) + ' · ' + row.facetCount + ' facets · '
        + (row.source === 'sample' ? 'Sample' : 'Google Solar') + '</span></button>';
    }).join('') + '<button type="button" class="rm-btn ghost wide" id="rm_clearhist">Clear history</button>';
    el.querySelectorAll('[data-h]').forEach(function (b) {
      b.onclick = function () {
        var row = history()[+b.getAttribute('data-h')];
        if (row && row.report) {
          if (row.estimate) row.report.estimate = row.estimate;
          showReport(row.report);
        }
      };
    });
    var clr = $('rm_clearhist');
    if (clr) clr.onclick = function () { writeJson(HIST, []); renderHistory(); };
  }

  function openProposal() {
    if (!report) return;
    if (!window.ProposalEstimate) {
      var btn = $('rm_pdf');
      if (btn) btn.textContent = 'Proposal preview did not load. Refresh and try again.';
      return;
    }
    var here = window.CurrentProperty && CurrentProperty.get();
    var lead = null;
    try {
      var leads = JSON.parse(localStorage.getItem('cvv_leads_v1') || '[]');
      var addr = String(report.address || '').toLowerCase();
      for (var i = 0; i < leads.length; i++) {
        if (leads[i] && String(leads[i].address || '').toLowerCase() === addr) { lead = leads[i]; break; }
      }
    } catch (e) { lead = null; }
    var estimate = readEstimate() || (report && report.estimate) || null;
    if (estimate && report) report.estimate = estimate;
    ProposalEstimate.open({
      report: report,
      estimate: estimate,
      address: report.address || (here && here.address) || '',
      ownerName: (here && here.owner) || '',
      lead: lead || {},
      repName: (function () { try { return localStorage.getItem('cvv_rep') || ''; } catch (e) { return ''; } })()
    });
  }

  $('rm_close').onclick = close;
  $('rm_gear').onclick = function () { $('rm_keybox').scrollIntoView({ behavior: 'smooth' }); $('rm_key').focus(); showScreen('home'); };
  $('rm_tab_m').onclick = function () {
    if (!$('rm_hist').hidden && report) showScreen('report');
    else showScreen($('rm_report').hidden ? 'home' : 'report');
  };
  $('rm_tab_h').onclick = function () { showScreen('hist'); };
  $('rm_loc').onclick = function () {
    if (!navigator.geolocation) { say('Location is not available on this device.', true); return; }
    say('Getting your location…');
    navigator.geolocation.getCurrentPosition(function (p) {
      say('');
      setPin(p.coords.latitude, p.coords.longitude, 'Current location', true);
    }, function () { say('Could not get your location.', true); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  };
  $('rm_go').onclick = measurePin;
  $('rm_sample').onclick = measureSample;
  $('rm_keysave').onclick = function () { setKey($('rm_key').value.trim()); $('rm_key').value = ''; say(deviceKey() ? 'Key saved on this device.' : 'Key removed.'); };
  $('rm_keyclear').onclick = function () { setKey(''); $('rm_key').value = ''; say('Key removed from this device.'); };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && root.classList.contains('on')) {
      var stage = $('rm_stage');
      if (stage && stage.classList.contains('fs')) { stage.classList.remove('fs'); root.style.zIndex = ''; draw3d(); return; }
      close();
    }
  });

  window.RoofMeasure = {
    open: function () { open(); },
    openAt: function (lat, lon, label) { open(lat, lon, label); },
    close: close
  };
})();
