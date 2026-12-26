// node tests/order.test.mjs : estimates, order quantities, order-by dates, and no estimate ever reaching a purchase order
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const O = createRequire(import.meta.url)('../lib/order.js');
const eq = (m, got, want) => { const p = JSON.stringify(got) === JSON.stringify(want); if (!p) process.exitCode = 1; console.log((p ? 'PASS ' : 'FAIL ') + m + (p ? '' : '  got ' + JSON.stringify(got))); };

const h = (o) => ({ project: 'P', tag: 'A', mfr: 'Halden', family: 'Four', code: 'HD4-100', cat: 'downlight', unit: 'ea', price: 100, ...o });
const q = { mfr: 'Halden', family: 'Four', code: 'HD4-100', cat: 'downlight', unit: 'ea' };
eq('same part number wins', O.estimate(q, [h(), h({ code: 'HD4-999', price: 500 })]).level, 'same');
eq('then the same family', O.estimate({ ...q, code: 'HD4-7' }, [h()]), { level: 'family', low: 80, likely: 100, high: 120, n: 1, from: ['P A'], base: [100, 100], adds: [] });
eq('range covers every price seen', (e => [e.low, e.likely, e.high])(O.estimate({ ...q, code: 'x' }, [h({ price: 50 }), h(), h({ price: 300 })])), [50, 100, 300]);
eq('two others in a category are not enough', O.estimate({ ...q, mfr: 'Z' }, [h(), h()]).level, 'allowance');
eq('three are', O.estimate({ ...q, mfr: 'Z' }, [h(), h(), h()]).level, 'category');
eq('per foot is never compared with each', O.estimate({ ...q, unit: 'ft' }, [h(), h(), h()]).level, 'allowance');
eq('an option raises an earlier price that lacked it', (e => [e.level, e.likely, e.adds.map(a => a.k)])(O.estimate({ ...q, code: 'x', mods: ['em'] }, [h()])), ['family', 260, ['em']]);
eq('and not one that had it', (e => [e.likely, e.adds])(O.estimate({ ...q, code: 'x', mods: ['em'] }, [h({ mods: ['em'] })])), [100, []]);
eq('a dearer version never prices a plain one', O.estimate({ ...q, code: 'x' }, [h({ mods: ['em'] })]).level, 'allowance');
eq('percent first, then dollars', (e => [e.low, e.high])(O.estimate({ cat: 'troffer', unit: 'ea', mods: ['cri90', 'em'] }, [])), [90 * 1.03 + 120, 220 * 1.1 + 200]);
eq('own allowance replaces the starting one', O.estimate({ cat: 'troffer', unit: 'ea' }, [], { 'troffer|ea': [10, 20] }).likely, 15);
eq('a code still to confirm matches nothing', O.estimate({ ...q, family: 'x', code: 'Catalog number to confirm' }, [h({ code: 'Catalog number to confirm' })]).level, 'allowance');

for (const [t, w] of [['4-6 wks', 42], ['stock', 7], ['10 days', 10], ['10 business days', 14], ['2 months', 61], ['8', 56], ['', null], ['TBD', null], ['2027-03-01', null]]) eq('lead time ' + (t || 'blank'), O.leadDays(t), w);

eq('spares round up', O.orderQty(64, 5), 68);
eq('no float creep', O.orderQty(100, 10), 110);
eq('own quantity wins, zero too', [O.orderQty(64, 5, '70'), O.orderQty(64, 5, 0)], [70, 0]);
eq('weekend moves to Friday', [O.workday('2027-01-02'), O.workday('2027-01-03'), O.workday('2027-01-04')], ['2027-01-01', '2027-01-01', '2027-01-04']);
eq('daylight saving does not move a day', O.add('2027-03-10', 7), '2027-03-17');

const base = { need: '2027-06-01', buffer: 7, approval: 14, lead: 42 };
eq('dates count back from site', (s => [s.due, s.release, s.submit, s.state])(O.schedule(base, '2027-01-04')), ['2027-05-25', '2027-04-13', '2027-03-30', 'ok']);
eq('submittals due soon', O.schedule(base, '2027-03-25').state, 'submit');
eq('approved and near release', O.schedule({ ...base, approved: '2027-04-01' }, '2027-04-08').state, 'order');
eq('too late', O.schedule(base, '2027-05-01').text, 'Late by 25 days if started today');
eq('ordered on time', O.schedule({ ...base, ordered: '2027-04-10' }, '2027-04-12').state, 'ordered');
eq('confirmed date beats the lead time', O.schedule({ ...base, ordered: '2027-04-10', eta: '2027-06-04' }, '2027-04-12').text, 'Ordered, arrives 3 days late');
eq('delivery overdue', O.schedule({ ...base, ordered: '2027-04-10', eta: '2027-05-10' }, '2027-05-12').state, 'overdue');
eq('no date asked for', O.schedule({ ...base, need: '' }, '2027-04-12').state, 'nodate');

const B = O.budget([{ on: true, qty: 10, price: 100 }, { on: true, qty: 2, price: NaN, est: { low: 50, likely: 100, high: 150 } }, { on: false, qty: 9, price: 9 }, { on: true, qty: 0, price: 5 }], { cont: 10, tax: 5, freight: 40 });
eq('quoted and estimated kept apart', [B.quoted, B.likely, B.nq, B.ne, B.none], [1000, 200, 1, 1, 1]);
eq('contingency only on estimates, freight untaxed', B.total, { low: 1205.5, likely: 1321, high: 1436.5 });

const J = o => O.judge({ sell: { low: 80, likely: 100, high: 120 }, budget: 150, slack: 30, none: 0, any: 1, quoted: 100, est: 0, ...o });
eq('fits and in time', [J().level, J().title], ['good', 'Looks good']);
eq('rough numbers are said in the headline', J({ quoted: 0, est: 100 }).title, 'Looks good, on rough numbers');
eq('over budget', [J({ budget: 90 }).level, J({ budget: 90 }).reasons[0][1]], ['bad', 'Over budget by about $10']);
eq('high end over budget', J({ budget: 110 }).title, 'Look closer');
eq('late beats a good price', J({ slack: -3 }).title, 'Not as it stands');
eq('never a yes without budget or date', [J({ budget: 0 }).title, J({ slack: null }).title], ['Need a bit more', 'Need a bit more']);
eq('never a clean yes with lines missing', J({ none: 2 }).level, 'look');
eq('grades split the range', ['basic', 'standard', 'high'].map(g => (e => [e.low, e.likely, e.high])(O.grade({ low: 100, likely: 200, high: 300 }, g))), [[100, 150, 200], [150, 200, 250], [200, 250, 300]]);

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), i = page.indexOf('function poText('), j = page.indexOf('\nfunction ', i + 5), po = page.slice(i, j);
eq('purchase order text found', i > 0 && j > i, true);
eq('no estimate, markup or sell price in a purchase order', /\best\b|\.sell|\.ext\b|\.mk\b|margin/.test(po), false);
