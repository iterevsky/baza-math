"""Проверка реальной формы, обеих вложенных страниц и блокировки устаревшей работы."""
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import sys,os,json
from urllib.parse import urlsplit
url=sys.argv[1].rstrip('/')+'/'
assert urlsplit(url).hostname in ('127.0.0.1','localhost','::1')
form=dict(schema='baza100.form.v1',id='EX-TEST',title='Временная контрольная работа',duration=235,taskSource=dict(title='Тест',kind='original',url='',criteriaVersion='1'),tasks=[dict(n=n+1,max=m,statement='Вычисли 1 + 1',criterionId='К'+str(n+1),criteria='Оцени вычисление') for n,m in enumerate([1]*12+[2,3,2,2,3,4,4])])
def inner(p):
 p.goto(url+'#archive/mocks')
 frame=p.frame_locator('#archive')
 frame.locator('#main a[href="exam-review.html#new-attempt"]').first.click()
 d=frame.frame_locator('#reader iframe')
 d.locator('#formFile').wait_for(state='attached')
 return d
def backup(p):
 p.goto(url+'#journal')
 with p.expect_download() as d:p.click('#backup')
 return json.loads(d.value.path().read_text())
def upload(p,j):
 p.locator('#file').set_input_files(dict(name='work.json',mimeType='application/json',buffer=json.dumps(j).encode()))
 p.click('#confirm');expect(p.locator('#dialog')).to_be_hidden()
def clear(p):
 p.goto(url+'#reset');p.select_option('#scope53','all');p.check('#agree53');p.click('#erase53');p.wait_for_selector('#undo53')
def new(c):
 p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept());return p
with sync_playwright() as pw:
 errors=[]
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 print('Chromium',b.version,flush=True)
 c=b.new_context(service_workers='block');p=new(c);q=new(c)
 d=inner(p)
 d.locator('#formFile').set_input_files(dict(name='work.json',mimeType='application/json',buffer=json.dumps(form).encode()))
 d.locator('#start').click();d.locator('#answer-1').fill('2');d.locator('#answer-15').fill('Проверено на отдельном листе')
 p.wait_for_function("""()=>JSON.parse(localStorage.getItem('baza100.astra-draft.v1'))?.answers[14]==='Проверено на отдельном листе'""")
 out=backup(q)
 assert out['astra']['seen']==['EX-TEST'] and out['astra']['draft']['answers'][0]=='2'
 print('Вложенный бланк сохранил 2 ответа и идентификатор варианта. Записи попали в файл.',flush=True)
 clear(q)
 d.locator('#answer-1').fill('8')
 p.wait_for_timeout(250)
 assert p.evaluate("localStorage.getItem('baza100.astra-draft.v1')===null")
 p.reload();p.wait_for_function("location.hash==='#home'")
 q.goto(url+'#journal');upload(q,out);p.reload()
 d=inner(p);d.locator('#resume').click()
 assert d.locator('#answer-1').input_value()=='2' and d.locator('#answer-15').input_value()=='Проверено на отдельном листе'
 d.locator('#answer-2').fill('11')
 p.wait_for_function("""()=>JSON.parse(localStorage.getItem('baza100.astra-draft.v1')).answers[1]==='11'""")
 print('Сброс, ввод в старой вкладке, F5, импорт, возобновление и новое сохранение прошли.',flush=True)
 d.locator('#submit').click()
 p.wait_for_function("""()=>JSON.parse(localStorage.getItem('baza100.astra-reviews.v1'))?.finished?.length===1""")
 result=backup(q);assert result['astra']['reviews']['finished'][0]['gradeStatus']=='pending'
 print('Сдана вымышленная работа, сохранён статус ожидания. Никаких внешних проверок не запускалось.',flush=True)
 b.close();assert not errors,errors
