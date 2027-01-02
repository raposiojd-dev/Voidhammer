import sys; sys.path.insert(0,'/home/claude/people')
from mh import *
import json
from PIL import Image
RIG=json.load(open('/tmp/rig2.json')); K=0.8377; SOLE=1.5215
JN=[q['name'] for q in RIG['joints']]; BIND={n:np.linalg.inv(np.array(m).reshape(4,4).T) for n,m in zip(JN,RIG['ib'])}
OLD={n:BIND[n][:3,3].copy() for n in JN}
MAP={'pelvis':'Hips','spine_01':'Abdomen','spine_02':'Torso','spine_03':'Chest','neck_01':'Neck','head':'Head'}
for s,S in(('l','L'),('r','R')):
    for a,b in(('clavicle','Shoulder'),('upperarm','UpperArm'),('lowerarm','LowerArm'),('hand','Wrist'),('thigh','UpperLeg'),('calf','LowerLeg'),('foot','Foot'),('ball','Foot')): MAP[f'{a}_{s}']=f'{b}.{S}'
    for f,F in(('index','Index'),('middle','Middle'),('ring','Ring'),('pinky','Pinky')):
        for i in(1,2,3): MAP[f'{f}_0{i}_{s}']=f'{F}{i+1}.{S}'
    for i in(1,2,3): MAP[f'thumb_0{i}_{s}']=f'Thumb{i}.{S}'
MAP['Root']='Hips'
wn,WW=weights(); W=np.zeros((len(BV),len(JN)))
for j,n in enumerate(wn): W[:,JN.index(MAP[n])]+=WW[:,j]
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
def rot_to(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);d=a@b;x=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]); return np.eye(3)+x+x@x/(1+d)
class Body:
    def __init__(s,v,height=1.85):
        b=v[GV['body']]; h=b[:,1].max()-b[:,1].min(); s.k=height/h; s.y0=b[:,1].min(); w=s.metres(v)
        # the rig's hips and knees stand a little lower than these bodies': ease the middle down
        hip=(joint(w,'l-upper-leg')[1]); ours=(OLD['UpperLeg.L'][2]+SOLE)*K; s.hip=(hip,ours)
        s.v=s.warp(w); J=lambda n:s.tob(joint(s.v,n)); s.J=J
        P={n:OLD[n].copy() for n in JN}; R={n:np.eye(3) for n in JN}; T={n:OLD[n].copy() for n in JN} # T: where the joint sits in the MH pose
        for side,S in(('l','L'),('r','R')):
            g=1 if S=='L' else -1; sh,el,ha=J(side+'-shoulder'),J(side+'-elbow'),J(side+'-hand')
            P['UpperArm.'+S]=np.array([sh[0],OLD['UpperArm.'+S][1],sh[2]]); T['UpperArm.'+S]=sh
            d1=OLD['LowerArm.'+S]-OLD['UpperArm.'+S]; d2=OLD['Wrist.'+S]-OLD['LowerArm.'+S]; L=np.linalg.norm
            P['LowerArm.'+S]=P['UpperArm.'+S]+d1/L(d1)*L(el-sh); P['Wrist.'+S]=P['LowerArm.'+S]+d2/L(d2)*L(ha-el)
            R['UpperArm.'+S]=rot_to(d1,el-sh); r=R['UpperArm.'+S]; R['LowerArm.'+S]=rot_to(r@d2,ha-el)@r; r=R['LowerArm.'+S]
            T['LowerArm.'+S]=el;T['Wrist.'+S]=ha; kn=J(side+'-finger-3-1'); dh=OLD['Middle2.'+S]-OLD['Wrist.'+S]; R['Wrist.'+S]=rot_to(r@dh,kn-ha)@r; rh=R['Wrist.'+S]
            for f,F in((2,'Index'),(3,'Middle'),(4,'Ring'),(5,'Pinky')):
                P[F+'1.'+S]=P['Wrist.'+S]+(OLD[F+'1.'+S]-OLD['Wrist.'+S])*.8; T[F+'1.'+S]=ha; R[F+'1.'+S]=rh
                kk=J(f'{side}-finger-{f}-1'); P[F+'2.'+S]=P['Wrist.'+S]+rh.T@(kk-ha); T[F+'2.'+S]=kk; r=rh
                for i in(2,3,4):
                    a=J(f'{side}-finger-{f}-{i-1}'); b=J(f'{side}-finger-{f}-{i}'); n=f'{F}{i}.{S}'; nx=f'{F}{i+1}.{S}'
                    od=(OLD[nx]-OLD[n]) if nx in OLD else BIND[n][:3,1]; T[n]=a; r=rot_to(r@od,b-a)@r; R[n]=r
                    if nx in OLD: P[nx]=P[n]+od/L(od)*L(b-a)
            r=rh
            for i in(1,2,3):
                a=J(f'{side}-finger-1-{i}'); b=J(f'{side}-finger-1-{i+1}'); n=f'Thumb{i}.{S}'; nx=f'Thumb{i+1}.{S}'; T[n]=a
                if i==1: P[n]=P['Wrist.'+S]+rh.T@(a-ha)
                od=(OLD[nx]-OLD[n]) if nx in OLD else BIND[n][:3,1]; r=rot_to(r@od,b-a)@r; R[n]=r
                if nx in OLD: P[nx]=P[n]+od/L(od)*L(b-a)
            hp,kn,an=J(side+'-upper-leg'),J(side+'-knee'),J(side+'-ankle'); T['UpperLeg.'+S]=hp; T['LowerLeg.'+S]=kn
            a,b=OLD['LowerLeg.'+S]-OLD['UpperLeg.'+S],OLD['Foot.'+S]+np.array([0,0,.07])-OLD['LowerLeg.'+S]; R['UpperLeg.'+S]=rot_to(a,kn-hp); R['LowerLeg.'+S]=rot_to(b,an-kn)
            T['Foot.'+S]=np.array([an[0],an[1],OLD['Foot.'+S][2]])
        s.P,s.R,s.T=P,R,T; s.A=np.zeros((len(JN),4,4))
        for i,n in enumerate(JN): s.A[i,:3,:3]=R[n]; s.A[i,:3,3]=T[n]-R[n]@P[n]; s.A[i,3,3]=1
    def metres(s,v): return np.stack([v[:,0]*s.k,(v[:,1]-s.y0)*s.k,v[:,2]*s.k-.02],1)
    def warp(s,w):
        w=w.copy(); h,o=s.hip; y=w[:,1]; top=h+.42; w[:,1]=np.where(y<.09,y,np.where(y<h,.09+(y-.09)*(o-.09)/(h-.09),np.where(y<top,o+(y-h)*(top-o)/(top-h),y))); return w
    def tob(s,p): p=np.atleast_2d(p); r=np.stack([p[:,0]/K,-p[:,2]/K,p[:,1]/K-SOLE],1); return r[0] if len(r)==1 else r
    def bind(s,p,w): # posed point (metres, y up) -> the rig's resting pose
        M=np.einsum('ij,jkl->ikl',w,s.A); q=s.tob(p); return np.einsum('ikl,il->ik',np.linalg.inv(M[:,:3,:3]),q-M[:,:3,3]),M
def tris(F,FT):
    t=[];u=[]
    for f,g in zip(F,FT):
        for i in range(1,len(f)-1): t.append([f[0],f[i],f[i+1]]);u.append([g[0],g[i],g[i+1]])
    return np.array(t),np.array(u)
def normals(p,t):
    n=np.zeros_like(p);a=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for k in range(3): np.add.at(n,t[:,k],a)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def adj(t,n):
    import scipy.sparse as sp
    e=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr();A.data[:]=1;d=np.asarray(A.sum(1)).ravel();return sp.diags(1/np.maximum(d,1))@A
def subdiv(p,t,w):
    e={};P=list(p);Wt=list(w);o=[]
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in e: e[k]=len(P);P.append((P[a]+P[b])/2);Wt.append((Wt[a]+Wt[b])/2)
        return e[k]
    for a,b,c in t: x,y,z=mid(a,b),mid(b,c),mid(c,a);o+=[[a,x,z],[x,b,y],[z,y,c],[x,y,z]]
    return np.array(P),np.array(o),np.array(Wt)
def compact(p,t,*rest):
    u,i=np.unique(t,return_inverse=True);return (p[u],i.reshape(t.shape))+tuple(r[u] for r in rest)
def border(t):
    from collections import defaultdict
    c=defaultdict(int)
    for a,b,d in t:
        for e in((a,b),(b,d),(d,a)): c[e]+=1
    return [e for e in c if (e[1],e[0]) not in c]
def rim(p,t,w,depth,nr=None): # turn raw edges in, so cloth has a thickness
    n=normals(p,t);E=border(t);P=list(p);Wt=list(w);o=list(map(list,t));m={};A={}
    cen=defaultdict_list(E)
    for a,b in E:
        for x in(a,b):
            if x not in m: m[x]=len(P);P.append(p[x]-n[x]*depth);Wt.append(w[x])
        o+=[[b,a,m[a]],[b,m[a],m[b]]]
    return np.array(P),np.array(o),np.array(Wt)
def defaultdict_list(E): return None
def smooth(p,t,it,lam=.5,pin=None):
    A=adj(t,len(p));q=p.copy()
    for _ in range(it):
        d=(A@q-q)*lam
        if pin is not None: d[pin]*=.15
        q=q+d
    return q
class Out:
    def __init__(s,B): s.B=B;s.parts=[]
    def add(s,name,p,t,w,uv=None,tuv=None,n=None,ao=None,**info):
        if n is None: n=normals(p,t)
        q,M=s.B.bind(p,w); nb=np.stack([n[:,0],-n[:,2],n[:,1]],1); nb=np.einsum('ikl,il->ik',np.linalg.inv(M[:,:3,:3]),nb); nb/=np.linalg.norm(nb,axis=1,keepdims=True)+1e-12
        ao=np.ones(len(p)) if ao is None else ao
        if tuv is None: c=t.ravel();U=np.zeros((len(p),2)) if uv is None else uv;key=c;V=c;UV=U[c]
        else: V=t.ravel();UV=tuv.reshape(-1,2)
        k=np.concatenate([V[:,None].astype(float),UV.round(5)],1);u,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True);V=V[i];UV=UV[i]
        j=np.argsort(-w[V],1)[:,:4];ww=np.take_along_axis(w[V],j,1);ww/=ww.sum(1,keepdims=True)
        s.parts.append(dict(name=name,pos=q[V].astype('f4'),nor=nb[V].astype('f4'),uv=UV.astype('f4'),ao=ao[V].astype('f4'),ji=j.astype('u2'),jw=ww.astype('f4'),ix=inv.reshape(-1).astype('u4'),info=info)); print(name,len(V),'v',len(t),'t')
    def save(s,path):
        b=bytearray();H=[]
        for q in s.parts:
            h={'name':q['name'],**q['info'],'n':len(q['pos']),'t':len(q['ix'])}
            for k in('pos','nor','uv','ao','jw','ix','ji'):
                while len(b)%4:b.append(0)
                h[k]=len(b);b+=q[k].tobytes()
            H.append(h)
        B=s.B;bones={}
        for i,n in enumerate(JN):
            M=BIND[n].copy();M[:3,3]=B.P[n];pa=RIG['joints'][i]['parent'];e={'inv':np.linalg.inv(M).T.ravel().tolist()}
            if pa in BIND: PM=BIND[pa].copy();PM[:3,3]=B.P[pa];e['t']=(np.linalg.inv(PM)@np.r_[B.P[n],1])[:3].tolist()
            if np.linalg.norm(B.P[n]-OLD[n])>1e-4 or (pa in B.P and np.linalg.norm(B.P[pa]-OLD[pa])>1e-4): e['moved']=1
            bones[n]=e
        open(path+'.bin','wb').write(b);json.dump({'parts':H,'bones':bones,'order':JN},open(path+'.json','w'));print(path,len(b)//1024,'KB')
# which faces of the base belong to what
T_,U_=tris(BF,BFT);TG=np.array([g for f,g in zip(BF,BG) for _ in range(len(f)-2)])
ARM=[i for i,n in enumerate(JN) if n[:-2] in('UpperArm','LowerArm','Wrist') or n[:5] in('Index','Middl','Ring1','Ring2','Ring3','Ring4','Pinky','Thumb')]; HAND=[i for i in ARM if JN[i][:-2] not in('UpperArm','LowerArm')]
LEG=[i for i,n in enumerate(JN) if 'Leg' in n or 'Foot' in n]
def cloth_uv(B,p,t,w): # metres round and along whatever limb a face sits on
    q,_=B.bind(p,w);q=q*K;f=w[t].mean(1);a=f[:,ARM].sum(1)>.5;l=f[:,LEG].sum(1)>.6;tuv=np.zeros((len(t),3,2))
    for g in(1,-1):
        S='L' if g>0 else 'R';c=B.P['UpperArm.'+S]*K;side=q[t].mean(1)[:,0]*g>0
        for m,ax in((a&side,0),(l&~a&side,1)):
            if ax==0: an=np.arctan2(q[:,1]-c[1],q[:,2]-c[2]);r=.06;v=q[:,0]*g
            else: k=B.P['LowerLeg.'+S]*K;an=np.arctan2(q[:,0]-k[0],-(q[:,1]-k[1]));r=.085;v=q[:,2]
            A=an[t[m]];A=np.where(A-A[:,:1]>np.pi,A-2*np.pi,A);A=np.where(A-A[:,:1]<-np.pi,A+2*np.pi,A);tuv[m]=np.stack([A*r,v[t[m]]],-1)
    m=~a&~l;an=np.arctan2(q[:,0],-q[:,1]);A=an[t[m]];A=np.where(A-A[:,:1]>np.pi,A-2*np.pi,A);A=np.where(A-A[:,:1]<-np.pi,A+2*np.pi,A);tuv[m]=np.stack([A*.16,q[:,2][t[m]]],-1);return tuv
def mh_part(B,path):
    o=load_mhclo(path);obj=os.path.join(o['dir'],o['obj_file']);V,T,F,FT,G=load_obj(obj);p,src=fit(o,B.raw);t,u=tris(F,FT)
    w=np.array([sum(W[i]*max(k,0) for i,k in zip(*s)) for s in src]);w/=w.sum(1,keepdims=True)
    return B.warp(B.metres(p)),t,w,T[u]
