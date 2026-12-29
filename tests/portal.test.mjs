// node tests/portal.test.mjs : lengths a client enters in the portal reach the right types
import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../lib/portal.js');
const eq = (m, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); console.log((x === y ? 'PASS ' : 'FAIL ') + m + (x === y ? '' : `  got ${x}  want ${y}`)); if (x !== y) process.exitCode = 1; };
const msg = 'Linear feet: L15A = 48 ft; LP5 = 12.5 ft; l15a = 2 ft; D9 = 6 ft. Options: MOD27, KKDC MIMI SL R014 in 2700K. L2 = 90 ft is my note.';
eq('lengths are read, repeats added, notes ignored', P.lengths(msg), [{ tag: 'L15A', ft: 50 }, { tag: 'LP5', ft: 12.5 }, { tag: 'D9', ft: 6 }]);
eq('an ordinary message has none', P.lengths('Please quote Linear feet: L1 = 4 ft.'), []);
const m = P.match(P.lengths(msg), [{ tag: 'L15A', unit: 'ft' }, { tag: 'LP5', unit: 'ea' }]);
eq('only types sold by the foot are set', [m.hit.map(h => [h.type.tag, h.ft]), m.miss, m.each], [[['L15A', 50]], ['D9'], ['LP5']]);
// the portal offers exactly the part numbers recorded from the Momo Sauna sheet
const fs = await import('node:fs'), rd = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const cs = JSON.parse(rd('schedules/cutsheets.json')), momo = (Array.isArray(cs) ? cs : Object.values(cs).find(Array.isArray)).find(e => (e.match || []).includes('momo sauna'));
const html = rd('portal/index.html');
for (const [g, k] of [['mounting', 'mounting'], ['power feed', 'power_feed'], ['exterior junction box', 'junction_box']]) {
  const box = html.split(`data-g="${g}">`)[1].split('</div>')[0];
  eq('Momo Sauna ' + g + ' options match the record', [...box.matchAll(/value="(.*?)"/g)].map(x => x[1]), momo[k]);
}
eq('the portal and the Bid Desk ask for drawings on the same types', JSON.parse(/const LAYOUT=(\[.*?\])/.exec(html)[1].replace(/'/g, '"')), P.LAYOUT);
eq('only the named types need a layout drawing', ['L3', 'l15a', 'L18', 'L7R-W', 'L3-K', 'L7A', 'L1'].map(t => P.needsLayout(t)), [true, true, true, false, false, false, false]);
const L2 = ['BMPRLED-500-90-27-SO-RG3-20-IC-W', 'BMPRLED-500-2OC-W', 'BMPRLED-500-IC2-W', 'X-(1)IC/(2)OC', 'X-24-1IC + 1OC-W', 'X-24-1IC2OC-W', 'BMPRLED-500-90-27-SO-RG3-20-W', 'BMRLED-BATTERY-OTHER-IC CONTROLS', 'MCV102-MIC1-DOC', ''];
eq('L2 needs a drawing only with corners', L2.map(c => P.needsLayout('L2', c)), [true, true, true, true, true, true, false, false, false, false]);
eq('corners count on L2 types only', [P.needsLayout('L2-K', 'A-IC-B'), P.needsLayout('L8', 'M1RD-IC-RM'), P.needsLayout('L20', 'A-IC')], [true, false, false]);
eq('the portal uses the same corner rule', /const CORNER=(\/.*\/i);/.exec(html)[1], /var CORNER = (\/.*\/i);/.exec(rd('lib/portal.js'))[1]);
const msg2 = 'Linear feet: L2 = 24.5 ft. Lengths from drawing: L3. Part numbers: L2 = BMPRLED-500-1IC + 1OC; L7 = 06.X.90. Options: MOD27, KKDC.';
eq('client part numbers are read', P.numbers(msg2), [{ tag: 'L2', code: 'BMPRLED-500-1IC + 1OC' }, { tag: 'L7', code: '06.X.90' }]);
eq('part numbers at the end, or none', [P.numbers('Part numbers: L2 = 2IC.'), P.numbers('Hello. Part numbers: L2 = X1.')], [[{ tag: 'L2', code: '2IC' }], []]);
eq('corners typed on their own', ['2IC', '1IC + 1OC', 'BMP-2IC', ''].map(P.onlyCorners), [true, true, false, false]);
