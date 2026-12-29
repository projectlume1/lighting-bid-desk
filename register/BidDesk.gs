/**
 * Lume Bid Desk <-> Lume Register sync.
 * Add this as a second file (BidDesk.gs) in the Lume Register's Apps Script project, next to the
 * archive engine's Code.gs, then deploy a new version of the same web app. Code.gs owns doGet
 * (archive feed); this file adds doPost, which Code.gs does not use.
 *
 * Setup once: run setupBidDesk(). It creates the two tabs and, if missing, a random BIDDESK_KEY
 * script property (shown in the execution log). Type that key once into the Bid Desk
 * (Follow-up and clients > Sync with the Lume Register). The key is never stored in the site.
 *
 * Tabs
 *   BidDesk_Bids      one row per project: status, client, follow-up, totals, and the three
 *                     client-portal columns (portal show/hide, client_note, quote_url)
 *   BidDesk_Requests  one row per project + manufacturer price request: sent / received dates,
 *                     the request email text and a ready chase text. rep_email and draft_state
 *                     are for people and Make to fill; the app never overwrites them.
 *
 * Request body (POST, Content-Type text/plain, JSON):
 *   { key, action: "push", bids: [...], requests: [...] }  -> upserts by project / request_id
 *   { key, action: "pull" }                                -> { bids, requests }
 *   { key, action: "quotes" }                              -> { quotes }  read only, from the Quotes tab
 * A row is only overwritten when the incoming updated_at is newer than the row's, so edits made
 * in the sheet (for example Make filling "received") win until the app changes that row again.
 */

var BD_BIDS = 'BidDesk_Bids';
var BD_REQ = 'BidDesk_Requests';
var BD_BID_COLS = ['project', 'architect', 'bidding_to', 'contact', 'bid_date', 'status', 'submitted',
  'next_follow_up', 'notes', 'bid_total', 'cost_total', 'types', 'in_bid', 'to_source', 'quote_no',
  'updated_at', 'contact_email', 'follow_up_text', 'portal', 'client_note', 'quote_url'];
var BD_REQ_COLS = ['request_id', 'project', 'manufacturer', 'rep_email', 'types', 'sent', 'received',
  'days_waiting', 'bid_date', 'request_text', 'chase_text', 'draft_state', 'updated_at'];
var BD_QUOTES = 'Quotes';   // filled by the inbox workflow in Make; the app only reads it
var BD_QUOTE_COLS = ['received_at', 'email_id', 'from', 'manufacturer', 'project', 'fixture_type', 'catalog_no',
  'unit_price', 'lead_time', 'attachment_link', 'status', 'notes', 'valid_until'];
var BD_APP_KEEP = { rep_email: 1, draft_state: 1 };   // columns the app never writes

function setupBidDesk() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  [[BD_BIDS, BD_BID_COLS], [BD_REQ, BD_REQ_COLS]].forEach(function (t) {
    var sh = ss.getSheetByName(t[0]) || ss.insertSheet(t[0]);
    sh.getRange(1, 1, 1, t[1].length).setValues([t[1]]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:Z').setNumberFormat('@');   // keep dates and codes as plain text
  });
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('BIDDESK_KEY')) {
    var key = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
    props.setProperty('BIDDESK_KEY', key);
    Logger.log('BIDDESK_KEY created: ' + key + '  (type it into the Bid Desk once)');
  } else {
    Logger.log('BIDDESK_KEY already set (Project Settings > Script properties).');
  }
}

function doPost(e) {
  var out = function (o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); };
  var body;
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { return out({ ok: false, error: 'bad json' }); }
  // client portal: public actions carry no team key and only ever get client-safe fields (ClientPortal.gs)
  if (body.action === 'client_view' || body.action === 'client_intake') return out(cpPublic_(body));
  var key = PropertiesService.getScriptProperties().getProperty('BIDDESK_KEY');
  if (!key || body.key !== key) return out({ ok: false, error: 'bad key' });
  if (/^client_/.test(String(body.action || ''))) return out(cpTeam_(body));
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (body.action === 'push') {
      var nb = bdUpsert_(BD_BIDS, BD_BID_COLS, 'project', body.bids || []);
      (body.requests || []).forEach(function (r) { r.days_waiting = bdDaysWaiting_(r.sent, r.received); });
      var nr = bdUpsert_(BD_REQ, BD_REQ_COLS, 'request_id', body.requests || []);
      return out({ ok: true, bids: nb, requests: nr, at: new Date().toISOString() });
    }
    if (body.action === 'pull') {
      bdRefreshWaiting_();
      return out({ ok: true, bids: bdRead_(BD_BIDS, BD_BID_COLS), requests: bdRead_(BD_REQ, BD_REQ_COLS) });
    }
    if (body.action === 'quotes') return out({ ok: true, quotes: bdQuotes_() });
    return out({ ok: false, error: 'unknown action' });
  } finally { lock.releaseLock(); }
}

function bdSheet_(name, cols) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) { setupBidDesk(); sh = ss.getSheetByName(name); }
  return sh;
}

function bdRead_(name, cols) {
  var sh = bdSheet_(name, cols), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  return sh.getRange(2, 1, n, head.length).getDisplayValues().map(function (row) {
    var o = {}; head.forEach(function (h, i) { if (h) o[h] = row[i]; }); return o;
  });
}

/** Prices read from manufacturers' replies. Notes can hold a whole email, so only the start is sent. */
function bdQuotes_() {
  if (!SpreadsheetApp.getActiveSpreadsheet().getSheetByName(BD_QUOTES)) return [];
  return bdRead_(BD_QUOTES).filter(function (r) { return r.project; }).map(function (r) {
    var o = {}; BD_QUOTE_COLS.forEach(function (c) { o[c] = String(r[c] || '').slice(0, 300); }); return o;
  });
}

function bdUpsert_(name, cols, idCol, items) {
  if (!items.length) return 0;
  var sh = bdSheet_(name, cols);
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  cols.forEach(function (c) { if (head.indexOf(c) < 0) { head.push(c); sh.getRange(1, head.length).setValue(c).setFontWeight('bold'); } });
  var n = Math.max(0, sh.getLastRow() - 1);
  var data = n ? sh.getRange(2, 1, n, head.length).getDisplayValues() : [];
  var idI = head.indexOf(idCol), upI = head.indexOf('updated_at'), byId = {}, changed = 0;
  data.forEach(function (r, i) { byId[r[idI]] = i; });
  items.forEach(function (it) {
    var id = String(it[idCol] || ''); if (!id) return;
    var i = byId[id];
    if (i === undefined) { data.push(head.map(function () { return ''; })); i = data.length - 1; byId[id] = i; }
    else if (data[i][upI] && (!it.updated_at || String(it.updated_at) <= String(data[i][upI]))) return;   // sheet is as new or newer
    head.forEach(function (h, j) {
      if (BD_APP_KEEP[h] || !(h in it)) return;
      var v = it[h]; data[i][j] = v === null || v === undefined ? '' : String(v);
    });
    changed++;
  });
  if (data.length) sh.getRange(2, 1, data.length, head.length).setNumberFormat('@').setValues(data);
  return changed;
}

function bdDaysWaiting_(sent, received) {
  if (!sent || received) return '';
  var p = String(sent).split('-'); if (p.length !== 3) return '';
  var d = new Date(+p[0], +p[1] - 1, +p[2]), t = new Date(); t.setHours(0, 0, 0, 0);
  return String(Math.max(0, Math.round((t - d) / 864e5)));
}

/** Keeps days_waiting current for Make; also safe to run from a daily trigger. */
function bdRefreshWaiting_() {
  var sh = bdSheet_(BD_REQ, BD_REQ_COLS), n = sh.getLastRow() - 1;
  if (n < 1) return;
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var s = head.indexOf('sent'), r = head.indexOf('received'), w = head.indexOf('days_waiting');
  var vals = sh.getRange(2, 1, n, head.length).getDisplayValues();
  sh.getRange(2, w + 1, n, 1).setValues(vals.map(function (row) { return [bdDaysWaiting_(row[s], row[r])]; }));
}
function refreshBidDeskWaiting() { bdRefreshWaiting_(); }
