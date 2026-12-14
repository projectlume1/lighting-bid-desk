/**
 * Lume client portal: the only door clients have into the Register.
 * Add this as a third file (ClientPortal.gs) in the Lume Register's Apps Script project, next to
 * Code.gs and BidDesk.gs, then deploy a new version of the same web app. BidDesk.gs doPost hands
 * every "client_*" action to this file.
 *
 * What a client can ever receive is fixed by CP_CLIENT_FIELDS below. Costs, bid totals, margins,
 * internal notes, follow-up dates, manufacturer requests and contact emails are never read into a
 * client answer, whatever the request asks for.
 *
 * Tabs
 *   Client_Access  one row per access code: which client it opens, active, last seen
 *   Client_Intake  new projects and access requests sent from the portal
 *
 * Public actions (no team key; the access code is the only credential):
 *   { action: "client_view",   code }                    -> { client, bids:[client-safe fields] }
 *   { action: "client_intake", code?, kind, company, contact, email, phone, project, location,
 *     bid_date, architect, files_link, message, website }  -> { ok }   (website is a bot trap)
 * Team actions (BIDDESK_KEY required, sent by the Bid Desk):
 *   client_codes_list, client_code_new {client, projects}, client_code_revoke {code},
 *   client_intake_list, client_intake_status {id, status}
 */

var CP_ACCESS = 'Client_Access';
var CP_INTAKE = 'Client_Intake';
var CP_ACCESS_COLS = ['code', 'client', 'projects', 'active', 'created', 'last_seen', 'views'];
var CP_INTAKE_COLS = ['id', 'received', 'kind', 'status', 'company', 'contact', 'email', 'phone', 'project',
  'location', 'bid_date', 'architect', 'files_link', 'message', 'client_from_code'];
var CP_INTAKE_FIELDS = ['company', 'contact', 'email', 'phone', 'project', 'location', 'bid_date', 'architect',
  'files_link', 'message'];
var CP_STAGE = { 'Bidding': 'In preparation', 'Submitted': 'Quotation sent', 'Won': 'Awarded',
  'Lost': 'Closed', 'No bid': 'Closed' };

var CP_PORTAL_URL = 'https://projectlume1.github.io/lighting-bid-desk/portal/';
var CP_TEST_CLIENT = 'Fenwick Hale Architects';   // the sample client, so the test link shows the sample bid

function setupClientPortal() {
  cpSheet_(CP_ACCESS, CP_ACCESS_COLS);
  cpSheet_(CP_INTAKE, CP_INTAKE_COLS);
  Logger.log('Client portal tabs ready.');
}

/** Public: the portal page. Never trusts anything but the code. */
function cpPublic_(body) {
  if (body.action === 'client_view') return cpView_(String(body.code || ''));
  if (body.action === 'client_intake') return cpIntake_(body);
  return { ok: false, error: 'unknown action' };
}

/** Team: called only after BidDesk.gs has checked BIDDESK_KEY. */
function cpTeam_(body) {
  if (body.action === 'client_codes_list') return { ok: true, codes: cpRead_(CP_ACCESS, CP_ACCESS_COLS) };
  if (body.action === 'client_code_new') {
    var client = cpClip_(body.client, 120);
    if (!client) return { ok: false, error: 'client name missing' };
    var code = cpNewCode_();
    cpSheet_(CP_ACCESS, CP_ACCESS_COLS).appendRow(cpRow_(CP_ACCESS_COLS, {
      code: code, client: client, projects: cpClip_(body.projects, 2000), active: 'yes',
      created: new Date().toISOString(), last_seen: '', views: '0' }));
    return { ok: true, code: code, client: client };
  }
  if (body.action === 'client_code_revoke') {
    var n = cpSet_(CP_ACCESS, CP_ACCESS_COLS, 'code', String(body.code || ''), { active: 'no' });
    return { ok: n > 0, error: n ? '' : 'code not found' };
  }
  if (body.action === 'client_intake_list') return { ok: true, intake: cpRead_(CP_INTAKE, CP_INTAKE_COLS) };
  if (body.action === 'client_intake_status') {
    var m = cpSet_(CP_INTAKE, CP_INTAKE_COLS, 'id', String(body.id || ''), { status: cpClip_(body.status, 40) });
    return { ok: m > 0, error: m ? '' : 'request not found' };
  }
  return { ok: false, error: 'unknown action' };
}

/* ---------- client view ---------- */

function cpView_(code) {
  if (cpTooMany_('cp_fail', 120)) return { ok: false, error: 'busy' };
  var acc = cpFindCode_(code);
  if (!acc) { cpBump_('cp_fail'); return { ok: false, error: 'bad code' }; }
  var client = acc.client, wanted = {};
  String(acc.projects || '').split('|').forEach(function (p) { p = cpKey_(p); if (p) wanted[p] = 1; });
  var bids = (typeof bdRead_ === 'function' ? bdRead_(BD_BIDS, BD_BID_COLS) : []).filter(function (b) {
    if (!b.project || String(b.portal || '').toLowerCase() === 'hide') return false;
    var who = b.bidding_to || b.architect;
    return wanted[cpKey_(b.project)] || cpKey_(who) === cpKey_(client);
  }).map(cpClientBid_);
  bids.sort(function (a, b) { return String(a.bid_date).localeCompare(String(b.bid_date)); });
  cpSet_(CP_ACCESS, CP_ACCESS_COLS, 'code', code, {
    last_seen: new Date().toISOString(), views: String((+acc.views || 0) + 1) });
  return { ok: true, client: client, bids: bids, at: new Date().toISOString() };
}

/** The whitelist. Add a field here only if a client may see it. */
function cpClientBid_(b) {
  var url = String(b.quote_url || '');
  return {
    project: b.project,
    architect: b.architect || '',
    bid_date: b.bid_date || '',
    stage: CP_STAGE[b.status] || 'In preparation',
    submitted: /submitted|won|lost/i.test(b.status || '') ? (b.submitted || '') : '',
    quote_no: /submitted|won|lost/i.test(b.status || '') ? (b.quote_no || '') : '',
    note: b.client_note || '',
    quote_url: /^https:\/\//i.test(url) ? url : '',
    updated: String(b.updated_at || '').slice(0, 10)
  };
}

/* ---------- intake ---------- */

function cpIntake_(body) {
  if (body.website) return { ok: true };   // bot trap: pretend it worked
  if (cpTooMany_('cp_intake', 40)) return { ok: false, error: 'busy' };
  var email = cpClip_(body.email, 200);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'email' };
  if (!cpClip_(body.contact, 120) && !cpClip_(body.company, 120)) return { ok: false, error: 'name' };
  var acc = body.code ? cpFindCode_(String(body.code)) : null;
  var row = { id: Utilities.getUuid().slice(0, 8), received: new Date().toISOString(),
    kind: body.kind === 'access' ? 'Access request' : 'New project', status: 'New',
    client_from_code: acc ? acc.client : '' };
  CP_INTAKE_FIELDS.forEach(function (f) { row[f] = cpClip_(body[f], f === 'message' ? 3000 : 300); });
  var link = row.files_link;
  if (link && !/^https?:\/\//i.test(link)) row.files_link = '';
  cpBump_('cp_intake');
  cpSheet_(CP_INTAKE, CP_INTAKE_COLS).appendRow(cpRow_(CP_INTAKE_COLS, row));
  return { ok: true };
}

/* ---------- helpers ---------- */

// Test code for the sample client. Only its SHA-256 is stored here, so the code itself is not in the
// repository. Set CP_TEST_HASH to '' to switch it off.
var CP_TEST_HASH = 'e170fa58f1fe8d29cc38530f4d513634a8f3ef263721e3b7819ffe34970883b9';

function cpHash_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s).map(function (b) {
    return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}

function cpFindCode_(code) {
  if (!/^[A-Za-z0-9]{12,40}$/.test(code)) return null;
  if (CP_TEST_HASH && cpHash_(code) === CP_TEST_HASH) return { code: code, client: CP_TEST_CLIENT, projects: '', views: '0', active: 'yes' };
  var rows = cpRead_(CP_ACCESS, CP_ACCESS_COLS);
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].code === code && String(rows[i].active).toLowerCase() !== 'no') return rows[i];
  }
  return null;
}

function cpNewCode_() {
  var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', s = '';
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid() + Date.now());
  for (var i = 0; i < 20; i++) s += abc.charAt(((bytes[i] % 256) + 256) % abc.length);
  return s;
}

function cpKey_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function cpClip_(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n).replace(/^[=+\-@]/, "'$&"); }

function cpTooMany_(name, max) {
  var c = CacheService.getScriptCache(), v = +(c.get(name) || 0);
  return v >= max;
}
function cpBump_(name) {
  var c = CacheService.getScriptCache(), v = +(c.get(name) || 0);
  c.put(name, String(v + 1), 3600);
}

function cpSheet_(name, cols) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:Z').setNumberFormat('@');
  }
  return sh;
}

function cpRow_(cols, o) { return cols.map(function (c) { return o[c] == null ? '' : String(o[c]); }); }

function cpRead_(name, cols) {
  var sh = cpSheet_(name, cols), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  return sh.getRange(2, 1, n, head.length).getDisplayValues().map(function (row) {
    var o = {}; head.forEach(function (h, i) { if (h) o[h] = row[i]; }); return o;
  });
}

function cpSet_(name, cols, idCol, id, changes) {
  if (!id) return 0;
  var sh = cpSheet_(name, cols), n = sh.getLastRow() - 1;
  if (n < 1) return 0;
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0], idI = head.indexOf(idCol);
  var ids = sh.getRange(2, idI + 1, n, 1).getDisplayValues(), hit = 0;
  for (var i = 0; i < ids.length; i++) {
    if (ids[i][0] !== id) continue;
    for (var k in changes) { var j = head.indexOf(k); if (j >= 0) sh.getRange(i + 2, j + 1).setValue(changes[k]); }
    hit++;
  }
  return hit;
}
