// Runs register/BidDesk.gs + ClientPortal.gs in node with fake Apps Script services.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { randomUUID, createHash } from 'node:crypto';
export function makeRegister(key='TEAMKEY123'){
  const sheets={};
  const mkSheet=name=>{const rows=[];const sh={rows,
    getLastRow:()=>rows.length,getLastColumn:()=>Math.max(1,...rows.map(r=>r.length)),
    getRange(r,c,nr=1,nc=1){if(typeof r=='string')return {setNumberFormat(){return this}};
      return {setValues(v){v.forEach((row,i)=>{const R=rows[r-1+i]=rows[r-1+i]||[];row.forEach((x,j)=>R[c-1+j]=String(x))});return this},
        setValue(x){const R=rows[r-1]=rows[r-1]||[];R[c-1]=String(x);return this},
        getValues(){return Array.from({length:nr},(_,i)=>Array.from({length:nc},(_,j)=>(rows[r-1+i]||[])[c-1+j]??''))},
        getDisplayValues(){return this.getValues()},setFontWeight(){return this},setNumberFormat(){return this}}},
    appendRow(v){rows.push(v.map(String))},setFrozenRows(){}};return sh};
  const ss={getSheetByName:n=>sheets[n]||null,insertSheet:n=>(sheets[n]=mkSheet(n))};
  const cache={};const props={BIDDESK_KEY:key};
  const ctx={SpreadsheetApp:{getActiveSpreadsheet:()=>ss},
    PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v})},
    CacheService:{getScriptCache:()=>({get:k=>cache[k]??null,put:(k,v)=>cache[k]=v})},
    LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
    Utilities:{getUuid:()=>randomUUID(),DigestAlgorithm:{SHA_256:1},computeDigest:(a,s)=>[...createHash('sha256').update(String(s)).digest()].map(b=>b>127?b-256:b)},
    ContentService:{MimeType:{JSON:1},createTextOutput:t=>({t,setMimeType(){return this}})},
    Logger:{log(){}}};
  vm.createContext(ctx);
  for(const f of ['BidDesk.gs','ClientPortal.gs'])vm.runInContext(readFileSync(new URL('../register/'+f,import.meta.url),'utf8'),ctx,{filename:f});
  return {post:body=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(body)}}).t),run:fn=>ctx[fn](),addSheet:(n,rows)=>{(sheets[n]=mkSheet(n)).rows.push(...rows)},sheets,cache};
}
