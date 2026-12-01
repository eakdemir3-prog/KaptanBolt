# Tünel çizimlerini oyuna hazırlar: beyaz zemini temizler, zemin şeridi / kemer ayırır, iç bant dokusunu pişirir.
import cv2, numpy as np, os, sys
from PIL import Image
A = '/home/claude/kb2/art_in'; O = '/home/claude/kb2/public/props/kb'
def load(p):
    im = Image.open(p).convert('RGBA'); return np.array(im)
def unwhite(a):
    rgb = a[..., :3].astype(np.int16); h, w = a.shape[:2]
    if a[..., 3].min() < 250: return a  # zaten saydam
    wh = ((rgb.min(2) > 228) & (rgb.max(2) - rgb.min(2) < 22)).astype(np.uint8)
    m = np.zeros((h + 2, w + 2), np.uint8); fill = wh.copy()
    seeds = [(x, 0) for x in range(0, w, 7)] + [(x, h - 1) for x in range(0, w, 7)] + [(0, y) for y in range(0, h, 7)] + [(w - 1, y) for y in range(0, h, 7)]
    reg = np.zeros((h, w), np.uint8)
    for (x, y) in seeds:
        if wh[y, x] and not reg[y, x]:
            mm = np.zeros((h + 2, w + 2), np.uint8); f2 = wh.copy() * 1
            cv2.floodFill(f2, mm, (x, y), 2, flags=4); reg |= (f2 == 2).astype(np.uint8)
    alpha = (1 - reg).astype(np.float32)
    alpha = cv2.GaussianBlur(cv2.erode(alpha, np.ones((3, 3))), (3, 3), 0)
    b = a.copy(); b[..., 3] = (alpha * 255).astype(np.uint8); return b
def parts(a):
    """saydam olmayan bileşenler (alan sırasıyla) → [(x,y,w,h)]"""
    m = (a[..., 3] > 40).astype(np.uint8); m = cv2.dilate(m, np.ones((5, 5)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    r = [tuple(st[i][:4]) for i in range(1, n) if st[i][4] > 2000]
    return sorted(r, key=lambda s: -s[2] * s[3])
def crop(a, r, pad=2):
    x, y, w, h = r; return a[max(0, y - pad):y + h + pad, max(0, x - pad):x + w + pad]
def save(a, name, q=90):
    Image.fromarray(a).save(f'{O}/{name}.webp', quality=q, method=6); print('->', name, a.shape[1], a.shape[0])
def split_fa(p):
    """zemin+kemer resmi → (zemin şeridi, kemer)"""
    a = unwhite(load(p)); ps = parts(a); fl = max(ps, key=lambda s: s[2] / max(1, s[3]))
    ar = max([s for s in ps if s != fl], key=lambda s: s[2] * s[3])
    return crop(a, fl), crop(a, ar)
def strip(p):
    a = load(p)
    if a[..., 3].min() >= 250: a = unwhite(a)
    ys = np.where(a[..., 3].max(1) > 60)[0]; return a[ys[0]:ys[-1] + 1]
def feather(a, px=18):
    h, w = a.shape[:2]; yy, xx = np.mgrid[0:h, 0:w]; d = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]).astype(np.float32)
    b = a.copy(); b[..., 3] = (b[..., 3] * np.clip(d / px, 0, 1)).astype(np.uint8); return b
def band(wall, floor, name, lowFloor=False, FT=628):
    """iç bant: 1044 yüksek; duvar üstte, zemin şeridi (üst yüzü ~640), altta koyu dolgu. Aynalı çift → dikişsiz tekrar"""
    H, WH = 1044, 680
    w = np.array(Image.fromarray(wall).resize((round(wall.shape[1] * WH / wall.shape[0]), WH), Image.LANCZOS))
    W = w.shape[1]; c = np.zeros((H, W, 4), np.uint8); c[:WH] = w
    low = np.array(Image.fromarray(wall).resize((W, H - WH + 40), Image.LANCZOS)).astype(np.float32); low[..., :3] *= 0.32
    c[WH - 40:] = low.astype(np.uint8); c[..., 3] = 255
    if lowFloor:  # altı: zemin şeridinin alt kısmı, koyulaştırılmış ve tekrar eden
        fs = np.array(Image.fromarray(floor).resize((W, round(floor.shape[0] * W / floor.shape[1])), Image.LANCZOS)).astype(np.float32)
        part = fs[fs.shape[0] // 2:]; part = part[part[..., 3].mean(1) > 200] if (part[..., 3].mean(1) > 200).any() else part
        y = WH - 40
        while y < H: hh = min(part.shape[0], H - y); seg = part[:hh].copy(); seg[..., :3] *= 0.45; c[y:y + hh, :, :3] = seg[..., :3].astype(np.uint8); y += hh
        c[..., 3] = 255
    fh = round(floor.shape[0] * W / floor.shape[1]); fh = max(70, min(fh, 150))
    f = np.array(Image.fromarray(floor).resize((W, fh), Image.LANCZOS)).astype(np.float32)
    seg = c[FT:FT + fh].astype(np.float32); al = f[..., 3:4] / 255
    seg[..., :3] = f[..., :3] * al + seg[..., :3] * (1 - al); c[FT:FT + fh] = seg.astype(np.uint8)
    pair = np.concatenate([c, c[:, ::-1]], 1)
    save(pair[..., :3].copy() if False else pair, name, 86)
def arch(a, name, sq=False):
    if sq: a = feather(a)
    save(a, name)
KITS = {
  'ok': ('orman_tip2/kok_duvar.png', 'orman_tip2/kok_zemin.png', 'orman_tip2/kok_kemer.png'),
  'on': ('orman_tip2/nehir_duvar.png', 'orman_tip2/nehir_zemin.png', 'orman_tip2/nehir_kemer.png'),
  '2a': ('mantar/2-1_duvar.png', 'mantar/2-2_zemin_kemer.png', None),
  '2b': ('mantar/2-3_duvar.png', 'mantar/2-4_b.png', None),
  '3a': ('kanyon/3-1_duvar.png', 'kanyon/3-2_zemin_kemer.png', None),
  '3b': ('kanyon/3-3_duvar.png', 'kanyon/3-4_zemin_kemer.png', None),
  '4a': ('buzul/4-1_duvar.png', 'buzul/4-2_zemin_kemer.png', None),
  '4b': ('buzul/4-3_duvar.png', 'buzul/4-4_zemin_kemer_a.png', None),
  '5a': ('volkan/5-1_duvar.png', 'volkan/5-2_zemin_kemer.png', None),
  '5b': ('volkan/5-3_duvar.png', 'volkan/5-4_zemin_kemer.png', None),
  '7a': ('bulut/7-3_duvar.png', 'bulut/7-2_zemin_kemer.png', None),
  '7b': ('bulut/7-1_duvar.png', 'bulut/7-4_zemin_kemer.png', None),
}
SQ = {'5b', '4a'}
KK = {'k1': ('kristal/1b_yuzey_arka.png', 'kristal/1c_yuzey_zemin.png', 'kristal/1a_asansor.png'),
      'k2': ('kristal/2b_ayna_arka.png', 'kristal/2c_ayna_zemin.png', 'kristal/2a_portal.png'),
      'k3': ('kristal/3b_tapinak_arka.png', 'kristal/3c_tapinak_zemin.png', 'kristal/3a_kuyu.png')}
for k, (wp, fp, ap) in KK.items():
    if sys.argv[1:] and k not in sys.argv[1:]: continue
    fl = strip(f'{A}/{fp}'); ar = load(f'{A}/{ap}'); bb = Image.fromarray(ar).getbbox(); ar = ar[bb[1]:bb[3], bb[0]:bb[2]].copy()
    band(load(f'{A}/{wp}'), fl, f't_{k}_band', k == 'k1', 644 if k == 'k1' else 628); save(ar, f't_{k}_arch')
only = sys.argv[1:]
for k, (wp, fp, ap) in KITS.items():
    if only and k not in only: continue
    wall = load(f'{A}/{wp}')
    if ap: fl = strip(f'{A}/{fp}'); ar = load(f'{A}/{ap}'); ar = crop(ar, parts(ar)[0])
    else: fl, ar = split_fa(f'{A}/{fp}')
    if k == '5b': wm = (fl[..., :3].min(2) > 215); fl[wm, 3] = 0
    band(wall, fl, f't_{k}_band'); arch(ar, f't_{k}_arch', k in SQ)
# dış tepeler: kırpılmış (sağ kenar düz)
for k, p in {'2': 'mantar/2-5_tepe.png', '3': 'kanyon/3-5_tepe.png', '4': 'buzul/4-5_tepe.png', '5': 'volkan/5-5_tepe.png', '7': 'bulut/7-5_tepe.png'}.items():
    if only and ('h' + k) not in only and only: continue
    a = load(f'{A}/{p}'); last = np.where(a[..., 3].max(0) > 100)[0][-1]; save(a[:, :last - 12].copy(), f't_hill{k}')  # sağ kontur kesilir → aynası dikişsiz birleşir
g = np.array(Image.open('/tmp/ref/gate.png').convert('RGBA')); bb = Image.fromarray(g).getbbox(); save(g[bb[1]:bb[3], bb[0]:bb[2]], 'gate_cu')
