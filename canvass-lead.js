/* Canvass outcome bar, house sheet, undo, new-lead flow, and Needs Intake. */
(function () {
  var K = window.KnockLead;
  if (!K || window.CanvassLead) return;
  var css = document.createElement('style');
  css.textContent = '' +
    '#cv_topchips{display:flex;gap:6px;align-items:center;margin-top:8px;flex-wrap:wrap}' +
    '#cv_topchips .pill{border-radius:999px;background:#fff;border:1px solid #e7e5e4;padding:4px 10px;font-size:12px;font-weight:700;color:#44403c}' +
    '#cv_topchips .pill.live{color:#15803d}#cv_topchips .pill.wait{color:#b45309}' +
    '#cv_resume{min-height:40px;border:0;border-radius:999px;background:#0A2748;color:#fff;font-weight:800;padding:0 14px}' +
    '#cv_retry{border:0;background:transparent;color:#0A2748;font-weight:800;font-size:12px;text-decoration:underline}' +
    '#cv_dock{flex:0 0 auto;background:#F9F9F9;border-top:1px solid #e7e5e4;padding:8px 8px 10px}' +
    '#cv_undo{display:none;align-items:center;gap:8px;background:#fff;border:1px solid #e7e5e4;border-radius:12px;padding:8px 10px;margin-bottom:8px}' +
    '#cv_undo.on{display:flex}#cv_undo b{flex:1;font-size:14px}' +
    '#cv_undo button{min-height:40px;border-radius:10px;border:0;background:#0A2748;color:#fff;font-weight:800;padding:0 12px}' +
    '#cv_undo .ghost{background:#fff;color:#0A2748;border:1px solid #e7e5e4}' +
    '#cv_outs{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
    '#cv_outs button{min-height:64px;border:0;border-radius:14px;color:#fff;font-weight:800;font-size:15px;line-height:1.15;padding:8px}' +
    '#cv_outs button:disabled{opacity:.45}' +
    '#cv_morebtn{grid-column:1 / -1;background:#fff!important;color:#1c1917!important;border:1px solid #e7e5e4!important;min-height:46px!important}' +
    '#cv_moresheet,#cv_reasonsheet{display:none!important}' +
    '#cv_moresheet.on,#cv_reasonsheet.on{display:block!important;position:fixed;left:0;right:0;bottom:calc(var(--nav, 68px) + env(safe-area-inset-bottom));z-index:4700;background:#fff;border-radius:16px 16px 0 0;padding:12px 12px 16px;box-shadow:0 -8px 24px rgba(16,24,40,.16)}' +
    '#cv_moresheet button,#cv_reasonsheet button{display:block;width:100%;min-height:52px;margin-top:8px;border-radius:12px;border:1px solid #e7e5e4;background:#fff;font-weight:800;text-align:left;padding:0 14px}' +
    '#cv_house{position:absolute;left:8px;right:8px;bottom:8px;z-index:960;max-height:74%;overflow:auto;background:#fff;border:1px solid #eee;border-radius:16px;box-shadow:0 8px 24px rgba(16,24,40,.12);padding:12px;display:none}' +
    '#cv_house.on{display:block}' +
    '#cv_house h3{margin:0 0 4px;font-size:18px}' +
    '#cv_house .mu{color:#78716c;font-size:13px}' +
    '#cv_house .opener{background:#F9F9F9;border-radius:12px;padding:10px;margin:8px 0}' +
    '#cv_house .opener b{display:block;margin-bottom:4px}' +
    '#cv_house textarea{width:100%;box-sizing:border-box;min-height:64px;border:1px solid #e7e5e4;border-radius:12px;padding:8px;font:16px inherit}' +
    '#cv_house .go{width:100%;min-height:48px;border:0;border-radius:12px;background:#0A2748;color:#fff;font-weight:800;margin-top:8px}' +
    '#cv_house .ghost{background:#fff;color:#0A2748;border:1px solid #e7e5e4}' +
    '#cv_lead{position:absolute;inset:0;z-index:2100;background:rgba(28,25,23,.45);display:none;align-items:flex-end;justify-content:center;padding:12px 12px calc(var(--nav,68px) + 12px)}' +
    '#cv_lead.on{display:flex}' +
    '#cv_lead .card{background:#fff;border-radius:16px;padding:16px;width:min(440px,100%);box-shadow:0 10px 30px rgba(0,0,0,.18)}' +
    '#cv_lead h3{margin:0 0 8px;font-size:20px}' +
    '#cv_lead .row{display:flex;gap:8px;margin-top:10px}' +
    '#cv_lead .row button{flex:1;min-height:52px;border-radius:12px;border:0;font-weight:800;font-size:16px}' +
    '#cv_lead .yes{background:#15803d;color:#fff}#cv_lead .no{background:#fff;color:#1c1917;border:1px solid #e7e5e4}' +
    '#cv_intake label{display:block;font-size:12px;font-weight:700;margin:8px 0 4px}' +
    '#cv_intake input,#cv_intake textarea,#cv_intake select{width:100%;box-sizing:border-box;min-height:48px;border:1px solid #e7e5e4;border-radius:12px;padding:8px;font:16px inherit;background:#fff}' +
    '.lead-card{background:#fff;border:1px solid #eee;border-radius:16px;padding:12px;margin:0 0 10px}' +
    '.lead-card .tag{display:inline-block;border-radius:999px;padding:2px 8px;font-size:12px;font-weight:800;background:#f5f5f4}' +
    '.cv-dnk{background:#1c1917;color:#fff;border:0;font-weight:800;font-size:11px}';
  document.head.appendChild(css);

  var phase = 'idle';
  var activeKey = null;
  var lastFix = null;
  var gpsOn = false;
  var ownerCache = {};
  var KEY = 'cvv_leads_v1';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fullLead(card) {
    if (!card) return null;
    var id = card.rowId || card.id;
    var boxed = window.LeadOutbox && LeadOutbox.get(id);
    if (boxed) return boxed;
    var live = window.LeadSync && LeadSync.live(id);
    return live || card;
  }
  function syncWord(l) {
    if (window.LeadSync && !LeadSync.configured()) return 'Lead backend not set up';
    if (!l || l.sync === 'synced') return 'saved to Varro';
    return 'waiting to sync';
  }
  function leads() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  function saveLeads(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} paintChips(); }
  function putLead(lead) {
    var card = window.LeadPrivacy ? LeadPrivacy.localCard(lead) : lead;
    if (card.sync !== 'synced' && window.LeadOutbox) LeadOutbox.put(lead);
    if (card.sync === 'synced' && window.LeadOutbox) LeadOutbox.remove(card.rowId);
    var list = leads().filter(function (l) { return l.id !== card.id && l.rowId !== card.rowId; });
    list.unshift(card);
    saveLeads(list);
    return card;
  }
  function leadFor(key) {
    var list = leads();
    for (var i = 0; i < list.length; i++) if (list[i].houseKey === key) return list[i];
    return null;
  }
  function today() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
  }
  function rep() { return localStorage.getItem('cvv_rep') || ''; }
  function repTel() { return localStorage.getItem('cvv_rep_tel') || ''; }

  function paintChips() {
    var g = $('cv_gps'), s = $('cv_sync'), r = $('cv_retry');
    if (g) { g.textContent = gpsOn ? 'GPS live' : 'GPS off'; g.className = 'pill' + (gpsOn ? ' live' : ''); }
    var waiting = leads().some(function (l) { return l && l.sync !== 'synced'; }) || (window.LeadOutbox && LeadOutbox.all().length > 0);
    var label = window.LeadSync ? LeadSync.badgeText() : (waiting ? 'waiting to sync' : 'saved to Varro');
    if (s) { s.textContent = label; s.className = 'pill' + (waiting || label === 'Lead backend not set up' ? ' wait' : ' live'); }
    if (r) r.hidden = !waiting;
  }
  function watchGps() {
    if (!navigator.geolocation || watchGps.started) { paintChips(); return; }
    watchGps.started = true;
    navigator.geolocation.watchPosition(function (p) {
      gpsOn = true;
      lastFix = { lat: +p.coords.latitude.toFixed(6), lon: +p.coords.longitude.toFixed(6), acc: Math.round(p.coords.accuracy) };
      paintChips();
    }, function () { gpsOn = false; paintChips(); }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 12000 });
  }

  function leadAlive(id) { return leads().some(function (l) { return l.id === id; }); }
  function postLead(lead) {
    if (window.LeadSync) {
      return LeadSync.submit(lead).then(function () {
        paintChips();
        return lead;
      });
    }
    putLead(window.LeadPrivacy ? LeadPrivacy.localCard(lead) : lead);
    return Promise.resolve(lead);
  }
  function retryAll() {
    var rows = window.LeadOutbox ? LeadOutbox.all() : [];
    if (!rows.length) rows = leads().filter(function (l) { return l.sync !== 'synced'; });
    rows.forEach(function (l) { postLead(fullLead(l) || l); });
  }

  function install() {
    var cv = $('cvv');
    if (!cv || $('cv_dock')) return;
    var top = cv.querySelector('.wh');
    if (top && !$('cv_topchips')) {
      var row = document.createElement('div');
      row.id = 'cv_topchips';
      row.innerHTML = '<span class="pill" id="cv_gps">GPS off</span><span class="pill" id="cv_sync">All synced</span><button type="button" id="cv_retry" hidden>Retry sync</button><button type="button" id="cv_resume">Resume</button>';
      top.appendChild(row);
    }
    var leave = $('cv_leave');
    var dock = document.createElement('div');
    dock.id = 'cv_dock';
    var outs = K.PRIMARY.map(function (o) {
      return '<button type="button" data-oc="' + o.id + '" style="background:' + o.color + '" disabled>' + esc(o.label) + '</button>';
    }).join('') + '<button type="button" id="cv_morebtn" disabled>More</button>';
    var moreItems = K.MORE.filter(function (o) { return o.id === 'inspection' || o.id === 'dnk'; });
    var more = moreItems.map(function (o) { return '<button type="button" data-oc="' + o.id + '">' + esc(o.label) + '</button>'; }).join('');
    var reasons = K.REASONS.map(function (r) { return '<button type="button" data-why="' + r.id + '">' + esc(r.label) + '</button>'; }).join('');
    dock.innerHTML = '<div id="cv_undo"><b id="cv_undo_t">Saved</b><button type="button" id="cv_undo_btn">Undo</button><button type="button" class="ghost" id="cv_newlead">New lead?</button></div>' +
      '<div id="cv_outs">' + outs + '</div>';
    if (leave) {
      leave.style.position = 'static';
      leave.style.width = 'auto';
      leave.style.minHeight = '44px';
      leave.style.height = '44px';
      leave.style.margin = '0';
      leave.style.boxShadow = 'none';
      leave.style.fontSize = '13px';
      leave.style.padding = '0 8px';
      leave.style.left = 'auto';
      leave.style.right = 'auto';
      leave.style.bottom = 'auto';
      var outsEl = dock.querySelector('#cv_outs');
      if (outsEl) outsEl.appendChild(leave);
    }
    var sheet = document.createElement('div');
    sheet.id = 'cv_moresheet';
    sheet.hidden = true;
    sheet.innerHTML = '<b>More outcomes</b>' + more + '<button type="button" id="cv_more_close">Close</button>';
    var why = document.createElement('div');
    why.id = 'cv_reasonsheet';
    why.hidden = true;
    why.innerHTML = '<b>Why do not knock?</b>' + reasons + '<button type="button" id="cv_why_close">Close</button>';
    cv.appendChild(sheet);
    cv.appendChild(why);
    cv.appendChild(dock);
    function placeDock() {
      requestAnimationFrame(function () {
        var h = dock.getBoundingClientRect().height;
        if (h > 40) document.documentElement.style.setProperty('--cvdock', Math.ceil(h) + 'px');
      });
    }
    placeDock();
    window.addEventListener('resize', placeDock);
    if (window.MutationObserver) new MutationObserver(placeDock).observe(cv, { attributes: true, attributeFilter: ['class'] });
    var mapw = $('cv_mapw');
    if (mapw && !$('cv_house')) {
      var house = document.createElement('div');
      house.id = 'cv_house';
      mapw.appendChild(house);
    }
    if (!$('cv_lead')) {
      var lead = document.createElement('div');
      lead.id = 'cv_lead';
      lead.innerHTML = '<div class="card" id="cv_lead_card"></div>';
      cv.appendChild(lead);
    }
    $('cv_resume').onclick = resume;
    $('cv_retry').onclick = retryAll;
    $('cv_undo_btn').onclick = function () { if (window.CVV && CVV.undo) CVV.undo(); };
    $('cv_newlead').onclick = function () { askLead(); };
    cv.addEventListener('click', function (e) {
      var whyBtn = e.target.closest && e.target.closest('[data-why]');
      if (whyBtn) { closeSheets(); if (window.CVV) CVV._ans('dnk', whyBtn.getAttribute('data-why'), e); return; }
      var oc = e.target.closest && e.target.closest('[data-oc]');
      if (!oc || oc.disabled) return;
      var id = oc.getAttribute('data-oc');
      if (id === 'dnk') { closeSheets(); openSheet('cv_reasonsheet'); return; }
      closeSheets();
      if (window.CVV) CVV._ans(id, null, e);
    });
    function openSheet(id) { var el = $(id); if (!el) return; el.hidden = false; el.classList.add('on'); }
    function closeSheets() {
      ['cv_moresheet', 'cv_reasonsheet'].forEach(function (id) {
        var el = $(id); if (!el) return; el.classList.remove('on'); el.hidden = true;
      });
    }
    $('cv_morebtn').onclick = function (e) {
      if (e) e.stopPropagation();
      if (this.disabled) return;
      var el = $('cv_moresheet');
      if (el && el.classList.contains('on')) closeSheets();
      else { closeSheets(); openSheet('cv_moresheet'); }
    };
    $('cv_more_close').onclick = closeSheets;
    $('cv_why_close').onclick = closeSheets;
    paintChips();
  }

  function setButtons(on) {
    [].forEach.call(document.querySelectorAll('#cv_outs button'), function (b) { b.disabled = !on; });
  }
  function hailFor(h) {
    return K.hailAt(h.lat, h.lon, window.AR || [], today());
  }
  function showHouse(key) {
    install();
    var dockEl = $('cv_dock');
    if (dockEl) {
      var dh = dockEl.getBoundingClientRect().height;
      if (dh > 40) document.documentElement.style.setProperty('--cvdock', Math.ceil(dh) + 'px');
    }
    activeKey = key;
    var h = window.CVV && CVV.house(key);
    var box = $('cv_house');
    if (!h || !box) return;
    setButtons(true);
    var hail = hailFor(h);
    var lead = leadFor(key);
    var hailHtml = hail.available
      ? '<div>Largest hail <b>' + esc(hail.inches) + '</b> · ' + esc(String(hail.daysLeft)) + ' days left</div><div class="mu">' + esc(hail.dateLabel) + (hail.area ? ' · ' + esc(hail.area) : '') + (hail.rank ? ' · knock #' + esc(hail.rank) : '') + '</div>'
      : '<div>Hail history <b>Unavailable</b></div><div class="mu">No knock area inside the 365-day window covers this house.</div>';
    var opener = K.opener({ rep: rep(), hail: hail, yearBuilt: ownerCache[key] && ownerCache[key].year });
    var hyp = (window.HailHypothesisMap && HailHypothesisMap.coverText) ? HailHypothesisMap.coverText(h.lat, h.lon) : '';
    box.innerHTML = '<h3>' + esc(h.addr || 'Finding the address…') + '</h3>' +
      (h.ans === 'dnk' ? '<div class="tag">Do not knock' + (h.dnkReason ? ' · ' + esc(K.reasonLabel(h.dnkReason)) : '') + '</div>' : '') +
      '<div class="facts">' + hailHtml + '</div>' +
      '<div class="facts">Owner <b id="cv_owner">Checking…</b></div>' +
      '<div class="acts"><button type="button" class="ghost go" id="cv_change">Change address</button>' +
      '<button type="button" class="go" id="cv_measure">Measure &amp; Ballpark</button></div>' +
      '<p class="mu" id="cv_hyp">' + esc(hyp) + '</p>' +
      '<details class="opener"><summary>Try this opener</summary><div id="cv_open">' + esc(opener) + '</div></details>' +
      '<button type="button" class="go" id="cv_proposal">Proposal Estimate</button>' +
      '<button type="button" class="go ghost" id="cv_agree">Service Agreement</button>' +
      '<details><summary>Notes</summary><textarea id="cv_house_note" maxlength="250">' + esc(h.note || '') + '</textarea></details>';
    box.classList.add('on');
    var noteBox = $('cv_house_note');
    if (noteBox) noteBox.oninput = function () { h.note = this.value.slice(0, 250); if (window.CVV && CVV.persist) CVV.persist(); };
    $('cv_change').onclick = function () { if (window.focusAddressSearch) focusAddressSearch(); };
    $('cv_measure').onclick = function () {
      if (window.CurrentProperty) CurrentProperty.set({ lat: h.lat, lon: h.lon, address: h.addr || '', owner: h.ownerName || '' });
      if (window.openRoofMeasure) openRoofMeasure(h.lat, h.lon, h.addr || '');
    };
    $('cv_proposal').onclick = function () { openProposal(key); };
    $('cv_agree').onclick = function () { openAgreement(key); };
    var cached = ownerCache[key];
    if (cached) paintOwner(cached, hail, h);
    else if (window.ParcelLookup) {
      ParcelLookup.atPoint(h.lat, h.lon).then(function (p) {
        ownerCache[key] = p || { owner: null, detail: 'Parcel lookup did not answer.' };
        if (activeKey === key) paintOwner(ownerCache[key], hail, h);
      }).catch(function () {
        ownerCache[key] = { owner: null, detail: 'The county parcel feeds did not answer.' };
        if (activeKey === key) paintOwner(ownerCache[key], hail, h);
      });
    } else paintOwner({ owner: null, detail: 'Parcel lookup is not loaded.' }, hail, h);
    if (lead) box.insertAdjacentHTML('beforeend', '<p class="mu">Lead ' + esc(lead.status === 'needs_intake' ? 'needs intake' : 'saved') + ' · ' + esc(lead.sync || '') + '</p>');
  }
  function paintOwner(p, hail, h) {
    var name = K.ownerDisplay(p && p.owner);
    var el = $('cv_owner');
    if (el) el.textContent = name;
    var open = $('cv_open');
    if (open) open.textContent = K.opener({ rep: rep(), hail: hail, yearBuilt: p && p.year });
    if (h && name !== 'Unavailable') {
      h.ownerName = name;
      if (window.CurrentProperty) CurrentProperty.set({ owner: name, address: h.addr || '', lat: h.lat, lon: h.lon });
    }
  }

  function afterKnock(info) {
    phase = info.phase;
    activeKey = info.key;
    var h = CVV.house(info.key);
    var bar = $('cv_undo');
    if (bar) bar.classList.add('on');
    var label = K.label(info.outcome);
    if ($('cv_undo_t')) $('cv_undo_t').textContent = label + ' saved';
    var extra = $('cv_newlead');
    if (extra) extra.style.display = info.phase === 'ask_lead' ? 'none' : '';
    if (info.phase === 'ask_lead') askLead();
    else closeLead();
    if (h) showHouse(info.key);
  }
  function afterUndo(key) {
    phase = 'idle';
    var bar = $('cv_undo');
    if (bar) bar.classList.remove('on');
    closeLead();
    if (key) showHouse(key);
  }
  function askLead() {
    phase = 'ask_lead';
    var card = $('cv_lead_card');
    if (!card) return;
    card.innerHTML = '<h3>Is this a new lead?</h3><p class="mu">Yes starts intake. No moves you to the next house.</p><div class="row"><button type="button" class="no" id="cv_lead_no">No</button><button type="button" class="yes" id="cv_lead_yes">Yes</button></div>';
    $('cv_lead').classList.add('on');
    $('cv_lead_no').onclick = function () { var step = K.onNewLead('no'); if (step.phase === 'advance') advance(); };
    $('cv_lead_yes').onclick = function () {
      phase = 'intake_choice';
      card.innerHTML = '<h3>When do you want intake?</h3><div class="row"><button type="button" class="no" id="cv_later">Enter later</button><button type="button" class="yes" id="cv_now">Enter intake now</button></div>';
      $('cv_later').onclick = function () { saveStub(); };
      $('cv_now').onclick = function () { showIntake(); };
    };
  }
  function closeLead() { var m = $('cv_lead'); if (m) m.classList.remove('on'); }
  function baseLead(mode) {
    var h = CVV.house(activeKey) || {};
    var parcel = ownerCache[activeKey] || {};
    var hail = hailFor(h);
    var lead = K.makeLead({
      id: 'L' + Date.now().toString(36),
      address: h.addr || '',
      lat: h.lat, lon: h.lon,
      houseKey: activeKey,
      sessionId: CVV.area && CVV.area().id,
      knockedAt: h.t || Date.now(),
      rep: rep(),
      outcome: h.ans,
      outcomeLabel: K.label(h.ans),
      dnkReason: h.dnkReason || '',
      homeowner: K.ownerDisplay(parcel.owner) === 'Unavailable' ? '' : (parcel.owner || ''),
      ownerName: parcel.owner || '',
      ownerSource: parcel.source || '',
      notes: h.note || '',
      hail: hail.available ? hail : null,
      gps: lastFix,
      leadSource: 'Door Knock',
      payPath: 'Undecided'
    }, mode);
    lead.leadSource = 'Door Knock';
    lead.payPath = 'Undecided';
    if (window.LeadPrivacy) LeadPrivacy.ensureRowId(lead);
    return lead;
  }
  function saveStub() {
    var lead = baseLead('stub');
    putLead(lead);
    if (window.CVV && CVV.tagLead) CVV.tagLead(lead.id);
    postLead(lead, 'stub');
    phase = 'idle';
    closeLead();
    advance();
  }
  function showIntake() {
    phase = 'intake_form';
    var h = CVV.house(activeKey) || {};
    var parcel = ownerCache[activeKey] || {};
    var name = K.ownerDisplay(parcel.owner) === 'Unavailable' ? '' : (parcel.owner || '');
    var card = $('cv_lead_card');
    var sources = (window.LeadPrivacy ? LeadPrivacy.SOURCES : ['Door Knock']).map(function (s) {
      return '<option' + (s === 'Door Knock' ? ' selected' : '') + '>' + esc(s) + '</option>';
    }).join('');
    var pays = (window.LeadPrivacy ? LeadPrivacy.PAY : ['Undecided']).map(function (s) {
      return '<option' + (s === 'Undecided' ? ' selected' : '') + '>' + esc(s) + '</option>';
    }).join('');
    card.innerHTML = '<h3>Intake</h3><div id="cv_intake"><label for="cv_in_name">Homeowner name</label><input id="cv_in_name" value="' + esc(name) + '">' +
      '<label for="cv_in_phone">Phone</label><input id="cv_in_phone" type="tel" inputmode="tel">' +
      '<label for="cv_in_email">Email</label><input id="cv_in_email" type="email">' +
      '<label for="cv_in_source">Lead source</label><select id="cv_in_source">' + sources + '</select>' +
      '<label for="cv_in_pay">Insurance or cash</label><select id="cv_in_pay">' + pays + '</select>' +
      '<label for="cv_in_notes">Roof / damage notes</label><textarea id="cv_in_notes">' + esc(h.note || '') + '</textarea>' +
      '<div class="row"><button type="button" class="no" id="cv_in_cancel">Back</button><button type="button" class="yes" id="cv_in_save">Save intake</button></div></div>';
    $('cv_in_cancel').onclick = askLead;
    $('cv_in_save').onclick = function () {
      var form = { homeowner: $('cv_in_name').value, phone: $('cv_in_phone').value, email: $('cv_in_email').value, notes: $('cv_in_notes').value, at: Date.now() };
      var lead = K.completeIntake(baseLead('full'), form);
      lead.leadSource = $('cv_in_source').value;
      lead.payPath = $('cv_in_pay').value;
      putLead(lead);
      if (window.CVV && CVV.tagLead) CVV.tagLead(lead.id);
      postLead(lead, 'lead').then(function () {
        var msg = window.LeadSync ? LeadSync.badgeText() : 'waiting to sync';
        card.innerHTML = '<h3>Intake saved</h3><p class="mu">' + esc(lead.address || 'This house') + '</p><p class="mu" id="cv_sync_badge">' + esc(msg) + '</p><div class="row"><button type="button" class="no" id="cv_in_next">Next house</button><button type="button" class="yes" id="cv_in_prop">Proposal Estimate</button></div><button type="button" class="go ghost" id="cv_in_agree" style="margin-top:8px">Service Agreement</button>';
        $('cv_in_next').onclick = function () { closeLead(); advance(); };
        $('cv_in_prop').onclick = function () { closeLead(); openProposal(activeKey); };
        $('cv_in_agree').onclick = function () { closeLead(); openAgreement(activeKey); };
      });
      phase = 'idle';
    };
  }
  function advance() {
    phase = 'idle';
    closeLead();
    var bar = $('cv_undo');
    if (bar) bar.classList.remove('on');
    var h = activeKey && CVV.house(activeKey);
    var next = K.nextHouse(CVV.houseList(), h || {}, activeKey);
    if (next && CVV.pickKey) CVV.pickKey(next.key);
    else if ($('cv_msg')) $('cv_msg').textContent = 'No unknocked house left in this set.';
  }
  function resume() {
    if (isLocked()) { var m = $('cv_lead'); if (m) m.classList.add('on'); return; }
    var sel = CVV.selected && CVV.selected();
    var h = sel && CVV.house(sel);
    if (h && h.ans == null) { CVV.pickKey(sel); return; }
    var next = K.nextHouse(CVV.houseList(), h || lastFix || {}, sel);
    if (next) CVV.pickKey(next.key);
  }
  function isLocked() { return phase === 'ask_lead' || phase === 'intake_choice' || phase === 'intake_form'; }
  function openProposal(key) {
    var h = CVV.house(key) || {};
    var lead = fullLead(leadFor(key) && (leadFor(key).rowId || leadFor(key).id)) || leadFor(key) || {};
    var parcel = ownerCache[key] || {};
    if (!window.ProposalEstimate) return;
    var estimate = null;
    try {
      var hist = JSON.parse(localStorage.getItem('varro_roof_history_v1') || '[]');
      var addr = String(h.addr || lead.address || '').toLowerCase();
      for (var i = 0; i < hist.length; i++) {
        if (hist[i] && String(hist[i].address || '').toLowerCase() === addr) {
          estimate = hist[i].estimate || (hist[i].report && hist[i].report.estimate) || null;
          break;
        }
      }
    } catch (e) { estimate = null; }
    ProposalEstimate.open({
      lead: lead,
      house: h,
      estimate: estimate,
      address: h.addr || lead.address || '',
      ownerName: (parcel && parcel.owner) || lead.ownerName || lead.homeowner || '',
      email: lead.email || '',
      tel: lead.phone || '',
      repName: rep()
    });
  }
  function openAgreement(key) {
    var h = CVV.house(key) || {};
    var lead = leadFor(key);
    var parcel = ownerCache[key] || {};
    if (!window.ServiceAgreement) return;
    ServiceAgreement.open({
      lead: lead,
      house: h,
      ownerName: (parcel && parcel.owner) || (lead && lead.ownerName) || '',
      repName: rep(),
      repTel: repTel(),
      hail: hailFor(h),
      onSigned: function (ag) {
        var current = leadFor(key) || baseLead('full');
        current.agreement = { id: ag.id, kind: ag.kind, signedAt: ag.signedAt, filename: ag.filename };
        current.homeowner = current.homeowner || ag.fields.clients || '';
        current.phone = current.phone || ag.fields.tel || '';
        current.email = current.email || ag.fields.email || '';
        current.insuranceCo = ag.fields.insuranceCo || '';
        current.policyNo = ag.fields.policyNo || '';
        current.claimNo = ag.fields.claimNo || '';
        current.dateOfLoss = ag.fields.dateOfLoss || '';
        current.adjusterName = ag.fields.adjusterName || '';
        current.adjusterMeeting = ag.fields.adjusterMeeting || '';
        current.contractPrice = ag.fields.contractPrice || '';
        current.deposit = ag.fields.deposit || '';
        current.paymentMethod = ag.fields.paymentMethod || '';
        current.option = ag.fields.option || '';
        current.proposalNo = ag.fields.proposalNo || '';
        current.product = ag.fields.product || '';
        current.estimatedStart = ag.fields.estimatedStart || '';
        current.sync = 'pending';
        if (!current.homeowner) current.homeowner = ag.fields.clients || '';
        putLead(current);
        postLead(current, 'agreement_signed');
      }
    });
  }
  function leadsSection() {
    var need = K.needsIntake(leads());
    var all = leads();
    var h = '<div class="lead-card"><b>Needs Intake</b><div class="mu">' + need.length + ' waiting</div></div>';
    if (!need.length) h += '<p class="mu">No houses are waiting on intake.</p>';
    need.forEach(function (l) {
      h += '<article class="lead-card" data-lead="' + esc(l.id) + '"><b>' + esc(l.address || 'Address unavailable') + '</b><div class="mu">' + esc(l.outcomeLabel || '') + ' · ' + esc(syncWord(l)) + '</div>' +
        '<div class="row" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="bb" data-act="intake" data-id="' + esc(l.id) + '">Complete intake</button><button type="button" class="bb" data-act="proposal" data-id="' + esc(l.id) + '">Proposal Estimate</button><button type="button" class="bb alt" data-act="agree" data-id="' + esc(l.id) + '">Service Agreement</button>' +
        (l.sync !== 'synced' ? '<button type="button" class="bb alt" data-act="retry" data-id="' + esc(l.id) + '">Retry sync</button>' : '') + '</div></article>';
    });
    var rest = all.filter(function (l) { return l.status !== 'needs_intake'; });
    if (rest.length) {
      h += '<div class="lead-card"><b>Leads</b></div>';
      rest.slice(0, 12).forEach(function (l) {
        h += '<article class="lead-card"><b>' + esc(l.address || 'Address unavailable') + '</b><div class="mu">' + esc(syncWord(l)) + '</div>' +
          '<button type="button" class="bb" data-act="proposal" data-id="' + esc(l.id) + '" style="margin-top:8px">Proposal Estimate</button>' +
          '<button type="button" class="bb alt" data-act="agree" data-id="' + esc(l.id) + '" style="margin-top:8px">Service Agreement</button>' +
          (l.sync !== 'synced' ? '<button type="button" class="bb alt" data-act="retry" data-id="' + esc(l.id) + '" style="margin-top:8px">Retry sync</button>' : '') +
          '</article>';
      });
    }
    return h;
  }
  function bindLeads(root) {
    if (!root) return;
    [].forEach.call(root.querySelectorAll('[data-act]'), function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-id');
        var lead = leads().filter(function (l) { return l.id === id; })[0];
        if (!lead) return;
        var act = b.getAttribute('data-act');
        if (act === 'retry') { postLead(fullLead(lead) || lead); b.textContent = 'Sending…'; return; }
        if (act === 'proposal') {
          if (!window.ProposalEstimate) return;
          ProposalEstimate.open({
            lead: fullLead(lead.rowId || lead.id) || lead,
            house: { addr: lead.address, lat: lead.lat, lon: lead.lon },
            address: lead.address || '',
            ownerName: lead.ownerName || lead.homeowner || '',
            email: lead.email || '',
            tel: lead.phone || '',
            repName: rep()
          });
          return;
        }
        if (act === 'agree') {
          if (!window.ServiceAgreement) return;
          ServiceAgreement.open({
            lead: lead, house: { addr: lead.address, lat: lead.lat, lon: lead.lon },
            ownerName: lead.ownerName || lead.homeowner || '', repName: rep(), repTel: repTel(), hail: lead.hail,
            onSigned: function (ag) {
              lead.agreement = { id: ag.id, kind: ag.kind, signedAt: ag.signedAt, filename: ag.filename };
              lead.sync = 'pending';
              putLead(lead);
              postLead(lead, 'agreement_signed');
            }
          });
          return;
        }
        if (act === 'intake' && lead.houseKey && window.CVV && CVV.pickKey) {
          activeKey = lead.houseKey;
          if (window.DSV && DSV.close) DSV.close();
          if (CVV.open) CVV.open();
          setTimeout(function () { showIntake(); }, 400);
        }
      };
    });
  }
  function dropLead(id) {
    if (!id) return;
    saveLeads(leads().filter(function (l) { return l.id !== id; }));
  }

  function boot() {
    if (!window.CVV || !document.getElementById('cvv')) { setTimeout(boot, 40); return; }
    install();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.CanvassLead = {
    install: install,
    onOpen: function () { install(); watchGps(); paintChips(); },
    showHouse: showHouse,
    afterKnock: afterKnock,
    afterUndo: afterUndo,
    isLocked: isLocked,
    nudge: function () { var m = $('cv_lead'); if (m) m.classList.add('on'); },
    leadsSection: leadsSection,
    bindLeads: bindLeads,
    dropLead: dropLead,
    retryAll: retryAll
  };
})();
