/* Proposal estimate preview. Export PDF opens this preview first. */
(function () {
  if (window.ProposalEstimate) return;
  var L = window.ProposalEstimateLogic;
  if (!L) return;

  var css = document.createElement('style');
  css.textContent = '' +
    '#pev{position:fixed;inset:0;z-index:4600;background:#E8E4DC;display:none;flex-direction:column;color:#1c1917;font:16px/1.4 system-ui,-apple-system,sans-serif}' +
    '#pev.on{display:flex}' +
    '#pev header{display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) 12px 8px;background:#0A2748;color:#fff}' +
    '#pev header b{flex:1;font-size:17px}' +
    '#pev .x{border:0;background:rgba(255,255,255,.12);color:#fff;width:40px;height:40px;border-radius:12px;font-size:22px}' +
    '#pev .pages{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 10px 8px}' +
    '#pev canvas{display:block;width:100%;height:auto;background:#fff;border-radius:8px;box-shadow:0 8px 24px rgba(16,24,40,.16);margin:0 auto 12px}' +
    '#pev .dock{background:#fff;border-top:1px solid #e7e5e4;padding:10px 12px calc(10px + env(safe-area-inset-bottom));}' +
    '#pev .pricebar{display:flex;gap:8px;align-items:center;margin-bottom:8px}' +
    '#pev .pricebar input[type=text]{flex:1;min-height:48px;border:1px solid #e7e5e4;border-radius:12px;padding:8px 12px;font:16px inherit}' +
    '#pev .confirm{display:flex;gap:8px;align-items:flex-start;font-size:14px;font-weight:700;margin:0 0 8px}' +
    '#pev .confirm input{width:22px;height:22px;margin-top:2px}' +
    '#pev .acts{display:grid;grid-template-columns:1fr 1fr;gap:8px}' +
    '#pev .acts button,#pev .editbtn{min-height:48px;border-radius:12px;font-weight:800;font-size:15px}' +
    '#pev .navy{background:#0A2748;color:#fff;border:0}' +
    '#pev .ghost,#pev .acts .ghost,#pev .editbtn.ghost{background:#fff;color:#0A2748;border:1px solid #d6d3d1}' +
    '#pev .editbtn{width:100%;margin-bottom:8px}' +
    '#pev .hint{font-size:12px;color:#78716c;margin:0 0 8px}' +
    '#pev .pev-sheet{display:none;position:fixed;left:0;right:0;top:0;bottom:0;width:100%;height:100%;max-height:none;background:rgba(15,23,42,.45);z-index:6;align-items:flex-end;transform:none;padding:0;margin:0;border-radius:0;overflow:hidden}' +
    '#pev .pev-sheet.on{display:flex}' +
    '#pev.editing .dock{visibility:hidden}' +
    '#pev .panel{background:#fff;width:100%;max-height:92%;overflow:auto;border-radius:16px 16px 0 0;padding:14px 12px calc(16px + env(safe-area-inset-bottom))}' +
    '#pev label{display:block;font-size:12px;font-weight:700;color:#57534e;margin:8px 0 4px}' +
    '#pev .panel input,#pev .panel select,#pev .panel textarea{width:100%;box-sizing:border-box;min-height:48px;border:1px solid #e7e5e4;border-radius:12px;padding:8px 12px;font:16px inherit;background:#fff}' +
    '#pev .row2{display:flex;gap:8px}#pev .row2>*{flex:1;min-width:0}' +
    '#pev .scope-item{border:1px solid #eee;border-radius:12px;padding:8px;margin:0 0 8px}' +
    '#pev .scope-item button{border:0;background:transparent;color:#b91c1c;font-weight:800}' +
    '#pev .note{font-size:12px;color:#57534e}';
  document.head.appendChild(css);

  var rootEl = document.createElement('div');
  rootEl.id = 'pev';
  rootEl.setAttribute('role', 'dialog');
  rootEl.setAttribute('aria-label', 'Proposal estimate preview');
  rootEl.innerHTML = '<header><button type="button" class="x" id="pev_x" aria-label="Close">&times;</button><b>Proposal Estimate</b></header>' +
    '<div class="pages" id="pev_pages"></div>' +
    '<div class="dock">' +
    '<p class="hint" id="pev_hint">Pricing will be confirmed on site.</p>' +
    '<div class="pricebar"><input id="pev_price" type="text" inputmode="decimal" placeholder="On-site price"></div>' +
    '<button type="button" class="editbtn navy" id="pev_confirm">Confirm this price for the PDF</button>' +
    '<label class="confirm"><input id="pev_confirmed" type="checkbox"> Pricing confirmed on site</label>' +
    '<button type="button" class="editbtn ghost" id="pev_edit">Edit customer details or scope</button>' +
    '<div class="acts"><button type="button" class="navy" id="pev_share">Share PDF</button><button type="button" class="ghost" id="pev_sms">Text</button>' +
    '<button type="button" class="ghost" id="pev_dl">Download PDF</button><button type="button" class="ghost" id="pev_photo">Add front photo</button></div>' +
    '<input id="pev_file" type="file" accept="image/*" hidden></div>' +
    '<div class="pev-sheet" id="pev_sheet"><div class="panel" id="pev_panel"></div></div>';
  document.body.appendChild(rootEl);

  var state = { fields: null, assets: {}, built: null, fontsReady: null };

  function ymdNow() {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date());
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function loadFonts() {
    if (state.fontsReady) return state.fontsReady;
    var fonts = window.ProposalFonts || {};
    var jobs = [];
    function face(name, rec) {
      if (!rec || !rec.bytes || typeof FontFace === 'undefined') return;
      var buf = rec.bytes.buffer.slice(rec.bytes.byteOffset, rec.bytes.byteOffset + rec.bytes.byteLength);
      var ff = new FontFace(name, buf);
      jobs.push(ff.load().then(function (loaded) { document.fonts.add(loaded); }).catch(function () {}));
    }
    face('Lato', fonts.lato);
    face('LatoBold', fonts.latoBold);
    face('LatoItalic', fonts.latoItalic);
    face('PlayfairSC', fonts.playfair);
    state.fontsReady = Promise.all(jobs).then(function () { return fonts; });
    return state.fontsReady;
  }
  function loadJpeg(url) {
    var v = window.VARRO_ASSET_V || '20261230r';
    return fetch(url + (url.indexOf('?') >= 0 ? '&' : '?') + 'v=' + v).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
      var bytes = new Uint8Array(buf);
      var size = window.PdfLite && PdfLite.jpegSize ? PdfLite.jpegSize(bytes) : { w: 1, h: 1 };
      return { bytes: bytes, w: size.w, h: size.h };
    });
  }
  function loadLogo() {
    if (state.assets.logo) return Promise.resolve(state.assets.logo);
    return loadJpeg('assets/varro-logo.jpg').then(function (logo) {
      state.assets.logo = logo;
      return logo;
    }).catch(function () { return null; });
  }
  function loadDefaultPhoto() {
    if (state.assets.defaultPhoto) return Promise.resolve(state.assets.defaultPhoto);
    return loadJpeg('assets/illustrative-roof.jpg').then(function (photo) {
      state.assets.defaultPhoto = photo;
      return photo;
    }).catch(function () { return null; });
  }
  function jpegFromFile(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var max = 1400;
        var scale = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        var x = c.getContext('2d');
        x.fillStyle = '#fff';
        x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 0, 0, c.width, c.height);
        var bin = atob(c.toDataURL('image/jpeg', 0.82).split(',')[1]);
        var arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        URL.revokeObjectURL(url);
        resolve({ bytes: arr, w: c.width, h: c.height, url: c.toDataURL('image/jpeg', 0.82) });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('photo')); };
      img.src = url;
    });
  }
  function cssFont(font, size) {
    if (font === 'playfair') return '700 ' + size + 'px PlayfairSC, "Times New Roman", serif';
    if (font === 'latoBold') return '700 ' + size + 'px LatoBold, Lato, sans-serif';
    if (font === 'latoItalic') return 'italic 400 ' + size + 'px LatoItalic, Lato, sans-serif';
    return '400 ' + size + 'px Lato, sans-serif';
  }
  function drawPage(canvas, ops, images) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cssW = canvas.clientWidth || 360;
    var cssH = cssW * 792 / 612;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.height = cssH + 'px';
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr * cssW / 612, 0, 0, dpr * cssW / 612, 0, 0);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 612, 792);
    function yUp(y) { return 792 - y; }
    (ops || []).forEach(function (op) {
      if (!op) return;
      if (op.op === 'rect') {
        if (op.fill) { ctx.fillStyle = 'rgb(' + op.fill.join(',') + ')'; ctx.fillRect(op.x, yUp(op.y + op.h), op.w, op.h); }
        if (op.stroke) { ctx.strokeStyle = 'rgb(' + op.stroke.join(',') + ')'; ctx.lineWidth = op.lineWidth || 1; ctx.strokeRect(op.x, yUp(op.y + op.h), op.w, op.h); }
      } else if (op.op === 'roundRect') {
        var x = op.x, y = yUp(op.y + op.h), w = op.w, h = op.h, r = op.r || 6;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
        else ctx.rect(x, y, w, h);
        if (op.fill) { ctx.fillStyle = 'rgb(' + op.fill.join(',') + ')'; ctx.fill(); }
        if (op.stroke) { ctx.strokeStyle = 'rgb(' + op.stroke.join(',') + ')'; ctx.lineWidth = op.lineWidth || 1; ctx.stroke(); }
      } else if (op.op === 'line') {
        ctx.strokeStyle = 'rgb(' + (op.color || [0, 0, 0]).join(',') + ')';
        ctx.lineWidth = op.width || 1;
        ctx.beginPath(); ctx.moveTo(op.x1, yUp(op.y1)); ctx.lineTo(op.x2, yUp(op.y2)); ctx.stroke();
      } else if (op.op === 'text') {
        ctx.fillStyle = 'rgb(' + (op.color || [28, 25, 23]).join(',') + ')';
        ctx.font = cssFont(op.font, op.size || 10);
        ctx.textAlign = op.align || 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(op.text || '', op.x, yUp(op.y));
      } else if ((op.op === 'image' || op.op === 'clipImage') && op.bytes) {
        var img = images[op.bytes];
        if (!img) return;
        ctx.save();
        if (op.op === 'clipImage') {
          ctx.beginPath(); ctx.rect(op.x, yUp(op.y + op.h), op.w, op.h); ctx.clip();
          var dw = op.drawW || op.w, dh = op.drawH || op.h;
          ctx.drawImage(img, op.x + (op.w - dw) / 2, yUp(op.y + (op.h + dh) / 2), dw, dh);
        } else {
          ctx.drawImage(img, op.x, yUp(op.y + (op.drawH || op.h)), op.drawW || op.w, op.drawH || op.h);
        }
        ctx.restore();
      }
    });
  }
  function imageMap(pages) {
    var jobs = [];
    var map = {};
    (pages || []).forEach(function (ops) {
      (ops || []).forEach(function (op) {
        if (!op || !op.bytes || map[op.bytes]) return;
        map[op.bytes] = true;
        jobs.push(new Promise(function (resolve) {
          var blob = new Blob([op.bytes], { type: 'image/jpeg' });
          var url = URL.createObjectURL(blob);
          var img = new Image();
          img.onload = function () { map[op.bytes] = img; URL.revokeObjectURL(url); resolve(); };
          img.onerror = function () { URL.revokeObjectURL(url); resolve(); };
          img.src = url;
        }));
      });
    });
    return Promise.all(jobs).then(function () { return map; });
  }
  function rebuild() {
    state.rebuildPromise = rebuildNow();
    return state.rebuildPromise;
  }
  function rebuildNow() {
    state.fields.date = state.fields.date || ymdNow();
    state.assets.fonts = window.ProposalFonts;
    state.built = L.build(state.fields, state.assets);
    var hint = document.getElementById('pev_hint');
    hint.textContent = state.built.confirmed ? ('Confirmed total ' + L.moneyText(state.built.total) + '.') : (state.fields.price ? ('Estimate price $' + state.fields.price + ' is filled in. Confirm it to put it on the PDF.') : L.UNCONFIRMED);
    if (document.activeElement !== document.getElementById('pev_price')) document.getElementById('pev_price').value = state.fields.price || '';
    document.getElementById('pev_confirmed').checked = !!state.fields.pricingConfirmed && state.built.confirmed;
    var confirmBtn = document.getElementById('pev_confirm');
    if (confirmBtn) confirmBtn.textContent = state.built.confirmed ? 'Price confirmed for the PDF' : ('Confirm ' + (state.fields.price ? '$' + state.fields.price : 'this price') + ' for the PDF');
    return imageMap(state.built.pages).then(function (images) {
      var box = document.getElementById('pev_pages');
      box.innerHTML = '';
      state.built.pages.forEach(function (ops) {
        var canvas = document.createElement('canvas');
        box.appendChild(canvas);
        drawPage(canvas, ops, images);
      });
      requestAnimationFrame(function () {
        var canvases = box.querySelectorAll('canvas');
        state.built.pages.forEach(function (ops, i) {
          if (canvases[i]) drawPage(canvases[i], ops, images);
        });
      });
    });
  }
  function blob() { return new Blob([state.built.bytes], { type: 'application/pdf' }); }
  function pdfReady() {
    return state.built && state.built.bytes && state.built.bytes.length > 100 && state.built.bytes[0] === 0x25;
  }
  function ensureBuilt() {
    if (state.rebuildPromise) return state.rebuildPromise;
    return rebuild();
  }
  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function downloadPdf() {
    ensureBuilt().then(function () {
      if (!pdfReady()) return;
      var url = URL.createObjectURL(blob());
      if (isIOS()) {
        window.open(url, '_blank');
        setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
        return;
      }
      var a = document.createElement('a');
      a.href = url;
      a.download = state.built.filename;
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 500);
    });
  }
  function smsPdf() {
    ensureBuilt().then(function () {
      if (!pdfReady()) return;
      var file = new File([blob()], state.built.filename, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        navigator.share({ files: [file], title: state.built.shareTitle, text: state.built.shareText }).catch(function () {});
        return;
      }
      var tel = String((state.fields && state.fields.tel) || '').replace(/[^\d+]/g, '');
      window.location.href = 'sms:' + tel + '?&body=' + encodeURIComponent(state.built.shareText);
    });
  }
  function sharePdf() {
    ensureBuilt().then(function () {
      if (!pdfReady()) return;
      var file = new File([blob()], state.built.filename, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        navigator.share({ files: [file], title: state.built.shareTitle, text: state.built.shareText }).catch(function () {});
        return;
      }
      downloadPdf();
    });
  }
  function editSheet() {
    var f = state.fields;
    var panel = document.getElementById('pev_panel');
    panel.innerHTML = '<b>Customer and scope</b>' +
      '<label>Homeowner</label><input id="pev_clients" value="' + esc(f.clients) + '">' +
      '<div class="row2"><div><label>Email</label><input id="pev_email" type="email" value="' + esc(f.email) + '"></div>' +
      '<div><label>Phone</label><input id="pev_tel" type="tel" value="' + esc(f.tel) + '"></div></div>' +
      '<label>Street</label><input id="pev_street" value="' + esc(f.street) + '">' +
      '<div class="row2"><div><label>City</label><input id="pev_city" value="' + esc(f.city) + '"></div>' +
      '<div><label>ZIP</label><input id="pev_zip" value="' + esc(f.zip) + '"></div></div>' +
      '<label>Job type</label><select id="pev_job">' + L.JOBS.map(function (j) { return '<option value="' + j.id + '"' + (f.jobType === j.id ? ' selected' : '') + '>' + j.label + '</option>'; }).join('') + '</select>' +
      '<label>Shingle system</label><select id="pev_sys">' + L.SYSTEMS.map(function (j) { return '<option value="' + j.id + '"' + (f.system === j.id ? ' selected' : '') + '>' + j.label + '</option>'; }).join('') + '</select>' +
      '<label>Other system</label><input id="pev_other" value="' + esc(f.systemOther) + '">' +
      '<label>Shingle color</label><input id="pev_color" value="' + esc(f.color) + '" placeholder="Selected with homeowner">' +
      '<label>Validity (days, optional)</label><input id="pev_valid" inputmode="numeric" value="' + esc(f.validityDays) + '">' +
      '<label>Representative</label><input id="pev_rep" value="' + esc(f.repName) + '">' +
      '<label>Included scope</label><div id="pev_scope"></div>' +
      '<button type="button" class="editbtn ghost" id="pev_add">Add scope item</button>' +
      '<p class="note">Customer prices usually end in 7. A confirmed on-site price is kept as entered.</p>' +
      '<button type="button" class="editbtn navy" id="pev_save">Save and update preview</button>' +
      '<button type="button" class="editbtn ghost" id="pev_cancel">Cancel</button>';
    function paintScope(items) {
      document.getElementById('pev_scope').innerHTML = items.map(function (it, i) {
        return '<div class="scope-item"><input data-t="' + i + '" value="' + esc(it.title) + '"><textarea data-d="' + i + '" rows="2">' + esc(it.detail) + '</textarea><button type="button" data-x="' + i + '">Remove</button></div>';
      }).join('');
      [].forEach.call(panel.querySelectorAll('[data-x]'), function (b) {
        b.onclick = function () {
          items.splice(+b.getAttribute('data-x'), 1);
          paintScope(items);
        };
      });
    }
    var items = (f.scope || []).map(function (it) { return { title: it.title, detail: it.detail }; });
    paintScope(items);
    document.getElementById('pev_add').onclick = function () { items.push({ title: '', detail: '' }); paintScope(items); };
    document.getElementById('pev_cancel').onclick = function () { document.getElementById('pev_sheet').classList.remove('on'); rootEl.classList.remove('editing'); };
    document.getElementById('pev_save').onclick = function () {
      var nextScope = [];
      items.forEach(function (_, i) {
        var t = panel.querySelector('[data-t="' + i + '"]');
        var d = panel.querySelector('[data-d="' + i + '"]');
        if (t && t.value.trim()) nextScope.push({ title: t.value, detail: d ? d.value : '' });
      });
      var jobType = document.getElementById('pev_job').value;
      var system = document.getElementById('pev_sys').value;
      if (jobType !== f.jobType && (!nextScope.length || JSON.stringify(nextScope) === JSON.stringify(f.scope))) {
        nextScope = L.defaultScope(jobType, L.systemLabel(system, document.getElementById('pev_other').value));
      }
      state.fields = L.applyScopeChange(state.fields, {
        clients: document.getElementById('pev_clients').value,
        email: document.getElementById('pev_email').value,
        tel: document.getElementById('pev_tel').value,
        street: document.getElementById('pev_street').value,
        city: document.getElementById('pev_city').value,
        zip: document.getElementById('pev_zip').value,
        jobType: jobType,
        system: system,
        systemOther: document.getElementById('pev_other').value,
        color: document.getElementById('pev_color').value,
        validityDays: document.getElementById('pev_valid').value,
        repName: document.getElementById('pev_rep').value,
        scope: nextScope
      });
      document.getElementById('pev_sheet').classList.remove('on');
      rootEl.classList.remove('editing');
      rebuild();
    };
    document.getElementById('pev_sheet').classList.add('on');
    rootEl.classList.add('editing');
  }

  function open(ctx) {
    ctx = ctx || {};
    var here = window.CurrentProperty && CurrentProperty.get();
    state.fields = L.prefill({
      lead: ctx.lead || {},
      report: ctx.report || {},
      estimate: ctx.estimate || (ctx.report && ctx.report.estimate) || null,
      address: ctx.address || (ctx.report && ctx.report.address) || (ctx.house && ctx.house.addr) || (here && here.address) || '',
      ownerName: ctx.ownerName || (here && here.owner) || '',
      email: ctx.email || '',
      tel: ctx.tel || '',
      repName: ctx.repName || '',
      date: ymdNow()
    });
    state.assets.photo = null;
    rootEl.classList.add('on');
    document.body.style.overflow = 'hidden';
    document.getElementById('pev_pages').innerHTML = '<p class="hint" style="color:#fff;padding:20px">Building proposal preview…</p>';
    Promise.all([loadFonts(), loadLogo(), loadDefaultPhoto()]).then(function () { return rebuild(); });
  }
  function close() {
    rootEl.classList.remove('on');
    rootEl.classList.remove('editing');
    document.body.style.overflow = '';
    document.getElementById('pev_sheet').classList.remove('on');
  }

  document.getElementById('pev_x').onclick = close;
  document.getElementById('pev_edit').onclick = editSheet;
  document.getElementById('pev_share').onclick = sharePdf;
  document.getElementById('pev_sms').onclick = smsPdf;
  document.getElementById('pev_dl').onclick = downloadPdf;
  document.getElementById('pev_photo').onclick = function () { document.getElementById('pev_file').click(); };
  document.getElementById('pev_file').onchange = function () {
    var file = this.files && this.files[0];
    this.value = '';
    if (!file) return;
    jpegFromFile(file).then(function (photo) {
      state.assets.photo = photo;
      rebuild();
    });
  };
  document.getElementById('pev_price').addEventListener('input', function () {
    state.fields = L.applyPriceChange(state.fields, this.value);
    document.getElementById('pev_confirmed').checked = false;
    rebuild();
  });
  function setConfirmed(on) {
    state.fields.pricingConfirmed = !!on;
    if (on && L.confirmedPrice({ price: state.fields.price, pricingConfirmed: true }) == null) state.fields.pricingConfirmed = false;
    rebuild();
  }
  document.getElementById('pev_confirmed').onchange = function () { setConfirmed(this.checked); };
  document.getElementById('pev_confirm').onclick = function () { setConfirmed(!state.fields.pricingConfirmed); };

  window.ProposalEstimate = { open: open, close: close };
})();
