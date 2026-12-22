"""Optional regression test. Run python tools/check_career.py with Playwright and Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


class SilentHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, url, width, height):
    page = browser.new_page(viewport={"width": width, "height": height},
                            has_touch=width < 900)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.add_init_script("""let seed=123456;
        Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);""")
    page.goto(url)

    def click(action):
        page.locator(f'[data-act="{action}"]:visible').first.click()

    def nav(view):
        tab = page.locator(f'.nav [data-act=nav][data-v="{view}"]')
        if not tab.is_visible():
            page.locator('.moreTab').click()
            tab = page.locator(f'.moreGrid [data-v="{view}"]')
        assert tab.bounding_box()["height"] >= 44
        tab.click()

    def run(script):
        return page.evaluate("()=>{" + script + "}")

    run("HM.off=true")
    assert not page.locator("#mgr").count()
    click("introHelp")
    click("close")
    click("createCareer")
    page.fill("#mgr", "Testmanager")
    page.locator(".ccard.on").click()
    assert page.input_value("#mgr") == "Testmanager"
    assert page.locator(".startbar").evaluate("el=>Math.abs(el.getBoundingClientRect().bottom-innerHeight)<2")
    click("begin")
    click("guideStart")
    click("autopick")
    assert run("return guideStep") == 2
    click("guideKick")
    assert run("return G3.active && !!document.querySelector('.cvwrap.g3 #mgl')")
    # The remaining drill checks exercise game logic without submitting more GPU frames.
    run("""G3.r.render=()=>{};
      const cap=myClub().cap, refresh=()=>{G3.match=null;g3Prep()};
      myClub().cap=8000;refresh();
      const small=G3.crowd.body;refresh();
      if(G3.crowd.body!==small)throw Error('stadium cache');
      myClub().cap+=2500;refresh();
      if(G3.crowd.body.count<=small.count||small.parent)throw Error('stadium expansion');
      M.home=false;refresh();
      if(G3.standRows!==clamp(Math.round(oppClub().cap/1250),6,22))throw Error('away ground');
      M.fix.neutral=true;refresh();
      if(G3.standRows!==22||G3.stands[2].rakes.length!==2)throw Error('final ground');
      M.home=true;delete M.fix.neutral;myClub().cap=cap;refresh();
    """)
    run("""
      H.wait=false;
      Object.assign(H.ball,{owner:null,x:GL-.03,y:.05,z:1,vy:-22});
      ballStep(1/120);
      if(!H.over || H.banner!=='På stolpen!' || !H.res.tip.includes('midten') || H.ball.owner) throw Error('penalty rebound');
      H.overReal=1;
    """)
    click("guideDribble")
    run("""
      if(H.ents.length!==2||M.practice.key!=='dribble'||!M.practice.guided) throw Error('drill setup');
      end('goal');
      if(M.practice.streak) throw Error('shot without run');
      practiceTry();
      H.ranWithBall=true; carryAcrossLine(H.ball.owner,34);
      if(M.practice.streak) throw Error('carry without shot');
      practiceTry();
      if(H.ranWithBall||H.aim) throw Error('retry');
      H.ranWithBall=true; H.shotInfo={taker:true}; end('goal');
      if(M.practice.streak!==1) throw Error('dribble finish');
      H.overReal=1;
    """)
    click("guideThru")
    assert run("return M.practice?.key==='thru' && !!M.practice.guided && H.ents.some(e=>e.side==='a')")
    run("""G3.r.render=()=>{};H.wait=false;const e=H.ents.find(e=>e.side==='a'&&e!==H.ball.owner);
      end('thru', e); H.overReal=1;""")
    click("guideFinish")
    click("close")
    assert run("return VIEW==='home' && !M && !guideStep && S.week===0")
    assert page.locator(".standing.mine").count() == 1
    assert page.locator(".formStrip>div").count() == 5
    page.locator('[data-v="grounds"]').click()
    assert page.locator(".hmapbox").is_visible()
    assert page.locator(".haside .hneeds [data-act=intake]").count() == 1
    nav("home")
    page.locator(".homeNext[data-act=intake]").click()
    assert page.locator(".yReveal .yBanner").is_visible()
    run("intakeModal()")
    assert not page.locator(".yReveal").count()
    assert page.locator(".ycard").evaluate_all("""cards=>cards.length>0 && cards.every(card=>{
      const info=card.querySelector("div"), buttons=card.querySelector(".yactions");
      return info.clientWidth>140 && info.getBoundingClientRect().bottom<=buttons.getBoundingClientRect().top
        && card.scrollWidth<=card.clientWidth+1;
    })""")
    click("close")
    run("mail('Testbesked','Test','board'); renderHub()")
    assert not page.locator(".hextra").evaluate("el=>el.open")
    page.locator(".hextra summary").click()
    page.locator(".hextra .hneed", has_text="Testbesked").click()
    assert run("return VIEW==='inbox' && PICK===S.inbox.find(m=>m.title==='Testbesked').id")
    nav("rules")
    topics = page.locator(".helpTopic")
    assert topics.count() == 8
    topics.first.locator("summary").click()
    assert "Tag selv over" in topics.first.inner_text()
    topics.last.locator("summary").click()
    assert "Mine karrierer" in topics.last.inner_text()
    click("practice")
    assert page.locator('[data-act=drill][data-v=dribble]').is_visible()
    click("close")
    click("guideStart")
    click("guideStop")
    nav("training")
    click("practice")
    run("""
      const before=JSON.stringify(S);
      for(const key of ['pen','one','three','fk','air']){
        practiceStart(key);
        if(key==='three'){
          if(H.ents.length!==6) throw Error('three vs two');
          const d=H.ents.find(e=>e.side==='d'&&!e.gk);
          Object.assign(d,{x:34,y:20,vx:0,vy:0});
          H.kick={to:H.ents.find(e=>e.side==='a')};
          Object.assign(H.ball,{owner:null,x:33.5,y:20,z:3,vx:30});
          ballStep(1/30);
          if(H.over) throw Error('high pass blocked');
          Object.assign(H.ball,{x:33.5,y:20,z:0,vz:0});
          ballStep(1/30);
          if(H.res?.who!==d || !H.res.tip.includes('løfte') || H.ball.x>=34) throw Error('pass through defender');
          practiceTry();
          Object.assign(H.ball,{owner:null,x:68.06,y:25,vx:18});
          ballStep(1/120);
          if(H.res?.kind!=='out' || H.res.tip) throw Error('touchline');
          practiceTry();
          H.kick={from:H.ball.owner};
          Object.assign(H.ball,{owner:null,x:68.06,y:25,vx:18});
          ballStep(1/120);
          if(!H.res?.tip.includes('banen')) throw Error('wide pass tip');
          practiceTry();
        }
        H.wait=false;
        shoot(H.ball.owner,{x:34,z:1},false,0);
        for(let i=0;i<600&&!H.over;i++) hlUpdate(1/120);
        practiceTry();
        if(key==='air'){
          end('goal');
          if(M.practice.streak) throw Error('header required');
          practiceTry(); H.shotInfo={header:true};
        }
        end('goal');
        if(!drillBest(key)) throw Error('practice record');
        practiceTry(); end('miss');
        if(M.practice.streak) throw Error('streak reset');
        practiceExit(false);
        if(before!==JSON.stringify(S)) throw Error('practice changed career');
      }
    """)
    # Dit træk: a well-timed move comes off far more often than a badly timed one, and leaves no match behind.
    done = run("""
      const render=hlRender, played=early=>{
        practiceStart('play'); let n=0;
        for(let a=0;a<25;a++){
          practiceTry(); cancelAnimationFrame(HRAF); hlRender=()=>{}; const Q=H.play;
          for(let i=0;i<1500&&!H.over&&Q.on;i++){ const q=playCue(); if(q&&q.early<=early)playTap(); hlUpdate(1/120); }
          if(Q.done) n++;
          if(!H.over) end('miss');
        }
        practiceExit(false); return n;
      };
      delete U().play; const r=[played(0),played(.8),U().play.tries,!!M]; hlRender=render; delete U().play; save(); return r;
    """)
    assert done[0] >= 18 and done[1] <= 10 and done[2:] == [50, False], done
    nav("squad")
    for order, descending in [("value", True), ("cheap", False)]:
        page.select_option("#squadOrder", order)
        values = run("return [...document.querySelectorAll('.sq tbody tr')].map(r=>value(P(+r.dataset.id)))")
        assert values == sorted(values, reverse=descending)
    run("""
      const original=S;
      S=structuredClone(S);
      try {
        for(const final of [false,true]) for(const challenge of [false,true]) {
          S.week=final?seasonWeeks():1;
          U().tAcc=0.99;
          const before=myCards().length;
          if(challenge) giveCard('attr','sho',1,'Test');
          const won=matchCards({gf:4,ga:0},true,challenge);
          trainingCards(!!won);
          if(myCards().length!==before+1) throw Error('shared card limit');
        }
      } finally { S=original; }
    """)
    page.select_option("#squadGroup", "FW")
    assert run("""const rows=[...document.querySelectorAll('.sq tbody tr')];
      return rows.length===clubPlayers(U().club).filter(p=>p.pos==='FW').length &&
        rows.every(row=>P(+row.dataset.id).pos==='FW')""")
    nav("tactics")
    before = run("return U().xi.concat(U().bench)")
    page.locator('.tac [data-k="x10"]').click()
    click("replacements")
    assert run("""const ids=[...document.querySelectorAll('[data-act=replaceXI]')].map(b=>+b.dataset.id);
      return ids.length>0 && ids.every(id=>available(P(id)) && !U().xi.includes(id))""")
    click("mback")
    click("close")
    assert run("return U().xi.concat(U().bench)") == before
    run("""
      const original=U().tac, team=JSON.stringify([U().xi,U().bench]);
      for(const formation in FORMATIONS){
        for(const v of [0,1,2]){
          const box=document.createElement('div');
          box.innerHTML=tacticsSketch({...original,formation,press:v,width:v,mentality:2*v-2,style:v},'style');
          const dots=box.querySelectorAll('.tacDot');
          if(dots.length!==11 || [...dots].some(p=>p.cx.baseVal.value<5 || p.cx.baseVal.value>95 ||
            p.cy.baseVal.value<5 || p.cy.baseVal.value>125)) throw Error('sketch bounds');
        }
      }
      window.beforeTactics={team,tac:{...original}};
    """)
    for key in ["press", "width", "style", "mentality"]:
        for value in [0, 2]:
            page.locator(f'.tctl [data-k="{key}"][data-v="{value}"]').click()
            assert run(f"return U().tac.{key}==={value} && !!document.querySelector('.tacSketch strong')")
    run("""
      if(JSON.stringify([U().xi,U().bench])!==beforeTactics.team) throw Error('changed XI');
      Object.assign(U().tac,beforeTactics.tac); renderView();
    """)
    click("autopick")
    team = run("return U().xi.concat(U().bench)")
    for _ in range(5):
        click("autopick")
        assert run("return U().xi.concat(U().bench)") == team
    run("""
      const players=clubPlayers(U().club);
      for(const f in FORMATIONS){
        const a=bestXI(players,f), b=bestXI(players.slice().reverse(),f);
        if(JSON.stringify(a)!==JSON.stringify(b)) throw Error('unstable XI');
        const ids=a.xi.concat(a.bench);
        if(ids.includes(null)||new Set(ids).size!==ids.length) throw Error('invalid XI');
        const short=bestXI(players.slice(0,8),f);
        if(short.xi.filter(Boolean).length!==8) throw Error('short squad');
      }
      P(U().xi[2]).inj=2;
    """)
    click("autopick")
    assert team[2] not in run("return U().xi.concat(U().bench)")
    run(f"P({team[2]}).inj=0")
    click("autopick")
    assert run("return U().xi.concat(U().bench)") == team
    nav("home")
    run("window.savedIntake=U().intake; U().intake=null; P(U().xi[0]).inj=1; renderHub()")
    page.locator(".homeNext[data-v=tactics]").click()
    run("P(U().xi[0]).inj=0; U().intake=window.savedIntake")
    assert page.locator(".tac .slot").count() == 11
    nav("home")
    click("duties")
    click("duty")
    click("close")
    nav("transfers")
    page.locator("summary", has_text="Spejderopgave").click()
    click("findPlayers")
    run("recruitWeek(); recruitWeek(); showPlayer(clubPlayers(1)[1].id)")
    click("follow")
    click("close")
    nav("club")
    page.locator("summary", has_text="rekruttering").click()
    click("region")
    click("intake")
    click("reserveKid")
    click("close")
    click("continue")
    click("skipKids")
    run("closeModal()")
    nav("club")
    click("promoteKid")
    assert "Fra akademiet" in page.locator(".playerVoice").inner_text()
    run("""
      const p={...P(U().xi[0]),academyClub:U().club,history:[]};
      const lineup=[{p}], goals=[{s:'u',p:p.id}];
      p.history.push({c:p.club,n:1,g:1,a:0});
      if(!matchVoice(lineup,goals).includes('Mål i debuten')) throw Error('academy debut');
      p.history.unshift({c:-1,n:100,g:22,a:8});
      if(clubStory(p).games!==1 || clubStory(p).goals!==1) throw Error('other club');
      p.history.push({c:p.club,n:99,g:2,a:4});
      if(!storyPanel(p).includes('Klublegende') || !matchVoice(lineup,[]).includes('100 kampe')) throw Error('milestone');
      if(matchVoice([{p:{...p,history:[],academyClub:undefined}}],[])) throw Error('false debut');
    """)
    click("close")
    nav("staff")
    nav("rules")
    click("continue")
    run("""
      if(!document.querySelector('[data-act=kickoff]:not([data-quick]).go'))throw Error('manual mode');
      U().duties={...U().duties,auto:true};renderView();
      if(!document.querySelector('[data-quick="1"].go'))throw Error('delegated mode');
      U().auto=true; startMatch(nextFix()); clearTimeout(MT);
      ACT.matchOptions();
      if(M.phase!=='pause'||!document.querySelector('.matchOptions [data-act=resume]'))throw Error('options pause');
      hidePanel(); M.phase='run';
      for(let i=0;i<80;i++){
        M.tac.u.style=i%3; M.tac.u.width=(i>>2)%3; M.tac.u.press=(i>>4)%3;
        const sc=attackScene();
        startHL(R('u'),R('o'),'open',sc);
        if(H.ball.owner.id!==sc.id)throw Error('wrong carrier');
        hlUpdate(1/120);
        cancelAnimationFrame(HRAF); H=null; MO=null;
      }
      startHL(R('u'),R('o'),'fk',{quick:true});
      if(!H.quick || H.ents.some(e=>e.wall)) throw Error('quick kick');
      cancelAnimationFrame(HRAF); H=null; MO=null;
      clearTimeout(MT);
      M.phase='run'; U().duties={train:true,subs:true,renew:true,scout:true,cards:true,xi:true,plan:true};
      M.fit[M.on.u[3].id]=40; staffSub();
      if(!M.subs.u)throw Error('no substitution');
      M.min=90; M.g.u=1; M.g.o=0; fullTime();
      const finish=document.querySelector('.finalScore [data-act=finish]');
      if(!finish||finish.getBoundingClientRect().bottom>innerHeight)throw Error('hidden finish');
      finishMatch(); closeModal();
      if(manager().games!==1||!save())throw Error('career');
      S=loadSave(); renderHub();
    """)
    click("manager")
    click("trophyRoom")
    assert page.locator(".careerEvent").count() == 2
    assert page.locator(".careerGoal progress").get_attribute("max") == "10"
    run("""const m=manager();m.titles=['1 · 2. division · A','2 · Pokalen · B','2 · Champions Cup · B'];trophyRoom()""")
    assert page.locator(".cabinet .won").count() == 3
    assert page.locator(".careerEvent svg").count() == 3
    run("manager().titles=[]")
    page.locator('.careerRoom [data-act=manager]').click()
    click("close")
    run("U().sacked=true;gameOver()")
    click("job")
    click("acceptJob")
    results = run("""
      if(!loadSave()||U().sacked||manager().clubs.length!==2)throw Error('job');
      if(loadSave().manager.moments.at(-1).club!==myClub().name)throw Error('job milestone');
      const checks={};
      for(const k in NATIONS){
        genWorld(k); startCareer(1,'Test'); closeIntake(); S.week=1;
        if(S.clubs.length!==24 || S.clubs.some(c=>clubPlayers(c.id).length<20)) throw Error('clubs '+k);
        if(Object.values(S.players).some(p=>!origins[p.nation] || p.ln.includes('_'))) throw Error('origin '+k);
        if(!Object.values(S.players).some(p=>p.nation!==k)) throw Error('foreign players '+k);
        let scores=0;
        for(let i=0;i<500;i++){
          const h=ri(0,11), a=(h+ri(1,11))%12, q=quickMatch(h,a);
          scores+=q.hg+q.ag;
        }
        checks[k]=scores/500;
        for(;S.week<=seasonWeeks();S.week++){
          playRound(false); playCupRound(S.week);
          if(isSplit()&&S.week===firstPhase())splitLeague();
        }
        endSeason();
        if(!save()||!loadSave().europe||S.europe.winners.length!==4 || S.intl.rounds.flat().length!==56 || S.europe.league.length!==10)throw Error('season');
      }
      U().sacked=false; VIEW='home'; renderHub(); return checks;
    """)
    nav("league")
    page.locator("summary", has_text="Internationale turneringer").first.click()
    run("""myClub().balance=1e8;
      const target=clubPlayers(6).find(x=>willJoin(x));
      window.testPid=target.id; window.oldNation=target.nation; bidDialog(target.id);""")
    page.locator("#fee").fill(str(run("return toCur(askingPrice(P(testPid)))")))
    page.select_option("#extra", "sell")
    click("submitbid")
    page.locator("#wage").fill(str(run("return toCur(wageDemand(P(testPid)))")))
    page.select_option("#terms", "starts")
    assert "Samlet spillerløn" in page.inner_text("#offerSummary")
    click("submitwage")
    assert page.locator(".welcomeStats").is_visible()
    assert page.locator(".reward strong").text_content() == run("return fullname(P(testPid))")
    page.locator(".reward").click()
    run("""
      const p=P(window.testPid);
      if(p.nation!==window.oldNation)throw Error("nationality");
      if(!isMine(p)||p.sellTo!==6||!U().promises.length)throw Error('clause');
      const bal=clubById(6).balance; transfer(p,7,50000);
      if(clubById(6).balance-bal!==10000)throw Error('sell-on payment');
    """)
    run("""
      genWorld('dk'); startCareer(1,'Test'); closeIntake(); S.week=1;
      startMatch(nextFix()); clearTimeout(MT);
      const [vet,kid]=M.on.u.map(x=>P(x.id));
      vet.history=[{c:vet.club,s:0,n:99,g:0,a:0,b:0,w:1}];
      kid.academyClub=kid.club;
      M.g.u=1; M.ev=[{s:'u',p:kid.id,min:78}];
      finishMatch();
      const msg=S.inbox.find(m=>m.type==='result');
      if(!msg?.body.includes('100 kampe for klubben') || msg.body.includes('Mål i debuten') ||
        msg.data?.rep == null || !U().reps.some(r=>r.id===msg.data.rep)) throw Error('result milestone or report link');
    """)
    run("genWorld('dk'); startCareer(1,'Test'); closeIntake(); S.week=1; closeModal(); VIEW='home'; renderHub()")
    nav("transfers")
    page.locator("summary", has_text="Spejderopgave").click()
    page.select_option("#findCountry", "es")
    page.select_option("#findPos", "FW")
    page.select_option("#findKey", "sho")
    page.select_option("#findWeeks", "3")
    click("findPlayers")
    run("""
      recruitWeek(); recruitWeek();
      if(U().found.length || U().assignment.left!==1)throw Error('duration');
      recruitWeek(); renderView();
      if(U().found.length!==4 || S.clubs.length!==24)throw Error('report');
      for(const p of U().found.map(P)){
        if(p.nation!=='es'||p.pos!=='FW'||p.age>23||askingPrice(p)>1500000||!loanTerms(p).no)throw Error('foreign filter');
      }
      window.testPid=U().found[0]; myClub().balance=1e8;
      if(!save()||!loadSave().abroad[P(testPid).club])throw Error('foreign save');
      if(document.querySelectorAll('.scoutResult').length!==4)throw Error('report rows');
    """)
    page.locator(".scoutResult").first.click()
    page.locator(".pcard [data-act=bid]").click()
    page.fill("#fee","999999999")
    assert page.locator("[data-act=submitbid]").is_disabled()
    assert "mangler" in page.inner_text("#offerSummary")
    page.fill("#fee",str(run("return toCur(askingPrice(P(testPid)))")))
    click("submitbid")
    page.fill("#wage",str(run("return toCur(wageDemand(P(testPid)))")))
    assert "Samlet spillerløn" in page.inner_text("#offerSummary")
    click("submitwage")
    assert page.locator(".welcomeStats").is_visible()
    assert page.locator(".reward strong").text_content() == run("return fullname(P(testPid))")
    page.locator(".reward").click()
    run("""
      const p=P(testPid), b=foreignClub('it',0), cash=myClub().balance;
      if(!isMine(p)||p.nation!=='es')throw Error('foreign purchase');
      mail('Bud','Test','offer',{pid:p.id,club:b.id,fee:100000,done:false});
      ACT.offer({id:S.inbox[0].id,ok:'1'});
      if(p.club!==b.id||myClub().balance!==cash+100000||p.nation!=='es')throw Error('foreign sale');
    """)
    run("""
      HM.off=true;
      for(const [country,id,k,count] of [['dk',0,0,8],['dk',1,1,6],['us',0,2,5]]){
       genWorld(country);startCareer(id,'Test');closeIntake();S.week=1;VIEW='home';closeModal();renderHub();
       const t=S.intl;
       if(t.weeks.some(w=>S.cup.weeks.includes(w))||new Set(t.weeks).size!==8)throw Error('calendar');
       let n=0;
       for(const w of t.weeks){
        S.week=w;
        const f=nextFix();
        if(f?.intl==null)continue;
        if(f.intl!==k&&f.intl!==3)throw Error('competition');
        VIEW='prematch'; renderHub();
        startMatch(f);clearTimeout(MT);
        if(M.on.o.length!==11)throw Error('visitors');
        M.g.u=M.g.o=0; // startMatch runs a tick before the scripted draw.
        if(f.group!=null && n===0){
          fullTime();if(M.phase!=='ft')throw Error('group draw');
        }else if(f.neutral){
          fullTime();if(!M.et)throw Error('knockout');
          M.pens={u:5,o:4};
        }else M.g.u=4;
        finishMatch();
        const cup=document.querySelector('.titleCup');
        if(!!cup!==!!f.neutral)throw Error('final celebration');
        if(cup)cup.click();
        closeModal();n++;
        if(S.week!==w||nextFix()?.intl!=null)throw Error('week');
       }
       if(n!==count||t.winners[k]!==id||t.winners[3]!==id||U().trophies.length!==2)throw Error('winners '+country+n);
      }
    """)
    run("""
      genWorld('dk'); startCareer(3,'Test'); closeIntake(); S.week=6;
      U().sacked=true; manager().games=5; manager().titles=['Tidligere titel'];
      const veteran=clubPlayers(3)[0];
      veteran.history=[{c:3,s:1,n:99,g:5,a:0,b:1}];
      veteran.contract=4; veteran.age=24;
      appearance(veteran,1,0);
      window.veteranId=veteran.id;
      const kid=clubPlayers(3)[1]; kid.age=19;
      for(let i=0;i<12;i++)awardAppearance(kid,1,9);
      if(seasonHonours(myClub()).length!==3 || !clubHonours(myClub()).includes(fullname(veteran)))throw Error('honours');
      if(!rivalry({h:3,a:7})||rivalry({h:3,a:4}))throw Error('rival');
      window.prevClub=myClub().name;
      window.jobTarget=foreignJobs()[0];
      gameOver();
    """)
    page.locator('[data-act=job][data-id="%s"]' % run('return jobTarget.id')).click()
    click("acceptJob")
    run("""
      S=loadSave();
      if(S.nation!=='es'||S.week!==0||S.season!==2||U().sacked||myClub().name!==jobTarget.name||
         manager().games!==5||manager().titles.length!==1||foreignJobs().length||
         !clubById(manager().clubs[0]).name.includes(prevClub))throw Error('foreign job');
      if(S.clubs.length!==24||S.europe.league.length!==10||S.cup.s!==2||U().xi.filter(Boolean).length!==11)
        throw Error('new league');
      const previous=manager().clubs[0];
      visitingSquad(previous);
      if(!clubPlayers(previous).some(p=>p.id===veteranId)||clubById(previous).records.legends[veteranId].games<100||
          S.worldNews.length!==4)throw Error('former club');
      const imported=parseImport(exportText());
      if(imported.err||imported.s.manager.clubs.length!==2)throw Error('job import');
      closeIntake(); S.week=1; renderHub(); startMatch(nextFix());clearTimeout(MT);
      if(M.on.o.length!==11)throw Error('new opponent');
    """)
    run("""
      M=null; document.body.classList.remove('inmatch'); document.getElementById('matchroot').innerHTML='';
      genWorld('dk'); startCareer(1,'Test'); closeIntake(); S.week=1;
      closeModal(); VIEW='club';renderHub();myClub().balance=1e8;
    """)
    click("acadup")
    assert page.locator(".reward").is_visible()
    page.locator(".reward").click()
    click("visitAcademy")
    assert run("return VIEW==='grounds' && HSEL==='academy' && academyLv()===2")
    run("""
      const levels=new Set();
      for(let lv=1;lv<=5;lv++){
        U().academy=lv;
        levels.add(mapSVG(myClub(),0,0));
      }
      if(levels.size!==5)throw Error('academy map');
      for(const country of ['dk','en']){
        genWorld(country);startCareer(1,'Test');closeIntake();
        for(let lv=1;lv<=5;lv++){
          U().academy=lv;U().region=2;
          const cash=myClub().balance;
          let visits=0;
          for(S.week=1;S.week<=seasonWeeks();S.week++){
            academyVisit();
            const I=U().intake;
            if(!I)continue;
            if(I.until===S.week)continue;
            visits++;
            if(I.ps.length!==2||I.places!==1||!signYouth(I.ps[0].id)||signYouth(I.ps[1].id)||unsignYouth(I.ps[0].id))throw Error('extra contract');
            if(visits===1){save();S=loadSave();}
          }
          if(visits!==lv-1||U().intake||cash!==myClub().balance)throw Error('academy dates');
        }
      }
      S.week=1;VIEW='home';renderHub();
      const p=clubPlayers(1).find(p=>p.pos==='DF');p.a.tac=19;p.pot=99;
      const card={t:'attr',k:'tac',v:3};U().cards=[card];CSEL=cardKey(card);
      ACT.cuse({id:p.id});
      if(p.a.tac!==20||myCards().length||document.querySelector('.rewardScore em').textContent!=='+1')throw Error('gain');
      document.querySelector('.reward').click();
    """)
    page.close()
    assert not errors, errors
    print(width, height, "quickMatch goals per game", results)


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    handler = partial(SilentHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"), args=["--enable-unsafe-swiftshader"])
        for size in [(1400, 900), (844, 390)]:
            check(browser, f"http://127.0.0.1:{server.server_port}/", *size)
        browser.close()
        server.shutdown()
