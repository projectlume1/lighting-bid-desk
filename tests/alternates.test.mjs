// node tests/alternates.test.mjs : an alternate stays open until the client approves that exact product
import { readFileSync } from 'node:fs';
const h=readFileSync(new URL('../index.html',import.meta.url),'utf8'),ok=(n,c)=>{if(!c)process.exitCode=1;console.log((c?'PASS ':'FAIL ')+n)};
const m=/const isAlt=(.*?),altOk=(.*?);/.exec(h);if(!m)throw new Error('alternate rule moved');
const f=new Function('pick','sp','u','sel','const isAlt='+m[1]+',altOk='+m[2]+';return [isAlt,altOk]'),S={specMfr:'Halden'},A={from:'archive',x:{}};
const is=(n,a,w)=>ok(n,JSON.stringify(f(...a))===JSON.stringify(w));
is('a different product is an alternate, not yet approved',[A,S,{},'p1'],[true,false]);
is('approved when the client says yes',[A,S,{altOk:'p1'},'p1'],[true,true]);
is('changing the product cancels the approval',[A,S,{altOk:'p1'},'p2'],[true,false]);
is('the specified product is never an alternate',[{from:'spec'},S,{altOk:'spec'},'spec'],[false,false]);
is('nor is the basis of design in the archive',[{from:'archive',x:{bod:true}},S,{},'p1'],[false,false]);
is('no maker on the schedule means nothing to substitute',[A,{specMfr:''},{},'p1'],[false,false]);
ok('proposal and both copies carry the boxes',(h.match(/altText\(B\)/g)||[]).length===2&&h.includes('Approve alternate</th>'));
