/* node knock-lead-logic.test.js */
var assert = require('assert');
global.window = global;
require('./knock-lead-logic.js');
var K = global.KnockLead;

assert.deepStrictEqual(K.PRIMARY.map(function (o) { return o.label; }), ['No Contact', 'Not Interested', 'Come Back Later', 'Interested']);
assert.ok(K.MORE.some(function (o) { return o.id === 'inspection'; }));
assert.ok(K.MORE.some(function (o) { return o.id === 'dnk' && o.needsReason; }));
assert.strictEqual(K.REASONS.length, 5);
assert.strictEqual(K.reasonLabel('hostile'), 'Hostile / unsafe');

var dnk = K.logKnock({}, { outcome: 'dnk' });
assert.strictEqual(dnk.ok, false);
assert.strictEqual(dnk.error, 'reason_required');
var bad = K.logKnock({}, { outcome: 'nope' });
assert.strictEqual(bad.ok, false);

var logged = K.logKnock({ ans: null, note: '' }, { outcome: 'interested', note: 'dog in yard', id: 'k1', at: 100 });
assert.strictEqual(logged.ok, true);
assert.strictEqual(logged.phase, 'ask_lead');
assert.strictEqual(logged.house.ans, 'interested');
assert.strictEqual(logged.house.note, 'dog in yard');
var undone = K.undoKnock(logged.undo);
assert.strictEqual(undone.ok, true);
assert.strictEqual(undone.house.ans, null);
assert.strictEqual(undone.removeKnockId, 'k1');

var quiet = K.logKnock({}, { outcome: 'no_contact', id: 'k2' });
assert.strictEqual(quiet.phase, 'logged');
var later = K.logKnock({}, { outcome: 'come_back', id: 'k3' });
assert.strictEqual(later.phase, 'ask_lead');
var booked = K.logKnock({}, { outcome: 'inspection', id: 'k4' });
assert.strictEqual(booked.phase, 'ask_lead');
var skip = K.logKnock({ ans: 'interested', note: 'old', dnkReason: null }, { outcome: 'dnk', reason: 'no_soliciting', id: 'k5' });
assert.strictEqual(skip.house.dnkReason, 'no_soliciting');
var back = K.undoKnock(skip.undo);
assert.strictEqual(back.house.ans, 'interested');
assert.strictEqual(back.house.note, 'old');

assert.strictEqual(K.onNewLead('no').phase, 'advance');
assert.strictEqual(K.onNewLead('yes').phase, 'intake_choice');
assert.strictEqual(K.onNewLead('maybe').ok, false);
assert.strictEqual(K.onIntakeWhen('now').phase, 'intake_form');
assert.strictEqual(K.onIntakeWhen('later').phase, 'stub');

var stub = K.makeLead({
  id: 'L1', address: '14 Waterstone Dr, Rockwall, TX 75032', lat: 32.89, lon: -96.41,
  knockedAt: 200, rep: 'Chris', outcome: 'interested', homeowner: 'Ada Lovelace'
}, 'stub');
assert.strictEqual(stub.status, 'needs_intake');
assert.strictEqual(stub.sync, 'pending');
var queue = K.needsIntake([stub, K.makeLead({ id: 'L2', outcome: 'interested' }, 'full')]);
assert.strictEqual(queue.length, 1);
assert.strictEqual(queue[0].id, 'L1');

var done = K.completeIntake(stub, { homeowner: 'Ada Lovelace', phone: '2145550100', email: 'ada@example.com', notes: 'soft metal', at: 300 });
assert.strictEqual(done.status, 'complete');
assert.strictEqual(done.phone, '2145550100');
assert.strictEqual(K.needsIntake([done]).length, 0);

assert.strictEqual(K.syncChip([done]).label, 'Pending sync');
var synced = K.markSync(done, { ok: true, at: 400 });
assert.strictEqual(synced.sync, 'synced');
assert.strictEqual(K.syncChip([synced]).label, 'All synced');
var offline = K.markSync(done, { offline: true });
assert.strictEqual(offline.sync, 'pending');
assert.strictEqual(offline.syncError, 'offline');
var missing = K.markSync(done, { configured: false });
assert.strictEqual(missing.sync, 'error');
assert.strictEqual(missing.syncError, 'not_configured');
assert.strictEqual(K.syncChip([missing]).label, 'Pending sync');
var body = K.leadPayload(synced, 'lead');
assert.strictEqual(body.kind, 'varro_lead_v1');
assert.strictEqual(body.homeowner, 'Ada Lovelace');
assert.strictEqual(body.id, 'L1');

assert.strictEqual(K.daysLeft('2026-04-27', '2026-04-27'), 365);
assert.strictEqual(K.daysLeft('2026-04-27', '2027-04-27'), 0);
assert.strictEqual(K.daysLeft('2026-04-27', '2027-04-28'), -1);
assert.strictEqual(K.ownerDisplay(''), 'Unavailable');
assert.strictEqual(K.ownerDisplay('  '), 'Unavailable');
assert.strictEqual(K.ownerDisplay('N/A'), 'Unavailable');
assert.strictEqual(K.ownerDisplay('Pat Garcia'), 'Pat Garcia');

var poly = { type: 'Polygon', coordinates: [[[-96.5, 32.8], [-96.3, 32.8], [-96.3, 33.0], [-96.5, 33.0], [-96.5, 32.8]]] };
var hit = K.hailAt(32.89, -96.41, [{ n: 13, d: '2026-04-27', lat: 32.89, lon: -96.41, nm: 'Rockwall / Dallas', gm: 2.75, g: poly }], '2026-11-08');
assert.strictEqual(hit.available, true);
assert.strictEqual(hit.inches, '2.75"');
assert.strictEqual(hit.rank, '13');
assert.ok(hit.daysLeft > 0);
var old = K.hailAt(32.89, -96.41, [{ d: '2020-01-01', nm: 'Old', gm: 2, g: poly }], '2026-11-08');
assert.strictEqual(old.available, false);
var outside = K.hailAt(30, -97, [{ d: '2026-04-27', nm: 'Far', gm: 1, g: poly }], '2026-11-08');
assert.strictEqual(outside.available, false);

var line = K.opener({ rep: 'Chris Hale', hail: hit, yearBuilt: 1998 });
assert.ok(/I'm Chris,/.test(line));
assert.ok(/2\.75"/.test(line));
assert.ok(/quick look/.test(line));
assert.ok(!/\bfree\b/i.test(line));
assert.ok(!/just following up/i.test(line));
assert.ok(!/urgent|lawsuit|danger/i.test(line));
var plain = K.opener({ rep: '' });
assert.ok(/quick look/.test(plain));
assert.ok(!/\bfree\b/i.test(plain));

var nxt = K.nextHouse([
  { key: 'a', lat: 1, lon: 1, ans: 'interested' },
  { key: 'b', lat: 1.2, lon: 1.2, ans: null },
  { key: 'c', lat: 5, lon: 5, ans: null }
], { lat: 1.1, lon: 1.1 }, 'a');
assert.strictEqual(nxt.key, 'b');

console.log('knock-lead-logic: checks passed');
