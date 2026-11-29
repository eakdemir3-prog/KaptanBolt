# Gizli yeraltı geçidi (2: sahte duvar, 7: çatlak duvar): dışarıdan sıradan tepe; duvardan girilir, kuyudan inilir,
# sol kolda sandık, sağ kolda altın/kalp; çıkış yayıyla tepenin üstüne fırlanır. Toprak yalnızca Bolt çevresinde açılır.
from playwright.sync_api import sync_playwright
res=[]
def check(n,c,info=''): res.append(c); print(('PASS ' if c else 'FAIL ')+n, info)
W="const wt=async(s)=>{const t0=KB2.G.t; while(KB2.G.t-t0<s) await new Promise(r=>setTimeout(r,25));};"
RUN="""new Promise(async res=>{"""+W+""" const u=KB2.L.unders[0], p=KB2.player, I=KB2.input, G=KB2.G; const out=[];
  KB2.tp(u.x0-2); await wt(0.4); out.push(G.chest===false && !KB2.ents.unders[0].found);
  if (KB2.L.iceb.size) { p.face=1; G.ch=3; I.fire=true; await wt(0.5); I.fire=false; await wt(0.3); }
  I.right=true; while(p.x<u.enter+3.8 && G.t<1e9) await wt(0.03); I.right=false; await wt(1.0);
  out.push(+p.y.toFixed(1), u.yBot, +KB2.REVEAL.p.w.toFixed(2));
  I.left=true; while(p.x>u.x0+1.2) await wt(0.03); I.left=false; await wt(0.4); out.push(G.chest);
  const c0=G.coins; I.right=true; let t0=G.t; while(G.t-t0<6 && p.y<u.yTop-0.1) await wt(0.03); I.right=false; await wt(1.5);
  out.push(G.coins-c0, +p.y.toFixed(1), u.yTop, +KB2.REVEAL.p.w.toFixed(2), G.hearts); res(out); })"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_context(viewport={"width":915,"height":412},has_touch=True,is_mobile=True).new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://127.0.0.1:5180/"); pg.wait_for_function("KB2.G.state==='menu'",timeout=90000)
    for lv in (2,7):
        pg.evaluate(f"KB2.load({lv}); 0"); pg.wait_for_timeout(600)
        r=pg.evaluate(RUN)
        check(f"{lv}: duvardan girilir, kuyudan aşağı inilir, toprak Bolt çevresinde açılır", r[0] and abs(r[1]-r[2])<0.05 and r[3]>0.8, r)
        check(f"{lv}: sol kolda sandık", r[4], r)
        check(f"{lv}: sağ kolda altınlar, çıkış yayıyla tepenin üstüne çıkılır, görünüm kapanır", r[5]>=5 and r[6]>=r[7]-0.05 and r[8]<0.2, r)
    # dışarıdan: tepe üstünde yürünür, görünüm kapalı
    pg.evaluate("KB2.load(2); 0"); pg.wait_for_timeout(600)
    r=pg.evaluate("""new Promise(async res=>{"""+W+""" const u=KB2.L.unders[0], p=KB2.player; p.x=u.enter+2; p.y=u.yTop+0.05; p.vy=0; await wt(0.5); res([+p.y.toFixed(2), u.yTop, p.ground, KB2.REVEAL.p.w]); })""")
    check("2: tepenin üstünden ana yol geçer (yeraltı görünmez)", abs(r[0]-r[1])<0.05 and r[2] and r[3]<0.05, r)
    check("JS hatası yok", not errs, errs[:3])
    print(f"{sum(res)}/{len(res)}")
