"""Открыть книгу из распакованного архива в новом Chromium. Никаких данных из текущего браузера."""
import argparse,json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser()
parser.add_argument('folder',nargs='?',default='.',help='Каталог, в котором находится index.html')
parser.add_argument('--base',action='store_true',help='Контроль исходной книги 5.2.1')
args=parser.parse_args()
page_file=(Path(args.folder)/'index.html').resolve()
doc=page_file.read_text(encoding='utf-8')
data=json.JSONDecoder().raw_decode(doc.split('const BOOK=',1)[1])[0]
lessons={l['num']:l for l in data.values()}
prefaces={} if args.base else json.JSONDecoder().raw_decode(doc.split('const numbersBeforeRule53=',1)[1])[0]
errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':390,'height':844})
 page.set_default_timeout(20000)
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(page_file.as_uri()+'#home')
 print('Chromium',b.version,flush=True)
 def open_route(h,selector):
  page.evaluate('(h)=>{location.hash=h}',h)
  page.locator(selector).first.wait_for(state='visible')
 open_route('tables/count','.abacus5')
 for expected in [[0,9,8],[0,9,12],[0,10,2],[1,0,2]]:
  assert page.locator('.abacus5 b').all_text_contents()==list(map(str,expected))
  page.locator('[data-next]').click()
 print('Доска 98 + 4 → 102. Проверены обе перегруппировки.',flush=True)
 open_route('tables/times','[data-factors]')
 assert page.locator('[data-factors]').count()==100
 assert page.locator('[data-factors]').evaluate_all('els=>els.every(e=>{const [a,b]=e.dataset.factors.split(",");e.click();return a*b===+e.textContent&&document.querySelectorAll(".array5 i").length===a*b})')
 page.locator('[data-factors="3,7"]').click()
 page.locator('[data-turn]').click()
 assert '7 × 3 = 21' in page.locator('.product5').inner_text()
 page.locator('[data-more]').click()
 assert '8 × 3 = 24' in page.locator('.product5').inner_text()
 print('Таблица умножения, 100 произведений и 100 сеток. 3 × 7 → 7 × 3 → 8 × 3.',flush=True)
 open_route('tables/square','.squares5')
 assert page.locator('.squares5 button').count()==31
 assert page.locator('.squares5 button').evaluate_all('els=>els.every((e,i)=>{e.click();return +e.querySelector("b").innerText===i&&+e.querySelector("span").innerText===i*i&&document.querySelector(".bound5").innerText.includes("√"+i*i+" = "+i+".")})')
 for k,w in [('40','36 < 40 < 49'),('899','841 < 899 < 900'),('-1','Введи'),('901','Введи'),('','Введи'),('1.5','Введи')]:
  page.locator('.fig5 input[type=number]').first.fill(k)
  assert w in page.locator('.bound5').inner_text(),(k,page.locator('.bound5').inner_text())
 print('Квадраты и корни, все пары 0–30. Проверены 40, 899, −1, 901, пустое и дробное поле.',flush=True)
 open_route('read/unit/2/1','#answer')
 page.locator('#answer').fill('7')
 page.locator('#answer').press('Enter')
 page.wait_for_function("document.querySelector('#feedback').innerText.includes('отметок')")
 print('§1, №1, ответ 7 →',page.locator('#feedback').inner_text(),flush=True)
 page.locator('#answer').fill('12/2')
 page.locator('#answer').press('Enter')
 page.wait_for_function("document.querySelector('#feedback').innerText.includes('Число верно')")
 print('§1, №1, ответ 12/2 →',page.locator('#feedback').inner_text(),flush=True)
 loaded=[]
 for n in sorted(lessons):
  l=lessons[n]
  page.evaluate('(h)=>{location.hash=h}',f'read/{l["id"]}/0/0')
  page.wait_for_function("h=>document.querySelector('#start5>h2')?.textContent===h",arg=l['ed']['heading'],polling=10)
  row=page.evaluate('''()=>({first:document.querySelector("#start5>p").textContent, visible:document.querySelector("#start5>p").offsetHeight>0, width:document.documentElement.scrollWidth,position:document.querySelector("#start5").compareDocumentPosition(document.querySelector("#explain"))&4})''')
  assert row['first']==prefaces.get(str(n),l['ed']['text'][0]),(n,row)
  assert row['visible'] and row['position'],(n,row)
  if n in (45,65,148,169,172):
   print(f'§{n} →',row['first'],flush=True)
  if str(n) in prefaces:
   assert row['width']<=390,(n,row)
  loaded.append(n)
 assert loaded==list(range(1,179))
 assert not errors,errors
 print(f'{len(loaded)} вводных объяснений перед примером. Первых численных абзацев по дополнению {len(prefaces)}. Исключений в браузере {len(errors)}.',flush=True)
 b.close()
