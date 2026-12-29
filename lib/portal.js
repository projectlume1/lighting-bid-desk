/**
 * What a client typed in the portal, read back in the Bid Desk.
 * The portal puts it at the front of the message on one line:
 *   Linear feet: L15A = 48 ft; LP5 = 12.5 ft. Part numbers: L15A = MS-SA-C. Options: MOD27, KKDC MIMI SL R014 in 2700K. Any other words.
 */
(function (root) {
  function key(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
  // [{tag, ft}] in the order typed; a type entered twice is added up
  function lengths(msg) {
    var m = /^'?Linear feet: (.*?) ft\.(?: |$)/.exec(String(msg || '')), out = [];
    if (!m) return out;
    (m[1] + ' ft').split(/; /).forEach(function (x) {
      var p = /^(.{1,30}?) = (\d+(?:\.\d+)?) ft$/.exec(x.trim()); if (!p || !(+p[2] > 0)) return;
      var o = out.find(function (y) { return key(y.tag) === key(p[1]); });
      if (o) o.ft = Math.round((o.ft + +p[2]) * 100) / 100; else out.push({ tag: p[1], ft: +p[2] });
    });
    return out;
  }
  // which typed lengths belong to a type sold by the foot. types: [{tag, unit, ...}]
  function match(L, types) {
    var hit = [], miss = [], each = [];
    L.forEach(function (x) {
      var t = types.find(function (y) { return key(y.tag) === key(x.tag); });
      if (!t) miss.push(x.tag); else if (t.unit !== 'ft') each.push(t.tag); else hit.push({ type: t, ft: x.ft });
    });
    return { hit: hit, miss: miss, each: each };
  }
  // built to a layout: the client submits drawings and the manufacturer confirms the bill of materials from them
  var LAYOUT = ['L3', 'L7', 'L7R-W', 'L7S-W', 'L7S-B', 'L15', 'L15A', 'L17', 'L18'];
  // L2 only with inside (IC) or outside (OC) corners in its part number; "IC CONTROLS" is integrated controls
  var CORNER = /(^|[^A-Z0-9])\d*(IC|OC)\d*(?![A-Z0-9])(?!\s*CONTROL)|(INSIDE|OUTSIDE)\s+CORNER/i;
  function needsLayout(tag, code) { return LAYOUT.some(function (x) { return key(x) === key(tag); }) || /^l2([a-z]|$)/.test(key(tag)) && CORNER.test(String(code || '')); }
  var api = { lengths: lengths, match: match, LAYOUT: LAYOUT, needsLayout: needsLayout };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PORTALIN = api;
})(typeof window !== 'undefined' ? window : this);
