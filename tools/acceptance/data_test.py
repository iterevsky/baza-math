"""Только локальный сервер и пустые профили Chromium. Папки родные или из поставки."""
import time, sys, os, tempfile, pathlib, json, copy, shutil, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
def note(x):print('✓',x,flush=True)
root=Path(sys.argv[1]).resolve()
base=Path(sys.argv[2]).resolve()
K='baza100.book3';E='baza100.v3.exam';L='baza100.v1';I='baza100.intro53.position'; A='baza100.astra-'
R,D,S=[A+x+'.v1' for x in ('reviews','draft','seen')]
U='read/unit/2/1'
errors=[]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def load(p,route):
 p.goto(url+'#'+route,wait_until='load')
 p.wait_for_function("r=>document.body.dataset.view===r",arg=route.split('/')[0],timeout=18000)
 p.wait_for_timeout(85)
def saved(p):return p.evaluate('k=>JSON.parse(localStorage.getItem(k))',K)
def storage(p):return p.evaluate('()=>({...localStorage})')
def settle(p):p.wait_for_function('()=> typeof queued53==="undefined"||!queued53');p.wait_for_timeout(55)
def answer(p,s,press=True):
 p.fill('#answer',s)
 if press:p.press('#answer','Enter')
 settle(p)
def tab(c,route='home'):
 p=c.new_page();p.set_default_timeout(18000);p.on('pageerror',lambda e:errors.append(str(e)))
 load(p,route);return p
def profile():
 return b.new_context(accept_downloads=True,service_workers='block')
def download(p,sel='#backup'):
 with p.expect_download() as d:p.click(sel)
 return json.loads(d.value.path().read_text())
def upload(p,j):
 p.locator('#file').set_input_files({'name':'journal.json','mimeType':'application/json','buffer':(j if type(j)==str else json.dumps(j,ensure_ascii=False)).encode()})
 p.wait_for_timeout(170)
def select(p,n):
 p.select_option('#scope53',n);expect(p.locator('#approval53')).to_be_visible()
 assert p.is_disabled('#erase53')
 p.check('#agree53');assert p.is_enabled('#erase53')
def reset(p,n):
 load(p,'reset');select(p,n);p.click('#erase53');p.wait_for_selector('#undo53')
def checkeq(a,b):
 x,y=copy.deepcopy(a),copy.deepcopy(b)
 for i in (x,y):
  if i.get(K):
   d=json.loads(i[K]);d.pop('change53',None);d.pop('examEpoch53',None);i[K]=d
 assert x==y,(str(x)[:280],str(y)[:280])
def send(p,j):
 upload(p,j);p.click('#confirm');expect(p.locator('#dialog')).to_be_hidden();settle(p)
def test():
 c=profile();a=tab(c,U)
 answer(a,'6');d=tab(c,'read/eq/2/1');answer(d,'6');answer(a,'8');a.reload();settle(a)
 x=saved(a)['results'];assert x['unit_1']['answer']=='8' and x['unit_1']['firstText']=='6' and x['unit_1']['first'] and x['eq_1']['answer']=='6' and not x['unit_1']['correct']
 note('MAT-02. §1 → 6, другая вкладка §2 → 6, первая §1 → 8, F5. Обе работы и первая попытка на месте.')
 d.close();d=tab(c,U)
 a.locator('#note').evaluate("e=>e.parentNode.parentNode.open=true")
 a.fill('#note','самостоятельное наблюдение');settle(a)
 answer(d,'12/2');a.click('#theme');settle(a)
 x=saved(a);assert x['notes']['unit']=='самостоятельное наблюдение' and x['results']['unit_1']['answer']=='12/2' and x['theme']=='dark'
 note('Независимые поля одного параграфа и тема сохранены.')
 a.reload();settle(a);answer(d,'11',False);answer(a,'17',False)
 expect(a.locator('#compare53')).to_be_visible()
 assert saved(a)['results']['unit_1']['answer']=='11'
 a.press('#answer','Enter');expect(a.locator('#dialog')).to_be_visible()
 a.click('#close');a.reload();a.click('#compare53')
 body=a.locator('#inside').inner_text();assert 'Ответ 11' in body and 'Ответ 17' in body,body
 f=download(a,'#draftFile53');assert f['drafts'][0]['rows'][0]['value']['answer']=='17'
 a.locator('#inside summary').click();a.click('#discard53');a.wait_for_selector('#answer')
 assert a.input_value('#answer')=='11' and a.is_hidden('#rescue53')
 note('Один ID. Черновик 17 пережил F5, сравнение, выгрузку и явный отказ. В журнале остался 11.')
 d.close();answer(a,'9');a.click('#hintbtn');settle(a);answer(a,'6')
 a.click('[data-mode="screen"]');a.fill('#draft','12 разделить на 2');a.click('#sketch summary')
 a.locator('#pad').click(position={'x':7,'y':8});settle(a)
 load(a,'intro/8');assert storage(a)[I]=='8'
 form=dict(schema='baza100.form.v1',id='TEST-01',title='Проба',duration=235,taskSource=dict(title='Выдуманная работа',kind='original',url='',criteriaVersion='1'),tasks=[dict(n=n+1,max=m,statement='Вопрос',criterionId='Проверка',criteria='Критерий') for n,m in enumerate([1]*12+[2,3,2,2,3,4,4])])
 extra={E:{'exam':{},'notes':{'unit':'старое'},'checks':{},'settings':{'a':1}},L:{'done':{'01':True},'exam':{},'practice':{},'notes':{}},R:{'finished':[dict(formId='TEST-01',attemptId='a'*64,completedAt='2026-12-18T10:00:00Z',gradeStatus='agreed',strictScore=26)]},S:['TEST-01'],D:dict(form=form,answers=['7']+['']*18,started=1700000000000,attachments=[13],revision='x',wasSeen=True)}
 a.evaluate("o=>{for(let [k,v] of Object.entries(o))localStorage.setItem(k,JSON.stringify(v));localStorage.setItem('baza100.neighbour','сохранить');localStorage.setItem('baza100.astra-wrong.v1','сосед')}",extra)
 a.evaluate("""k=>{let p=JSON.parse(localStorage[k]);p.notes['05']='другое';p.pages['14']={done:true,due:1800000000000};p.pages['05']={seen:true};p.order521=true;p.gates={gate0entry:1,gate10exit:0};p.chapterWork={new0:{work:'запись A'},new10:{work:'запись Б'}};p.shelf=[{id:'unit',index:1,question:'предыдущее условие',data:{text:'архив Б'}},{id:'lim',index:2,question:'второе',data:{}}];localStorage.setItem(k,JSON.stringify(p))}""",K)
 a.reload();settle(a);load(a,'journal/backup')
 export=download(a);assert export['version']==4 and export['intro']=='8' and export['archive']==extra[E] and export['legacy']==extra[L],str(export)[:350]
 assert export['astra']==dict(reviews=extra[R],draft=extra[D],seen=extra[S])
 assert export['book']['results']['unit_1']['ink'] and export['book']['results']['unit_1']['help'] and export['book']['results']['unit_1']['text']=='12 разделить на 2' and export['book']['last']=='read/unit/2/1'
 assert 'сосед' not in json.dumps(export,ensure_ascii=False)
 note('MAT-05. Скачан настоящий JSON с попыткой, рисунком, помощью, настройками, двумя закладками, двумя архивами и тремя дополнительными ключами.')
 c2=profile();p=tab(c2,'journal')
 send(p,export)
 re=download(p);assert export==re
 load(p,U);assert p.input_value('#draft')=='12 разделить на 2' and p.input_value('#answer')=='6'
 load(p,'journal')
 note('Чистый профиль. Повторная выгрузка после импорта тождественна, задача возобновилась с черновиком.')
 orig=storage(p);upload(p,export);p.click('#close');assert orig==storage(p)
 for malformed in ['{broken',dict(export,project='other'),dict(export,intro='9'),dict(export,book={}),dict(export,astra={'draft':None}),dict(version=3,archive={'exam':{'m01':[]}},book=export['book']),dict(version=3,book=export['book'],archive={},constructor={}),{k:v for k,v in export.items() if k!='checksum'},*[dict(version=3,archive={},book=dict(export['book'],**bad)) for bad in [dict(last='read/unit/2/777'),dict(pages={'unknown':{}}),dict(results={'unknown_1':{}})]]]:
  upload(p,malformed);assert p.is_hidden('#dialog') and orig==storage(p)
 note('Отмена и одиннадцать повреждённых/посторонних копий не затронули данные.')
 load(a,'reset');select(a,'all');a.select_option('#scope53','0');assert a.is_disabled('#erase53') and not a.is_checked('#agree53')
 a.locator('#root a[href="#journal"]').click();settle(a)
 before=storage(a);load(a,'reset');select(a,'0');a.click('#erase53');a.wait_for_selector('#undo53')
 u=saved(a);assert not u['results'] and 'unit' not in u['notes'] and u['notes']['05']=='другое' and '14' not in u['pages'] and '05' in u['pages'] and list(u['gates'])==['gate10exit'] and list(u['chapterWork'])==['new10'] and len(u['shelf'])==1 and not u['last']
 assert all(storage(a).get(k)==v for k,v in before.items() if k!=K)
 a.click('#undo53');expect(a.locator('#undo53')).to_have_count(0);checkeq(before,storage(a))
 note('MAT-03. Подтверждение снято при смене главы. Сброс главы 1 оставил главу 11, архивы, 00.8 и чужие ключи. Отмена восстановила состояние.')
 d=tab(c,U);other=tab(c,'intro/8');before=storage(a);reset(a,'all')
 resetstate=storage(a);assert all(k not in resetstate for k in (E,L,R,S,D)) and resetstate[I]=='0'
 u=saved(a);assert not u['results'] and not u['notes'] and u['mode']=='screen' and u['theme']=='dark' and u['order521']
 assert resetstate['baza100.neighbour']=='сохранить' and resetstate['baza100.astra-wrong.v1']=='сосед'
 answer(d,'13',False);load(other,'intro/1');assert storage(a)==resetstate
 d.reload();d.click('#compare53');assert 'Ответ 13' in d.locator('#inside').inner_text()
 assert not saved(a)['results'] and storage(a)==resetstate
 other.reload();settle(other);assert storage(a)==resetstate
 d.close();other.close()
 a.reload();assert not saved(a)['results'] and storage(a)[I]=='0'
 load(a,'archive/coverage');a.frame_locator('#archive').locator('#main').wait_for();a.wait_for_timeout(300);assert json.loads(storage(a).get(E,'{}')).get('notes',{})=={}
 note('Весь курс. Старая вкладка не вернула попытку и закладку. Вход в архив не воскресил v1. Настройки и соседние курсы остались.')
 load(a,'journal');send(a,export)
 d=tab(c,U);load(a,'journal');settle(a);send(a,export)
 answer(d,'14',False);assert saved(a)['results']['unit_1']['answer']=='6' and d.is_visible('#compare53')
 d.close()
 load(a,'reset');select(a,'all');a.evaluate('k=>localStorage.setItem(k,"2")',I);current=storage(a);a.click('#erase53');a.wait_for_timeout(100)
 assert current==storage(a) and 'изменились' in a.inner_text('#resetMsg53')
 load(a,'journal');upload(a,export);a.evaluate('k=>localStorage.setItem(k,"5")',I);current=storage(a);a.click('#confirm');a.wait_for_timeout(100)
 assert current==storage(a) and 'изменились' in a.inner_text('#loadMsg53');a.click('#close')
 note('Устаревшая вкладка после повторного импорта, запоздалое подтверждение импорта и сброса заблокированы.')
 a.evaluate("""k=>{let raw=Storage.prototype.setItem;window.put=raw;Storage.prototype.setItem=function(x,v){if(x===k)throw Error('Сбой');return raw.call(this,x,v)}}""",K)
 current=storage(a);load(a,'reset');select(a,'all');a.click('#erase53');a.wait_for_timeout(100)
 assert current==storage(a) and 'отклонил' in a.inner_text('#resetMsg53')
 load(a,'journal');upload(a,export);a.click('#confirm');a.wait_for_timeout(100)
 assert current==storage(a) and 'отклонил' in a.inner_text('#loadMsg53')
 a.click('#close');a.evaluate('()=>{Storage.prototype.setItem=window.put}')
 note('Отказ записи последнего ключа при полном сбросе и импорте. Все затронутые ключи возвращены побайтно.')
 load(a,'journal');send(a,{'version':1,'state':extra[L]});assert saved(a)['notes']['unit']=='самостоятельное наблюдение'
 send(a,{'version':3,'book':export['book'],'archive':extra[E]});assert storage(a)[I]=='5' and json.loads(storage(a)[D])==extra[D]
 note('Старые копии v1 и v3 загружаются без потери отсутствующих в них областей.')
 c.close();c2.close()
def mark_release(path, stamp):
 # HTTP-сервер сравнивает время с точностью до секунды. При распаковке
 # двух ZIP оно может совпасть. Задаём время выкладки только тестовой копии.
 for name in ('index.html','sw.js','manifest.webmanifest','release.json'):
  os.utime(path/name,(stamp,stamp))
def migrate():
 c=b.new_context();a=tab(c,'home')
 a.wait_for_function('navigator.serviceWorker.controller !== null',timeout=30000);load(a,U);answer(a,'6');load(a,'intro/6')
 load(a,'journal');j=download(a)
 version=json.loads((base/'release.json').read_text())['version']
 assert version in ('5.2.1','5.3.1','5.4.1','5.5.0','5.5.1')
 assert j['version']==(3 if version=='5.2.1' else 4)
 note('Предыдущая '+version+' создала журнал v'+str(j['version']))
 shutil.copytree(root,site,dirs_exist_ok=True)
 mark_release(site,int(time.time()))
 a.evaluate("()=>{window.refreshed=false;navigator.serviceWorker.addEventListener('controllerchange',()=>window.refreshed=true)}")
 a.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)')
 a.wait_for_function("async()=> (await caches.keys()).some(x=>x.includes('5.5.2-'))",timeout=18000)
 a.wait_for_function('window.refreshed',timeout=45000);a.reload();print('Версия на странице',a.locator('footer').last.inner_text(),flush=True);a.wait_for_function("document.querySelector('body > footer').textContent.includes('5.5.2')")
 assert saved(a)['results']['unit_1']['answer']=='6' and storage(a)[I]=='6'
 c.set_offline(True);a.reload();load(a,'intro/8');load(a,U);answer(a,'8');a.reload();assert a.input_value('#answer')=='8'
 note('Обновление PWA на одном адресе, переход '+version+' → 5.5.2 и офлайн с F5 и новой записью. '+str(a.evaluate('caches.keys()')))
 c.close()
 c=profile();p=tab(c,'journal');send(p,j);assert saved(p)['results']['unit_1']['firstText']=='6'
 note('Импорт файла, созданного браузером в '+version+', на чистое устройство 5.5.2.')
 c.close()
with tempfile.TemporaryDirectory() as t,sync_playwright() as pw:
 site=Path(t)/'site';shutil.copytree(base,site,ignore=shutil.ignore_patterns('.git'))
 mark_release(site,int(time.time())-120)
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=t))
 th=threading.Thread(target=server.serve_forever,daemon=True);th.start()
 url='http://127.0.0.1:%d/site/'%server.server_port
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 print('Chromium',b.version,flush=True)
 try:
  migrate()
  test()
 finally:
  b.close();server.shutdown()
  print('Ошибки страницы',errors,flush=True)
 assert not errors
