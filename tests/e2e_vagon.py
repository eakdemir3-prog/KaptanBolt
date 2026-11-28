# Raylı vagon: 104, 113, 118'de Bolt vagona biner, vagon kendi gider; bot yalnızca ray bitince/yükselince zıplar.
# Sonunda Bolt karşı kıyıya fırlar; yolculukta altınlar toplanır, düşerse kontrol noktasında vagon başa döner.
from playwright.sync_api import sync_playwright
res=[]
def check(n,c,info=''): res.append(c); print(('PASS ' if c else 'FAIL ')+n, info)
BOT="""new Promise(async res=>{ const G=KB2.G, I=KB2.input; const R0=KB2.L.rides[0]; const p=KB2.player; KB2.tp(R0.cx0-3); await new Promise(r=>setTimeout(r,300));
  I.right=true; const c0=G.coins; let rode=false, t0=G.t, maxX=0;
  while (G.t-t0<40) { const R=G.ride; if(R){ rode=true; const up=R.rails.some(r=>r.y>R.cy+0.3&&r.x0>R.cx&&r.x0<R.cx+2.2) && !R.rails.some(r=>Math.abs(r.y-R.cy)<0.01&&r.x1>R.cx+3.5&&r.x0<=R.cx+0.5);
      const gap=!R.rails.some(r=>r.y<=R.cy+0.01&&R.cx+1.0>=r.x0-0.5&&R.cx+1.0<=r.x1+0.5)&&R.cx<R.x1-1.5;
      if(!R.air&&(up||gap)){ I.jump=true; I.jumpPressed=true; } else if(R.air && R.vy<=0) I.jump=false; }
    else if(rode){ I.jump=false; if(p.ground) break; }
    maxX=Math.max(maxX,p.x); await new Promise(r=>setTimeout(r,16)); }
  I.right=false; I.jump=false; res([rode, !G.ride, +p.x.toFixed(1), R0.x1, G.coins-c0, G.hearts, R0.done]); })"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_context(viewport={"width":915,"height":412},has_touch=True,is_mobile=True).new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://127.0.0.1:5180/"); pg.wait_for_function("KB2.G.state==='menu'",timeout=90000)
    for lv in (104,113,118):
        pg.evaluate(f"KB2.load({lv}); 0"); pg.wait_for_timeout(600)
        r=pg.evaluate(BOT)
        check(f"{lv}: vagona bindi, sonuna kadar gitti ve karşıya indi", r[0] and r[1] and r[2]>r[3] and r[6] and r[5]==3, r)
        check(f"{lv}: yolculukta altın toplandı", r[4]>=5, r[4])
    # düşünce: vagon başa döner
    pg.evaluate("KB2.load(104); 0"); pg.wait_for_timeout(600)
    r=pg.evaluate("""new Promise(async res=>{ const G=KB2.G, I=KB2.input, R0=KB2.L.rides[0], p=KB2.player; KB2.tp(R0.cx0-3); G.cp={x:R0.cx0-4,y:R0.cy0}; await new Promise(r=>setTimeout(r,300)); I.right=true; const t0=G.t;
      while(G.t-t0<12 && !(G.hearts<3)) await new Promise(r=>setTimeout(r,30)); I.right=false; await new Promise(r=>setTimeout(r,500)); res([G.hearts, !G.ride, +R0.cx.toFixed(1), R0.cx0, R0.done]) })""")
    check("zıplamazsan boşluğa düşersin: 1 can gider, vagon başa döner", r[0]==2 and r[1] and abs(r[2]-r[3])<0.01 and not r[4], r)
    check("JS hatası yok", not errs, errs[:3])
    print(f"{sum(res)}/{len(res)}")
