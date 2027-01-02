from pack import *
import sys
G=X+'skins02/skins/';F=X+'skins01/skins/'
one=lambda p:sorted(glob.glob(p))[0]
def woolset(part):
    import man as MM
    def g(B):
        return MM_parts(B)[part]
    return g
_c={}
def MM_parts(B): # my own wool tunic, belt and trousers, cut from the guide body (man.py)
    if id(B) in _c: return _c[id(B)]
    v=B.v;J=lambda n:joint(v,n);g=TG=='helper-tights';t=T_[g];c=v[t].mean(1);arm=W[t][:,:,ARM].sum(2).mean(1);hand=W[t][:,:,HAND].sum(2).mean(1);waist=J('spine-4')[1]+.005;nk=J('neck')[1]
    hh,ab,hl,hr=[JN.index(q) for q in('Hips','Abdomen','UpperLeg.L','UpperLeg.R')];wool='/home/claude/mhdl/ph/rough_linen_diff.jpg';lea='/home/claude/mhdl/ph/fabric_leather_02_diff.jpg'
    def fold01(u,sc): u=u*sc;return np.abs((u/2%1)*2-1)   # mirrored so a strip of sheet can repeat
    def uv(p,tt,w,sc=2.2): q=cloth_uv(B,p,tt,w);return fold01(q-np.floor(q.min(1,keepdims=True)*sc/2)*2/sc,sc)
    def tuvsafe(p,tt,w,sc): # fold each corner; faces that cross a fold get a slightly squashed weave, which no one sees
        return uv(p,tt,w,sc)
    k=(c[:,1]>waist-.05)&(hand<.12)&((c[:,1]<nk-.012)|(np.abs(c[:,0])>.12));p,tt,w=compact(v,t[k],W);pin=np.array(sorted({x for e in border(tt) for x in e}));p=smooth(p,tt,10,pin=pin);n=normals(p,tt);a=w[:,ARM].sum(1);p=p+n*(.016+.008*np.clip(a,0,1))[:,None]
    p,tt,w=subdiv(p,tt,w);p=smooth(p,tt,2);n=normals(p,tt);a=w[:,ARM].sum(1);an=np.arctan2(p[:,0],p[:,2]);q,_=B.bind(p,w);ax=np.abs(q[:,0])*K;up=np.clip((p[:,1]-waist)/.16,0,1)
    d=(1-a)*(np.sin(an*17+np.sin(an*5)*2)*.0045*np.exp(-((p[:,1]-waist)/.09)**2)+np.maximum(0,.028*np.sin(up*np.pi)*(1-up)))+a*(np.sin(ax*75+np.arctan2(q[:,1],q[:,2])*1.3)*.0035*np.exp(-((ax-.47)/.09)**2)+np.sin(ax*95+np.arctan2(q[:,1],q[:,2])*2)*.003*np.clip((ax-.6)/.06,0,1))
    p=p+n*d[:,None];p,tt,w=rim(p,tt,w,.008);top=(p,tt,w)
    hips=v[GV['helper-tights']];hem=J('l-knee')[1]+.14;N=48;R=8;P=[];Wt=[]
    def ring(y): m=(np.abs(hips[:,1]-y)<.03)&(np.abs(hips[:,0])<.26);return hips[m]
    def rad(y,a): r=ring(max(y,.78));return ((r[:,[0,2]]-np.array([0,-.005]))@np.array([np.sin(a),np.cos(a)])).max()
    for j in range(R+1):
        f=j/R;y=waist+.012+(hem-waist)*f
        for i in range(N): a=i/N*2*np.pi;r=rad(y,a)+.016+.05*f**1.3;r=r*(1+np.sin(a*11+np.sin(a*4)*1.6)*(.012+.05*f));P.append([np.sin(a)*r,y+np.sin(a*11+1)*.004*f,np.cos(a)*r-.005]);s=1/(1+np.exp(-np.sin(a)*r/.035));h=1-.75*min(1,f/.5);x=np.zeros(len(JN));x[hh]=h;x[hl]=(1-h)*s;x[hr]=(1-h)*(1-s);Wt.append(x)
    def grid(R,N): 
        o=[]
        for j in range(R):
            for i in range(N): a=j*N+i;b=j*N+(i+1)%N;o+=[[a,a+N,b],[b,a+N,b+N]]
        return np.array(o)
    sk=rim(np.array(P),grid(R,N),np.array(Wt),.008);hipw=lambda n:np.eye(len(JN))[[hh]*n]
    pp=np.concatenate([top[0],sk[0]]);ttt=np.concatenate([top[1],sk[1]+len(top[0])]);ww=np.concatenate([top[2],sk[2]]);tu=np.concatenate([uv(*top,sc=2.2),uv(sk[0],sk[1],hipw(len(sk[0])),2.2)])
    P=[];M=36;th=.005;y0=waist+.012;hg=.046
    for(dy,dr)in((0,0),(.08,th*1.3),(.92,th*1.3),(1,0)):
        for i in range(M): a=i/M*2*np.pi;r=max(rad(y0,a),rad(y0+.03,a),rad(y0-.03,a))+.026+dr;P.append([np.sin(a)*r,y0-hg/2+hg*(1-dy),np.cos(a)*r-.005])
    P=np.array(P);bt=grid(3,M);bw=np.zeros((len(P),len(JN)));bw[:,hh]=.6;bw[:,ab]=.4
    k=(c[:,1]<waist+.06)&(c[:,1]>.075)&(arm<.3);q_,t2,w2=compact(v,t[k],W);q_=smooth(q_,t2,6);n=normals(q_,t2);q_=q_+n*.012;f=np.sin(q_[:,1]*70+np.sin(q_[:,0]*60)*1.5+q_[:,2]*25)*.0035*np.clip((.75-q_[:,1])/.2,0,1);q_=q_+n*f[:,None]
    _c[id(B)]={'coat':(pp,ttt,ww,tu,wool),'belt':(P,bt,bw,uv(P,bt,hipw(len(P)),2.2),lea),'trews':(q_,t2,w2,uv(q_,t2,w2,2.2),wool)};return _c[id(B)]
def part(n): return lambda B:MM_parts(B)[n]
def m():
    body=dict(prop=.75,muscle=.64,weight=.5,age={'young':.7,'old':.3})
    faces=[(dict(age={'young':1},extra={'chin/chin-width-incr':.2}),0,0),(dict(age={'young':.55,'old':.45},extra={'head/head-square':.35,'chin/chin-width-incr':.35,'nose/nose-hump-incr':.35,'eyebrows/eyebrows-trans-down':.25}),1,1),
     (dict(age={'young':.75,'old':.25},race={'african':.45,'caucasian':.55},extra={'head/head-oval':.3}),0,0),(dict(age={'young':.7,'old':.3},race={'asian':.5,'caucasian':.5},extra={'cheek/l-cheek-bones-incr':.3,'cheek/r-cheek-bones-incr':.3}),0,0),(dict(age={'old':1},extra={'head/head-rectangular':.3,'nose/nose-scale-vert-incr':.2}),2,1),
     (dict(age={'young':.4,'old':.6},weight=.8,extra={'head/head-round':.5,'neck/neck-double-incr':.3}),1,0)]
    skins={'mid':(MS+'skins/middleage_caucasian_male/middleage_lightskinned_male_diffuse.png',(480,600)),'rough':(one(G+'jartur69_middleage*/*lighter.png'),(480,600)),'old':(MS+'skins/old_caucasian_male/old_lightskinned_male_diffuse.png',(480,600))}
    run('m',body,faces,skins,{'h_short':(MS+'hair/short04',448,448,1,[1,.7,.4]),'h_crop':(MS+'hair/short02',320,320,1,[.6,.25,.1]),'h_bun':(MS+'hair/ponytail01',320,320,0,[.5,.22,.08]),'h_long':(MS+'hair/long01',320,320,0,[.6,.25,.09])},
     {'b_full':(C%('bodyparts05','rehmanpolanski_beard_viking'),256,256,1,[.45,.22,.09]),'b_tash':(C%('bodyparts05','rehmanpolanski_moustache_viking'),128,128,1,[.5,.25,0]),'b_plait':(C%('bodyparts05','rehmanpolanski_beard_viking'),256,256,1,[.5,.3,.12])},
     {'mailcoat':(C%('suits02','rehmanpolanski_viking_tunic'),768,768,mailm,2,[.55,.2,.07],0),'pants':(C%('suits02','rehmanpolanski_viking_pants'),384,384,dyeall(.55),4,[.6,.25,.09],0),'boots':(C%('suits02','rehmanpolanski_viking_boots'),384,384,plain(1),5,[.3,.1,.04],0),
      'boots2':(C%('shoes03','punkduck_medieval_boots'),256,256,dyeall(.5),5,[.25,.1,.04],0),'robe':(C%('suits02','donitz_monk_robe'),512,512,dyeall(.55),2,[.25,.08,.03],0),'hooddown':(C%('suits02','donitz_monk_robe_hood_off'),384,384,dyeall(.55),6,[.25,.08,.03],0),'hoodup':(C%('suits02','donitz_monk_robe_hood'),384,384,dyeall(.55),6,[.25,.1,.04],0),
      'coat':(part('coat'),384,384,dyeall(.6),2,[.4,.13,.05],0),'belt':(part('belt'),128,128,dyeall(.5),3,[1,.5,.3],0),'trews':(part('trews'),256,256,dyeall(.6),4,[1,.4,.15],0)},.075,.15)
def f():
    body=dict(prop=.7,muscle=.5,weight=.48,age={'young':.9,'old':.1})
    faces=[(dict(age={'young':1}),0,1),(dict(age={'young':.7,'old':.3},extra={'head/head-round':.3}),1,0),(dict(age={'young':.85,'old':.15},race={'african':.45,'caucasian':.55}),0,0),(dict(age={'young':.9,'old':.1},race={'asian':.5,'caucasian':.5}),0,0),(dict(age={'old':1},extra={'head/head-oval':.3}),2,1),(dict(age={'young':.55,'old':.45},weight=.75,extra={'head/head-round':.45}),1,1)]
    skins={'young':(MS+'skins/young_caucasian_female/young_lightskinned_female_diffuse.png',(480,600)),'mid':(one(F+'onlytheghosts_middle*/*.png'),(480,600)),'old':(MS+'skins/old_caucasian_female/old_lightskinned_female_diffuse.png',(480,600))}
    run('f',body,faces,skins,{'h_braid':(MS+'hair/braid01',320,320,0,[.6,.25,.1]),'h_long':(MS+'hair/long01',320,320,0,[.7,.3,.12]),'h_bun':(X+'hair01/hair/elvs_reverse_french_braid_bun',320,320,1,[.4,.18,.07]),'h_tail':(MS+'hair/ponytail01',320,320,0,[.5,.22,.08])},{},
     {'gown':(C%('dress03','punkduck_medieval_dress'),768,768,dyered,2,[.5,.18,.06],0),'robe':(C%('suits02','donitz_monk_robe'),512,512,dyeall(.55),2,[.25,.08,.03],0),'hooddown':(C%('suits02','donitz_monk_robe_hood_off'),384,384,dyeall(.55),6,[.25,.08,.03],0),'hoodup':(C%('suits02','donitz_monk_robe_hood'),384,384,dyeall(.55),6,[.25,.1,.04],0),
      'boots':(C%('shoes03','punkduck_medieval_boots'),256,256,dyeall(.5),5,[.25,.1,.04],0),'pants':(C%('suits02','rehmanpolanski_viking_pants'),384,384,dyeall(.55),4,[.6,.25,.09],0),'mailcoat':(C%('suits02','rehmanpolanski_viking_tunic'),512,512,mailm,2,[.55,.2,.07],0),'coat':(part('coat'),384,384,dyeall(.6),2,[.4,.13,.05],0),'belt':(part('belt'),128,128,dyeall(.5),3,[1,.5,.3],0)},.13,.2)
for w in sys.argv[1:] or 'mf': globals()[w]()
