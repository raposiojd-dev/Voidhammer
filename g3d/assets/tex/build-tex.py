# Poly Haven photo textures (CC0) made ready for the game: broad light and dark taken out so a tile doesn't show, the photo's own colour
# pulled back to the tint the game's Realm colours were mixed for, 512 px. Usage: python3 -I build-tex.py <src1> <src2> <out>
import sys, os, numpy as np
from PIL import Image
A, B, OUT = sys.argv[1:4]
def find(n, k):
    for d in (A, B):
        for f in os.listdir(d):
            b = f.split('__')[-1]
            if k == 'd' and b in (n + '_diff.jpg', n + '.jpg'): return os.path.join(d, f)
            if k == 'n' and b in (n + '_nor_gl.jpg', n + '_nor.jpg'): return os.path.join(d, f)
    raise SystemExit('missing ' + n)
def load(p): return np.asarray(Image.open(p).convert('RGB').resize((512, 512), Image.LANCZOS)).astype(np.float32) / 255
def wrapblur(a, s):
    f = np.fft.fftfreq(512)[:, None]; g = np.exp(-2 * (np.pi * s) ** 2 * (f ** 2 + f.T ** 2)); return np.real(np.fft.ifft2(np.fft.fft2(a) * g))
# name: photo, tint, how much of the photo's own colour stays, how much broad light and dark stays, contrast
T = dict(stone=('medieval_blocks_03', (1, .98, .95), .5, .4, 1.1), ashlar=('large_sandstone_blocks_01', (1, .99, .96), .4, .4, .8), brick=('medieval_red_brick', (1, .9, .84), .6, .4, 1),
  plaster=('white_plaster_02', (1, .97, .9), .5, .7, 1.1), planks=('weathered_planks', (1, .82, .63), .5, .5, 1), beam=('rough_wood', (1, .84, .67), .4, .4, 1), thatch=('thatch_roof_angled', (1, .88, .62), .5, .3, .9),
  slate=('roof_slates_02', (.95, .98, 1), .5, .4, 1.1), tile=('clay_roof_tiles_02', (1, .78, .62), .6, .4, 1), cobble=('cobblestone_floor_04', (1, .975, .93), .55, .35, 1), dirt=('rocky_trail', (1, .9, .75), .6, .35, .72), grass=('forrest_ground_01', (.93, 1.03, .66), .7, .3, 1))
def flat(d, keep):
    l = d @ np.array([.3, .59, .11], np.float32); low = wrapblur(l, 50); m = l.mean(); return d * ((m + (low - m) * keep) / low)[..., None]
for k, (n, tint, hue, keep, con) in T.items():
    d = flat(load(find(n, 'd')), keep); l = d @ np.array([.3, .59, .11], np.float32); rel = d / d.mean((0, 1)); rl = (l / l.mean())[..., None]
    c = (rl + (rel - rl) * hue); c = 1 + (c - 1) * con; c = c * np.array(tint) * .63
    Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/{k}.webp', quality=84, method=6)
    Image.fromarray((load(find(n, 'n')) * 255).astype(np.uint8)).save(f'{OUT}/{k}_n.webp', quality=82, method=6)
# the house models: five surfaces one under another; light, then the two halves of the relief, side by side in grey
L = ['roof_slates_02', 'medieval_blocks_05', 'rough_wood', 'white_plaster_02', 'rock_face']; S = np.zeros((512 * 5, 1536), np.float32)
for i, n in enumerate(L):
    d = flat(load(find(n, 'd')), .4); l = d @ np.array([.3, .59, .11], np.float32); S[i * 512:i * 512 + 512, :512] = np.clip(l / l.mean() * .5, 0, 1)
    r = load(find(n, 'n')) if n != 'rock_face' else None
    if r is None: h = l / l.mean(); r = np.stack([.5 - (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .8, .5 + (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .8], -1)
    S[i * 512:i * 512 + 512, 512:1024] = r[..., 0]; S[i * 512:i * 512 + 512, 1024:] = r[..., 1]
Image.fromarray((np.clip(S, 0, 1) * 255).astype(np.uint8)).save(f'{OUT}/house.webp', quality=82, method=6)
