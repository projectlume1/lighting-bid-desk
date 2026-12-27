// node tests/xlsxout.test.mjs : the client's Excel proposal holds the right totals and nothing internal
import { createRequire } from 'node:module';
const X = createRequire(import.meta.url)('../lib/xlsxout.js');
const eq = (m, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); console.log((x === y ? 'PASS ' : 'FAIL ') + m + (x === y ? '' : `  got ${x}  want ${y}`)); if (x !== y) process.exitCode = 1; };
const base = { company: ['Sample <Co> & Sons', '1 Main St'], customer: 'C', project: 'P', address: '100 Sample Way', city: 'Town, NY 10001', date: '1/2/2026', quote: 'Q-1', rows: [{ type: 'A1', lead: '4 weeks', desc: ['ACME A-1', 'TRIM-2'], qty: 10, unit: '', price: 12.34 }, { type: 'B1', lead: '', desc: ['ACME B'], qty: 7.5, unit: 'ft', price: 20 }, { type: 'C1', lead: '', desc: ['ACME C'], qty: 2, unit: '', price: NaN }],
  freight: { label: 'Estimated Freight', amount: 10, taxed: true }, tax: { label: 'State Sales Tax, Town, 10001, 10%', rate: 10 }, total: { label: 'Total Project Cost' }, deposit: { label: 'Deposit', pct: 50 }, final: { label: 'Final payment' }, alternates: [], excluded: [], notes: ['N'] };
const text = b => new TextDecoder().decode(b), go = m => { const r = X.proposal({ ...base, ...m }); return { ...r, t: text(r.bytes) }; };
const a = go({});
eq('subtotal and total with taxed freight', [a.subtotal, a.total], [273.4, 311.74]);
eq('freight left out of the tax where it is not taxed', go({ freight: { ...base.freight, taxed: false } }).total, 310.74);
const mk=go({ markup: { label: 'Fixture Mark-Up', pct: 10 } });
eq('mark-up line sits under freight and is taxed', [mk.total, mk.t.indexOf('ESTIMATED FREIGHT') < mk.t.indexOf('FIXTURE MARK-UP'), mk.t.indexOf('FIXTURE MARK-UP') < mk.t.indexOf('STATE SALES TAX')], [341.81, true, true]);
eq('no sales tax with a resale certificate', go({ tax: { label: 'State Sales Tax, not charged', none: 1 } }).total, 283.4);
eq('one lot price shows no unit prices', (r => [r.subtotal, /UNIT PRICE/.test(r.t), /<v>12\.34/.test(r.t)])(go({ lot: true, sell: 500 })), [500, false, false]);
eq('a type without a price is marked, not counted as zero', /NOT QUOTED/.test(a.t), true);
eq('company name is escaped and in the footer', [a.t.includes('Sample &lt;Co&gt; &amp; Sons'), a.t.includes('Sample &lt;Co&gt; &amp;&amp; Sons')], [true, true]);
eq('nothing internal in the file', /markup|\bmargin\b|\bcost to us\b/i.test(a.t), false);
eq('totals are live formulas', (a.t.match(/<f>/g) || []).length >= 6, true);
eq('starts and ends like a zip', [text(a.bytes.slice(0, 2)), a.bytes[a.bytes.length - 22]], ['PK', 0x50]);
const lk = go({ rows: [{ ...base.rows[0], link: 'https://example.com/a.pdf?x=1&y=2' }, base.rows[1]] });
eq('cut sheet column appears only when there is a link', [/CUT SHEET/.test(a.t), /CUT SHEET/.test(lk.t), lk.t.includes('HYPERLINK(&quot;https://example.com/a.pdf?x=1&amp;y=2&quot;,&quot;View&quot;)')], [false, true, true]);
