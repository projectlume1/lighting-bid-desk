// node tests/options.test.mjs : every kind has a price, every option moves it, and schedule words are read the right way round
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const R = createRequire(import.meta.url), P = R('../lib/options.js'), O = R('../lib/order.js');
const eq = (m, got, want) => { const p = JSON.stringify(got) === JSON.stringify(want); if (!p) process.exitCode = 1; console.log((p ? 'PASS ' : 'FAIL ') + m + (p ? '' : '  got ' + JSON.stringify(got))); };
const kinds = Object.keys(P.KINDS), page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const cats = [...new Set([...page.slice(page.indexOf('const NOM=['), page.indexOf('const NOMX=')).matchAll(/\['category','(\w+)'/g)].map(m => m[1]))];
eq('every category the reader knows has a kind', cats.filter(c => !P.KINDS[c]), []);
for (const f of ['archive.json', 'fixtures-sample.json', 'archive-specs.json']) { const A = JSON.parse(readFileSync(new URL('../schedules/' + f, import.meta.url))); eq('every category in ' + f, [...new Set((A.fixtures || A).map(x => x.category))].filter(c => !P.KINDS[c]), []); }
eq('every kind has a price in both units', kinds.filter(k => ['ea', 'ft'].some(u => !O.estimate({ cat: k, unit: u }, []))), []);
eq('every range is the right way up', Object.entries(P.ALLOW).filter(([, a]) => !(a[0] > 0 && a[1] >= a[0])).map(a => a[0]), []);
eq('option keys are unique', new Set(P.MODS.map(m => m.k)).size, P.MODS.length);
const flat = [];
for (const u of ['ea', 'ft']) for (const m of P.MODS) { const a = O.estimate({ cat: 'other', unit: u }, []), b = O.estimate({ cat: 'other', unit: u, mods: [m.k] }, []); if (!(b.low > a.low && b.likely > a.likely && b.high > a.high)) flat.push(m.k + ' ' + u); }
eq('every option raises the price, each and per foot', flat, []);

const r = (o) => P.read({ kind: 'downlight', unit: 'ea', text: '', ...o });
eq('a plain fixture carries nothing', r({ lm: 1000, cct: 3500, cri: 80, dim: '0-10V', volt: 'UNV', finish: 'white', mount: 'recessed', size: 6 }), []);
eq('every column counts', r({ lm: 2000, cct: 2200, cri: 97, dim: 'DALI', drv: 'remote', volt: '347', text: '347V', beam: 10, finish: 'custom ral 9005', wet: true, em: true, pc: true, size: 3 }), ['lm2', 'cctx', 'cri95', 'dali', 'remote', 'v347', 'optic', 'finish', 'wet', 'em', 'pc', 'small']);
for (const [t, w] of [['tunable white 2700-6500k', ['tunable']], ['non-rgb', []], ['no emergency battery, without integral occupancy sensor', []], ['0-10v dimming to 1%', ['lowdim']], ['dims to 10%', []], ['dims to 100%', []], ['integral occupancy sensor', ['sensor']], ['class 1, div 2', ['haz']], ['wall wash trim', ['optic']], ['satin brass', ['metal']], ['trimless, mud-in', ['trimless']], ['ic rated airtight housing', ['ic']], ['clear semi-specular reflector', ['louver']], ['4800 lm', []], ['', []]]) eq('reads "' + t + '"', r({ text: t }), w);
eq('lumens per foot use their own yardstick', [P.read({ kind: 'linear', unit: 'ft', perFt: true, lm: 600 }), P.read({ kind: 'linear', unit: 'ft', perFt: true, lm: 1000 })], [[], ['lm2']]);
eq('exterior kinds are already wet rated', P.read({ kind: 'wallpack', wet: true, pc: true }), ['pc']);
eq('exit signs take no battery adder', P.read({ kind: 'exit', em: true }), []);
eq('tape already has its driver', P.read({ kind: 'tape', unit: 'ft', volt: '24V' }), []);
eq('part number add-ons are priced once', [r({ em: true, adders: [{ key: 'em' }] }), r({ adders: [{ key: 'other' }, { key: 'length' }] })], [['em'], ['partno']]);
eq('a photocell in the part number is not a second sensor', P.read({ kind: 'wallpack', pc: true, adders: [{ key: 'control' }] }), ['pc']);
eq('of options that exclude each other the dearest stays', P.only(['cri90', 'cri95', 'em']), ['cri95', 'em']);
eq('closer kinds', [P.kindOf('sconce', '24" VANITY LIGHT'), P.kindOf('other', 'occupancy sensor'), P.kindOf('exit', 'LED EXIT SIGN, NICAD BATTERY'), P.kindOf('nonsense', '')], ['vanity', 'sensorx', 'exit', 'other']);
eq('own figure, one box at a time', [P.pair('troffer|ea', { 'troffer|ea': ['', 400] }), P.pair('troffer|ea', { 'troffer|ea': [300, ''] }), P.pair('troffer|ea', { 'troffer|ea': [300, 500] })], [[90, 400], [90, 220], [300, 500]]);
eq('an earlier emergency figure still counts', P.pair('mod:em|ea', { 'emergency|ea': [50, 60] }), [50, 60]);
