"""Run with python tools/check_backups.py. No live career data is used."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
from check_career import SilentHandler


def check(browser, url, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""window.writes=[];
      window.touchlineWriteSave=async(n,k,s)=>writes.push([n,k,s?JSON.parse(s).week:null])""")
    page.goto(url)
    size = page.evaluate("""async()=>{
      genWorld('dk');startCareer(1,'Test');useSlot(1);
      if(!save())throw Error('save');
      await Backups.pending;
      Store.del('tl.backupBuild.1');
      return new Blob([Store.get(slotKey(1))]).size;
    }""")
    page.reload()
    page.wait_for_function("writes.length > 0")  # Backup init runs after the first screen.
    assert page.evaluate("async()=>{await Backups.pending;return writes}") == [[1,'update',0],[1,'current',0]]
    assert page.evaluate("""async()=>{
      S=loadSave();
      for(let w=1;w<=6;w++){S.week=w;save();save()}
      return (await Backups.list(1)).map(x=>JSON.parse(x.raw).week).sort()
    }""") == [0,3,4,5]
    page.reload()
    page.wait_for_function("writes.length > 0")  # Backup init runs after the first screen.
    assert page.evaluate("async()=>{await Backups.pending;return writes}") == [[1,'current',6]]
    assert page.locator(".resumeGame").is_visible()
    page.locator("[data-act=careers]").click()
    page.locator('[data-act=slotmenu]').first.click()
    page.locator('[data-act=recovery]').click()
    page.locator('[data-copy]',has_text='uge 4').click()
    page.locator('[data-act=doimport][data-v="2"]').click()
    assert page.evaluate("()=>[loadSave(1).week,loadSave(2).week]") == [6,4]
    assert page.evaluate("""async()=>{
      deleteSlot(1);return [(await Backups.list(1)).length,loadSave(2).week,...writes.slice(-2)]
    }""") == [0,4,[1,'current',None],[1,'update',None]]
    assert not errors, errors
    print(width, height, 'OK, bytes in new career',size)
    page.close()


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1',0),partial(SilentHandler,directory=str(root))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=which('chromium'))
        for size in [(1400,900),(844,390)]:
            check(browser, f'http://127.0.0.1:{server.server_port}/', *size)
        browser.close()
        server.shutdown()
