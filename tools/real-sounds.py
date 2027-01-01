#!/usr/bin/env python3
# Builds every sound in g3d/assets/world and g3d/assets/magic from recordings (John, 1 Jan 2027: real ones, nothing synthesised).
#   npm pack game-sound-effects@0.2.6 && tar xzf game-sound-effects-0.2.6.tgz
#   SWORDS=folder python3 tools/real-sounds.py package/public/sounds [name pattern]
# VOICES is where four recordings of people are, all CC0 from opengameart.org (John, 2 Jan 2027: "battle cries and shouts... needs to be realistic"):
# "Male Grunt/Yelling sounds" by HaelDB, unpacked into y/; "Crowd Shouting/Speaking Ambience"; "Female Hurt Grunts & Groans" by AuraVoice.
# SWORDS is where the two parts of "Medieval sound effects - Weapon impacts" (Ben Jaszczak and Brian Nelson, CC0, opengameart.org/node/146863) are unpacked:
# real swords, axes, spears and maces struck together (John, 2 Jan 2027: "steel on steel... the ringing of steel clashing").
# The recordings are CC0 (Kenney, OpenGameArt and Freesound authors; see g3d/assets/CREDITS.md). All this does is cut, layer, slow down or
# speed up, and equalise them. A phone speaker has nothing under 150 Hz, so whatever is left of a sound above that is what gets levelled.
import sys, os, re, subprocess, random
import numpy as np
SR = 44100; SRC = sys.argv[1]; ONLY = sys.argv[2] if len(sys.argv) > 2 else ''; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'g3d', 'assets'); C = {}
K = {'o': 'opengameart/', 'f': 'freesound/', 'i': 'impact-sounds/', 'r': 'rpg-audio/', 's': 'sci-fi-sounds/'}
def raw(n):
    if n not in C:
        if n[0] == 'v': p = os.path.join(os.environ.get('VOICES', ''), 'y/yelling sounds/' + n[2:] + '.wav' if '.' not in n else n[2:])
        elif n[0] == 'w': p = next((os.path.join(d, f) for d, _, q in os.walk(os.environ.get('SWORDS', '')) for f in q if f == n[2:] + '.wav'), 'missing')
        else: p = os.path.join(SRC, K[n[0]] + n[2:] + '.mp3')
        r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
        if not r: raise SystemExit('missing ' + p)
        C[n] = np.frombuffer(r, np.float32).astype(np.float64)
    return C[n].copy()
def rate(x, r): return x if r == 1 else np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)
def eq(x, lo=0, hi=0, tilt=0, peak=None): # lo, hi: corners in Hz. tilt: dB an octave about 700 Hz. peak: (Hz, dB, octaves)
    n = len(x) + 4096; X = np.fft.rfft(x, n); f = np.maximum(np.fft.rfftfreq(n, 1 / SR), 1); g = np.ones(len(f))
    if lo: g *= 1 / np.sqrt(1 + (lo / f) ** 6)
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** 4)
    if tilt: g *= 10 ** (np.clip(np.log2(f / 700), -4, 4) * tilt / 20)
    if peak: g *= 10 ** (peak[1] * np.exp(-(np.log2(f / peak[0]) / peak[2]) ** 2) / 20)
    return np.fft.irfft(X * g, n)[:len(x)]
def fade(x, a=0.002, b=0.03):
    x = x.copy(); i, j = min(len(x), int(a * SR)), min(len(x), int(b * SR))
    if i: x[:i] *= np.linspace(0, 1, i)
    if j: x[-j:] *= np.linspace(1, 0, j)
    return x
def norm(x, v=1.0): m = np.abs(x).max(); return x * (v / m) if m > 0 else x
# one layer: a recording, how loud, when, and how it's cut. t0,t1: the piece of it; r: speed; rev: backwards; swell/decay in seconds
def L(n, v=1, at=0, r=1, t0=0, t1=None, rev=False, swell=0, decay=0, **e):
    x = raw(n)[int(t0 * SR):None if t1 is None else int(t1 * SR)]; x = rate(x, r); x = x[::-1] if rev else x
    if e: x = eq(x, **e)
    x = fade(norm(x), 0.002, min(0.25, len(x) / SR * 0.25)); t = np.arange(len(x)) / SR
    if swell: x = x * np.minimum(1, (t / swell)) ** 2
    if decay: x = x * np.exp(-t / decay)
    return x * v, int(at * SR)
# one weapon strike, as it was recorded: where it is in the file and how long it is left to die away. Never stretch or hold single notes of the
# ring: John heard that as "an out of tune piano" (2 Jan 2027). air > 0 brings up the whole tail together, a little, and leaves its tone alone
def B(n, t0, d=1.2, v=1, at=0, r=1, air=0, top=1, lo=90, decay=0):
    x = norm(eq(rate(raw('w:' + n)[int(t0 * SR):int((t0 + d) * SR)], r), lo=lo)); t = np.arange(len(x)) / SR
    if air:
        w = int(0.02 * SR); e = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same')) + 1e-5; x = x * (1 + (np.clip((e.max() / e) ** air, 1, 5) - 1) * np.clip((t - 0.01) / 0.04, 0, 1) * np.exp(-t / 0.3))
    if top != 1: x = x - eq(x, lo=6500) * (1 - top)
    if decay: x = x * np.exp(-t / decay)
    return fade(x, 0.0006, min(0.15, d * 0.25)) * v, int(at * SR)
def mix(*ls, D=None):
    n = max(a + len(x) for x, a in ls); o = np.zeros(n)
    for x, a in ls: o[a:a + len(x)] += x
    return fade(o[:int(D * SR)], 0, 0.12) if D and len(o) > D * SR else o
# a loop: the last piece laid under the first so it turns over without a seam, then 0.4 s of the start again past the end (worldsound.js loops inside)
def loop(x, D, x9=0.9):
    n, c = int(D * SR), int(x9 * SR); 
    if len(x) < n + c: x = np.concatenate([np.concatenate([x[:-c], x[-c:] * np.linspace(1, 0, c) + x[:c] * np.linspace(0, 1, c)]), x[c:]]) if len(x) > 2 * c else x; 
    while len(x) < n + c: x = np.concatenate([x[:-c], x[-c:] * np.sqrt(np.linspace(1, 0, c)) + x[:c] * np.sqrt(np.linspace(0, 1, c)), x[c:]])
    a = x[:n].copy(); w = np.linspace(0, 1, c); a[:c] = a[:c] * np.sqrt(w) + x[n:n + c] * np.sqrt(1 - w); return np.concatenate([a, a[:int(0.4 * SR)]])
def scatter(names, D, n, v=(0.3, 1), r=(0.85, 1.15), **e): # the same few recordings dropped at odd moments round a loop
    o = np.zeros(int(D * SR)); q = [fade(norm(eq(raw(k), **e) if e else raw(k)), 0.004, 0.08) for k in names]
    for i in range(n):
        x = rate(random.choice(q), random.uniform(*r)) * random.uniform(*v); a = random.randrange(len(o))
        for k in range(0, len(x), len(o)): s = x[k:k + len(o)]; j = (a + np.arange(len(s))) % len(o); o[j] += s
    return np.concatenate([o, o[:int(0.4 * SR)]])
W, G, LP = {}, {}, set(); R = random.uniform
def takes(d, k, n, f):
    for i in range(1, n + 1): d[f'{k}{i}'] = (lambda i=i: f(i - 1))
F = lambda k, i: f'{k}_{i:03d}'
# ---------- feet ----------
takes(W, 'step_dirt', 5, lambda i: mix(L(f'r:footstep0{i}', 1, lo=130, tilt=1.5), L(F('i:footstep_grass', i), 0.35, 0.01, lo=200, tilt=3)))
takes(W, 'step_grass', 5, lambda i: mix(L(F('i:footstep_grass', i), 0.9, lo=150, tilt=3, t1=0.4), L(f'o:leaves-{1 + i % 3}', 0.3, 0.02, r=1.25, t0=0.05, t1=0.4, hi=6500)))
takes(W, 'step_stone', 5, lambda i: mix(L(F('i:footstep_concrete', i), 1, lo=160, tilt=4), L(f'r:footstep0{5 + i}', 0.7, 0.004, lo=220, tilt=3)))
takes(W, 'step_wood', 5, lambda i: mix(L(F('i:footstep_wood', i), 0.9, lo=120, tilt=4), L(F('i:impactWood_light', i), 0.3, 0.003, r=0.75, lo=180), L(f'r:footstep0{i}', 0.25, 0.01, lo=300)))
takes(W, 'step_snow', 5, lambda i: mix(L(F('i:footstep_snow', i), 1, lo=180, tilt=2.5)))
takes(W, 'step_water', 4, lambda i: mix(L(f'o:splash-{[1, 2, 5, 1][i]}', 0.8, r=[1, 1.15, 1, 0.85][i], t1=0.5), L(f'r:footstep0{i}', 0.35, lo=150)))
# a horse's foot is half a tonne coming down: a deep thud with turf or grit thrown up by it; on stone, the clop and a touch of the shoe
takes(W, 'hoof', 6, lambda i: mix(L(F('i:impactSoft_heavy', i % 5), 0.24, r=0.85, lo=110, t1=0.22), L(F('i:impactPlank_medium', i % 5), 0.5, r=0.72, lo=240, hi=1500, t1=0.12), L(F('i:footstep_grass', [0, 1, 2, 4, 0, 1][i]), 0.95, 0.006, r=0.85, lo=350, t1=0.3), L(f'r:footstep0{[0, 1, 2, 4, 5, 6][i]}', 0.9, 0.008, r=0.85, lo=260, t1=0.25)))
takes(W, 'hoofs', 5, lambda i: mix(L(F('i:impactPlank_medium', i % 5), 0.95, r=1.05, lo=380, t1=0.13), L(F('i:footstep_concrete', i % 5), 0.9, 0.002, r=0.85, lo=300), L(F('i:impactSoft_heavy', i % 5), 0.16, r=0.95, lo=110, hi=500, t1=0.2), L(F('i:impactMetal_light', i % 5), 0.14, 0.003, lo=1500, t1=0.09)))
# the saddle and the bridle, once a stride
takes(W, 'tack', 4, lambda i: mix(L(['r:creak1', 'r:creak2', 'r:creak3', 'r:creak1'][i], 0.4, r=[1.5, 1.35, 1.6, 1.8][i], lo=250, t1=0.22), L(['r:beltHandle1', 'r:beltHandle2', 'r:clothBelt', 'r:clothBelt2'][i], 0.7, 0.02, lo=250, t1=0.3), L(f'o:chain-{i + 1}', 0.3, 0.03, r=0.8, lo=1400, hi=6000, t1=0.28)))
# ---------- work ----------
takes(W, 'chop', 3, lambda i: mix(L(f'o:wood_chop-{[1, 2, 4][i]}', 1, t1=0.5, lo=120), L(F('i:impactWood_heavy', i), 0.8, 0.002, lo=130, tilt=1.5), L('r:chop', 0.4)))
W['fell'] = lambda: mix(L('o:twig_snap-1', 0.5, 0), L('r:creak1', 0.55, 0.1, r=0.55), L('r:creak2', 0.7, 0.55, r=0.5), L('o:twig_snap-2', 0.6, 0.9, r=0.8), L('o:leaves-4', 0.75, 1.1, r=0.8), L('o:whoosh-1', 0.35, 1.0, r=0.8, hi=3000), L('o:ground_slam-1', 1, 1.75, r=0.75, lo=80, tilt=2), L('i:impactWood_heavy_002', 1, 1.75, r=0.55, lo=90), L('o:leaves-2', 0.7, 1.75, r=0.75), L('o:twig_snap-1', 0.5, 1.86, r=0.7), D=3.4)
takes(W, 'pick', 4, lambda i: mix(L(F('i:impactMining', i), 1, lo=120), L(F('i:impactMetal_light', i), 0.22, r=1.1), L('o:dig-1', 0.25, 0.05, hi=5000)))
W['crumble'] = lambda: mix(L('i:impactMining_001', 1, r=0.7), L('i:impactMining_003', 0.8, 0.1, r=0.8), L('i:impactMining_000', 0.6, 0.27, r=0.9), L('i:impactMining_004', 0.45, 0.42, r=1.05), L('o:dig-1', 0.7, 0.05, r=0.6), L('o:ground_slam-3', 0.7, 0.02, r=0.8), L('i:impactMining_002', 0.3, 0.62, r=1.2), L('o:dig-1', 0.4, 0.45, r=0.8))
takes(W, 'sickle', 2, lambda i: mix(L(['r:knifeSlice', 'r:knifeSlice2'][i], 0.7), L(f'o:leaves-{1 + 2 * i}', 0.75, 0.13, r=1.2, t0=0.05, t1=0.5)))
W['sheaf'] = lambda: mix(L('o:leaves-3', 0.8), L('o:leaves-1', 0.8, 0.2, r=0.9), L('r:cloth4', 0.6, 0.45), L('r:handleSmallLeather', 0.6, 0.55))
takes(W, 'anvil', 4, lambda i: mix(L(f'o:hammer-{[3, 5, 3, 5][i]}', 0.8), L(F('i:impactMetal_medium', i), 1, lo=200), L(F('i:impactBell_heavy', i), 0.28, r=1.5, decay=0.25)))
W['quench'] = lambda: mix(L('o:splash-4', 0.5), L('o:hiss-2', 0.7, 0.03, r=0.8, hi=8000), L('o:hiss-4', 0.5, 0.35, r=0.7, hi=7000), L('f:frying_sizzle-2', 0.5, 0.05, t0=1, t1=2.6, decay=0.6, hi=8000))
W['bellows'] = lambda: mix(L('o:whoosh-1', 0.9, r=1.6, hi=2600), L('r:creak3', 0.35, 0.1, r=0.7), L('r:handleSmallLeather2', 0.4), L('o:campfire-3', 0.8, 0.45, lo=250, t1=1.0))
takes(W, 'knead', 3, lambda i: mix(L(F('i:impactSoft_medium', i), 1, lo=120, tilt=2), L(f'r:cloth{i + 1}', 0.5, 0.03, lo=250)))
W['oven'] = lambda: mix(L('r:creak2', 0.5), L('r:metalLatch', 0.7, 0.42), L('r:metalPot3', 0.6, 0.5, r=0.7), L('o:campfire-2', 0.45, 0.2, lo=250, t1=0.9))
takes(W, 'loom', 3, lambda i: mix(L('r:cloth4', 0.4), L(F('i:impactWood_light', i), 0.9, 0.16), L(F('i:impactWood_medium', i), 0.9, 0.29)))
W['shears'] = lambda: mix(*[L(f'o:scissors-{k}', 0.9, t, lo=300) for k, t in ((1, 0), (4, 0.22), (2, 0.44))], L('r:cloth4', 0.4, 0.3))
takes(W, 'crate', 3, lambda i: mix(L(F('i:impactWood_heavy', i), 1, lo=120), L(F('i:impactPlank_medium', i), 0.5, 0.09), L('r:creak3', 0.2, 0.05)))
# ---------- sky ----------
T8 = lambda r, v=1, at=0: L('o:thunder-1', v, at, r=r, lo=70, tilt=2.2)
takes(W, 'thunder', 3, lambda i: [mix(T8(0.8), L('f:firework-2', 0.35, 0.62, r=0.6, t1=1.2, decay=0.4, hi=4500)), mix(T8(0.62), T8(0.95, 0.5, 1.9)), mix(T8(1.0), T8(0.7, 0.8, 0.5))][i])
takes(W, 'bird', 5, lambda i: mix(L(f'o:bird-{i + 1}', 1, lo=900, t1=[2.4, 2.6, 3.4, 1.7, 2.7][i])))
W['crow1'] = lambda: mix(L('o:crow-1', 1, lo=350), L('o:crow-1', 0.8, 0.62, r=1.05, lo=350)); W['crow2'] = lambda: mix(L('o:crow-1', 1, r=0.93, lo=350), L('o:crow-1', 0.9, 0.7, r=0.96, lo=350), L('o:crow-1', 0.6, 1.4, lo=350))
W['owl1'] = lambda: mix(L('f:owl-2', 1, lo=200)); W['owl2'] = lambda: mix(L('f:owl-3', 1, lo=200, t1=4))
takes(W, 'wolf', 2, lambda i: mix(L(f'f:wolf_howl-{i + 1}', 1, lo=180)))
# ---------- the yard ----------
takes(W, 'hen', 3, lambda i: mix(L(f'f:chicken-{i + 1}', 1, lo=250))); takes(W, 'rooster', 2, lambda i: mix(L(f'f:rooster-{[1, 4][i]}', 1, lo=300)))
takes(W, 'pig', 3, lambda i: mix(L(f'f:pig-{i + 1}', 1, lo=180))); takes(W, 'sheep', 2, lambda i: mix(L(f'o:sheep-{i + 1}', 1, lo=250))); W['cow'] = lambda: mix(L('o:cow-1', 1, lo=120))
takes(W, 'dog', 3, lambda i: mix(L(f'o:dog-{[1, 3, 5][i]}', 1, lo=200), L(f'o:dog-{[2, 4, 1][i]}', 0.9, 0.38 + 0.1 * i, lo=200))); W['horse'] = lambda: mix(L('o:horse-1', 1, lo=250)); takes(W, 'cat', 2, lambda i: mix(L(f'o:cat-{i + 1}', 1, lo=250)))
takes(W, 'laugh', 2, lambda i: mix(L(f'o:laugh-{i + 1}', 1, lo=200))); takes(W, 'cups', 3, lambda i: mix(L(f'o:dishes-{i + 2}', 0.9), L(f'o:drink-{[1, 3, 5][i]}', 0.4, 0.15)))
# ---------- loops ----------
def lp(n, f): LP.add(n); W[n] = f
lp('lp_crowd', lambda: loop(eq(raw('o:crowd-1'), lo=160), 13)); lp('lp_wind', lambda: loop(eq(raw('o:wind-4'), lo=140, tilt=1), 13)); lp('lp_rain', lambda: loop(eq(raw('o:rain-1'), lo=150, tilt=1), 13))
lp('lp_stream', lambda: loop(eq(raw('o:water_flow-3'), lo=200), 5.8)); lp('lp_fire', lambda: loop(eq(raw('o:campfire-1'), lo=260, tilt=2.5), 13)); lp('lp_night', lambda: loop(eq(raw('o:crickets-2'), lo=900), 13))
lp('lp_leaves', lambda: scatter(['o:leaves-1', 'o:leaves-3', 'o:leaves-4'], 12, 34, (0.15, 0.6), (0.6, 0.85), hi=5200))
# ---------- blows, doors, coins: what the game's own sfx() calls by name ----------
SN, NK, SK, XN, BB = 'Sabre Norse Sword', 'Norse Sword Katana', 'Sabre Katana', 'Seax Norse Sword', ' Blade on Blade'
# blade on blade
STEEL = [(SN, 15.251, 0.94), (NK, 18.121, 0.71), (NK, 13.856, 0.98), (SN, 17.666, 0.67), (SK, 11.296, 0.97), (NK, 5.616, 0.72), (SN, 12.456, 0.92), (SN, 11.481, 0.96)]
UNDER = [('Spear Sabre', 0.301, 0.8), ('Spear Norse Sword', 9.291, 0.76), (SN, 16.831, 0.82), ('Axe Sabre', 0.981, 0.46), (NK, 21.341, 0.72), ('Spear Katana', 8.986, 0.85), ('Spear Norse Sword', 5.391, 0.9), (XN, 10.056, 0.5)]
CL = os.environ.get('CL', '2') # 1 as recorded, 2 with weight under it (John's pick), 3 brighter
takes(W, 'clash', 8, lambda i: {
    '1': lambda: mix(B(STEEL[i][0] + BB, *STEEL[i][1:])),
    '2': lambda: mix(B(STEEL[i][0] + BB, *STEEL[i][1:], 1, 0, 0.97, 0.15), L(F('i:impactPunch_heavy', i % 5), 0.75, 0, lo=70, hi=420), B(*MACE[i % 5], 0.45, 0.002, 1, 0, 0.7)),
    '3': lambda: mix(B(STEEL[i][0] + BB, *STEEL[i][1:], 1, 0, 1, 0.45), L(F('i:impactPunch_heavy', i % 5), 0.3, 0, lo=90, hi=420))}[CL]())
# steel on a shield or a mail coat: the same weapons on a wooden haft, with a board and a body behind them
HAFT = [('Spear Sabre Haft on Blade', 0.171, 0.8), ('Spear Spear Blade on Haft', 6.546, 0.7), ('Mace Spear Haft', 2.996, 0.6), ('Axe Katana Haft on Blade', 4.236, 0.48), ('Spear Spear Blade on Haft', 4.081, 0.7)]
MACE = [('Mace Spear Blade', 2.571, 0.6), ('Mace Norse Sword Blade', 1.716, 0.6), ('Mace Seax Blade', 0.931, 0.7), ('Mace Norse Sword Blade', 1.131, 0.57), ('Mace Seax Blade', 0.111, 0.7)]
takes(W, 'clank', 5, lambda i: mix(B(*HAFT[i], 1), B(*MACE[i], 0.5, 0.004, 1, 0, 0.8), L(F('i:impactWood_heavy', i), 0.6, 0.002, r=0.85, lo=110, tilt=1.5), L(F('i:impactSoft_heavy', i), 0.5, 0.004, lo=100, tilt=2)))
# a blade finding a man: cloth, weight, and the edge of it
takes(W, 'hit', 4, lambda i: mix(L(F('i:impactPunch_heavy', i), 1, lo=110, tilt=2), L(F('i:impactSoft_heavy', i), 0.7, lo=100, tilt=2), L(f'r:cloth{1 + i % 4}', 0.25, 0.015, lo=300), B(*MACE[i], 0.22, 0.002, 1, 0, 0.6, decay=0.05)))
takes(W, 'hurt', 4, lambda i: mix(L(F('i:impactPunch_heavy', i), 1, r=0.8, lo=90, tilt=2.5), L(F('i:impactPunch_medium', i), 0.8, 0.012, lo=120, tilt=2), B(*HAFT[i], 0.3, 0.003, 1, 0, 0.6, decay=0.07)))
takes(W, 'thud', 4, lambda i: mix(L(F('i:impactSoft_heavy', i), 1, lo=100, tilt=3)))
def melee(D): # a battle a little way off: many blades, no two together, with a shield in every few
    o = np.zeros(int(D * SR)); P = [norm(B(a + BB, b, c)[0]) for a, b, c in STEEL + UNDER] + [norm(B(*h)[0]) * 0.9 for h in HAFT]
    for k in range(96):
        x = rate(random.choice(P), R(0.82, 1.08)) * random.choice([0.14, 0.2, 0.28, 0.42, 0.7]); j = (random.randrange(len(o)) + np.arange(len(x))) % len(o); o[j] += x
    o = eq(np.concatenate([o, o, o]), hi=5200)[len(o):2 * len(o)]; return np.concatenate([o, o[:int(0.4 * SR)]])
lp('lp_battle', lambda: melee(13))
takes(W, 'swing', 3, lambda i: mix(L('o:whoosh-4', 1, r=[1.9, 2.3, 2.1][i], t1=0.75, lo=200, hi=5000), L(f'r:knifeSlice{["", "2", ""][i]}', 0.3, r=1.2)))
W['kill1'] = lambda: mix(L('i:impactPunch_heavy_002', 1, r=0.75, lo=90, tilt=2), B('Spear Sabre Haft on Blade', 0.171, 0.8, 0.45, 0.006), L('i:impactSoft_heavy_003', 0.9, 0.34, r=0.8, lo=90, tilt=2), L('r:cloth3', 0.4, 0.3, lo=200)); W['kill2'] = lambda: mix(L('i:impactPunch_heavy_004', 1, r=0.8, lo=90, tilt=2), L('i:impactSoft_heavy_001', 0.9, 0.3, r=0.75, lo=90, tilt=2), B('Mace Spear Haft', 2.996, 0.6, 0.3, 0.33), L('r:clothBelt', 0.3, 0.25))
W['shoot1'] = lambda: mix(L('o:whip-1', 0.55, r=1.5), L('o:whoosh-4', 0.6, 0.03, r=2.2, lo=300), L('i:impactWood_light_001', 0.4, r=1.2)); W['shoot2'] = lambda: mix(L('o:whip-1', 0.5, r=1.35), L('o:whoosh-4', 0.6, 0.03, r=2.6, lo=300), L('i:impactWood_light_003', 0.4, r=1.1))
takes(W, 'coin', 2, lambda i: mix(L(['r:handleCoins', 'r:handleCoins2'][i], 1))); W['item'] = lambda: mix(L('r:handleSmallLeather', 0.9), L('r:metalClick', 0.5, 0.12), L('r:clothBelt2', 0.5, 0.1)); W['rare'] = lambda: mix(L('r:drawKnife1', 0.7), L('i:impactBell_heavy_002', 0.8, 0.12, r=1.2), L('o:chime-2', 0.6, 0.2))
takes(W, 'door', 2, lambda i: mix(L(f'r:doorOpen_{i + 1}', 1, lo=120), L('r:creak1', 0.3, 0.15))); takes(W, 'click', 2, lambda i: mix(L(['r:metalClick', 'i:impactWood_light_002'][i], 0.8, r=1.2)))
W['level'] = lambda: mix(L('i:impactBell_heavy_000', 0.9, r=1.0), L('i:impactBell_heavy_000', 0.8, 0.16, r=1.26), L('i:impactBell_heavy_000', 0.9, 0.32, r=1.5), L('o:drum-1', 0.6), L('o:drum-1', 0.7, 0.32)); W['win'] = lambda: mix(L('o:drum-2', 0.8), L('i:impactBell_heavy_001', 0.9, 0.02, r=1.2), L('o:applause-1', 0.7, 0.1, t0=2, t1=5, decay=1.6, hi=7000))
# ---------- voices ----------
MEN = [f'{k}yell{i}' for k, n in ((1, 16), (2, 11), (3, 16), ('', 13)) for i in range(1, n + 1)]
def says(n, t0=0, t1=None, r=1): # one voice, cut to where it starts and stops
    x = raw('v:' + n)[int(t0 * SR):None if t1 is None else int(t1 * SR)]; h = 256; m = len(x) // h; e = np.sqrt((x[:m * h].reshape(m, h) ** 2).mean(1)); on = np.flatnonzero(e > e.max() * 0.028); x = x[max(0, on[0] * h - 300):on[-1] * h + 1800]
    return eq(rate(fade(norm(x), 0.004, 0.06), r), lo=90)
def near(n, r=1, **k): return mix((says(n, r=r, **k), 0))
AIR = None
def far(x, d): # the same voice d metres off across open ground: softer, duller, and more of the field round it
    global AIR
    if AIR is None: t = np.arange(int(0.9 * SR)) / SR; AIR = eq(np.random.default_rng(3).normal(size=len(t)) * np.exp(-t * 6) * (t > 0.02), lo=300, hi=3200); AIR /= np.sqrt((AIR ** 2).sum())
    L9 = len(x) + len(AIR); w = np.fft.irfft(np.fft.rfft(x, L9) * np.fft.rfft(AIR, L9), L9); y = np.concatenate([x, np.zeros(len(AIR))]); return eq(y / (1 + d / 8) + w * (0.1 + d / 90) / (1 + d / 30), hi=max(1700, 9000 - 120 * d))
takes(W, 'grunt', 8, lambda i: near(['1yell9', '1yell16', '3yell3', '3grunt4', '1yell15', '3grunt5', '1yell7', '3yell4'][i], 0.93))
takes(W, 'oof', 6, lambda i: near(['3grunt1', '1yell12', '3grunt3', '1yell10', '3grunt2', '1yell13'][i], 0.94))
takes(W, 'yell', 8, lambda i: mix((far(says(['3yell2', 'yell5', '3yell14', 'yell2', '3yell9', 'yell4', '3yell15', 'yell8'][i], r=0.94), 5), 0)))
takes(W, 'dying', 5, lambda i: near(['yell10', '3yell10', 'yell11', '3grunt6', 'yell3'][i], 0.92))
FEM = [(0.4, 1.15), (2.05, 2.75), (3.68, 4.15), (4.88, 6.15), (7.3, 8.15), (9.35, 10.35), (11.65, 12.6)]
takes(W, 'fgrunt', 3, lambda i: near('female_hurt_grunts_groans_1.ogg', t0=FEM[[1, 2, 0][i]][0], t1=FEM[[1, 2, 0][i]][1]))
takes(W, 'foof', 4, lambda i: near('female_hurt_grunts_groans_1.ogg', t0=FEM[3 + i][0], t1=FEM[3 + i][1]))
LONG = [n for n in MEN if n not in ('2yell6', '3yell13', 'yell9')]
def host(D, n, when, close=6, deep=(0.8, 0.98)): # n voices, each a man of his own size somewhere in the line
    o = np.zeros(int((D + 2.5) * SR))
    for k in range(n):
        x = far(says(random.choice(LONG), r=R(*deep)), R(close, 60)); a = int(when() * SR); m = min(len(x), len(o) - a); o[a:a + m] += x[:m] * R(0.6, 1)
    return o
takes(W, 'warcry', 2, lambda i: fade(host(4.2, 130, lambda: 4 * random.betavariate(1.7, 2.3), 8)[:int(5.6 * SR)], 0.05, 1.4))
W['huzzah'] = lambda: fade(np.concatenate([host(2.6, 80, lambda: random.choice([0.05, 1.35]) + abs(random.gauss(0, 0.13)), 6, (0.84, 1.04)), np.zeros(1)])[:int(4.2 * SR)], 0.02, 1.1)
def ring9(x, D): n = int(D * SR); o = np.zeros(n); [np.add.at(o, np.arange(a, min(a + n, len(x))) - a, x[a:a + n]) for a in range(0, len(x), n)]; return np.concatenate([o, o[:int(0.4 * SR)]])
lp('lp_shout', lambda: ring9(host(13, 75, lambda: R(0, 13), 14) + 0, 13))
def brawl9(): x = raw('v:crowd_shouting_0.ogg'); x = eq(rate(x, 0.9), lo=180, hi=4200); return x
lp('lp_brawl', lambda: loop(norm(brawl9()) * 0.8 + np.resize(norm(host(13, 16, lambda: R(0, 13), 5, (0.86, 1.05))), len(brawl9())) * 0.6, 13))
W['sting'] = lambda: mix(L('o:drum-3', 1, r=0.6, lo=70, tilt=2), L('o:clang-1', 0.6, r=0.6), L('o:roar-4', 0.35, 0.03, r=0.6)); W['horn'] = lambda: mix(L('f:trumpet-1', 1, r=0.62, lo=140, hi=2600, t1=2.2)); W['cheer'] = lambda: mix(L('o:applause-1', 0.8, t0=6, t1=9.5, hi=7000, swell=0.3), L('o:crowd-1', 0.9, t0=3, t1=6, r=1.15, swell=0.3)); W['gate'] = lambda: mix(L('f:gate-2', 1, lo=110))
# ---------- Titans: old ice under load, and a footfall ----------
takes(W, 'titan_groan', 3, lambda i: mix(L(f'f:gate-{[3, 2, 3][i]}', 0.9, r=[0.42, 0.4, 0.34][i], lo=90, tilt=1.5), L(f'o:roar-{[2, 3, 1][i]}', 0.7, 0.3, r=0.45, lo=80, tilt=2.5), L(f'o:ice-{[1, 2, 1][i]}', 0.4, 0.8, r=0.5, lo=120), D=6))
takes(W, 'titan_step', 2, lambda i: mix(L('o:ground_slam-4', 1, r=0.42, lo=60, tilt=3), L('s:explosionCrunch_000', 0.8, r=0.55, lo=80, tilt=3), L('o:thunder-1', 0.6, 0.05, r=0.5 + 0.08 * i, t0=0.6, t1=2.6, lo=60, tilt=2), L('i:impactMining_001', 0.6, 0.06, r=0.42), L('o:ice-4', 0.5, 0.1, r=0.6), D=4))
# ---------- menus: a latch, a page, struck iron ----------
U = lambda n, f: W.__setitem__('ui_' + n, f)
U('press', lambda: mix(L('r:metalLatch', 0.8, r=1.1), L('i:impactMetal_light_002', 0.25, r=1.2, decay=0.12))); U('back', lambda: mix(L('r:metalClick', 0.8, r=0.85), L('r:bookPlace1', 0.3))); U('tick', lambda: mix(L('i:impactWood_light_003', 0.7, r=1.5)))
U('select', lambda: mix(L('i:impactBell_heavy_004', 0.6, r=1.3, decay=0.35), L('r:cloth4', 0.4))); U('open', lambda: mix(L('r:bookOpen', 1, lo=150))); U('close', lambda: mix(L('r:bookClose', 1, lo=150))); U('card', lambda: mix(L('r:bookFlip2', 1, lo=200)))
U('whoosh', lambda: mix(L('o:whoosh-1', 1, r=1.5, hi=4200))); U('boom', lambda: mix(L('o:drum-3', 0.9, r=0.55, lo=70, tilt=2.5), L('o:thunder-1', 0.8, 0.02, r=0.8, t0=0.6, lo=80, tilt=2), L('i:impactBell_heavy_002', 0.4, 0.05, r=0.7), D=3))
U('forge', lambda: mix(L('o:hammer-3', 0.8), L('i:impactMetal_heavy_001', 0.9), L('i:impactBell_heavy_001', 0.5, r=1.1), L('o:ground_slam-3', 0.5, r=0.8))); U('defeat', lambda: mix(L('o:drum-3', 1, r=0.5, lo=70, tilt=2.5), L('i:impactBell_heavy_003', 0.7, 0.1, r=0.5), L('o:drum-3', 0.8, 1.1, r=0.5, lo=70, tilt=2.5)))
# ---------- magic: each Realm from its own real matter ----------
S5 = lambda a, b, n, sp, v, r=(0.8, 1.3), **e: [L(random.choice(a), v * R(0.35, 1) * (1 - 0.6 * k / n), b + sp * (k / n) ** 1.3 + R(0, 0.03), r=R(*r), **e) for k in range(n)] # a run of small ones, thinning out
ICE, GL, ME, MI = [f'o:ice-{k}' for k in (1, 2, 3, 4)], [F('i:impactGlass_light', k) for k in range(5)], [F('i:impactMetal_light', k) for k in range(5)], [F('i:impactMining', k) for k in range(5)]
SP = lambda b, n, sp, v, r=(0.9, 1.5): [L('o:electric-1', v * R(0.4, 1), b + sp * (k / n) ** 1.2, r=R(*r), t0=(q := R(0, 4)), t1=q + R(0.03, 0.12), lo=700) for k in range(n)] # bites out of a real arc
FI = lambda b, n, sp, v: [L(f'f:matchstick-{random.randint(1, 5)}', v * R(0.4, 1), b + sp * (k / n) ** 1.2, r=R(0.7, 1.2), t1=0.3, lo=500) for k in range(n)]
def el(n, cast, boom, hit, crack, snap):
    G[n + '_cast'] = cast; G[n + '_boom'] = boom; takes(G, n + '_hit', 3, hit); takes(G, n + '_crack', 2, crack); takes(G, n + '_snap', 3, snap)
el('storm', lambda: mix(L('o:electric-1', 0.9, r=1.1, t0=3.0, t1=3.8, lo=250, decay=0.4), L('o:whoosh-4', 0.5, r=1.5), L('f:firework-1', 0.4, 0.05, r=1.4, t1=0.3)),
   lambda: mix(L('f:firework-1', 1, r=0.9, t1=1.0, lo=120, tilt=1), L('f:firework-2', 0.8, 0.03, r=0.85, t1=1.3, lo=150), L('o:electric-1', 0.6, 0, t0=3.0, t1=3.5, lo=500, decay=0.2), L('o:thunder-1', 1, 0.05, r=0.95, t0=0.6, lo=80, tilt=2.4), D=3.2),
   lambda i: mix(L('o:electric-1', 0.9, r=1.15, t0=1 + i, t1=1.3 + i, lo=400, decay=0.14), L(F('i:impactPunch_medium', i), 0.7, lo=130, tilt=2)),
   lambda i: mix(L('f:firework-1', 0.8, r=1.7, t1=0.16, lo=700), *SP(0, 15, 0.8, 1)), lambda i: mix(*SP(0, 5, 0.18, 1)))
el('fire', lambda: mix(L('f:matchstick-3', 0.7, r=0.7, lo=250), L('o:whoosh-1', 0.9, 0.04, r=1.5, hi=3600), L('s:thrusterFire_002', 0.5, 0.06, t0=0.5, t1=1.3, decay=0.35, lo=140), L('o:campfire-3', 0.5, 0.3, lo=300, t1=0.8)),
   lambda: mix(L('f:firework-4', 0.9, t0=1.5, r=0.9, lo=90, tilt=2), L('s:explosionCrunch_001', 0.7, r=0.9, lo=110, tilt=2), L('o:whoosh-1', 0.9, 0.02, r=1.1, hi=3800), L('s:thrusterFire_000', 0.6, 0.08, t1=1.8, decay=0.6, lo=150), L('o:campfire-1', 0.9, 0.5, t0=11, t1=13.2, lo=300, tilt=2), D=2.8),
   lambda i: mix(L(F('i:impactPunch_heavy', i), 0.8, lo=110, tilt=2), L('s:thrusterFire_002', 0.6, t0=1 + i, t1=1.4 + i, decay=0.12, lo=200), L(f'f:matchstick-{i + 1}', 0.6, 0.02, t1=0.4, lo=300)),
   lambda i: mix(*FI(0, 9, 0.75, 0.9), L('o:campfire-1', 0.9, 0.05, t0=3 + 4 * i, t1=4 + 4 * i, lo=900, tilt=2)), lambda i: mix(*FI(0, 3, 0.14, 1)))
G['fire_burn'] = lambda: mix(L('o:campfire-1', 0.9, t0=7, t1=8, lo=300, tilt=2, swell=0.1), L('f:frying_sizzle-2', 0.3, t0=3, t1=4, hi=7000))
el('frost', lambda: mix(L('o:whoosh-4', 0.5, r=1.1, lo=400), L('o:ice-2', 0.9, 0.15, r=1.2, lo=300), L('o:ice-3', 0.7, 0.42, r=1.4, lo=300), L('o:chime-1', 0.25, 0.3, r=1.3)),
   lambda: mix(L('i:impactGlass_heavy_001', 0.9, r=0.75), L('i:impactGlass_heavy_003', 0.8, 0.05, r=0.9), L('o:ice-4', 1, 0, r=0.75, t0=0.2, lo=100, tilt=1.5), L('o:ground_slam-2', 0.8, r=0.8), *S5(GL, 0.12, 14, 1.2, 0.5), L('o:ice-1', 0.7, 0.35, r=0.9, lo=200)),
   lambda i: mix(L(F('i:impactGlass_medium', i), 0.9), L(f'o:ice-{[4, 3, 2][i]}', 0.7, r=1.3, t0=[0.2, 0.38, 0.5][i], t1=0.8, lo=250), L(F('i:impactPunch_medium', i), 0.5, lo=130)),
   lambda i: mix(L(f'o:ice-{[4, 2][i]}', 1, r=1.5, t0=[0.2, 0.5][i], lo=500), *S5(ICE, 0.05, 5, 0.6, 0.7, (1.4, 2), lo=700, t0=0.4, t1=0.8), *S5(GL, 0.1, 5, 0.6, 0.35, (1.2, 1.7))), lambda i: mix(*S5(ICE, 0, 2, 0.1, 1, (1.6, 2.2), lo=700, t0=0.42, t1=0.75), L(F('i:impactGlass_light', i), 0.3, r=1.4)))
BL = [F('i:impactBell_heavy', k) for k in range(5)]
el('light', lambda: mix(L(BL[0], 0.8, r=1.5, rev=True, t1=0.7), L(BL[1], 0.9, 0.42, r=1.5), L('o:chime-3', 0.5, 0.4), L('o:whoosh-4', 0.5, 0.05, r=1.2, lo=500)),
   lambda: mix(L(BL[2], 1, r=0.75), L(BL[0], 0.8, 0.01, r=1.12), L(BL[3], 0.7, 0.02, r=1.5), L('o:ground_slam-5', 0.8, r=0.85), L('o:whoosh-1', 0.6, r=1.2, lo=400), L('o:chime-4', 0.5, 0.25), L('i:impactGlass_medium_002', 0.4, 0.02, r=1.2), D=2.8),
   lambda i: mix(L(BL[i], 0.8, r=1.7, decay=0.2), L(F('i:impactPunch_medium', i), 0.6, lo=130, tilt=1.5), L(F('i:impactGlass_light', i), 0.4)),
   lambda i: mix(*S5(GL, 0, 12, 0.7, 0.8, (1.2, 1.9)), *SP(0, 6, 0.5, 0.45, (1.3, 1.9))), lambda i: mix(*S5(GL, 0, 3, 0.12, 0.9, (1.3, 1.9))))
el('stone', lambda: mix(L('o:ground_slam-1', 0.9, r=0.8, lo=90, tilt=2), L('i:impactMining_002', 0.8, 0.08, r=0.65), L('o:dig-1', 0.6, 0.15, r=0.6), *S5(MI, 0.2, 4, 0.5, 0.4)),
   lambda: mix(L('o:ground_slam-3', 1, r=0.6, lo=80, tilt=2.5), L('i:impactMining_001', 1, r=0.5, lo=80), L('i:impactMining_004', 0.8, 0.07, r=0.6), L('s:explosionCrunch_003', 0.6, r=0.8, lo=90, tilt=2.5), L('o:thunder-1', 0.5, 0.1, r=0.7, t0=0.6, t1=2.4, lo=70, tilt=1.5), *S5(MI, 0.25, 12, 1.4, 0.6, (0.7, 1.4)), L('o:dig-1', 0.6, 0.2, r=0.5), D=2.8),
   lambda i: mix(L(F('i:impactMining', i), 1, r=0.8), L(F('i:impactPunch_heavy', i), 0.8, lo=100, tilt=2)),
   lambda i: mix(*S5(MI, 0, 10, 0.65, 1, (0.9, 1.7), lo=350), L('o:dig-1', 0.4, 0.05, r=0.8)), lambda i: mix(*S5(MI, 0, 3, 0.12, 1, (1.1, 1.8), lo=400)))
el('veil', lambda: mix(L('o:breath-3', 0.8, r=0.75, lo=200, t1=1.6, swell=0.2), L('o:ocean_wave-2', 0.5, r=0.9, lo=250), L('o:chime-3', 0.45, 0.4, r=0.6), L('i:impactGlass_light_003', 0.25, 0.5, r=0.5)),
   lambda: mix(L('o:ocean_wave-3', 0.9, r=0.8, lo=150, swell=0.25), L('o:wind-2', 0.8, t0=1.8, t1=3.6, r=0.8, lo=200), L('i:impactBell_heavy_003', 0.7, 0.3, r=0.45), L('i:impactBell_heavy_003', 0.35, 0.02, r=0.55, rev=True, t1=0.5), L('o:chime-1', 0.45, 0.4, r=0.5), L('o:ground_slam-2', 0.6, 0.3, r=0.6), D=2.6),
   lambda i: mix(L(f'o:breath-{[1, 2, 1][i]}', 0.7, r=0.8), L(F('i:impactSoft_heavy', i), 0.9, lo=120, tilt=2), L('o:chime-3', 0.3, r=0.8 + 0.1 * i, t1=0.4)),
   lambda i: mix(*S5([f'o:twig_snap-{k}' for k in (1, 2)] + GL, 0, 9, 0.7, 0.7, (0.6, 1)), L('o:breath-3', 0.6, t0=0.2 + i, t1=1.2 + i, lo=500)), lambda i: mix(*S5(GL, 0, 2, 0.1, 0.7, (0.6, 0.9)), L('o:breath-2', 0.6, lo=500)))
el('shadow', lambda: mix(L('o:whoosh-1', 0.8, r=1.3, rev=True, hi=2600, t1=0.7), L('o:roar-4', 0.6, 0.4, r=0.6, lo=90, tilt=1.5), L('i:impactSoft_heavy_002', 0.9, 0.42, r=0.6, lo=90, tilt=2.5)),
   lambda: mix(L('o:whoosh-1', 0.8, r=1.5, rev=True, t1=0.55, hi=3200), L('o:ground_slam-4', 1, 0.36, r=0.55, lo=70, tilt=3), L('o:roar-1', 0.75, 0.34, r=0.65, lo=90, tilt=2), L('f:gate-2', 0.5, 0.4, r=0.6, t1=1.4, lo=110, tilt=1.5), L('o:drum-3', 0.8, 0.36, r=0.55, lo=70, tilt=2.5), L('o:wind-1', 0.5, 0.6, t0=1.8, t1=3.3, r=0.8, lo=200), D=2.8),
   lambda i: mix(L(F('i:impactPunch_heavy', i), 1, r=0.65, lo=90, tilt=2.5), L('o:roar-5', 0.4, r=0.8 + 0.1 * i, t0=0.1), L(f'r:knifeSlice{["", "2", ""][i]}', 0.4, r=0.8)),
   lambda i: mix(*S5(['o:twig_snap-1', 'o:twig_snap-2'], 0, 11, 0.7, 0.9, (0.45, 0.85), lo=300), L(f'r:creak{i + 1}', 0.5, r=0.6, lo=300)), lambda i: mix(*S5(['o:twig_snap-1', 'o:twig_snap-2'], 0, 3, 0.12, 1, (0.5, 0.9), lo=300)))
PL = [F('i:impactPlate_heavy', k) for k in range(5)]
el('metal', lambda: mix(L('r:drawKnife1', 0.8), L('r:drawKnife2', 0.7, 0.2, r=1.2), L('i:impactMetal_heavy_000', 1, 0.42), *SP(0.42, 5, 0.25, 0.5)),
   lambda: mix(L(PL[0], 1, r=0.7), L('i:impactMetal_heavy_003', 1, r=0.7), L('o:clang-1', 0.8, r=0.8, lo=130), L('o:ground_slam-3', 0.8, r=0.75, lo=90, tilt=2), *SP(0.02, 7, 0.5, 0.6), *S5(ME, 0.2, 10, 1.1, 0.4, (0.9, 1.6)), L('o:chain-1', 0.4, 0.3), D=2.4),
   lambda i: mix(L(F('i:impactMetal_heavy', i), 0.9), L(F('i:impactPunch_medium', i), 0.6, lo=130, tilt=2), *SP(0, 2, 0.1, 0.5)),
   lambda i: mix(*SP(0, 10, 0.7, 0.9, (1, 1.7)), *S5(ME, 0, 6, 0.6, 0.45, (1.3, 2))), lambda i: mix(*SP(0, 3, 0.13, 0.9), L(F('i:impactMetal_light', i), 0.4, r=1.6)))
G['storm_charge'] = lambda: mix(L('o:electric-1', 1, t0=1.2, t1=2.3, r=1.15, lo=300, swell=0.7), L('o:whoosh-1', 0.4, rev=True, r=1.9, lo=300))
def save(d, n, f):
    if ONLY and not re.search(ONLY, n): return 0
    random.seed(n); x = f(); m = x if d == 'world' and n in LP else fade(x, 0, 0.04)
    # levelled by what a phone can play of it: the loudest tenth of a second above 180 Hz
    h = eq(m, lo=180); w = int(0.1 * SR)
    if n in LP: g = 0.16 / np.sqrt(np.mean(h ** 2))
    else: g = 0.32 / max(np.sqrt(np.mean(h[i:i + w] ** 2)) * (1 if len(h) > w else len(h) / w) ** 0.5 for i in range(0, max(1, len(h) - w), w // 4))
    if re.match('clash|clank', n): g = min(g, 1.5 / np.abs(m).max())
    y = m * g; k = 0.8; a = np.abs(y); y = np.where(a > k, np.sign(y) * (k + (1 - k) * np.tanh((a - k) / (1 - k))), y) * 0.93
    p = os.path.join(ROOT, d, n + '.mp3'); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '128k' if re.match('clash|clank', n) else '96k', p], input=y.astype(np.float32).tobytes(), check=True); return 1
if __name__ == '__main__':
    c = sum(save('world', n, f) for n, f in W.items()) + sum(save('magic', n, f) for n, f in G.items())
    if not ONLY:
        for d, q in (('world', W), ('magic', G)):
            for f in os.listdir(os.path.join(ROOT, d)):
                if f[:-4] not in q: os.remove(os.path.join(ROOT, d, f))
    print(c, 'sounds')
