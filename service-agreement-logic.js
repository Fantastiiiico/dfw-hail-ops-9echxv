/* Varro service agreements: Insurance and Cash / Retail.
   Legal sentences stay verbatim. The screen and the PDF both read these strings. */
(function (root) {
  var OFFICE = {
    tel: '(214) 267-8116',
    place: 'Dallas\u2013Fort Worth, TX',
    line: 'Roofing \u00b7 Restoration \u00b7 Renovations \u00b7 (214) 267-8116 \u00b7 Dallas\u2013Fort Worth, TX'
  };
  var INSURANCE_TERMS = [
    'By signing this Agreement, the Property Owner(s) authorizes the Contractor to provide \u201cContractor Services\u201d in the form of property inspections, emergency tarping, photos, estimates to the Insurance Company, satellite imagery, and other research related to the property. Contractor will meet Insurance Company, mortgage company, or other and provide necessary findings regarding deficiencies to property, structures, and building materials, as related to weather. Upon insurance approval, the Property Owner shall enter into a formal building contract (Work Order Agreement) with Varro Restoration to begin repairs for the approved price, as funded by the Insurance Company.',
    'The Contractor agrees to work with the Insurance Company in order to obtain the appropriate funding to cover damages to the insured property. All proceeds shall apply to repairs and restoration work associated with the date of loss. Creative Dynamics LLC dba Varro Restoration agrees to obtain authorization from the Insurance Company responsible for providing coverage prior to performing the work that is prescribed in the loss report. Customer agrees to provide all insurance documents, including the loss data report, to the Contractor. In exchange for these \u201cContractor Services\u201d, Property Owner agrees to enter into a formal Work Order Agreement for the approved Scope of Work by the Property Owner\u2019s Insurance Company.',
    'All work is contingent upon the Insurance Company\u2019s approval of the claim. In the event that the Insurance Company does not authorize the repairs, or the amounts offered by the Insurance Company are not agreeable to Creative Dynamics LLC dba Varro Restoration, this agreement shall become null and void wherein the Customer owes nothing to Contractor.'
  ];
  var INSURANCE_PLAIN_TITLE = 'What this means for you \u2014 plain-English illustration only; the Agreement terms above control.';
  var INSURANCE_PLAIN = [
    '1) Insurance denies your claim: the agreement is void and you owe $0.',
    '2) Insurance approves your claim: you move forward with Varro and sign the formal Work Order Agreement for the approved scope of work.'
  ];
  var DEDUCTIBLE = 'Texas Law requires a person insured under a property insurance policy to pay any deductible applicable to a claim made under the policy. It is a violation of Texas law for a seller of goods or services who reasonably expects to be paid wholly or partly from the proceeds of a property insurance claim to knowingly allow the insured person to fail to pay, or assist the insured person\u2019s failure to pay, the applicable insurance deductible.';
  var CASH_TERMS = [
    'By signing this Agreement, the Property Owner(s) authorizes Creative Dynamics LLC dba Varro Restoration (\u201cContractor\u201d) to perform the work described in the written proposal attached to this Agreement, for the option selected below. Work not listed in the written proposal is not included. Upon signing, Contractor will confirm the start date with the Property Owner and will communicate any change caused by weather or material availability.',
    'The contract price, deposit, and payment schedule come only from Contractor\u2019s written proposal for this property. All payments are made payable to Varro Restoration \u2014 never to a representative. Any change to the scope or price is made by a written change order signed by the Property Owner and Contractor before the changed work is done. If hidden conditions are found once work begins (for example, damaged decking under the existing roof), Contractor will show the Property Owner photos and a written price before proceeding.',
    'Materials are covered by the manufacturer\u2019s warranty under the manufacturer\u2019s terms. Contractor\u2019s workmanship warranty is stated in its written warranty document (2 years on repairs, 5 years on full roof replacements). Contractor will obtain permits where the city requires them, protect the property where practical, and clean up job debris when the work is complete.'
  ];
  var CASH_PLAIN_TITLE = 'What this means for you \u2014 plain-English summary only; the Agreement terms above control.';
  var CASH_PLAIN = [
    '1) Your price is the one in the written proposal for the option you picked (Good, Better, or Best).',
    '2) You pay the deposit and the balance shown in that proposal, on the schedule it lists (standard 50/30/20 draws unless otherwise stated).',
    '3) Pay Varro Restoration only \u2014 never pay a representative directly.',
    '4) Any change to the work or the price is put in writing and signed by you and Varro before it is done.',
    '5) Materials carry the manufacturer\u2019s warranty; Varro\u2019s workmanship warranty is in its written warranty document.',
    '6) You have 3 business days after signing to cancel this agreement in writing with no penalty.'
  ];
  var CANCEL = 'YOU, THE BUYER, MAY CANCEL THIS TRANSACTION AT ANY TIME PRIOR TO MIDNIGHT OF THE THIRD BUSINESS DAY AFTER THE DATE OF THIS TRANSACTION. To cancel, mail or deliver a signed and dated written notice of cancellation to Creative Dynamics LLC dba Varro Restoration, PO Box 606, Wylie, TX 75098, or email chris@varrorestoration.com.';
  var ADDITIONAL = 'All \u201cAdditional Terms\u201d attached to this document are incorporated by reference and these additional terms shall also govern this agreement.';
  var ACCEPTANCE = 'Acceptance: Signer acknowledges that he/she is the legal owner of the property stated above, and therefore is responsible for contract payment and authorization to begin work';
  var VOID_LINE = 'VOID IF INSURANCE DENIES';
  var OPTIONS = ['Good', 'Better', 'Best'];

  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function usableName(v) {
    var s = clean(v);
    if (!s || /^(unavailable|n\/a|na|none|null|unknown|not listed|not provided)$/i.test(s)) return '';
    return s;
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
  function money(v) {
    var n = typeof v === 'number' ? v : parseFloat(String(v == null ? '' : v).replace(/[$,\s]/g, ''));
    return isFinite(n) ? n : null;
  }
  function depositSuggest(price) {
    var n = money(price);
    if (n == null || n <= 0) return '';
    return (Math.round(n * 50) / 100).toFixed(2);
  }
  function lastName(clients) {
    var parts = clean(clients).split(' ').filter(Boolean);
    var last = parts.length ? parts[parts.length - 1] : 'Client';
    last = last.replace(/[^A-Za-z0-9-]/g, '');
    return last || 'Client';
  }
  function pdfFilename(fields, ymd) {
    return 'Varro-Service-Agreement-' + lastName(fields && fields.clients) + '-' + (ymd || 'date') + '.pdf';
  }

  function prefill(src) {
    src = src || {};
    var lead = src.lead || {};
    var addr = splitAddress(src.address || lead.address || '');
    var hail = src.hail || lead.hail || {};
    var client = usableName(lead.homeowner) || usableName(src.ownerName) || usableName(lead.ownerName);
    return {
      kind: src.kind === 'cash' ? 'cash' : 'insurance',
      clients: client,
      tel: lead.phone || src.tel || '',
      telAlt: lead.telAlt || src.telAlt || '',
      email: lead.email || src.email || '',
      street: addr.street,
      city: addr.city,
      state: addr.state || 'TX',
      zip: addr.zip,
      insuranceCo: lead.insuranceCo || src.insuranceCo || '',
      policyNo: lead.policyNo || src.policyNo || '',
      claimNo: lead.claimNo || src.claimNo || '',
      dateOfLoss: lead.dateOfLoss || src.dateOfLoss || hail.date || '',
      adjusterName: lead.adjusterName || src.adjusterName || '',
      adjusterMeeting: lead.adjusterMeeting || src.adjusterMeeting || '',
      contractPrice: lead.contractPrice || src.contractPrice || '',
      deposit: lead.deposit || src.deposit || '',
      paymentMethod: lead.paymentMethod || src.paymentMethod || '',
      option: lead.option || src.option || '',
      proposalNo: lead.proposalNo || src.proposalNo || '',
      product: lead.product || src.product || '',
      estimatedStart: lead.estimatedStart || src.estimatedStart || '',
      repName: src.repName || lead.rep || '',
      repTel: src.repTel || lead.repTel || '',
      officeTel: OFFICE.tel,
      officePlace: OFFICE.place
    };
  }

  function validate(fields, marks) {
    fields = fields || {};
    marks = marks || {};
    var missing = [];
    function need(key) { if (!clean(fields[key])) missing.push(key); }
    need('clients');
    need('street');
    need('city');
    need('state');
    need('zip');
    if (!marks.ownerSign) missing.push('ownerSign');
    if (!marks.repSign) missing.push('repSign');
    if (!marks.consent) missing.push('consent');
    if (fields.kind === 'cash') {
      if (OPTIONS.indexOf(fields.option) < 0) missing.push('option');
      if (money(fields.contractPrice) == null) missing.push('contractPrice');
    }
    return { ok: missing.length === 0, missing: missing };
  }

  function headerFor(kind) {
    return {
      title: 'Service Agreement',
      kind: kind === 'cash' ? 'CASH / RETAIL' : 'INSURANCE',
      line: OFFICE.line
    };
  }

  function agreementBlocks(fields, meta) {
    fields = fields || {};
    meta = meta || {};
    var cash = fields.kind === 'cash';
    var header = headerFor(fields.kind);
    var lines = [
      { text: header.title, size: 18, bold: true },
      { text: header.kind, size: 13, bold: true },
      { text: header.line, size: 9, gap: 8 },
      { text: 'Agreement ' + (meta.id || '') + (meta.signedAt ? '  ·  Signed ' + meta.signedAt : ''), size: 9, gap: 8 },
      { text: 'Client(s): ' + (fields.clients || ''), size: 11, bold: true },
      { text: 'Tel: ' + (fields.tel || '') + (fields.telAlt ? '    Alt: ' + fields.telAlt : ''), size: 10 },
      { text: 'Email: ' + (fields.email || ''), size: 10 },
      { text: 'Property: ' + [fields.street, fields.city, fields.state, fields.zip].filter(Boolean).join(', '), size: 10, gap: 6 }
    ];
    if (cash) {
      lines.push({ text: 'Contract Price: $' + (fields.contractPrice || ''), size: 10 });
      lines.push({ text: 'Deposit: $' + (fields.deposit || '') + '    Payment method: ' + (fields.paymentMethod || ''), size: 10 });
      lines.push({ text: 'Option selected: ' + (fields.option || ''), size: 10 });
      lines.push({ text: 'Proposal no.: ' + (fields.proposalNo || '') + '    Product / system: ' + (fields.product || ''), size: 10 });
      lines.push({ text: 'Estimated start: ' + (fields.estimatedStart || ''), size: 10, gap: 8 });
    } else {
      lines.push({ text: 'Insurance co.: ' + (fields.insuranceCo || '') + '    Policy no.: ' + (fields.policyNo || ''), size: 10 });
      lines.push({ text: 'Claim no.: ' + (fields.claimNo || '') + '    Date of loss: ' + (fields.dateOfLoss || ''), size: 10 });
      lines.push({ text: 'Adjuster: ' + (fields.adjusterName || '') + '    Meeting: ' + (fields.adjusterMeeting || ''), size: 10, gap: 8 });
    }
    lines.push({ text: 'Varro representative: ' + (fields.repName || '') + (fields.repTel ? '  ·  ' + fields.repTel : ''), size: 10, gap: 10 });
    lines.push({ text: 'Terms & Conditions', size: 12, bold: true, gap: 4 });
    (cash ? CASH_TERMS : INSURANCE_TERMS).forEach(function (p) { lines.push({ text: p, size: 9, gap: 6 }); });
    lines.push({ text: cash ? CASH_PLAIN_TITLE : INSURANCE_PLAIN_TITLE, size: 10, bold: true, gap: 3 });
    (cash ? CASH_PLAIN : INSURANCE_PLAIN).forEach(function (p) { lines.push({ text: p, size: 9, gap: 2 }); });
    lines.push({ text: '', size: 4 });
    if (cash) {
      lines.push({ text: 'Notice of Right to Cancel (Texas 3-Day Rescission \u2014 TX Bus. & Com. Code Ch. 601)', size: 10, bold: true, gap: 3 });
      lines.push({ text: CANCEL, size: 9, gap: 8 });
    } else {
      lines.push({ text: 'Texas deductible law', size: 10, bold: true, gap: 3 });
      lines.push({ text: DEDUCTIBLE, size: 9, gap: 8 });
    }
    lines.push({ text: ADDITIONAL, size: 9, gap: 4 });
    lines.push({ text: ACCEPTANCE, size: 9, gap: 4 });
    if (!cash) lines.push({ text: VOID_LINE, size: 11, bold: true, gap: 8 });
    lines.push({ text: 'Homeowner signature' + (meta.ownerSignedAt ? '  ·  ' + meta.ownerSignedAt : ''), size: 10, bold: true, gap: 2 });
    if (meta.ownerImage) lines.push({ image: meta.ownerImage.bytes, w: meta.ownerImage.w, h: meta.ownerImage.h, drawW: 220 });
    lines.push({ text: 'Varro representative signature' + (meta.repSignedAt ? '  ·  ' + meta.repSignedAt : ''), size: 10, bold: true, gap: 2 });
    if (meta.repImage) lines.push({ image: meta.repImage.bytes, w: meta.repImage.w, h: meta.repImage.h, drawW: 220 });
    lines.push({ text: 'Electronic signature: the signer agreed to sign on this phone. A typed or drawn signature here is the signature.', size: 8, gap: 6 });
    lines.push({ text: 'Audit: ' + (meta.id || '') + ' · ' + (meta.signedAt || ''), size: 8 });
    return lines;
  }

  function payload(fields, marks, meta) {
    meta = meta || {};
    var blocks = agreementBlocks(fields, meta);
    return {
      filename: pdfFilename(fields, meta.ymd),
      id: meta.id || '',
      kind: fields && fields.kind === 'cash' ? 'cash' : 'insurance',
      signedAt: meta.signedAt || '',
      header: headerFor(fields && fields.kind),
      fields: fields,
      marks: { ownerSign: !!(marks && marks.ownerSign), repSign: !!(marks && marks.repSign), consent: !!(marks && marks.consent) },
      text: blocks.filter(function (b) { return b && b.text; }).map(function (b) { return b.text; }).join('\n')
    };
  }

  root.ServiceAgreementLogic = {
    OFFICE: OFFICE,
    OPTIONS: OPTIONS,
    INSURANCE_TERMS: INSURANCE_TERMS,
    INSURANCE_PLAIN_TITLE: INSURANCE_PLAIN_TITLE,
    INSURANCE_PLAIN: INSURANCE_PLAIN,
    DEDUCTIBLE: DEDUCTIBLE,
    CASH_TERMS: CASH_TERMS,
    CASH_PLAIN_TITLE: CASH_PLAIN_TITLE,
    CASH_PLAIN: CASH_PLAIN,
    CANCEL: CANCEL,
    ADDITIONAL: ADDITIONAL,
    ACCEPTANCE: ACCEPTANCE,
    VOID_LINE: VOID_LINE,
    prefill: prefill,
    validate: validate,
    depositSuggest: depositSuggest,
    pdfFilename: pdfFilename,
    headerFor: headerFor,
    agreementBlocks: agreementBlocks,
    payload: payload,
    splitAddress: splitAddress,
    usableName: usableName
  };
})(typeof window !== 'undefined' ? window : global);
