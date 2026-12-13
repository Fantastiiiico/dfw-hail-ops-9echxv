/* node service-agreement-logic.test.js */
var assert = require('assert');
global.window = global;
require('./service-agreement-logic.js');
require('./pdf-lite.js');
var A = global.ServiceAgreementLogic;
var Pdf = global.PdfLite;

var lead = {
  homeowner: '',
  phone: '2145550199',
  email: 'home@example.com',
  address: '14 Waterstone Dr, Rockwall, TX 75032',
  hail: { date: '2026-04-27', inches: '2.75"', daysLeft: 135 }
};
var fields = A.prefill({
  lead: lead,
  ownerName: 'Pat Garcia',
  repName: 'Chris Hale',
  repTel: '2145550101',
  hail: lead.hail
});
assert.strictEqual(fields.kind, 'insurance');
assert.strictEqual(fields.clients, 'Pat Garcia');
assert.strictEqual(fields.tel, '2145550199');
assert.strictEqual(fields.email, 'home@example.com');
assert.strictEqual(fields.street, '14 Waterstone Dr');
assert.strictEqual(fields.city, 'Rockwall');
assert.strictEqual(fields.state, 'TX');
assert.strictEqual(fields.zip, '75032');
assert.strictEqual(fields.dateOfLoss, '2026-04-27');
assert.strictEqual(fields.repName, 'Chris Hale');
assert.strictEqual(fields.repTel, '2145550101');
assert.strictEqual(fields.officeTel, '(214) 267-8116');
assert.strictEqual(A.prefill({ ownerName: 'Unavailable', lead: {} }).clients, '');
assert.strictEqual(A.prefill({ lead: { homeowner: 'Sam Lee' }, ownerName: 'Other' }).clients, 'Sam Lee');

var open = A.validate(fields, { ownerSign: false, repSign: false, consent: false });
assert.strictEqual(open.ok, false);
assert.ok(open.missing.indexOf('ownerSign') >= 0);
assert.ok(open.missing.indexOf('initials') < 0);
var ready = A.validate(fields, { ownerSign: true, repSign: true, consent: true });
assert.strictEqual(ready.ok, true);

var cash = A.prefill({ kind: 'cash', lead: lead, ownerName: 'Pat Garcia', repName: 'Chris Hale' });
cash.contractPrice = '18500';
cash.deposit = A.depositSuggest('18500');
cash.option = 'Better';
cash.paymentMethod = 'Check';
assert.strictEqual(cash.deposit, '9250.00');
assert.strictEqual(A.depositSuggest(''), '');
var cashMissing = A.validate(cash, { ownerSign: true, repSign: true, consent: true });
assert.strictEqual(cashMissing.ok, true);
cash.option = '';
assert.ok(A.validate(cash, { ownerSign: true, repSign: true, consent: true }).missing.indexOf('option') >= 0);
cash.option = 'Best';

assert.strictEqual(A.pdfFilename(fields, '2026-12-13'), 'Varro-Service-Agreement-Garcia-2026-12-13.pdf');
assert.strictEqual(A.pdfFilename({ clients: '' }, '2026-12-13'), 'Varro-Service-Agreement-Client-2026-12-13.pdf');

var ins = A.payload(fields, { ownerSign: true, repSign: true, consent: true }, { id: 'VA-20261213-AB12', signedAt: '2026-12-13 4:10 PM CT', ymd: '2026-12-13' });
assert.strictEqual(ins.filename, 'Varro-Service-Agreement-Garcia-2026-12-13.pdf');
assert.strictEqual(ins.header.kind, 'INSURANCE');
assert.ok(ins.text.indexOf(A.INSURANCE_TERMS[0]) >= 0);
assert.ok(ins.text.indexOf(A.INSURANCE_TERMS[1]) >= 0);
assert.ok(ins.text.indexOf(A.INSURANCE_TERMS[2]) >= 0);
assert.ok(ins.text.indexOf(A.INSURANCE_PLAIN[0]) >= 0);
assert.ok(ins.text.indexOf(A.INSURANCE_PLAIN[1]) >= 0);
assert.strictEqual(A.INSURANCE_PLAIN.length, 2);
assert.ok(ins.text.indexOf(A.DEDUCTIBLE) >= 0);
assert.ok(ins.text.indexOf(A.VOID_LINE) >= 0);
assert.ok(ins.text.indexOf(A.ADDITIONAL) >= 0);
assert.ok(ins.text.indexOf('1,497') < 0);
assert.ok(ins.text.indexOf('$1,497') < 0);
assert.ok(!/liquidated damages/i.test(ins.text));
assert.ok(ins.text.indexOf('Homeowner initials') < 0);
assert.ok(A.INSURANCE_TERMS.join(' ').indexOf('owes nothing to Contractor.') >= 0);
assert.ok(A.INSURANCE_TERMS.join(' ').indexOf('1,497') < 0);

var cashPayload = A.payload(cash, { ownerSign: true, repSign: true, consent: true }, { id: 'VA-20261213-CD34', signedAt: '2026-12-13 4:12 PM CT', ymd: '2026-12-13' });
assert.strictEqual(cashPayload.header.kind, 'CASH / RETAIL');
assert.ok(cashPayload.text.indexOf(A.CASH_TERMS[0]) >= 0);
assert.ok(cashPayload.text.indexOf(A.CASH_TERMS[1]) >= 0);
assert.ok(cashPayload.text.indexOf(A.CASH_TERMS[2]) >= 0);
assert.ok(cashPayload.text.indexOf(A.CANCEL) >= 0);
assert.ok(cashPayload.text.indexOf('PO Box 606, Wylie, TX 75098') >= 0);
assert.ok(cashPayload.text.indexOf('chris@varrorestoration.com') >= 0);
assert.ok(cashPayload.text.indexOf(A.CASH_PLAIN[5]) >= 0);
assert.ok(cashPayload.text.indexOf(A.VOID_LINE) < 0);
assert.ok(cashPayload.text.indexOf('1,497') < 0);
assert.ok(cashPayload.text.indexOf('Option selected: Best') >= 0);
assert.ok(cashPayload.text.indexOf(A.OFFICE.line) >= 0);

var bytes = Pdf.buildPdf(A.agreementBlocks(fields, { id: 'VA-1', signedAt: '2026-12-13', ymd: '2026-12-13' }));
var file = Buffer.from(bytes).toString('latin1');
assert.ok(file.indexOf('%PDF-1.4') === 0);
assert.ok(file.indexOf('VOID IF INSURANCE DENIES') >= 0);
assert.ok(file.indexOf('1,497') < 0);
assert.ok(file.indexOf('Pat Garcia') >= 0);
var cashFile = Buffer.from(Pdf.buildPdf(A.agreementBlocks(cash, { id: 'VA-2', ymd: '2026-12-13' }))).toString('latin1');
assert.ok(cashFile.indexOf('75098') >= 0);
assert.ok(cashFile.indexOf('varrorestoration.com') >= 0);
assert.ok(cashFile.indexOf('CASH / RETAIL') >= 0);
assert.ok(cashFile.indexOf('VOID IF INSURANCE DENIES') < 0);

console.log('service-agreement-logic: checks passed');
