#!/usr/bin/env python3
# A phone speaker plays next to nothing under 500 Hz, and footsteps, hooves and blows are mostly that (John, 1 Jan 2027: "can't hear footsteps but
# can hear bird calls"). Run after real-sounds.py: any sound with too little left above 500 Hz has its bite lifted until a phone can play it, and is
# levelled again. Safe to run twice: a sound that already has enough is left alone.
import subprocess, glob, re, os, sys
def ff(f, af):
    o = subprocess.run(['ffmpeg', '-hide_banner', '-i', f, '-af', af + 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.search(r'mean_volume: ([-\d.]+)', o)[1]), float(re.search(r'max_volume: ([-\d.]+)', o)[1])
HP = 'highpass=f=500,highpass=f=500,'; n = 0
for f in sorted(glob.glob('g3d/assets/world/*.mp3') + glob.glob('g3d/assets/magic/*.mp3')):
    if '/lp_' in f: continue
    gap = lambda p: ff(p, '')[0] - ff(p, HP)[0]
    g0 = gap(f)
    if g0 <= 5.5: continue
    g = min(16, g0 * 1.15); t = '/tmp/peq.wav'; sh = f'highpass=f=90,highshelf=f=900:g={g:.1f}:t=q:w=0.6,lowpass=f=9000'
    pk = ff(f, sh + ',')[1]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f, '-af', f'{sh},volume={-pk + 2:.1f}dB,alimiter=limit=0.97:attack=0.5:release=40:level=0', t], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', t, '-codec:a', 'libmp3lame', '-b:a', '96k', f], check=True); n += 1
    if len(sys.argv) > 1: print(os.path.basename(f), 'gap %.0f > %.0f' % (g0, gap(f)))
print(n, 'sounds lifted')
