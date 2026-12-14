/* Send a lead to the Varro Leads web app. Personal fields stay in the short-lived outbox until the sheet confirms. */
(function (root) {
  var P = root.LeadPrivacy;
  var live = {};
  var remote = [];
  var tokenMem = '';
  var guarded = false;

  function configured() {
    return !!(text(root.VARRO_LEADS_URL) && text(root.VARRO_OAUTH_CLIENT_ID));
  }
  function text(v) { return v == null ? '' : String(v).trim(); }
  function token() {
    if (tokenMem) return tokenMem;
    try { tokenMem = sessionStorage.getItem('varro_google_token') || ''; } catch (e) { tokenMem = ''; }
    return tokenMem;
  }
  function setToken(value) {
    tokenMem = value || '';
    try {
      if (tokenMem) sessionStorage.setItem('varro_google_token', tokenMem);
      else sessionStorage.removeItem('varro_google_token');
    } catch (e) {}
    paintSettings();
    if (tokenMem) flush();
  }
  function profile() {
    var raw = token();
    if (!raw) return { email: '', name: '' };
    try {
      var part = raw.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      var json = JSON.parse(atob(part));
      return { email: text(json.email).toLowerCase(), name: text(json.name) };
    } catch (e) { return { email: '', name: '' }; }
  }
  function readLocal() {
    try {
      var list = JSON.parse(localStorage.getItem('cvv_leads_v1') || '[]');
      return Array.isArray(list) ? list.map(P.localCard) : [];
    } catch (e) { return []; }
  }
  function writeLocal(list) {
    try { localStorage.setItem('cvv_leads_v1', JSON.stringify((list || []).map(P.localCard))); } catch (e) {}
  }
  function ballparkFor(lead) {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('varro_ballpark_v1') || 'null'); } catch (e) { saved = null; }
    if (!saved || lead.lat == null || saved.lat == null) return null;
    if (Math.abs(+saved.lat - +lead.lat) > 0.0008 || Math.abs(+saved.lon - +lead.lon) > 0.0008) return null;
    return saved;
  }
  function withBallpark(lead) {
    var b = ballparkFor(lead);
    if (!b) return lead;
    if (!lead.complexityKey) lead.complexityKey = b.complexity_key || '';
    if (lead.roofSquaresLow == null || lead.roofSquaresLow === '') lead.roofSquaresLow = b.roof_squares_low;
    if (lead.roofSquaresHigh == null || lead.roofSquaresHigh === '') lead.roofSquaresHigh = b.roof_squares_high;
    if (lead.ballparkLow == null || lead.ballparkLow === '') lead.ballparkLow = b.ballpark_low;
    if (lead.ballparkHigh == null || lead.ballparkHigh === '') lead.ballparkHigh = b.ballpark_high;
    return lead;
  }
  function apply(staged) {
    var local = readLocal();
    (staged.local || []).forEach(function (card) {
      local = local.filter(function (row) { return row.rowId !== card.rowId && row.id !== card.id; });
      local.unshift(card);
      if (card.sync === 'synced') {
        if (root.LeadOutbox) root.LeadOutbox.remove(card.rowId);
        delete live[card.rowId];
      }
    });
    (staged.outbox || []).forEach(function (full) {
      if (root.LeadOutbox) root.LeadOutbox.put(full);
      live[full.rowId || full.id] = full;
    });
    writeLocal(local);
    paintSettings();
    return staged;
  }
  function pending() {
    var localWait = readLocal().some(function (row) { return row.sync !== 'synced'; });
    var box = root.LeadOutbox ? root.LeadOutbox.all() : [];
    return localWait || box.length > 0;
  }
  function badgeText() {
    return P.badge({ configured: configured(), pending: pending() });
  }
  function submit(lead) {
    lead = withBallpark(lead || {});
    P.ensureRowId(lead);
    if (!configured()) {
      apply(P.stage({ local: [], outbox: [] }, lead, { configured: false }));
      return Promise.resolve(lead);
    }
    if (root.navigator && root.navigator.onLine === false) {
      apply(P.stage({ local: [], outbox: [] }, lead, { offline: true }));
      return Promise.resolve(lead);
    }
    if (!token()) {
      apply(P.stage({ local: [], outbox: [] }, lead, { auth: false }));
      return Promise.resolve(lead);
    }
    var who = profile();
    var body = JSON.stringify(P.saveRequest(lead, token(), who));
    return fetch(root.VARRO_LEADS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || j.ok !== true) throw new Error((j && j.error) || 'The sheet did not accept this lead.');
      apply(P.stage({ local: [], outbox: [] }, lead, { ok: true }));
      lead.sync = 'synced';
      return lead;
    }).catch(function (e) {
      apply(P.stage({ local: [], outbox: [] }, lead, { ok: false, error: (e && e.message) || 'failed' }));
      return lead;
    });
  }
  function flush() {
    var rows = root.LeadOutbox ? root.LeadOutbox.all() : [];
    var job = Promise.resolve();
    rows.forEach(function (lead) { job = job.then(function () { return submit(lead); }); });
    return job;
  }
  function pull() {
    if (!configured() || !token() || (root.navigator && root.navigator.onLine === false)) return Promise.resolve([]);
    var body = JSON.stringify({ action: 'list', token: token() });
    return fetch(root.VARRO_LEADS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body
    }).then(function (r) { return r.json(); }).then(function (j) {
      remote = (j && j.leads) || [];
      remote.forEach(function (row) { live[row.row_id] = row; });
      return remote;
    }).catch(function () { return []; });
  }
  function liveLead(id) { return live[id] || null; }
  function remoteLeads() { return remote.slice(); }

  function paintSettings() {
    var el = document.getElementById('lead_backend_msg');
    if (!el) return;
    if (!configured()) {
      el.textContent = 'Lead backend not set up';
      return;
    }
    var who = profile();
    el.textContent = who.email ? ('Signed in as ' + who.email + '. ' + badgeText()) : ('Sign in with Google. ' + badgeText());
  }
  function mount() {
    var sheet = document.getElementById('sh_set');
    if (!sheet || document.getElementById('lead_backend')) return;
    var box = document.createElement('div');
    box.id = 'lead_backend';
    box.innerHTML = '<h4>Leads</h4><p class="sub" id="lead_backend_msg" style="margin-top:0"></p><div id="lead_google_btn"></div>';
    sheet.appendChild(box);
    paintSettings();
    if (!configured() || !root.google || !google.accounts || !google.accounts.id) return;
    google.accounts.id.initialize({
      client_id: root.VARRO_OAUTH_CLIENT_ID,
      callback: function (resp) { if (resp && resp.credential) setToken(resp.credential); }
    });
    google.accounts.id.renderButton(document.getElementById('lead_google_btn'), { theme: 'outline', size: 'large', width: 280 });
  }
  function loadGis() {
    if (!configured()) { mount(); return; }
    if (root.google && google.accounts && google.accounts.id) { mount(); return; }
    var s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = mount;
    s.onerror = mount;
    document.head.appendChild(s);
  }
  function migrate() {
    var raw = [];
    try { raw = JSON.parse(localStorage.getItem('cvv_leads_v1') || '[]'); } catch (e) { raw = []; }
    if (!Array.isArray(raw)) raw = [];
    raw.forEach(function (lead) { if (P.hasPersonal(lead) && root.LeadOutbox) root.LeadOutbox.put(lead); });
    writeLocal(raw);
    ['cvv_knocks', 'cvv_current', 'cvv_sessions', 'varro_current_property_v1'].forEach(function (key) {
      var value = localStorage.getItem(key);
      if (value != null) localStorage.setItem(key, P.scrubValue(key, value));
    });
  }
  function guardStorage() {
    if (guarded) return;
    guarded = true;
    var orig = localStorage.setItem.bind(localStorage);
    var keys = { cvv_leads_v1: 1, cvv_knocks: 1, cvv_current: 1, cvv_sessions: 1, varro_current_property_v1: 1 };
    localStorage.setItem = function (key, value) {
      if (keys[key]) value = P.scrubValue(key, value);
      return orig(key, String(value));
    };
  }

  function boot() {
    guardStorage();
    migrate();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadGis);
    else loadGis();
    root.addEventListener('online', flush);
    setInterval(function () { if (pending() && token()) flush(); }, 20000);
  }
  boot();

  root.LeadSync = {
    configured: configured,
    submit: submit,
    flush: flush,
    pull: pull,
    live: liveLead,
    remote: remoteLeads,
    badgeText: badgeText,
    paintSettings: paintSettings,
    token: token,
    profile: profile
  };
})(typeof window !== 'undefined' ? window : global);
