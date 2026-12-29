// node tests/cutsheets.test.mjs : every series has a cut sheet link, and the finder never accepts another maker's sheet
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../lib/cutsheets.js');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const json = f => JSON.parse(readFileSync(new URL('../schedules/' + f, import.meta.url)));
const list = json('cutsheets.json').sheets, look = (maker, series, ...codes) => C.lookup(list, { maker, series, codes });
const url = (...a) => look(...a)?.url || '';

const specs = json('archive-specs.json').fixtures;
const none = specs.filter(f => !look(f.brand, f.series || f.family, f.model_prefix, ...String(f.ordering_sample || '').split(' + ').map(x => x.replace(/^[^:]*:\s*/, ''))));
ok(!none.length, `all ${specs.length} recurring series have a link ${none.map(f => f.id)}`);
ok(list.every(e => /^https?:\/\/\S+$/.test(e.url) && C.kind(e.url) !== 'doc'), 'no entry points at an install guide or sell sheet');

ok(/SilhouettePlus/.test(url('Acolyte', 'Neon Silhouette Plus')) && /NeonSilhouette_/.test(url('ACOLYTE', '"Neon Silhouette"')), 'Neon Silhouette and Silhouette Plus stay apart');
ok(/SilhouettePlus/.test(url('Acolyte', '', 'NLSP-4.527-1')) && /NeonSilhouette_/.test(url('Acolyte', '', 'NLS-3.030-1')), 'NLS does not claim NLSP');
ok(/AS13/.test(url('Acolyte', '', 'CHAS13-RM')) && /AS1_/.test(url('Acolyte', '', 'CHAS1-M')), 'AS1 does not claim AS13');
ok(!look('Acolyte', 'Neon Apex Mini'), 'Neon Apex sheet is not used for Neon Apex Mini');
ok(!look('Luminii', 'Scout Straight'), 'a series name alone never crosses makers');
ok(new Set(['Channel Profile', 'Cylinder', 'Continuous Linear Insert'].map(x => url('Cosine Lighting', 'Composition System - ' + x))).size == 3, 'three Cosine products sharing the COCO prefix get three sheets');
ok(/B2SQR\./.test(url('Axis', 'Beam SQUARE 2 Recessed Mount')) && /Perimeter/i.test(url('Axis Lighting', 'Beam SQUARE 2')), 'Axis Beam Square 2 variants');

ok(look('USAI', '', 'SL2RD-F-L08H').url != look('USAI Lighting', '', 'SL2-RC-M-09V6M').url, 'USAI SL2RD and SL2-RC get their own sheets');
ok(new Set(['Luna 1', 'Luna 2', 'Luna 2 NC'].map(x => url('Zaniboni Lighting', x))).size == 3, 'Zaniboni Luna variants stay apart');
ok(/VERTICAL/.test(url('AND', 'Column 300 Vertical - P')) && /drive\.google/.test(url('AND', 'Column 300 Horizontal - P')), 'AND Column vertical and horizontal');
ok(/lodes/.test(url('Lodes + Tala', 'Vinyl Large + Porcelain II bulb', '50822 4100U')) && !look('Lodestala', 'Vinyl Large'), 'two makers in one cell: either one finds its sheet');
ok(/LL8989-Spec/.test(url('Fotons Lighting', '', 'FS-LL8989-37-24-D-4')) && /LL8989-Spec/.test(url('Fotons', '', 'LL8989-37-24-D-4-30K')), 'Fotons LL8989 opens the maker sheet, with or without FS');
ok(/3831/.test(url('Sonneman', '', '3831.03')) && /3834/.test(url('Sonneman', '', '3834.03')), 'Sonneman Keel by size');
ok(!look('SIN', 'Field Square Mini Sconce') && look('SIN', 'Field Square Sconce'), 'SIN Field Square sheet is not used for the Mini');
ok(/corner/.test(url('Scout Lighting', '', 'SS-C-FF-M-30')) && /optic/.test(url('Scout Lighting', '', 'SS-O-ASYM 25')), 'Scout Optic does not claim the angled SS-C');
ok(['1.530', '2.2-30', '3.030', '4.430', '6.0-27'].every(w => url('Acolyte', '', 'RB-90-SWS265-' + w).includes('_' + w.slice(0, 3) + '_')) && /DoubleRow/.test(url('Acolyte', '', 'RB-90-SWDR20-6.030')), 'Acolyte tape goes to the sheet for its wattage');
ok(/-3-Koto-MAX/.test(url('ELCO Lighting', '3″ Koto Max')) && /-2-Koto-MAX/.test(url('ELCO Lighting', '2″ Koto Max')), 'Koto MAX by aperture');
ok(/ATOM-FLAT__01__STATIC/.test(url('QTL', 'Micro 5 Atom-Flat (01) Static White')) && /WALA_STATIC/.test(url('QTL', 'Q-Cap WALA')), 'static white QTL gets the static white sheet');
ok(/MUDIN-SW-HE/.test(url('QTL', 'QUOVA Performance Smooth Mud-In Knife Edge Cove')) && /MDIN-TW/.test(url('QTL', 'QUOVA Performance Smooth Mud-In Knife Edge Cove Tunable')), 'QUOVA static and tunable differ');
const sheetFor = (...a) => { const e = look(...a); return !!e && (e.kind || C.kind(e.url)) == 'pdf'; };
ok([['CB2', 'Tennant Polished Nickel Pendant Light 24'], ['Marine Breynaert', 'Gioiello Table Lamp'], ['Coronet', 'Full Round', 'FLRD-LENGTH-30'], ['Visplay', 'XERO'], ['Studio Henry Wilson', 'Pill'], ['Pinch', 'Soren Globe Light 950'], ['Tegan', 'Kore EX5 IP65 Cable Mount', 'EX5-K-C-P15'], ['Blue Green Works', 'Wood Sconce Full'], ['RBW', 'Mori Nut Pendant'], ['SIN', 'Shayd Warm Dim Pendant', 'SIN1440470'], ['Visual Comfort', 'Precision Short Monopoint Flush Mount'], ['Delta Light', 'OONO P', 'ONB-4-SP']].every(x => sheetFor(...x)), 'fixtures that only had a product page now open a sheet');
ok(/4-oc1/.test(url('Oracle Lighting', 'OC1-LED', '4-OC1-LED-3000L')) && /2-oc1/.test(url('Oracle Lighting', 'OC1-LED', '2-OC1-LED-2000L')), 'Oracle OC1 by length');
ok(/3833\.25/.test(url('Sonneman', '', '3833.25')) && /3832\.25/.test(url('Sonneman', '', 'SNN1992443')) && /3831\.25/.test(url('Sonneman', '', 'SNN1992447')), 'each Keel size opens its own sheet');
ok(/cdn2.*BMPRLED\.SPEC/.test(url('Axis Lighting', '', 'BMPRLED-500-90-30-SO')) && /cdn2.*BMR\.LED/.test(url('Axis', '', 'BMRLED-500-90-30-FL')) && look('Axis', '', 'BMRLED-750-80-30-FL').conf == 'check', 'Axis Beam 3 opens the current maker sheets, and 80 CRI still asks');
ok(/RGBW/.test(url('Axis Lighting', '', 'B2SQRLED-1200-90-CTRGBW30-SO-4-BLK')) && !/RGBW/.test(url('Axis Lighting', '', 'B2SQRLED-500-90-30-SO')), 'Beam 2 Square color version is separate');
ok(/spec-CRD3\.pdf/.test(url('Coronet', 'CRD3 Direct', 'CRD3-LENGTH')) && /UPDN/.test(url('Coronet', 'CRD3 Indirect/Direct', 'CRD3 UPDN-LENGTH')), 'CRD3 direct and indirect stay apart');
ok(!/hook\.[a-z0-9]+\.make\.com/.test(JSON.stringify(list)), 'the finder address is not in the list');

ok(C.kind('https://x.com/a/Acolyte_InstallationGuide_AT4.pdf') == 'doc' && C.kind('https://x.com/Acolyte_InfoSheet_TM66.pdf') == 'doc', 'install and info sheets are not cut sheets');
ok(C.kind('https://x.com/IRiS-P3ART-3-inch-Round-Install-from-Below-Adjustable-spec-sheet.pdf') == 'pdf', 'an install-from-below spec sheet is a cut sheet');
ok(C.kind('https://x.com/specs/a%20b.pdf?v=1') == 'pdf' && C.kind('https://x.com/product/ac2/') == 'page' && C.kind('javascript:alert(1)') == '', 'links classified');

// answers the live finder really gave on 2026-12-22, shortened
const ans = (...r) => 'RESULTS\n' + r.map(x => x[0]).join('\n') + '\nTITLES\n' + r.map(x => x[1]).join('\n');
ok(!C.pick(ans(['https://www.eurekalighting.com/data/Eureka%20-%20Arena%208200%20-%20SpecSheet.pdf', 'SPECIFICATION ARENA 8200'], ['https://www.eurekalighting.com/data/Eureka%20-%20Arena%208210%20-%20SpecSheet.pdf', 'SPECIFICATION ARENA STRAIGHT 8210']), { maker: 'Scout Lighting', series: 'Straight Fixture', codes: ['SS-S-FM'] }), "another maker's straight fixture is rejected");
let p = C.pick(ans(['https://coronetled.com/crd3-series/', 'CRD3 Linear LED Pendant Lighting'], ['https://coronetled.com/wp-content/uploads/2018/01/spec-CRD3-UPDN.pdf', 'CRD3 indirect/direct'], ['https://coronetled.com/wp-content/uploads/2014/09/spec-LS3-direct.pdf', 'LS3 direct']), { maker: 'Coronet', series: 'CRD3 Indirect/Direct', codes: ['CRD3 UPDN-LENGTH'] });
ok(/CRD3-UPDN\.pdf$/.test(p?.url) && p.conf == 'exact', 'maker PDF beats maker page');
p = C.pick(ans(['https://www.kkdc.lighting/media/product-attachments/KURV-Y%20LEDmix%20Spec.pdf', 'KURV-Y LEDmix'], ['https://kkdc.lighting/media/product-attachments/KURV-X%20Spec.pdf', 'KURV-X']), { maker: 'KKDC', series: 'KURVXA AQUA', codes: ['KURVXA-27'] });
ok(!p, 'a sister product of the same maker is not passed off as a match');
p = C.pick(ans(['https://genledbrands.com/acolyte/product/neon-apex/', 'Neon Apex - Acolyte'], ['https://genledbrands.com/wp-content/uploads/2021/05/Aco_spec_NeonApex_14SEP26.pdf', 'NEON APEX']), { maker: 'Acolyte', series: 'Neon Apex', codes: [] });
ok(p?.kind == 'page', 'falls back to the product page when the PDF does not name the maker');
ok(!C.pick('', { maker: 'X', series: 'Y' }) && !C.pick('quota', { maker: 'Xyz', series: 'Abc' }), 'empty or odd answers give nothing');

// the rule: maker and the first part of the number, before any series name
const m = (maker, series, code, part) => C.match(list, { maker, series, part, codes: code ? [code] : [] }), mu = (...a) => m(...a)?.e.url || '';
ok(['E2LK-35-ICAD', 'E2LK35ICAD', 'E2LK-95-ICAD'].every(c => /spec-sheet\/2-koto-architectural/.test(mu('ELCO LIGHTING', 'The Koto System', c, 'RECESSED HOUSING'))), 'Elco E2LK opens the E2LK housing sheet');
ok(/spec-sheet\/3-koto-architectural/.test(mu('Elco', 'The Koto System', 'E3LK-85-ICAD')) && /light-engine/.test(mu('Elco', '', 'ELK-21-30D')) && /light-engine/.test(mu('Elco', '', 'ELK2130D')) && /round-deep/.test(mu('Elco', '', 'ELK2818-W-MXM')) && /frosted-diffuser/.test(mu('Elco', '', 'L49')), 'each Elco part opens its own sheet');
ok(/architectural-oak/.test(mu('Elco', 'The Oak System', 'E1AK-02-F-30')) && /oak-housings/.test(mu('Elco', 'The Oak System', 'E1LF1ICAJ-DX')), 'the number wins over the series name');
ok(/rb_Series2SW_2.2/.test(mu('Acolyte', 'AC2 Channel + 2.2 Ribbonlyte', 'RB-90-SWS220-2.2-30', 'LED tape light')) && /ch_AS13/.test(mu('Acolyte', 'Static White Series 2 Ribbonlyte 6.0', 'CHAS13-RM', 'AS13 CHANNEL FIXTURE')), 'tape and channel each open their own sheet');
ok(!m('Verner Panton', 'Spiegel', 'PORC-II-6W-2700K', 'BULB Porcelain II') && !m('Flos', 'Running Magnet 2.0 Spot Module', '08.8427.14', 'Fixture'), 'a bulb or another number never borrows the fixture sheet');
ok(['DRVW2430', 'DRVW2431', 'DRVW-24-60-TRI010'].every(c => { const r = m('ACOLYTE', 'AC2 Channel + 2.2 Ribbonlyte', c, 'REMOTE DRIVER'); return r && r.conf === 'exact' && /DimmableDriver_60W96W288W/.test(r.e.url); }) && m('ACOLYTE', 'AT4 Channel', '0-10V DIMMABLE DRIVER', 'REMOTE DRIVER')?.conf === 'exact', 'Acolyte DRVW-24 drivers open the driver sheet');
ok(['DRVW2430', 'DRVW2431', '0-10V DIMMABLE DRIVER', 'DRVW-24-WATTAGE-10P'].every(c => C.trueCode(c, 'ACOLYTE') === 'DRVW-24-X-TRI010') && C.trueCode('DRVW-24-96-10P', 'ACOLYTE') === 'DRVW-24-96-TRI010' && ['DRVW-24-60-TRI010', 'DRVRFWDVW2490120'].every(c => C.trueCode(c, 'ACOLYTE') === c) && C.trueCode('0-10V DIMMABLE DRIVER', 'KKDC') === '0-10V DIMMABLE DRIVER', 'only the named Acolyte driver lines are corrected');
ok(C.trueCode('TOTSTAMDST', 'Acolyte') === 'TILTSTANDST' && m('ACOLYTE', '', 'TILTSTANDST', 'TILTABLE STAND')?.conf === 'exact', 'the Acolyte tiltable stand is TILTSTANDST');
ok(C.driverFor('REMOTE DRIVER', 'Acolyte', 'AT4 Channel + 3.0 Ribbonlyte') === 'DRVW-24-X-TRI010' && C.driverFor('+ REMOTE DRIVER', 'Acolyte', 'Neon Apex') === 'DRVW-24-X-TRI010' && !C.driverFor('REMOTE DRIVER', 'Acolyte', 'Neon Silhouette') && !C.driverFor('REMOTE DRIVER', 'KKDC', 'MIMI SL R014') && !C.driverFor('Channel', 'Acolyte', 'AT4 Channel'), 'only an Acolyte AT4 channel or Neon Apex driver with no number is filled in');
ok(/cutsheets\/TrimLED-SMT-024-096VDSW\.pdf$/.test(mu('TrimLED', '', 'SMT-024-096VDSW', 'DRIVER')) && !m('KKDC', '', 'SMT-024-096VDSW', 'DRIVER'), 'the TrimLED driver opens its own cut sheet');
ok(C.driverFor('PSU DRIVER', 'KKDC', 'MOMO SAUNA') === 'SMT-024-096VDSW' && C.driverMaker('PSU DRIVER', 'KKDC', 'MOMO SAUNA') === 'TrimLED' && C.driverFor('CONNECTION ACCESSORIES', 'KKDC', 'MOMO SAUNA') === 'CN67-2P-0300' && !C.driverMaker('CONNECTION ACCESSORIES', 'KKDC', 'MOMO SAUNA') && C.driverFor('REMOTE DRIVER', 'KKDC', 'Kurvxa Aqua') === 'SMT-024-096VDSW', 'the Momo Sauna and Kurvxa Aqua driver is the TrimLED one; its connector is CN67-2P-0300');
ok(!m('KKDC', 'MOMO SAUNA', 'KKCP-09', 'CLIP') && !m('KKDC', 'MOMO SAUNA', 'CN67-2P-0300', 'CONNECTOR') && !m('KKDC', 'MOMO SAUNA', 'KKCP-03', 'MOUNTING ACCESSORIES') && C.noSheet('KKDC', 'KKCP-09') && !C.noSheet('KKDC', 'MS-SA-C-A-008-27') && m('KKDC', 'MOMO SAUNA', 'MS-SA-C-A-008-27', 'Fixture').conf === 'exact', 'accessories with no standard cut sheet are never linked');
ok(m('KKDC', 'MMI SL R014', 'SL-SA-X-s-R014-MOD:27-LENGTH PER DWG-67-0300-POWER FEED-g', 'Fixture')?.conf === 'exact', 'MMI SL R014 on a schedule is the MIMI SL R014');
ok(m('KKDC', 'MOMO SAUNA', 'MSSAC.KR00000.I0010.670000D67B.G', '10')?.conf === 'exact' && !m('KKDC', '', 'MSSAC.KR00000.I0010.670000D67B.G', '10') && m('KKDC', 'KURVXA AQUA', 'KXA.K00000.I0010.67', '10')?.conf === 'check' && !C.quoteNumber('ACOLYTE', 'A.B.C') && !C.quoteNumber('KKDC', 'MS-SA-C-A-008-27'), 'a KKDC quote number keeps the cut sheet of the type it is quoted for');
