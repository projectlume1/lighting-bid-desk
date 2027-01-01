// node tests/open-job.test.mjs : a link from Lume home opens the right job's bid package, and never the wrong one
import { readFileSync } from 'node:fs';
const h=readFileSync(new URL('../index.html',import.meta.url),'utf8'),a=h.indexOf('const WIDE='),b=h.indexOf('function openJob(',a);
if(a<0||b<0)throw new Error('job link code moved');
const find=new Function(h.slice(a,b)+';return findJob')();
const eq=(m,g,w)=>{const p=JSON.stringify(g)===JSON.stringify(w);if(!p)process.exitCode=1;console.log((p?'PASS ':'FAIL ')+m+(p?'':'  got '+JSON.stringify(g)))};
const L=['Cedar Ridge','ACME Texas - Maple Grove','ACME MAPLE','ACME New York - Birchdale','ACME New Jersey - Lakeside','Oakville'].map(project=>({project}));
eq('full name wins over a partial one',find('texas-maple-grove',L),1);
eq('short name still found',find('california-oakville',L),5);
eq('state words alone never match',find('new-york-elmwood',L),-1);
eq('two jobs in "New" states stay apart',[find('new-york-birchdale',L),find('new-jersey-lakeside',L)],[3,4]);
eq('a job that is not loaded is not guessed',find('florida-palmetto',L),-1);
eq('the newest of two copies opens',find('texas-maple-grove',[...L,{project:'ACME Texas - Maple Grove (2)'}]),6);
