# Orman kapısı: kemer açıklığını elle ölçülen hatla çıkarır, kullanıcının bakır parmaklığını satır satır bu hatta oturtur (birebir ölçü)
import numpy as np, cv2
from PIL import Image
from scipy.interpolate import splprep, splev
O = '/home/claude/kb2/public/props/kb/'
W, H, OY = 2570, 1101, 0
arch = np.array([(1100, 610), (1104, 572), (1118, 540), (1140, 512), (1168, 492), (1214, 476), (1262, 484), (1298, 506), (1322, 538), (1336, 576), (1339, 612)], float)
tck, _ = splprep(arch.T, s=40); px, py = splev(np.linspace(0, 1, 120), tck)
poly = np.concatenate([np.stack([px, py], 1), [(1340, 866), (1099, 848)]]).astype(np.int32)
m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [poly], 255)
g = np.array(Image.open(O + 'gate_cu.webp').convert('RGBA'))
ga = g[..., 3] > 30; gys = np.where(ga.any(1))[0]; g = g[gys[0]:gys[-1] + 1]; ga = ga[gys[0]:gys[-1] + 1]
mys = np.where(m.any(1))[0]; y0, y1 = mys[0], mys[-1]
out = np.zeros((H, W, 4), np.uint8)
for y in range(y0, y1 + 1):
    xs = np.where(m[y])[0]
    if len(xs) < 2: continue
    gy = int((y - y0) / (y1 - y0 + 1) * g.shape[0]); gy = min(gy, g.shape[0] - 1)
    row = g[gy]; rx = np.where(ga[gy])[0]
    if len(rx) < 2: continue
    src = row[rx[0]:rx[-1] + 1]; w = xs[-1] - xs[0] + 1
    out[y, xs[0]:xs[-1] + 1] = cv2.resize(src[None], (w, 1), interpolation=cv2.INTER_AREA)[0]
out[..., 3] = np.minimum(out[..., 3], m)
Image.fromarray(out).save(O + 'j_gate_layer.webp', quality=92, method=6)
mk = cv2.dilate(m, np.ones((3, 3), np.uint8)); Image.fromarray(mk).save(O + 'j_gate_mask.png')
base = Image.open('/home/claude/kb2/art_in/j_cave_in_orig.webp').convert('RGBA'); base.alpha_composite(Image.fromarray(out)); base.crop((1000, 300, 1420, 900)).save('/tmp/archg2.png')
print('ok', y0, y1)
