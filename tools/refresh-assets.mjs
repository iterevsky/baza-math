// Сайт самодостаточен. Пересчёт кэша нужен только после правок.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const hash=b=>createHash('sha256').update(b).digest('hex');
export const read=p=>readFileSync(new URL('../'+p,import.meta.url));
export function assets(){
 const {version}=JSON.parse(read('release.json'));
 if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Версия выпуска');
 const sw=read('sw.js').toString();
 const files=JSON.parse(sw.match(/const assetNames=(\[.*?\]);/)[1].replaceAll("'",'"'));
 const sums=Object.fromEntries(files.map(p=>[p,hash(read(p))]));
 const updated=sw.replace(/const cacheName=prefix\+'.*?';/,"const cacheName=prefix+'"+version+'-'+sums['index.html'].slice(0,12)+'-'+hash(JSON.stringify(sums)).slice(0,8)+"';").replace(/const hashes=.*?;/,'const hashes='+JSON.stringify(sums)+';');
 return {sums,updated,stale:sw!==updated}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const plan=assets();
 if(process.argv.includes('--write')){
  if(plan.stale)writeFileSync(new URL('../sw.js',import.meta.url),plan.updated);
 }else if(plan.stale)throw Error('Для пересчёта запусти node tools/refresh-assets.mjs --write');
 console.log('Готово. Проверено файлов сайта — '+Object.keys(plan.sums).length);
}
