/* node proposal-estimate-logic.test.js */
var assert = require('assert');
var fs = require('fs');
global.window = global;
require('./pdf-lite.js');
require('./proposal-fonts.js');
require('./proposal-estimate-logic.js');
var L = global.ProposalEstimateLogic;
var Pdf = global.PdfLite;

function jpegFile(path) {
  var buf = fs.readFileSync(path);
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
var estimated = L.prefill({
  lead: lead,
  report: { address: lead.address, squares: 28.4 },
  estimate: { squaresHigh: 32.66, wastePct: 15, pitchLabel: '6/12', quoteLow: 14807, quoteHigh: 20257, steep: true, story: false }
});
assert.strictEqual(estimated.price, '20257');
assert.strictEqual(estimated.pricingConfirmed, false);
assert.ok(String(estimated.scope.roofSize || '').indexOf('32.7 squares') >= 0 || String(estimated.scope.roofSize || '').indexOf('32.66 squares') >= 0);
assert.ok(JSON.stringify(estimated.scope).indexOf('475') < 0);
assert.ok(JSON.stringify(estimated.scope).indexOf('Good') < 0);
var estimatedPdf = L.build(estimated, { fonts: global.ProposalFonts, logo: jpegFile('./assets/varro-logo.jpg'), defaultPhoto: jpegFile('./assets/illustrative-roof.jpg') });
assert.ok(estimatedPdf.text.indexOf('$') < 0);
assert.ok(estimatedPdf.text.indexOf('20257') < 0);
assert.ok(estimatedPdf.text.indexOf('supplements') < 0);
assert.ok(estimatedPdf.text.indexOf('Supplements are additional amounts') < 0);
assert.ok(estimatedPdf.text.indexOf('Roof size') >= 0);
assert.ok(estimatedPdf.text.indexOf('Protection and cleanup') >= 0);
estimated.pricingConfirmed = true;
var estimatedConfirmed = L.build(estimated, { fonts: global.ProposalFonts });
assert.ok(estimatedConfirmed.text.indexOf('$20,257.00 + supplements') >= 0);
assert.ok(estimatedConfirmed.text.indexOf("Supplements are additional amounts your insurance company approves and pays for covered work that wasn't included in its original estimate.") >= 0);
assert.ok(estimatedConfirmed.text.indexOf('$10,128.50 + supplements') < 0);
assert.ok(estimatedConfirmed.text.indexOf('14807') < 0);
var sixFigure = L.prefill({
  lead: lead,
  report: { address: lead.address, squares: 28.4 },
  estimate: { squaresHigh: 32.66, wastePct: 15, pitchLabel: '6/12', quoteHigh: 125000, steep: false }
});
sixFigure.price = '125000';
sixFigure.pricingConfirmed = true;
var sixFigurePdf = L.build(sixFigure, { fonts: global.ProposalFonts });
assert.ok(sixFigurePdf.text.indexOf('$125,000.00 + supplements') >= 0);
assert.ok(sixFigurePdf.text.indexOf('$62,500.00 + supplements') < 0);
assert.ok(estimatedConfirmed.bytes.length > 1000);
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

var blank = L.prefill({});
assert.strictEqual(blank.clients, '');
assert.strictEqual(blank.email, '');
assert.strictEqual(blank.street, '');
assert.ok(String(blank.clients).indexOf('Alex') < 0);
assert.ok(JSON.stringify(blank).indexOf('Sample Oak') < 0);
assert.ok(JSON.stringify(blank).indexOf('13997') < 0);

var assets = { fonts: global.ProposalFonts, logo: jpegFile('./assets/varro-logo.jpg'), defaultPhoto: jpegFile('./assets/illustrative-roof.jpg') };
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
assert.ok(confirmed.text.indexOf('3.8%') < 0);
assert.ok(confirmed.text.indexOf('Illustrative roof photo') >= 0);
assert.ok(unconfirmed.text.indexOf('Illustrative roof photo') >= 0);
assert.ok(unconfirmed.text.indexOf('Protection and cleanup') >= 0);
assert.ok(unconfirmed.text.indexOf('Roofing nails and sealant') >= 0);
assert.ok(confirmed.text.indexOf('Workmanship warranty.') >= 0);
assert.ok(confirmed.text.indexOf('Change orders.') >= 0);
assert.ok(confirmed.text.indexOf('Payment.') >= 0);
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
var measureSrc = fs.readFileSync('./roof-measure.js', 'utf8');
assert.ok(measureSrc.indexOf('window.print') < 0);
assert.ok(measureSrc.indexOf('openProposal') >= 0);
assert.ok(measureSrc.indexOf('showReport(row.report)') >= 0);

console.log('proposal-estimate-logic: checks passed');
