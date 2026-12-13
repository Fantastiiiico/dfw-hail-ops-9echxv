/* Knock outcomes, undo, new-lead flow, and the Needs Intake queue.
   Pure functions. The canvass screen stores the results on this phone. */
(function (root) {
  var PRIMARY = [
    { id: 'no_contact', label: 'No Contact', color: '#b45309' },
    { id: 'not_interested', label: 'Not Interested', color: '#b91c1c' },
    { id: 'come_back', label: 'Come Back Later', color: '#0f766e' },
    { id: 'interested', label: 'Interested', color: '#15803d' }
  ];
  var MORE = [
    { id: 'spoke', label: 'Spoke with resident', color: '#1d4ed8' },
    { id: 'inspection', label: 'Inspection Booked', color: '#6d28d9' },
    { id: 'dnk', label: 'Do Not Knock', color: '#1c1917', needsReason: true }
  ];
  var REASONS = [
    { id: 'no_soliciting', label: 'No Soliciting posted' },
    { id: 'hostile', label: 'Hostile / unsafe' },
    { id: 'city_list', label: 'City no-solicit list' },
    { id: 'renter', label: 'Renter / tenant' },
    { id: 'replaced', label: 'Already replaced' }
  ];
  var LEGACY = {
    no_answer: { id: 'no_contact', label: 'No Contact', color: '#b45309' },
    follow_up: { id: 'come_back', label: 'Come Back Later', color: '#0f766e' },
    not_knocked: { id: 'not_knocked', label: 'Not knocked', color: '#a8a29e' }
  };
  var AUTO = { interested: 1, come_back: 1, inspection: 1 };
  var TALK = { spoke: 1, interested: 1, inspection: 1, come_back: 1, not_interested: 1, follow_up: 1 };

  function list() { return PRIMARY.concat(MORE); }
  function byId(id) {
    var all = list();
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return LEGACY[id] || null;
  }
  function reasonById(id) {
    for (var i = 0; i < REASONS.length; i++) if (REASONS[i].id === id) return REASONS[i];
    return null;
  }
  function label(id) { var o = byId(id); return o ? o.label : 'Outcome'; }
  function color(id) { var o = byId(id); return o ? o.color : '#78716c'; }
  function reasonLabel(id) { var r = reasonById(id); return r ? r.label : ''; }
  function normalize(id) { return LEGACY[id] ? LEGACY[id].id : id; }

  function logKnock(prev, input) {
    input = input || {};
    var outcome = input.outcome;
    if (!byId(outcome) || outcome === 'not_knocked') return { ok: false, error: 'unknown_outcome' };
    if (outcome === 'dnk' && !reasonById(input.reason)) return { ok: false, error: 'reason_required' };
    var snap = {
      ans: prev && prev.ans != null ? prev.ans : null,
      note: prev && prev.note ? prev.note : '',
      dnkReason: prev && prev.dnkReason ? prev.dnkReason : null
    };
    return {
      ok: true,
      house: {
        ans: outcome,
        note: input.note || '',
        dnkReason: outcome === 'dnk' ? input.reason : null,
        t: input.at || Date.now(),
        knockId: input.id || ''
      },
      undo: { snap: snap, knockId: input.id || '', createdLeadId: null },
      phase: AUTO[outcome] ? 'ask_lead' : 'logged'
    };
  }

  function undoKnock(undo) {
    if (!undo || !undo.snap) return { ok: false, error: 'nothing_to_undo' };
    return {
      ok: true,
      house: {
        ans: undo.snap.ans,
        note: undo.snap.note || '',
        dnkReason: undo.snap.dnkReason || null
      },
      removeKnockId: undo.knockId || '',
      removeLeadId: undo.createdLeadId || null
    };
  }

  function onNewLead(answer) {
    if (answer === 'no') return { ok: true, phase: 'advance' };
    if (answer === 'yes') return { ok: true, phase: 'intake_choice' };
    return { ok: false, phase: 'ask_lead', error: 'choice_required' };
  }

  function onIntakeWhen(when) {
    if (when === 'now') return { ok: true, phase: 'intake_form' };
    if (when === 'later') return { ok: true, phase: 'stub' };
    return { ok: false, phase: 'intake_choice', error: 'choice_required' };
  }

  function makeLead(base, mode) {
    base = base || {};
    return {
      id: base.id,
      status: mode === 'full' ? 'complete' : 'needs_intake',
      sync: 'pending',
      syncError: '',
      address: base.address || '',
      city: base.city || '',
      lat: base.lat, lon: base.lon,
      houseKey: base.houseKey || '',
      sessionId: base.sessionId || '',
      knockedAt: base.knockedAt || Date.now(),
      createdAt: base.createdAt || base.knockedAt || Date.now(),
      rep: base.rep || '',
      outcome: base.outcome || '',
      outcomeLabel: base.outcomeLabel || label(base.outcome),
      dnkReason: base.dnkReason || '',
      homeowner: base.homeowner || '',
      phone: base.phone || '',
      email: base.email || '',
      notes: base.notes || '',
      photo: base.photo || '',
      ownerName: base.ownerName || '',
      ownerSource: base.ownerSource || '',
      hail: base.hail || null,
      gps: base.gps || null,
      agreement: base.agreement || null
    };
  }

  function completeIntake(lead, form) {
    form = form || {};
    var next = {};
    Object.keys(lead || {}).forEach(function (k) { next[k] = lead[k]; });
    next.homeowner = String(form.homeowner || '').trim();
    next.phone = String(form.phone || '').trim();
    next.email = String(form.email || '').trim();
    next.notes = String(form.notes || '').trim();
    if (form.photo) next.photo = form.photo;
    next.status = 'complete';
    next.sync = 'pending';
    next.syncError = '';
    next.intakeAt = form.at || Date.now();
    return next;
  }

  function needsIntake(leads) {
    return (leads || []).filter(function (l) { return l && l.status === 'needs_intake'; });
  }

  function syncChip(leads) {
    var list = leads || [];
    var open = list.some(function (l) { return l && l.sync !== 'synced'; });
    if (!open) return { id: 'synced', label: 'All synced' };
    return { id: 'pending', label: 'Pending sync' };
  }

  function markSync(lead, result) {
    var next = {};
    Object.keys(lead || {}).forEach(function (k) { next[k] = lead[k]; });
    result = result || {};
    if (result.configured === false) {
      next.sync = 'error';
      next.syncError = 'not_configured';
      return next;
    }
    if (result.offline) {
      next.sync = 'pending';
      next.syncError = 'offline';
      return next;
    }
    if (result.ok) {
      next.sync = 'synced';
      next.syncError = '';
      next.syncedAt = result.at || Date.now();
      return next;
    }
    next.sync = 'error';
    next.syncError = result.error || 'failed';
    return next;
  }

  function leadPayload(lead, event) {
    lead = lead || {};
    var hail = lead.hail || {};
    var ag = lead.agreement || {};
    return {
      kind: 'varro_lead_v1',
      event: event || (lead.status === 'needs_intake' ? 'stub' : 'lead'),
      id: lead.id,
      status: lead.status,
      address: lead.address || '',
      lat: lead.lat, lon: lead.lon,
      knockedAt: lead.knockedAt || null,
      rep: lead.rep || '',
      outcome: lead.outcome || '',
      outcomeLabel: lead.outcomeLabel || '',
      dnkReason: lead.dnkReason || '',
      homeowner: lead.homeowner || '',
      phone: lead.phone || '',
      email: lead.email || '',
      notes: lead.notes || '',
      hasPhoto: !!lead.photo,
      hailDate: hail.date || '',
      hailInches: hail.inches || '',
      daysLeft: hail.daysLeft != null ? hail.daysLeft : '',
      owner: lead.ownerName || '',
      agreementId: ag.id || '',
      agreementKind: ag.kind || '',
      agreementSignedAt: ag.signedAt || ''
    };
  }

  function ymdParts(s) {
    var p = String(s || '').split('-');
    if (p.length < 3) return null;
    var y = +p[0], m = +p[1], d = +p[2];
    if (!y || !m || !d) return null;
    return Date.UTC(y, m - 1, d);
  }
  function daysLeft(stormYmd, todayYmd) {
    var a = ymdParts(stormYmd), b = ymdParts(todayYmd);
    if (a == null || b == null) return null;
    return Math.round((a + 365 * 86400000 - b) / 86400000);
  }
  function dateLabel(ymd) {
    var p = String(ymd || '').split('-');
    if (p.length < 3) return '';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var t = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    if (!isFinite(t.getTime())) return '';
    return days[t.getUTCDay()] + ' ' + months[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0];
  }
  function formatInches(n) {
    var x = typeof n === 'number' ? n : parseFloat(n);
    if (!isFinite(x) || x <= 0) return '';
    return (Math.round(x * 100) / 100).toFixed(2).replace(/0+$/, '').replace(/\.$/, '') + '"';
  }
  function ringHas(lon, lat, ring) {
    if (!ring || ring.length < 3) return false;
    var inside = false;
    for (var i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      var yi = ring[i][1], yj = ring[j][1];
      if ((yi > lat) !== (yj > lat)) {
        var x = (ring[j][0] - ring[i][0]) * (lat - yi) / ((yj - yi) || 1e-12) + ring[i][0];
        if (lon < x) inside = !inside;
      }
    }
    return inside;
  }
  function geomHas(lon, lat, g) {
    if (!g) return false;
    if (g.type === 'Polygon') return ringHas(lon, lat, g.coordinates && g.coordinates[0]);
    if (g.type === 'MultiPolygon') {
      return (g.coordinates || []).some(function (poly) { return ringHas(lon, lat, poly && poly[0]); });
    }
    return false;
  }
  function hailAt(lat, lon, areas, today) {
    var best = null;
    (areas || []).forEach(function (a) {
      if (!a || !a.d || lat == null || lon == null) return;
      var left = daysLeft(a.d, today);
      if (left == null || left < 0 || left > 365) return;
      if (!geomHas(lon, lat, a.g)) return;
      if (!best || (+a.gm || 0) > (+best.gm || 0)) best = a;
    });
    if (!best) return { available: false, inches: '', date: '', dateLabel: '', daysLeft: null, area: '', rank: '' };
    return {
      available: true,
      inches: formatInches(best.gm),
      date: best.d,
      dateLabel: dateLabel(best.d),
      daysLeft: daysLeft(best.d, today),
      area: best.nm || '',
      rank: best.n != null ? String(best.n) : ''
    };
  }

  function ownerDisplay(name) {
    var s = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
    if (!s || /^(unavailable|n\/a|na|none|null|unknown|not listed|not provided)$/i.test(s)) return 'Unavailable';
    return s;
  }

  function opener(ctx) {
    ctx = ctx || {};
    var rep = String(ctx.rep || '').trim();
    var first = rep ? rep.split(/\s+/)[0] : '';
    var who = first ? ("I'm " + first + ", with Varro Restoration out of Wylie") : "I'm with Varro Restoration out of Wylie";
    var hail = ctx.hail;
    if (hail && hail.available && hail.inches && hail.daysLeft != null && hail.daysLeft >= 0 && hail.dateLabel) {
      var where = hail.area ? (' in ' + hail.area) : '';
      return 'Hi, ' + who + ". The " + hail.dateLabel + ' storm left ' + hail.inches + ' hail' + where + ', and there are ' + hail.daysLeft + " days left in the one-year window. If you've got a minute, I can take a quick look at the roof.";
    }
    if (hail && hail.inches && hail.dateLabel) {
      return 'Hi, ' + who + '. We have ' + hail.inches + ' hail on file from ' + hail.dateLabel + ". If you've got a minute, I can take a quick look at the roof.";
    }
    if (ctx.yearBuilt) {
      return 'Hi, ' + who + ". I'm walking this street myself. The county record shows this house was built in " + ctx.yearBuilt + ". If you've got a minute, I can take a quick look at the roof.";
    }
    return 'Hi, ' + who + ". I walk these streets myself. If you've got a minute, I can take a quick look at the roof.";
  }

  function nextHouse(houses, from, skipKey) {
    var open = (houses || []).filter(function (h) { return h && h.ans == null && h.key !== skipKey; });
    if (!open.length) return null;
    if (!from || from.lat == null) return open[0];
    var best = null, bd = Infinity;
    open.forEach(function (h) {
      if (h.lat == null || h.lon == null) return;
      var d = (h.lat - from.lat) * (h.lat - from.lat) + (h.lon - from.lon) * (h.lon - from.lon);
      if (d < bd) { bd = d; best = h; }
    });
    return best || open[0];
  }

  root.KnockLead = {
    PRIMARY: PRIMARY, MORE: MORE, REASONS: REASONS, AUTO: AUTO, TALK: TALK,
    byId: byId, label: label, color: color, reasonById: reasonById, reasonLabel: reasonLabel, normalize: normalize,
    logKnock: logKnock, undoKnock: undoKnock, onNewLead: onNewLead, onIntakeWhen: onIntakeWhen,
    makeLead: makeLead, completeIntake: completeIntake, needsIntake: needsIntake,
    syncChip: syncChip, markSync: markSync, leadPayload: leadPayload,
    daysLeft: daysLeft, dateLabel: dateLabel, formatInches: formatInches, hailAt: hailAt, geomHas: geomHas,
    ownerDisplay: ownerDisplay, opener: opener, nextHouse: nextHouse
  };
})(typeof window !== 'undefined' ? window : global);
