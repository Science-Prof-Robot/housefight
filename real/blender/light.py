"""Clean the baked light and store a quarter of it as an sRGB picture."""
import os; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
import numpy as np, sys
from PIL import Image
a = np.load('/tmp/assets/light.npy')[..., :3].astype('f4'); print(a.shape, 'median', np.median(a[a.sum(-1) > 0], 0), 'p99', np.percentile(a, 99))
try:
    import cv2
    l = np.log1p(np.clip(a, 0, 60) * 4); l = cv2.medianBlur(l, 3); l = cv2.bilateralFilter(l, 7, .22, 2.2)
    l = np.log(np.maximum(np.expm1(l) / 4, 0) + .01)   # even out faint blotches, relative to how bright each spot is
    for _ in range(3): l = cv2.bilateralFilter(l, 25, .11, 8)
    l = cv2.bilateralFilter(l, 5, .1, 1.5); a = np.exp(l) - .01
except ImportError: print('no cv2')
v = np.clip(a / 4, 0, 1); s = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055); s += (np.random.default_rng(0).random(s.shape) - .5) / 255
Image.fromarray((np.clip(s, 0, 1) * 255 + .5).astype('u1')).save(OUT + '/light.jpg', quality=93, subsampling=0)
