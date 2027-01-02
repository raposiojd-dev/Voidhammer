from build import *
import glob
MS=X+'makehuman_system_assets/'
def man():
    raw=human('male',prop=.75,muscle=.68,weight=.5,race={'caucasian':1},age={'young':.72,'old':.28},extra={})
    B=Body(raw);B.raw=raw;O=Out(B);v=B.v;J=lambda n:joint(v,n)
    # skin that shows
    nk=J('neck')[1];bm=TG=='body';t=T_[bm];u=U_[bm];c=v[t].mean(1);hw=W[t][:,:,HAND].sum(2).mean(1);keep=(c[:,1]>nk-.075)&(np.abs(c[:,0])<.15)|(hw>.25)
    O.add('skin',v,t[keep],W,tuv=BT[u[keep]],n=normals(v,t),tex='skin')
    for nm,f in(('eyes',MS+'eyes/low-poly/low-poly.mhclo'),('brows',MS+'eyebrows/eyebrow001/eyebrow001.mhclo'),('lashes',MS+'eyelashes/eyelashes01/eyelashes01.mhclo'),('hair',MS+'hair/short02/short02.mhclo'),('boots',X+'shoes01/clothes/culturalibre_hero_boots_2/culturalibre_hero_boots_2.mhclo')):
        p,tt,w,tu=mh_part(B,f)
        if nm=='hair': w[:]=0;w[:,JN.index('Head')]=1
        if nm=='boots': O.add(nm,p,tt,w,tuv=cloth_uv(B,p,tt,w),tex='leather')
        else: O.add(nm,p,tt,w,tuv=tu,tex=nm)
    # clothes, cut from the guide shell round the body
    g=TG=='helper-tights';t=T_[g];c=v[t].mean(1);arm=W[t][:,:,ARM].sum(2).mean(1);hand=W[t][:,:,HAND].sum(2).mean(1);waist=J('spine-4')[1]+.005
    # trousers
    k=(c[:,1]<waist+.06)&(c[:,1]>.30)&(arm<.3);p,tt,w=compact(v,t[k],W);n=normals(p,tt);p=smooth(p,tt,6);p=p+n*.011
    for S in(0,1): pass
    fold=np.sin(p[:,1]*70+np.sin(p[:,0]*60)*1.5+p[:,2]*25)*.0035*np.clip((.75-p[:,1])/.2,0,1);p=p+n*fold[:,None];O.add('trousers',p,tt,w,tuv=cloth_uv(B,p,tt,w),tex='linen')
    # tunic body and sleeves
    k=(c[:,1]>waist-.05)&(hand<.12)&((c[:,1]<nk-.012)|(np.abs(c[:,0])>.12))
    p,tt,w=compact(v,t[k],W);n=normals(p,tt);a=w[:,ARM].sum(1);pin=np.array(sorted({x for e in border(tt) for x in e}));p=smooth(p,tt,10,pin=pin);n=normals(p,tt);p=p+n*(.014+.008*np.clip(a,0,1))[:,None]
    p,tt,w=subdiv(p,tt,w);p=smooth(p,tt,2);n=normals(p,tt);a=w[:,ARM].sum(1);an=np.arctan2(p[:,0],p[:,2]);q,_=B.bind(p,w);ax=np.abs(q[:,0])*K;up=np.clip((p[:,1]-waist)/.16,0,1)
    d=(1-a)*(np.sin(an*17+np.sin(an*5)*2)*.0045*np.exp(-((p[:,1]-waist)/.09)**2)+np.maximum(0,.028*np.sin(up*np.pi)*(1-up)))
    d+=a*(np.sin(ax*75+np.arctan2(q[:,1],q[:,2])*1.3)*.0035*np.exp(-((ax-.47)/.09)**2)+np.sin(ax*95+np.arctan2(q[:,1],q[:,2])*2)*.003*np.clip((ax-.6)/.06,0,1))
    p=p+n*d[:,None];p,tt,w=rim(p,tt,w,.008);O.add('tunic',p,tt,w,tuv=cloth_uv(B,p,tt,w),tex='wool')
    # skirt of the tunic
    hem=J('l-knee')[1]+.14;N=72;R=14;c0=v[GV['joint-pelvis']].mean(0)
    hips=v[GV['helper-tights']];P=[];Wt=[];hl,hr=JN.index('UpperLeg.L'),JN.index('UpperLeg.R');hh=JN.index('Hips');ab=JN.index('Abdomen')
    def ring(y):
        m=np.abs(hips[:,1]-y)<.03;m&=np.abs(hips[:,0])<.26;return hips[m]
    def rad(y,a): # support of the body in that direction
        r=ring(max(y,.78));d=np.array([np.sin(a),np.cos(a)]);return ((r[:,[0,2]]-np.array([0,-.005]))@d).max()
    for j in range(R+1):
        f=j/R;y=waist+.012+(hem-waist)*f
        for i in range(N):
            a=i/N*2*np.pi;r=rad(y,a)+.016+.05*f**1.3;r=r*(1+ (np.sin(a*13+np.sin(a*4)*1.6)*(.012+.05*f)))
            P.append([np.sin(a)*r,y+np.sin(a*13+1)*.004*f,np.cos(a)*r-.005]);s=1/(1+np.exp(-np.sin(a)*r/.035));h=1-.75*min(1,f/.5)**1;x=np.zeros(len(JN));x[hh]=h;x[hl]=(1-h)*s;x[hr]=(1-h)*(1-s);Wt.append(x)
    P=np.array(P);Wt=np.array(Wt);tt=[]
    for j in range(R):
        for i in range(N): a=j*N+i;b=j*N+(i+1)%N;tt+=[[a,a+N,b],[b,a+N,b+N]]
    tt=np.array(tt);P=smooth(P,tt,1);P,tt,Wt=rim(P,tt,Wt,.008);O.add('skirt',P,tt,Wt,tuv=cloth_uv(B,P,tt,Wt*0+np.eye(len(JN))[hh]),tex='wool')
    # belt: a strap with edges, and a buckle
    def strap(y0,hgt,off,th):
        P=[];M=64
        for (dy,dr) in((0,0),(0,th),(.15,th*1.3),(.85,th*1.3),(1,th),(1,0)):
            for i in range(M):
                a=i/M*2*np.pi;r=max(rad(y0,a),rad(y0+.03,a),rad(y0-.03,a))+off+dr;P.append([np.sin(a)*r,y0-hgt/2+hgt*(1-dy),np.cos(a)*r-.005])
        tt=[]
        for j in range(5):
            for i in range(M): a=j*M+i;b=j*M+(i+1)%M;tt+=[[a,a+M,b],[b,a+M,b+M]]
        P=np.array(P);tt=np.array(tt);w=np.zeros((len(P),len(JN)));w[:,hh]=.6;w[:,ab]=.4;return P,tt,w
    P,tt,w=strap(waist+.012,.046,.024,.005);O.add('belt',P,tt,w,tuv=cloth_uv(B,P,tt,np.eye(len(JN))[[hh]*len(P)]),tex='leather')
    z=P[:,2].max();P=[];tt=[]
    for (r0,r1,d) in((.019,.031,.0),(.017,.033,.006)):pass
    M=24
    for i in range(M):
        a=i/M*2*np.pi;sx,sy=[np.sign(f)*abs(f)**.45 for f in(np.cos(a),np.sin(a))]
        for (rx,ry,dz) in((.027,.030,-.002),(.027,.030,.005),(.018,.021,.005),(.018,.021,-.002)): P.append([sx*rx,waist+.012+sy*ry,z+dz])
    for i in range(M):
        for k in range(3): a=i*4+k;b=((i+1)%M)*4+k;tt+=[[a,b,a+1],[b,b+1,a+1]]
    P=np.array(P);tt=np.array(tt);w=np.zeros((len(P),len(JN)));w[:,hh]=.6;w[:,ab]=.4;O.add('buckle',P,tt,w,uv=P[:,:2],tex='metal')
    O.save('/home/claude/voidhammer/g3d/assets/people/real_man')
if __name__=='__main__': man()
