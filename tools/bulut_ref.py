# Bulut Kalesi: kullanıcının referans ekran görüntülerinden giriş tepesi (Orman düzeni 2570x1101) + kapı katmanı
import cv2, numpy as np
from PIL import Image
U = '/mnt/user-data/uploads'; O = '/home/claude/kb2/public/props/kb'
R1 = np.array(Image.open(f'{U}/1f644dcf-image.png').convert('RGB').crop((0, 0, 1870, 841)))
R2m = np.array(Image.open(f'{U}/339ef499-image.png').convert('RGB'))[:, ::-1]
H0, W0 = R1.shape[:2]
img = R1.copy()
# Bolt (x1015-1128, y388-598): aynalı çıkış görselinden (dx=6) yamala, kenarı yumuşat
x0, x1, y0, y1 = 982, 1100, 376, 586
pm = np.zeros((H0, W0), np.float32); pm[y0:y1, x0:x1] = 1; pm = cv2.GaussianBlur(pm, (0, 0), 6)[..., None]
sh = R2m
img = (img * (1 - pm) + sh * pm).astype(np.uint8)
# HUD (sağ üst) ve kontrol düğmeleri: inpaint
hm = np.zeros((H0, W0), np.uint8)
BR = R1[250:350, 1560:1680].copy()  # düz tuğla yaması
def brick(h, w):
    t = np.tile(BR, (h // 100 + 2, w // 120 + 2, 1)); return t[:h, :w]
img[0:120, 1330:1770] = brick(120, 440)  # HUD altı (oyunda HUD zaten üstünde)
cv2.circle(hm, (1460, 650), 92, 255, -1); cv2.circle(hm, (1696, 680), 122, 255, -1)
img = cv2.inpaint(img, hm, 7, cv2.INPAINT_TELEA)
# gökyüzü ↔ kale ayrımı: soldan taşma doldurma (yumuşak eğimli gökyüzü)
ff = img.copy(); mask = np.zeros((H0 + 2, W0 + 2), np.uint8)
for y in range(5, 540, 15):
    for x in (960, 970):
        if mask[y + 1, x + 1] == 0: cv2.floodFill(ff, mask, (x, y), (0, 0, 0), (6, 6, 6), (6, 6, 6), 4 | cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE * 0 | (255 << 8))
sky = mask[1:-1, 1:-1] > 0
sky[:, :940] = True
A = (~sky).astype(np.float32)
hsv = cv2.cvtColor(img, cv2.COLOR_RGB2HSV); grass = (hsv[..., 0] > 30) & (hsv[..., 0] < 80) & (hsv[..., 1] > 110) & (hsv[..., 2] > 90)
A[grass] = 0
yy = np.arange(H0)[:, None]; A *= np.clip((598 - yy) / 6, 0, 1)
A = cv2.morphologyEx(A, cv2.MORPH_OPEN, np.ones((3, 3)))
A = cv2.GaussianBlur(A, (3, 3), 0)
Image.fromarray(np.dstack([img, (A * 255).astype(np.uint8)])).save('/tmp/ref7/hill_screen.png')
# 2570x1101 tuval: ekran görüntüsü (0, 282). Sağa ve yukarı aynalı uzatma
W, H, OY = 2570, 1101, 300
C = np.zeros((H, W, 4), np.uint8); S = np.dstack([img, (A * 255).astype(np.uint8)])
C[OY:OY + H0 - (OY + H0 - H if OY + H0 > H else 0), :W0] = S[:H - OY]
src = C[:, W0 - 240:W0][:, ::-1]; x = W0
while x < W: w = min(src.shape[1], W - x); C[:, x:x + w] = src[:, :w]; src = src[:, ::-1]; x += w
C[:OY, :, :3] = brick(OY, W); C[:OY, :, 3] = 255
for xx in range(W):  # tepe sütunu tuval üstüne kadar dolu değilse (gökyüzü), üst uzatmayı sil
    if C[OY + 2, xx, 3] < 128: C[:OY, xx, 3] = 0
Image.fromarray(C).save(f'{O}/t_hin7.webp', quality=90, method=6)
# kapı katmanı: açıklık 1213-1522 × 222-575 (ekran) → tuval
g = Image.open(f'{O}/gate_cu.webp').convert('RGBA'); gw, gh = 306, 328
gl = Image.new('RGBA', (W, H)); gl.alpha_composite(g.resize((gw, gh), Image.LANCZOS), (1192, 218 + OY)); gl.save(f'{O}/t_hgate7.webp', quality=90, method=6)
a = np.array(gl)[..., 3] > 8; ys, xs = np.where(a); mk = np.zeros((H, W), np.uint8)
for y in range(ys.min(), ys.max() + 1):
    r = xs[ys == y]
    if len(r): mk[y, r.min():r.max() + 1] = 255
Image.fromarray(mk).save(f'{O}/t_hmask7.png'); print('ok')
