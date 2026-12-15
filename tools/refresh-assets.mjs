/**
 * Local maintenance only: refresh per-file revisions and the offline cache.
 * The default is read-only. It never accesses Git, a network or user storage.
 */
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(join(root,p));
const text=p=>read(p).toString('utf8');
const hash=v=>createHash('sha256').update(v).digest('hex');
export function assets(){
  const version=JSON.parse(text('release.json')).version;
  if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Unexpected release version');
  const page=text('index.html'),worker=text('sw.js');
  const files=['./','./index.html','./manifest.webmanifest'];
  for(const icon of readdirSync(join(root,'icons')).filter(s=>s.endsWith('.png')).sort()){
    if(!/^[a-zA-Z0-9_.-]+$/.test(icon))throw Error('Unsupported icon name');
    files.push('./icons/'+icon)
  }
  const extra=[];
  for(const sidecar of ['exam-review.html','methodology/bridges.html','methodology/ASTRA_REVIEW.md']){
    if(existsSync(join(root,sidecar))){
      extra.push('./'+sidecar);
      const page=text(sidecar);
      for(const [,name] of page.matchAll(/(?:src|href)="(?:\.\.\/)?((?:exams|styles)\/[A-Za-z0-9_.-]+\.(?:css|js))(?:\?[^"]*)?"/g))extra.push('./'+name);
    }
  }
  files.push(...new Set(extra));
  const nonScripts=files.slice(2).map(p=>hash(read(p))).join('');
  const html=page.replace(/((?:src|href)=")((?:engine|exams|weeks|styles)\/[A-Za-z0-9_.-]+\.(?:js|css))(?:\?v=[^"]+)?"/g,
    (_,start,name)=>{
      const path=name+'?v='+hash(read(name)).slice(0,12);
      files.push('./'+path);return start+path+'"'
    });
  if(!files.some(x=>x.startsWith('./engine/app.js?'))||new Set(files).size!==files.length)throw Error('Unexpected page dependencies');
  const template=worker.replace(/^const CACHE=PREFIX\+.*;$/m,"const CACHE=PREFIX+'@STAMP@';")
    .replace(/^const FILES=.*;$/m,"const FILES='@ASSETS@';");
  if(!template.includes("'@STAMP@'")||!template.includes("'@ASSETS@'"))throw Error('Unknown service worker layout');
  const stamp=version+'-'+hash(html+template+nonScripts).slice(0,12);
  const sw=template.replace("'@STAMP@'",JSON.stringify(stamp)).replace("'@ASSETS@'",JSON.stringify(files));
  return {html,sw,stamp,files,stale:html!==page||sw!==worker}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.length>3||process.argv[2]&&process.argv[2]!=='--write')throw Error('Usage: node tools/refresh-assets.mjs [--write]');
  const plan=assets();
  if(plan.stale&&process.argv[2]==='--write'){
    writeFileSync(join(root,'index.html'),plan.html);writeFileSync(join(root,'sw.js'),plan.sw)
  }else if(plan.stale)throw Error('Stale index or offline list. Review changes before using --write.');
  console.log('OK',plan.stamp,plan.files.length,'cached paths')
}
