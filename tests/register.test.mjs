// node tests/register.test.mjs : checks the client portal can never see costs, notes or other clients
import { makeRegister } from './gas-mock.mjs';
const R=makeRegister(),K='TEAMKEY123';const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)process.exitCode=1};
const bid=(p,o)=>({project:p,architect:'Fenwick Hale Architects',bidding_to:'',bid_date:'2027-01-14',status:'Bidding',bid_total:'33148.00',cost_total:'25000.00',notes:'margin is thin, push C1',next_follow_up:'2027-01-20',contact_email:'pm@fh.com',follow_up_text:'Hello',quote_no:'Q-1',updated_at:'2026-12-11T00:00:00Z',portal:'show',client_note:'',quote_url:'',...o});
ok(R.post({key:'nope',action:'client_codes_list'}).error=='bad key','team action refused without key');
ok(R.post({key:K,action:'push',bids:[bid('Cedar Ridge'),bid('Harbor Lofts',{architect:'Studio Marlo'}),bid('Hidden Job',{portal:'hide'}),bid('Elm Clinic',{status:'Submitted',submitted:'2026-12-10',client_note:'See alternates',quote_url:'https://x.com/q.pdf'}),bid('Gc Job',{architect:'Other Arch',bidding_to:'Fenwick Hale Architects',quote_url:'javascript:alert(1)'})],requests:[]}).ok,'push bids');
const c=R.post({key:K,action:'client_code_new',client:'Fenwick Hale Architects',projects:'Cedar Ridge'});ok(c.ok&&/^[A-Za-z0-9]{20}$/.test(c.code),'code created: 20 chars');
const v=R.post({action:'client_view',code:c.code});
ok(v.ok&&v.client=='Fenwick Hale Architects','client view opens');
ok(v.bids.map(b=>b.project).sort().join()=='Cedar Ridge,Elm Clinic,Gc Job','sees own bids incl. as bidding_to, not hidden, not other clients: '+v.bids.map(b=>b.project).join(', '));
const keys=new Set(v.bids.flatMap(Object.keys));ok([...keys].sort().join()=='architect,bid_date,note,project,quote_no,quote_url,stage,submitted,updated','only whitelisted fields: '+[...keys].join(','));
const txt=JSON.stringify(v);ok(!/33148|25000|margin|pm@fh|2027-01-20|Hello/.test(txt),'no cost, total, notes, email, follow-up in answer');
ok(v.bids.find(b=>b.project=='Cedar Ridge').quote_no=='','quote number hidden while in preparation');
ok(v.bids.find(b=>b.project=='Elm Clinic').stage=='Quotation sent','stage mapped');
ok(v.bids.find(b=>b.project=='Gc Job').quote_url=='','non-https quote link dropped');
ok(R.post({action:'client_view',code:'WRONGCODEWRONGCODE12'}).error=='bad code','wrong code refused');
ok(R.post({action:'client_view',code:c.code,key:K,bids:[]}).bids.length==3,'extra fields in request change nothing');
ok(R.post({action:'pull',code:c.code}).error=='bad key','client code cannot pull the register');
ok(R.post({action:'client_intake',contact:'Ann',email:'ann@gc.com',project:'New School',message:'=HYPERLINK("x")',files_link:'ftp://bad'}).ok,'intake accepted');
ok(R.post({action:'client_intake',contact:'Bot',email:'b@b.com',website:'spam'}).ok&&R.sheets.Client_Intake.rows.length==2,'bot trap: accepted silently, not stored');
ok(R.post({action:'client_intake',contact:'X',email:'not-an-email'}).error=='email','bad email refused');
const il=R.post({key:K,action:'client_intake_list'});const row=il.intake[0];ok(row.message.startsWith("'=")&&row.files_link=='','formula and bad link neutralised');
ok(R.post({key:K,action:'client_intake_status',id:row.id,status:'Contacted'}).ok&&R.post({key:K,action:'client_intake_list'}).intake[0].status=='Contacted','intake status saved');
ok(R.post({key:K,action:'client_code_revoke',code:c.code}).ok&&R.post({action:'client_view',code:c.code}).error=='bad code','revoked code stops working');
const views=R.post({key:K,action:'client_codes_list'}).codes[0];ok(views.views=='2'&&views.last_seen,'last seen and opens counted');
// setup makes one test link for the sample client, once
{const S=makeRegister(K);S.run('setupClientPortal');S.run('setupClientPortal');const codes=S.post({key:K,action:'client_codes_list'}).codes;
 S.post({key:K,action:'push',bids:[bid('Cedar Ridge')],requests:[]});
 ok(codes.length==1&&codes[0].client=='Fenwick Hale Architects'&&S.post({action:'client_view',code:codes[0].code}).bids.length==1,'setup creates one working test link for the sample client');}
