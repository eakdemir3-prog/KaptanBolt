// Bölümlere eklenenler: uzunluk ritmi (kısa/normal/uzun), gizli geçitler (hazine sandığı) ve zeka bulmacaları.
// Elle yazılmış bölümler bozulmasın diye eklemeler bölümün sonuna, bitişten önce gelir; bitiş en sona taşınır.
import { PARTS } from './levels5.js';

const { P: CP, W: W5 } = PARTS;
// dünya 1–4 için dolgu parçaları (kendi mekanikleriyle)
const W14 = {
  1: {
    hop: (b) => { b.ground(14, 2).e('bocek', 6, null, [3, 9]).row(10, 2, 3); },
    steps: (b) => { b.ground(5, 2).ground(5, 3).row(1, 3, 3); b.ground(5, 4).row(1, 4, 3); b.ground(8, 2).row(2, 2, 4); },
    gapb: (b) => { b.gap(2); b.ground(12, 2).arc(-2.9, 2, 5).e('kirpi', 7, null, [4, 10]); },
  },
  2: {
    sporeup: (b) => { b.ground(10, 2).spore(3, 2, 3, 7.6).plat(5, 10, 3).row(5, 10, 3); b.ground(6, 2); },
    bounce: (b) => { b.ground(12, 2).spring(3, null, 2).plat(6, 8, 3).row(6, 8, 3).e('bocek', 10, null, [8, 11]); },
    shroom: (b) => { b.ground(16, 2).e('bocek', 5, null, [2, 8]).e('kirpi', 12, null, [10, 15]).row(0, 2, 2); },
  },
  3: {
    sandpit: (b) => { b.ground(16, 2).sand(3, 8).row(3, 2, 6); },
    windy: (b) => { b.ground(18, 2).storm(2, 14).row(3, 2, 8); },
    rocks: (b) => { b.gap(6).crumble(2, 2, 2).row(2, 2, 2); b.ground(12, 2).e('kirpi', 6, null, [3, 9]).row(10, 2, 2); },
  },
  4: {
    slide: (b) => { b.ground(16, 2).ice(2, 11).row(3, 2, 6); },
    drips: (b) => { b.ground(16, 2).icicle(5).icicle(10).row(3, 2, 8); },
    melt: (b) => { b.ground(14, 2).iceWall(7, 2).row(1, 2, 4).row(9, 2, 3); },
  },
};
const lib = (w) => (w <= 4 ? { ...CP, ...W14[w] } : { ...CP, ...W5[w === 7 ? 8 : w] });
// Yeşil Vadi: zıplama ağırlıklı ek parçalar (adalar, sütunlar, çukur zinciri)
const JUMP1 = {
  isles: (b) => { b.ground(3, 2); b.gap(7).plat(1, 3, 2).plat(4, 4, 2).row(1, 3, 2).row(4, 4, 2); b.ground(5, 2).row(1, 2, 3); },
  pillars: (b) => { b.ground(3, 2); b.gap(2); b.ground(2, 3).row(0, 3, 2); b.gap(2); b.ground(2, 4).row(0, 4, 2); b.gap(2); b.ground(3, 3).row(0, 3, 3); b.gap(2); b.ground(5, 2); },
  hopper: (b) => { b.ground(7, 2).e('kirpi', 4, null, [1, 6]); b.gap(3); b.ground(2, 2).row(0, 2, 2); b.gap(3); b.ground(8, 2).e('bocek', 4, null, [1, 7]).row(1, 2, 3); },
  ledges: (b) => { b.ground(4, 2); b.ground(4, 4).row(0, 4, 3); b.gap(3); b.ground(4, 4).row(0, 4, 3); b.ground(6, 2).e('bocek', 3, null, [1, 5]); },
};
const fillers = (w) => Object.keys(w <= 4 ? W14[w] : W5[w === 7 ? 8 : w]).concat(['gap2', 'enemy', 'kirpi']);

// ---- gizli geçit şablonları ----
const SECRET = {
  fake: (b) => { b.ground(12).rowR(2, 0, 2); b.secretCave(false, b.x % 3); b.groundW(10, b.h - 2).rowR(3, 0, 3); },
  crack: (b) => { b.ground(12).rowR(2, 0, 2); b.secretCave(true, (b.x + 1) % 3); b.groundW(10, b.h - 2).rowR(3, 0, 3); },
  spring: (b) => { b.ground(14).hiddenSpring(6).rowR(1, 0, 3).rowR(11, 0, 2); b.ground(4); },
};
// ---- bulmaca şablonları (her biri kendi kontrol noktasıyla; yanlış yapınca sıkışma yok) ----
let PID = 0;
// tünel içi koşu: kısa zıplamalar, düşman, altın; bazen kalp
const RUN = (b, k = 0) => { // tünel içi parkur: taş çıkıntılara zıpla, düşmanı geç, üstteki altınları topla (zemin kesintisiz)
  b.ground(9).rowR(1, 0, 2).platR(3, 2, 2).rowR(3, 2, 2).platR(6, 3, 2).rowR(6, 3, 2);
  b.ground(10).e('bocek', 5, null, [1, 9]).rowR(1, 0, 2).rowR(4, 1.6, 3);
  b.ground(10).platR(1, 2, 2).platR(4, 3, 2).platR(7, 2, 2).rowR(4, 3, 2).rowR(1, 2, 1).rowR(8, 2, 1);
  if (k % 2) b.heart(5, null);
  b.ground(10).e('kirpi', 6, null, [2, 9]).platR(2, 2, 3).rowR(2, 2, 3).rowR(8, 0, 2);
};
const PUZ = {
  // düğme yukarıda: basamak kayalarıyla dolaşıp düğmeye bas, mağara kapısı açılsın; içeride koşu
  door: (b) => { const id = `d${++PID}`;
    b.ground(10).cp(2).sign(6, 'puzzle');
    b.ground(18).springR(2).arc(2.6, 2, 4).platR(5, 4, 3).rowR(5, 4, 3).platR(10, 2, 3).button(11, id, 2).e('bocek', 12, null, [8, 17]).rowR(15, 0, 2).puzzle(-10, 20, id, 'İpucu: yaydan sekip kayalardan düğmeye in, böceğe dikkat!');
    b.cave(id, (z) => RUN(z, PID)); b.ground(8).rowR(2, 0, 3); },
  // anahtar yüksek kayada: önce al, sonra kilitli mağara kapısı
  key: (b) => { const id = 'key';
    b.ground(10).cp(2).sign(5, 'key');
    b.ground(12).springR(2).platR(0, 5, 5).key(2, 5).rowR(0, 5, 2).puzzle(-10, 13, id, 'İpucu: yaya bas, anahtar yukarıdaki kayada!');
    b.cave(id, (z) => RUN(z, PID + 1)); b.ground(8).rowR(2, 0, 3); },
  // tünelin içinde şalterler: A [1,2], B [2,3], C [1] — üç lazeri birden kapatmak için doğru ikili: B + C
  laser: (b) => { const id = `l${++PID}`;
    b.ground(8).cp(2).sign(5, 'levers');
    b.cave(null, (z) => { z.ground(22).lever(2, `${id}A`, [`${id}1`, `${id}2`]).lever(5, `${id}B`, [`${id}2`, `${id}3`]).lever(8, `${id}C`, [`${id}1`]).laserS(12, `${id}1`, 5).laserS(15, `${id}2`, 5).laserS(18, `${id}3`, 5).rowR(13, 0, 2).rowR(16, 0, 2).puzzle(-1, 21, id, 'İpucu: B ve C şalterlerini dene (A geri açar)'); z.ground(6).rowR(1, 0, 3); });
    b.ground(8).rowR(2, 0, 3); },
  // tünelin içinde ışık taşları: tabeladaki sırayla dokun → köprü belirir (yanlışta taşlar söner)
  lights: (b) => { const id = `s${++PID}`;
    const ord = [['tri', 'circ', 'sq'], ['sq', 'tri', 'circ'], ['circ', 'sq', 'tri']][PID % 3];
    b.ground(8).cp(2);
    b.cave(null, (z) => { z.ground(16).sign(4, `order:${ord.join(',')}`).stone(7, id, 'circ', ord.indexOf('circ')).stone(10, id, 'sq', ord.indexOf('sq')).stone(13, id, 'tri', ord.indexOf('tri')).puzzle(-2, 24, id, `İpucu: tabeladaki sıra: ${ord.map((k) => ({ tri: '▲', circ: '●', sq: '■' })[k]).join(' ')}`);
      z.ground(10).door(4, id, 5).rowR(6, 0, 3); z.ground(6).rowR(1, 0, 4); }); // doğru sırada kapı açılır (yol kesintisiz)
    b.ground(8).rowR(2, 0, 3); },
};
const PTYPES = ['door', 'key', 'laser', 'lights'];

/** Bölüm planı: hangi bölüm uzun, hangisinde gizli geçit / bulmaca var (harita da kullanır) */
export function plan(n) {
  const w = Math.ceil(n / 20), i = n - (w - 1) * 20;
  if (i === 20) return { len: 'boss', secret: null, puzzles: [] };
  const len = [5, 10, 15, 18].includes(i) ? 'long' : [3, 8, 13].includes(i) ? 'short' : 'normal';
  const secret = [2, 5, 7, 10, 13, 16, 18].includes(i) ? ['fake', 'spring', 'crack'][(i + w) % 3] : null;
  const puzzles = i === 6 ? [PTYPES[(w - 1) % 4]] : i === 12 ? [PTYPES[w % 4]] : i === 14 ? [PTYPES[(w + 1) % 4], PTYPES[(w + 2) % 4]] : i === 17 ? [PTYPES[(w + 3) % 4]] : [];
  const finish = [9, 16].includes(i); // bölümün son kısmı tünelde: çıkış = bitiş
  return { len, secret, puzzles, finish };
}
export const hasChest = (n) => !!plan(n).secret;

export function addExtras(n, def, b, L) {
  if (def.boss) return;
  const pl = plan(n); const w = Math.ceil(n / 20), chase = !!def.chase;
  const rides = L.rides.length > 0, w1 = w === 1 && !chase, fill = pl.len === 'long' && !rides ? (w1 ? 5 : 4) : w1 && pl.len === 'normal' ? 2 : 1;
  if (!w1 && !pl.secret && !pl.puzzles.length && pl.len !== 'long' && !pl.finish) return;
  // eski bitişi kaldır: eklenenler bitişten önce
  L.end = null; PID = n * 10;
  const lb = lib(w), names = fillers(w); let k = n * 7;
  const pick = () => names[(k = (k * 31 + 7) % 9973) % names.length];
  const light = (b2) => { if (L.dark) b2.light(2); };
  b.ground(8).cp(3); light(b);
  for (let j = 0; j < fill; j++) { lb[pick()](b); light(b); }
  if (w1) { const JK = Object.keys(JUMP1), nj = pl.len === 'short' ? 1 : pl.len === 'long' ? 3 : 2; for (let j = 0; j < nj; j++) { JUMP1[JK[(n + j * 3) % JK.length]](b); b.ground(4).cp(1); light(b); } } // Yeşil Vadi: daha çok zıplama, daha uzun
  if (pl.secret && !chase) { SECRET[pl.secret](b); light(b); }
  if (!chase) for (const p of pl.puzzles) { PUZ[p](b); light(b); }
  if (pl.len === 'long' && !rides) { b.ground(10).heart(5); for (let j = 0; j < 2; j++) { lb[pick()](b); light(b); } }
  if (pl.finish && !chase && !rides) { b.ground(10).cp(3).rowR(3, 0, 3); light(b); b.cave(null, (z) => { RUN(z, n); RUN(z, n + 1); }, true); return; }
  b.ground(12, 2).row(1, 2, 4).end(7); light(b);
}
