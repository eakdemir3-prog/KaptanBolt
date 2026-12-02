# Bulut Kalesi tünel içi: kullanıcının giriş referansından sol kemer parçası (çıkış = aynası) + tekrar eden duvar/zemin bandı
import cv2, numpy as np
from PIL import Image
U = '/mnt/user-data/uploads'; O = '/home/claude/kb2/public/props/kb'
R = np.array(Image.open(f'{U}/c031b785-image.png').convert('RGB')); H0 = R.shape[0]
img = R.copy()
img[0:48, 95:535] = R[0:48, 700:1140]                      # HUD altındaki boru
m = np.zeros(img.shape[:2], np.uint8)
img[48:114, 95:535] = R[48:114, 511:951][:, ::-1]           # HUD: çerçevenin sağ yarısının aynası (kemer ekseni x=523)
img[640:841, 55:450] = R[640:841, 455:850]                  # sol/sağ tuşları: yandaki temiz zemin/panel
img[412:606, 752:870] = R[412:606, 176:294][:, ::-1]        # Bolt: çerçevenin sol yarısının aynası
m[420:482, 1048:1112] = 255; m[485:592, 1022:1138] = 255    # A kolu
img = cv2.inpaint(img, m, 9, cv2.INPAINT_TELEA)
img[560:606, 1020:1140] = R[560:606, 1140:1260]            # kol altındaki ızgara
PAD = 120
def pad(a): return np.concatenate([a[:PAD][::-1], a, a[-PAD:][::-1]], 0)
left = pad(img[:, :905]); band = pad(img[:, 905:1320]); band = np.concatenate([band, band[:, ::-1]], 1)
Image.fromarray(left).save(f'{O}/t_bin_left.webp', quality=90, method=6)
Image.fromarray(band).save(f'{O}/t_bin_band.webp', quality=90, method=6)
Image.fromarray(img).save('/tmp/ref7/in_clean.png'); print(left.shape, band.shape)
