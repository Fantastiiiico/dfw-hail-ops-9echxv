/* Varro Leads. The web app runs as the owner. Callers must send a Google ID token.
   Change ZOHO.module and ZOHO.fields while the owner picks Leads vs Contacts. */

var ZOHO = {
  module: 'Leads',
  accountsUrl: '',
  apiUrl: '',
  sourceFallback: false,
  sourceMap: {
    'Door Knock': 'Door Knock',
    'Referral': 'Referral',
    'Nextdoor': 'Nextdoor'
  },
  fields: {
    homeowner_first: 'First_Name',
    homeowner_last: 'Last_Name',
    street: 'Company',
    street_again: 'Street',
    city: 'City',
    state: 'State',
    zip: 'Zip_Code',
    phone: 'Phone',
    email: 'Email',
    lead_source: 'Lead_Source',
    notes: 'Description',
    pay_path: 'Pay_Path',
    roof_squares_low: 'Roof_Squares_Low',
    roof_squares_high: 'Roof_Squares_High',
    ballpark_low: 'Ballpark_Low',
    ballpark_high: 'Ballpark_High',
    status: 'Look_Phase'
  }
};

var COLUMNS = [
  'row_id', 'created_at', 'rep_email', 'rep_name', 'homeowner_first', 'homeowner_last',
  'phone', 'email', 'street', 'city', 'state', 'zip', 'lat', 'lng', 'lead_source', 'pay_path',
  'storm_date', 'hail_size', 'roof_squares_low', 'roof_squares_high', 'complexity_key',
  'ballpark_low', 'ballpark_high', 'status', 'notes', 'zoho_id', 'zoho_synced_at', 'sync_error'
];

function prop_(name) {
  return String(PropertiesService.getScriptProperties().getProperty(name) || '').trim();
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var who = verifyToken_(body.token || '');
    if (body.action === 'list') return json_({ ok: true, leads: listFor_(who.email) });
    if (body.action === 'save') return json_({ ok: true, row_id: upsert_(body.lead || {}, who) });
    return json_({ ok: false, error: 'Unknown action.' });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

function doGet() {
  return json_({ ok: false, error: 'Send a POST with a Google sign-in token.' });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function verifyToken_(token) {
  if (!token) throw new Error('Sign in with Google first.');
  var clientId = prop_('OAUTH_CLIENT_ID');
  if (!clientId) throw new Error('OAUTH_CLIENT_ID is not set on the script.');
  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error('Sign-in was not accepted.');
  var info = JSON.parse(res.getContentText());
  if (info.aud !== clientId) throw new Error('Sign-in was not accepted.');
  if (String(info.email_verified) !== 'true') throw new Error('Sign-in was not accepted.');
  var email = String(info.email || '').toLowerCase();
  if (!allowed_(email)) throw new Error('This Google account is not on the Varro list.');
  return { email: email, name: info.name || '' };
}

function allowed_(email) {
  var domain = (prop_('ALLOWED_DOMAIN') || 'varrorestoration.com').toLowerCase();
  var list = prop_('ALLOWED_EMAILS').toLowerCase().split(/[,;\s]+/).filter(function (s) { return s; });
  if (list.indexOf(email) >= 0) return true;
  return domain && email.slice(-(domain.length + 1)) === '@' + domain;
}

function sheet_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName('Leads') || ss.insertSheet('Leads');
  if (sh.getLastRow() === 0) sh.appendRow(COLUMNS);
  var headers = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), COLUMNS.length)).getValues()[0];
  if (!headers[0]) {
    sh.getRange(1, 1, 1, COLUMNS.length).setValues([COLUMNS]);
  }
  return sh;
}

function headerMap_(sh) {
  var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var map = {};
  headers.forEach(function (name, i) { if (name) map[String(name)] = i; });
  return map;
}

function upsert_(lead, who) {
  var rowId = String(lead.row_id || '').trim();
  if (!rowId) throw new Error('The lead is missing a row id.');
  var sh = sheet_();
  var map = headerMap_(sh);
  var values = sh.getDataRange().getValues();
  var target = 0;
  var idCol = map.row_id;
  for (var r = 1; r < values.length; r++) {
    if (String(values[r][idCol] || '') === rowId) { target = r + 1; break; }
  }
  var line = target ? values[target - 1].slice() : new Array(sh.getLastColumn()).fill('');
  COLUMNS.forEach(function (name) {
    if (map[name] == null) return;
    if (name === 'zoho_id' || name === 'zoho_synced_at') return;
    if (lead[name] != null && lead[name] !== '') line[map[name]] = lead[name];
  });
  line[map.row_id] = rowId;
  line[map.rep_email] = who.email;
  if (!line[map.rep_name]) line[map.rep_name] = who.name || lead.rep_name || '';
  if (map.sync_error != null) line[map.sync_error] = '';
  if (target) sh.getRange(target, 1, 1, line.length).setValues([line]);
  else sh.appendRow(line);
  return rowId;
}

function listFor_(email) {
  var sh = sheet_();
  var map = headerMap_(sh);
  var values = sh.getDataRange().getValues();
  var out = [];
  for (var r = 1; r < values.length; r++) {
    if (String(values[r][map.rep_email] || '').toLowerCase() !== email) continue;
    var row = {};
    COLUMNS.forEach(function (name) { row[name] = map[name] == null ? '' : values[r][map[name]]; });
    out.push(row);
  }
  return out;
}

function installZohoTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'syncUnsyncedToZoho') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncUnsyncedToZoho').timeBased().everyMinutes(15).create();
}

function syncUnsyncedToZoho() {
  if (!prop_('ZOHO_REFRESH_TOKEN')) return;
  var sh = sheet_();
  var map = headerMap_(sh);
  var values = sh.getDataRange().getValues();
  var token = zohoToken_();
  for (var r = 1; r < values.length; r++) {
    if (values[r][map.zoho_id]) continue;
    var row = {};
    COLUMNS.forEach(function (name) { row[name] = map[name] == null ? '' : values[r][map[name]]; });
    try {
      var id = pushZoho_(token, row);
      sh.getRange(r + 1, map.zoho_id + 1).setValue(id);
      sh.getRange(r + 1, map.zoho_synced_at + 1).setValue(new Date().toISOString());
      if (map.sync_error != null) sh.getRange(r + 1, map.sync_error + 1).setValue('');
    } catch (err) {
      if (map.sync_error != null) sh.getRange(r + 1, map.sync_error + 1).setValue(String(err && err.message || err).slice(0, 500));
    }
  }
}

function zohoToken_() {
  var accounts = prop_('ZOHO_ACCOUNTS_URL') || ZOHO.accountsUrl || 'https://accounts.zoho.com';
  var res = UrlFetchApp.fetch(accounts + '/oauth/v2/token', {
    method: 'post',
    payload: {
      refresh_token: prop_('ZOHO_REFRESH_TOKEN'),
      client_id: prop_('ZOHO_CLIENT_ID'),
      client_secret: prop_('ZOHO_CLIENT_SECRET'),
      grant_type: 'refresh_token'
    },
    muteHttpExceptions: true
  });
  var body = JSON.parse(res.getContentText() || '{}');
  if (!body.access_token) throw new Error(body.error || 'Zoho did not refresh the token.');
  return body.access_token;
}

function zohoFetch_(token, method, path, payload) {
  var api = prop_('ZOHO_API_URL') || ZOHO.apiUrl || 'https://www.zohoapis.com';
  var opts = {
    method: method,
    headers: { Authorization: 'Zoho-oauthtoken ' + token },
    muteHttpExceptions: true
  };
  if (payload) {
    opts.contentType = 'application/json';
    opts.payload = JSON.stringify(payload);
  }
  var res = UrlFetchApp.fetch(api + path, opts);
  var text = res.getContentText() || '{}';
  var body = JSON.parse(text);
  if (res.getResponseCode() >= 300) throw new Error((body.message || body.error || text).toString().slice(0, 300));
  return body;
}

function digits_(value) { return String(value || '').replace(/\D/g, ''); }

function complexityLabel_(key) {
  var name = String(key || '').trim();
  var map = { simple: 'Simple', medium: 'Medium', complex: 'Complex' };
  if (map[name.toLowerCase()]) return map[name.toLowerCase()];
  if (name === 'Simple' || name === 'Medium' || name === 'Complex') return name;
  return '';
}

function leadSourceForZoho_(source) {
  var name = String(source || '').trim();
  if (!name || name === 'Thumbtack') return '';
  if (ZOHO.sourceFallback && ZOHO.sourceMap[name]) return ZOHO.sourceMap[name];
  if (name === 'Door Knock' || name === 'Referral' || name === 'Nextdoor') return name;
  return '';
}

// Zoho picklists are exact. Pay_Path takes Insurance Claim or Cash Bid. Anything else (Undecided) is left out.
function payPathForZoho_(value) {
  var name = String(value || '').trim().toLowerCase();
  if (name === 'insurance' || name === 'insurance claim') return 'Insurance Claim';
  if (name === 'cash' || name === 'cash bid') return 'Cash Bid';
  return '';
}

// The phone sends complete or needs_intake. Zoho Look_Phase is a different list, so a new lead starts at Lead.
// An existing lead keeps whatever phase it is already in.
function lookPhaseForZoho_(value, isNew) {
  var allowed = ['Lead', 'Contacted', 'Look booked', 'Look done', 'Estimate', 'Collect'];
  var name = String(value || '').trim();
  for (var i = 0; i < allowed.length; i++) { if (allowed[i].toLowerCase() === name.toLowerCase()) return allowed[i]; }
  return isNew ? 'Lead' : '';
}

function varroBlock_(row) {
  var lines = [];
  if (row.rep_name) lines.push('Rep: ' + row.rep_name);
  if (row.storm_date) lines.push('Storm Date: ' + row.storm_date);
  if (row.hail_size !== '' && row.hail_size != null) lines.push('Hail Size: ' + row.hail_size);
  var roof = complexityLabel_(row.complexity_key);
  if (roof) lines.push('Roof Complexity: ' + roof);
  if (row.row_id) lines.push('Sheet Row ID: ' + row.row_id);
  if (!lines.length) return '';
  return '[Varro]\n' + lines.join('\n') + '\n[/Varro]';
}

function mergeVarroBlock_(existing, block) {
  var text = String(existing || '').replace(/\s+$/, '');
  if (!block) return text;
  var re = /\[Varro\][\s\S]*?\[\/Varro\]/;
  if (re.test(text)) return text.replace(re, block);
  if (!text) return block;
  return text + '\n\n' + block;
}

function findExisting_(token, module, row) {
  var phone = digits_(row.phone);
  var found = phone && search_(token, module, '(Phone:equals:' + phone + ')');
  if (found) return found;
  if (row.email) {
    found = search_(token, module, '(Email:equals:' + String(row.email).replace(/[(),]/g, '') + ')');
    if (found) return found;
  }
  if (row.street && row.zip) {
    var street = String(row.street).replace(/[(),]/g, ' ');
    found = search_(token, module, '((Street:equals:' + street + ')and(Zip_Code:equals:' + row.zip + '))');
    if (found) return found;
  }
  if (row.row_id) found = searchWord_(token, module, 'Sheet Row ID: ' + row.row_id);
  return found || '';
}

function search_(token, module, criteria) {
  var api = prop_('ZOHO_API_URL') || ZOHO.apiUrl || 'https://www.zohoapis.com';
  var url = api + '/crm/v2/' + encodeURIComponent(module) + '/search?criteria=' + encodeURIComponent(criteria);
  var res = UrlFetchApp.fetch(url, {
    method: 'get',
    headers: { Authorization: 'Zoho-oauthtoken ' + token },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() === 204) return '';
  var body = JSON.parse(res.getContentText() || '{}');
  var row = body.data && body.data[0];
  return row && row.id ? String(row.id) : '';
}

function searchWord_(token, module, word) {
  var api = prop_('ZOHO_API_URL') || ZOHO.apiUrl || 'https://www.zohoapis.com';
  var url = api + '/crm/v2/' + encodeURIComponent(module) + '/search?word=' + encodeURIComponent(word);
  var res = UrlFetchApp.fetch(url, {
    method: 'get',
    headers: { Authorization: 'Zoho-oauthtoken ' + token },
    muteHttpExceptions: true
  });
  if (res.getResponseCode() !== 200) return '';
  var body = JSON.parse(res.getContentText() || '{}');
  var row = body.data && body.data[0];
  return row && row.id ? String(row.id) : '';
}

function getLead_(token, module, id) {
  var body = zohoFetch_(token, 'get', '/crm/v2/' + encodeURIComponent(module) + '/' + encodeURIComponent(id));
  return (body.data && body.data[0]) || {};
}

function zohoData_(row, description, isNew) {
  var data = {};
  function put(apiName, value) {
    if (value == null || value === '') return;
    data[apiName] = value;
  }
  var last = row.homeowner_last || row.street || 'Homeowner';
  put(ZOHO.fields.homeowner_first, row.homeowner_first);
  put(ZOHO.fields.homeowner_last, last);
  put(ZOHO.fields.street, row.street);
  put(ZOHO.fields.street_again, row.street);
  put(ZOHO.fields.city, row.city);
  put(ZOHO.fields.state, row.state);
  put(ZOHO.fields.zip, row.zip);
  put(ZOHO.fields.phone, row.phone);
  put(ZOHO.fields.email, row.email);
  put(ZOHO.fields.lead_source, leadSourceForZoho_(row.lead_source));
  put(ZOHO.fields.notes, description);
  put(ZOHO.fields.pay_path, payPathForZoho_(row.pay_path));
  put(ZOHO.fields.roof_squares_low, row.roof_squares_low);
  put(ZOHO.fields.roof_squares_high, row.roof_squares_high);
  put(ZOHO.fields.ballpark_low, row.ballpark_low);
  put(ZOHO.fields.ballpark_high, row.ballpark_high);
  put(ZOHO.fields.status, lookPhaseForZoho_(row.status, isNew));
  return data;
}

function pushZoho_(token, row) {
  var module = prop_('ZOHO_MODULE') || ZOHO.module || 'Leads';
  var existing = findExisting_(token, module, row);
  var prior = '';
  if (existing) prior = getLead_(token, module, existing).Description || '';
  else prior = row.notes || '';
  var data = zohoData_(row, mergeVarroBlock_(prior, varroBlock_(row)), !existing);
  if (existing) {
    data.id = existing;
    zohoFetch_(token, 'put', '/crm/v2/' + encodeURIComponent(module), { data: [data] });
    return existing;
  }
  var body = zohoFetch_(token, 'post', '/crm/v2/' + encodeURIComponent(module), { data: [data] });
  var made = body.data && body.data[0];
  var id = made && made.details && made.details.id;
  if (!id) throw new Error((made && made.message) || 'Zoho did not return an id.');
  return String(id);
}
