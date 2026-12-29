"""Функциональная проверка главы 00. Работает с локальной HTTP-копией в одноразовом профиле."""
import os,sys,shutil
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
url=sys.argv[1].rstrip('/')+'/'
assert urlsplit(url).hostname in ('localhost','127.0.0.1','::1')
def chromium_bin():
    if 'CHROMIUM' in os.environ: return os.environ['CHROMIUM']
    return shutil.which('chromium') or shutil.which('google-chrome') or None
# Ключи получены независимо от DOM. В вопросе о переносе нужен отдельный файл с каждого устройства.
keys=[[1],[0],[0],[2],[2],[1],[1,0],[2],[1]]
def check_trials(p,n):
    choices=p.locator('.choice52')
    assert choices.count()==len(keys[n]),(n,choices.count())
    for j,k in enumerate(keys[n]):
        trial=choices.nth(j)
        expect(trial.locator('.trial52')).to_be_visible()
        assert trial.locator('.trial52').inner_text()=='Проба без оценки. Ответ не сохраняется.'
        assert not trial.locator('.feedback52').inner_text()
        assert trial.locator('[aria-pressed=true]').count()==0
        opts=trial.locator('button')
        for index in [(k+1)%3,(k+2)%3,k]:
            btn=opts.nth(index);btn.focus();btn.press('Enter')
            expect(btn).to_be_focused()
            status=trial.locator('.feedback52').inner_text()
            assert status.startswith('Верно.' if index==k else 'Попробуйте ещё раз.'),(n,j,k,status)
            assert len(status)>36,(n,j,k,status)
            assert trial.locator('[aria-pressed=true]').count()==1
            if n in (2,4,6):
                assert p.locator('.continue52').nth(j).is_visible()==(index==k),(n,j,index)
def fits(p):
    bad=p.evaluate("""() => [innerWidth,document.documentElement.scrollWidth,...[...document.querySelectorAll('header,header button,main,.exercise52,.options52 button,.next52 a,.offer52 button,.mapIntro52')].filter(el=>el.clientWidth>0&&(el.getBoundingClientRect().left<-1||el.getBoundingClientRect().right>innerWidth+1||el.scrollWidth>el.clientWidth+2)).map(el=>[el.className||el.id,el.innerText.slice(0,45),el.scrollWidth,el.clientWidth])]""")
    assert bad[0]>=bad[1] and len(bad)==2,(p.url,bad)
def waitpart(p,n):
    expect(p.locator('.text52>.eyebrow52')).to_contain_text(f'00.{n} ·')
    expect(p.locator('.ribbon52 span').first).to_contain_text(f'{n} из 8')
    assert p.locator('.markers52 i').count()==8
    assert p.evaluate("localStorage.getItem('baza100.intro53.position')")==str(n)
def full(p):
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(url+'#home');expect(p.locator('.front52 .actions52 .enter52')).to_be_visible()
    assert p.locator('.front52 .actions52 .enter52').get_attribute('href')=='#intro/1'
    expect(p.locator('.homeHelp35 [href="#reset"]')).to_have_text('Сбросить прогресс')
    assert p.locator('.contents52 a').count()==8
    check_trials(p,0)
    p.locator('.front52 .actions52 .enter52').click()
    for n in range(1,9):
        waitpart(p,n)
        assert p.locator('.side52 .contents52 [aria-current=step]').get_attribute('href')==f'#intro/{n}'
        if n==1:
            p.locator('#plain52').click()
            expect(p.locator('.lineart52')).to_be_visible()
            p.locator('#plain52').click()
            expect(p.locator('.lineart52')).not_to_be_visible()
        if n==4: assert 'Получаются восемь опор' not in p.locator('.text52').inner_text()
        if n==6: assert '4 + 3 + 2 + 1 = 10' not in p.locator('.text52').inner_text()
        check_trials(p,n)
        if n==4:
            assert 'Получаются восемь опор' in p.locator('.text52').inner_text()
            p.locator('#count52').press('ArrowRight')
            expect(p.locator('#line52')).to_contain_text('40 м')
        if n==6:
            assert '4 + 3 + 2 + 1 = 10' in p.locator('.text52').inner_text()
            for _ in range(3):p.locator('#boatmore52').click()
            expect(p.locator('#boatcount52')).to_contain_text('10 из 10')
        if n==8:
            expect(p.locator('.text52 a[href="#reset"]')).to_be_visible()
            p.locator('.text52 [href="#journal/backup"]').last.click()
            expect(p.locator('#backup')).to_be_visible()
            with p.expect_download() as receipt:p.locator('#backup').click()
            assert receipt.value.failure() is None
            p.go_back();waitpart(p,8)
            expect(p.locator('.feedback52')).to_be_empty()
        p.locator('.next52 .enter52').click()
    expect(p).to_have_url(url+'#read/unit/0/0')
    p.goto(url+'#read/unit/2/1')
    p.locator('[data-mode="screen"]').click()
    p.locator('#draft').fill('Вымышленное решение 00.8')
    # Дожидаемся завершения асинхронной записи под Web Lock.
    p.wait_for_function("!queued53")
    old=p.evaluate("localStorage.getItem('baza100.book3')")
    assert 'Вымышленное' in old
    p.goto(url+'#intro/8');waitpart(p,8)
    assert p.evaluate("localStorage.getItem('baza100.book3')")==old
    p.reload();waitpart(p,8)
    p.locator('.ribbon52 a').first.click()
    expect(p.locator('.backline52 [href="#intro/8"]')).to_be_visible()
    p.locator('.backline52 [href="#intro/8"]').click();waitpart(p,8)
    p.locator('.resume52 a').click()
    expect(p.locator('#draft')).to_have_value('Вымышленное решение 00.8')
    p.goto(url+'#intro/8');waitpart(p,8)
    p.goto(url+'#intro/99');waitpart(p,8)
    p.goto(url+'#map')
    p.locator('.mapIntro52 summary').click()
    for n in range(1,9):
        expect(p.locator(f'.mapIntro52 details [href="#intro/{n}"]')).to_be_visible()
    for text,num in [('введение',8),('00.8',1),('сбросить прогресс',1),('единица измерения',0)]:
        p.locator('#search').fill(text)
        assert p.locator('#list [href^="#intro/"]').count()==num,text
        assert p.locator('#list a').count()>0
    p.locator('#search').fill('00.8')
    p.locator('#search').press('Enter');waitpart(p,8)
    p.locator('.next52 a').first.click();waitpart(p,7)
    p.goto(url+'#intro/6');waitpart(p,6)
    p.locator('.offer52 button').first.press('Enter')
    assert '4 + 3 + 2 + 1 = 10' in p.locator('.text52').inner_text()
    expect(p.locator('.continue52').first).to_be_focused()
    assert p.locator('.choice52 [aria-pressed=true]').count()==0
    assert not errors,errors
    print('00.1–00.8, 10 проб (оба неверных варианта и верный), модели, переходы, копия, возврат, поиск, две закладки и черновик — OK',flush=True)
def widths(b):
    for w in [320,390,768,1440]:
        c=b.new_context(viewport={'width':w,'height':844},is_mobile=w<=390,has_touch=w<=390,service_workers='block')
        p=c.new_page();p.set_default_timeout(20000)
        p.goto(url+'#home')
        err=[]
        p.on('pageerror',lambda e:err.append(str(e)))
        for dark in [False,True]:
            if dark:p.locator('#theme').click()
            p.goto(url+'#home')
            expect(p.locator('.front52')).to_be_visible()
            assert p.evaluate("document.documentElement.classList.contains('dark')")==dark
            fits(p)
            if w<860:expect(p.locator('#manual span')).to_have_text('Меню')
            p.locator('#manual').click()
            expect(p.locator('#inside a[href="#reset"]')).to_be_visible()
            p.locator('#inside a[href="#intro/8"]').click();waitpart(p,8)
            if w<950:
                p.locator('.jump52 summary').click()
                expect(p.locator('.jump52 [href="#intro/8"]')).to_be_visible()
            fits(p)
            p.goto(url+'#map')
            p.locator('.mapIntro52 summary').click();fits(p)
            for n in range(1,9):
                p.goto(url+f'#intro/{n}');waitpart(p,n)
                fits(p)
                if n in (2,4,6,8):
                    for j,k in enumerate(keys[n]):
                        p.locator('.choice52').nth(j).locator('button').nth(k).click()
                        fits(p)
        assert not err,err
        c.close();print(w,'px, обе темы — OK',flush=True)
with sync_playwright() as pw:
    expect.set_options(timeout=15000)
    b=pw.chromium.launch(executable_path=chromium_bin(),headless=True)
    print('Chromium',b.version,flush=True)
    c=b.new_context(service_workers='block',accept_downloads=True)
    p=c.new_page();p.set_default_timeout(20000)
    full(p);c.close()
    widths(b);b.close()
