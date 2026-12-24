// node tests/scan.test.mjs : scanned sheets are cut, sent and put back together without losing or shifting anything
import { createRequire } from 'node:module';
const S = createRequire(import.meta.url)('../lib/scan.js');
const ok = (c, m, g) => { console.log((c ? 'PASS ' : 'FAIL ') + m + (c || g === undefined ? '' : '  got ' + JSON.stringify(g))); if (!c) process.exitCode = 1; };
const fails = (f, re) => { try { f(); return false; } catch (e) { return re.test(e.message); } };

// every point of the sheet is in a tile, and no tile is larger than Claude reads at full detail
for (const [name, w, h] of [['letter', 612, 792], ['tabloid', 1224, 792], ['24x36', 2592, 1728], ['30x42', 3024, 2160], ['long strip', 6000, 400]]) {
  const { dpi, tiles: T } = S.tiles(w, h), W = Math.floor(w * dpi / 72), H = Math.floor(h * dpi / 72);
  ok(T.length <= 6 && T.every(t => Math.max(t.w, t.h) <= 2576 && Math.ceil(t.w / 28) * Math.ceil(t.h / 28) <= 4784), `${name}: ${T.length} tiles at ${dpi} dpi, each within the limit`);
  let miss = 0; for (let x = 0; x < W; x += 37) for (let y = 0; y < H; y += 37) if (!T.some(t => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h)) miss++;
  ok(!miss && T.every(t => t.x >= 0 && t.y >= 0 && t.x + t.w <= W && t.y + t.h <= H), `${name}: the whole sheet is covered`);
}

const pg = (n, text) => ({ n, text }), long = 'General notes for the electrical contractor, see the drawings for more.';
ok(S.pages([pg(1, long), pg(2, long + ' LUMINAIRE SCHEDULE'), pg(3, ''), pg(4, long)]).send.join() == '2,3', 'sends schedule sheets and scans, not every drawing');
ok(S.pages([1, 2, 3, 4, 5].map(n => pg(n, long))).send.length == 0, 'a drawing set with no schedule is not sent');
const many = S.pages(Array.from({ length: 14 }, (_, i) => pg(i + 1, '')));
ok(many.send.length == 10 && many.skip.join() == '11,12,13,14', 'stops at ten sheets and says which were skipped');

const b = JSON.parse('[' + S.blocks([{ row: 1, col: 2, data: 'QUJD' }], 'F1 "Plane"\n2x4') + ']');
ok(b.length == 3 && b[1].source.data == 'QUJD' && b[2].text.endsWith('F1 "Plane"\n2x4'), 'message content is valid JSON with quotes and line breaks kept');

const A = o => 'STOP end_turn\n' + JSON.stringify({ project: '', headers: [], rows: [], notes: [], ...o });
ok(fails(() => S.answer('Accepted'), /too long/), 'a timed-out read is an error, not an empty schedule');
ok(fails(() => S.answer('STOP max_tokens\n{"proj'), /more rows/), 'a cut-off answer is refused');
ok(fails(() => S.answer('STOP refusal\n'), /refusal/) && fails(() => S.answer('STOP error\nOverloaded'), /Overloaded/) && fails(() => S.answer('STOP end_turn\nhello'), /no usable/), 'refusals, errors and prose are errors');

const g = S.grid([
  S.answer(A({ project: 'Maple', headers: ['Type', 'Manufacturer', 'Notes'], rows: [['F1', 'HALDEN\n"Plane"\nHPL-1', 'a']], notes: ['UL listed'] })),
  S.answer(A({ headers: ['MARK', 'NOTES', 'MANUFACTURER', 'VOLTS'], rows: [['F2', 'b', 'ARCFORM', '277'], ['F3', 'c', 'X'], ['', '', '', '']], notes: ['UL listed'] })),
]);
ok(JSON.stringify(g.grid) == JSON.stringify([['TYPE', 'Manufacturer', 'Notes', 'VOLTS'], ['F1', 'HALDEN\n"Plane"\nHPL-1', 'a', ''], ['F2', 'ARCFORM', 'b', '277'], ['F3', 'X', 'c', '']]), 'sheets with columns in another order line up by heading', g.grid);
ok(g.odd.length == 1 && /F3: 3 cells for 4/.test(g.odd[0]), 'a row that may have slipped a column is reported', g.odd);
ok(g.project == 'Maple' && g.notes.length == 1, 'project and notes kept once');
ok(S.grid([S.answer(A({}))]).grid.length == 0, 'no schedule on the sheet gives no rows');
