"""감독이 준 마루·미호 그림(1254px)에서 원래 픽셀 격자를 되찾아 게임용 시트를 만든다.
python3 tools/sprites.py 마루.png 미호.png  →  src/assets/{maru,miho}.png
시트: 가로 5칸(서기, 걷기 4), 세로 2줄(앞, 뒤) + 오른쪽 칸에 낚싯대 끝의 물고기. 뒷모습은 앞모습을 뒤집고 얼굴과 가슴을 머리카락·깃털로 덮어 만든다"""
import sys, random
import numpy as np
from PIL import Image
FW, FH = 156, 184

def grid(path):
    A = np.asarray(Image.open(path).convert('RGBA')).astype(float); al = A[..., 3:] > 127; a = A[..., :3] * al + 255 * (1 - al); g = []
    for ax in (1, 0):
        p = np.minimum(np.abs(np.diff(a, axis=ax)).sum(2), 200).sum(1 - ax); t = np.arange(len(p)) + 1; best = (0, 0, 0)
        for s in np.arange(6.2, 6.8, .005):
            z = (p * np.exp(-2j * np.pi * t / s)).sum()
            if abs(z) > best[0]: best = (abs(z), s, (np.angle(z) * -s / 2 / np.pi) % s)
        g.append(best[1:])
    (sx, px), (sy, py) = g; W, H = int(len(a[0]) / sx), int(len(a) / sy); o = np.zeros((H, W, 4), np.uint8)
    for j in range(H):
        for i in range(W):
            q = A[int(py + (j + .25) * sy):int(py + (j + .75) * sy) + 1, int(px + (i + .25) * sx):int(px + (i + .75) * sx) + 1].reshape(-1, 4); k = q[:, 3] > 127
            if len(q) and k.mean() > .5: o[j, i] = [*np.median(q[k][:, :3], 0), 255]
    y, x = np.where(o[..., 3] > 0); return o[y.min():y.max() + 1, x.min():x.max() + 1]

SPEC = {
    'maru': dict(cx=66, legs=[(38, 60), (66, 92)], hem=148, fish=lambda x, y: (x < 32 and 70 <= y < 92) or (11 <= x <= 18 and y >= 36), tip=(15, 35),
                 head=(47, 92, 34, 60), chest=(57, 87, 59, 106), hair=['#2b2930', '#3a3840', '#44424b'], cloth=['#26242b', '#37353d', '#403e47']),
    'miho': dict(cx=60, legs=[(36, 60), (61, 84)], hem=151, fish=lambda x, y: (x >= 100 and 52 <= y < 102) or (107 <= x <= 118 and 32 <= y < 102), tip=(116, 31),
                 head=(46, 81, 33, 60), chest=(46, 77, 57, 112), hair=['#cfc7d2', '#ece6e6', '#faf6f0'], cloth=['#cfc7d2', '#ece6e6', '#faf6f0']),
}
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]

def build(name, path):
    s = SPEC[name]; im = grid(path); H, W = im.shape[:2]; rnd = random.Random(5); part = np.zeros((H, W), int)  # 0 몸, 1 물고기, 2·3 다리
    for y in range(H):
        for x in range(W):
            if s['fish'](x, y): part[y, x] = 1
            elif y >= s['hem']:
                for k, (a, b) in enumerate(s['legs']):
                    if a <= x < b: part[y, x] = 2 + k
    pick = lambda im, k: np.where((part == k)[..., None], im, 0).astype(np.uint8)
    back = im.copy()
    def cover(box, cols, wave, lo):
        x0, x1, y0, y1 = box
        for x in range(x0, x1):
            u = (x - (x0 + x1) / 2) / ((x1 - x0) / 2); end = y1 - int(abs(u) ** 2 * lo) - rnd.randint(0, 5) - (x // 3 % 3) * 2
            for y in range(y0, end):
                if back[y, x, 3] == 0 or part[y, x] == 1: continue
                if abs(u) > .86 + .16 * np.sin(y * .33 + (u > 0) * 2) and y > y0 + 3: continue
                edge = abs(u) > .78 + .16 * np.sin(y * .33 + (u > 0) * 2) and lo > 8; dy = (y - y0) / (y1 - y0); lit = .1 < dy - .1 * u * u < .22; t = (x + int(wave * np.sin(y / 9 + x * .05) + u * (y - y0) * -.12)) % 9; back[y, x, :3] = rgb(cols[0] if t == 0 else cols[1] if t < 5 else cols[2]) if end - y > 1 and not edge else rgb('#241612')
                if lit and t > 4 and end - y > 1 and not edge: back[y, x, :3] = np.minimum(255, back[y, x, :3].astype(int) + 14)
    cover(s['chest'], s['cloth'], 1.2, 16); cover(s['head'], s['hair'], 1.6, 4)
    def frame(src, k):
        # k: 0 서기, 1·3 왼발·오른발 들기, 2·4 지나가기
        o = Image.new('RGBA', (FW, FH)); ox, oy = FW // 2 - s['cx'], FH - H; bob = [0, 2, 0, 2, 0][k]
        for leg in (2, 3):
            up = 5 if (k == 1 and leg == 2) or (k == 3 and leg == 3) else 0; o.alpha_composite(Image.fromarray(pick(src, leg)), (ox, oy - up))
            for q in range(1, bob + 1): o.alpha_composite(Image.fromarray(pick(src, leg)).crop((0, s['hem'], W, s['hem'] + 2)), (ox, oy - up + s['hem'] - q))
        # 다리 윗부분이 비지 않게 옷자락 바로 아래 줄을 위로 늘인다
        o.alpha_composite(Image.fromarray(pick(src, 0)), (ox, max(0, oy - bob))); return o
    sheet = Image.new('RGBA', (FW * 5, FH * 2))
    for k in range(5): sheet.paste(frame(im, k), (FW * k, 0)); f = frame(back, k); sheet.paste(f.transpose(Image.FLIP_LEFT_RIGHT), (FW * k, FH))
    fish = Image.fromarray(pick(im, 1)); bb = fish.getbbox(); fish = fish.crop(bb); out = Image.new('RGBA', (FW * 5 + 40, FH * 2)); out.paste(sheet, (0, 0)); out.paste(fish, (FW * 5, 0))
    out.save(f'src/assets/{name}.png', optimize=True); tx, ty = s['tip']; print(name, out.size, 'fish', fish.size, '낚싯대 끝(칸 기준)', (tx + FW // 2 - s['cx'], ty + FH - H), '물고기 고리', (tx - bb[0], ty - bb[1]))
for n, p in zip(('maru', 'miho'), sys.argv[1:3]): build(n, p)
