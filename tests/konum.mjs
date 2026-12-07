// Konum denetimi: nesneler zemine/duvara/birbirine girmesin, havada asılı kalmasın (Yeşil Vadi; argümanla aralık)
import { buildLevel } from '../src/level.js';
const [a = 1, z = 19] = process.argv.slice(2).map(Number);
let bad = 0;
for (let n = a; n <= z; n++) {
  const L = buildLevel(n), out = [];
  const plat = (x, y) => L.plats.some((p) => x >= p.x - 0.1 && x <= p.x + p.w + 0.1 && Math.abs(p.y + 1 - y) < 0.15) || L.oneway.some((s) => x >= s.x0 - 0.1 && x <= s.x1 + 0.1 && Math.abs(s.y - y) < 0.15);
  const ground = (x, y) => L.solid(Math.floor(x), Math.floor(y - 0.5)) || plat(x, y);
  const inside = (x, y) => L.solid(Math.floor(x), Math.floor(y + 0.3));
  const stand = [];
  for (const c of L.chests) stand.push(['sandık', c.x, c.y, 0.9]);
  for (const c of L.cages) stand.push(['kafes', c.x, c.y, 1.6]);
  for (const s of L.springs) if (s.kind !== 4) stand.push(['yay', s.x, s.y, 0.8]);
  for (const c of L.checkpoints) stand.push(['kontrol', c.x, c.y, 0.8]);
  for (const s of L.signs) stand.push(['tabela', s.x, s.y, 0.9]);
  for (const s of L.switches) if (s.kind !== 'key') stand.push([s.kind, s.x, s.y, 0.8]);
  for (const [k, x, y] of stand) { if (!ground(x, y)) out.push(`${k} havada @${x},${y}`); if (inside(x, y)) out.push(`${k} duvarda @${x},${y}`); }
  for (let i = 0; i < stand.length; i++) for (let j = i + 1; j < stand.length; j++) { const A = stand[i], B = stand[j]; if (Math.abs(A[2] - B[2]) < 1 && Math.abs(A[1] - B[1]) < (A[3] + B[3]) / 2) out.push(`${A[0]}+${B[0]} üst üste @${A[1]}/${B[1]}`); }
  for (const c of L.coins) { if (L.solid(Math.floor(c.x), Math.floor(c.y))) out.push(`altın duvarda @${c.x},${c.y}`); for (const [k, x, y, w] of stand) if (Math.abs(c.x - x) < w / 2 + 0.2 && c.y > y && c.y < y + 1.2) out.push(`altın ${k} içinde @${c.x}`); }
  for (const h of L.hearts) if (L.solid(Math.floor(h.x), Math.floor(h.y))) out.push(`kalp duvarda @${h.x}`);
  for (const e of L.enemies) { const y = e.t ?? e.y; if (y != null && !['kus', 'yarasa'].includes(e.type) && !ground(e.x, y)) out.push(`düşman ${e.type} havada @${e.x},${y}`); }
  if (out.length) { bad += out.length; console.log(n, out.slice(0, 12).join(' | '), out.length > 12 ? `(+${out.length - 12})` : ''); }
}
console.log(bad ? `KONUM SORUNU: ${bad}` : 'Konum denetimi TAMAM');
