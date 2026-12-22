"""뭉게구름 그림(clouds-a.webp, clouds-b.webp)과 구름바다 그림(sea.webp)을 만든다. PyTorch 와 CUDA 가 필요하다.  python src/maps/skyisle/bake/clouds.py

공을 여러 단계로 쌓아 구름 덩어리를 만들고, 빛을 여섯 쪽에서 따로 비춰 채널마다 담는다.
맵에서는 해의 방향에 맞춰 채널을 섞으므로 그림 한 벌로 모든 시간대를 그린다.
  a: R 오른쪽 빛, G 왼쪽 빛, B 위쪽 빛, A 덮는 정도      b(절반 크기): R 앞쪽 빛, G 두께, B 하늘이 보이는 정도
"""
import math, os, sys
import numpy as np, torch, torch.nn.functional as F
from PIL import Image
D = 'cuda'; HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def noise3(shape, cells, gen):
    g = torch.rand((1, 1, *[max(2, int(c) + 2) for c in cells]), generator=gen, device=D)
    return F.interpolate(g, size=shape, mode='trilinear', align_corners=False)[0, 0]

def blur(v, s, dims=(0, 1, 2)):
    k = int(s * 3) | 1; x = torch.arange(-k, k + 1, device=D, dtype=v.dtype); w = torch.exp(-x * x / (2 * s * s)); w /= w.sum(); v = v[None, None]
    for d in dims: sh = [1, 1, 1, 1, 1]; sh[d + 2] = -1; p = [0, 0, 0]; p[d] = k; v = F.conv3d(v, w.view(sh), padding=p)
    return v[0, 0]

def spheres(seed, roots, kids=(15, 11, 7), shrink=(0.46, 0.44, 0.45)):
    """roots: [x, y, z, r]. 겉면에 작은 공을 거듭 붙여 꽃양배추 모양을 만든다. 아래쪽에는 덜 붙인다"""
    r = np.random.default_rng(seed); out = [np.array(roots, float)]; cur = out[0]
    for n, k in zip(kids, shrink):
        new = []
        for x, y, z, R in cur:
            for _ in range(n):
                u = r.uniform(-0.45, 1); a = r.uniform(0, 6.283); h = math.sqrt(1 - u * u); q = R * k * r.uniform(0.6, 1.2); d = R * r.uniform(0.8, 0.98)
                new.append((x + math.cos(a) * h * d, y + u * d, z + math.sin(a) * h * d, q))
        cur = np.array(new); out.append(cur)
    return np.concatenate(out)

def render(seed, W, H, roots, aspect, sigma=0.16, base=0.06, S=1.0):
    """W, H 화면 크기, aspect 가로/세로. 좌표는 세로 0~1, 가로 0~aspect"""
    gen = torch.Generator(D).manual_seed(seed); gw, gh = int(W * S), int(H * S); gd = int(gh * 0.56); px = gh; f = torch.full((gd, gh, gw), -1.0, device=D, dtype=torch.half)
    # 좌표를 흐트러뜨릴 잡음
    for x, y, z, R in spheres(seed, roots):
        if y + R < base: continue
        c = [(z + 0.28) * px, y * px, x * px]; rr = R * px * 1.12 + 2; lo = [max(0, int(q - rr)) for q in c]; hi = [min(m, int(q + rr) + 1) for q, m in zip(c, (gd, gh, gw))]
        if any(a >= b for a, b in zip(lo, hi)): continue
        ax = [torch.arange(a, b, device=D, dtype=torch.float32) - q for a, b, q in zip(lo, hi, c)]
        d = torch.sqrt(ax[0][:, None, None] ** 2 + ax[1][None, :, None] ** 2 + ax[2][None, None, :] ** 2); v = ((R * px - d) / px).half(); s = f[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]]; torch.maximum(s, v, out=s)
    sh = (gd, gh, gw); n = torch.zeros(sh, device=D, dtype=torch.half); amp = 1.0
    for c in (22, 46, 96, 190): n += (noise3(sh, (c * 0.56, c, c * aspect), gen).half() - 0.5) * amp; amp *= 0.56
    f += n * 0.018; yy = (torch.arange(gh, device=D) / px).half()[None, :, None]
    # 밑은 평평하고 성기게 풀린다
    low = noise3((gd, 1, gw), (9, 1, 14 * aspect), gen).half(); f -= torch.clamp((base + 0.02 + low * 0.03 - yy) / 0.05, 0, 3) * 0.05
    del n; rho = torch.clamp(f * px * 0.45, 0, 1); del f; torch.cuda.empty_cache()
    soft = blur(rho.half(), 5.0 * px / 1024); k = sigma * 1024 / px
    def light(dim, flip):
        v = torch.flip(rho, (dim,)) if flip else rho
        c = torch.cumsum(v, dim, dtype=torch.float32).half(); c = torch.flip(c, (dim,)) if flip else c
        L = 0.66 * torch.exp(-c * k * 0.5) + 0.34 * torch.exp(-c * k * 0.06); del c
        # 겉면의 기울기로 덩어리마다 둥근 음영을 준다
        gr = torch.zeros_like(soft); idx = [slice(None)] * 3; a = list(idx); b = list(idx); m = list(idx); a[dim] = slice(2, None); b[dim] = slice(None, -2); m[dim] = slice(1, -1); gr[tuple(m)] = soft[tuple(a)] - soft[tuple(b)]; gr *= (-1 if flip else 1) * px / 1024 * 9
        L *= torch.clamp(0.62 + gr, 0.2, 1.05); return L
    # 앞(깊이 0)에서부터 겹쳐 그린다
    al = (rho * min(0.9, k * 2.2)).half(); T = torch.cumprod(1 - al.float(), 0).half(); w = al.clone(); w[1:] *= T[:-1]; cover = 1 - T[-1].float(); thick = rho.sum(0, dtype=torch.float32) / gd; del T, al
    out = []
    for dim, flip in ((2, True), (2, False), (1, True), (0, False)): out.append((w * light(dim, flip)).sum(0, dtype=torch.float32) / cover.clamp(1e-3)); torch.cuda.empty_cache()
    sky = torch.exp(-torch.flip(torch.cumsum(torch.flip(soft, (1,)), 1, dtype=torch.float32), (1,)) * k * 0.05).half(); out.append((w * sky).sum(0, dtype=torch.float32) / cover.clamp(1e-3)); out.append(torch.clamp(thick * 3.2, 0, 1)); out.append(cover)
    im = torch.stack(out)[None]; im = torch.flip(im, (2,)); im = F.interpolate(im, size=(H, W), mode='bicubic', align_corners=False, antialias=False)[0].clamp(0, 1); return im  # right,left,top,front,sky,thick,cover

def paint(im):
    """붓으로 칠한 듯 면을 정리한다(구와하라 거르기). 윤곽은 남고 안쪽은 부드러워진다"""
    x = im[:6]; r = 3; k = r + 1; best = None; outs = []; g = x[:4].mean(0, keepdim=True)
    pad = F.pad(x[None], (r, r, r, r), mode='replicate'); pg = F.pad(g[None], (r, r, r, r), mode='replicate')
    m = F.avg_pool2d(pad, k, 1); mg = F.avg_pool2d(pg, k, 1); v = F.avg_pool2d(pg * pg, k, 1) - mg * mg; H, W = x.shape[1:]
    ms = torch.stack([m[0, :, a:a + H, b:b + W] for a in (0, r) for b in (0, r)]); vs = torch.stack([v[0, 0, a:a + H, b:b + W] for a in (0, r) for b in (0, r)]); w = 1 / (vs + 1e-5) ** 4; w = w / w.sum(0, keepdim=True)
    y = (ms * w[:, None]).sum(0); y = F.avg_pool2d(F.pad(y[None], (1, 1, 1, 1), mode='replicate'), 3, 1)[0]; return torch.cat([y * 0.7 + x * 0.3, im[6:]])

def spread(im):
    """투명한 곳까지 색을 번지게 해 가장자리에 검은 테가 생기지 않게 한다"""
    a = im[6:7]; x = im[:6] * a; w = a.clone(); y = x.clone(); ww = w.clone()
    for _ in range(7): x = F.avg_pool2d(F.pad(x[None], (4, 4, 4, 4)), 9, 1)[0]; w = F.avg_pool2d(F.pad(w[None], (4, 4, 4, 4)), 9, 1)[0]; m = (ww < 0.02).float(); y = y + x * m * 0.999; ww = ww + w * m * 0.999
    return torch.cat([torch.where(a > 0.01, im[:6], y / ww.clamp(1e-6)), a])

# 구름마다 큰 공의 자리. [가로, 세로, 깊이, 반지름]
HERO = [[.12, .09, .03, .08], [.23, .13, 0, .12], [.38, .15, -.04, .15], [.55, .15, .03, .16], [.72, .14, 0, .14], [.86, .1, .03, .09], [.29, .3, .03, .12], [.44, .32, 0, .16], [.62, .33, .03, .16], [.76, .27, .05, .1], [.35, .47, .05, .1], [.5, .5, 0, .15], [.66, .5, .02, .13], [.42, .63, .03, .09], [.55, .67, 0, .14], [.68, .64, .05, .08], [.5, .8, .02, .1], [.61, .8, 0, .105], [.57, .89, .01, .07]]
TOWER = [[.3, .1, 0, .1], [.48, .13, 0, .15], [.66, .1, .02, .1], [.46, .32, 0, .135], [.55, .36, .04, .1], [.44, .52, 0, .115], [.51, .6, .03, .08], [.42, .7, 0, .085], [.45, .82, .01, .055], [.62, .24, 0, .08], [.33, .27, .03, .075], [.8, .07, 0, .05], [.18, .07, 0, .05]]
HEAP = [[.13, .1, 0, .09], [.29, .15, 0, .14], [.48, .18, .02, .17], [.67, .16, 0, .15], [.84, .1, 0, .09], [.37, .33, .02, .13], [.56, .37, 0, .15], [.7, .32, .03, .1], [.46, .5, .02, .1], [.6, .53, .01, .09]]
BANK = [[.14, .1, 0, .09], [.3, .16, .02, .13], [.5, .14, 0, .13], [.7, .2, .02, .17], [.9, .16, 0, .14], [1.08, .24, .02, .19], [1.28, .2, 0, .16], [1.47, .15, .02, .13], [1.65, .13, 0, .11], [1.83, .08, 0, .08], [.68, .4, .02, .1], [1.05, .46, 0, .14], [1.17, .42, .03, .11], [1.0, .62, .01, .08], [1.32, .36, .02, .09], [.32, .3, 0, .07]]

def sea(N=1024):
    """위에서 내려다본 구름바다. 이어 붙일 수 있다. R G 기울기, B 높이, 그늘은 높이에서 만든다"""
    r = np.random.default_rng(5); f = torch.zeros((N, N), device=D); g = torch.arange(N, device=D, dtype=torch.float32) / N
    for n, R0, sink in ((46, .13, 0), (240, .06, .35), (1100, .029, .4), (4200, .0135, .45)):
        src = f.clone()
        for x, y, k in zip(r.uniform(0, 1, n), r.uniform(0, 1, n), r.uniform(.55, 1.15, n)):
            R = R0 * k; h = src[int(y * N) % N, int(x * N) % N].item() - R * sink; m = int(R * N) + 2; ix = (torch.arange(-m, m, device=D) + int(x * N)) % N; iy = (torch.arange(-m, m, device=D) + int(y * N)) % N
            dx = (g[ix] - x + 0.5) % 1 - 0.5; dy = (g[iy] - y + 0.5) % 1 - 0.5; q = R * R - dx[None] ** 2 - dy[:, None] ** 2; v = torch.where(q > 0, h + torch.sqrt(q.clamp(0)) * 0.8, torch.full_like(q, -1)); f[iy[:, None], ix[None]] = torch.maximum(f[iy[:, None], ix[None]], v)
    t = f[None, None]; t = F.avg_pool2d(F.pad(t, (2, 2, 2, 2), mode='circular'), 5, 1); nx = (torch.roll(t, 1, 3) - torch.roll(t, -1, 3)) * N / 2; ny = (torch.roll(t, 1, 2) - torch.roll(t, -1, 2)) * N / 2; h = (t - t.min()) / (t.max() - t.min()); im = torch.cat([nx * 0.33 + 0.5, ny * 0.33 + 0.5, h], 1)[0].clamp(0, 1)
    Image.fromarray((im.permute(1, 2, 0) * 255 + 0.5).byte().cpu().numpy(), 'RGB').save(f'{HERE}/sea.webp', quality=88, method=6); print('sea', os.path.getsize(f'{HERE}/sea.webp') // 1024, 'KB')

def main():
    sea()
    if 'sea' in sys.argv: return
    q = 1.0; N = int(2048 * q); h = N // 2; at = torch.zeros((7, N, N * 2), device=D)
    def put(im, x, y): im = spread(paint(im)); at[:, y:y + im.shape[1], x:x + im.shape[2]] = im
    put(render(3, N, N, HERO, 1, S=0.62), 0, 0); put(render(8, h, h, TOWER, 1), N, 0); put(render(21, h, h, HEAP, 1), N + h, 0); put(render(34, N, h, BANK, 2, S=0.8), N, h)
    a = (at[[0, 1, 2, 6]].permute(1, 2, 0) * 255 + 0.5).clamp(0, 255).byte().cpu().numpy(); b = F.interpolate(at[None, [3, 5, 4]], scale_factor=0.5, mode='area')[0]; b = (b.permute(1, 2, 0) * 255 + 0.5).clamp(0, 255).byte().cpu().numpy()
    Image.fromarray(a, 'RGBA').save(f'{HERE}/clouds-a.webp', quality=88, method=6, exact=True); Image.fromarray(b, 'RGB').save(f'{HERE}/clouds-b.webp', quality=86, method=6)
    for n in ('clouds-a', 'clouds-b'): print(n, os.path.getsize(f'{HERE}/{n}.webp') // 1024, 'KB')
if __name__ == '__main__': main()
