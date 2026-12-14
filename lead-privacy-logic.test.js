/* Node checks for lead privacy and the sheet row. Run: node lead-privacy-logic.test.js */
var assert = require('assert');
require('./lead-privacy-logic.js');
var P = global.LeadPrivacy;

var lead = {
  id: 'Ltest',
  address: '14 Waterstone Dr, Rockwall, TX 75032',
  lat: 32.89,
  lon: -96.4,
  outcome: 'interested',
  outcomeLabel: 'Interested',
  status: 'complete',
  sync: 'pending',
  knockedAt: Date.parse('2026-12-14T18:00:00Z'),
  homeowner: 'Pat Garcia',
  phone: '(214) 555-0199',
  email: 'Pat@Example.com',
  notes: 'Dog in the yard',
  leadSource: 'Door Knock',
  payPath: 'Insurance',
  complexityKey: 'medium',
  roofSquaresLow: 10,
  roofSquaresHigh: 11.5,
  ballparkLow: 5467,
  ballparkHigh: 7487,
  hail: { date: '2026-04-27', inches: '2.75' }
};

var card = P.localCard(lead);
assert.strictEqual(card.address, lead.address);
assert.strictEqual(card.outcome, 'interested');
assert.ok(card.rowId);
assert.strictEqual(card.homeowner, undefined);
assert.strictEqual(card.phone, undefined);
assert.strictEqual(card.email, undefined);
assert.strictEqual(card.notes, undefined);
assert.strictEqual(P.hasPersonal(card), false);
var dumped = JSON.stringify(card);
assert.strictEqual(dumped.indexOf('2145550199'), -1);
assert.strictEqual(dumped.indexOf('Garcia'), -1);
assert.strictEqual(dumped.indexOf('Example.com'), -1);
assert.strictEqual(dumped.indexOf('Dog'), -1);

var row = P.sheetRow(lead, { email: 'Rep@VarroRestoration.com', name: 'Chris' });
assert.strictEqual(row.phone, '2145550199');
assert.strictEqual(row.email, 'pat@example.com');
assert.strictEqual(row.homeowner_first, 'Pat');
assert.strictEqual(row.homeowner_last, 'Garcia');
assert.strictEqual(row.street, '14 Waterstone Dr');
assert.strictEqual(row.city, 'Rockwall');
assert.strictEqual(row.state, 'TX');
assert.strictEqual(row.zip, '75032');
assert.strictEqual(row.rep_email, 'rep@varrorestoration.com');
assert.strictEqual(row.lead_source, 'Door Knock');
assert.strictEqual(row.complexity_key, 'medium');
assert.strictEqual(row.storm_date, '2026-04-27');
P.COLUMNS.forEach(function (name) { assert.ok(Object.prototype.hasOwnProperty.call(row, name), name); });
assert.strictEqual(P.sheetRow(lead, {}).row_id, P.sheetRow(lead, {}).row_id);
var posted = P.saveRequest(lead, 'id-token', { email: 'a@varrorestoration.com', name: 'Chris' });
assert.strictEqual(posted.action, 'save');
assert.strictEqual(posted.token, 'id-token');
assert.strictEqual(posted.lead.row_id, lead.rowId);
assert.strictEqual(posted.lead.phone, '2145550199');

assert.strictEqual(P.sourceForZoho('Door Knock'), 'Cold Call');
assert.strictEqual(P.sourceForZoho('Referral'), 'External Referral');
assert.strictEqual(P.sourceForZoho('Thumbtack'), 'Advertisement');
assert.strictEqual(P.sourceForZoho('Nextdoor'), 'Advertisement');
assert.strictEqual(P.sourceForZoho('Website'), 'Website');
assert.strictEqual(P.sourceForZoho('Door Knock', false), 'Door Knock');

var saved = P.stage({ local: [], outbox: [] }, lead, { ok: true });
assert.strictEqual(saved.local.length, 1);
assert.strictEqual(saved.outbox.length, 0);
assert.strictEqual(saved.local[0].sync, 'synced');
assert.strictEqual(saved.message, 'saved to Varro');
assert.strictEqual(P.hasPersonal(saved.local[0]), false);
assert.strictEqual(JSON.stringify(saved.local).indexOf('2145550199'), -1);
assert.strictEqual(JSON.stringify(saved.local).indexOf('Dog'), -1);

var queued = P.stage({ local: [], outbox: [] }, lead, { configured: false });
assert.strictEqual(queued.message, 'Lead backend not set up');
assert.strictEqual(queued.outbox.length, 1);
assert.strictEqual(queued.outbox[0].phone, lead.phone);
assert.strictEqual(P.hasPersonal(queued.local[0]), false);
assert.strictEqual(queued.local[0].sync, 'pending');

var offline = P.stage({ local: [], outbox: [] }, lead, { offline: true });
assert.strictEqual(offline.message, 'waiting to sync');
assert.strictEqual(offline.outbox[0].notes, 'Dog in the yard');

var knocks = P.scrubValue('cvv_knocks', JSON.stringify([{ addr: '1 Main', note: 'secret note', outcome: 'interested' }]));
assert.strictEqual(JSON.parse(knocks)[0].note, '');
assert.strictEqual(JSON.parse(knocks)[0].outcome, 'interested');
var leadsRaw = P.scrubValue('cvv_leads_v1', JSON.stringify([lead]));
assert.strictEqual(P.hasPersonal(JSON.parse(leadsRaw)[0]), false);

var unnamed = P.splitName('', '9 Oak St');
assert.strictEqual(unnamed.last, '9 Oak St');

console.log('lead-privacy-logic ok');
