# pip install playwright && playwright install chromium
import functools,http.server,threading,pathlib
from playwright.sync_api import sync_playwright
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=str(pathlib.Path(__file__).parents[2].resolve())))
threading.Thread(target=srv.serve_forever,daemon=True).start()
root=pathlib.Path(__file__).parents[1].resolve().name
with sync_playwright() as p:
    g=p.chromium.launch(args=['--disable-features=WebRtcHideLocalIpsWithMdns']).new_page(viewport={'width':360,'height':740});errors=[]
    g.on('pageerror',lambda e:errors.append(str(e)));g.on('console',lambda m:m.type=='error' and errors.append(m.text))
    g.on('dialog',lambda d:d.accept())
    btn=lambda n:g.get_by_role('button',name=n,exact=True).first
    g.goto(f'http://127.0.0.1:{srv.server_port}/{root}/')
    btn('Додати приклади').click();g.locator('.cover').nth(2).wait_for()
    g.locator('.cover',has_text='Two Paths').click();btn('Enter the forest.').click();btn('Далі').click()
    g.locator('textarea').fill('нотатка');btn('Зберегти тут').click();g.wait_for_timeout(500);g.reload()
    g.locator('.cover',has_text='Two Paths').click()
    assert g.locator('textarea').input_value()=='нотатка';btn('Look into the well.').click()
    assert g.get_by_text('Секретну кінцівку').count()
    g.get_by_text('Персонажі та голоси').click();assert g.locator('fieldset').count()==3
    for n in ['Слухати','Пауза','Далі слухати','Стоп','Спочатку','Бібліотека']:btn(n).click()
    btn('Додати приклади').click();g.wait_for_timeout(500);g.locator('.cover',has_text='Two Paths').click()
    assert g.locator('textarea').input_value()=='нотатка'
    btn('Бібліотека').click()
    with g.expect_download() as d:btn('Резервна копія').click()
    backup='/tmp/backup.zip';d.value.save_as(backup)
    while g.locator('article').count():
        n=g.locator('article').count();btn('Видалити').click();g.wait_for_function(f'document.querySelectorAll("article").length<{n}')
    g.locator('input[type=file]').set_input_files(backup);g.locator('.cover').nth(2).wait_for()
    g.locator('.cover',has_text='Dust').click();btn('Practise on the tower floor.').click();btn('Далі').click()
    btn('Practise on the tower floor.').click();btn('Далі').click();btn('Sweep away the storm.').click()
    g.evaluate('navigator.serviceWorker.ready');g.reload();g.context.set_offline(True);g.reload();g.locator('.cover').first.wait_for()
    assert g.evaluate('document.documentElement.scrollWidth<=innerWidth'),'horizontal scroll'
    g.context.set_offline(False)
    g.locator('.cover',has_text='Dust').click();g.locator('#slots summary').click();btn('Нове проходження').click()
    assert 'Old Broom' in g.locator('aside').inner_text();assert 'Storm' not in g.locator('aside').inner_text()
    btn('Карта').click();assert g.locator('svg rect').count()==3;btn('Назад').click()
    btn('Бібліотека').click();btn('Створити / AI').click();g.get_by_text('AI-генератор').click()
    btn('Згенерувати').click();g.get_by_text('AI не підключено').wait_for()
    reply=(pathlib.Path(__file__).parents[1]/'samples/rpg.txt').read_text()
    g.route('https://ai.test/**',lambda r:r.fulfill(json={'choices':[{'message':{'content':reply}}]},headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}))
    g.get_by_label('AI увімкнено').check();g.get_by_label('Endpoint').fill('https://ai.test/v1');btn('Згенерувати').click();g.get_by_text('Помилок немає').wait_for()
    btn('Зберегти в бібліотеку').click();g.locator('.cover',has_text='Shapeshifter').wait_for()
    g2=g.context.browser.new_page();g2.on('pageerror',lambda e:errors.append(str(e)));g2.goto(g.url)
    btn('P2P').click();g.get_by_label('Shapeshifter').check();btn('Створити запрошення').click();g.get_by_text('Передайте код').wait_for()
    g2.get_by_role('button',name='P2P').click();g2.locator('textarea').fill(g.locator('textarea').input_value());g2.get_by_role('button',name='Підключитися за кодом').click();g2.get_by_text('код-відповідь').wait_for()
    g.locator('textarea').fill(g2.locator('textarea').input_value());btn('Прийняти відповідь').click()
    g2.get_by_role('button',name='Завантажити вибрані').click();g2.locator('.cover',has_text='Shapeshifter').wait_for();assert g2.locator('article').count()==1
    import struct
    wav=b'RIFF'+struct.pack('<I',1636)+b'WAVEfmt '+struct.pack('<IHHIIHH',16,1,1,8000,16000,2,16)+b'data'+struct.pack('<I',1600)+bytes(1600)
    calls=[];g2.route('https://tts.test/**',lambda r:(calls.append(1),r.fulfill(body=wav,content_type='audio/wav',headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'})))
    g2.evaluate("localStorage.engine='api';localStorage.ttsUrl='https://tts.test/v1'");g2.reload()
    g2.get_by_role('button',name='Озвучення').click();t=g2.get_by_role('button',name='Тест uk');t.click();g2.wait_for_timeout(800);t.click();g2.wait_for_timeout(800)
    assert len(calls)==1,calls
    g2.evaluate("localStorage.rate=1.5");t.click();g2.wait_for_timeout(800);assert len(calls)==2,calls
    assert not errors,errors
    print('browser: OK')
srv.shutdown()
