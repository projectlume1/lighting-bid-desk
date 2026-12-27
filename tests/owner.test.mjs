// node tests/owner.test.mjs : owner furnished fixtures are never quoted, and "confirmed by owner" is not owner furnished
import { readFileSync } from 'node:fs';
const h=readFileSync(new URL('../index.html',import.meta.url),'utf8'),m=/\['flag','byOwner','[^']*',(\/.*?\/),'BY OWNER/.exec(h);if(!m)throw new Error('owner rule moved');
const re=new Function('return '+m[1])(),ok=(n,g,w)=>{if(g!==w)process.exitCode=1;console.log((g===w?'PASS ':'FAIL ')+n)};
for(const t of ['- equipment shall be owner furnished, contractor installed','owner-furnished','furnished by owner','supplied by the owner','provided by client','d1 | by owner | pendant','by owner','(by owner)','ofci'])ok('excluded: '+t,re.test(t),true);
for(const t of ['finish to be confirmed by owner','final selection approved by owner','notify owner about field conditions','provide submittals to owner','owner to confirm finish'])ok('kept in bid: '+t,re.test(t),false);
ok('an owner item is never in the bid, even if picked by hand',h.includes('const pick=sp.flags.byOwner?null:'),true);
ok('bid rows leave owner items out',/L\.filter\(l=>l\.pick&&!l\.sp\.flags\.byOwner\)/.test(h),true);
