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
    # sahte duvar: dışarıdan opak, içeri yürünür, saydamlaşır, sandık açılır
    ev("KB2.load(2); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const f=KB2.L.fakes[0], I=KB2.input, p=KB2.player; KB2.tp(f.x0-3); await wt(0.3); const a0=KB2.ents.fakes[0].a; const c0=KB2.G.coins;
      I.right=true; while(p.x<f.x1-1.0 && KB2.G.t<9999) await wt(0.05); I.right=false; await wt(1.2);
      res([a0, +KB2.ents.fakes[0].a.toFixed(2), +p.y.toFixed(2), f.y0, KB2.ents.chests[0].open, KB2.G.chest, KB2.G.coins-c0]); })""")
    check("2: sahte duvarın içine yürünür, duvar saydamlaşır", r[0]>0.95 and r[1]<0.4 and abs(r[2]-r[3])<0.05, r)
    check("2: hazine sandığı açılır (+8 altın)", r[4] and r[5] and r[6]>=8, r)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const f=KB2.L.fakes[0], p=KB2.player; p.x=f.x0+1; p.y=f.y1+0.05; p.vy=0; p.ground=true; await wt(0.4); res([+p.y.toFixed(2), f.y1, p.ground]); })""")
    check("2: sahte duvarın üstünde de yürünür (ana yol)", abs(r[0]-r[1])<0.05 and r[2], r)
    # kazanınca kayda geçer, haritada sandık yanar
    ev("(()=>{KB2.G.cages=KB2.ents.cages.length; const e=KB2.L.end; KB2.player.x=e.x; KB2.player.y=e.y;})()"); pg.wait_for_timeout(2500)
    check("2: kazanınca sandık kaydedilir", ev("!!(KB2.save.best[2]&&KB2.save.best[2].chest)"), ev("KB2.save.best[2]"))
    # çatlak duvar: şimşekle kırılır
    ev("KB2.load(7); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const f=KB2.L.fakes[0], p=KB2.player, I=KB2.input; KB2.tp(f.x0-3); p.face=1; await wt(0.3); const s0=KB2.L.solid(f.x0, f.y0);
      KB2.G.ch=3; I.fire=true; await wt(0.6); I.fire=false; await wt(0.2); KB2.G.ch=3; I.fire=true; await wt(0.6); I.fire=false; await wt(0.3); res([s0, KB2.L.solid(f.x0,f.y0), KB2.L.solid(f.x0,f.y0+1)]); })""")
    check("7: çatlak duvar şimşekle kırılır", r[0] and not r[1] and not r[2], r)
    # gizli yay
    ev("KB2.load(22); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const s=KB2.L.springs.find(z=>z.hidden), p=KB2.player; KB2.tp(s.x-0.2); await wt(2.5); KB2.input.right=true; await wt(0.4); KB2.input.right=false; await wt(0.3); res([KB2.ents.chests[0].open, +p.y.toFixed(1)]); })""")
    check("22: çalının arkasındaki yay gizli kayaya fırlatır, sandık açılır", r[0], r)
    # düğme-kapı
    ev("KB2.load(6); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const d=KB2.L.doors[0], w=KB2.L.switches.find(z=>z.kind==='button'), p=KB2.player, I=KB2.input; KB2.tp(d.x-2); await wt(0.2);
      I.right=true; await wt(1.0); I.right=false; const blocked=p.x<d.x; p.x=w.x; p.y=w.y+0.3; p.vy=0; await wt(0.6); const open=d.open; KB2.tp(d.x-2); I.right=true; await wt(1.2); I.right=false; res([blocked, open, +p.x.toFixed(1), d.x]); })""")
    check("6: kapalı kapı yolu keser, düğmeye basınca açılır ve geçilir", r[0] and r[1] and r[2]>r[3]+0.5, r)
    # anahtar-kilit
    ev("KB2.load(12); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const d=KB2.L.doors[0], k=KB2.L.switches.find(z=>z.kind==='key'), p=KB2.player, I=KB2.input; KB2.tp(d.x-1.5); await wt(0.8); const closed=!d.open;
      p.x=k.x; p.y=k.y+0.2; p.vy=0; await wt(0.5); const got=KB2.G.key; KB2.tp(d.x-1.5); await wt(0.6); res([closed, got, d.open]); })""")
    check("12: anahtarsız kapı açılmaz, anahtarla açılır", r[0] and r[1] and r[2], r)
    # şalterler: B + C hepsini kapatır, A geri açar
    ev("KB2.load(14); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const L=KB2.L, sw=L.switches.filter(z=>z.kind==='lever'), p=KB2.player; const on=()=>KB2.ents.lasers.filter(z=>z.sid).map(z=>z.on?1:0).join('');
      await wt(0.2); const s0=on(); const tap=async(w)=>{ p.x=w.x; p.y=w.y; p.vy=0; await wt(0.3); p.x=w.x-2; await wt(0.3); };
      await tap(sw[1]); await tap(sw[2]); const s1=on(); await tap(sw[0]); const s2=on(); res([s0,s1,s2]); })""")
    check("14: şalter B+C üç lazeri kapatır, A ikisini geri açar", r[0]=='111' and r[1]=='000' and r[2]=='110', r)
    # ışık taşları: yanlış sıra söner, doğru sıra köprüyü açar
    r=ev("""new Promise(async res=>{"""+WAIT+""" const st=KB2.L.switches.filter(z=>z.kind==='stone').sort((a,b)=>a.order-b.order), p=KB2.player; const hb=KB2.L.hidbridges[0];
      const tap=async(w)=>{ p.x=w.x; p.y=w.y; p.vy=0; await wt(0.3); p.x=w.x-1.5; await wt(0.3); };
      await tap(st[1]); const wrong=KB2.ents.sw.filter(z=>z.kind==='stone').every(z=>!z.on); await tap(st[0]); await tap(st[1]); await tap(st[2]);
      const sOk=KB2.G.opened.has(st[0].id); const onW=KB2.L.oneway.some(s=>Math.abs(s.x0-hb.x0)<0.01&&Math.abs(s.y-hb.y)<0.01); res([wrong, sOk, onW]); })""")
    check("14: yanlış sırada taşlar söner, doğru sırada köprü belirir", r[0] and r[1] and r[2], r)
    # ipucu: 30 sn takılınca
    ev("KB2.load(17); 0"); pg.wait_for_timeout(600)
    r=ev("""new Promise(async res=>{"""+WAIT+""" const z=KB2.L.puzzles[0]; KB2.tp(z.x0+2); await wt(31); res([!!z.hinted, KB2.G.qT>0]); })""")
    check("17: 30 sn takılınca ipucu ve soru işareti", r[0] and r[1], r)
    # harita
    ev("KB2.load(2); 0"); pg.wait_for_timeout(300)
    check("JS hatası yok", not errs, errs[:3])
    print(f"{sum(res)}/{len(res)}")
