"""Run python tools/check_physics.py. Controlled shots measure balance, not human conversion."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from check_career import SilentHandler


def check(page):
    page.evaluate("""()=>{
      HM.off=true; genWorld('dk');
      startCareer(1,'Test'); VIEW='training'; renderHub();
      practiceStart('pen'); cancelAnimationFrame(HRAF);
      hlRender=()=>{};
    }""")
    print(page.evaluate("""()=>{
      const results={};
      for(const key of ['pen','one','three','fk']){
        const counts=results[key]={};
        M.practice.key=key;
        for(let i=0;i<120;i++){
          seed=i+777; practiceTry(); cancelAnimationFrame(HRAF); H.wait=false;
          const x=34+(i%2?1:-1)*[0,1.6,2.4,2.9,3.2][Math.floor(i/2)%5];
          shoot(H.ball.owner,{x,z:i%3===0?1.8:0.6},false,0);
          for(let j=0;j<420&&!H.over&&!H.ball.owner;j++) hlUpdate(1/120);
          if(![H.ball.x,H.ball.y,H.ball.z].every(Number.isFinite)) throw Error('invalid flight');
          const k=H.res?.kind||(H.ball.owner?'rebound':'loose');
          counts[k]=(counts[k]||0)+1;
        }
      }
      return results;
    }"""))
    page.evaluate("""()=>{
      function check(ok,msg){ if(!ok) throw Error(msg); }
      function reset(key='one'){
        M.practice.key=key; practiceTry(); cancelAnimationFrame(HRAF); H.wait=false;
        return H.ball;
      }
      const make=()=>({x:0,y:20,z:0,vx:8,vy:0,vz:0,curl:0});
      let b=make();
      for(let i=0;i<360;i++) integrate(b,1/120);
      check(!b.vx && Math.abs(b.x-32/FRIC)<1e-6,'rolling distance');
      const fly=()=>({...make(),z:1,vz:3,curl:5});
      const a=fly(),c=fly();
      for(let i=0;i<120;i++) integrate(a,1/120);
      for(let i=0;i<30;i++) integrate(c,1/30);
      check(a.y>20 && a.z>0 && d2(a,c)<0.02 && Math.abs(a.z-c.z)<0.001,'curve and bounce');
      for(const x of [GL,GR,34]){
        b=reset('pen');
        const bar=x===34;
        Object.assign(b,{owner:null,x,y:0.2,z:bar?BAR-BALL_RADIUS:1,vy:-32});
        H.all.find(e=>e.gk).x=28;
        ballStep(1/60);
        check(H.res?.kind==='miss' && b.vy>0 && H.banner.includes(bar?'overligger':'stolpe'),'frame');
      }
      // Move a defender after release. Identical kicks must have different outcomes.
      for(const block of [true,false]){
        b=reset('three');
        shoot(b.owner,{x:34,z:0.6},false,0);
        Object.assign(b,{x:34,y:2,z:0.5,vx:0,vy:-30,vz:0,curl:0});
        for(const e of H.all) e.x=20;
        const d=H.all.find(e=>e.side==='d'&&!e.gk);
        d.y=1; if(block)d.x=34;
        for(let i=0;i<12 && H.shot&&!H.over;i++) ballStep(1/120);
        check(block ? H.rebound && b.vy>0 : H.res?.kind==='goal','live defender');
      }
      // Compare a curling, bouncing shot to the live 120 Hz flight.
      const curved={x:34,y:12,z:0.6,vx:1,vy:-19,vz:-4,curl:6};
      const forecast=keeperCrossing(curved,1);
      check(curved.y===12 && forecast?.z>0,'keeper reads bounce without moving ball');
      const live={...curved};
      while(live.y>1 && live.vy<0) integrate(live,1/120);
      check(Math.abs(live.x-forecast.x)<0.06 && Math.abs(live.z-forecast.z)<0.06,'keeper forecast');
      b=reset();
      const keeper=H.all.find(e=>e.gk);
      Object.assign(keeper,{x:34,y:1,vx:0,vy:0});
      Object.assign(b,{owner:null,x:35,y:11,z:0,vx:0,vy:-21,vz:0,curl:0});
      H.shot={react:H.t};
      readShot(keeper);
      check(!keeper.dive && keeper.tx>34,'step before diving');
      H.t+=0.1; b.y=4;
      readShot(keeper);
      const dive=keeper.dive;
      check(dive?.side===1 && !dive.high,'low dive');
      b.x=32; H.t+=0.1; readShot(keeper);
      check(keeper.dive===dive && dive.side===1,'committed dive');
      for(const near of [true,false]){
        b=reset('pen');
        shoot(b.owner,{x:34,z:1},false,0);
        const gk=H.all.find(e=>e.gk);
        readShot(gk); check(!gk.dive,'premature dive');
        gk.x=near?34:30;
        Object.assign(b,{x:34,y:1,z:0.5,vx:0,vy:-20,vz:0,curl:0});
        for(let i=0;i<10&&!H.over;i++) ballStep(1/120);
        check(H.res?.kind===(near?'saved':'goal'),'keeper reach');
      }
      b=reset('three');
      const passer=b.owner, receiver=H.ents.find(e=>e.side==='a' && e!==passer);
      const target={mode:'ground', x:24, y:17};
      receiver.runPath=[target];
      userAction('tap',target);
      check(H.windup?.space===target && !H.dribT,'tap into space');
      for(let i=0;i<21;i++) hlUpdate(1/120);
      check(H.kick?.to===receiver && H.kick.space===target && b.vx<0 && b.vy<0,'through pass');
      b=reset('pen'); H.wait=true;
      userAction('tap',target);
      check(H.wait && !H.windup,'penalty tap');
      b=reset();
      H.all.find(e=>e.gk).x=30;
      Object.assign(b,{owner:null,x:34,y:0.01,z:0.5,vy:-10});
      ballStep(1/120); check(!H.over,'partial crossing');
      ballStep(1/120); check(H.res?.kind==='goal','whole ball');
      // A runner moving toward the pass must get there before one running away.
      b=reset('three');
      const runner=H.ents.find(e=>e.side==='d'&&!e.gk);
      Object.assign(b,{owner:null,x:34,y:20,vx:0,vy:0});
      Object.assign(runner,{x:30,y:20,vx:5,vy:0});
      const toward=interceptFor(runner).need;
      runner.vx=-5;
      check(toward<interceptFor(runner).need,'interception momentum');
      for(const speed of [8,34]){
        b=reset(); const e=b.owner;
        Object.assign(b,{owner:null,x:e.x+0.3,y:e.y,vx:speed});
        contacts();
        check(speed===8 ? b.owner===e : !b.owner && b.vx>0 && b.vx<speed,'first touch');
      }
      b=reset();
      H.all.find(e=>e.gk).x=30;
      Object.assign(b.owner,{x:34,y:0.7,vy:-4});
      Object.assign(b,{x:34,y:0.1});
      userAction('tap',{mode:'goal',x:34,z:1});
      check(!H.dribT,'no dribble on tap');
      const plan=kickPlan({c:b.owner,O:b,ux:0,uy:-1,P:1,drib:true});
      dribGo(b.owner,plan.T);
      check(H.dribT.y<0,'full pull through goal');
      for(let i=0;i<15&&!H.over;i++){b.owner.y-=4/120;ballStep(1/120);}
      check(H.res?.carried && H.res.kind==='goal','carry over line');
    }""")


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(SilentHandler, directory=str(root))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"))
        page = browser.new_page()
        page.add_init_script("let seed=123456; Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)")
        page.goto(f"http://127.0.0.1:{server.server_port}/")
        check(page)
        browser.close()
        server.shutdown()
