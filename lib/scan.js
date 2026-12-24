/**
 * Scanned and drawing-sheet schedules for the Lighting Bid Desk.
 *
 * The page cuts each sheet into tiles the AI can read at full detail and posts them to the team's Make webhook
 * (action=read), which holds the Claude connection. The AI only copies the table out; the app's own reader does the rest.
 *
 * pages(list)            which sheets to send: list = [{ n, text }] in page order. { send: [n], skip: [n] }
 * tiles(w, h)            how to cut a sheet of w x h points: { dpi, tiles: [{ row, col, x, y, w, h }] } in pixels
 * blocks(images, text)   the message content for one sheet, as the JSON fragment the webhook expects
 * answer(text)           the webhook's answer as { project, headers, rows, notes }; throws a plain-words error
 * grid(sheets)           one table from the answers of several sheets: { grid, project, notes, odd }
 */
(function (root) {
  var MAX_PAGES = 10, MAX_TILES = 6;
  var EDGE = 2576, PATCHES = 4784; // the largest image Claude reads without shrinking it (28 px patches)
  var OVERLAP = 0.06;
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, ''); }

  function pages(list) {
    var bare = function (p) { return p.text.replace(/\s/g, '').length < 40; };
    var hit = list.filter(function (p) {
      return bare(p) || /\b(lighting|luminaire|fixture)s?\s+(fixture\s+)?schedule\b/i.test(p.text.replace(/\s+/g, ' '));
    });
    if (!hit.length) hit = list.length <= 3 ? list : [];
    var n = hit.map(function (p) { return p.n; });
    return { send: n.slice(0, MAX_PAGES), skip: n.slice(MAX_PAGES) };
  }

  function fits(w, h) { return Math.max(w, h) <= EDGE && Math.ceil(w / 28) * Math.ceil(h / 28) <= PATCHES; }
  function tiles(w, h) {
    for (var dpi = 200; dpi > 20; dpi -= 5) {
      var W = Math.floor(w * dpi / 72), H = Math.floor(h * dpi / 72), best = null;
      for (var c = 1; c <= MAX_TILES; c++) for (var r = 1; r * c <= MAX_TILES; r++) {
        var tw = c > 1 ? Math.ceil(W / c * (1 + OVERLAP)) : W, th = r > 1 ? Math.ceil(H / r * (1 + OVERLAP)) : H;
        // fewest tiles; on a tie, cut across the rows as little as possible
        if (fits(tw, th) && (!best || r * c < best.r * best.c || r * c === best.r * best.c && c < best.c)) best = { r: r, c: c, tw: tw, th: th };
      }
      if (!best) continue;
      var out = [];
      for (var i = 0; i < best.r; i++) for (var j = 0; j < best.c; j++) out.push({ row: i + 1, col: j + 1,
        x: best.c > 1 ? Math.round(j * (W - best.tw) / (best.c - 1)) : 0, y: best.r > 1 ? Math.round(i * (H - best.th) / (best.r - 1)) : 0, w: best.tw, h: best.th });
      return { dpi: dpi, tiles: out };
    }
    throw new Error('This sheet is too large to read');
  }

  function blocks(images, text) {
    var b = [];
    images.forEach(function (m) {
      b.push({ type: 'text', text: 'Tile row ' + m.row + ', column ' + m.col + ':' });
      b.push({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: m.data } });
    });
    text = String(text || '').trim();
    if (text) b.push({ type: 'text', text: 'Words found in the file for this sheet:\n' + text.slice(0, 30000) });
    return b.map(function (x) { return JSON.stringify(x); }).join(',');
  }

  function answer(t) {
    t = String(t == null ? '' : t);
    var m = t.match(/^STOP (\w*)\r?\n([\s\S]*)$/);
    if (!m) throw new Error(/^accepted$/i.test(t.trim()) ? 'the reader took too long on this sheet' : 'the reader gave no usable answer');
    if (m[1] === 'max_tokens') throw new Error('this sheet has more rows than one read can hold');
    if (m[1] !== 'end_turn') throw new Error('the reader stopped: ' + (m[1] === 'error' ? m[2].trim().slice(0, 200) || 'error' : m[1] || 'no reason given'));
    var j;
    try { j = JSON.parse(m[2]); } catch (e) { throw new Error('the reader gave no usable answer'); }
    if (!j || !Array.isArray(j.headers) || !Array.isArray(j.rows)) throw new Error('the reader gave no usable answer');
    return { project: String(j.project || '').trim(), headers: j.headers.map(String), notes: (j.notes || []).map(String),
      rows: j.rows.filter(Array.isArray).map(function (r) { return r.map(function (c) { return String(c == null ? '' : c); }); }) };
  }

  function grid(sheets) {
    var head = [], keys = [], rows = [], notes = [], odd = [], project = '';
    sheets.forEach(function (s) {
      if (!project) project = s.project;
      s.notes.forEach(function (n) { if (n.trim() && notes.indexOf(n) < 0) notes.push(n); });
      if (!s.headers.length || !s.rows.length) return;
      var seen = {}, at = s.headers.map(function (h, i) {
        var k = i ? norm(h) || 'column' + (i + 1) : 'type'; // the first column is always the type mark
        seen[k] = (seen[k] || 0) + 1; if (seen[k] > 1) k += '#' + seen[k];
        var p = keys.indexOf(k);
        if (p < 0) { p = keys.length; keys.push(k); head.push(i ? h.trim() || 'Column ' + (i + 1) : 'TYPE'); }
        return p;
      });
      s.rows.forEach(function (r) {
        if (!r.some(function (c) { return c.trim(); })) return;
        // a row with more or fewer cells than the table has columns may have slipped sideways
        if (r.length !== s.headers.length) odd.push('Type ' + (r[0] || 'without a mark') + ': ' + r.length + ' cells for ' + s.headers.length + ' columns');
        var o = [];
        r.forEach(function (c, i) { var p = i < at.length ? at[i] : at[at.length - 1]; o[p] = o[p] ? o[p] + '\n' + c.trim() : c.trim(); });
        rows.push(o);
      });
    });
    return { grid: rows.length ? [head].concat(rows.map(function (o) { return head.map(function (_, i) { return o[i] || ''; }); })) : [], project: project, notes: notes, odd: odd };
  }

  var api = { pages: pages, tiles: tiles, blocks: blocks, answer: answer, grid: grid, MAX_PAGES: MAX_PAGES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SCAN = api;
})(this);
