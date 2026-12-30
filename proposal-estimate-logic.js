/* Varro proposal estimate: confirmed on-site pricing, scope, and page layout. */
(function (root) {
  var COMPANY = {
    name: 'Varro Restoration',
    legal: 'Creative Dynamics LLC dba Varro Restoration',
    phone: '(214) 267-8116',
    email: 'chris@varrorestoration.com',
    website: 'varrorestoration.com',
    area: 'Serving DFW',
    tagline: 'Roofing | Restoration | Renovations'
  };
  var NAVY = [10, 39, 72];
  var GOLD = [183, 138, 42];
  var INK = [31, 41, 55];
  var MUTED = [107, 114, 128];
  var LINE = [209, 213, 219];
  var CARD = [243, 244, 246];
  var WHITE = [255, 255, 255];
  var JOBS = [
    { id: 'replacement', label: 'Full Roof Replacement' },
    { id: 'repair', label: 'Roof Repair' },
    { id: 'gutters', label: 'Gutters' }
  ];
  var SYSTEMS = [
    { id: 'dynasty', label: 'IKO Dynasty' },
    { id: 'nordic', label: 'IKO Nordic' },
    { id: 'armourshake', label: 'IKO Armourshake' },
    { id: 'other', label: 'Other system' }
  ];
  var PHOTO_PERMISSION = 'Photo permission (optional). We take photos of your project to document the work. With your permission, we may also share some of them in our marketing (website, social media, printed materials). We never show your street address, house number, name, license plates, or people\'s faces, and we would describe the location by city only. Saying no does not affect your project, price, or warranty, and you can change your mind anytime by calling or emailing us.';
  var UNCONFIRMED = 'Pricing will be confirmed on site.';
  var AFTER = 'After confirmation';

  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function usableName(v) {
    var s = clean(v);
    if (!s || /^(unavailable|n\/a|na|none|null|unknown|not listed|not provided)$/i.test(s)) return '';
    return s;
  }
  function money(v) {
    var n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, ''));
    return isFinite(n) ? n : null;
  }
  function moneyText(n) {
    var v = money(n);
    if (v == null) return '';
    return '$' + v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function splitAddress(addr) {
    var raw = clean(addr);
    var parts = raw.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    var street = parts[0] || '';
    var city = parts.length > 1 ? parts[1] : '';
    var state = 'TX';
    var tail = parts.slice(2).join(' ');
    var st = tail.match(/\b([A-Za-z]{2})\b/);
    if (st) state = st[1].toUpperCase();
    var zip = '';
    var z = raw.match(/\b(\d{5})(?:-\d{4})?\b/);
    if (z) zip = z[1];
    return { street: street, city: city, state: state || 'TX', zip: zip };
  }
  function lastName(name) {
    var parts = clean(name).split(' ').filter(Boolean);
    var last = parts.length ? parts[parts.length - 1] : 'Client';
    last = last.replace(/[^A-Za-z0-9-]/g, '');
    return last || 'Client';
  }
  function jobLabel(id) {
    for (var i = 0; i < JOBS.length; i++) if (JOBS[i].id === id) return JOBS[i].label;
    return JOBS[0].label;
  }
  function systemLabel(id, custom) {
    if (id === 'other' && clean(custom)) return clean(custom);
    for (var i = 0; i < SYSTEMS.length; i++) if (SYSTEMS[i].id === id) return SYSTEMS[i].label;
    return SYSTEMS[0].label;
  }
  function warrantyYears(jobType) {
    if (jobType === 'repair' || jobType === 'gutters') return 2;
    return 5;
  }
  function warrantyText(jobType) {
    var years = warrantyYears(jobType);
    if (jobType === 'repair') return 'Workmanship warranty. Varro Restoration provides a ' + years + '-year workmanship warranty on this roof repair.';
    if (jobType === 'gutters') return 'Workmanship warranty. Varro Restoration provides a ' + years + '-year workmanship warranty on this gutter work.';
    return 'Workmanship warranty. Varro Restoration provides a ' + years + '-year workmanship warranty on this full roof replacement.';
  }
  function endIn7(n) {
    var v = money(n);
    if (v == null || v <= 0) return null;
    v = Math.round(v);
    var r = ((v % 10) + 10) % 10;
    if (r === 7) return v;
    var down = r >= 7 ? r - 7 : r + 3;
    var up = r <= 7 ? 7 - r : 17 - r;
    return (up < down || up === down) ? v + up : v - down;
  }
  function proposedPrice(estimate) {
    estimate = estimate || {};
    var high = money(estimate.quoteHigh);
    var low = money(estimate.quoteLow);
    var pick = high != null && high > 0 ? high : low;
    return endIn7(pick);
  }
  function qty(n, unit) {
    var v = money(n);
    if (v == null || v <= 0) return '';
    var text = (Math.round(v * 10) / 10).toString();
    return unit ? text + ' ' + unit : text;
  }
  function scopeFromEstimate(jobType, systemName, estimate) {
    var scope = defaultScope(jobType, systemName);
    estimate = estimate || {};
    if (jobType !== 'replacement' || !estimate || !(estimate.squaresHigh || estimate.squares)) return scope;
    var squares = qty(estimate.squaresHigh || estimate.squares, 'squares');
    var waste = estimate.wastePct ? estimate.wastePct + '% waste included' : '';
    var pitch = clean(estimate.pitchLabel);
    var sizeBits = [squares, waste, pitch ? 'predominant pitch ' + pitch : ''].filter(Boolean).join(', ');
    if (sizeBits) {
      scope.roofSize = 'Roof size: ' + sizeBits + (estimate.steep ? '. Steep pitch' : '') + (estimate.story ? '. Two-story home' : '') + '.';
    }
    var take = estimate.takeoff || {};
    if (estimate.mode === 'take' || take.shingles) {
      var bits = [
        qty(take.shingles, 'bundles of shingles'),
        qty(take.starter, 'bundles of starter'),
        qty(take.hipRidge, 'bundles of hip and ridge'),
        qty(take.underlayment, 'rolls of underlayment'),
        qty(take.iceWater, 'rolls of ice and water'),
        qty(take.dripEdge, 'sticks of drip edge')
      ].filter(Boolean);
      if (bits.length) scope.push({ title: 'Material quantities', detail: bits.join(', ') + '.' });
    }
    return scope;
  }
  function defaultScope(jobType, systemName) {
    var sys = systemName || 'IKO Dynasty';
    if (jobType === 'repair') {
      return [
        { title: 'Roof repair', detail: 'Repair the damaged roof areas identified on site.' },
        { title: 'Matching materials', detail: 'Use materials that match the existing roof as closely as practical.' },
        { title: 'Flashing and sealant', detail: 'Seal penetrations and flashing related to the repair.' },
        { title: 'Protection and cleanup', detail: 'Protect landscaping, remove debris, and sweep the area with magnets for nails.' }
      ];
    }
    if (jobType === 'gutters') {
      return [
        { title: 'Gutter replacement', detail: 'Install new gutters on the agreed elevations.' },
        { title: 'Downspouts', detail: 'Install matching downspouts and secure them to the home.' },
        { title: 'Haul-off', detail: 'Remove the old gutter materials from the property.' },
        { title: 'Cleanup', detail: 'Clean the work area when the gutter work is complete.' }
      ];
    }
    return [
      { title: 'Tear-off and disposal', detail: 'Remove and haul away the existing roof covering down to the roof deck.' },
      { title: sys + ' shingles', detail: 'Install new ' + sys + (sys.indexOf('Armourshake') >= 0 ? ' wood-shake-look shingles' : ' architectural shingles') + ' across the full roof.' },
      { title: 'Starter, hip & ridge', detail: 'Install starter shingles at eaves and rakes, plus matching hip and ridge shingles.' },
      { title: 'Synthetic underlayment', detail: 'Cover the roof deck with new synthetic underlayment.' },
      { title: 'Ice and water shield', detail: 'Install self-adhering waterproof underlayment in roof valleys and at penetrations.' },
      { title: 'Drip edge', detail: 'Install new drip edge along all eaves and rakes.' },
      { title: 'Pipe boots and flashing', detail: 'Replace pipe jack boots and seal roof penetrations.' },
      { title: 'Ventilation', detail: 'Replace existing ridge vent and check attic ventilation.' },
      { title: 'Roofing nails and sealant', detail: 'All roofing fasteners and sealants needed to complete the listed work.' },
      { title: 'Protection and cleanup', detail: 'Protect landscaping, remove debris, and sweep the area with magnets for nails.' }
    ];
  }
  function cloneScope(items) {
    var out = (items || []).map(function (it) {
      return { title: clean(it.title), detail: clean(it.detail) };
    }).filter(function (it) { return it.title; });
    if (items && items.roofSize) out.roofSize = clean(items.roofSize);
    return out;
  }
  function scopeKey(fields) {
    return JSON.stringify({
      jobType: fields.jobType,
      system: fields.system,
      systemOther: clean(fields.systemOther),
      color: clean(fields.color),
      scope: cloneScope(fields.scope)
    });
  }
  function confirmedPrice(fields) {
    fields = fields || {};
    if (!fields.pricingConfirmed) return null;
    var n = money(fields.price);
    if (n == null || n <= 0) return null;
    return Math.round(n * 100) / 100;
  }
  function halfPay(total) {
    return Math.round(total * 50) / 100;
  }
  function applyPriceChange(fields, nextPrice) {
    var next = copyFields(fields);
    var prev = money(fields && fields.price);
    var price = nextPrice;
    next.price = price;
    if (String(prev == null ? '' : prev) !== String(money(price) == null ? clean(price) : money(price))) next.pricingConfirmed = false;
    if (clean(fields && fields.price) !== clean(price)) next.pricingConfirmed = false;
    return next;
  }
  function applyScopeChange(fields, patch) {
    var next = copyFields(fields);
    Object.keys(patch || {}).forEach(function (k) { next[k] = patch[k]; });
    if (scopeKey(fields) !== scopeKey(next) || clean(fields.price) !== clean(next.price)) next.pricingConfirmed = false;
    return next;
  }
  function copyFields(fields) {
    fields = fields || {};
    var out = {};
    Object.keys(fields).forEach(function (k) { out[k] = fields[k]; });
    out.scope = cloneScope(fields.scope);
    return out;
  }
  function prefill(src) {
    src = src || {};
    var lead = src.lead || {};
    var report = src.report || {};
    var addr = splitAddress(src.address || report.address || lead.address || '');
    var jobType = src.jobType || 'replacement';
    var system = src.system || 'dynasty';
    var systemName = systemLabel(system, src.systemOther);
    var estimate = src.estimate || report.estimate || null;
    var suggested = proposedPrice(estimate);
    return {
      clients: usableName(lead.homeowner) || usableName(src.ownerName) || usableName(lead.ownerName) || usableName(src.clients),
      email: lead.email || src.email || '',
      tel: lead.phone || src.tel || '',
      street: addr.street,
      city: addr.city,
      state: addr.state || 'TX',
      zip: addr.zip,
      jobType: jobType,
      system: system,
      systemOther: src.systemOther || '',
      color: src.color || '',
      scope: cloneScope(src.scope && src.scope.length ? src.scope : scopeFromEstimate(jobType, systemName, estimate)),
      price: suggested == null ? '' : String(suggested),
      pricingConfirmed: false,
      estimate: estimate,
      validityDays: '',
      notes: '',
      repName: src.repName || lead.rep || '',
      date: src.date || '',
      squares: report.squares == null ? '' : report.squares,
      measureAddress: report.address || src.address || ''
    };
  }
  function pdfFilename(fields, ymd) {
    return 'Varro-Proposal-Estimate-' + lastName(fields && fields.clients) + '-' + (ymd || 'date') + '.pdf';
  }
  function shareText(fields) {
    var total = confirmedPrice(fields);
    if (total == null) return 'Proposal estimate from Varro Restoration. ' + UNCONFIRMED;
    return 'Proposal estimate from Varro Restoration. Total ' + moneyText(total) + '.';
  }
  function shareTitle() { return 'Varro Proposal Estimate'; }
  function addressLine(fields) {
    return [fields.street, fields.city, [fields.state, fields.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  }
  function longDate(ymd) {
    var raw = clean(ymd);
    var m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return raw;
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return months[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1];
  }
  function collectText(pages) {
    var bits = [];
    (pages || []).forEach(function (ops) {
      (ops || []).forEach(function (op) { if (op && op.op === 'text' && op.text) bits.push(op.text); });
    });
    return bits.join('\n');
  }
  function hasDollar(text) {
    return /\$\s*\d/.test(String(text || '')) || /\b\d{1,3}(?:,\d{3})+(?:\.\d{2})?\b/.test(String(text || ''));
  }

  function fontsOf(assets) {
    return (assets && assets.fonts) || root.ProposalFonts || {};
  }
  function measure(assets, font, text, size) {
    var Pdf = root.PdfLite;
    var f = fontsOf(assets)[font] || fontsOf(assets).lato;
    if (Pdf && Pdf.fontWidth) return Pdf.fontWidth(f, text, size);
    return String(text || '').length * size * 0.5;
  }
  function wrap(assets, font, text, size, maxW) {
    var Pdf = root.PdfLite;
    var f = fontsOf(assets)[font] || fontsOf(assets).lato;
    if (Pdf && Pdf.wrapWidth) return Pdf.wrapWidth(text, f, size, maxW);
    return [String(text || '')];
  }

  function footer(ops, page, pages, assets) {
    ops.push({ op: 'line', x1: 36, y1: 46, x2: 576, y2: 46, color: GOLD, width: 1.1, footer: true });
    ops.push({ op: 'text', text: COMPANY.name, x: 36, y: 28, size: 9, font: 'latoBold', color: NAVY, footer: true });
    ops.push({ op: 'text', text: COMPANY.phone + '  |  ' + COMPANY.email, x: 168, y: 30, size: 8, font: 'lato', color: MUTED, footer: true });
    ops.push({ op: 'text', text: COMPANY.website + '  |  ' + COMPANY.area, x: 168, y: 18, size: 8, font: 'lato', color: MUTED, footer: true });
    ops.push({ op: 'text', text: 'Page ' + page + ' of ' + pages, x: 576, y: 24, size: 8, font: 'lato', color: MUTED, align: 'right', footer: true });
  }
  function drawLabeled(ops, assets, label, body, x, y, size, maxW, leading) {
    var labelText = label + ' ';
    var labelW = measure(assets, 'latoBold', labelText, size);
    var words = String(body || '').split(/\s+/).filter(Boolean);
    var lines = [];
    var cur = '';
    var first = true;
    words.forEach(function (word) {
      var next = cur ? cur + ' ' + word : word;
      var limit = first ? Math.max(80, maxW - labelW) : maxW;
      var font = first ? 'lato' : 'lato';
      if (cur && measure(assets, font, next, size) > limit) {
        lines.push({ text: cur, first: first });
        cur = word;
        first = false;
      } else cur = next;
    });
    if (cur || !lines.length) lines.push({ text: cur, first: first });
    lines.forEach(function (ln) {
      if (ln.first) {
        ops.push({ op: 'text', text: label, x: x, y: y, size: size, font: 'latoBold', color: INK });
        if (ln.text) ops.push({ op: 'text', text: ln.text, x: x + labelW, y: y, size: size, font: 'lato', color: INK });
      } else {
        ops.push({ op: 'text', text: ln.text, x: x, y: y, size: size, font: 'lato', color: INK });
      }
      y -= leading;
    });
    return y;
  }

  function drawHeaderCover(ops, assets) {
    var logo = assets && assets.logo;
    if (logo && logo.bytes) ops.push({ op: 'image', bytes: logo.bytes, w: logo.w, h: logo.h, x: 36, y: 736, drawW: 54, drawH: 47 });
    ops.push({ op: 'text', text: 'VARRO RESTORATION', x: 576, y: 762, size: 13, font: 'playfair', color: NAVY, align: 'right' });
    ops.push({ op: 'text', text: COMPANY.tagline, x: 576, y: 746, size: 8, font: 'lato', color: MUTED, align: 'right' });
    ops.push({ op: 'line', x1: 0, y1: 726, x2: 612, y2: 726, color: GOLD, width: 2 });
  }

  function drawPhotoBand(ops, assets, top, height) {
    var photo = (assets && assets.photo) || (assets && assets.defaultPhoto);
    var y = top - height;
    if (photo && photo.bytes) {
      var scale = Math.max(612 / (photo.w || 1), height / (photo.h || 1));
      ops.push({
        op: 'clipImage', bytes: photo.bytes, w: photo.w, h: photo.h,
        x: 0, y: y, w: 612, h: height,
        drawW: (photo.w || 1) * scale, drawH: (photo.h || 1) * scale
      });
    } else {
      ops.push({ op: 'rect', x: 0, y: y, w: 612, h: height, fill: NAVY });
      ops.push({ op: 'text', text: 'Proposal Estimate', x: 306, y: y + height / 2 + 6, size: 18, font: 'playfair', color: WHITE, align: 'center' });
      ops.push({ op: 'text', text: COMPANY.name + '  ·  ' + COMPANY.area, x: 306, y: y + height / 2 - 14, size: 10, font: 'lato', color: GOLD, align: 'center' });
    }
    ops.push({ op: 'line', x1: 0, y1: y, x2: 612, y2: y, color: NAVY, width: 3 });
    return y;
  }
  function photoCaption(assets) {
    if (assets && assets.photo && assets.photo.bytes) return 'Property photo';
    if (assets && assets.defaultPhoto && assets.defaultPhoto.bytes) return 'Illustrative roof photo';
    return '';
  }

  function paymentBoxes(ops, y, total, jobType) {
    if (jobType === 'repair' || jobType === 'gutters') {
      ops.push({ op: 'roundRect', x: 36, y: y - 28, w: 540, h: 32, r: 6, fill: CARD });
      ops.push({ op: 'text', text: 'Paid in full when the work is done', x: 48, y: y - 16, size: 9, font: 'latoBold', color: INK });
      ops.push({ op: 'text', text: total == null ? AFTER : moneyText(total), x: 564, y: y - 16, size: 10, font: 'latoBold', color: NAVY, align: 'right' });
      ops.push({ op: 'text', text: 'Make all payments payable to Varro Restoration.', x: 36, y: Math.max(58, y - 42), size: 8, font: 'lato', color: MUTED });
      return y - 50;
    }
    var half = total == null ? null : halfPay(total);
    ops.push({ op: 'roundRect', x: 36, y: y - 28, w: 264, h: 32, r: 6, fill: CARD });
    ops.push({ op: 'roundRect', x: 312, y: y - 28, w: 264, h: 32, r: 6, fill: CARD });
    ops.push({ op: 'text', text: '50% upfront', x: 48, y: y - 16, size: 9, font: 'latoBold', color: INK });
    ops.push({ op: 'text', text: '50% at completion', x: 324, y: y - 16, size: 9, font: 'latoBold', color: INK });
    ops.push({ op: 'text', text: half == null ? AFTER : moneyText(half), x: 288, y: y - 16, size: 10, font: 'latoBold', color: NAVY, align: 'right' });
    ops.push({ op: 'text', text: half == null ? AFTER : moneyText(half), x: 564, y: y - 16, size: 10, font: 'latoBold', color: NAVY, align: 'right' });
    if (y - 42 >= 54) ops.push({ op: 'text', text: 'Roof payment schedule. Make all payments payable to Varro Restoration.', x: 36, y: y - 42, size: 8, font: 'lato', color: MUTED });
    return y - 50;
  }

  function confirmedTotalLabel(total) {
    return moneyText(total) + ' + supplements';
  }
  function fitSize(assets, font, text, maxW, start, min) {
    var size = start;
    while (size > min && measure(assets, font, text, size) > maxW) size -= 0.5;
    return size;
  }
  function totalBar(ops, y, total, assets) {
    ops.push({ op: 'roundRect', x: 36, y: y - 46, w: 540, h: 50, r: 8, fill: NAVY });
    ops.push({ op: 'text', text: 'Estimate total', x: 50, y: y - 18, size: 12, font: 'playfair', color: WHITE });
    ops.push({ op: 'text', text: 'One turnkey price for materials and labor', x: 50, y: y - 34, size: 8, font: 'lato', color: [209, 213, 219] });
    var label = total == null ? UNCONFIRMED : confirmedTotalLabel(total);
    var leftEnd = 50 + measure(assets, 'lato', 'One turnkey price for materials and labor', 8);
    var size = total == null ? 11 : fitSize(assets, 'playfair', label, 560 - leftEnd - 14, 16, 11);
    ops.push({
      op: 'text',
      text: label,
      x: 560, y: y - 26, size: size, font: total == null ? 'latoBold' : 'playfair', color: WHITE, align: 'right'
    });
    return y - 58;
  }
  var SUPPLEMENTS_NOTE = "Supplements are additional amounts your insurance company approves and pays for covered work that wasn't included in its original estimate.";
  function supplementsNote(ops, y, total, assets) {
    if (total == null) return y;
    y -= 4;
    wrap(assets, 'lato', SUPPLEMENTS_NOTE, 7.5, 540).forEach(function (ln) {
      ops.push({ op: 'text', text: ln, x: 36, y: y, size: 7.5, font: 'lato', color: MUTED });
      y -= 10;
    });
    return y - 2;
  }

  function scopeRows(ops, fields, assets, y, minY, size) {
    var items = cloneScope(fields.scope);
    items.forEach(function (it) {
      var title = it.title + (it.detail ? ':' : '');
      var titleW = measure(assets, 'latoBold', title + ' ', size);
      var detailLines = it.detail ? wrap(assets, 'lato', it.detail, size, Math.max(120, 528 - titleW)) : [''];
      var oneLine = it.detail && (titleW + measure(assets, 'lato', it.detail, size) <= 528);
      var lines = oneLine ? 1 : (it.detail ? 1 + wrap(assets, 'lato', it.detail, size, 528).length : 1);
      var need = lines * (size + 1) + 6;
      if (y - need < minY) return;
      ops.push({ op: 'line', x1: 36, y1: y, x2: 576, y2: y, color: LINE, width: 0.6 });
      y -= size + 3;
      ops.push({ op: 'text', text: title, x: 42, y: y, size: size, font: 'latoBold', color: INK });
      if (it.detail && oneLine) {
        ops.push({ op: 'text', text: it.detail, x: 42 + titleW, y: y, size: size, font: 'lato', color: INK });
        y -= size + 3;
      } else if (it.detail) {
        wrap(assets, 'lato', it.detail, size, 528).forEach(function (ln) {
          y -= size + 2;
          ops.push({ op: 'text', text: ln, x: 42, y: y, size: size, font: 'lato', color: INK });
        });
        y -= 4;
      } else {
        y -= size + 6;
      }
    });
    return y;
  }

  function deckNote(jobType) {
    if (jobType !== 'replacement') return '';
    return 'Replacement of damaged roof decking is not included. If damaged decking is found, Varro will show you photos and agree on a written change order before doing that work.';
  }

  function layoutTwoPage(fields, assets) {
    var total = confirmedPrice(fields);
    var sys = systemLabel(fields.system, fields.systemOther);
    var job = jobLabel(fields.jobType);
    var page1 = [];
    var page2 = [];
    drawHeaderCover(page1, assets);
    var photoBottom = drawPhotoBand(page1, assets, 726, 84);
    var y = photoBottom - 18;
    page1.push({ op: 'text', text: longDate(fields.date) + '  |  Proposal Estimate', x: 36, y: y, size: 9, font: 'lato', color: MUTED });
    if (fields.clients || fields.email || addressLine(fields)) page1.push({ op: 'text', text: 'PREPARED FOR', x: 576, y: y, size: 8, font: 'latoBold', color: GOLD, align: 'right' });
    y -= 22;
    page1.push({ op: 'text', text: sys, x: 36, y: y, size: 22, font: 'playfair', color: NAVY });
    if (fields.clients) page1.push({ op: 'text', text: fields.clients, x: 576, y: y + 2, size: 11, font: 'latoBold', color: INK, align: 'right' });
    y -= 16;
    page1.push({ op: 'text', text: job, x: 36, y: y, size: 11, font: 'latoBold', color: INK });
    if (fields.email) page1.push({ op: 'text', text: fields.email, x: 576, y: y, size: 9, font: 'lato', color: MUTED, align: 'right' });
    y -= 13;
    if (addressLine(fields)) page1.push({ op: 'text', text: addressLine(fields), x: 576, y: y, size: 9, font: 'lato', color: MUTED, align: 'right' });
    y -= 16;
    page1.push({ op: 'line', x1: 36, y1: y, x2: 576, y2: y, color: LINE, width: 0.7 });
    y -= 14;
    page1.push({ op: 'text', text: 'Shingle color: ' + (clean(fields.color) || 'Selected with homeowner'), x: 36, y: y, size: 8, font: 'lato', color: MUTED });
    var caption = photoCaption(assets);
    if (caption) page1.push({ op: 'text', text: caption, x: 306, y: y, size: 8, font: 'latoItalic', color: MUTED, align: 'center' });
    page1.push({ op: 'text', text: 'Prepared by ' + (fields.repName || COMPANY.name), x: 576, y: y, size: 8, font: 'lato', color: MUTED, align: 'right' });
    y -= 28;
    page1.push({ op: 'line', x1: 36, y1: y + 16, x2: 168, y2: y + 16, color: NAVY, width: 2.4 });
    page1.push({ op: 'text', text: 'Scope of work', x: 36, y: y, size: 13, font: 'playfair', color: NAVY });
    page1.push({ op: 'text', text: total == null ? 'Scope preview' : 'Pricing confirmed on site', x: 576, y: y, size: 8, font: 'latoItalic', color: MUTED, align: 'right' });
    y -= 6;
    if (fields.scope && fields.scope.roofSize) {
      y -= 8;
      wrap(assets, 'lato', fields.scope.roofSize, 8, 540).slice(0, 2).forEach(function (ln) {
        page1.push({ op: 'text', text: ln, x: 36, y: y, size: 8, font: 'lato', color: MUTED });
        y -= 11;
      });
      y -= 4;
    }
    y = scopeRows(page1, fields, assets, y, 148, 9);
    y -= 10;
    var note = deckNote(fields.jobType);
    if (note) {
      wrap(assets, 'lato', note, 8, 540).forEach(function (ln) {
        page1.push({ op: 'text', text: ln, x: 36, y: y, size: 8, font: 'lato', color: MUTED });
        y -= 11;
      });
    }
    if (clean(fields.validityDays)) {
      page1.push({ op: 'text', text: 'This proposal is valid for ' + clean(fields.validityDays) + ' days. Other changes require a written change order.', x: 36, y: y, size: 8, font: 'latoItalic', color: MUTED });
      y -= 12;
    }
    y -= 6;
    y = totalBar(page1, y, total, assets);
    y = supplementsNote(page1, y, total, assets);
    paymentBoxes(page1, y, total, fields.jobType);
    footer(page1, 1, 2, assets);

    page2.push({ op: 'rect', x: 0, y: 780, w: 612, h: 12, fill: NAVY });
    if (assets && assets.logo && assets.logo.bytes) page2.push({ op: 'image', bytes: assets.logo.bytes, w: assets.logo.w, h: assets.logo.h, x: 36, y: 728, drawW: 48, drawH: 42 });
    page2.push({ op: 'text', text: 'Varro Restoration', x: 96, y: 752, size: 13, font: 'playfair', color: NAVY });
    page2.push({ op: 'text', text: 'Proposal Estimate', x: 96, y: 736, size: 9, font: 'lato', color: MUTED });
    page2.push({ op: 'line', x1: 36, y1: 722, x2: 576, y2: 722, color: GOLD, width: 1.4 });
    page2.push({ op: 'line', x1: 36, y1: 704, x2: 150, y2: 704, color: NAVY, width: 2.4 });
    page2.push({ op: 'line', x1: 150, y1: 704, x2: 576, y2: 704, color: LINE, width: 0.7 });
    page2.push({ op: 'text', text: 'Summary', x: 42, y: 686, size: 14, font: 'playfair', color: NAVY });
    page2.push({ op: 'text', text: 'Please review and sign the proposal, adding any notes below.', x: 36, y: 662, size: 9, font: 'lato', color: MUTED });
    page2.push({ op: 'roundRect', x: 36, y: 592, w: 540, h: 56, r: 8, fill: CARD, stroke: LINE, lineWidth: 0.8 });
    page2.push({ op: 'text', text: sys + ' - ' + job, x: 50, y: 624, size: 12, font: 'playfair', color: NAVY });
    var who = [fields.clients, addressLine(fields)].filter(Boolean).join(' | ');
    if (who) page2.push({ op: 'text', text: who, x: 50, y: 606, size: 8, font: 'lato', color: MUTED });
    var summaryPrice = total == null ? UNCONFIRMED : confirmedTotalLabel(total);
    var summaryLeft = 50 + Math.max(measure(assets, 'playfair', sys + ' - ' + job, 12), who ? measure(assets, 'lato', who, 8) : 0);
    var summarySize = total == null ? 10 : fitSize(assets, 'playfair', summaryPrice, 560 - summaryLeft - 12, 16, 10);
    page2.push({ op: 'text', text: summaryPrice, x: 560, y: 612, size: summarySize, font: total == null ? 'latoBold' : 'playfair', color: NAVY, align: 'right' });
    page2.push({ op: 'text', text: 'Warranty, payments, and changes', x: 36, y: 568, size: 12, font: 'playfair', color: NAVY });
    var ty = 546;
    var warrantyBody = warrantyText(fields.jobType).replace(/^Workmanship warranty\.\s*/, '');
    ty = drawLabeled(page2, assets, 'Workmanship warranty.', warrantyBody, 36, ty, 9, 540, 12);
    ty -= 8;
    ty = drawLabeled(page2, assets, 'Change orders.', 'Any change to the scope or price must be approved in a written change order signed by the homeowner and Varro Restoration before the changed work begins.', 36, ty, 9, 540, 12);
    ty -= 10;
    var payBody;
    if (fields.jobType === 'gutters' || fields.jobType === 'repair') {
      payBody = total == null
        ? 'This work is paid in full when the work is done. The amount will be confirmed on site. Make all payments payable to Varro Restoration.'
        : 'This work is paid in full when the work is done (' + moneyText(total) + '). Make all payments payable to Varro Restoration.';
    } else {
      payBody = total == null
        ? 'Roof payments are 50% upfront and 50% at completion. Amounts will be confirmed on site. Make all payments payable to Varro Restoration.'
        : 'Roof payments are 50% upfront (' + moneyText(halfPay(total)) + ') and 50% at completion (' + moneyText(halfPay(total)) + '). Make all payments payable to Varro Restoration.';
    }
    ty = drawLabeled(page2, assets, 'Payment.', payBody, 36, ty, 9, 540, 12);
    if (clean(fields.validityDays)) {
      ty -= 8;
      ty = drawLabeled(page2, assets, 'Validity.', 'This proposal is valid for ' + clean(fields.validityDays) + ' days.', 36, ty, 9, 540, 12);
    }
    ty -= 14;
    page2.push({ op: 'text', text: 'Customer notes', x: 36, y: ty, size: 9, font: 'lato', color: MUTED });
    ty -= 10;
    page2.push({ op: 'roundRect', x: 36, y: ty - 78, w: 540, h: 78, r: 8, stroke: LINE, lineWidth: 0.9 });
    ty -= 96;
    var permLines = wrap(assets, 'lato', PHOTO_PERMISSION, 8, 516);
    var boxH = 26 + permLines.length * 11 + 34;
    page2.push({ op: 'roundRect', x: 36, y: ty - boxH, w: 540, h: boxH, r: 8, stroke: GOLD, lineWidth: 1.2 });
    var py = ty - 15;
    permLines.forEach(function (ln) {
      page2.push({ op: 'text', text: ln, x: 48, y: py, size: 8, font: 'lato', color: INK });
      py -= 11;
    });
    py -= 6;
    page2.push({ op: 'rect', x: 50, y: py - 2, w: 9, h: 9, stroke: INK, lineWidth: 0.8 });
    page2.push({ op: 'text', text: 'Yes, you may use photos of my project in your marketing.', x: 64, y: py, size: 8, font: 'lato', color: INK });
    py -= 14;
    page2.push({ op: 'rect', x: 50, y: py - 2, w: 9, h: 9, stroke: INK, lineWidth: 0.8 });
    page2.push({ op: 'text', text: 'No, please keep my photos private.', x: 64, y: py, size: 8, font: 'lato', color: INK });
    page2.push({ op: 'text', text: 'Initials:', x: 470, y: py, size: 8, font: 'lato', color: NAVY });
    page2.push({ op: 'line', x1: 508, y1: py - 1, x2: 560, y2: py - 1, color: NAVY, width: 0.8 });
    ty = ty - boxH - 22;
    page2.push({ op: 'text', text: 'Acceptance', x: 36, y: ty, size: 12, font: 'playfair', color: NAVY });
    ty -= 32;
    page2.push({ op: 'line', x1: 36, y1: ty, x2: 400, y2: ty, color: INK, width: 0.9 });
    page2.push({ op: 'line', x1: 424, y1: ty, x2: 576, y2: ty, color: INK, width: 0.9 });
    ty -= 12;
    page2.push({ op: 'text', text: fields.clients ? fields.clients + ' - Customer signature' : 'Customer signature', x: 36, y: ty, size: 8, font: 'lato', color: MUTED });
    page2.push({ op: 'text', text: 'Date', x: 424, y: ty, size: 8, font: 'lato', color: MUTED });
    ty -= 16;
    page2.push({ op: 'text', text: 'By signing this document, you agree to the scope of work provided by Varro Restoration and the terms described in this proposal.', x: 36, y: ty, size: 8, font: 'lato', color: MUTED });
    footer(page2, 2, 2, assets);
    return [page1, page2];
  }

  function layoutOnePage(fields, assets) {
    var total = confirmedPrice(fields);
    var sys = systemLabel(fields.system, fields.systemOther);
    var job = jobLabel(fields.jobType);
    var ops = [];
    drawHeaderCover(ops, assets);
    var photoBottom = drawPhotoBand(ops, assets, 726, 92);
    var y = photoBottom - 16;
    ops.push({ op: 'text', text: longDate(fields.date) + '  |  Proposal Estimate', x: 36, y: y, size: 9, font: 'lato', color: MUTED });
    if (fields.clients) ops.push({ op: 'text', text: fields.clients, x: 576, y: y, size: 10, font: 'latoBold', color: INK, align: 'right' });
    y -= 18;
    ops.push({ op: 'text', text: sys, x: 36, y: y, size: 18, font: 'playfair', color: NAVY });
    ops.push({ op: 'text', text: addressLine(fields), x: 576, y: y, size: 8, font: 'lato', color: MUTED, align: 'right' });
    y -= 14;
    ops.push({ op: 'text', text: job, x: 36, y: y, size: 10, font: 'latoBold', color: INK });
    y -= 16;
    ops.push({ op: 'text', text: 'SCOPE OF WORK', x: 36, y: y, size: 12, font: 'playfair', color: NAVY });
    ops.push({ op: 'text', text: total == null ? 'Scope preview' : 'Pricing confirmed on site', x: 576, y: y, size: 8, font: 'latoItalic', color: MUTED, align: 'right' });
    y -= 6;
    y = scopeRows(ops, fields, assets, y, 292, 9);
    y = totalBar(ops, y - 4, total, assets);
    y = supplementsNote(ops, y, total, assets);
    y = paymentBoxes(ops, y, total, fields.jobType);
    wrap(assets, 'lato', warrantyText(fields.jobType), 9, 540).forEach(function (ln) {
      ops.push({ op: 'text', text: ln, x: 36, y: y, size: 9, font: 'lato', color: INK });
      y -= 12;
    });
    ops.push({ op: 'text', text: 'Changes to scope or price require a written change order.', x: 36, y: y, size: 9, font: 'lato', color: INK });
    y -= 14;
    var permLines = wrap(assets, 'lato', PHOTO_PERMISSION, 9, 516);
    var boxH = 24 + permLines.length * 12 + 30;
    ops.push({ op: 'roundRect', x: 36, y: y - boxH, w: 540, h: boxH, r: 7, stroke: GOLD, lineWidth: 1.1 });
    var py = y - 14;
    permLines.forEach(function (ln) {
      ops.push({ op: 'text', text: ln, x: 48, y: py, size: 9, font: 'lato', color: INK });
      py -= 12;
    });
    py -= 4;
    ops.push({ op: 'rect', x: 50, y: py - 2, w: 8, h: 8, stroke: INK, lineWidth: 0.8 });
    ops.push({ op: 'text', text: 'Yes, you may use photos of my project in your marketing.', x: 62, y: py, size: 9, font: 'lato', color: INK });
    py -= 13;
    ops.push({ op: 'rect', x: 50, y: py - 2, w: 8, h: 8, stroke: INK, lineWidth: 0.8 });
    ops.push({ op: 'text', text: 'No, please keep my photos private.', x: 62, y: py, size: 9, font: 'lato', color: INK });
    ops.push({ op: 'text', text: 'Initials: ______', x: 500, y: py, size: 9, font: 'lato', color: NAVY });
    y = y - boxH - 22;
    ops.push({ op: 'line', x1: 36, y1: y, x2: 400, y2: y, color: INK, width: 0.9 });
    ops.push({ op: 'line', x1: 424, y1: y, x2: 576, y2: y, color: INK, width: 0.9 });
    y -= 11;
    ops.push({ op: 'text', text: fields.clients ? fields.clients + ' - Customer signature' : 'Customer signature', x: 36, y: y, size: 8, font: 'lato', color: MUTED });
    ops.push({ op: 'text', text: 'Date', x: 424, y: y, size: 8, font: 'lato', color: MUTED });
    footer(ops, 1, 1, assets);
    return [ops];
  }

  function wantsOnePage(fields) {
    var n = cloneScope(fields.scope).length;
    if (fields.jobType === 'repair' || fields.jobType === 'gutters') return n <= 6;
    return n <= 4;
  }

  function layout(fields, assets) {
    fields = fields || {};
    assets = assets || {};
    if (wantsOnePage(fields)) {
      var one = layoutOnePage(fields, assets);
      var overflow = (one[0] || []).some(function (op) {
        return op && !op.footer && ((op.op === 'text' && op.y < 52) || (op.op === 'line' && op.y1 < 52) || (op.op === 'roundRect' && op.y < 52));
      });
      if (!overflow) return one;
    }
    return layoutTwoPage(fields, assets);
  }

  function build(fields, assets) {
    fields = copyFields(fields);
    assets = assets || {};
    if (!assets.fonts) assets.fonts = fontsOf(assets);
    var pages = layout(fields, assets);
    var Pdf = root.PdfLite;
    var bytes = Pdf.buildPages(pages, assets.fonts);
    var text = collectText(pages);
    return {
      bytes: bytes,
      pages: pages,
      pageCount: pages.length,
      text: text,
      filename: pdfFilename(fields, fields.date),
      shareTitle: shareTitle(),
      shareText: shareText(fields),
      confirmed: confirmedPrice(fields) != null,
      total: confirmedPrice(fields)
    };
  }

  root.ProposalEstimateLogic = {
    COMPANY: COMPANY,
    JOBS: JOBS,
    SYSTEMS: SYSTEMS,
    PHOTO_PERMISSION: PHOTO_PERMISSION,
    UNCONFIRMED: UNCONFIRMED,
    prefill: prefill,
    defaultScope: defaultScope,
    scopeFromEstimate: scopeFromEstimate,
    proposedPrice: proposedPrice,
    endIn7: endIn7,
    confirmedPrice: confirmedPrice,
    applyPriceChange: applyPriceChange,
    applyScopeChange: applyScopeChange,
    warrantyYears: warrantyYears,
    warrantyText: warrantyText,
    pdfFilename: pdfFilename,
    shareText: shareText,
    shareTitle: shareTitle,
    layout: layout,
    build: build,
    moneyText: moneyText,
    splitAddress: splitAddress,
    systemLabel: systemLabel,
    jobLabel: jobLabel,
    halfPay: halfPay,
    hasDollar: hasDollar
  };
})(typeof window !== 'undefined' ? window : global);
