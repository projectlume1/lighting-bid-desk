// node tests/markup.test.mjs : one standard markup for every project, added to fixture cost, never to freight
import { readFileSync } from 'node:fs';
const h=readFileSync(new URL('../index.html',import.meta.url),'utf8'),a=h.indexOf('const ownMk='),b=h.indexOf('// Prices valid',a)>0?h.indexOf('// Prices valid',a):h.indexOf('const TERMS=',a);
if(a<0||b<0)throw new Error('markup code moved');
const pn=/const plainNum=.*?(?=\n)/.exec(h)||/function plainNum\(.*?(?=\n)/.exec(h);if(!pn)throw new Error('plainNum moved');
const run=st=>new Function('st','S','pi',pn[0]+'\n'+h.slice(a,b)+';return {bidOpt,bidRows,bidTot}')(st,[],0);
const eq=(m,g,w)=>{const p=JSON.stringify(g)===JSON.stringify(w);if(!p)process.exitCode=1;console.log((p?'PASS ':'FAIL ')+m+(p?'':'  got '+JSON.stringify(g)))};
const s={project:'P'},L=[{pick:{},sp:{flags:{}},price:100,qty:3},{pick:{},sp:{flags:{}},price:NaN,qty:2}];
const tot=st=>{const R=run(st);const B=R.bidRows(L,s);return [B[0].sell,R.bidTot(B,s)]};
let [sell,T]=tot({mkStd:'20',bid:{P:{fr:'50'}}});
eq('markup is added to cost',sell,120);eq('freight carries no markup',[T.sell,T.fr,T.grand],[360,50,410]);
eq('a project can set its own',tot({mkStd:'20',bid:{P:{mk:'8'}}})[0],108);
eq('own markup of zero is kept',tot({mkStd:'20',bid:{P:{mk:'0'}}})[0],100);
eq('a cleared project goes back to standard',tot({mkStd:'20',bid:{P:{mk:''}}})[0],120);
eq('no standard set means no markup',tot({})[0],100);
eq('no company markup is written in the public code',/mkStd\s*(\?\?|\|\|)\s*['"]?\d/.test(h),false);
