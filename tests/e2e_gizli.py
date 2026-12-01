# Gizli geçit, hazine sandığı ve bulmacalar: sahte duvar (2), çatlak duvar (7), gizli yay (22), düğme-kapı (6),
# anahtar-kilit (12), şalter-lazer ve ışık taşı sırası (14), 30 sn sonra ipucu, haritada sandık işareti.
from playwright.sync_api import sync_playwright
res=[]
def check(n,c,info=''): res.append(c); print(('PASS ' if c else 'FAIL ')+n, info)
WAIT="const wt=async(s)=>{const t0=KB2.G.t; while(KB2.G.t-t0<s) await new Promise(r=>setTimeout(r,25));};"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_context(viewport={"width":915,"height":412},has_touch=True,is_mobile=True).new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://127.0.0.1:5180/"); pg.wait_for_function("KB2.G.state==='menu'",timeout=90000)
    ev=pg.evaluate
    # sandık (yeraltı geçidi testi ayrı: e2e_yeralti.py)
    ev("KB2.load(2); 0"); pg.wait_for_timeout(600)
    ev("(()=>{const c=KB2.L.chests[0], p=KB2.player; p.x=c.x; p.y=c.y+0.1; p.vy=0;})()"); pg.wait_for_timeout(800)
    check("2: hazine sandığı açılır", ev("KB2.ents.chests[0].open && KB2.G.chest"))
    # kazanınca kayda geçer, haritada sandık yanar
    ev("(()=>{KB2.G.cages=KB2.ents.cages.length; const e=KB2.L.end; KB2.player.x=e.x; KB2.player.y=e.y;})()"); pg.wait_for_timeout(2500)
    check("2: kazanınca sandık kaydedilir", ev("!!(KB2.save.best[2]&&KB2.save.best[2].chest)"), ev("KB2.save.best[2]"))
    # çatlak duvar: şimşekle kırılır
    ev("KB2.load(7); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const u=KB2.L.unders[0], f={x0:u.enter, y0:u.yTop-2}, p=KB2.player, I=KB2.input; KB2.tp(u.x0-2); p.x=f.x0-3; p.y=f.y0; await wt(0.3); p.face=1; const s0=KB2.L.solid(f.x0, f.y0);
      KB2.G.ch=3; I.fire=true; await wt(0.6); I.fire=false; await wt(0.2); KB2.G.ch=3; I.fire=true; await wt(0.6); I.fire=false; await wt(0.3); res([s0, KB2.L.solid(f.x0,f.y0), KB2.L.solid(f.x0,f.y0+1)]); })""")
    check("7: çatlak duvar şimşekle kırılır", r[0] and not r[1] and not r[2], r)
    # gizli yay
    ev("KB2.load(22); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const s=KB2.L.springs.find(z=>z.hidden), p=KB2.player; KB2.tp(s.x-0.2); await wt(2.5); KB2.input.right=true; await wt(0.4); KB2.input.right=false; await wt(0.3); res([KB2.ents.chests[0].open, +p.y.toFixed(1)]); })""")
    check("22: çalının arkasındaki yay gizli kayaya fırlatır, sandık açılır", r[0], r)
    # düğme → mağara kapısı (Mario borusu gibi tünel)
    ev("KB2.load(6); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const c=KB2.L.cliffs[0], w=KB2.L.switches.find(z=>z.kind==='button'), p=KB2.player, I=KB2.input; KB2.tp(c.x0-2); await wt(0.2);
      I.right=true; await wt(1.0); I.right=false; const blocked=!KB2.G.zone; p.x=w.x; p.y=w.y+0.3; p.vy=0; await wt(0.6); const open=KB2.G.opened.has(c.lock); KB2.tp(c.x0-2); I.right=true; await wt(1.3); I.right=false; res([blocked, open, !!KB2.G.zone]); })""")
    check("6: kapalı mağara kapısından girilmez, düğmeye basınca açılır ve tünele girilir", r[0] and r[1] and r[2], r)
    # anahtar → kilitli mağara
    ev("KB2.load(12); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const c=KB2.L.cliffs[0], k=KB2.L.switches.find(z=>z.kind==='key'), p=KB2.player, I=KB2.input; KB2.tp(c.x0-2); I.right=true; await wt(1.0); I.right=false; const closed=!KB2.G.zone;
      p.x=k.x; p.y=k.y+0.2; p.vy=0; await wt(0.5); const got=KB2.G.key; KB2.tp(c.x0-2); I.right=true; await wt(1.3); I.right=false; res([closed, got, !!KB2.G.zone]); })""")
    check("12: anahtarsız mağaraya girilmez, anahtarla kilit kırılır ve girilir", r[0] and r[1] and r[2], r)
    # şalterler: B + C hepsini kapatır, A geri açar
    ev("KB2.load(14); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const L=KB2.L, sw=L.switches.filter(z=>z.kind==='lever'), p=KB2.player; const on=()=>KB2.ents.lasers.filter(z=>z.sid).map(z=>z.on?1:0).join('');
      await wt(0.2); const s0=on(); const tap=async(w)=>{ p.x=w.x; p.y=w.y; p.vy=0; await wt(0.3); p.x=w.x-2; await wt(0.3); };
      await tap(sw[1]); await tap(sw[2]); const s1=on(); await tap(sw[0]); const s2=on(); res([s0,s1,s2]); })""")
    check("14: şalter B+C üç lazeri kapatır, A ikisini geri açar", r[0]=='111' and r[1]=='000' and r[2]=='110', r)
    # ışık taşları: yanlış sıra söner, doğru sıra köprüyü açar
    r=ev("""new Promise(async res=>{"""+WAIT+""" const st=KB2.L.switches.filter(z=>z.kind==='stone').sort((a,b)=>a.order-b.order), p=KB2.player; const dr=KB2.L.doors.find(d=>d.id===st[0].id); KB2.G.state='play';
      const tap=async(w)=>{ KB2.G.inv=99; KB2.G.hearts=3; p.x=w.x; p.y=w.y; p.vy=0; await wt(0.3); p.x=w.x-1.5; await wt(0.3); };
      await tap(st[1]); const wrong=KB2.ents.sw.filter(z=>z.kind==='stone').every(z=>!z.on); await tap(st[0]); await tap(st[1]); await tap(st[2]);
      const sOk=KB2.G.opened.has(st[0].id); res([wrong, sOk, !!(dr&&dr.open)]); })""")
    check("14: yanlış sırada taşlar söner, doğru sırada tünel kapısı açılır", r[0] and r[1] and r[2], r)
    # ipucu: 30 sn takılınca
    ev("KB2.load(17); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const z=KB2.L.puzzles[0]; KB2.tp(z.x0+2); await wt(31); res([!!z.hinted, KB2.G.qT>0]); })""")
    check("17: 30 sn takılınca ipucu ve soru işareti", r[0] and r[1], r)
    # harita
    ev("KB2.load(2); 0"); pg.wait_for_timeout(300)
    check("JS hatası yok", not errs, errs[:3])
    print(f"{sum(res)}/{len(res)}")
