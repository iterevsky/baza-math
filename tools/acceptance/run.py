"""Локальный прогон. Работает с временным журналом и не публикует сайт."""
import argparse, functools, http.server, os, shutil, subprocess, sys, tempfile, threading
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--base',required=True,type=Path,help='Отдельная распакованная папка издания 5.5.1, 5.5.0, 5.4.1, 5.3.1 или 5.2.1')
parser.add_argument('--chromium',default=os.getenv('CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome'))
parser.add_argument('--only',nargs='+',choices=['intro','forecast','sample','archive','visual','method','data'])
args=parser.parse_args()
if not args.chromium:
 from playwright.sync_api import sync_playwright
 with sync_playwright() as pw:args.chromium=pw.chromium.executable_path
if not Path(args.chromium).is_file():parser.error('Укажи исполняемый файл Chromium через --chromium')
if not (args.base/'index.html').is_file():parser.error('Нужна папка с исходным index.html')
def call(test,*paths):
 print('→',test,flush=True)
 env={**os.environ,'CHROMIUM':args.chromium,'PYTHONUTF8':'1','PYTHONDONTWRITEBYTECODE':'1'}
 env.pop('FAST',None);env.pop('INSPECT',None);env.pop('PYTHONOPTIMIZE',None)
 subprocess.run([sys.executable,'-u',str(here/(test+'.py')),*map(str,paths)],check=True,env=env)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
def wanted(key):return not args.only or key in args.only
with tempfile.TemporaryDirectory() as t:
 sandbox=Path(t)/'site'
 sandbox.mkdir()
 for k in ('index.html','manifest.webmanifest','sw.js','release.json'):shutil.copy2(root/k,sandbox/k)
 shutil.copytree(root/'icons',sandbox/'icons')
 call('method',sandbox/'index.html',Path(t)/'map.csv')
 if wanted('method'):call('method_test',sandbox)
 with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=t)) as server:
  th=threading.Thread(target=server.serve_forever,daemon=True);th.start()
  try:
   for test in ('intro','forecast','sample','archive','visual'):
    if wanted(test):call(test+'_test','http://127.0.0.1:%d/site/'%server.server_port)
  finally:server.shutdown();th.join()
 if wanted('data'):call('data_test',sandbox,args.base.resolve())
print('Выбранные проверки завершены.')
