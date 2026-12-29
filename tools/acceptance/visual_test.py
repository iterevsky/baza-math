from playwright.sync_api import sync_playwright,expect
import os,sys
from urllib.parse import urlsplit
url=sys.argv[1]
assert urlsplit(url).hostname in ('127.0.0.1','localhost','::1')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 print('Chromium',b.version)
 p=b.new_page(service_workers='block');errors=[]
 p.on('pageerror',lambda e: errors.append(str(e)))
 def go(h):
  p.goto(url+'#'+h);p.wait_for_function('h=>document.body.dataset.view===h',arg=h.split('/')[0])
 def fit(h):
  w=p.evaluate('document.documentElement.scrollWidth-innerWidth')
  assert w<=1,(width,h,w)
 for width in (320,390,768,1440):
  p.set_viewport_size({'width':width,'height':850})
  for night in (False,True):
   go('home')
   if p.evaluate("document.documentElement.classList.contains('dark')")!=night:p.click('#theme')
   for r in ('read/unit/0/0','read/unit/2/1','read/eq/2/1','read/unit/3/0','tables/times','tables/square','calendar','journal','reset'):
    go(r);fit(r)
    if r=='reset':
     p.select_option('#scope53','all');fit(r)
     if width==320 and not night and os.getenv('INSPECT'):p.screenshot(path='reset.png')
    if r=='read/unit/0/0' and width==390 and not night and os.getenv('INSPECT'):
     p.locator('.pause').first.scroll_into_view_if_needed()
     p.screenshot(path='pause.png')
  print(width,'px · обе темы, урок, задачи, итог, таблицы, темп, журнал, сброс без выхода за экран.',flush=True)
 go('read/unit/2/1')
 p.locator('#answer').focus();p.keyboard.press('Tab');assert p.evaluate("document.activeElement.type==='submit'")
 p.keyboard.press('Shift+Tab');assert p.evaluate("document.activeElement.id==='answer'")
 p.keyboard.type('7');p.keyboard.press('Enter');expect(p.locator('#feedback')).to_be_focused()
 p.keyboard.press('/');expect(p.locator('#search')).to_be_focused()
 p.locator('#search').fill('фантасмагория123');assert p.locator('#list').locator('a[href*="read/"]').count()==0
 p.locator('#search').fill('таблица умножения');p.locator('#list [href="#tables/times"]').first.click()
 expect(p.locator('[data-factors]').first).to_be_visible()
 p.go_back();expect(p.locator('#search')).to_be_visible()
 go('home');p.click('#startCourse');expect(p.locator('#answer')).to_have_value('7')
 print('Tab и Shift+Tab, Enter и фокус разбора, поиск с клавиатуры, пустая выдача, переход, назад, продолжение.')
 p.set_viewport_size({'width':780,'height':980})
 p.evaluate("document.documentElement.style.fontSize='200%'");fit('text');assert p.locator('#answer').is_visible()
 p.evaluate("document.documentElement.style.fontSize=''")
 go('read/unit/0/0')
 p.emulate_media(media='print');pdf=p.pdf(format='A4');assert pdf.startswith(b'%PDF') and len(pdf)>20000
 print('Текст 200% в задаче при 780 px, печатный документ в Chromium создан.',len(pdf),'байт')
 assert not errors,errors
 b.close()
