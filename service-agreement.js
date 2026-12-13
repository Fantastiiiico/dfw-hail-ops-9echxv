/* Service Agreement sheet. One toggle: Insurance or Cash / Retail.
   Signs on this phone, builds a PDF, then share / download / text. */
(function () {
  if (window.ServiceAgreement) return;
  var L = window.ServiceAgreementLogic;
  var Pdf = window.PdfLite;
  if (!L) return;

  var css = document.createElement('style');
  css.textContent = '' +
    '#sag{position:fixed;inset:0;z-index:4200;background:#F9F9F9;display:none;flex-direction:column;color:#1c1917;font:16px/1.4 system-ui,-apple-system,sans-serif}' +
    '#sag.on{display:flex}' +
    '#sag header{display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 12px 8px;background:#fff;border-bottom:1px solid #e7e5e4}' +
    '#sag header b{flex:1;font-size:17px}' +
    '#sag .x{border:0;background:#f5f5f4;width:40px;height:40px;border-radius:12px;font-size:22px}' +
    '#sag .bd{flex:1;overflow:auto;padding:12px 12px calc(var(--nav,68px) + env(safe-area-inset-bottom) + 18px)}' +
    '#sag .seg{position:static;top:auto;left:auto;right:auto;z-index:auto;display:flex;width:auto;background:#fff;border:1px solid #e7e5e4;border-radius:14px;padding:4px;margin:0 0 12px;box-shadow:none}' +
    '#sag .seg button{flex:1;min-height:44px;border:0;border-radius:10px;background:transparent;font-weight:700;color:#57534e}' +
    '#sag .seg button.on{background:#0A2748;color:#fff}' +
    '#sag .card{background:#fff;border:1px solid #eee;border-radius:16px;padding:12px;margin:0 0 10px;box-shadow:0 1px 2px rgba(16,24,40,.04)}' +
    '#sag h2{margin:0 0 2px;font-size:20px;letter-spacing:-.02em}' +
    '#sag .kind{font-weight:800;letter-spacing:.04em;color:#0A2748;margin:0}' +
    '#sag .fine{color:#78716c;font-size:12px;margin:2px 0 0}' +
    '#sag label{display:block;font-size:12px;font-weight:700;color:#57534e;margin:8px 0 4px}' +
    '#sag input,#sag select,#sag textarea{width:100%;box-sizing:border-box;min-height:48px;border:1px solid #e7e5e4;border-radius:12px;padding:8px 12px;font:16px/1.3 inherit;background:#fff}' +
    '#sag .row2{display:flex;gap:8px}#sag .row2>*{flex:1;min-width:0}' +
    '#sag .terms p{font-size:13px;line-height:1.45;margin:0 0 8px}' +
    '#sag .plain{background:#F9F9F9;border-radius:12px;padding:10px}' +
    '#sag .plain b{display:block;margin-bottom:6px;font-size:13px}' +
    '#sag .plain p{margin:0 0 4px;font-size:13px}' +
    '#sag .void{font-weight:800;letter-spacing:.03em}' +
    '#sag .opts{display:flex;gap:8px}#sag .opts button{flex:1;min-height:48px;border:1px solid #e7e5e4;border-radius:12px;background:#fff;font-weight:800}' +
    '#sag .opts button.on{background:#0A2748;color:#fff;border-color:#0A2748}' +
    '#sag canvas{width:100%;height:120px;border:1px dashed #d6d3d1;border-radius:12px;touch-action:none;background:#fff}' +
    '#sag .stamp{font-size:12px;color:#57534e;min-height:16px;margin-top:4px}' +
    '#sag .go{width:100%;min-height:52px;border:0;border-radius:14px;background:#0A2748;color:#fff;font-weight:800;font-size:16px;margin-top:8px}' +
    '#sag .alt{background:#fff;color:#0A2748;border:1px solid #e7e5e4}' +
    '#sag .err{color:#b91c1c;font-size:13px;font-weight:700}' +
    '#sag .hide{display:none}' +
    '@media print{#sag{display:block!important;position:static;background:#fff}#sag .no-print{display:none!important}}';
  document.head.appendChild(css);

  var rootEl = document.createElement('div');
  rootEl.id = 'sag';
  rootEl.setAttribute('role', 'dialog');
  rootEl.setAttribute('aria-label', 'Service agreement');
  rootEl.innerHTML = '<header class="no-print"><button type="button" class="x" id="sag_x" aria-label="Close">&times;</button><b>Service Agreement</b></header><div class="bd" id="sag_bd"></div>';
  document.body.appendChild(rootEl);

  var state = { kind: 'insurance', ctx: null, pads: {}, stamps: {}, depositTouched: false, file: null };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ymdNow() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
  }
  function stampNow() {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date()) + ' CT';
  }
  function paras(arr) {
    return arr.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
  }

  function bodyHtml(fields) {
    var ins = state.kind !== 'cash';
    return '<div class="seg no-print" role="tablist"><button type="button" id="sag_ins"' + (ins ? ' class="on"' : '') + ' aria-pressed="' + (ins ? 'true' : 'false') + '">Insurance</button><button type="button" id="sag_cash"' + (!ins ? ' class="on"' : '') + ' aria-pressed="' + (!ins ? 'true' : 'false') + '">Cash / Retail</button></div>' +
      '<div class="card"><h2>Service Agreement</h2><p class="kind" id="sag_kind">' + (ins ? 'INSURANCE' : 'CASH / RETAIL') + '</p><p class="fine">' + esc(L.OFFICE.line) + '</p></div>' +
      '<div class="card"><label for="sag_clients">Client(s)</label><input id="sag_clients" data-k="clients" value="' + esc(fields.clients) + '">' +
      '<div class="row2"><div><label for="sag_tel">Tel</label><input id="sag_tel" data-k="tel" type="tel" value="' + esc(fields.tel) + '"></div><div><label for="sag_alt">Tel Alt</label><input id="sag_alt" data-k="telAlt" type="tel" value="' + esc(fields.telAlt) + '"></div></div>' +
      '<label for="sag_email">Email</label><input id="sag_email" data-k="email" type="email" value="' + esc(fields.email) + '">' +
      '<label for="sag_street">Street</label><input id="sag_street" data-k="street" value="' + esc(fields.street) + '"><button type="button" class="go alt" id="sag_change">Change address</button>' +
      '<div class="row2"><div><label for="sag_city">City</label><input id="sag_city" data-k="city" value="' + esc(fields.city) + '"></div><div><label for="sag_state">State</label><input id="sag_state" data-k="state" value="' + esc(fields.state || 'TX') + '"></div></div>' +
      '<label for="sag_zip">Zip</label><input id="sag_zip" data-k="zip" inputmode="numeric" value="' + esc(fields.zip) + '">' +
      '<label for="sag_rep">Varro Representative</label><input id="sag_rep" data-k="repName" value="' + esc(fields.repName) + '">' +
      '<label for="sag_reptel">Varro Representative Tel</label><input id="sag_reptel" data-k="repTel" type="tel" value="' + esc(fields.repTel) + '"><p class="fine">Office ' + esc(L.OFFICE.tel) + ' · ' + esc(L.OFFICE.place) + '</p></div>' +
      '<div class="card' + (ins ? '' : ' hide') + '" id="sag_job_ins">' +
      '<label for="sag_insco">Insurance Co</label><input id="sag_insco" data-k="insuranceCo" value="' + esc(fields.insuranceCo) + '">' +
      '<div class="row2"><div><label for="sag_pol">Policy No</label><input id="sag_pol" data-k="policyNo" value="' + esc(fields.policyNo) + '"></div><div><label for="sag_claim">Claim No</label><input id="sag_claim" data-k="claimNo" value="' + esc(fields.claimNo) + '"></div></div>' +
      '<label for="sag_dol">DATE OF LOSS</label><input id="sag_dol" data-k="dateOfLoss" value="' + esc(fields.dateOfLoss) + '">' +
      '<label for="sag_adj">ADJUSTER NAME/NUMBER</label><input id="sag_adj" data-k="adjusterName" value="' + esc(fields.adjusterName) + '">' +
      '<label for="sag_meet">ADJUSTER MEETING</label><input id="sag_meet" data-k="adjusterMeeting" value="' + esc(fields.adjusterMeeting) + '"></div>' +
      '<div class="card' + (ins ? ' hide' : '') + '" id="sag_job_cash">' +
      '<label for="sag_price">Contract Price $</label><input id="sag_price" data-k="contractPrice" inputmode="decimal" value="' + esc(fields.contractPrice) + '">' +
      '<label for="sag_dep">Deposit $</label><input id="sag_dep" data-k="deposit" inputmode="decimal" value="' + esc(fields.deposit) + '"><p class="fine">Helper fills 50% for a 50/30/20 draw. Change it if the proposal says something else.</p>' +
      '<label for="sag_pay">Payment Method</label><input id="sag_pay" data-k="paymentMethod" value="' + esc(fields.paymentMethod) + '" placeholder="Check, card, or financing">' +
      '<label>OPTION SELECTED</label><div class="opts" id="sag_opts">' + L.OPTIONS.map(function (o) { return '<button type="button" data-opt="' + o + '"' + (fields.option === o ? ' class="on"' : '') + '>' + o + '</button>'; }).join('') + '</div>' +
      '<label for="sag_prop">PROPOSAL NO.</label><input id="sag_prop" data-k="proposalNo" value="' + esc(fields.proposalNo) + '">' +
      '<label for="sag_prod">PRODUCT / SYSTEM</label><input id="sag_prod" data-k="product" value="' + esc(fields.product) + '">' +
      '<label for="sag_start">ESTIMATED START</label><input id="sag_start" data-k="estimatedStart" value="' + esc(fields.estimatedStart) + '"></div>' +
      '<div class="card terms' + (ins ? '' : ' hide') + '" id="sag_terms_ins"><b>Terms &amp; Conditions</b>' + paras(L.INSURANCE_TERMS) +
      '<div class="plain"><b>' + esc(L.INSURANCE_PLAIN_TITLE) + '</b>' + paras(L.INSURANCE_PLAIN) + '</div>' +
      '<p><b>Texas deductible law</b></p><p>' + esc(L.DEDUCTIBLE) + '</p><p>' + esc(L.ADDITIONAL) + '</p><p>' + esc(L.ACCEPTANCE) + '</p><p class="void">' + esc(L.VOID_LINE) + '</p></div>' +
      '<div class="card terms' + (ins ? ' hide' : '') + '" id="sag_terms_cash"><b>Terms &amp; Conditions</b>' + paras(L.CASH_TERMS) +
      '<div class="plain"><b>' + esc(L.CASH_PLAIN_TITLE) + '</b>' + paras(L.CASH_PLAIN) + '</div>' +
      '<p><b>Notice of Right to Cancel (Texas 3-Day Rescission — TX Bus. &amp; Com. Code Ch. 601)</b></p><p>' + esc(L.CANCEL) + '</p>' +
      '<p>' + esc(L.ADDITIONAL) + '</p><p>' + esc(L.ACCEPTANCE) + '</p></div>' +
      '<div class="card no-print" id="sag_sign"><label>Homeowner Signature</label><canvas id="sag_owner" width="640" height="200"></canvas><div class="stamp" id="sag_owner_at"></div><button type="button" class="go alt" id="sag_owner_clear">Clear homeowner signature</button>' +
      '<label>Varro Representative Signature</label><canvas id="sag_repad" width="640" height="200"></canvas><div class="stamp" id="sag_rep_at"></div><button type="button" class="go alt" id="sag_rep_clear">Clear rep signature</button>' +
      '<label style="display:flex;gap:8px;align-items:flex-start;font-size:14px;color:#1c1917;margin-top:12px"><input id="sag_consent" type="checkbox" style="width:22px;height:22px;min-height:22px"> I agree to sign this electronically. This signature is the same as signing on paper.</label>' +
      '<p class="err" id="sag_err"></p><button type="button" class="go" id="sag_done_btn">Complete &amp; build PDF</button></div>' +
      '<div class="card no-print hide" id="sag_after"><p><b id="sag_saved"></b></p><p class="fine" id="sag_audit"></p>' +
      '<button type="button" class="go" id="sag_share">Text / Share PDF</button>' +
      '<button type="button" class="go alt" id="sag_dl">Download PDF</button>' +
      '<button type="button" class="go alt" id="sag_sms">Open SMS to Homeowner</button>' +
      '<p class="fine" id="sag_share_note"></p></div>';
  }

  function readFields() {
    var f = { kind: state.kind, option: state.option || '' };
    [].forEach.call(document.querySelectorAll('#sag [data-k]'), function (el) { f[el.getAttribute('data-k')] = el.value; });
    return f;
  }
  function jpegOf(canvas) {
    var c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    var x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(canvas, 0, 0);
    var bin = atob(c.toDataURL('image/jpeg', 0.72).split(',')[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return { bytes: arr, w: c.width, h: c.height };
  }
  function bindPad(id, stampId) {
    var canvas = document.getElementById(id);
    var ctx = canvas.getContext('2d');
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1c1917';
    var drawing = false, dirty = false;
    function pos(e) {
      var r = canvas.getBoundingClientRect();
      return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
    }
    canvas.addEventListener('pointerdown', function (e) {
      drawing = true; dirty = true;
      if (!state.stamps[id]) state.stamps[id] = stampNow();
      var at = document.getElementById(stampId);
      if (at) at.textContent = state.stamps[id];
      var p = pos(e);
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drawing) return;
      var p = pos(e);
      ctx.lineTo(p.x, p.y); ctx.stroke();
      e.preventDefault();
    });
    canvas.addEventListener('pointerup', function () { drawing = false; });
    canvas.addEventListener('pointercancel', function () { drawing = false; });
    return {
      empty: function () { return !dirty; },
      clear: function () { ctx.clearRect(0, 0, canvas.width, canvas.height); dirty = false; state.stamps[id] = ''; var at = document.getElementById(stampId); if (at) at.textContent = ''; }
    };
  }

  function applyKind(kind) {
    var prev = readFields();
    state.kind = kind === 'cash' ? 'cash' : 'insurance';
    var kindEl = document.getElementById('sag_kind');
    if (kindEl) kindEl.textContent = state.kind === 'cash' ? 'CASH / RETAIL' : 'INSURANCE';
    var insOn = state.kind !== 'cash';
    document.getElementById('sag_ins').classList.toggle('on', insOn);
    document.getElementById('sag_cash').classList.toggle('on', !insOn);
    document.getElementById('sag_ins').setAttribute('aria-pressed', insOn ? 'true' : 'false');
    document.getElementById('sag_cash').setAttribute('aria-pressed', insOn ? 'false' : 'true');
    document.getElementById('sag_job_ins').classList.toggle('hide', !insOn);
    document.getElementById('sag_terms_ins').classList.toggle('hide', !insOn);
    document.getElementById('sag_job_cash').classList.toggle('hide', insOn);
    document.getElementById('sag_terms_cash').classList.toggle('hide', insOn);
    Object.keys(prev).forEach(function (k) {
      if (k === 'kind' || k === 'option') return;
      var el = document.querySelector('#sag [data-k="' + k + '"]');
      if (el && document.activeElement !== el) el.value = prev[k];
    });
  }

  function wire() {
    var change = document.getElementById('sag_change');
    if (change) change.onclick = function () { if (window.focusAddressSearch) focusAddressSearch(); };
    document.getElementById('sag_ins').onclick = function () { applyKind('insurance'); };
    document.getElementById('sag_cash').onclick = function () { applyKind('cash'); };
    state.pads.owner = bindPad('sag_owner', 'sag_owner_at');
    state.pads.rep = bindPad('sag_repad', 'sag_rep_at');
    document.getElementById('sag_owner_clear').onclick = function () { state.pads.owner.clear(); };
    document.getElementById('sag_rep_clear').onclick = function () { state.pads.rep.clear(); };
    var price = document.getElementById('sag_price');
    var dep = document.getElementById('sag_dep');
    state.depositTouched = !!dep.value;
    price.addEventListener('input', function () {
      if (!state.depositTouched) dep.value = L.depositSuggest(price.value);
    });
    dep.addEventListener('input', function () { state.depositTouched = true; });
    [].forEach.call(document.querySelectorAll('#sag_opts button'), function (b) {
      b.onclick = function () {
        state.option = b.getAttribute('data-opt');
        [].forEach.call(document.querySelectorAll('#sag_opts button'), function (x) { x.classList.toggle('on', x === b); });
      };
    });
    document.getElementById('sag_done_btn').onclick = finish;
    document.getElementById('sag_share').onclick = sharePdf;
    document.getElementById('sag_dl').onclick = downloadPdf;
    document.getElementById('sag_sms').onclick = smsPdf;
  }

  function finish() {
    var fields = readFields();
    fields.option = state.option || '';
    var marks = {
      ownerSign: state.pads.owner && !state.pads.owner.empty(),
      repSign: state.pads.rep && !state.pads.rep.empty(),
      consent: document.getElementById('sag_consent').checked
    };
    var check = L.validate(fields, marks);
    var err = document.getElementById('sag_err');
    if (!check.ok) {
      err.textContent = 'Still needed: ' + check.missing.join(', ') + '.';
      return;
    }
    err.textContent = '';
    var id = 'VA-' + ymdNow().replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();
    var signedAt = stampNow();
    var meta = {
      id: id, signedAt: signedAt, ymd: ymdNow(),
      ownerSignedAt: state.stamps.sag_owner || signedAt,
      repSignedAt: state.stamps.sag_repad || signedAt,
      ownerImage: jpegOf(document.getElementById('sag_owner')),
      repImage: jpegOf(document.getElementById('sag_repad'))
    };
    var blocks = L.agreementBlocks(fields, meta);
    var bytes;
    try { bytes = Pdf.buildPdf(blocks); }
    catch (e) {
      err.textContent = 'Could not build the PDF on this phone. Use the print dialog instead.';
      var printBtn = document.createElement('button');
      printBtn.type = 'button'; printBtn.className = 'go alt'; printBtn.textContent = 'Print / Save as PDF';
      printBtn.onclick = function () { window.print(); };
      err.after(printBtn);
      return;
    }
    state.bytes = bytes;
    state.filename = L.pdfFilename(fields, meta.ymd);
    state.fields = fields;
    state.meta = meta;
    document.getElementById('sag_sign').classList.add('hide');
    document.getElementById('sag_after').classList.remove('hide');
    document.getElementById('sag_saved').textContent = 'Signed. ' + state.filename;
    document.getElementById('sag_audit').textContent = 'Agreement ' + id + ' · ' + signedAt;
    if (state.ctx && state.ctx.onSigned) {
      state.ctx.onSigned({
        id: id, kind: fields.kind, signedAt: signedAt, filename: state.filename, fields: fields, ymd: meta.ymd
      });
    }
  }
  function blob() { return new Blob([state.bytes], { type: 'application/pdf' }); }
  function downloadPdf() {
    if (!state.bytes) return;
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob());
    a.download = state.filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function smsPdf() {
    var tel = String((state.fields && state.fields.tel) || '').replace(/[^\d+]/g, '');
    var text = 'Signed Varro Restoration service agreement ' + (state.meta ? state.meta.id : '') + ' (' + (state.meta ? state.meta.ymd : '') + ').';
    window.location.href = 'sms:' + tel + '?&body=' + encodeURIComponent(text);
  }
  function sharePdf() {
    var note = document.getElementById('sag_share_note');
    if (!state.bytes) return;
    var file = new File([blob()], state.filename, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
      navigator.share({ files: [file], title: 'Varro Service Agreement', text: 'Signed service agreement from Varro Restoration.' }).catch(function () {});
      if (note) note.textContent = 'Your phone should open Messages with the PDF attached.';
      return;
    }
    if (note) note.textContent = 'This browser cannot attach a file to a text. The message opens instead, and Download PDF saves the file.';
    smsPdf();
  }

  function open(ctx) {
    state.ctx = ctx || {};
    state.kind = 'insurance';
    state.option = '';
    state.stamps = {};
    state.bytes = null;
    var here = window.CurrentProperty && CurrentProperty.get();
    var fields = L.prefill({
      kind: 'insurance',
      lead: ctx.lead || {},
      address: (ctx.house && ctx.house.addr) || (ctx.lead && ctx.lead.address) || (here && here.address) || '',
      ownerName: ctx.ownerName || (ctx.lead && ctx.lead.ownerName) || (here && here.owner) || '',
      repName: ctx.repName || '',
      repTel: ctx.repTel || '',
      hail: ctx.hail || (ctx.lead && ctx.lead.hail) || null
    });
    if (ctx.lead && ctx.lead.option) { fields.option = ctx.lead.option; state.option = ctx.lead.option; }
    document.getElementById('sag_bd').innerHTML = bodyHtml(fields);
    wire();
    rootEl.classList.add('on');
    document.body.style.overflow = 'hidden';
  }
  function close() {
    rootEl.classList.remove('on');
    document.body.style.overflow = '';
  }
  document.getElementById('sag_x').onclick = close;
  window.ServiceAgreement = { open: open, close: close };
})();
