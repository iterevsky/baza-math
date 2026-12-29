"""Проверка изолированного профиля. Аргумент — адрес локальной копии с завершающим / либо file:///…/index.html ."""
import json, os, sys, shutil
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright

url=sys.argv[1]
assert urlsplit(url).hostname in ('localhost','127.0.0.1','::1') or url.startswith('file:'), 'Проверяйте локальную копию'
key='baza100.book3'
def read(page):
 page.wait_for_function("key=>!sessionStorage.getItem(key+'.waiting')",arg=key)
 return page.evaluate('key=>JSON.parse(localStorage.getItem(key))',key)
def visit(page,lesson,number,stage=0):
 page.evaluate('route=>location.hash=route',f'read/{lesson}/{stage}/0')
 page.locator(f'[data-paragraph="{number}"] '+('#full' if not stage else '#answer')).wait_for()
def load(page,book=None):
 page.goto(url+'#home',wait_until='domcontentloaded')
 if book is not None:
  page.evaluate('([k,p])=>localStorage.setItem(k,JSON.stringify(p))',[key,book])
  page.reload(wait_until='domcontentloaded')
def no_leak(page,words):
 text=page.locator('body').inner_text()
 for word in words: assert word not in text,('Ранний ответ',word)
 assert not page.locator('#idea').is_visible(), 'До прогноза виден вывод'
def check_prompt(page,button,words):
 page.locator(button).click()
 text=page.locator('#prompt').input_value()
 for word in words: assert word not in text,('Ответ в запросе ИИ',word)
 assert 'Базыч' in text and 'без ответа' in text
 page.locator('#close').click()
def show(msg): print(msg,flush=True)
errors=[]; remote=[]
with sync_playwright() as p:
 exe=os.getenv('CHROMIUM') or ('/tmp/chromium' if Path('/tmp/chromium').is_file() else shutil.which('chromium'))
 browser=p.chromium.launch(executable_path=exe,args=['--no-sandbox'])
 show('Chromium '+browser.version)
 def fresh(width=1440):
  ctx=browser.new_context(service_workers='block',viewport={'width':width,'height':900})
  if not url.startswith('file:'): ctx.grant_permissions(['clipboard-read','clipboard-write'])
  page=ctx.new_page()
  page.set_default_timeout(20000)
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('request',lambda r:remote.append(r.url) if urlsplit(r.url).hostname not in [None,urlsplit(url).hostname] else None)
  return page
 page=fresh()
 load(page)
 visit(page,'unit',1)
 unit=['Понадобились три шага','3 длинные мерки','6 м = 3 × 2 м']
 eq=['12 − 5 = 7','8 + 4 = 7 + 5']
 assert page.locator('.pause').is_visible()
 no_leak(page,unit)
 page.emulate_media(media='print');no_leak(page,unit);page.emulate_media(media='screen')
 check_prompt(page,'#ask',unit)
 check_prompt(page,'[data-step="1"]',unit)
 page.locator('#guided').click()
 for _ in range(2): page.locator('#after').click()
 assert page.locator('#after').is_disabled() and page.locator('.pause').is_visible()
 no_leak(page,unit)
 check_prompt(page,'#askStep',unit)
 page.locator('#full').click()
 no_leak(page,unit)
 page.locator('[data-guess="0"]').press('Enter')
 assert 'Пока неверно' in page.locator('.guess-feedback').inner_text()
 assert unit[0] in page.locator('body').inner_text()
 page.locator('[data-guess="1"]').click()
 page.reload(wait_until='domcontentloaded')
 page.locator('#work5').wait_for()
 assert read(page)['pages']['unit']['forecast']=={'first':0,'last':1}
 assert 'Первая попытка' in page.locator('.guess-feedback').inner_text()
 assert not read(page)['results']
 show('§1 · Целиком, печать, запрос ИИ, По шагам, ошибка, верный повтор, F5 без ложной оценки')
 assert not page.locator('#solve5').is_visible()
 page.locator('#stuck5').click()
 page.locator('#solve5 summary').click()
 assert page.locator('[data-grade=solo]').is_disabled()
 page.locator('[data-grade=retry]').click()
 page.locator('#reset5').click()
 page.locator('#attempt5').click();page.locator('#solve5 summary').click()
 assert page.locator('[data-grade=solo]').is_disabled()
 assert read(page)['pages']['unit']['transfer5']['first']=='retry'
 page.locator('[data-grade=help]').click()
 show('Новая задача · до попытки разбор закрыт, при затруднении и после повтора самостоятельный статус исключён')
 page.set_viewport_size({'width':320,'height':844})
 page.evaluate("location.hash='map'")
 page.locator('#search').fill('12 − 5 = 7')
 assert eq[0] not in page.locator('#list').inner_text()
 page.locator('#search').fill('§2')
 page.locator('#search').press('Enter')
 page.locator('[data-paragraph="2"] #full').wait_for()
 assert '#ref/eq/' in page.url and read(page)['last'].startswith('read/unit/')
 no_leak(page,eq)
 show('Поиск и чтение для справки · без раннего ответа и потери исходной закладки')
 visit(page,'eq',2)
 page.wait_for_function("!document.querySelector('.return5')")
 no_leak(page,eq)
 check_prompt(page,'#ask',eq)
 assert page.evaluate('document.documentElement.scrollWidth')<=320
 page.locator('#guided').click();page.locator('#after').click()
 assert page.locator('#after').is_disabled()
 no_leak(page,eq)
 page.emulate_media(media='print');no_leak(page,eq);page.emulate_media(media='screen')
 page.locator('[data-paper]').click()
 assert 'Для сверки' in page.locator('.guess-feedback').inner_text()
 page.locator('#after').click()
 assert eq[0] in page.locator('body').inner_text()
 page.locator('#full').click()
 page.locator('#attempt5').click();page.locator('#solve5 summary').click();page.locator('[data-grade=solo]').click()
 assert read(page)['pages']['eq']['transfer5']['first']=='solo'
 assert read(page)['pages']['eq']['forecast']['first']==-1
 show('§2 · 320 px, бумажная попытка и самосверка, отдельная самооценка новой задачи')
 page.set_viewport_size({'width':390,'height':844})
 visit(page,'gauss',159)
 page.locator('details:has(#note) summary').click()
 page.locator('#note').fill('Секретная запись')
 assert page.locator('.pause').is_visible() and not page.locator('ol.steps li:visible').count()
 page.locator('#ask').click()
 page.locator('#doubt').fill('Почему можно вычитать строки?')
 page.locator('#request').select_option('11')
 text=page.locator('#prompt').input_value()
 assert 'Секретная запись' not in text and 'Базыч' in text and 'Уровень' in text and '§ 159' in text and 'Опора' in text
 assert 'Покажи полное решение' not in text and 'Почему можно' in text and 'новую задачу' in text
 page.locator('#mentor').select_option('check')
 assert 'Базье' in page.locator('#prompt').input_value()
 if not url.startswith('file:'):
  page.locator('#copy').click()
  page.wait_for_function("document.querySelector('#copied').innerText.includes('Скопировано')")
  assert page.evaluate('navigator.clipboard.readText()')==page.locator('#prompt').input_value()
 page.locator('#close').click()
 page.locator('[data-guess="0"]').click()
 page.locator('#ai5').click()
 assert 'Базье' in page.locator('#prompt').input_value()
 page.locator('#helped5').click()
 page.locator('#attempt5').click();page.locator('#solve5 summary').click()
 assert page.locator('[data-grade=solo]').is_disabled()
 assert read(page)['pages']['gauss']['transfer5']['ai']
 show('§159 · Базыч и Базье, контекст, вопрос, приватность, отметка помощи ИИ'+(' и буфер обмена' if not url.startswith('file:') else ''))
 legacy=read(page)
 legacy.update(entire=False,pages={'unit':{'seen':True,'page':3},'eq':{'seen':True,'pin5':'work5'}})
 page.context.close()
 page=fresh(768)
 load(page,legacy)
 visit(page,'unit',1)
 no_leak(page,unit)
 assert 'сохранённому шагу 3' in page.locator('#after').inner_text()
 page.locator('[data-guess="1"]').click();page.locator('#after').click()
 assert unit[0] in page.locator('body').inner_text()
 visit(page,'eq',2)
 page.locator('#toWork5').wait_for()
 no_leak(page,eq)
 page.locator('[data-paper]').click()
 page.locator('#toWork5').click()
 page.wait_for_function("document.querySelector('#work5').getBoundingClientRect().top < innerHeight")
 show('Закладки прежнего формата · шаг 3 и самостоятельная задача')
 page.context.close()
 if '--quick' not in sys.argv:
  page=fresh(390);load(page)
  raw=page.evaluate("""()=>[...document.scripts].map(el=>el.textContent).find(s=>s.includes('const BOOK=')).split('const BOOK=')[1]""")
  lessons=json.JSONDecoder().raw_decode(raw)[0]
  assert len(lessons)==178
  verified={4:'20',9:'Длина границы',33:'Раньше чем за 4 ч',53:'Нет',59:'2 к 3',61:'4 см',68:'−4',82:'5',120:'150',124:'3ᵗ',158:'Против v',161:'Один'}
  for id,l in lessons.items():
   n=l['num']; visit(page,id,n)
   state=page.evaluate('''()=>{const root=document.querySelector('#allSteps'),pause=root.querySelector('.pause'),steps=[...root.querySelectorAll('ol.steps > li')],before=steps.filter(el=>el.offsetHeight>0)
    if(!pause?.offsetHeight||document.querySelector('#idea').offsetHeight||!steps.slice(before.length).every(el=>el.offsetHeight===0))return 'Открыт ответ или потерян прогноз'
    if(before.length&&!before.at(-1).contains(pause))return 'Шаги видны ниже прогноза'
    if(!before.length&&root.firstElementChild!==pause)return 'Пауза пропущена'
    pause.querySelector('[data-guess]').click()
    if(!document.querySelector('#idea').offsetHeight||!steps.every(el=>el.offsetHeight>0)||!pause.querySelector('.guess-feedback').innerText.trim())return 'Не открылся разбор'
    return steps.length}''')
   assert state==len(l['steps']),(n,state)
   if n in verified:
    assert page.evaluate('''expected=>{
      const choices=[...document.querySelectorAll('.pause [data-guess]')],feedback=document.querySelector('.guess-feedback')
      if(!choices.some(el=>el.textContent===expected))return false
      return choices.every(el=>{el.click();return feedback.textContent.trim().length>10&&feedback.classList.contains(el.textContent===expected?'ok':'bad')})
    }''',verified[n]),('Проверка ключа прогноза',n)
  assert all(v['forecast']['first']==0 for v in read(page)['pages'].values())
  show('12 обновлённых прогнозов · проверены все варианты ответа и обратная связь')
  show('178/178 · прогноз до продолжения, после клика все шаги, вывод и обратная связь. Проверка структуры, не математическая экспертиза.')
 assert not errors,errors
 assert not remote,remote
 show('Исключений и внешних запросов нет.')
 browser.close()
