# Dünya tepesini Orman giriş tepesi düzenine (2570x1101, açıklık ortası 1212, eşik 868) pişirir + kapı katmanı + maske
import numpy as np, sys
from PIL import Image
A = '/home/claude/kb2/art_in'; O = '/home/claude/kb2/public/props/kb'
HILLS = {'2': ('mantar/2-5_tepe.png', 385, 660, 760, 1025), '3': ('kanyon/3-5_tepe.png', 215, 455, 780, 1000),
         '4': ('buzul/4-5_tepe.png', 310, 610, 810, 1035), '5': ('volkan/5-5_tepe.png', 285, 585, 780, 1030), '7': ('bulut/7-5_tepe.png', 225, 515, 700, 1040)}
W, H, CX, FL, OW, OH = 2570, 1101, 1212, 868, 249, 398
for k in (sys.argv[1:] or HILLS):
    p, o0, o1, ot, fl = HILLS[k]
    im = Image.open(f'{A}/{p}').convert('RGBA'); a = np.array(im)
    last = np.where(a[..., 3].max(0) > 100)[0][-1]; a = a[:, :last - 10]
    s = ((OW / (o1 - o0)) * (OH / (fl - ot))) ** 0.5
    t = Image.fromarray(a).resize((round(a.shape[1] * s), round(a.shape[0] * s)), Image.LANCZOS)
    ox = round(CX - (o0 + o1) / 2 * s); oy = round(FL - fl * s)
    c = Image.new('RGBA', (W, H)); c.alpha_composite(t, (ox, oy)) if ox >= 0 and oy >= 0 else c.paste(t, (ox, oy), t)
    C = np.array(c); r = ox + t.width  # sağ kenar: son sütunlar aynalanarak sağa ve yukarı uzatılır
    if r < W:
        strip = C[:, max(0, r - 260):r][:, ::-1]
        x = r
        while x < W: w = min(strip.shape[1], W - x); C[:, x:x + w] = strip[:, :w]; strip = strip[:, ::-1]; x += w
    # üst: sağ tarafta boş kalan sütunları yukarı doğru aynalayarak doldur (ekran sağ kenarı hep tepe)
    for x in range(1500, W):
        col = C[:, x]; ys = np.where(col[:, 3] > 200)[0]
        if len(ys) and ys[0] > 0 and x > CX + 450:
            y0 = ys[0] + 25; n = y0; src = col[y0:y0 + n][::-1] if y0 + n <= H else col[y0:][::-1]
            C[max(0, y0 - len(src)):y0, x] = src[-min(len(src), y0):]
    Image.fromarray(C).save(f'{O}/t_hin{k}.webp', quality=90, method=6)
    g = Image.open(f'{O}/gate_cu.webp').convert('RGBA'); gw, gh = round((o1 - o0) * s * 1.02), round((fl - ot) * s * 1.01)
    gl = Image.new('RGBA', (W, H)); gl.alpha_composite(g.resize((gw, gh), Image.LANCZOS), (round(CX - gw / 2), FL - gh))
    gl.save(f'{O}/t_hgate{k}.webp', quality=90, method=6)
    m = np.array(gl)[..., 3] > 8; ys, xs = np.where(m); mk = np.zeros((H, W), np.uint8)
    for y in range(ys.min(), ys.max() + 1):  # açıklık maskesi: kapının dış hattı (satır doldurulur)
        r_ = xs[ys == y]
        if len(r_): mk[y, r_.min():r_.max() + 1] = 255
    Image.fromarray(mk).save(f'{O}/t_hmask{k}.png'); print('ok', k, round(s, 3), ox, oy)
