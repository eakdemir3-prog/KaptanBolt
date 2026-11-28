# Boss sabit döngüsü: Bolt arenanın solunda da sağında da dursa boss aynı sırayla aynı hareketleri yapar
# (Bolt'a göre karar vermez); her turda tek açık an (yorgun/sersem) vardır; %66'da döngüye yeni hareket eklenir.
from playwright.sync_api import sync_playwright
res=[]
def check(n,c,info=''): res.append(c); print(('PASS ' if c else 'FAIL ')+n, info)
SEQ="""(side)=>new Promise(async res=>{ const wt=async(s)=>{const t0=KB2.G.t; while(KB2.G.t-t0<s) await new Promise(r=>setTimeout(r,25));};
  const b=KB2.ents.boss, p=KB2.player; KB2.tp(b.x0+3); await wt(0.2); KB2.G.inv=9999; const seq=[]; let last='';
  const t0=KB2.G.t; while(KB2.G.t-t0<32){ KB2.G.inv=9999; KB2.G.hearts=3; const x= side<0 ? b.x0+1.2 : b.x1-1.2; if(b.st!=='wait'){ p.x=x; p.y=b.y; p.vy=0; }
    const tag=b.st+(b.st==='walk'||b.st==='crouch'?':'+Math.round(b.tx??b.lx1??0):''); if(b.st!==last){ seq.push(b.st); last=b.st; } await wt(0.04); }
  res(seq); })"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg=b.new_context(viewport={"width":480,"height":240}).new_page(); errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://127.0.0.1:5180/"); pg.wait_for_function("KB2.G.state==='menu'",timeout=90000)
    ev=pg.evaluate
    for lv in (20, 40, 100, 140):
        seqs=[]
        for side in (-1, 1):
            ev(f"KB2.load({lv}); 0"); pg.wait_for_timeout(500)
            seqs.append(ev(f"({SEQ})({side})"))
        n=min(len(seqs[0]),len(seqs[1]), 12)
        check(f"{lv}: Bolt solda da sağda da aynı hareket sırası", seqs[0][:n]==seqs[1][:n] and n>=5, [' '.join(s[:12]) for s in seqs])
        vul='stun' if lv in (20,60) else 'tired'
        check(f"{lv}: döngüde açık an var", vul in seqs[0], seqs[0][:14])
    # %66'da yeni hareketler (kral: çift sıçrayış)
    ev("KB2.load(40); 0"); pg.wait_for_timeout(500)
    r=ev("""new Promise(async res=>{ const wt=async(s)=>{const t0=KB2.G.t; while(KB2.G.t-t0<s) await new Promise(r=>setTimeout(r,25));};
      const b=KB2.ents.boss, p=KB2.player; KB2.tp(b.x0+3); await wt(0.3); b.hp=Math.floor(b.max*0.6); b.phase=2; b.si=0; b.st='walk'; b.tx=b.x; b.t=0; KB2.G.inv=9999; const seq=[]; let last='';
      const t0=KB2.G.t; while(KB2.G.t-t0<25){ KB2.G.inv=9999; KB2.G.hearts=3; if(b.st!==last){ seq.push(b.st); last=b.st; } await wt(0.04);} res(seq); })""")
    lp=[i for i,s in enumerate(r) if s=='leap']
    check("40: 2. evrede peş peşe iki sıçrayış", any(r[i:i+5].count('leap')>=2 for i in lp), r[:16])
    check("JS hatası yok", not errs, errs[:3])
    print(f"{sum(res)}/{len(res)}")
