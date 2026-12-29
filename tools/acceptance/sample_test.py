"""Сверка решений. Запускать только по адресу собственной локальной копии."""
from playwright.sync_api import sync_playwright
import os,shutil,sys
from pathlib import Path
from urllib.parse import urlsplit

url=sys.argv[1]
assert urlsplit(url).hostname in ('localhost','127.0.0.1','::1') or url.startswith('file:')
def show(t):print(t,flush=True)
errors=[]
with sync_playwright() as p:
 exe=os.getenv('CHROMIUM') or ('/tmp/chromium' if Path('/tmp/chromium').is_file() else shutil.which('chromium'))
 b=p.chromium.launch(executable_path=exe,args=['--no-sandbox'])
 show('Chromium '+b.version)
 def fresh(width=390):
  pg=b.new_page(viewport={'width':width,'height':900},service_workers='block')
  pg.set_default_timeout(20000)
  pg.on('pageerror',lambda e:errors.append(str(e)))
  pg.goto(url+'#read/unit/2/1',wait_until='domcontentloaded')
  pg.locator('#answer').wait_for()
  return pg
 def state(pg,q=1):
  pg.wait_for_function("!sessionStorage.getItem('baza100.book3.waiting')")
  return pg.evaluate("q=>JSON.parse(localStorage['baza100.book3']).results['unit_'+q]||{}",q)
 def hidden(pg):
  assert not pg.locator('#sample').is_visible(),'Решение открывается без попытки'
  assert not pg.locator('#sheetAnswer').is_visible()
  assert pg.locator('#beforeSample53').is_visible()
  assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
 def number(pg,x):
  pg.locator('#answer').fill(x)
  pg.locator('#answer').press('Enter')
 pg=fresh(320)
 hidden(pg)
 for x in ['','   ','2/0']:
  number(pg,x);hidden(pg)
  assert 'first' not in state(pg)
 for x in ['7','12/2']:
  pg.locator('#answer').fill(x);hidden(pg)
 pg.locator('#answer').fill('')
 pg.emulate_media(media='print')
 assert 'Ответ: 6' not in pg.locator('body').inner_text()
 pg.emulate_media(media='screen')
 pg.locator('#helpSample53').press('Enter')
 assert 'Ответ: 6' in pg.locator('body').inner_text()
 assert not pg.locator('#yes').is_visible()
 a=state(pg)
 assert a['sample53']=='help' and a['help'] and a['exposed'] and 'first' not in a and not a.get('correct')
 pg.reload(wait_until='domcontentloaded')
 pg.locator('#supported').click()
 a=state(pg)
 assert a['self'] and a['assisted'] and not a['solo']
 show('§1, задача 1 · пусто, пробелы, 2/0, черновик, стили печати без ответа, запрос разбора, F5, только с помощью')
 pg.close()
 pg=fresh(1440)
 pg.locator('[data-mode="screen"]').click()
 pg.locator('#draft').fill('Шесть промежутков')
 pg.locator('#ownSample53').click()
 a=state(pg)
 assert a['sample53']=='own' and a['views']==1 and 'first' not in a
 pg.locator('#draft').fill('После сверки дописано')
 pg.reload(wait_until='domcontentloaded')
 pg.locator('#yes').click()
 a=state(pg)
 assert a['initialWork']=='Шесть промежутков' and not a['solo'] and a['self'] and a['correct'] and not a['assisted'],a
 show('Собственная попытка · исходная запись до просмотра сохранена, самосверка отделена от проверки числа')
 pg.close()
 pg=fresh()
 number(pg,'7')
 assert 'отметок' in pg.locator('#feedback').inner_text()
 assert pg.locator('#sample').is_visible() and not pg.locator('#beforeSample53').count()
 number(pg,'12/2')
 a=state(pg)
 assert a['firstText']=='7' and a['first']==False and a['correct'] and not a['self'] and not a['assisted']
 pg.locator('#sample summary').click()
 assert not pg.locator('#yes').is_visible() and pg.locator('#sheetAnswer').is_visible()
 show('Проверка числа · ошибка 7, исправление 12/2 без помощи, разбор и доступ к кнопке печати после проверки')
 pg.evaluate("location.hash='read/unit/2/0'")
 pg.locator('#beforeSample53').wait_for()
 hidden(pg)
 pg.locator('#ownSample53').click()
 pg.locator('#no').click()
 assert state(pg,0)['first']==False and not state(pg,0)['correct']
 pg.evaluate("location.hash='read/unit/2/5'")
 pg.locator('#beforeSample53').wait_for()
 hidden(pg)
 pg.locator('#ownSample53').click()
 assert not pg.locator('#yes').is_visible()
 pg.locator('#whyShow').click()
 pg.locator('#yes').click()
 assert state(pg,5)['self'] and not state(pg,5)['solo']
 show('Устная задача и смена условия · сначала попытка, у смены условия сохранён отдельный контрольный вопрос')
 pg.close()
 pg=fresh()
 number(pg,'6')
 a=state(pg)
 assert a['first'] and a['solo'] and not a['assisted'] and not a['self'] and a['checked']=='6'
 pg.evaluate("""()=>{const k='baza100.book3',p=JSON.parse(localStorage.getItem(k));p.pages.unit={due:Date.now()-1000,round:0};localStorage.setItem(k,JSON.stringify(p))}""")
 pg.goto(url+'#read/unit/4/6')
 pg.reload(wait_until='domcontentloaded')
 pg.locator('#beforeSample53').wait_for()
 hidden(pg)
 pg.locator('#helpSample53').click()
 pg.locator('#supported').click()
 assert state(pg,6)['assisted']
 assert not pg.evaluate("JSON.parse(localStorage['baza100.book3']).pages.unit.confirmed")
 show('Первый верный ответ 6 сохранён как число. Отложенная задача после разбора не подтверждает самостоятельное владение.')
 assert not errors,errors
 b.close()
