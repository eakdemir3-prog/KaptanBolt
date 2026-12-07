// Bölüm kurucu: levels.js'deki tarifleri oyunun kullandığı ızgaraya çevirir.
// Koordinatlar: 1 birim = 1 kare, y=0 en alt. "t" = üstünde durulan yüzeyin yüksekliği.
import { LEVELS } from './levels.js';
import { P, stepPlayer, newPlayer, coinHit } from './physics.js';
import { addExtras } from './extras.js';

// Bölüm tarifleri eski (3,3 kare) zıplamaya göre yazıldı: yükseklikler 2,5 kareye göre sıkıştırılır
const V = (t) => 2 + Math.round((t - 2) * 0.75);
const VF = (t) => 2 + (t - 2) * 0.75;

export function buildLevel(n) {
  const def = LEVELS[n - 1];
  const L = {
    n, name: def.name, world: Math.ceil(n / 20), chase: !!def.chase, dark: !!def.dark, w: 0, cols: [], plats: [], crates: new Map(), bridges: [], rafts: [], coins: [], enemies: [], cages: [],
    springs: [], spores: [], crumbles: [], sands: [], storms: [], ices: [], icicles: [], iceb: new Map(), belts: [], lasers: [], lights: [], thorns: [], hearts: [], owx: [], zq: [], zones: [], warps: [], cliffs: [], ceil: new Set(), vis: [], unders: [], tunnels: [], rides: [], secrets: [], chests: [], switches: [], doors: [], fakes: [], hidbridges: [], puzzles: [], bushes: [], star: null, signs: [], decos: [], vines: [], checkpoints: [], end: null, boss: null, start: { x: 2.5, y: 2 }, ship: false,
  };
  const b = {
    x: 0, at: 0, h: 2,
    ground(n, h = null) { b.at = b.x; b.h = h == null ? b.h : V(h); const hh = b.h; for (let i = 0; i < n; i++) L.cols[b.x++] = hh; return b; },
    groundW(n, hw) { b.at = b.x; b.h = hw; for (let i = 0; i < n; i++) L.cols[b.x++] = hw; return b; },
    gap(n) { if (n === 4) n = 3; b.at = b.x; for (let i = 0; i < n; i++) L.cols[b.x++] = 0; return b; },
    /** boşluk + üstünde ip köprü (yalnızca yukarıdan basılır) */
    bridge(n) { b.at = b.x; L.bridges.push({ x0: b.x - 0.2, x1: b.x + n + 0.2, y: b.h }); for (let i = 0; i < n; i++) L.cols[b.x++] = 0; return b; },
    /** yüzen kaya: üst yüzeyi t */
    plat(dx, t, w) { L.plats.push({ x: b.at + dx, y: V(t) - 1, w }); return b; },
    /** hareketli sal: axis 'x' ya da 'y', range kare, hız kare/sn */
    raft(dx, t, w, axis = 'x', range = 3, speed = 1.6) { L.rafts.push({ x: b.at + dx, t: V(t), w, axis, range: axis === 'y' ? Math.max(2, Math.round(range * 0.75)) : range, speed: speed * 0.8 }); return b; },
    row(dx, t, n, step = 1) { const y = Number.isInteger(t) ? V(t) : VF(t); for (let i = 0; i < n; i++) L.coins.push({ x: b.at + dx + i * step + 0.5, y: y + 0.75 }); return b; },
    /** gerçek zıplama eğrisi üzerinde para (koşarak, tuş basılı) */
    arc(dx, t, n, step = 0.9) {
      t = V(t); const RUN = P.RUN, GU = P.G_UP, GD = P.G_DOWN, H = P.JUMP_H, V0 = Math.sqrt(2 * GU * H), tu = V0 / GU; step *= RUN / 6.8;
      for (let i = 1; i <= n; i++) { const tt = (i * step) / RUN; const y = tt <= tu ? V0 * tt - 0.5 * GU * tt * tt : H - 0.5 * GD * (tt - tu) ** 2; L.coins.push({ x: b.at + dx + i * step, y: t + y + 0.6, arc: true }); }
      return b;
    },
    col(dx, t0, n) { const y0 = VF(t0); for (let i = 0; i < n; i++) L.coins.push({ x: b.at + dx + 0.5, y: y0 + 0.75 + i * 0.85 }); return b; },
    e(type, dx, t = null, range = null) { L.enemies.push({ type, x: b.at + dx + 0.5, t: t == null ? b.h : V(t), range: range && [b.at + range[0], b.at + range[1]] }); return b; },
    cage(dx, t = null, animal = null) { L.cages.push({ x: b.at + dx + 0.5, y: t == null ? b.h : V(t), animal }); return b; },
    spring(dx, t = null, kind = null) { L.springs.push({ x: b.at + dx + 0.5, y: t == null ? b.h : V(t), kind }); return b; },
    /** çöken kum platformu: üst yüzey t, w kare (basınca 0,6 sn sonra çatlar, 1 sn'de düşer, 3,5 sn sonra geri gelir) */
    crumble(dx, t, w) { L.crumbles.push({ x: b.at + dx, y: V(t), w }); return b; },
    /** bataklık kumu: zeminde dx'ten w kare (yavaşlatır, zıplamayı kısaltır) */
    sand(dx, w) { L.sands.push({ x0: b.at + dx, x1: b.at + dx + w, y: b.h }); return b; },
    /** kum fırtınası: dx'ten w kare boyunca rüzgâr sola iter */
    storm(dx, w) { L.storms.push({ x0: b.at + dx, x1: b.at + dx + w }); return b; },
    /** konveyör bant: zeminde dx'ten w kare, dir 1 sağa / -1 sola taşır */
    belt(dx, w, dir = 1) { L.belts.push({ x0: b.at + dx, x1: b.at + dx + w, y: b.h, dir }); return b; },
    /** lazer kapısı: belli aralıklarla açılıp kapanır, açıkken değmek can götürür */
    laser(dx, ph = 0) { L.lasers.push({ x: b.at + dx + 0.5, y: b.h, h: 3.2, ph }); return b; },
    /** ışık taşı (karanlık mağara): dokununca etraf bir süre aydınlanır */
    light(dx) { L.lights.push({ x: b.at + dx + 0.5, y: b.h }); return b; },
    /** kaygan buz: zeminde dx'ten w kare */
    ice(dx, w) { L.ices.push({ x0: b.at + dx, x1: b.at + dx + w, y: b.h }); return b; },
    /** buz sarkıtı: zeminin h kare yukarısında asılı; Bolt yaklaşınca titreyip düşer */
    icicle(dx, h = 3.7) { L.icicles.push({ x: b.at + dx + 0.5, y: b.h, top: b.h + h }); return b; },
    /** buz bloğu (yolu kapatır, şimşekle erir): dx, zeminden n blok yüksek duvar */
    iceWall(dx, n = 2, t = null) { const y0 = t == null ? b.h : V(t); for (let i = 0; i < n; i++) L.iceb.set(`${b.at + dx},${y0 + i}`, { x: b.at + dx, y: y0 + i }); return b; },
    /** spor bulutu: dx'ten w kare genişlik, t yüzeyinden h kare yukarı (içinde süzülürsün) */
    spore(dx, t, w, h) { const y0 = V(t); L.spores.push({ x0: b.at + dx, x1: b.at + dx + w, y0, y1: y0 + h }); return b; },
    crate(dx, t = null) { const y = t == null ? b.h : V(t); L.crates.set(`${b.at + dx},${y}`, { x: b.at + dx, y }); return b; },
    thorns(dx, w, t = null) { if (t == null || t >= 0) w = Math.min(w, 2); L.thorns.push({ x0: b.at + dx, x1: b.at + dx + w, y: t == null ? b.h : t < 0 ? t : V(t) }); return b; },
    heart(dx, t = null) { L.hearts.push({ x: b.at + dx + 0.5, y: (t == null ? b.h : V(t)) + 0.8 }); return b; },
    /** Raylı vagon yolculuğu: boşluk boyunca raylar; segs = [[başX, sonX, yükseklikFarkı]] (b.at'e göre).
     *  Vagon başta zemin hizasında bekler; binince kendi gider, oyuncu yalnızca zıplar. Raylar üstünde altın dizileri. */
    ride(len, segs) {
      b.at = b.x; const x0 = b.x, base = b.h;
      const rails = segs.map(([a, c, dh]) => ({ x0: x0 + a, x1: x0 + c, y: base + dh }));
      for (const r of rails) for (let x = r.x0 + 2.5; x < r.x1 - 1.5; x += 1.6) L.coins.push({ x, y: r.y + 0.75, ride: true });
      for (const a of rails) { // boşluk üstünde zıplama yayına altın (ray biterken altında başka ray yoksa)
        if (rails.some((c) => c !== a && c.y <= a.y + 0.01 && c.x0 <= a.x1 + 0.6 && c.x1 > a.x1 + 0.6)) continue;
        const nx = rails.filter((c) => c.x0 > a.x1 && c.y <= a.y + 1.6).sort((p, q) => p.x0 - q.x0)[0]; if (!nx) continue;
        L.coins.push({ x: (a.x1 + nx.x0) / 2 + 0.6, y: Math.max(a.y, nx.y) + 2.0, ride: true }); }
      const last = rails.reduce((m, r) => (r.x1 > m.x1 ? r : m), rails[0]);
      L.rides.push({ rails, w: 2.2, cx0: rails[0].x0 + 1.2, cy0: base, x1: last.x1, endY: last.y, minY: Math.min(...rails.map((r) => r.y)) });
      for (let i = 0; i < len; i++) L.cols[b.x++] = 0; return b;
    },
    // ---- göreli yardımcılar (dünya birimi: mevcut zemin b.h'ye göre) ----
    platR(dx, dy, w) { L.plats.push({ x: b.at + dx, y: b.h + dy - 1, w }); return b; },
    rowR(dx, dy, n, step = 1) { for (let i = 0; i < n; i++) L.coins.push({ x: b.at + dx + i * step + 0.5, y: b.h + dy + 0.75 }); return b; },
    springR(dx, dy = 0, kind = null) { L.springs.push({ x: b.at + dx + 0.5, y: b.h + dy, kind }); return b; },
    // ---- gizli geçitler ----
    /** Gizli yeraltı geçidi: dışarıdan sıradan bir tepe (ek yeri yok). Sol yüzündeki sahte duvardan girilir (crack: önce şimşekle kır),
     *  kuyudan aşağı inilir; zeminin altında sola (sandık) ve sağa (altın + kalp) kollar; çıkış ileride, yayla tepenin üstüne fırlanır. */
    secretCave(crack = false, v = 0) {
      b.at = b.x; const S = b.x, base = b.h, T = base + 2, D = base - 3, set = (x, y) => L.ceil.add(`${x},${y}`), un = (x, y) => L.ceil.delete(`${x},${y}`);
      const col = (x, h, vis) => { L.cols[x] = h; L.vis[x] = vis; };
      const left = v === 1 ? 5 : 8;
      for (let x = S - left; x < S; x++) { col(x, D, base); for (let y = D + 2; y < base; y++) set(x, y); }       // sol kol (yüzeyin altında)
      for (let x = S; x < S + 3; x++) { col(x, D, T); for (let y = D + 2; y < base; y++) set(x, y); }          // giriş odası (zemini kapalı)
      for (let x = S + 3; x < S + 5; x++) col(x, D, T);                                                       // kuyu
      for (let x = S + 5; x < S + 15; x++) { col(x, D, T); for (let y = D + 2; y < T; y++) set(x, y); }       // sağ kol (tepenin altında)
      for (let x = S + 15; x < S + 17; x++) col(x, D, T);                                                     // çıkış kuyusu
      col(S + 17, T, T); b.x = S + 18;
      L.owx.push({ x0: S - 0.02, x1: S + 5, y: T, fake: true }, { x0: S + 15, x1: S + 17.02, y: T, fake: true });
      L.springs.push({ x: S + 15.6, y: D, kind: 3 });
      if (v === 0) { // düz uzun: solda sandık, sağda altın + kalp
        L.chests.push({ x: S - 6.8, y: D });
        for (let x = S - 5; x < S - 1; x += 1.2) L.coins.push({ x, y: D + 0.75, secret: true });
        for (let x = S + 6; x < S + 14; x += 1.2) L.coins.push({ x, y: D + 0.75, secret: true });
        L.hearts.push({ x: S + 11.5, y: D + 0.8, secret: true });
      } else if (v === 1) { // ortası çukur + yükseltide sandık
        for (let x = S + 7; x < S + 10; x++) col(x, D - 1, T);
        for (let x = S + 9; x < S + 15; x++) un(x, D + 2); // yükseltiye zıplarken kafa çarpmasın
        for (let x = S + 11; x < S + 14; x++) set(x, D); // yükselti: taban bloğu (0 yüksekliği boşluk sayıldığı için blokla)
        L.chests.push({ x: S + 12.5, y: D + 1 });
        for (let x = S + 7.3; x < S + 10; x += 1.1) L.coins.push({ x, y: D - 0.25, secret: true });
        L.hearts.push({ x: S - 3.5, y: D + 0.8, secret: true });
        for (let x = S - 2.5; x < S; x += 1.2) L.coins.push({ x, y: D + 0.75, secret: true });
      } else { // yüksek oda + yüzen kaya üstünde sandık
        for (let x = S + 7; x < S + 14; x++) { un(x, D + 2); un(x, D + 3); }
        for (let x = S + 9; x < S + 12; x++) set(x, D + 1);
        L.chests.push({ x: S + 10.5, y: D + 2 });
        for (let x = S + 7.5; x < S + 9; x += 1) L.coins.push({ x, y: D + 0.75, secret: true });
        for (let x = S + 12.3; x < S + 14; x += 1) L.coins.push({ x, y: D + 0.75, secret: true });
        for (let x = S - 6; x < S - 1; x += 1.2) L.coins.push({ x, y: D + 0.75, secret: true });
        L.hearts.push({ x: S - 7, y: D + 0.8, secret: true });
      }
      L.coins.push({ x: S - 1.6, y: base + 0.75, hint: true }, { x: S + 0.6, y: base + 0.75, hint: true }); // ipucu: duvarın içine giden altın
      if (crack) for (let i = 0; i < 2; i++) L.iceb.set(`${S},${base + i}`, { x: S, y: base + i, crack: true });
      L.unders.push({ x0: S - left, x1: S + 17, yTop: T, yBot: D - (v === 1 ? 1 : 0), enter: S, v });
      L.secrets.push({ x0: S - left, x1: S + 17, kind: crack ? 'crack' : 'fake' });
      b.h = T; return b;
    },
    /** Gizli yay: çalının tam arkasında; ekranın üstünde görünmeyen gizli ada (sandık, altın, kalp) */
    hiddenSpring(dx) {
      const x = b.at + dx + 0.5; L.springs.push({ x, y: b.h, kind: 4, hidden: true }); L.bushes.push({ x, y: b.h });
      const top = b.h + 9.6; L.plats.push({ x: b.at + dx - 2, y: top - 1, w: 5 }); L.chests.push({ x: b.at + dx + 2.2, y: top });
      for (let i = 0; i < 3; i++) L.coins.push({ x: b.at + dx - 1.3 + i * 1.1, y: top + 0.75, secret: true });
      L.hearts.push({ x: b.at + dx + 0.3, y: top + 1.6, secret: true });
      L.secrets.push({ x0: x - 2, x1: x + 3, kind: 'spring' }); return b;
    },
    /** Mağara ağzı (Mario borusu gibi): yol yüksek bir tepede biter; kemerden girince flaşla ayrı bir tünel alanına geçilir.
     *  lock: kilit kimliği (düğme/anahtar açar), fn: tünel içi içerik, finish: tünelin sonu bölüm bitişi */
    cave(lock, fn, finish = false) {
      b.at = b.x; const base = b.h, x0 = b.x, W = 8, zid = L.zones.length + L.zq.length;
      for (let i = 0; i < W; i++) { if (Math.ceil(n / 20) !== 6) L.vis[b.x] = base; L.cols[b.x++] = base + 12; } // kristal: kayalık duvar görünür // tepe çizimle görünür; arkadaki duvar görünmez
      const back = { x: x0 + W + 1.1, y: base }; // çıkış kemerinin açıklığı
      L.cliffs.push({ x0, x1: x0 + W, y: base, lock, zid, finish });
      if (lock) L.doors.push({ x: x0 - 2, y0: base, h: 4, id: lock, pillar: 0, cave: true }); // kilitliyken parmaklık açıklığı kapatır
      L.warps.push({ kind: 'in', x: x0, y: base, lock, zid, to: null });
      L.zq.push({ zid, fn, back, finish, front: { x: x0 - 1.5, y: base, face: -1 }, cx1: x0 + W, cy: base });
      b.h = base; if (!finish) { b.groundW(4, base); } return b;
    },
    /** Tünel alanlarını bölümün sonuna, ana yoldan ayrı kur (oyuncu yalnızca kemerden ışınlanarak gelir) */
    buildZones() {
      L.mainW = b.x;
      for (const q of L.zq) {
        b.x += 24; const base = 2; b.groundW(2, base + 16); const x0 = b.x; b.h = base; b.at = b.x;
        b.ground(3); q.fn(b); if (q.finish) b.ground(10).row(1, 2, 3).end(5); else b.ground(5);
        const x1 = b.x; b.groundW(2, base + 16);
        for (let x = x0; x < x1; x++) for (let y = base + 5; y < base + 22; y++) L.ceil.add(`${x},${y}`);
        L.zones.push({ id: q.zid, x0, x1, y: base, h: 5, finish: q.finish });
        const w = L.warps.find((z) => z.kind === 'in' && z.zid === q.zid); w.to = { x: x0 + 1.6, y: base };
        if (!q.finish) L.warps.push({ kind: 'out', x: x1, y: base, zid: q.zid, to: q.back });
        L.warps.push({ kind: 'back', dir: -1, x: x0, y: base, zid: q.zid, to: q.front }); // tünelden geri: giriş kemerinden dışarı
        if (!q.finish) L.warps.push({ kind: 'reenter', dir: -1, x: q.cx1, y: q.cy, zid: q.zid, to: { x: x1 - 1.6, y: base, face: -1 } }); // çıkıştan geri: tünele tekrar
      }
      L.zq = [];
    },
    /** Tünel: [dx0, dx1) üstünde yerden h yükseklikte başlayan, ekranın dışına uzanan kaya kütlesi (üstünden atlanmaz) */
    tunnel(dx0, dx1, h = 3) {
      const x0 = b.at + dx0, x1 = b.at + dx1; for (let x = x0; x < x1; x++) for (let y = b.h + h; y < b.h + h + 16; y++) L.ceil.add(`${x},${y}`);
      L.tunnels.push({ x0, x1, y0: b.h, h }); return b;
    },
    // ---- bulmacalar ----
    button(dx, id, dy = 0) { L.switches.push({ kind: 'button', x: b.at + dx + 0.5, y: b.h + dy, id }); return b; },
    door(dx, id, h = 3, pillar = 0) { L.doors.push({ x: b.at + dx, y0: b.h, h, id, pillar }); return b; },
    lever(dx, id, toggles) { L.switches.push({ kind: 'lever', x: b.at + dx + 0.5, y: b.h, id, toggles }); return b; },
    laserS(dx, id, h = 3) { L.lasers.push({ x: b.at + dx + 0.5, y: b.h, h, ph: 0, sid: id }); return b; },
    key(dx, dy = 0) { L.switches.push({ kind: 'key', x: b.at + dx + 0.5, y: b.h + dy, id: 'key' }); return b; },
    stone(dx, id, sym, order) { L.switches.push({ kind: 'stone', x: b.at + dx + 0.5, y: b.h, id, sym, order }); return b; },
    hidBridge(x0, x1, y, id) { L.hidbridges.push({ x0, x1, y, id }); return b; },
    puzzle(dx0, dx1, id, hint) { L.puzzles.push({ x0: b.at + dx0, x1: b.at + dx1, id, hint }); return b; },
    star(dx, t = null) { L.star = { x: b.at + dx + 0.5, y: (t == null ? b.h : V(t)) + 0.9 }; return b; },
    sign(dx, text = '') { L.signs.push({ x: b.at + dx + 0.5, y: b.h, text }); return b; },
    deco(kind, dx, t = null, z = -0.85, s = 1) { L.decos.push({ kind, x: b.at + dx + 0.5, y: t ?? b.h, z, s }); return b; },
    cp(dx = 1) { L.checkpoints.push({ x: b.at + dx + 0.5, y: b.h }); return b; },
    end(dx = 4) { L.end = { x: b.at + dx + 0.5, y: b.h }; return b; },
    boss(x0, x1) { L.boss = { x0: b.at + x0, x1: b.at + x1, y: b.h }; return b; },
  };
  def.build(b);
  addExtras(n, def, b, L);
  if (L.zq.length) b.buildZones(); else L.mainW = b.x;
  L.w = b.x;

  const cols = L.cols;
  L.solid = (x, y) => {
    if (x < 0 || x >= L.w) return y < 40; // kenar duvarları
    const hc = cols[x]; if (hc && y < hc && y > -9) return true; // (yeraltı geçitlerinde zemin 0'ın altına inebilir)
    if (L.ceil.size && L.ceil.has(`${x},${y}`)) return true;
    if (y < 0) return false;
    if (L.crates.has(`${x},${y}`)) return true;
    if (L.iceb.has(`${x},${y}`)) return true;
    if (L.ceil.size && L.ceil.has(`${x},${y}`)) return true;
    if (L.doors.length) for (const d of L.doors) if (x === d.x && ((!d.open && y >= d.y0 && y < d.y0 + d.h) || (y >= d.y0 + d.h && y < d.y0 + d.h + d.pillar))) return true;
    return false;
  };
  // tek yönlü yüzeyler: köprüler sabit, sallar her karede güncellenir
  // yüzen kayalar tek yönlü: alttan geçilir, üstüne basılır
  L.oneway = [...L.bridges.map((s) => ({ ...s })), ...L.plats.map((p) => ({ x0: p.x - 0.05, x1: p.x + p.w + 0.05, y: p.y + 1, plat: true }))];
  for (const r of L.rafts) { r.s = { x0: r.x, x1: r.x + r.w, y: r.t, dx: 0 }; r.ph = 0; L.oneway.push(r.s); }
  L.oneway.push(...L.owx);
  /** Işınlanma noktası: oyuncu kemere doğru yürüyüp duvara dayanınca (kilitliyse açık olmalı) */
  L.warpAt = (p, opened) => { for (const w of L.warps) { if (w.lock && !(opened && opened.has(w.lock))) continue; const ok = w.dir < 0 ? p.x < w.x + 1.0 && p.x > w.x - 0.05 && p.face < 0 : p.x > w.x - 1.0 && p.x < w.x + 0.05; if (ok && Math.abs(p.y - w.y) < 0.3 && p.ground) return w; /* kemer açıklığına girince */ } return null; };
  for (const R of L.rides) { R.s = { x0: R.cx0 - R.w / 2, x1: R.cx0 + R.w / 2, y: R.cy0, ride: R }; R.cx = R.cx0; R.cy = R.cy0; L.oneway.push(R.s); }
  for (const c of L.crumbles) { c.s = { x0: c.x - 0.05, x1: c.x + c.w + 0.05, y: c.y, crumble: true }; L.oneway.push(c.s); }
  L.groundAt = (x) => cols[Math.floor(x)] || 0;
  L.gaps = []; for (let x = 1; x < L.w; x++) if (!cols[x] && cols[x - 1]) { let e = x; while (e + 1 < L.w && !cols[e + 1]) e++; L.gaps.push({ s: x, e }); x = e; }
  // altın blok içinde ya da diken üstünde kalmasın
  const badCoin = (c) => L.solid(Math.floor(c.x), Math.floor(c.y)) || L.thorns.some((t) => c.x > t.x0 && c.x < t.x1 && c.y < t.y + 1.2);
  L.coins = L.coins.filter((c) => !badCoin(c));
  if (!def.boss && ((n - 1) % 20) + 1 >= 15 && L.hearts.length > 1) L.hearts = L.hearts.slice(-1); // dünyanın son bölümleri: en fazla 1 kalp
  patrols(L);
  groundGapCoins(L);
  fillCoins(L, def.coins || 50);
  separateRewards(L);
  // kontrol noktaları: üst üste/çok yakın olmasın; iki tünel (dağ) arasında kalan tam ortaya
  { const cps = L.checkpoints.sort((a, b2) => a.x - b2.x), keep = [];
    for (const c of cps) if (!keep.length || c.x - keep[keep.length - 1].x >= 12) keep.push(c);
    const cl = [...L.cliffs].sort((a, b2) => a.x0 - b2.x0);
    for (let i = 0; i + 1 < cl.length; i++) { const a = cl[i].x1 + 1, e = cl[i + 1].x0; for (const c of keep) if (c.x > a && c.x < e) { let x = Math.floor((a + e) / 2); for (let d = 0; d < 6; d++) { const ok = (q) => cols[q] && cols[q - 1] === cols[q] && cols[q + 1] === cols[q]; if (ok(x + d)) { x += d; break; } if (ok(x - d)) { x -= d; break; } } c.x = x + 0.5; c.y = cols[x]; } }
    L.checkpoints = keep; }
  // konum düzeltme: tabela başka nesnenin/altının üstüne binmesin; altın sandık/kafes/yay/direk içinde kalmasın
  { const bodies = () => [...L.chests.map((c) => [c.x, c.y, 0.9]), ...L.cages.map((c) => [c.x, c.y, 1.6]), ...L.springs.filter((q) => q.kind !== 4).map((q) => [q.x, q.y, 0.8]), ...L.checkpoints.map((c) => [c.x, c.y, 0.8]), ...L.switches.filter((q) => q.kind !== 'key').map((q) => [q.x, q.y, 0.8])];
    const B = bodies();
    const busy = (x, y, me) => B.some(([bx, by, w]) => Math.abs(by - y) < 1 && Math.abs(bx - x) < (w + 0.9) / 2) || L.coins.some((c) => Math.abs(c.x - x) < 0.75 && c.y > y && c.y < y + 1.3) || L.signs.some((q) => q !== me && Math.abs(q.x - x) < 1.2 && Math.abs(q.y - y) < 1);
    const flat = (x, y) => cols[Math.floor(x)] === y && !L.solid(Math.floor(x), Math.floor(y + 0.3));
    L.signs = L.signs.filter((sg) => { if (!busy(sg.x, sg.y, sg)) return true;
      for (const d of [-1.5, 1.5, -2.5, 2.5, -3.5, 3.5, -5, 5]) if (flat(sg.x + d, sg.y) && !busy(sg.x + d, sg.y, sg)) { sg.x += d; return true; }
      return sg.text !== ''; });
    for (const c of L.coins) for (const [bx, by, w] of B) if (Math.abs(c.x - bx) < w / 2 + 0.2 && c.y > by && c.y < by + 1.2) { c.y = by + 1.75; break; }
    L.coins = L.coins.filter((c) => !L.solid(Math.floor(c.x), Math.floor(c.y))); }
  return L;
}

/** Salları t anına göre konumlandır (oyun ve test ortak) */
export function updateRafts(L, time, dt) {
  for (const r of L.rafts) {
    const k = Math.sin(time * r.speed / Math.max(1, r.range) * 2) * 0.5 + 0.5; // 0..1 arası gidip gelir
    const off = k * r.range;
    const x0 = r.axis === 'x' ? r.x + off : r.x, y = r.axis === 'y' ? r.t + off : r.t;
    r.s.dx = x0 - r.s.x0; r.s.dy = y - r.s.y;
    r.s.x0 = x0; r.s.x1 = x0 + r.w; r.s.y = y;
  }
}

/** Altın sayısı hedefin altındaysa: önce boş kaya platformlarının üstüne, sonra boş düz zemine 3'lü sıralar ekler */
function fillCoins(L, target) {
  const near = (x, y, r = 1.6) => L.coins.some((c) => Math.abs(c.x - x) < r && Math.abs(c.y - y) < 2) || L.cages.some((c) => Math.abs(c.x - x) < 1.6 && Math.abs(c.y - y) < 2) || (L.star && Math.abs(L.star.x - x) < 1.2 && Math.abs(L.star.y - y) < 2);
  for (const p of L.plats) {
    if (L.coins.length >= target) return;
    const t = p.y + 1, cx = p.x + p.w / 2;
    if (near(cx, t + 0.75, p.w / 2 + 0.6)) continue;
    for (let i = 0; i < p.w; i++) L.coins.push({ x: p.x + i + 0.5, y: t + 0.75 });
  }
  const busy = (x, h) => near(x, h + 0.75, 3) || L.enemies.some((e) => x + 1.5 > e.x0 - 1.2 && x - 1.5 < e.x1 + 1.2 && Math.abs(e.t - h) < 0.5) || L.springs.some((s) => Math.abs(s.x - x) < 2.5) || L.thorns.some((t) => x > t.x0 - 2 && x < t.x1 + 2) || L.checkpoints.some((c) => Math.abs(c.x - x) < 2) || (L.end && x > L.end.x - 4) || [...L.crates.values()].some((c) => Math.abs(c.x - x) < 2) || L.plats.some((p) => x > p.x - 1 && x < p.x + p.w + 1 && p.y - L.cols[Math.floor(x)] < 3);
  for (let x = 6; x < L.w - 4 && L.coins.length < target; x++) {
    const h = L.cols[x]; if (!h || L.cols[x + 1] !== h || L.cols[x + 2] !== h || L.cols[x - 1] !== h) continue;
    if (busy(x + 1.5, h)) continue;
    for (let i = 0; i < 3; i++) L.coins.push({ x: x + i + 0.5, y: h + 0.75 });
    x += 5;
  }
}

/** Her düşmana devriye aralığı: bastığı yüzeyde, başlangıcın ±3 karesi; kafes, kayıt noktası, mantar ve
 *  bitişe 1,6 kareden fazla yaklaşmaz; aynı yüzeydeki düşmanların aralıkları çakışmaz (arada ≥1,5 kare boşluk). */
/** Kalp ve kristal sabit kalır; üstüne binen sıradan altın aynı yükseklikte boş bir yere kaydırılır (yoksa kaldırılır). */
function separateRewards(L) {
  const fixed = [...L.hearts.map((h) => ({ x: h.x, y: h.y, r: 0.36 })), ...(L.star ? [{ x: L.star.x, y: L.star.y, r: 0.42 }] : [])];
  // kalp ile kristal çakışırsa kalbi yana al
  if (L.star) for (const h of L.hearts) if (Math.abs(h.x - L.star.x) < 0.95 && Math.abs(h.y - L.star.y) < 0.95) h.x += h.x >= L.star.x ? 1 : -1;
  const hits = (x, y, self) => fixed.some((f) => Math.abs(f.x - x) < f.r + 0.45 && Math.abs(f.y - y) < f.r + 0.45) || L.coins.some((c) => c !== self && Math.abs(c.x - x) < 0.6 && Math.abs(c.y - y) < 0.5);
  const okAt = (c, x) => { const ix = Math.floor(x); if (L.solid(ix, Math.floor(c.y)) || L.thorns.some((t) => x > t.x0 - 0.3 && x < t.x1 + 0.3 && c.y < t.y + 1.3)) return false;
    const g = L.cols[Math.floor(c.x)], onGround = g && Math.abs(c.y - (g + 0.75)) < 0.05; return !onGround || L.cols[ix] === g; };
  const drop = [];
  for (const c of L.coins) {
    const buried = L.solid(Math.floor(c.x), Math.floor(c.y)) || L.solid(Math.floor(c.x), Math.floor(c.y - 0.25));
    if (!buried && !hits(c.x, c.y, c)) continue;
    let moved = false;
    for (const d of [0.9, -0.9, 1.8, -1.8, 2.7, -2.7]) if (okAt(c, c.x + d) && !L.solid(Math.floor(c.x + d), Math.floor(c.y - 0.25)) && !hits(c.x + d, c.y, c)) { c.x += d; moved = true; break; }
    if (!moved) drop.push(c);
  }
  L.coins = L.coins.filter((c) => !drop.includes(c));
}
/** Devriyeler: düz ve güvenli zeminde 3–5 blok gidip gelir. Tanımlı aralık (b.e range) tercih edilir.
 *  Dönüş noktaları kafes/bayrak/yay/bitiş, diken, boşluk kenarı (kalkış ve iniş alanı) ve diğer düşmanlardan uzak tutulur.
 *  Yer yetmezse düşman yakındaki uygun bir zemine taşınır; hiç yer yoksa kaldırılır. */
function patrols(L) {
  const HW = { bocek: 0.53, kirpi: 0.55 }, MIN = 3, MAX = 5;
  const cols = L.cols, taken = [];
  // y yüksekliğindeki düz zemin/platform üzerinde x'i içeren aralık
  const span = (x, y) => {
    const plat = L.oneway.find((s) => !s.crumble && s.dx === undefined && x >= s.x0 && x <= s.x1 && Math.abs(s.y - y) < 0.05);
    if (plat) return [plat.x0, plat.x1];
    const fx = Math.floor(x); if (cols[fx] !== y || L.solid(fx, y)) return null;
    let a = fx; while (a - 1 >= 0 && cols[a - 1] === y && !L.solid(a - 1, y)) a--;
    let b = fx + 1; while (b < L.w && cols[b] === y && !L.solid(b, y)) b++;
    return [a, b];
  };
  const blocked = (y) => {
    const r = [];
    for (const c of [...L.cages, ...L.checkpoints, ...L.springs]) if (Math.abs(c.y - y) < 0.5) r.push([c.x - 1.6, c.x + 1.6]);
    if (L.end && Math.abs(L.end.y - y) < 0.5) r.push([L.end.x - 2, 1e9]);
    r.push([-1e9, L.start.x + 4]); // başlangıçta düşman olmaz
    for (const t of L.thorns) if (Math.abs(t.y - y) < 0.5) r.push([t.x0 - 1.2, t.x1 + 1.2]);
    for (const c of L.icicles || []) r.push([c.x - 1, c.x + 1]);
    for (const z of L.lasers || []) r.push([z.x - 1.2, z.x + 1.2]);
    for (const g of L.gaps) { if (Math.abs(cols[g.e + 1] - y) < 0.05) r.push([g.e + 1 - 0.1, g.e + 1 + 2.5]); if (Math.abs(cols[g.s - 1] - y) < 0.05) r.push([g.s - 1.6, g.s + 0.1]); }
    for (const t of taken) if (Math.abs(t.y - y) < 0.05) r.push([t.a - 2.5, t.b + 2.5]);
    return r;
  };
  // [a,b] aralığından engelleri çıkar → boş alt aralıklar
  const free = (a, b, y) => {
    let iv = [[a, b]];
    for (const [c0, c1] of blocked(y)) iv = iv.flatMap(([u, v]) => (c1 <= u || c0 >= v ? [[u, v]] : [[u, Math.min(v, c0)], [Math.max(u, c1), v]].filter(([p, q]) => q - p > 0.05)));
    return iv;
  };
  const place = (e, hw, x, y, want) => {
    const sp = span(x, y); if (!sp) return null;
    let best = null;
    for (const [u, v] of free(sp[0], sp[1], y)) {
      const room = v - u - 2 * hw; if (room <= 0) continue;
      const c = Math.min(v - hw, Math.max(u + hw, want));
      const score = Math.min(room, MAX) * 10 - Math.abs(c - want);
      if (!best || score > best.score) best = { u, v, room, c, score };
    }
    if (!best) return null;
    const len = Math.min(MAX, best.room), lo = Math.max(best.u + hw, Math.min(best.c - len / 2, best.v - hw - len));
    return { x0: lo, x1: lo + len, len, y };
  };
  const keep = [];
  for (const e of L.enemies) {
    const hw = HW[e.type] || 0.55, want = e.range ? (e.range[0] + e.range[1]) / 2 + 0.5 : e.x;
    let r = place(e, hw, e.x, e.t, want);
    if (!r || r.len < MIN) { // yakında daha uygun düz zemin ara (±25 blok, herhangi bir yükseklik)
      for (let d = 1; d <= 40 && (!r || r.len < MIN); d++) for (const sx of [e.x + d, e.x - d]) {
        const y = cols[Math.floor(sx)]; if (!y) continue; const q = place(e, hw, sx, y, sx);
        if (q && q.len >= MIN && (!r || q.len > r.len)) r = q;
      }
    }
    if (!r || r.len < 2.5) continue; // hiç yer yok: düşman kaldırılır
    e.t = r.y; e.x0 = r.x0; e.x1 = r.x1; e.x = Math.min(e.x1, Math.max(e.x0, (e.x0 + e.x1) / 2));
    taken.push({ a: e.x0 - hw, b: e.x1 + hw, y: r.y }); keep.push(e);
  }
  L.enemies = keep;
}

// Gerçek zıplama ölçümü: düz zeminde tam hızda, tuş basılı tam zıplama → rota uzunluğu
let JUMP = null;
function jumpPath() {
  if (JUMP) return JUMP;
  const flat = { solid: (x, y) => y < 0, oneway: [] }, p = newPlayer(0, 0); p.ground = true; p.vx = P.RUN;
  const inp = { right: true, jump: true, jumpPressed: true }, pts = [];
  for (let t = 0; t < 3; t += 1 / 60) { stepPlayer(flat, p, inp, 1 / 60); pts.push({ x: p.x, y: p.y }); if (t > 0.1 && p.ground) break; }
  return (JUMP = { pts, len: pts[pts.length - 1].x });
}
/** Boşluk geçişleri: altınlar doğru zıplamayı gösterir.
 *  - Güvenli kalkış noktası hesaplanır (tam zıplama karşı kıyıya kenardan ~1 blok sonra iner) ve oraya tabela konur.
 *  - Kalkıştan önceki altınlar yerde, kalkış noktasına doğru eşit aralıklı.
 *  - Boşluk üstündeki altınlar, o kalkıştan yapılan GERÇEK zıplamanın rotası üzerinde (Bolt'un gövde hizasında):
 *    ilk altın kalkıştan hemen sonra, son altın inişten hemen önce. Erken zıplatan yay kalmaz.
 *  - Fazla altınlar karşı kıyıda, iniş noktasının ötesinde yerde. */
function groundGapCoins(L) {
  const J = jumpPath(), cols = L.cols, DT = 1 / 60;
  for (const g of L.gaps) {
    const hb = cols[g.s - 1], ha = cols[g.e + 1], w = g.e - g.s + 1;
    if (!hb || !ha || ha > hb + 1 || w > 3) continue;                       // yalnızca tek zıplamalık boşluklar
    if (L.bridges.some((br) => br.x0 < g.s + 0.5 && br.x1 > g.e + 0.5)) continue; // köprülü boşluk
    if (L.rafts.some((r) => r.x < g.e + 1 && r.x + r.w + (r.axis === 'x' ? r.range : 0) > g.s)) continue;
    const mine = L.coins.filter((c) => c.x > g.s - 4.5 && c.x < g.e + 1 + 4.5 && (c.arc || c.y > Math.max(hb, ha) + 0.9 || !cols[Math.floor(c.x)]));
    // kalkış tabelası: tam zıplamayla karşıya geçilen kalkış aralığının ORTASI (önünden ve arkasından da geçilir)
    const lands = (d) => { const q = newPlayer(g.s - d, hb); q.ground = true; q.vx = P.RUN; const ii = { right: true, jump: true, jumpPressed: true }; let a = false;
      for (let t = 0; t < 3; t += DT) { stepPlayer(L, q, ii, DT); if (!q.ground) a = true; if (a && q.ground) return q.x > g.e + 1; if (q.y < -2) return false; } return false; };
    let best = null, cur = null;
    for (let d = -0.3; d <= 3.0001; d += 0.05) { if (lands(d)) { if (!cur) cur = [d, d]; else cur[1] = d; if (!best || cur[1] - cur[0] > best[1] - best[0]) best = [...cur]; } else cur = null; }
    if (!best) continue;
    const take = g.s - (best[0] + best[1]) / 2;
    // bu bölümün kendi zemininde gerçek zıplama
    const p = newPlayer(take, hb); p.ground = true; p.vx = P.RUN; const inp = { right: true, jump: true, jumpPressed: true }, path = [];
    let air = false;
    for (let t = 0; t < 3; t += DT) { stepPlayer(L, p, inp, DT); path.push({ x: p.x, y: p.y }); if (!p.ground) air = true; if (air && p.ground) break; if (p.y < -2) break; }
    if (!(p.ground && p.x > g.e + 1)) continue;                              // güvenli değilse dokunma
    const landX = p.x;
    L.signs.push({ x: take, y: hb, text: '', jump: true });
    // rota üstünde eşit aralıklı altınlar (yatayda 0,85)
    const arc = []; const x0 = take + 0.55, x1 = landX - 0.45, n = Math.max(3, Math.round((x1 - x0) / 0.85) + 1);
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / (n - 1); const q = path.find((pt) => pt.x >= x) || path[path.length - 1];
      arc.push({ x, y: q.y + 0.72, gapArc: true });
    }
    // eski altınlar: kalkış öncesindekiler yere (kalkışa doğru), diğerleri iniş sonrasına (yere)
    const before = mine.filter((c) => c.x < take - 0.3).sort((a, b2) => a.x - b2.x);
    before.forEach((c, i, arr) => { c.x = take - 0.9 - (arr.length - 1 - i) * 0.9; c.y = hb + 0.75; c.arc = false; });
    const rest = mine.filter((c) => !before.includes(c)); const extra = Math.max(0, rest.length - arc.length);
    const thornAt = (x) => L.thorns.some((t) => x > t.x0 - 0.6 && x < t.x1 + 0.6);
    let lx = landX + 0.9;
    L.coins = L.coins.filter((c) => !rest.includes(c));
    for (let i = 0; i < extra; i++) { while (thornAt(lx) || L.solid(Math.floor(lx), Math.floor(ha + 0.75))) lx += 0.9; L.coins.push({ x: lx, y: (cols[Math.floor(lx)] || ha) + 0.75 }); lx += 0.9; }
    L.coins.push(...arc);
  }
  // aynı yere düşen altınları ayıkla
  L.coins = L.coins.filter((c, i) => !L.coins.some((d, j) => j < i && Math.abs(d.x - c.x) < 0.5 && Math.abs(d.y - c.y) < 0.5));
}
