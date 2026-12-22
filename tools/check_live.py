"""Run with python tools/check_live.py. A match in progress must survive a closed app, in every phase."""
import sys
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
from check_career import SilentHandler

STATE = "()=>({min:M.min,g:M.g,on:M.on,ev:M.ev,shots:M.st.shots,fit:M.fit,phase:M.phase,mor:clubPlayers(U().club).map(p=>p.morale)})"
SAME = ['min', 'g', 'on', 'ev', 'shots', 'fit', 'mor']


def check(browser, url, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    run = page.evaluate

    def reopen(phase, kill=False):
        """Close and open the game; kill skips the save on the way out, as when a phone ends the app."""
        if kill:
            run("()=>{window.saveLive=()=>{}}")
        page.reload()
        run("()=>{HM.off=true}")  # the 3D club grounds are slow without a graphics card
        assert 'Kamp i gang' in page.locator(".resumeGame").inner_text()
        page.locator(".resumeGame").click()
        page.wait_for_function("M!==null")
        run("()=>{clearTimeout(MT);window.loop=()=>{}}")  # the clock stands still, so no random chance gets in between
        assert run("()=>M.phase") == phase, (phase, run("()=>M.phase"))
        assert page.locator("#mpanel").is_visible() and run("()=>M.fix===nextFix()")

    def kickoff(quick):
        run("""q=>{VIEW='prematch';prepareTeam(nextFix());renderHub();ACT.kickoff(q?{quick:'1'}:{});clearTimeout(MT)}""", quick)

    def play(until):
        run("""u=>{let n=0;while(n++<300&&M.min<u&&M.phase==='run'){tick();clearTimeout(MT)}}""", until)

    page.goto(url)
    run("()=>{HM.off=true;genWorld('dk');startCareer(1,'Test');useSlot(1);closeIntake();S.week=1;Object.assign(U().duties||={},{subs:true});save();renderHub()}")

    # open play, closed normally
    kickoff(True)
    play(30)
    before = run(STATE)
    reopen('pause')
    after = run(STATE)
    assert all(before[k] == after[k] for k in SAME), [k for k in SAME if before[k] != after[k]]
    page.locator("#mpanel [data-act=resume]").click()
    run("()=>clearTimeout(MT)")
    assert run("()=>M.phase") == 'run'

    # a goal is on file at once, so a killed app can't undo it
    run("()=>{goal('o',M.on.o[5].id,null,'scorer');saveLive()}")
    goals = run("()=>M.g")
    reopen('pause', kill=True)
    assert run("()=>M.g") == goals

    # half-time and a substitution
    run("()=>{M.phase='run';hidePanel()}")
    play(46)
    page.wait_for_timeout(20)
    reopen('ht')
    had = run("()=>M.subs.u")
    run("()=>{doSub('u',M.on.u[5].id,M.bench.u.find(id=>P(id).pos!=='GK'));renderPanel()}")
    subs = run("()=>[M.subs.u,M.on.u.map(x=>x.id)]")
    reopen('ht', kill=True)
    assert subs[0] == had + 1 and run("()=>[M.subs.u,M.on.u.map(x=>x.id)]") == subs

    # a key chance: closed before and during it, it comes again; a goal that went in counts exactly once
    run("()=>{hidePanel();M.phase='run';U().auto=false;const mu=muNow();headsUp(R('u',mu),R('o',mu),'open');saveLive()}")
    shots = run("()=>[M.g,M.st.shots]")
    page.locator("[data-act=prego]").click()
    page.wait_for_function("M.phase==='moment'")
    run("()=>{M.st.shots.u+=5}")  # half-finished numbers must not be saved
    reopen('pause')
    assert run("()=>[M.g,M.st.shots]") == shots and run("()=>M.due") == {'kind': 'open'}
    page.locator("#mpanel [data-act=resume]").click()
    assert run("()=>M.phase") == 'pre'
    page.locator("[data-act=prego]").click()
    page.wait_for_function("M.phase==='moment'&&H")
    run("()=>{H.shooter=H.all.find(e=>e.side==='a'&&!e.gk);end('goal')}")
    reopen('pause', kill=True)
    assert run("()=>M.g") == shots[0]
    page.locator("#mpanel [data-act=resume]").click()
    run("()=>clearTimeout(MT)")
    assert run("()=>M.g.u") == shots[0]['u'] + 1
    reopen('pause')
    assert run("()=>[M.g.u,M.due]") == [shots[0]['u'] + 1, None]

    # a chance that was missed stays missed
    run("()=>{hidePanel();M.phase='run';startHL(R('u'),R('o'),'open',attackScene());M.due={kind:'open'};end('miss')}")
    reopen('pause', kill=True)
    assert run("()=>M.due") is None

    # out through the menu, and back
    page.locator("#mpanel [data-act=resume]").click()
    page.locator("[data-act=matchOptions]").click()
    page.locator("[data-act=leaveMatch]").click()
    assert page.locator(".resumeGame").is_visible() and run("()=>M===null&&!document.body.classList.contains('inmatch')")
    page.locator(".resumeGame").click()

    # full time: the result stands, is written once, and the copy is gone afterwards
    run("()=>{clearTimeout(MT);hidePanel();M.phase='run';U().auto=true}")
    play(200)
    page.wait_for_timeout(20)
    goals = run("()=>M.g")
    reopen('ft')
    assert run("()=>M.g") == goals
    fix = run("()=>[M.fix.h,M.fix.a,M.home]")
    page.locator("#mpanel [data-act=finish]").click()
    state = run("()=>[M,S.week,S.live===undefined,loadSave().live===undefined]")
    assert state == [None, 2, True, True], state
    res = run("([h,a])=>{const f=S.fixtures[1][0].find(f=>f.h===h&&f.a===a);return [f.hg,f.ag]}", fix[:2])
    assert res == ([goals['u'], goals['o']] if fix[2] else [goals['o'], goals['u']])

    # restore points stay in front of the match
    assert run("async()=>{await Backups.pending;return (await Backups.list(1)).every(x=>!JSON.parse(x.raw).live)}")

    # a shootout goes on from the same kick
    kickoff(True)
    run("()=>{M.g={u:1,o:1};M.min=120;startShootout();soKick(0,1);soKick(0,1)}")
    page.wait_for_timeout(20)
    so = run("()=>M.so")
    reopen('so', kill=True)
    assert run("()=>M.so") == so

    # a copy that can't be used gives the match back from the start instead of a broken game
    run("()=>{const s=loadSave();s.live.h=99;Store.setJSON(slotKey(1),s);window.saveLive=()=>{};}")
    page.reload()
    page.locator(".resumeGame").click()
    assert run("()=>[M,S.live===undefined,VIEW]") == [None, True, 'home']

    kickoff(True)
    play(40)
    ms = run("()=>{const t=performance.now();for(let i=0;i<20;i++)save();return (performance.now()-t)/20}")
    size = run("()=>JSON.stringify(S.live).length")
    assert not errors, errors
    print(width, height, f'OK, {ms:.0f} ms and {size} bytes per saved match')
    page.close()


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(SilentHandler, directory=str(root))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'), args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        # one size at a time is possible: python tools/check_live.py 844x390
        for size in [tuple(map(int, a.split('x'))) for a in sys.argv[1:]] or [(1400, 900), (844, 390)]:
            check(browser, f'http://127.0.0.1:{server.server_port}/', *size)
        browser.close()
        server.shutdown()
