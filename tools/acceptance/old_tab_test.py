"""MAT-R2-01. Одна локальная страница, настоящие предыдущие версии, профили Chromium с нуля."""
from argparse import ArgumentParser
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from tempfile import TemporaryDirectory
import json, os, shutil, time
from playwright.sync_api import sync_playwright, expect

parser=ArgumentParser(description=__doc__)
parser.add_argument('--old',required=True,type=Path,help='Распакованный откат 5.2.1')
parser.add_argument('--prior',required=True,type=Path,help='Распакованный откат 5.3.0')
parser.add_argument('--chromium',default=os.getenv('CHROMIUM') or shutil.which('chromium'))
args=parser.parse_args()
current=Path(__file__).resolve().parents[2]
K='baza100.book3'
L='baza100.intro52.position'
I='baza100.intro53.position'
errors=[]
def digest(path):
 return sha256((path/'index.html').read_bytes()).hexdigest()
assert digest(args.old)=='78a7bc49fae02065b152e750ba59d55290555b9d8a7cae69a3205f7637c70d5c'
assert digest(args.prior)=='e882081b9e6605144b4bdaf4a74948c0c8917408951165bf2c614cb8b923e116'
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def deploy(src):
 stamp=int(time.time())-(120 if src!=current else 0)
 for k in ('index.html','manifest.webmanifest','release.json','sw.js'):
  shutil.copyfile(src/k,web/k)
  os.utime(web/k,(stamp,stamp))
 shutil.copytree(src/'icons',web/'icons',dirs_exist_ok=True)
def value(p,k):return p.evaluate('k=>localStorage.getItem(k)',k)
def match(p,key,val):
 p.wait_for_function('([k,v])=>localStorage.getItem(k)===v',arg=[key,val])
def tab(c,path,src):
 p=c.new_page()
 p.on('pageerror',lambda e:errors.append(str(e)))
 r=p.goto(url+'#'+path)
 assert sha256(r.body()).hexdigest()==digest(src)
 p.wait_for_function("r=>document.body.dataset.view===r",arg=path.split('/')[0])
 return p
def go(p,path):
 p.evaluate("s=>location.hash=s",path)
 p.wait_for_function("r=>document.body.dataset.view===r",arg=path.split('/')[0])
def save(p):
 go(p,'journal')
 with p.expect_download() as dl:p.locator('#backup').click()
 j=json.loads(dl.value.path().read_bytes())
 assert j['version']==4
 return j
def send(p,j):
 go(p,'journal')
 p.locator('#file').set_input_files(dict(name='проба.json',mimeType='application/json',buffer=json.dumps(j,ensure_ascii=False).encode()))
 p.locator('#confirm').click()
 expect(p.locator('#dialog')).to_be_hidden()
def reset(p):
 go(p,'reset')
 p.select_option('#scope53','all')
 p.check('#agree53')
 p.click('#erase53')
 p.wait_for_selector('#undo53')
def pin(p,n):
 go(p,'home')
 a=p.locator('main a[href^="#intro/"]').first
 expect(a).to_have_attribute('href','#intro/'+(n or '1'))
 if not n:expect(a).to_have_text('Начать с введения')
 assert value(p,I)==(n or '0')
 return a.inner_text().strip()
def answer(p,n):
 go(p,'read/unit/2/1')
 p.fill('#answer',n);p.press('#answer','Enter')
 p.wait_for_function('([k,n])=>JSON.parse(localStorage.getItem(k))?.results?.unit_1?.firstText===n',arg=[K,n])
def stale(old,identity,p,n):
 raw=value(p,K)
 old.bring_to_front()
 old.locator(f'.side52 a[href="#intro/{n}"]').click()
 match(p,L,n)
 assert old.evaluate('d=>document===d',identity)
 assert value(p,K)==raw
 p.bring_to_front()
 print('Живая 5.2.1 записала',n,'· документ прежний, основной журнал побайтно тот же')
def upgraded_f5(p,n):
 response=p.reload()
 assert response.from_service_worker and sha256(response.body()).hexdigest()==digest(current)
 p.wait_for_function("document.body.dataset.view==='home'")
 assert pin(p,n)
def switch(c,old,n):
 old.wait_for_function('!!navigator.serviceWorker.controller',timeout=30000)
 identity=old.evaluate_handle('document')
 deploy(current)
 old.evaluate("""async()=>{
  window.changed=false
  navigator.serviceWorker.addEventListener('controllerchange',()=>window.changed=true,{once:true})
  await (await navigator.serviceWorker.getRegistration()).update()
 }""")
 old.wait_for_function('window.changed',timeout=45000)
 # controllerchange приходит ещё во время activate, до окончания удаления прежнего кэша.
 old.wait_for_function("navigator.serviceWorker.controller?.state==='activated'",polling=80,timeout=25000)
 keys=old.evaluate("caches.keys()")
 assert len(keys)==1 and ':5.4.0-' in keys[0],keys
 c.set_offline(True)
 p=tab(c,'home',current)
 print('Кэш сменился, сеть выключена.',keys[0],'·',pin(p,n))
 assert old.evaluate('d=>document===d',identity)
 return p,identity
def prepared():
 deploy(args.prior)
 c=b.new_context(service_workers='block',accept_downloads=True)
 p=tab(c,'home',args.prior)
 answer(p,'12/2')
 go(p,'intro/7');match(p,L,'7')
 j=save(p)
 assert j['intro']=='7' and j['book']['results']['unit_1']['firstText']=='12/2'
 c.close()
 return j
def both(j):
 deploy(args.old)
 c=b.new_context(accept_downloads=True,viewport={'width':1366,'height':800})
 old=tab(c,'home',args.old)
 answer(old,'6')
 go(old,'intro/6');match(old,L,'6')
 other=tab(c,'intro/6',args.old)
 raw=value(old,K)
 p,identity=switch(c,old,'6')
 assert raw==value(p,K)
 original=save(p)
 assert original['intro']=='6' and original['book']['results']['unit_1']['answer']=='6'
 reset(p);stale(old,identity,p,'7')
 assert value(p,I)=='0'
 upgraded_f5(other,None)
 p.click('#undo53')
 expect(p.locator('#resetMsg53')).to_contain_text('Сброс отменён')
 assert save(p)==original
 print('F5 второй вкладки 5.2.1 после сброса · пусто. Отмена · восстановлена вся выгрузка с 00.6 и ответом 6.')
 reset(p);stale(old,identity,p,'4')
 p.reload()
 text=pin(p,None)
 empty=save(p)
 assert empty['intro'] is None and not empty['book']['results']
 print('Сброс, F5, главная ·',text,'· JSON null')
 send(p,j);stale(old,identity,p,'2')
 p.reload()
 text=pin(p,'7')
 assert save(p)==j
 upgraded_f5(old,'7')
 assert save(old)==j
 print('Импорт v4 из 5.3.0, F5 в обеих вкладках ·',text,'· вся выгрузка совпала, ответ 12/2.')
 c.close()
def from_prior():
 deploy(args.prior)
 c=b.new_context(accept_downloads=True)
 old=tab(c,'home',args.prior)
 answer(old,'6')
 go(old,'intro/8');match(old,L,'8')
 original=save(old);go(old,'intro/8')
 raw=value(old,K)
 p,identity=switch(c,old,'8')
 assert value(p,K)==raw
 old.locator('.side52 a[href="#intro/5"]').click();match(p,L,'5')
 assert old.evaluate('d=>document===d',identity)
 p.reload()
 assert pin(p,'8') and save(p)==original
 print('Обновление с 5.3.0 · сохранены 00.8 и все данные. Старая запись 00.5 не подхвачена.')
 c.close()
def edge():
 deploy(current)
 for initial in (None,'9','7.0','-1',''):
  c=b.new_context(service_workers='block')
  p=c.new_page();p.goto(url.rsplit('/',1)[0]+'/release.json')
  if initial is not None:p.evaluate('([k,v])=>localStorage.setItem(k,v)',[L,initial])
  p.goto(url+'#home');pin(p,None)
  p.evaluate("k=>localStorage.setItem(k,'7')",L)
  p.reload();pin(p,None)
  assert save(p)['intro'] is None
  c.close()
 print('Пять начальных состояний · пустая позиция, поздняя запись 7 игнорируется.')
 c=b.new_context(service_workers='block')
 p=c.new_page()
 p.goto(url.rsplit('/',1)[0]+'/release.json')
 p.evaluate("k=>localStorage.setItem(k,'6')",L)
 p.add_init_script("""const set=Storage.prototype.setItem
 Storage.prototype.setItem=function(k,v){
  if(k==='baza100.intro53.position'&&!sessionStorage.once){set.call(sessionStorage,'once','1');throw Error('отказ записи')}
  return set.call(this,k,v)
 }""")
 p.goto(url+'#home')
 expect(p.locator('#warning')).to_contain_text('перенести закладку')
 assert value(p,I) is None and value(p,L)=='6'
 p.reload();pin(p,'6')
 print('Отказ записи при миграции · предупреждение, исходная 00.6 цела, повторный вход восстановил 00.6.')
 c.close()
with TemporaryDirectory() as t, sync_playwright() as w:
 web=Path(t)
 b=w.chromium.launch(executable_path=args.chromium,args=['--no-sandbox'])
 expect.set_options(timeout=18000)
 print('Chromium',b.version,'· 5.4.0',digest(current))
 with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=t)) as server:
  url='http://127.0.0.1:%d/index.html'%server.server_port
  th=Thread(target=server.serve_forever,daemon=True);th.start()
  try:
   both(prepared());from_prior();edge()
  finally:
   server.shutdown();th.join();b.close()
 assert not errors,errors
 print('MAT-R2-01 · все проверки пройдены.')
