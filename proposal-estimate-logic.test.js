/* node proposal-estimate-logic.test.js */
var assert = require('assert');
var fs = require('fs');
global.window = global;
require('./pdf-lite.js');
require('./proposal-fonts.js');
require('./proposal-estimate-logic.js');
var L = global.ProposalEstimateLogic;
var Pdf = global.PdfLite;

function jpegLogo() {
  var buf = fs.readFileSync('./assets/varro-logo.jpg');
  var bytes = new Uint8Array(buf);
  var size = Pdf.jpegSize(bytes);
  return { bytes: bytes, w: size.w, h: size.h };
}

var lead = {
  homeowner: 'Alex Rivera',
  phone: '2145550199',
  email: 'alex.rivera@example.com',
  address: '88 Sample Oak Dr, Plano, TX 75024',
  ballparkLow: 5467,
  ballparkHigh: 7487,
  contractPrice: '12000'
};
var fields = L.prefill({
  lead: lead,
  report: { address: lead.address, squares: 28.4, ballparkLow: 5467, ballparkHigh: 7487 },
  ownerName: 'Pat Garcia',
  repName: 'Jordan Hale',
  date: '2026-12-30'
});
assert.strictEqual(fields.clients, 'Alex Rivera');
assert.strictEqual(fields.street, '88 Sample Oak Dr');
assert.strictEqual(fields.city, 'Plano');
assert.strictEqual(fields.zip, '75024');
assert.strictEqual(fields.price, '');
assert.strictEqual(fields.pricingConfirmed, false);
assert.strictEqual(fields.jobType, 'replacement');
assert.ok(fields.scope.length >= 8);
assert.ok(JSON.stringify(fields).indexOf('5467') < 0);
assert.ok(JSON.stringify(fields).indexOf('7487') < 0);

assert.strictEqual(L.confirmedPrice(fields), null);
assert.strictEqual(L.confirmedPrice({ price: '13997', pricingConfirmed: false }), null);
assert.strictEqual(L.confirmedPrice({ price: '13997', pricingConfirmed: true }), 13997);
assert.strictEqual(L.shareText(fields), 'Proposal estimate from Varro Restoration. Pricing will be confirmed on site.');
assert.ok(L.shareText(fields).indexOf('$') < 0);
assert.strictEqual(L.pdfFilename(fields, '2026-12-30'), 'Varro-Proposal-Estimate-Rivera-2026-12-30.pdf');
assert.ok(L.pdfFilename(fields, '2026-12-30').indexOf('13997') < 0);

var assets = { fonts: global.ProposalFonts, logo: jpegLogo() };
var unconfirmed = L.build(fields, assets);
assert.ok(unconfirmed.pageCount <= 2);
assert.ok(unconfirmed.pageCount >= 1);
assert.ok(unconfirmed.text.indexOf('Pricing will be confirmed on site.') >= 0);
assert.ok(unconfirmed.text.indexOf('$') < 0);
assert.ok(unconfirmed.text.indexOf('5467') < 0);
assert.ok(unconfirmed.text.indexOf('7487') < 0);
assert.ok(unconfirmed.text.indexOf('12000') < 0);
assert.ok(unconfirmed.text.indexOf('After confirmation') >= 0);
assert.ok(unconfirmed.text.indexOf('50% upfront') >= 0);
assert.ok(unconfirmed.text.indexOf('50% at completion') >= 0);
assert.ok(unconfirmed.text.indexOf('50/30/20') < 0);
assert.ok(!/tax/i.test(unconfirmed.text));
assert.ok(unconfirmed.text.indexOf('Wylie') < 0);
assert.ok(unconfirmed.text.indexOf('FM 544') < 0);
assert.ok(unconfirmed.text.indexOf('Photo permission (optional).') >= 0);
assert.ok(unconfirmed.text.indexOf('Saying no does not affect your project') >= 0);
assert.ok(unconfirmed.text.indexOf('Yes, you may use photos of my project in your marketing.') >= 0);
assert.ok(unconfirmed.text.indexOf('No, please keep my photos private.') >= 0);
assert.ok(unconfirmed.text.indexOf('5-year workmanship warranty') >= 0);
assert.ok(unconfirmed.text.indexOf('Good') < 0);
assert.ok(unconfirmed.text.indexOf('Better') < 0);
assert.ok(unconfirmed.filename.indexOf('$') < 0);
assert.ok(unconfirmed.shareText.indexOf('$') < 0);

var confirmedFields = L.applyPriceChange(fields, '13997');
confirmedFields.pricingConfirmed = true;
assert.strictEqual(L.confirmedPrice(confirmedFields), 13997);
var confirmed = L.build(confirmedFields, assets);
assert.ok(confirmed.text.indexOf('$13,997.00') >= 0);
assert.ok(confirmed.text.indexOf('$6,998.50') >= 0);
assert.ok(confirmed.text.indexOf('Pricing confirmed on site') >= 0);
assert.ok(confirmed.text.indexOf('Pricing will be confirmed on site.') < 0);
assert.ok(confirmed.shareText.indexOf('$13,997.00') >= 0);
assert.ok(confirmed.text.indexOf('3.8%') >= 0);
assert.ok(!/tax/i.test(confirmed.text));

var changed = L.applyPriceChange(confirmedFields, '14997');
assert.strictEqual(changed.pricingConfirmed, false);
var scoped = L.applyScopeChange(confirmedFields, { scope: confirmedFields.scope.concat([{ title: 'Extra flashing', detail: 'Add flashing at the chimney.' }]) });
assert.strictEqual(scoped.pricingConfirmed, false);

var repair = L.prefill({ lead: lead, jobType: 'repair', date: '2026-12-30', repName: 'Jordan Hale' });
repair.jobType = 'repair';
repair.scope = L.defaultScope('repair', 'IKO Dynasty');
var repairPdf = L.build(repair, assets);
assert.strictEqual(repairPdf.pageCount, 1);
assert.ok(repairPdf.text.indexOf('2-year workmanship warranty') >= 0);
assert.ok(repairPdf.text.indexOf('$') < 0);

var file = Buffer.from(unconfirmed.bytes).toString('latin1');
assert.ok(file.indexOf('%PDF-1.4') === 0);
assert.ok(unconfirmed.text.indexOf('Pricing will be confirmed on site.') >= 0);
assert.ok(unconfirmed.text.indexOf('$13,997') < 0);
assert.ok(unconfirmed.text.indexOf('5467') < 0);
var confirmedFile = Buffer.from(confirmed.bytes).toString('latin1');
assert.ok(confirmed.text.indexOf('$13,997.00') >= 0);
assert.ok(confirmedFile.indexOf('/TrueType') >= 0);

var sag = Pdf.buildPdf([{ text: 'Service agreement still builds', size: 12 }]);
assert.ok(Buffer.from(sag).toString('latin1').indexOf('%PDF-1.4') === 0);

console.log('proposal-estimate-logic: checks passed');
