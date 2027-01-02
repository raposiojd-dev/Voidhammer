# a full harness (Mint, CC0), cut at the joints, laid over each of our bodies limb by limb and given our skeleton's weights
import sys; sys.path[:0]=['/tmp','/home/claude/people']
from build import *
from suit import glb
import re
src=open('/home/claude/people/pack_run.py').read(); BD=[eval(x) for x in re.findall(r'^\s*body=(dict\(.*\))$',src,re.M)]
P,N,T,I,im,mr=glb('/home/claude/mhdl/mint/medieval-knight-armor.glb')
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# weld: the picture's seams are not seams in the steel
key=np.unique(P.round(4),axis=0,return_inverse=True);V=key[0].copy();t=key[1].reshape(-1)[I];tuv=T[I]
ok=(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2]);c=V[t].mean(1);ok&=~((np.abs(c[:,0])<.066)&(c[:,1]<-.08));t=t[ok];tuv=tuv[ok];c=c[ok]
SJ={'sh':(.235,.79,-.04),'el':(.275,.405,-.035),'wr':(.35,.135,.06),'hp':(.155,.06,-.02),'kn':(.155,-.33,.0),'an':(.17,-.82,-.085)}
def rot(a,b): return rot_to(a,b)
def sec(s,q,bins): # centre and half width of a cross-section along a limb, two ways
    o=[]
    for b in bins:
        m=np.abs(s-b)<(bins[1]-bins[0])*.75
        if m.sum()<8: o.append([np.nan]*4);continue
        lo,hi=np.percentile(q[m],2,0),np.percentile(q[m],98,0);o.append([*((lo+hi)/2),*((hi-lo)/2)])
    o=np.array(o)
    for k in range(4): g=~np.isnan(o[:,k]);o[:,k]=np.interp(bins,bins[g],o[g,k]);o[1:-1,k]=(o[:-2,k]+2*o[1:-1,k]+o[2:,k])/4
    return o
def fit(B):
    bw=W.copy();bv=B.v;bm=np.zeros(len(bv),bool);bm[np.unique(T_[TG=='body'])]=1;ld=bw.argmax(1);isb=lambda *n:bm&np.isin(ld,[JN.index(q) for q in n])
    J=lambda n:joint(B.v,n); out=np.zeros_like(V);W_=np.zeros((len(V),len(JN)));x,y,z=V.T;ax=np.abs(x);side=x>0
    hipy=J('l-upper-leg')[1];shy=J('l-shoulder')[1];nky=J('neck')[1];shx=J('l-shoulder')[0];k=(shy-hipy)/(.79-.06);zc=J('spine-2')[2]
    # trunk
    ty=np.interp(y,[-.05,.06,.79,.955],[hipy-.11*k,hipy,shy,max(nky+.035,shy+.165*k)]);kw=shx/.235*1.02;tx=x*np.where(y<.45,1,1)*kw;cz=J('spine-2')[2]*.6+J('neck')[2]*.4
    tr=np.stack([tx,ty,(z+.02)*k*1.06+cz],1)
    bt=isb('Hips','Abdomen','Torso','Chest','Shoulder.L','Shoulder.R','Neck','UpperLeg.L','UpperLeg.R')&(np.abs(bv[:,0])<.13);ys=np.linspace(hipy-.06,shy+.02,12);zz=np.array([[np.percentile(bv[bt&(np.abs(bv[:,1]-q)<.04),2],e) for e in(1,99)] for q in ys]);tb=(ax<.12)&(y>-.0195);zs=np.array([[np.percentile(V[tb&(np.abs(ty-q)<.045),2],e) for e in(2,98)] for q in ys]);sm3=lambda a:np.stack([np.convolve(np.pad(a[:,e],1,mode='edge'),[.25,.5,.25],'valid') for e in(0,1)],1);zz,zs=sm3(zz),sm3(zs);I_=lambda a:np.interp(ty,ys,a);cb,hb=I_(zz.mean(1)),I_((zz[:,1]-zz[:,0])/2);c0,h0=I_(zs.mean(1)),I_((zs[:,1]-zs[:,0])/2);tr[:,2]=(z-c0)*np.clip((hb+.032)/h0,.7,1.3)+cb
    arm=sm(.155,.245,ax+.0*(y))*(y>.1)*np.where(y<.57,ax>.205,1.);arm=np.where((y<.60)&(ax>.215),1,arm);arm=np.where(y<.36,(ax>.255)|(np.abs(z-.06)<.13)&(ax>.262),arm).astype(float) if False else arm
    leg=(y<-.0195)&~ARMV
    fa=(y<.36)&~leg
    def limb(a,b,A,Bb,sm_,bm_,mg,mx=1.35):
        a,b,A,Bb=map(np.array,(a,b,A,Bb));d=b-a;L=np.linalg.norm(d);d=d/L;D=Bb-A;L2=np.linalg.norm(D);D=D/L2;R=rot(d,D);zz=np.array([0,0,1.]);E2=zz-D*(zz@D);E2/=np.linalg.norm(E2);E1=np.cross(D,E2);e1,e2=E1@R,E2@R;bins=np.linspace(0,1,13)
        cs=lambda p,o,u,l,x1,x2:((p-o)@u/l,np.stack([(p-o)@x1,(p-o)@x2],1))
        s0,q0=cs(V[sm_],a,d,L,e1,e2);s1,q1=cs(bv[bm_],A,D,L2,E1,E2);So=sec(s0,q0,bins);Bo=sec(s1,q1,bins)
        def g(p):
            s,q=cs(p,a,d,L,e1,e2);sc=np.clip(s,0,1);f=lambda O,k:np.interp(sc,bins,O[:,k]);o=[]
            for k in(0,1): o.append((q[:,k]-f(So,k))*np.clip((f(Bo,k+2)+mg)/np.maximum(f(So,k+2),.01),.6,mx)+f(Bo,k))
            return A+(s*L2)[:,None]*D+o[0][:,None]*E1+o[1][:,None]*E2,s
        return g
    WJ=lambda n:JN.index(n);res=np.zeros_like(V)
    for sgn,S,s in((1,'L','l'),(-1,'R','r')):
        m=side if sgn>0 else ~side;f=np.array([sgn,1,1]);sj={q:np.array(v)*f for q,v in SJ.items()}
        g1=limb(sj['sh'],sj['el'],J(s+'-shoulder'),J(s+'-elbow'),ARMV&m&(y>.42),isb('UpperArm.'+S),.026);g2=limb(sj['el'],sj['wr'],J(s+'-elbow'),J(s+'-hand'),ARMV&m&(y<.4)&(y>.13),isb('LowerArm.'+S),.02)
        p1,s1=g1(V);p2,s2=g2(V);e=sm(.94,1.06,s1);pa=p1*(1-e)[:,None]+p2*e[:,None]
        isarm=m&ARMV;w=arm_w*m
        res[m]+=(pa*w[:,None])[m];W_[:,WJ('UpperArm.'+S)]+=w*(1-e);W_[:,WJ('LowerArm.'+S)]+=w*e
        h1=limb(sj['hp'],sj['kn'],J(s+'-upper-leg'),J(s+'-knee'),leg&m&(y>-.33),isb('UpperLeg.'+S),.022);h2=limb(sj['kn'],sj['an'],J(s+'-knee'),J(s+'-ankle'),leg&m&(y<-.33)&(y>-.82),isb('LowerLeg.'+S),.02);q1,t1=h1(V);q2,t2=h2(V);e2=sm(.97,1.1,t1);an=np.array(J(s+'-ankle'));q3=an+(V-sj['an'])*np.array([k,k,k])*np.array([1.02,1,1.02]);q3[:,1]=np.maximum(q3[:,1],-.004);e3=sm(.97,1.06,t2)
        pl=(q1*(1-e2)[:,None]+q2*e2[:,None])*(1-e3)[:,None]+q3*e3[:,None];w=m&leg;res[w]+=pl[w];W_[w,WJ('UpperLeg.'+S)]+=((1-e2)*(1-e3))[w];W_[w,WJ('LowerLeg.'+S)]+=(e2*(1-e3))[w];W_[w,WJ('Foot.'+S)]+=e3[w]
        sk=fa*m*(1-arm_w);sw=sm(.3,.0,y)*sm(0,.06,ax)*.62;W_[:,WJ('UpperLeg.'+S)]+=sk*sw
    tw=(1-arm_w)*(~leg);res+=tr*tw[:,None];rest=tw-W_[:,[WJ('UpperLeg.L'),WJ('UpperLeg.R')]].sum(1)*(~leg)
    a1=sm(.28,.42,y);a2=sm(.48,.62,y);a3=sm(.9,.95,y);W_[:,WJ('Hips')]+=rest*(1-a1);W_[:,WJ('Torso')]+=rest*a1*(1-a2);W_[:,WJ('Chest')]+=rest*a1*a2
    return res,W_/W_.sum(1,keepdims=True)
def clear(p,under,mg,n_it=14):
    from scipy.spatial import cKDTree
    U=np.concatenate([u for u,_ in under]);N_=np.concatenate([n for _,n in under]);tr=cKDTree(U);A=adj(t,len(p));p=p.copy()
    for _ in range(n_it):
        d,ix=tr.query(p,k=4);s=np.einsum('ijk,ijk->ij',p[:,None]-U[ix],N_[ix]).mean(1);h=np.clip(mg-s,0,.03)*(d[:,0]<.07);D=N_[ix].mean(1)*h[:,None];D=np.maximum(0,1)*(.5*D+.5*(A@D));p+=D
    return p
# which corners are arm: everything out past the armhole, found by walking up from the gauntlet without crossing the gap at the ribs
x,y,z=V.T;ax=np.abs(x);low=y<.575;ARMV=low&(y>-.3)&(ax>np.interp(y,[-.12,0,.1,.2,.3,.4,.45,.5,.575],[.3,.275,.29,.272,.243,.21,.212,.211,.216]))&((y>-.02)|(ax>.33)|(ax>.235)&(z>.05)&(ax>.27))
print('arm corners',ARMV.sum());arm_w=np.where(low,ARMV.astype(float),sm(.16,.25,ax)*(y<.92));arm_w=np.where((y>=.575)&(y<.64),np.where(ax>.2,arm_w,0),arm_w)
isA=arm_w[t].mean(1)>.5;leg=(c[:,1]<-.0195)&~isA;hand=isA&(c[:,1]<.125);arm=isA&~hand;foot=leg&(c[:,1]<-.80);shin=leg&~foot;cu=~leg&~isA
im=im.resize((1024,1024),Image.LANCZOS);a=np.asarray(im).astype(float)/255;l=a@np.array([.3,.59,.11]);print('tone',np.median(l));a=np.clip((l[...,None]+(a-l[...,None])*.35)/np.median(l)*.5,0,1)
Image.fromarray((a*255).astype('u1')).save('/home/claude/voidhammer/g3d/assets/people/real/plate.webp',quality=86,method=6)
for who,g,b in(('m','male',BD[0]),('f','female',BD[1])):
    raw=human(g,**b);B=Body(raw);B.raw=raw;O=Out(B);p,w=fit(B);X='/home/claude/mhdl/x/';C=X+'%s/clothes/%s';import glob
    und=[]
    for f in [C%('suits02','rehmanpolanski_viking_tunic')]:
        q,tt,_,_=mh_part(B,glob.glob(f+'/*.mhclo')[0]);und.append((q,normals(q,tt)))
    bi=np.unique(T_[TG=='body']);nb=normals(B.v,T_[TG=='body']);und.append((B.v[bi]+nb[bi]*.008,nb[bi]));p=clear(p,und,.007);e0=np.linalg.norm(V[t]-V[np.roll(t,1,1)],axis=2).max(1);e1=np.linalg.norm(p[t]-p[np.roll(t,1,1)],axis=2).max(1);good=e1<np.maximum(e0*2.4,.03);print('torn',(~good).sum());n=normals(p,t)
    for nm,m,l in(('cuirass',cu,[.3,.1,.03]),('vambrace',arm,[.32,.1,.03]),('greave',shin,[.3,.1,.03]),('sabaton',foot,[.3,.1,.04])): m=m&good;O.add(nm,p,t[m],w,tuv=tuv[m],n=n,slot=0,kind='plate',lods=l)
    O.save('/tmp/pp_'+who)
