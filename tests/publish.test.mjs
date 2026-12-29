// node tests/publish.test.mjs : nothing but the client portal and makers' cut sheets can be published unlocked by GitHub's branch builder
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const ok=(m,c,got)=>{if(!c)process.exitCode=1;console.log((c?'PASS ':'FAIL ')+m+(c?'':'  '+got))};
const list=[...readFileSync(root+'/_config.yml','utf8').matchAll(/^  - (\S+)$/gm)].map(m=>m[1]);
// names starting with . or _ are never published by the branch builder
const open=readdirSync(root).filter(f=>!/^[._]/.test(f)&&f!=='portal'&&f!=='cutsheets'&&!list.includes(f));
ok('every file and folder except portal and cutsheets is left out',!open.length,open.join(', '));
ok('the exclude list is in force (no .nojekyll in the repository)',!existsSync(root+'/.nojekyll'));
const portal=readdirSync(root+'/portal');
ok('portal holds only its page',portal.join()==='index.html',portal.join(', '));
const cs=existsSync(root+'/cutsheets')?readdirSync(root+'/cutsheets'):[];
ok('cutsheets holds only PDF cut sheets',cs.every(f=>/^[\w.-]+\.pdf$/.test(f)),cs.join(', '));
const wf=readFileSync(root+'/.github/workflows/pages.yml','utf8');
ok('the locked site is published again after a branch build',(wf.match(/^  workflow_run:/gm)||[]).length===1&&/workflow_run:[\s\S]*pages build and deployment/.test(wf));
