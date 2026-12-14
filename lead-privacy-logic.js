/* What may stay on the phone, and the row sent to the Varro Leads sheet.
   Personal fields never go into the long-term record. */
(function (root) {
  var PII = {
    homeowner: 1, ownerName: 1, owner: 1, phone: 1, email: 1, notes: 1, note: 1,
    photo: 1, ownerSign: 1, repSign: 1, signature: 1, signatures: 1, filename: 1
  };
  var SOURCES = ['Door Knock', 'Referral', 'Thumbtack', 'Nextdoor', 'Website', 'Other'];
  var PAY = ['Insurance', 'Cash', 'Undecided'];
  var SOURCE_FALLBACK = {
    'Door Knock': 'Cold Call',
    'Referral': 'External Referral',
    'Thumbtack': 'Advertisement',
    'Nextdoor': 'Advertisement'
  };
  var COLUMNS = [
    'row_id', 'created_at', 'rep_email', 'rep_name', 'homeowner_first', 'homeowner_last',
    'phone', 'email', 'street', 'city', 'state', 'zip', 'lat', 'lng', 'lead_source', 'pay_path',
    'storm_date', 'hail_size', 'roof_squares_low', 'roof_squares_high', 'complexity_key',
    'ballpark_low', 'ballpark_high', 'status', 'notes', 'zoho_id', 'zoho_synced_at', 'sync_error'
  ];

  function uuid() {
    var c = typeof crypto !== 'undefined' ? crypto : null;
    if (c && c.randomUUID) return c.randomUUID();
    var s = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx';
    return s.replace(/[xy]/g, function (ch) {
      var n = Math.random() * 16 | 0;
      return (ch === 'x' ? n : (n & 3 | 8)).toString(16);
    });
  }
  function text(v) { return v == null ? '' : String(v).trim(); }
  function digits(v) { return text(v).replace(/\D/g, ''); }
  function ensureRowId(lead) {
    lead = lead || {};
    if (!lead.rowId) lead.rowId = lead.id && String(lead.id).indexOf('-') > 0 ? lead.id : uuid();
    return lead.rowId;
  }
  function hasPersonal(lead) {
    if (!lead) return false;
    var keys = Object.keys(PII);
    for (var i = 0; i < keys.length; i++) {
      if (text(lead[keys[i]])) return true;
    }
    var ag = lead.agreement;
    if (ag && (ag.filename || ag.ownerSign || ag.signature)) return true;
    return false;
  }
  function localCard(lead) {
    lead = lead || {};
    var id = ensureRowId(lead);
    var sync = lead.sync === 'synced' ? 'synced' : (lead.sync || 'pending');
    return {
      id: lead.id || id,
      rowId: id,
      address: text(lead.address),
      city: text(lead.city),
      state: text(lead.state) || 'TX',
      zip: text(lead.zip),
      lat: lead.lat == null ? null : lead.lat,
      lon: lead.lon == null ? null : lead.lon,
      houseKey: lead.houseKey || '',
      sessionId: lead.sessionId || '',
      outcome: lead.outcome || '',
      outcomeLabel: lead.outcomeLabel || '',
      status: lead.status || '',
      knockedAt: lead.knockedAt || null,
      createdAt: lead.createdAt || lead.knockedAt || null,
      sync: sync,
      syncError: sync === 'synced' ? '' : (lead.syncError || ''),
      leadSource: SOURCES.indexOf(lead.leadSource) >= 0 ? lead.leadSource : (lead.leadSource || ''),
      payPath: PAY.indexOf(lead.payPath) >= 0 ? lead.payPath : (lead.payPath || ''),
      complexityKey: lead.complexityKey || '',
      roofSquaresLow: lead.roofSquaresLow == null ? '' : lead.roofSquaresLow,
      roofSquaresHigh: lead.roofSquaresHigh == null ? '' : lead.roofSquaresHigh,
      ballparkLow: lead.ballparkLow == null ? '' : lead.ballparkLow,
      ballparkHigh: lead.ballparkHigh == null ? '' : lead.ballparkHigh
    };
  }
  function splitName(full, street) {
    var parts = text(full).split(/\s+/).filter(Boolean);
    if (!parts.length) return { first: '', last: text(street) || 'Homeowner' };
    if (parts.length === 1) return { first: '', last: parts[0] };
    return { first: parts[0], last: parts.slice(1).join(' ') };
  }
  function splitAddress(address, city, state, zip) {
    var raw = text(address);
    var bits = raw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    var street = bits[0] || raw;
    var cityOut = text(city);
    var stateOut = text(state) || 'TX';
    var zipOut = text(zip);
    if (bits.length >= 3) {
      street = bits[0];
      cityOut = cityOut || bits[1];
      var tail = bits[2].split(/\s+/);
      if (!text(state) && tail[0]) stateOut = tail[0];
      if (!zipOut && tail[1]) zipOut = tail[1];
    } else if (bits.length === 2 && !cityOut) {
      cityOut = bits[1];
    }
    return { street: street, city: cityOut, state: stateOut, zip: zipOut };
  }
  function sheetRow(lead, rep) {
    lead = lead || {};
    rep = rep || {};
    var addr = splitAddress(lead.address, lead.city, lead.state, lead.zip);
    var name = splitName(lead.homeowner || lead.ownerName, addr.street);
    var hail = lead.hail || {};
    var id = ensureRowId(lead);
    var created = lead.createdAt || lead.knockedAt || Date.now();
    var row = {
      row_id: id,
      created_at: new Date(created).toISOString(),
      rep_email: text(rep.email || lead.repEmail).toLowerCase(),
      rep_name: text(rep.name || lead.rep),
      homeowner_first: name.first,
      homeowner_last: name.last,
      phone: digits(lead.phone),
      email: text(lead.email).toLowerCase(),
      street: addr.street,
      city: addr.city,
      state: addr.state,
      zip: addr.zip,
      lat: lead.lat == null ? '' : lead.lat,
      lng: lead.lon == null ? '' : lead.lon,
      lead_source: lead.leadSource || 'Door Knock',
      pay_path: lead.payPath || 'Undecided',
      storm_date: hail.date || lead.stormDate || '',
      hail_size: hail.inches == null ? (lead.hailSize || '') : hail.inches,
      roof_squares_low: lead.roofSquaresLow == null ? '' : lead.roofSquaresLow,
      roof_squares_high: lead.roofSquaresHigh == null ? '' : lead.roofSquaresHigh,
      complexity_key: lead.complexityKey || '',
      ballpark_low: lead.ballparkLow == null ? '' : lead.ballparkLow,
      ballpark_high: lead.ballparkHigh == null ? '' : lead.ballparkHigh,
      status: lead.status || '',
      notes: text(lead.notes),
      zoho_id: '',
      zoho_synced_at: '',
      sync_error: ''
    };
    return row;
  }
  function saveRequest(lead, token, rep) {
    return { action: 'save', token: token || '', lead: sheetRow(lead, rep) };
  }
  function sourceForZoho(source, useFallback) {
    var name = text(source) || 'Other';
    if (useFallback === false) return name;
    return SOURCE_FALLBACK[name] || name;
  }
  function badge(opts) {
    opts = opts || {};
    if (!opts.configured) return 'Lead backend not set up';
    if (opts.pending) return 'waiting to sync';
    return 'saved to Varro';
  }
  function jsonHasPersonal(value) {
    if (!value) return false;
    if (Array.isArray(value)) return value.some(jsonHasPersonal);
    if (typeof value !== 'object') return false;
    var keys = Object.keys(value);
    for (var i = 0; i < keys.length; i++) {
      if (PII[keys[i]] && text(value[keys[i]])) return true;
      if (value[keys[i]] && typeof value[keys[i]] === 'object' && jsonHasPersonal(value[keys[i]])) return true;
    }
    return false;
  }
  function scrubValue(key, raw) {
    var data;
    try { data = JSON.parse(raw); } catch (e) { return raw; }
    if (key === 'cvv_leads_v1' && Array.isArray(data)) {
      return JSON.stringify(data.map(localCard));
    }
    if (key === 'cvv_knocks' && Array.isArray(data)) {
      data.forEach(function (row) { if (row) row.note = ''; });
      return JSON.stringify(data);
    }
    if (key === 'cvv_current' && data && data.houses) {
      Object.keys(data.houses).forEach(function (id) {
        if (data.houses[id]) data.houses[id].note = '';
      });
      return JSON.stringify(data);
    }
    if (key === 'cvv_sessions' && Array.isArray(data)) {
      data.forEach(function (session) {
        (session.houses || []).forEach(function (h) { if (h) h.note = ''; });
      });
      return JSON.stringify(data);
    }
    if (key === 'varro_current_property_v1' && data && typeof data === 'object') {
      data.owner = '';
      return JSON.stringify(data);
    }
    return raw;
  }
  function stage(state, lead, result) {
    state = state || { local: [], outbox: [] };
    result = result || {};
    var next = {};
    Object.keys(lead || {}).forEach(function (k) { next[k] = lead[k]; });
    if (result.configured === false) {
      next.sync = 'pending';
      next.syncError = 'not_configured';
    } else if (result.offline || result.auth === false) {
      next.sync = 'pending';
      next.syncError = result.offline ? 'offline' : 'sign_in';
    } else if (result.ok) {
      next.sync = 'synced';
      next.syncError = '';
      next.syncedAt = result.at || Date.now();
    } else {
      next.sync = 'pending';
      next.syncError = result.error || 'failed';
    }
    var card = localCard(next);
    var local = (state.local || []).filter(function (row) { return row.rowId !== card.rowId && row.id !== card.id; });
    local.unshift(card);
    var outbox = (state.outbox || []).filter(function (row) { return (row.rowId || row.id) !== card.rowId; });
    if (next.sync !== 'synced') outbox.unshift(next);
    return {
      local: local,
      outbox: outbox,
      message: badge({ configured: result.configured !== false, pending: next.sync !== 'synced' })
    };
  }

  root.LeadPrivacy = {
    PII: PII,
    SOURCES: SOURCES,
    PAY: PAY,
    SOURCE_FALLBACK: SOURCE_FALLBACK,
    COLUMNS: COLUMNS,
    uuid: uuid,
    digits: digits,
    ensureRowId: ensureRowId,
    hasPersonal: hasPersonal,
    localCard: localCard,
    splitName: splitName,
    splitAddress: splitAddress,
    sheetRow: sheetRow,
    saveRequest: saveRequest,
    sourceForZoho: sourceForZoho,
    badge: badge,
    jsonHasPersonal: jsonHasPersonal,
    scrubValue: scrubValue,
    stage: stage
  };
})(typeof window !== 'undefined' ? window : global);
