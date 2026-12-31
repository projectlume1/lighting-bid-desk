// node tests/quotes.test.mjs : prices from manufacturers' replies, matched to types (all data made up)
import { createRequire } from 'node:module';
import { makeRegister } from './gas-mock.mjs';
const Q=createRequire(import.meta.url)('../lib/quotes.js');const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const same=(a,b)=>a.toLowerCase()==b.toLowerCase(),r=o=>({received_at:'2027-01-05T10:00:00Z',email_id:'m1',from:'rep@maker.example',manufacturer:'Acme',project:'Test_Lofts',fixture_type:'A1',catalog_no:'AC-100-30K',unit_price:'125.50',lead_time:'6 weeks',status:'PRICED',valid_until:'2027-02-01',...o});
const T=[{tag:'A1',unit:'ea',mfr:'Acme',code:'AC-100-30K'},{tag:'L3-K',unit:'ft',mfr:'Acme',code:'LN-1'}],go=(...x)=>Q.match(x,'Test Lofts',T,'2027-01-10',same);
let m=go(r());ok(m.rows.length==1&&m.rows[0].price==125.5&&!m.rows[0].block&&!m.rows[0].check.length&&m.rows[0].lead=='6 weeks','clean price matches with nothing to check');
ok(!go(r({project:'Other Job'})).rows.length&&!go(r({project:''})).rows.length,'other projects and rows with no project stay out');
ok(Q.match([r()],'Test Lofts (2)',T,'2027-01-10',same).rows.length==1,'second upload of a project still matches');
ok(go(r({fixture_type:'Z9'})).loose.length==1&&go(r({fixture_type:''})).loose.length==1,'unknown or missing type is listed apart');
ok(go(r({valid_until:'2027-01-09'})).rows[0].check.some(x=>/expired/.test(x))&&go(r({valid_until:'1/9/2027'})).rows[0].check.length==1&&!go(r({valid_until:'2027-01-10'})).rows[0].check.length,'expired price flagged, last valid day is not');
ok(go(r({unit_price:''})).rows[0].block&&go(r({unit_price:'call'})).rows[0].block&&go(r({unit_price:'0'})).rows[0].block,'no readable price cannot be used');
ok(go(r({unit_price:'$1,250.00'})).rows[0].price==1250,'dollar sign and commas read');
ok(go(r({lead_time:'8 weeks per ft'})).rows[0].block,'per-foot price refused on a type counted each');
m=go(r({fixture_type:'l3k',lead_time:'8 weeks, per ft',catalog_no:'LN-1'})).rows[0];ok(m.tag=='L3-K'&&m.perFt&&!m.block&&m.lead=='8 weeks','per-foot price on a linear type, lead time cleaned');
ok(go(r({fixture_type:'L3-K',catalog_no:'LN-1'})).rows[0].block,'price without per foot refused on a linear type');
ok(go(r({manufacturer:'Bolt'})).rows[0].check.length==1&&go(r({catalog_no:'AC-200'})).rows[0].check.length==1&&go(r({status:'REVIEW'})).rows[0].check.length==1,'other maker, other part number and REVIEW flagged');
ok(go(r(),r({catalog_no:'AC-TRIM',unit_price:'20'})).rows.every(x=>x.check.some(y=>/2 items/.test(y))),'two items for one type in one reply flagged');
m=go(r(),r({email_id:'m2',received_at:'2027-01-08T00:00:00Z',unit_price:'110'})).rows;ok(m[0].price==110&&!m[0].check.length,'newest reply first');
ok(go(r({attachment_link:'javascript:alert(1)'})).rows[0].link=='','unsafe link dropped');
ok(Q.match([r()],'Test Lofts',[{tag:'A1',unit:'sq ft',mfr:'Acme',code:''}],'2027-01-10',same).rows[0].block,'types priced by the square foot are left to a person');
// the Register side
const R=makeRegister(),K='TEAMKEY123';ok(R.post({key:K,action:'quotes'}).quotes.length==0,'no Quotes tab: empty list');
const cols=['received_at','email_id','from','subject','manufacturer','project','fixture_type','catalog_no','unit_price','lead_time','attachment_link','status','notes','valid_until'];
const row=r({notes:'x'.repeat(5000)});R.addSheet('Quotes',[cols,cols.map(c=>row[c]??''),cols.map(c=>c=='from'?'a@b.example':'')]);
const a=R.post({key:K,action:'quotes'});ok(a.ok&&a.quotes.length==1&&a.quotes[0].unit_price=='125.50'&&a.quotes[0].notes.length==300,'quotes returned with short notes, rows without a project left out');
ok(R.post({key:'nope',action:'quotes'}).error=='bad key'&&!('quotes' in R.post({action:'client_view',code:'x'})),'quotes need the team key; the client portal never gets them');
