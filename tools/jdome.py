# Orman tepesi: üst kenarı düz kesik yerine kubbe hattı (kamera yükselince kare görünmesin); üste 500 px uzatma
import numpy as np, cv2
from PIL import Image
S = '/home/claude/kb2/art_in/j_cave_in_orig.webp'; O = '/home/claude/kb2/public/props/kb/'
EXT = 500
a = np.array(Image.open(S).convert('RGBA')); H, W = a.shape[:2]
C = np.zeros((H + EXT, W, 4), np.uint8); C[EXT:] = a
src = a[0:520, 1500:W]  # sağdaki kaya-sarmaşık dokusu
blk = np.concatenate([src[::-1], src], 0)
y = EXT
while y > 0:
    h = min(blk.shape[0], y); C[y - h:y, 1500:W] = blk[blk.shape[0] - h:]; y -= h
C[:EXT, 1180:1500] = np.array(Image.fromarray(np.ascontiguousarray(C[:EXT, 1500:1820][:, ::-1])))
# kubbe hattı
xs = np.array([1060, 1150, 1300, 1500, 1800, 2150, 2570]); ys = np.array([EXT + 360, EXT + 250, EXT + 90, EXT - 120, EXT - 330, EXT - 450, EXT - 490])
top = np.interp(np.arange(W), xs, ys); top = cv2.GaussianBlur(top.reshape(1, -1).astype(np.float32), (0, 0), 40).ravel()
yy = np.arange(H + EXT)[:, None]
al = np.clip((yy - top[None, :]) / 3.0, 0, 1)
C[..., 3] = (C[..., 3] * al).astype(np.uint8)
# hat boyunca koyu kontur (çizim stiline uysun)
edge = (al > 0) & (al < 1) | ((yy >= top[None, :]) & (yy < top[None, :] + 5))
m = edge & (C[..., 3] > 0); C[m, :3] = (C[m, :3] * 0.35).astype(np.uint8)
Image.fromarray(C).save(O + 'j_cave_in.webp', quality=90, method=6); print(C.shape)
