// node tests/pricebook.test.mjs : manufacturer price lists, with made-up parts
import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../lib/pricebook.js');
const eq = (m, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); console.log((x === y ? 'PASS ' : 'FAIL ') + m + (x === y ? '' : `  got ${x}  want ${y}`)); if (x !== y) process.exitCode = 1; };
const A = P.read([['Terms'], [], ['Material', 'Material Status', 'BU', 'Description', 'UPC', 'US PDN (D1)', 'US UMAP (M1)'], ['ZZ-100-BK', null, 'X', 'STEP LIGHT', '1', 10.5, 20], ['ZZ-200', 'Limited Availability', 'X', 'TRACK HEAD', '2', '$1,020.00', 9], ['ZZ-300', '', 'X', 'NO PRICE', '3', '', 9]]);
eq('dealer cost is read, never the advertised price', [A.partCol, A.costCol, A.items.map(x => x[2]), A.bad], ['Material', 'US PDN (D1)', [10.5, 1020], 1]);
const B = P.read([['Item Number', 'List Price', 'Net Price', 'Lead Time'], ['Q1', 50, 25, '4 weeks'], ['Q1', 50, 30, '']]);
eq('list price is skipped, a part with two costs is flagged', [B.costCol, B.items[0][2], B.dup, B.items[0][5], B.items[0][4]], ['Net Price', 25, 1, 1, '4 weeks']);
eq('a sheet with only list prices is refused', P.read([['Part Number', 'List Price'], ['A', 5]]), null);
const books = [{ maker: 'ZZ Lighting', items: A.items, map: P.index(A.items) }];
eq('exact number and same maker only', [P.find(books, 'ZZ', 'zz-100-bk')?.cost, P.find(books, 'Other', 'ZZ-100-BK'), P.find(books, 'ZZ', 'ZZ-100')], [10.5, null, null]);
eq('search by words', P.search(books, 'track zz').list.map(x => x.code), ['ZZ-200']);
const L = [{ maker: 'ZZ', items: [['ZZ-1', 'LED STEP LGT RECT', 5, '', '', 0]], map: new Map() }];
eq('plain words find short forms', P.search(L, 'step light rectangular').n, 1);
