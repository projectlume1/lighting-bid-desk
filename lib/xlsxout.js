// Writes the client proposal as a formatted Excel file (.xlsx): letterhead, project block, fixture table with live
// totals, notes, alternates. No library: an .xlsx is a zip of small XML files, stored without compression.
// Unit prices are printed as given; the mark-up, when there is one, is its own line under freight.
(function (root) {
  var E = function (s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var enc = function (s) { return new TextEncoder().encode(s); };
  var T = null;
  function crc(b) {
    if (!T) { T = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; } }
    var r = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) r = T[(r ^ b[i]) & 255] ^ (r >>> 8); return (r ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    var parts = [], dir = [], at = 0;
    var le = function (a) { var o = []; a.forEach(function (x) { for (var i = 0; i < x[1]; i++) o.push((x[0] >>> (8 * i)) & 255); }); return new Uint8Array(o); };
    files.forEach(function (f) {
      var n = enc(f[0]), d = enc(f[1]), c = crc(d), h = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5A21, 2], [c, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
      parts.push(le([[0x04034b50, 4]].concat(h)), n, d);
      dir.push(le([[0x02014b50, 4], [20, 2]].concat(h, [[0, 2], [0, 2], [0, 2], [0, 4], [at, 4]])), n); at += 30 + n.length + d.length;
    });
    var size = dir.reduce(function (a, b) { return a + b.length; }, 0);
    parts = parts.concat(dir, [le([[0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [size, 4], [at, 4], [0, 2]])]);
    var out = new Uint8Array(parts.reduce(function (a, b) { return a + b.length; }, 0)), p = 0; parts.forEach(function (x) { out.set(x, p); p += x.length; }); return out;
  }

  // styles, by position in cellXfs below
  var FONTS = [[10, 0], [10, 1], [18, 1], [12, 1], [9, 0], [10, 0, 1]], BORD = ['', 'b', 'all', 'box'];
  var XF = { base: [0, 0, 0, ''], label: [1, 0, 0, 'l'], labR: [1, 0, 0, 'r'], fill: [0, 1, 0, 'c'], head: [1, 3, 0, 'cw', 1], band: [1, 2, 0, 'c', 1], cell: [0, 2, 0, 'cw'], text: [0, 2, 0, 'lw'], qty: [0, 2, 0, 'c'], qft: [0, 2, 166, 'c'], money: [0, 2, 164, 'r'], tbd: [0, 2, 0, 'r'], sumL: [1, 2, 0, 'l'], sumV: [1, 2, 164, 'r'], totL: [3, 3, 0, 'l', 1], totV: [3, 3, 164, 'r', 1], note: [4, 0, 0, 'lw'], co: [2, 0, 0, 'l'], coS: [4, 0, 0, 'lw'], qsf: [0, 2, 167, 'c'], title: [3, 0, 0, 'r'], link: [5, 2, 0, 'c'] };
  var KEYS = Object.keys(XF);
  function styles() {
    var al = { l: 'horizontal="left" indent="1"', c: 'horizontal="center"', r: 'horizontal="right" indent="1"' };
    var side = function (n, s) { return s ? '<' + n + ' style="' + s + '"><color auto="1"/></' + n + '>' : '<' + n + '/>'; };
    var bd = BORD.map(function (b) { var s = b === 'all' ? 'thin' : b === 'box' ? 'medium' : ''; return '<border>' + side('left', s) + side('right', s) + side('top', s) + side('bottom', b === 'b' ? 'thin' : s) + '<diagonal/></border>'; }).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;$&quot;#,##0.00"/><numFmt numFmtId="166" formatCode="General&quot; ft&quot;"/><numFmt numFmtId="167" formatCode="General&quot; sq ft&quot;"/></numFmts>'
      + '<fonts count="' + FONTS.length + '">' + FONTS.map(function (f) { return '<font>' + (f[1] ? '<b/>' : '') + (f[2] ? '<u/>' : '') + '<sz val="' + f[0] + '"/>' + (f[2] ? '<color rgb="FF0563C1"/>' : '') + '<name val="Arial"/><family val="2"/></font>'; }).join('') + '</fonts>'
      + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEDEDED"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="' + BORD.length + '">' + bd + '</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + KEYS.length + '">'
      + KEYS.map(function (k) { var x = XF[k]; return '<xf numFmtId="' + x[2] + '" fontId="' + x[0] + '" fillId="' + (x[4] ? 2 : 0) + '" borderId="' + x[1] + '" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ' + (al[x[3][0]] || '') + ' vertical="center"' + (/w/.test(x[3]) ? ' wrapText="1"' : '') + '/></xf>'; }).join('')
      + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }

  // m: {company:[name, lines...], title, customer, project, address, city, date, quote, lot,
  //     rows:[{type, lead, desc:[lines], qty, unit:'ft'|'sq ft'|'', price, note, incl: priced inside the line above, link: cut sheet address}], freight:{label, amount, taxed}, markup:{label, pct}, tax:{label, rate}|{label, none:1}|null,
  //     total:{label}, deposit:{label, pct}, final:{label}, alternates:[[type, specified, proposed, approved]], excluded:[text], notes:[text], sell (one lot price)}
  function proposal(m) {
    var R = [], merges = [], H = [], n = 0, cut = m.rows.some(function (x) { return x.link; }), Z = cut ? 'G' : 'F', W = [15, 13, cut ? 56 : 62, 11, 14, 15].concat(cut ? [11] : []), L = 'ABCDEFG';
    // a row that runs across the whole table
    var wide = function (t, s) { var o = [[t, s]]; for (var i = 1; i < W.length; i++) o.push(['', s]); return o; };
    var lines = function (t, w) { return String(t).split('\n').reduce(function (a, x) { return a + Math.max(1, Math.ceil(x.length / w)); }, 0); };
    var row = function (cells, h, span) {
      n++; H[n] = h || 15; R.push('<row r="' + n + '"' + (h ? ' ht="' + h + '" customHeight="1"' : '') + '>' + cells.map(function (c, i) {
        if (!c) return ''; var r = L[i] + n, s = ' s="' + KEYS.indexOf(c[1]) + '"', v = c[0];
        if (c[2]) return '<c r="' + r + '"' + s + (typeof v === 'string' ? ' t="str"' : '') + '><f>' + E(c[2]) + '</f><v>' + v + '</v></c>';
        if (v === '' || v == null) return '<c r="' + r + '"' + s + '/>';
        return typeof v === 'number' ? '<c r="' + r + '"' + s + '><v>' + v + '</v></c>' : '<c r="' + r + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + E(v) + '</t></is></c>';
      }).join('') + '</row>'); if (span) merges.push(span.replace(/#/g, n)); return n;
    };
    var r2 = function (x) { return Math.round((x + 1e-9) * 100) / 100; };
    var co = (m.company || []).filter(Boolean);
    row([[co[0] || '', 'co'], 0, 0, [m.title || 'PROPOSAL', 'title'], ['', 'title'], ['', 'title'], ['', 'title']].slice(0, W.length), 28, 'D#:' + Z + '#'); merges.push('A1:C1');
    co.slice(1).forEach(function (x) { row([[x, 'coS']], 13, 'A#:C#'); }); row([], 8);
    [['Customer:', m.customer, 'Date:', m.date], ['Project name:', m.project, 'No.:', m.quote], ['Project address:', m.address, '', ''], ['City, state, ZIP:', m.city, '', '']].forEach(function (x) {
      row([[x[0], 'label'], ['', 'label'], [x[1] || '', 'fill']].concat(x[2] ? [[x[2], 'labR'], [x[3] || '', 'fill'], ['', 'fill']].concat(cut ? [['', 'fill']] : []) : []), 19, 'A#:B#'); if (x[2]) merges.push('E' + n + ':' + Z + n); });
    row([], 8);
    var hd = row([['TYPE', 'head'], ['EST. LEAD TIME', 'head'], ['PRODUCT DESCRIPTION', 'head'], ['QTY', 'head'], [m.lot ? '' : 'UNIT PRICE', 'head'], [m.lot ? '' : 'TOTAL', 'head']].concat(cut ? [['CUT SHEET', 'head']] : []), 30);
    row(wide('FIXTURES', 'band'), 17, 'A#:' + Z + '#');
    var a = n + 1, sum = 0;
    m.rows.forEach(function (x) {
      var d = x.desc.concat(x.note ? [x.note] : []).join('\n'), ok = isFinite(x.price) && x.qty > 0, t = ok ? r2(x.price * x.qty) : 0; sum += t;
      row([[x.type, 'cell'], [String(x.lead || 'TBD').toUpperCase(), 'cell'], [d, 'text'], [x.qty > 0 ? x.qty : x.incl ? '' : 'TBD', x.unit === 'ft' ? 'qft' : x.unit === 'sq ft' ? 'qsf' : 'qty'],
        m.lot ? ['', 'cell'] : ok ? [x.price, 'money'] : [x.incl ? '' : 'TBD', 'tbd'], m.lot ? ['', 'cell'] : ok ? [t, 'money', 'ROUND(D' + (n + 1) + '*E' + (n + 1) + ',2)'] : [x.incl ? 'INCLUDED' : 'NOT QUOTED', 'tbd']].concat(cut ? [x.link ? ['View', 'link', 'HYPERLINK("' + String(x.link).replace(/"/g, '%22') + '","View")'] : ['', 'cell']] : []), Math.max(17, 13.5 * lines(d, cut ? 52 : 58) + 4, 13.5 * lines(x.type, 12) + 4));
    });
    var z = n; if (m.lot) sum = m.sell; row([], 8); var keep = [[n, 0]];
    var line = function (label, v, f, k) { return row([[label, k + 'L'], ['', k + 'L'], ['', k + 'L'], ['', k + 'L'], [v, k + 'V', f], ['', k + 'V']].concat(cut ? [['', k + 'V']] : []), k === 'tot' ? 26 : 19, 'A#:D#') && merges.push('E' + n + ':' + Z + n) && n; };
    var up = function (s) { return String(s).toUpperCase() + ':'; };
    var fs = line(up(m.subtotal || 'Fixture Subtotal'), r2(sum), m.lot ? '' : 'SUM(F' + a + ':F' + z + ')', 'sum'), g = r2(sum), add = ['E' + fs], base = 'E' + fs, bv = r2(sum);
    if (m.freight && m.freight.amount) { var fr = line(up(m.freight.label), m.freight.amount, '', 'sum'); g = r2(g + m.freight.amount); add.push('E' + fr); if (m.freight.taxed) { base += '+E' + fr; bv = r2(bv + m.freight.amount); } }
    if (m.markup) { var mv = r2(r2(sum) * m.markup.pct / 100), mr = line(up(m.markup.label), mv, 'ROUND(E' + fs + '*' + m.markup.pct + '/100,2)', 'sum'); g = r2(g + mv); add.push('E' + mr); base += '+E' + mr; bv = r2(bv + mv); }
    if (m.tax && m.tax.none) line(up(m.tax.label), 0, '', 'sum');
    else if (m.tax) { var tv = r2(bv * m.tax.rate / 100), tx = line(up(m.tax.label), tv, 'ROUND((' + base + ')*' + m.tax.rate + '/100,2)', 'sum'); g = r2(g + tv); add.push('E' + tx); }
    var tt = line(up(m.total.label), g, add.join('+'), 'tot');
    if (m.deposit) { var dv = r2(g * m.deposit.pct / 100), dp = line(m.deposit.label, dv, 'ROUND(E' + tt + '*' + m.deposit.pct + '/100,2)', 'sum'); line(m.final.label, r2(g - dv), 'E' + tt + '-E' + dp, 'sum'); }
    keep[0][1] = n; var block = function (h, xs) { if (!xs || !xs.length) return; row([], 8); row(wide(h, 'band'), 17, 'A#:' + Z + '#'); xs.forEach(function (x) { row([[x, 'note']], 12.5 * lines(x, 135) + 3, 'A#:' + Z + '#'); }); };
    if (m.alternates && m.alternates.length) {
      row([], 8); var k0 = n; row(wide('ALTERNATES, CLIENT TO CONFIRM', 'band'), 17, 'A#:' + Z + '#');
      row([['TYPE', 'head'], ['SPECIFIED AND PROPOSED', 'head'], ['', 'head'], ['', 'head'], ['APPROVE ALTERNATE', 'head'], ['KEEP AS SPECIFIED', 'head']].concat(cut ? [['', 'head']] : []), 30, 'B#:D#');
      m.alternates.forEach(function (x) { var t = 'Specified: ' + x[1] + '\nProposed: ' + x[2]; row([[x[0], 'cell'], [t, 'text'], ['', 'text'], ['', 'text'], [x[3] ? '\u2611' : '\u2610', 'cell'], ['\u2610', 'cell']].concat(cut ? [['', 'cell']] : []), 13.5 * lines(t, 78) + 6, 'B#:D#'); });
      row([['Check one box for each. Nothing is ordered until you do.   Name ____________________   Signature ____________________   Date ____________', 'note']], 26, 'A#:' + Z + '#'); keep.push([k0, n]);
    }
    block('NOT INCLUDED', m.excluded); block('NOTES', m.notes);
    // the totals, and the box the client signs, are never split over two pages (heights in points on a letter page at 76%)
    var PAGE = cut ? 960 : 925, y = 0, br = [];
    for (var q = 1; q <= n; q++) {
      var kp = keep.find(function (x) { return x[0] === q; }), need = kp ? H.slice(q, kp[1] + 1).reduce(function (a, b) { return a + b; }, 0) : H[q];
      if (y + need > PAGE && need < PAGE - H[hd]) { br.push(q - 1); y = H[hd]; } y += H[q];
    }
    var foot = '&amp;L&amp;8 ' + E((co[0] || '').replace(/&/g, '&&')) + '&amp;C&amp;8Page &amp;P of &amp;N&amp;R&amp;8 ' + E(m.quote || '');
    var ws = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' + W.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + R.join('') + '</sheetData><mergeCells count="' + merges.length + '">' + merges.map(function (x) { return '<mergeCell ref="' + x + '"/>'; }).join('') + '</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/><pageSetup scale="' + (cut ? 73 : 76) + '" orientation="portrait"/><headerFooter><oddFooter>' + foot + '</oddFooter></headerFooter>' + (br.length ? '<rowBreaks count="' + br.length + '" manualBreakCount="' + br.length + '">' + br.map(function (b) { return '<brk id="' + b + '" max="16383" man="1"/>'; }).join('') + '</rowBreaks>' : '') + '</worksheet>';
    var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', OD = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PK = 'http://schemas.openxmlformats.org/package/2006/', SM = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    var bytes = zip([
      ['[Content_Types].xml', X + '<Types xmlns="' + PK + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + SM + 'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' + SM + 'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="' + SM + 'styles+xml"/></Types>'],
      ['_rels/.rels', X + '<Relationships xmlns="' + PK + 'relationships"><Relationship Id="rId1" Type="' + OD + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', X + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + OD + '"><sheets><sheet name="Proposal" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">Proposal!$' + hd + ':$' + hd + '</definedName></definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>'],
      ['xl/_rels/workbook.xml.rels', X + '<Relationships xmlns="' + PK + 'relationships"><Relationship Id="rId1" Type="' + OD + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + OD + '/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', styles()], ['xl/worksheets/sheet1.xml', ws]]);
    return { bytes: bytes, total: g, subtotal: r2(sum) };
  }

  var api = { proposal: proposal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.XOUT = api;
})(this);
