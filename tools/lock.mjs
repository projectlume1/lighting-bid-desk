// Builds the password-locked site into a folder (default _site/).
//
//   BIDDESK_PASSWORD='…' node tools/lock.mjs [_site]
//
// The whole Bid Desk (index.html, the lib/ scripts and every file in schedules/) is gzipped and
// encrypted with AES-256-GCM under a key derived from the password (PBKDF2-SHA256, 600,000 rounds,
// random salt). The published index.html holds only the ciphertext and a sign-in form; without the
// password there is nothing to read. The client portal (portal/) is copied as is: it is public by
// design and holds no data. So are the maker cut sheets in cutsheets/. Nothing else from the repository is published.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { webcrypto as crypto } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, process.argv[2] || '_site');
const pw = process.env.BIDDESK_PASSWORD || '';
const ROUNDS = 600000;

if (pw.length < 10) {
  console.error('Set BIDDESK_PASSWORD (at least 10 characters) to build the locked site.');
  process.exit(1);
}

// 1. the app, with the lib/ scripts written into the page so they need no separate request
let html = readFileSync(join(root, 'index.html'), 'utf8');
html = html.replace(/<script src="(lib\/[\w.-]+\.js)"><\/script>/g, (_, f) =>
  '<script>\n' + readFileSync(join(root, f), 'utf8').replace(/<\/script/gi, '<\\/script') + '\n</script>');
if (/src="lib\//.test(html)) throw new Error('index.html loads another local script; add it to tools/lock.mjs');
// a Lock link in the footer, so a shared computer can be signed out
html = html.replace('</body>', `<script>(function(){var f=document.querySelector('footer .wrap');if(!f)return;var b=document.createElement('button');b.type='button';b.textContent='Lock';b.className='link';b.style.marginLeft='12px';b.onclick=function(){try{sessionStorage.removeItem('lbdLock');localStorage.removeItem('lbdLock')}catch(e){}location.reload()};f.appendChild(b)})();</script>\n</body>`);

// 2. the data files the app fetches
const files = {};
for (const f of readdirSync(join(root, 'schedules'))) {
  if (/\.(json|csv)$/i.test(f)) files['schedules/' + f] = readFileSync(join(root, 'schedules', f), 'utf8');
}

// 3. encrypt
const plain = gzipSync(Buffer.from(JSON.stringify({ html, files, built: new Date().toISOString() })), { level: 9 });
const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ROUNDS, hash: 'SHA-256' }, base,
  { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
const b64 = u => Buffer.from(u).toString('base64');

// 4. write the site
if (existsSync(out)) rmSync(out, { recursive: true });
mkdirSync(join(out, 'portal'), { recursive: true });
const gate = readFileSync(join(root, 'tools/lock-page.html'), 'utf8')
  .replace('__LOCK__', JSON.stringify({ v: 1, rounds: ROUNDS, salt: b64(salt), iv: b64(iv), data: b64(ct) }));
writeFileSync(join(out, 'index.html'), gate);
copyFileSync(join(root, 'portal/index.html'), join(out, 'portal/index.html'));
// makers' cut sheets that are not online anywhere else: public, so the link in a proposal opens for the customer
if (existsSync(join(root, 'cutsheets'))) {
  mkdirSync(join(out, 'cutsheets'), { recursive: true });
  for (const f of readdirSync(join(root, 'cutsheets'))) if (/\.pdf$/i.test(f)) copyFileSync(join(root, 'cutsheets', f), join(out, 'cutsheets', f));
}
writeFileSync(join(out, '.nojekyll'), '');
console.log(`Locked site written to ${out}: app ${(html.length / 1024).toFixed(0)} KB + ${Object.keys(files).length} data files, ${(ct.length / 1024).toFixed(0)} KB encrypted.`);
