# Sculpts the Frostbound Titan (original): a signed-distance figure -> marching cubes -> simplified, skinned, AO baked.
import numpy as np, json, struct, sys
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates, gaussian_filter
import fast_simplification as fs
H=.17; lo=np.array([-12.,-.6,-7.]); hi=np.array([12.,31.,8.]); n=np.ceil((hi-lo)/H).astype(int)
X,Y,Z=np.meshgrid(*[lo[i]+np.arange(n[i])*H for i in range(3)],indexing='ij'); X=X.astype('f4');Y=Y.astype('f4');Z=Z.astype('f4'); rs=np.random.RandomState(7)
def noise(sc,seed):
    r=np.random.RandomState(seed); s=[max(4,int(np.ceil(n[i]*H/sc))+4) for i in range(3)]; g=r.rand(*s).astype('f4')*2-1
    c=[(A-lo[i])/sc+1 for i,A in enumerate((X,Y,Z))]; return map_coordinates(g,c,order=3,mode='wrap').astype('f4')
def cap(a,b,ra,rb):
    a=np.array(a,'f4');b=np.array(b,'f4');d=b-a; t=np.clip(((X-a[0])*d[0]+(Y-a[1])*d[1]+(Z-a[2])*d[2])/(d@d),0,1); return np.sqrt((X-a[0]-t*d[0])**2+(Y-a[1]-t*d[1])**2+(Z-a[2]-t*d[2])**2)-(ra+(rb-ra)*t)
def ell(c,r): k=np.sqrt(((X-c[0])/r[0])**2+((Y-c[1])/r[1])**2+((Z-c[2])/r[2])**2); return (k-1)*min(r)
def su(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
P=dict(pel=(0,11.2,-.1),bel=(0,14.2,.5),che=(0,18.6,.2),nek=(0,21.8,1.5),hed=(0,23.6,2.9))
S={-1:{},1:{}}
for s in(-1,1): S[s]=dict(hip=(2.5*s,10.6,0),kne=(3.1*s,5.7,1.0),ank=(3.4*s,1.3,-.1),toe=(3.9*s,.6,2.9),sho=(5.6*s,20.4,.1),elb=(7.7*s,14.2,-.2),wri=(8.0*s,8.6,1.7),han=(7.9*s,6.9,2.3))
d=ell(P['pel'],(3.7,2.5,2.7)); d=su(d,ell(P['bel'],(3.9,3.3,3.2)),1.6); d=su(d,ell(P['che'],(5.7,4.0,3.8)),1.6); d=su(d,ell((0,20.6,-1.4),(4.8,2.7,2.8)),1.5); d=su(d,cap((0,20.6,.6),P['nek'],2.2,1.7),1.2)
for s in(-1,1):
    q=S[s]; d=su(d,ell(q['sho'],(2.9,2.6,2.7)),1.3); a=cap(q['sho'],q['elb'],2.2,1.55); a=su(a,cap(q['elb'],q['wri'],1.6,1.75),.7); a=su(a,ell(q['han'],(1.55,1.7,1.6)),.6)
    for f in range(4): x=q['han'][0]+(f-1.5)*.78; a=su(a,cap((x,6.6,2.7),(x*1.0,4.9,3.3),.6,.5),.3); a=su(a,cap((x,4.9,3.3),(x-.1*s,3.3-.3*(f in(1,2)),2.7),.5,.3),.2)
    a=su(a,cap((q['han'][0]-1.2*s,7.4,2.6),(q['han'][0]-2.0*s,5.7,3.5),.58,.38),.35); d=su(d,a,.8)
    l=cap(q['hip'],q['kne'],2.45,1.95); l=su(l,cap(q['kne'],q['ank'],2.0,1.75),.8); l=su(l,ell((q['ank'][0]+.1*s,.75,1.0),(2.1,1.35,3.1)),.8)
    for f in range(3): l=su(l,ell((q['ank'][0]+(f-1)*1.2+.3*s,.55,3.5),(.8,.75,1.1)),.4)
    d=su(d,l,1.1)
# head: a long smooth skull, heavy brow, two deep hollows, a blunt nose, a jaw lost in ice
h=ell(P['hed'],(2.0,2.5,2.1)); h=su(h,ell((0,22.1,3.5),(1.5,1.3,1.5)),.7); h=su(h,cap((-1.35,24.35,4.35),(1.35,24.35,4.35),.62,.62),.55); h=su(h,cap((0,24.1,4.7),(0,22.9,5.25),.36,.5),.4)
for s in(-1,1): h=su(h,ell((1.25*s,23.0,4.0),(.75,.6,.7)),.4)
d=su(d,h,.6)
for s in(-1,1): e=ell((.86*s,23.62,5.0),(.62,.42,.95)); d=np.maximum(d,-e+0*d)
base=gaussian_filter(d,1.0)
# glacier: warped strata that step in and out like old snow banks, big fractured slabs, chips
w=noise(5.5,1); w2=noise(2.4,2); w3=noise(1.0,3); face=np.exp(-(((X)/2.3)**2+((Y-23.4)/2.4)**2+((Z-4.6)/1.8)**2))
st=(Y*1.0+w*1.5+w2*.35)/1.25; f=st-np.floor(st); led=np.minimum(f/.78,(1-f)/.22); ext=np.clip(1-np.minimum.reduce([np.sqrt((X-S[q]['han'][0])**2+(Y-6.0)**2+(Z-2.6)**2) for q in(-1,1)])/4.2,0,1); r=(1-.8*face)*(1-.88*np.minimum(1,ext*1.8))
d=base-(.34*led-.17)*r-.42*w*r-.26*w2*r-.14*np.abs(w3)*r; cr=np.abs(noise(3.4,9)); d=d+.5*np.exp(-(cr/.045)**2)*r*(base>-1.4)
def spike(a,b,ra): return cap(a,b,ra,.04)
sp=np.full_like(d,9.)
# seracs down the shoulders and back
for i in range(26):
    s=1 if i%2 else -1; t=(i//2)/12.; x=s*(.8+rs.rand()*5.4*(1-.35*t)); y=22.2-t*7.5-.18*abs(x)**1.4*.35; z=-1.6-1.9*np.sin(min(1,t*1.4+.2)*1.5)+rs.rand()*.5; L=(2.0+rs.rand()*3.2)*(1-.5*t); sp=np.minimum(sp,spike((x,y,z),(x*1.12+s*.3,y+L*(.95-.5*t),z-L*(.35+.55*t)),.55+rs.rand()*.45))
# a ridge of blown ice swept back off the skull and down the nape, broken and uneven
for i in range(9): t=i/8.; s9=rs.uniform(-1,1); sp=np.minimum(sp,spike((s9*1.1,25.6-t*3.2,1.9-t*2.0),(s9*1.9,25.9-t*3.0+rs.rand()*.7,-.6-t*2.6-rs.rand()*1.3),.5))
# beard, brows, forearms, belt: icicles
for i in range(23): a=(i/22.-.5)*2; z=4.95-1.7*a*a+rs.uniform(-.25,.15); L=(5.4-2.7*abs(a))*(.55+rs.rand()*.6); sp=np.minimum(sp,spike((1.6*a,22.2+.5*abs(a),z),(1.85*a,21.6-L,z+.1),.46))
for s in(-1,1):
    for i in range(11): t=i/10.; a=np.array(S[s]['elb'])*(1-t)+np.array(S[s]['wri'])*t; L=(1.2+rs.rand()*2.2); sp=np.minimum(sp,spike((a[0]+rs.uniform(-.7,.7),a[1]-.6,a[2]-1.3+rs.uniform(-.2,.6)),(a[0],a[1]-1.2-L,a[2]-1.7),.32))
for i in range(17): a=i/17*6.283; L=.9+rs.rand()*2.0; c=(3.3*np.cos(a),10.3,2.5*np.sin(a)); sp=np.minimum(sp,spike(c,(c[0]*1.03,10-L,c[2]*1.05),.36))
d=su(d,sp-.05*w3,.22); d=np.maximum(d,-(Y+.35))
V,F,_,_=marching_cubes(d,0,spacing=(H,)*3); print('hi',len(V),len(F)); V2,F2=fs.simplify(V.astype('f4'),F.astype('i4'),target_count=int(sys.argv[1]) if len(sys.argv)>1 else 21000,agg=5); V=V2; F=F2
g=np.gradient(gaussian_filter(d,.6),H); smp=lambda A,p,o=1: map_coordinates(A,(p/H).T,order=o,mode='nearest'); N=np.stack([smp(a,V) for a in g],1); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); 
if (fn*N[F[:,0]]).sum()<0: F=F[:,::-1]
ao=np.zeros(len(V)); K=40
for k in range(K):
    y=1-2*(k+.5)/K; a=k*2.39996; D=np.array([np.cos(a)*np.sqrt(1-y*y),y,np.sin(a)*np.sqrt(1-y*y)]); c=(N@D); s=np.sign(c)[:,None]*D; hit=np.zeros(len(V),bool)
    for t in(.35,.7,1.2,2.0,3.2): hit|=smp(d,V+N*.12+s*t)<0
    ao+=(~hit)*np.abs(c)
ao/=ao.max(); ao=np.clip(ao*1.15,0,1); W=V+lo
seg=[('pel',P['pel'],P['bel'],2.9),('che',(0,16.6,.2),(0,20.6,0),4.6),('hed',(0,22.6,2.4),(0,25,2.8),2.3)]
for nm,s in(('L',1),('R',-1)): q=S[s]; seg+=[('ua'+nm,q['sho'],q['elb'],1.9),('fa'+nm,q['elb'],(q['han'][0],3.9,2.9),1.6)]
for nm,s in(('L',1),('R',-1)): q=S[s]; seg+=[('th'+nm,q['hip'],q['kne'],2.1),('sh'+nm,q['kne'],q['toe'],1.7)]
def sd(a,b,r): a=np.array(a,float);b=np.array(b,float);D=b-a;t=np.clip(((W-a)@D)/(D@D),0,1);return np.linalg.norm(W-a-t[:,None]*D,axis=1)-r
DD=np.stack([sd(a,b,r) for _,a,b,r in seg],1); DD-=DD.min(1,keepdims=True); wt=np.exp(-DD*2.6); nm=[a[0][:2] for a in seg]; near=DD.argmin(1); arm=np.array([x in('ua','fa') for x in nm]); leg=np.array([x in('th','sh') for x in nm]); side=np.array([1 if x[0][-1]=='L' and x[0]!='pel' else -1 if x[0][-1]=='R' else 0 for x in seg]); wt[np.ix_(arm[near],leg)]=0; wt[np.ix_(leg[near],arm)]=0; wt[np.ix_(np.array([x=='fa' for x in nm])[near],[0,1])]=0
for q in range(len(seg)):
    if side[q]: wt[(side[near]==-side[q]),q]=0; ib=np.argsort(-wt,1)[:,:4]; wb=np.take_along_axis(wt,ib,1); wb/=wb.sum(1,keepdims=True); wq=np.round(wb*255).astype(int); wq[:,0]+=255-wq.sum(1)
big=np.where(arm[near],1,np.where(leg[near],2,0)); side9=np.sign(W[:,0]); T=big[F]; keep=~((T==1).any(1)&((T==2).any(1)|((T==0).any(1)&(W[F][:,:,1].mean(1)<15.5)))); 
F=F[keep]; print('cut',int((~keep).sum()))
sc=32767/32.; hd=json.dumps(dict(n=len(W),f=len(F),s=1/sc,bones=[[a,list(map(float,b))] for a,b,_,_ in seg])).encode(); hd+=b' '*((4-len(hd)%4)%4)
buf=struct.pack('<I',len(hd))+hd+np.round(W*sc).astype('<i2').tobytes(); buf+=b'\0'*((4-len(buf)%4)%4); buf+=np.concatenate([np.round(N*127).astype('i1'),np.round(ao*127).astype('i1')[:,None]],1).tobytes()+ib.astype('u1').tobytes()+wq.astype('u1').tobytes()+F.astype('<u2').tobytes()
open('/home/claude/voidhammer/g3d/assets/models/titan.bin','wb').write(buf); print(len(W),len(F),len(buf)//1024,'KB',W.min(0),W.max(0))
