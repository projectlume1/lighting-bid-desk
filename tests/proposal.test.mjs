// node tests/proposal.test.mjs : a pricing proposal is rolled up to fixture types without losing a cent
import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../lib/proposal.js');
const eq = (m, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); console.log((x === y ? 'PASS ' : 'FAIL ') + m + (x === y ? '' : `  got ${x}  want ${y}`)); if (x !== y) process.exitCode = 1; };
const grid = [['Customer:', 'Sample'], ['TYPE', 'LEAD', 'PRODUCT DESCRIPTION', 'QTY', 'UNIT COST', 'TOTAL'], ['', '', 'FIXTURES'],
  ['A1K-HOUSING', '4 WEEKS', 'ACME H1-ICAD', 10, 50, 500], ['A1K-TRIM', '', 'ACME T2-30D', 10, 5.25, 52.5],
  ['B2-19', '8 WEEKS', 'ACME LIN-27-19', 1, 1900, 1900], ['B2-5x10', '', 'ACME LIN-27-X', 1, 1500, 1500],
  ['C3-20x10 REC', '', 'ACME COVE-30K', 1, 6000, 6000], ['D4-3', '', 'ACME TAPE-30', 12, 40, 480], ['D4-DRIVER', '', 'ACME DRV-60', 4, 100, 400], ['', '', 'ACME DRV-96', 1, 150, 150],
  ['E5-4', '', 'OTHERCO U4', 3, 98, 294], ['E5EM-4', '', 'OTHERCO U4-EM', 2, 110, 220], ['F6-4', '', 'ACME F6', 2, 10, 20], ['Z9', '', 'ACME EXIT-1', 4, 25, 100], ['G7', '', 'TBD - NO QUOTE', 1, 0, 0],
  ['NOTES'], ['FIXTURE SUBTOTAL:', '', '', 11616.5], ['TOTAL', '', '', 99999]];
const T = [['A1-K', 9, 0, 'Acme', 2700], ['B2', 30, 1, 'Acme', 2700], ['C3', 0, 1, 'Acme', 3000], ['D4', 11, 1, 'Acme', 3000], ['E5', 5, 0, 'Acme', 3000], ['F6-4', 2, 0, 'Acme', 3000], ['G7', 1, 0, '', 0], ['H8', 3, 0, 'Acme', 0]].map(([tag, qty, perFt, mfr, cct]) => ({ tag, qty, perFt, mfr, cct }));
const R = P.read(grid), G = P.group(R, T), g = t => G.find(x => x.tag === t);
eq('every line is read, the freight and total rows are not', [R.lines.length, R.total, R.bad], [13, 11616.5, []]);
eq('type totals add up to the proposal', G.reduce((a, x) => a + x.total, 0), 11616.5);
eq('housing and trim make one unit', [g('A1-K').qty, g('A1-K').unit, g('A1-K').lead], [10, 55.25, '4 weeks']);
eq('lengths in the label are added up when the schedule counts feet', [g('B2').qty, g('B2').unit], [34, 100]);
eq('a rectangle is counted on all four sides', g('C3').qty, 60);
eq('quantities already in feet are left alone, drivers go into the unit cost', [g('D4').qty, Math.round(g('D4').unit * 12)], [12, 1030]);
eq('emergency versions stay in their type', [g('E5').qty, g('E5').total], [5, 514]);
eq('another manufacturer is flagged as an alternate', [g('E5').other, g('E5').maker, g('E5').code], [true, 'OTHERCO', 'U4']);
eq('a type tag that ends in a number is not read as a length', g('F6-4').qty, 2);
eq('color temperature that disagrees is flagged', g('A1-K').note.some(x => /3000K, schedule wants 2700K/.test(x)), true);
eq('types not on the schedule are kept', [g('Z9').known, g('Z9').total], [false, 100]);
eq('a type with no quote gets no price', [g('G7').total, Number.isNaN(g('G7').unit)], [0, true]);
eq('a wrong line total is reported', P.read([grid[1], ['A', '', 'X', 2, 5, 11]]).bad.length, 1);
eq('a schedule is not taken for a proposal', P.isProposal([['TYPE', 'DESCRIPTION', 'MANUFACTURER', 'QTY']]), false);
// every part of a type on its own line
const SP = [{ part: 'RECESSED HOUSING', code: 'H1' }, { part: 'LED MODULE', code: 'M1' }, { part: 'TWIST ON TRIM', code: 'T1' }, { part: 'FROSTED DIFFUSER', code: 'L9' }], pt = o => P.parts({ parts: SP, tbd: [], qty: 10, mfr: 'Acme', ...o });
eq('parts take their schedule names and the type quantity', pt({}).map(x => [x.name, x.code, x.qty]), [['HOUSING', 'H1', 10], ['MODULE', 'M1', 10], ['TRIM', 'T1', 10], ['LENS', 'L9', 10]]);
eq('no part price yet: the type is not priced by part', pt({}).priced, false);
eq('part prices add up', (x => [x.priced, x.missing, x.sum])(pt({ own: { 0: { p: '50' }, 1: { p: '20' }, 2: { p: '5.25' }, 3: { p: '1' } } })), [true, 0, 762.5]);
eq('a part left without a price is counted', pt({ own: { 0: { p: '50' } } }).missing, 3);
eq('a part set to zero drops out', (x => [x.missing, x.sum])(pt({ own: { 0: { p: '50' }, 1: { q: '0' }, 2: { q: '0' }, 3: { q: '0' } } })), [0, 500]);
eq('drivers and enclosures wait for a count', P.parts({ parts: [{ part: '', code: 'F1' }, { part: 'REMOTE DRIVER ENCLOSURE', code: 'E1' }], tbd: [{ part: 'REMOTE DRIVER' }], qty: 8 }).map(x => [x.name, x.qty >= 0]), [['', true], ['ENCLOSURE', false], ['DRIVER', false]]);
eq('two parts of one kind are numbered', P.parts({ parts: [{ part: 'Driver', code: 'A' }, { part: 'Power supply', code: 'B' }], qty: 1 }).map(x => x.name), ['DRIVER', 'DRIVER 2']);
eq('a one-part type stays one line', P.parts({ parts: [SP[0]], qty: 3 }), null);
eq('a proposal file keeps its own lines', (x => [x.map(y => y.name), x.sum])(P.parts({ rows: g('A1-K').rows })), [['HOUSING', 'TRIM'], 552.5]);
