"""감독이 준 마루·미호 그림(1254px)에서 원래 픽셀 격자를 되찾아 게임용 시트를 만든다.
python3 tools/sprites.py <그림 폴더>   폴더 안 이름: maru.png, miho.png, maru_winter.png, miho_witch.png …  →  src/assets/skins/*.webp
시트: 가로 5칸(서기, 걷기 4), 세로 2줄(앞, 뒤) + 오른쪽 칸에 낚싯대 끝의 물고기. 뒷모습은 앞모습을 뒤집고 얼굴과 가슴을 머리카락·옷감으로 덮어 만든다"""
import sys, random, pathlib
from collections import deque
import numpy as np
from PIL import Image
FW, FH = 156, 184
# 칸 크기와 시작점. 기본 그림에서 잰 값. 스킨은 모두 같은 자세라 같은 값을 쓴다
GRID = {'maru': (6.685, .878, 6.765, 3.446, 27, 12, 107, 165), 'miho': (6.5, 1.774, 6.475, 1.359, 34, 11, 127, 176)}
P = 14  # 모자처럼 기본 그림 밖으로 나가는 부분을 위한 여백
def grid(path, who, clean=True):
    A = np.asarray(Image.open(path).convert('RGBA')).astype(float); sx, px, sy, py, bx, by, bw, bh = GRID[who]; W, H = int((A.shape[1] - px) / sx), int((A.shape[0] - py) / sy); o = np.zeros((H, W, 4), np.uint8)
    for j in range(H):
        for i in range(W):
            q = A[int(py + (j + .25) * sy):int(py + (j + .75) * sy) + 1, int(px + (i + .25) * sx):int(px + (i + .75) * sx) + 1].reshape(-1, 4); k = q[:, 3] > 127
            if len(q) and k.mean() > .5: o[j, i] = [*np.median(q[k][:, :3], 0), 255]
    al = o[..., 3] > 0; seen = np.zeros_like(al)
    for j in range(H):
        for i in range(W):
            if not al[j, i] or seen[j, i]: continue
            q = deque([(j, i)]); seen[j, i] = 1; c = []
            while q:
                y, x = q.popleft(); c.append((y, x))
                for a in (y - 1, y, y + 1):
                    for b in (x - 1, x, x + 1):
                        if 0 <= a < H and 0 <= b < W and al[a, b] and not seen[a, b]: seen[a, b] = 1; q.append((a, b))
            if clean and len(c) < 14:
                for y, x in c: o[y, x] = 0
    pad = np.zeros((H + 2 * P, W + 2 * P, 4), np.uint8); pad[P:P + H, P:P + W] = o; return pad[by:by + bh + 2 * P, bx:bx + bw + 2 * P]
HAIR = {'maru': ['#2b2930', '#3a3840', '#44424b'], 'miho': ['#cfc7d2', '#ece6e6', '#faf6f0']}
SPEC = {
    'maru': dict(cx=66, legs=[(36, 61), (65, 94)], hem=148, fish=lambda x, y: (x < 32 and 70 <= y < 92) or (11 <= x <= 18 and y >= 36), tip=(15, 35), head=(47, 92, 34, 60), chest=(57, 87, 59, 106), cloth=['#26242b', '#37353d', '#403e47'], edge='#241612'),
    'miho': dict(cx=60, legs=[(36, 60), (61, 85)], hem=151, fish=lambda x, y: (x >= 100 and 52 <= y < 102) or (107 <= x <= 118 and 32 <= y < 102), tip=(116, 31), head=(46, 81, 33, 60), chest=(46, 77, 57, 112), cloth=HAIR['miho'], edge='#241612'),
}
# 스킨마다 다른 뒷모습 옷감. [어두움, 중간, 밝음]과 덮는 범위
SKIN = {
    'maru_winter': dict(chest=(50, 90, 57, 118), cloth=['#7d1420', '#9b1f2e', '#ad2a38'], hem=140, emblem='hood'), 'maru_varsity': dict(chest=(50, 91, 57, 116), cloth=['#d98d22', '#f0a62c', '#f6b648'], hem=147, emblem='banana'),
    'maru_aloha': dict(chest=(52, 89, 62, 112), cloth=['#0f5a57', '#13716a', '#1f8a7c'], hem=140, emblem='flower'), 'maru_pumpkin': dict(chest=(48, 92, 60, 130), cloth=['#251f2c', '#352d3d', '#403749'], hem=146, emblem='bat'),
    'maru_cyber': dict(chest=(52, 90, 58, 118), cloth=['#17161b', '#232228', '#2c2b32'], hem=146, emblem='circuit', keep=True), 'miho_witch': dict(hem=142), 'miho_sea': dict(hem=146, chest=(42, 82, 57, 108)), 'miho_neon': dict(hem=147), 'miho_street': dict(hem=163, chest=(42, 81, 57, 112)), 'miho_tree': dict(hem=145),
}
rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]
def art(name):  # 등판 무늬. (x, y, 색)
    o = []
    if name == 'circuit':
        for y in range(68, 112): o += [(71, y, '#22e6f0'), (72, y, '#22e6f0')] if y % 11 else []
        for k, y in ((1, 74), (-1, 82), (1, 90), (-1, 98)): o += [(71 + k * i, y + i // 3, '#22e6f0') for i in range(2, 12)]
    if name == 'banana':
        for i in range(-9, 10): o += [(71 + i, 86 - int((i / 9) ** 2 * 8) + j, '#fff2d2' if j in (0, 4) else '#7a4a16' if j == 5 else '#ffd24a') for j in range(0, 6 - abs(i) // 3)]
    if name == 'flower':
        for cx, cy in ((62, 74), (79, 84), (65, 99)): o += [(cx + dx, cy + dy, '#f6ecd2' if dx * dx + dy * dy > 3 else '#f0b030') for dx in range(-5, 6) for dy in range(-5, 6) if dx * dx + dy * dy < 14 + 13 * abs(np.cos(2.5 * np.arctan2(dy, dx + .01)))]
    if name == 'bat':
        for i in range(-13, 14): u = abs(i) / 13; o += [(70 + i, 88 + j + int(6 * u * u) + (2 if abs(i) % 5 == 0 and j > 3 else 0), '#f08a22') for j in range(0, int(8 - 6 * u))]
        o += [(67, 86, '#f08a22'), (73, 86, '#f08a22')]
    if name == 'hood':
        for i in range(-13, 14): d = int(np.sqrt(max(0, 1 - (i / 13.5) ** 2)) * 17); o += [(70 + i, 60 + j, '#f3e6d0' if j > d - 5 or abs(i) > 10 else '#8b1a28' if (i + j) % 7 else '#7d1420') for j in range(0, d)] + [(70 + i, 60 + d, '#2a1612')]
    return o

def build(name, path, out):
    who = name[:4]; s = {**SPEC[who], **SKIN.get(name, {})}; im = grid(path, who, not s.get('keep')); H, W = im.shape[:2]; rnd = random.Random(5); part = np.zeros((H, W), int); bh = GRID[who][7]  # 0 몸, 1 물고기, 2·3 다리
    for y in range(H):
        for x in range(W):
            u, v = x - P, y - P
            if s['fish'](u, v): part[y, x] = 1
            elif v >= s['hem']:
                for k, (a, b) in enumerate(s['legs']):
                    if a <= u < b: part[y, x] = 2 + k
    pick = lambda im, k: np.where((part == k)[..., None], im, 0).astype(np.uint8); back = im.copy()
    def cover(box, cols, wave, lo):
        x0, x1, y0, y1 = (v + P for v in box)
        for x in range(x0, x1):
            u = (x - (x0 + x1) / 2) / ((x1 - x0) / 2); end = y1 - int(abs(u) ** 2 * lo) - rnd.randint(0, 5) - (x // 3 % 3) * 2
            for y in range(y0, end):
                if back[y, x, 3] == 0 or part[y, x] == 1: continue
                w = .16 * np.sin((y - P) * .33 + (u > 0) * 2)
                if abs(u) > .86 + w and y > y0 + 3: continue
                edge = abs(u) > .78 + w and lo > 8; dy = (y - y0) / (y1 - y0); lit = .1 < dy - .1 * u * u < .22; t = (x - P + int(wave * np.sin((y - P) / 9 + x * .05) + u * (y - y0) * -.12)) % 9; ok = end - y > 1 and not edge
                back[y, x, :3] = rgb(cols[0] if t == 0 else cols[1] if t < 5 else cols[2]) if ok else rgb(s['edge'])
                if lit and t > 4 and ok: back[y, x, :3] = np.minimum(255, back[y, x, :3].astype(int) + 14)
    cover(s['chest'], s['cloth'], 1.2, 16)
    for x, y, c in art(s.get('emblem', '')):
        if back[y + P, x + P, 3]: back[y + P, x + P, :3] = rgb(c)
    cover(s['head'], HAIR[who], 1.6, 4)
    def frame(src, k):  # 0 서기, 1·3 왼발·오른발 들기, 2·4 지나가기
        o = Image.new('RGBA', (FW + 2 * P, FH + 2 * P)); ox, oy = FW // 2 - s['cx'], FH - bh; bob = [0, 2, 0, 2, 0][k]; hem = s['hem'] + P
        for leg in (2, 3):
            up = 5 if (k == 1 and leg == 2) or (k == 3 and leg == 3) else 0; L = Image.fromarray(pick(src, leg)); o.alpha_composite(L, (ox, oy - up))
            for q in range(1, bob + 1): o.alpha_composite(L.crop((0, hem, W, hem + 2)), (ox, oy - up + hem - q))
        o.alpha_composite(Image.fromarray(pick(src, 0)), (ox, oy - bob)); return o.crop((P, P, P + FW, P + FH))
    fish = Image.fromarray(pick(im, 1)); bb = fish.getbbox(); fish = fish.crop(bb); sheet = Image.new('RGBA', (FW * 5 + 40, FH * 2)); sheet.paste(fish, (FW * 5, 0))
    for k in range(5): sheet.paste(frame(im, k), (FW * k, 0)); sheet.paste(frame(back, k).transpose(Image.FLIP_LEFT_RIGHT), (FW * k, FH))
    a = np.asarray(sheet).copy(); a[a[..., 3] == 0] = 0; f = out / f'{name}.webp'; Image.fromarray(a).save(f, lossless=True, quality=100, method=6, exact=False); tx, ty = s['tip']; print(name, f.stat().st_size, 'fish', fish.size, '낚싯대 끝', (tx + FW // 2 - s['cx'], ty + FH - bh), '고리', (tx + P - bb[0], ty + P - bb[1]))
if __name__ == '__main__':
    out = pathlib.Path('src/assets/skins'); out.mkdir(exist_ok=True)
    for f in sorted(pathlib.Path(sys.argv[1]).glob('m*.png')): build(f.stem, f, out)
