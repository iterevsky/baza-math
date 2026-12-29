"""Регрессия инцидента 29.12: старый журнал запускает save до init.
Только синтетические профили, исходные записи пользователя не читаются."""
import json,os,sys,threading,hashlib
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright
KEY='baza100.book3'
PIN='baza100.intro53.position'
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
def probe(browser,base,label,edition,pin,locks,expected_failure=False):
 # Реалистичная старая запись, не пользовательская. Один пройденный ответ,
 # отдельный черновик, заметка, позиция, тема. Миграция должна сохранить их.
 state={'edition':edition,'last':'read/unit/2/2','theme':'dark','mode':'paper',
        'entire':True,'notes':{'unit':'Тестовая заметка'},
        'results':{'unit_1':{'answer':'6','correct':True,'first':True,'last':True,'firstText':'6'},
                   'unit_2':{'answer':'123/','dirty':True}},
        'pages':{'unit':{'page':0,'round':0}}}
 js='''({k,state,pin,locks})=>{if(!sessionStorage.getItem('fixture_set')) {
 localStorage.setItem(k,JSON.stringify(state)); if(pin)localStorage.setItem('baza100.intro53.position','6');else localStorage.setItem('baza100.intro52.position','6');
 sessionStorage.setItem('fixture_set','1');}
 if(!locks)Object.defineProperty(Navigator.prototype,'locks',{get:()=>undefined,configurable:true});}'''
 ctx=browser.new_context(service_workers='block')
 page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 args={'k':KEY,'state':state,'pin':pin,'locks':locks}
 page.add_init_script('('+js+')('+json.dumps(args,ensure_ascii=False)+')')
 page.goto(base,wait_until='load')
 if expected_failure:
  assert any('trialMode54' in e and ('initialization' in e or 'lexical declaration' in e) for e in errors),errors
  assert page.locator('#root').inner_text().strip()==''
  assert page.evaluate('(k)=>JSON.parse(localStorage.getItem(k)).edition',KEY)==edition
  print('NEGATIVE: прежний сбой воспроизведён, журнал не затронут',errors)
 else:
  page.wait_for_function("()=>document.querySelector('nav').children.length>0 && document.querySelector('#root').innerText.trim().length>0")
  page.wait_for_function("(k)=>JSON.parse(localStorage.getItem(k)).edition==='5.1.0'",arg=KEY)
  raw=page.evaluate('(k)=>JSON.parse(localStorage.getItem(k))',KEY)
  assert raw['notes']==state['notes'] and raw['results']['unit_1']['answer']=='6' and raw['results']['unit_2']['answer']=='123/' and raw['theme']=='dark' and raw['last']==state['last'], raw
  assert page.evaluate('(k)=>localStorage.getItem(k)',PIN)=='6'
  page.reload(wait_until='load')
  page.wait_for_function("()=>document.querySelector('nav').children.length>0 && document.querySelector('#root').innerText.trim().length>0")
  assert page.evaluate('(k)=>JSON.parse(localStorage.getItem(k))',KEY)==raw
  assert not errors,errors
  print('PASS:',label,'edition',edition,'pin',pin,'Web Locks',locks,'сохранены записи/тема/позиция/закладка, F5')
 ctx.close()
def run(browser,folder,negative=False):
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(folder)))
 thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
 try:
  url=f'http://127.0.0.1:{server.server_port}/'
  if negative:probe(browser,url,'5.4.0', '5.0.1',True,True,True)
  else:
   for edition in ('5.0.1','4.0.0','5.1.0'):
    for pin in (True,False):
     for locks in (True,False):
      probe(browser,url,'fix',edition,pin,locks)
 finally:server.shutdown();thread.join()
if __name__=='__main__':
 import argparse
 parser=argparse.ArgumentParser()
 parser.add_argument('--old',type=Path,required=True)
 parser.add_argument('--new',type=Path,required=True)
 parser.add_argument('--chromium',default=os.environ.get('CHROMIUM'))
 args=parser.parse_args()
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
  print('Chromium',b.version)
  run(b,args.old,True)
  run(b,args.new)
  b.close()
