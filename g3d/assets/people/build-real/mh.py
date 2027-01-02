# MakeHuman data (CC0) -> numpy. Reads the files as data only.
import numpy as np, gzip, json, os, functools
X='/home/claude/mhdl/x/'; D=X+'mpfb2/mpfb/data/'
def load_obj(p):
    V=[];T=[];F=[];FT=[];G=[];g=''
    for l in open(p,errors='ignore'):
        if l[:2]=='v ': V.append([float(a) for a in l.split()[1:4]])
        elif l[:3]=='vt ': T.append([float(a) for a in l.split()[1:3]])
        elif l[:2] in('g ','o '): g=l[2:].strip()
        elif l[:2]=='f ':
            q=[a.split('/') for a in l.split()[1:]]; F.append([int(a[0])-1 for a in q]); FT.append([int(a[1])-1 if len(a)>1 and a[1] else -1 for a in q]); G.append(g)
    return np.array(V),np.array(T),F,FT,G
BV,BT,BF,BFT,BG=load_obj(D+'3dobjs/base.obj')
@functools.lru_cache(None)
def target(name):
    p=D+'targets/'+name+'.target.gz'; d=np.zeros_like(BV)
    for l in gzip.open(p,'rt'):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); d[int(a[0])]=[float(x) for x in a[1:4]]
    return d
def human(gender='male',age={'young':1},race={'caucasian':1},muscle=.5,weight=.5,prop=.5,height=.5,extra={}):
    v=BV.copy(); mm={'averagemuscle':1-abs(muscle-.5)*2,('maxmuscle' if muscle>.5 else 'minmuscle'):abs(muscle-.5)*2}; ww={'averageweight':1-abs(weight-.5)*2,('maxweight' if weight>.5 else 'minweight'):abs(weight-.5)*2}
    for a,ka in age.items():
        for r,kr in race.items(): v=v+ka*kr*target(f'macrodetails/{r}-{gender}-{a}')
        for m,km in mm.items():
            for w,kw in ww.items():
                k=ka*km*kw
                if k<=0: continue
                v=v+k*target(f'macrodetails/universal-{gender}-{a}-{m}-{w}')
                if height!=.5: v=v+k*abs(height-.5)*2*target(f'macrodetails/height/{gender}-{a}-{m}-{w}-'+('maxheight' if height>.5 else 'minheight'))
                if prop!=.5: v=v+k*abs(prop-.5)*2*target(f'macrodetails/proportions/{gender}-{a}-{m}-{w}-'+('idealproportions' if prop>.5 else 'uncommonproportions'))
    for n,k in extra.items(): v=v+k*target(n)
    return v
_g={}
for i,g in enumerate(BG): _g.setdefault(g,set()).update(BF[i])
GV={k:np.array(sorted(s)) for k,s in _g.items()}
def joint(v,n): return v[GV['joint-'+n]].mean(0)
def weights():
    w=json.load(open(D+'rigs/standard/weights.game_engine.json'))['weights']; names=list(w); W=np.zeros((len(BV),len(names)))
    for j,n in enumerate(names):
        for i,k in w[n]: W[i,j]=k
    return names,W
def load_mhclo(path):
    o={'dir':os.path.dirname(path)}; rows=[];sc={};mode=None;dele=[]
    for l in open(path,errors='ignore'):
        a=l.split()
        if not a or a[0][0]=='#': continue
        if a[0] in('x_scale','y_scale','z_scale'): sc[a[0][0]]=(int(a[1]),int(a[2]),float(a[3])); continue
        if a[0]=='verts': mode='v'; continue
        if a[0]=='delete_verts': mode='d'; continue
        if mode=='v':
            try: rows.append([float(x) for x in a]); continue
            except ValueError: pass
        if mode!='d' and len(a)>1: o[a[0]]=' '.join(a[1:])
    o['rows']=rows;o['sc']=sc; return o
def fit(o,v):
    s=np.ones(3)
    for k,ax in zip('xyz',range(3)):
        if k in o['sc']: a,b,d=o['sc'][k]; s[ax]=abs(v[a][ax]-v[b][ax])/d
    out=[];src=[]
    for r in o['rows']:
        if len(r)==1: out.append(v[int(r[0])]);src.append(([int(r[0])],[1.]))
        else:
            i=[int(x) for x in r[:3]];w=r[3:6];d=np.array(r[6:9]) if len(r)>=9 else np.zeros(3); out.append(v[i].T@np.array(w)+d*s);src.append((i,w))
    return np.array(out),src
