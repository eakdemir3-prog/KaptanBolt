# Mağara ağzı → flaş → ayrı tünel alanı → çıkış (Mario borusu gibi). Tünelde dış arka plan gizlenir, kamera tünel sınırında kalır;
# çıkışta Bolt tepenin öbür yanında belirir. Bitiş tünelinde (9) çıkış bölüm sonu.
from playwright.sync_api import sync_playwright
res=[]
def check(n,c,info=''): res.append(c); print(('PASS ' if c else 'FAIL ')+n, info)
W="const wt=async(s)=>{const t0=KB2.G.t; while(KB2.G.t-t0<s) await new Promise(r=>setTimeout(r,25));};"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_context(viewport={"width":915,"height":412},has_touch=True,is_mobile=True).new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://127.0.0.1:5180/"); pg.wait_for_function("KB2.G.state==='menu'",timeout=90000)
    ev=pg.evaluate
    ev("KB2.load(14); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+W+""" const c=KB2.L.cliffs[0], p=KB2.player, I=KB2.input, G=KB2.G; KB2.tp(c.x0-3); await wt(0.3); const h0=G.hearts;
      I.right=true; const T0=G.t; let fl=0; while(!G.zone && G.t-T0<5){ fl=Math.max(fl, +document.getElementById('flash').style.opacity||0); await wt(0.02);} I.right=false; await wt(0.8);
      const z=G.zone; const inZ=z && p.x>=z.x0 && p.x<=z.x1; res([!!z, inZ, fl>0.5, KB2.G.cp && KB2.G.cp.x>z.x0, +p.x.toFixed(1)]); })""")
    check("14: kemere yürüyünce flaşla tünel alanına geçilir, kontrol noktası tünel başı", r[0] and r[1] and r[2] and r[3], r)
    r=ev("""new Promise(async res=>{"""+W+""" const z=KB2.G.zone, p=KB2.player; p.x=z.x1-2; p.y=z.y+0.05; p.vy=0; await wt(0.3); KB2.input.right=true; const T0=KB2.G.t; while(KB2.G.zone && KB2.G.t-T0<4) await wt(0.03); await wt(0.7); KB2.input.right=false;
      const c=KB2.L.cliffs[0]; res([!KB2.G.zone, p.x>c.x1, p.x<KB2.L.mainW, KB2.G.state]); })""")
    check("14: tünel çıkışından tepenin öbür yanına çıkılır, oyun devam eder", r[0] and r[1] and r[2] and r[3]=='play', r)
    ev("KB2.load(9); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+W+""" const c=KB2.L.cliffs[0], p=KB2.player, I=KB2.input, G=KB2.G; G.cages=KB2.ents.cages.length; KB2.tp(c.x0-2); I.right=true; const T0=G.t; while(!G.zone && G.t-T0<5) await wt(0.03); await wt(0.5);
      const z=G.zone; p.x=KB2.L.end.x-2; p.y=KB2.L.end.y+0.05; p.vy=0; const T1=G.t; while(G.state==='play' && G.t-T1<5) await wt(0.05); I.right=false; res([c.finish, !!z, KB2.L.end.x>z.x0, G.state]); })""")
    check("9: bitiş tüneli: içerdeki bitişe ulaşınca bölüm biter", r[0] and r[1] and r[2] and r[3]!='play', r)
    ev("KB2.load(14); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+W+""" const c=KB2.L.cliffs[0], p=KB2.player, I=KB2.input, G=KB2.G, o=[];
      const walk=async(d,cond,lim=5)=>{ I.right=d>0; I.left=d<0; const T=G.t; while(!cond() && G.t-T<lim) await wt(0.02); I.right=I.left=false; await wt(0.9); };
      KB2.ents.enemies.forEach(e=>{e.alive=false; if(e.m) e.m.visible=false});
      KB2.tp(c.x0-3); await wt(0.3); await walk(1,()=>!!G.zone); await walk(-1,()=>!G.zone); o.push(!G.zone && p.x<c.x0);
      await walk(1,()=>!!G.zone); o.push(!!G.zone); const z=G.zone; p.x=z.x1-2; await wt(0.2); await walk(1,()=>!G.zone);
      await walk(-1,()=>!!G.zone); o.push(!!G.zone && p.x>z.x0); res(o)})""")
    check("14: tünelden geri yürüyünce girişten dışarı çıkılır, tekrar girilir; çıkıştan geri yürüyünce tünele dönülür", all(r), r)
    check("JS hatası yok", not errs, errs[:3])
    print(f"{sum(res)}/{len(res)}")
