// node tests/requests.test.mjs : budgets, prices and contacts on a schedule never reach a manufacturer
import { readFileSync } from 'node:fs';
const h=readFileSync(new URL('../index.html',import.meta.url),'utf8'),i=h.indexOf('const repSafe='),j=h.indexOf('function reqText(',i);
if(i<0||j<0)throw new Error('repSafe moved');
const repSafe=new Function(h.slice(i,j)+';return repSafe')();
const ok=(m,got,want)=>{if(got!==want)process.exitCode=1;console.log((got===want?'PASS ':'FAIL ')+m+(got===want?'':'  got '+JSON.stringify(got)))};
ok('budget sentence dropped, the rest kept',repSafe('Bottom of fixture at 7 ft. Budget: $5K. Fixture to be dimmed.'),'Bottom of fixture at 7 ft. Fixture to be dimmed');
ok('discounts and earlier quotes dropped',repSafe('Dark bronze finish\n(1) Pendant: $6,270.00 less 15% = $5,329.50\nPricing per Sample Quote QU-1, dated 01/01'),'Dark bronze finish');
ok('contact details dropped',repSafe('Rep: Pat Sample - 555.010.0000\npat@example.com\n- Wet location listed'),'- Wet location listed');
ok('dimensions and wattage kept',repSafe('- 3.5" deep housing. - 12W/ft, 0-10V to 1%.'),'- 3.5" deep housing. - 12W/ft, 0-10V to 1%');
ok('empty stays empty',repSafe(undefined),'');
const body=h.slice(j,h.indexOf('function vReqs(',j));
ok('request email only uses cleaned notes',/'\+l\.sp\.(notes|baseNotes)\+'|\+q\.note\+/.test(body),false);
ok('notes carried over from a "same as" row are cleaned too',/repSafe\(l\.sp\.baseNotes\)/.test(body),true);
