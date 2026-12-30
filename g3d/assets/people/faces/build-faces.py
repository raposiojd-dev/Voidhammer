# Sculpts twelve faces (six men, six women) from smooth-blended shapes, and bakes each to a table of radii (for the mesh, at any detail) and three
# 256 px pictures: skin tone, surface direction, and masks (hair on skin, eye, shine). Head space in metres: x to their left, y up, z ahead, 0 at the head bone.
import numpy as np, sys, json; from PIL import Image; from scipy.ndimage import gaussian_filter
C=np.array([0,.115,0.]); N=256
A=lambda u:np.pi*(.3*u+.7*u**3)
def E(w): return np.pi/2*(.45*w+.55*w**3)-.03*(1-w*w)
ln=lambda p:np.sqrt((p*p).sum(-1)+1e-12)
def ell(p,c,r): r=np.array(r); q=(p-np.array(c))/r; k=ln(q); k2=ln(q/r); return k*(k-1)/k2
sph=lambda p,c,r:ln(p-np.array(c))-r
def cap(p,a,b,r,r2=None):
    a=np.array(a,float);b=np.array(b,float); ba=b-a; h=np.clip(((p-a)*ba).sum(-1)/(ba@ba),0,1); return ln(p-a-h[...,None]*ba)-(r+( (r2 if r2 is not None else r)-r)*h)
def U(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def S(a,b,k): h=np.clip(.5-.5*(a+b)/k,0,1); return a*(1-h)-b*h+k*h*(1-h)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
BASE=dict(jw=.050,jy=.052,chin=.017,chz=.083,brow=.0118,cheek=.019,nl=.0,nw=.0112,nt=.0112,nb=.0078,nz=0.,hook=0.,lipu=.0044,lipl=.0056,mw=.0225,fw=.061,ex=.0315,ey=.1225,eo=.0043,el=.0032,tilt=.0008,skw=.0755,skh=.087,old=0,hol=0.,by=.0150,bt=.0046,fat=0.,smile=.0008,iris=(.30,.17,.09),fre=0)
M=[dict(),dict(jw=.056,jy=.05,chin=.02,brow=.0135,nw=.0135,nt=.0128,nz=.002,fw=.064,lipl=.0062,mw=.0245,fat=.004,iris=(.16,.09,.05)),dict(jw=.044,chin=.0145,chz=.085,brow=.0115,cheek=.0215,nl=.004,nb=.0072,hook=.0035,nz=.004,hol=.006,fw=.057,skw=.073,iris=(.30,.40,.42)),
 dict(jw=.047,chin=.016,nw=.0142,nt=.013,nb=.0085,nz=-.002,lipu=.0062,lipl=.0078,mw=.025,brow=.0115,cheek=.0215,iris=(.12,.07,.04)),dict(old=1,jw=.05,brow=.0125,nl=.004,nt=.0135,nw=.0132,hook=.002,hol=.005,lipu=.0034,lipl=.0044,eo=.0036,el=.0029,bt=.0040,iris=(.26,.34,.40)),dict(old=.6,jw=.057,jy=.049,fat=.008,brow=.0125,nt=.0145,nw=.0145,fw=.066,lipl=.006,eo=.0038,iris=(.22,.16,.08))]
F0=dict(jw=.0425,jy=.056,chin=.0135,chz=.0775,brow=.0085,cheek=.0185,nw=.0095,nt=.0095,nb=.0066,nz=-.003,lipu=.0055,lipl=.0068,mw=.0205,fw=.0565,eo=.0052,el=.0034,tilt=.0016,skw=.072,skh=.083,by=.0162,bt=.0031,smile=.0014,iris=(.30,.18,.09))
W=[dict(),dict(jw=.046,chin=.0145,nw=.0118,nt=.0112,nb=.0078,lipu=.0068,lipl=.0084,mw=.0225,cheek=.021,iris=(.12,.07,.04)),dict(jw=.0395,chin=.0125,cheek=.0215,nl=.002,nb=.006,hol=.003,fre=1,iris=(.24,.42,.30)),dict(jw=.0455,fat=.005,cheek=.0185,nt=.0105,nw=.0108,fw=.06,smile=.002,iris=(.28,.36,.44)),dict(old=1,jw=.0435,hol=.004,lipu=.0036,lipl=.0046,eo=.0040,nt=.011,nw=.0108,bt=.0024,iris=(.30,.32,.30)),dict(jw=.044,cheek=.0225,tilt=.0024,eo=.0046,nb=.0082,nw=.0112,nz=-.004,lipu=.0058,lipl=.0072,iris=(.14,.08,.04))]
FACES=[dict(BASE,**m) for m in M]+[dict(BASE,**dict(F0,**w)) for w in W]
def openk(q,P): # 1 inside the lids' opening. q: from the eye's centre, x towards the temple
    x=q[...,0]/.0148; a=np.clip(1-x*x,0,1); ti=q[...,0]*P['tilt']/.0148*1.6; yu=P['eo']*np.power(a,.62)*(1-.12*x)+ti; yl=-P['el']*np.power(a,.8)+ti; y=q[...,1]; return np.minimum(yu-y,y-yl)*(a>0)-(a<=0)*.01
def sdf(p,P):
    q=p.copy(); q[...,0]=np.abs(q[...,0]); fat,hol,old=P['fat'],P['hol'],P['old']; ex,ey=P['ex'],P['ey']; ez=.0795
    d=ell(q,(0,.160,-.012),(P['skw'],P['skh'],.094)); d=U(d,ell(q,(0,.148,.034),(.064,.056,.064)),.02) # skull, forehead
    d=U(d,ell(q,(0,.098,.026),(P['fw']+.002,.070,.066)),.022); d=U(d,cap(q,(0,P['jy']-.004,.066),(P['jw'],P['jy']+.018,.004),.0185+fat*.7),.026); d=U(d,cap(q,(P['jw']+.001,P['jy']+.014,.008),(P['jw']+.012,.112,-.004),.0135),.03)
    d=U(d,ell(q,(0,.0355,P['chz']),(P['chin']*1.15,P['chin'],P['chin']*.95)),.02); d=U(d,ell(q,(0,.066,.070),(.031,.027,.0285)),.02) # chin, muzzle
    d=U(d,sph(q,(.0425,.1020,.0585),P['cheek']+fat*.3),.028); 
    if fat: d=U(d,sph(q,(.038,.070,.052),.018+fat),.025)
    d=S(d,sph(q,(.052,.070,.084),.011+hol*1.2),.028) # hollow under the cheekbone
    d=S(d,sph(q,(.078,.142,.052),.016),.03) # temple
    d=U(d,cap(q,(.006,ey+.0195,.0925),(.041,ey+.0215,.0745),P['brow'],P['brow']*.8),.014)
    d=S(d,ell(q,(ex-.002,ey-.001,.1065),(.0185,.0125,.0135)),.012) # sockets
    # nose
    nl,nz=P['nl'],P['nz']; tip=np.array([0,.0892-nl,.1088+nz]); d=U(d,cap(q,(0,ey+.012,.0885),(0,.103-nl*.5,.1008+nz*.7+P['hook']),P['nb'],P['nb']*1.12),.012); d=U(d,cap(q,(0,.104-nl*.5,.1003+nz*.7+P['hook']),tip,P['nb']*1.08,P['nt']*.95),.010); d=U(d,sph(q,tip,P['nt']),.008); d=U(d,ell(q,(P['nw'],.0872-nl,.0990+nz*.6),(.0074,.0072,.0095)),.0065)
    d=S(d,ell(q,(.0062,.0803-nl,.1040+nz),(.0036,.0032,.0058)),.003)
    # mouth
    sl=P['smile']; my=.0625; mw=P['mw']; d=U(d,cap(q,(.0045,my+.0052,.0985),(mw*.93,my+.0010+sl,.0865),P['lipu'],P['lipu']*.45),.0055); d=U(d,cap(q,(0,my-.0056,.0972),(mw*.80,my-.0020+sl,.0872),P['lipl'],P['lipl']*.45),.0055)
    d=S(d,cap(q,(0,my+.0003,.1055),(mw*1.02,my+.0002+sl*1.3,.0900),.0012,.0010),.0032); d=S(d,sph(q,(mw+.0035,my+sl,.088),.0025),.007); d=S(d,cap(q,(0,.0785-nl,.1055),(0,.0715,.1040),.0018),.005); d=S(d,ell(q,(0,.0475,.1000),(.014,.0035,.006)),.010)
    # neck, with the two cords and the throat
    d=U(d,cap(q,(0,-.09,-.030),(0,.055,-.022),.0520 if P['skw']>.0725 else .0435),.028); d=U(d,cap(q,(.008,-.07,.014),(.052,.070,-.030),.010),.022)
    if P['skw']>.0725 and not fat: d=U(d,sph(q,(0,-.012,.024),.008),.014)
    if old: # folds
        d=S(d,cap(q,(.0175,.0855-nl,.0985),(mw+.0085,my-.004,.0800),.0012),.0075*old); d=S(d,cap(q,(ex-.010,ey-.0135,.0945),(ex+.010,ey-.0150,.0850),.0009),.0045*old); d=U(d,ell(q,(ex,ey-.0110,.0890),(.012,.0045,.006)),.006*old); d=S(d,cap(q,(mw+.004,my-.010,.082),(mw+.007,.040,.070),.0012),.006*old)
    # ears
    e=q-np.array([P['skw']+.0035,.116,-.0125]); c,s=np.cos(.42),np.sin(.42); ex2=np.stack([e[...,0]*c-e[...,2]*s*0-e[...,2]*-s,e[...,1]*np.cos(.16)+e[...,2]*np.sin(.16),(-e[...,0]*s+e[...,2]*c)],-1); ea=ell(ex2,(0,0,0),(.0072,.0305,.0185)); ea=U(ea,ell(ex2,(-.001,-.0265,.006),(.0055,.0095,.0075)),.006); ea=S(ea,ell(ex2,(.0072,.004,.001),(.0056,.0195,.0105)),.0045); d=U(d,ea,.006)
    # eyes: lids are a shell round the ball, open in the middle
    o=q-np.array([ex,ey,ez]); r=ln(o); op=openk(o,P)>0; op&=o[...,2]>0; d=np.maximum(d,-(r-.0139)); lid=r-.0143; lid=np.where((o[...,2]>-.004),lid,.02); d=U(d,lid,.0035); d=np.where(op&(r<.02),r-.0126,d)
    return np.maximum(d,-(p[...,1]+.072))
def march(D,P):
    t=np.full(D.shape[:-1],.215); 
    for i in range(90): d=sdf(C+D*t[...,None],P); t=np.maximum(t-np.clip(d,-.004,.02)*.62,.02)
    return t
def dirs(nu,nv):
    u=np.linspace(-1,1,nu); w=np.linspace(-1,1,nv); a=A(u)[None,:]; e=E(w)[:,None]; return np.stack([np.sin(a)*np.cos(e),np.broadcast_to(np.sin(e),(nv,nu)),np.cos(a)*np.cos(e)],-1)
def noise(n,s,seed): g=gaussian_filter(np.random.default_rng(seed).standard_normal((n,n)),s,mode='wrap'); return g/g.std()
def bake(i,P):
    D=dirs(N,N)[::-1]; t=march(D,P); p=C+D*t[...,None]; e=.00045; G=np.stack([sdf(p+np.array(v)*e,P)-sdf(p-np.array(v)*e,P) for v in np.eye(3)],-1); n=G/ln(G)[...,None]
    ao=np.ones((N,N)); 
    for h,k in ((.003,60),(.008,30),(.018,14)): ao-=np.clip(h-sdf(p+n*h,P),0,None)*k*.38
    ao=np.clip(ao,.25,1)
    q=p.copy(); q[...,0]=np.abs(q[...,0]); ex,ey=P['ex'],P['ey']; my=.0625; o=q-np.array([ex,ey,.0795]); op=openk(o,P); eye=sm(-.0002,.00035,op)*(o[...,2]>0)*(ln(o)<.02); fem=i>5
    x,y,z=q[...,0],q[...,1],q[...,2]; col=np.ones((N,N,3)); mul=lambda m,c:col.__imul__(1-m[...,None]*(1-np.array(c)))
    red=.26*np.exp(-((x-.042)**2/.00028+(y-.092)**2/.00026))*(z>0)+.45*np.exp(-((x)**2/.00012+(y-.089)**2/.00010))*(z>.09)+.8*sm(.070,.080,x)*sm(.075,.09,y)*sm(.155,.14,y)*sm(-.05,-.03,z); red+=.10*noise(N,7,i)*sm(0,.05,z); mul(np.clip(red,0,1),(1.03,.76,.70))
    lipd=np.minimum(cap(q,(.0040,my+.0046,.0985),(P['mw']*.94,my+.0006+P['smile'],.0865),P['lipu']*1.0,P['lipu']*.42),cap(q,(0,my-.0052,.0972),(P['mw']*.84,my-.0018+P['smile'],.0872),P['lipl']*1.0,P['lipl']*.45)); lip=sm(.0016,-.0002,lipd)*(z>.07); mul(lip,(.86,.50,.46) if fem else (.84,.62,.56))
    mul(sm(.0020,.0004,np.abs(y-my-.0002-P['smile']*1.2*np.clip(x/P['mw'],0,1)**2))*sm(P['mw']*1.06,P['mw']*.9,x)*(z>.07),(.42,.26,.24)) # the line between the lips
    mul(np.exp(-((x-ex)**2/.00018+(y-ey+.004)**2/.00010))*.45*(z>.05)*(1-eye),(.80,.66,.68)); mul(np.exp(-((x-.0062)**2/.000010+(y-.0800+P['nl'])**2/.000010))*(z>.08),(.30,.18,.16))
    col*=(1+.035*noise(N,1.1,i+40)+.03*noise(N,3,i+60))[...,None]
    if P['old']: mul(np.clip(noise(N,2.2,i+80)-1.5,0,1)*.6*P['old']*(z>0),(.72,.62,.56))
    if P['fre']: mul(np.clip(noise(N,1.0,i+90)-1.35,0,1)*np.exp(-((x-.022)**2/.0007+(y-.098)**2/.00035))*(z>.05),(.62,.46,.38))
    # brow hairs, lashes, and the skin under the hair and beard
    by=ey+P['by']; xx=(x-.0115)/(.0335); arch=by+.0042*np.sin(np.clip(xx,0,1)*np.pi*.80)*(1.25 if fem else .8)-.0022*np.clip(xx,0,1)**2; th=P['bt']*(1-.62*np.clip(xx,0,1))*sm(-.10,.12,xx)*sm(1.08,.8,xx); hr=noise(N,.7,i+7); brow=np.clip(sm(1.15,.35,np.abs(y-arch)/(th+1e-5))*(.78+.26*hr),0,1)*(z>.03)
    brow=np.clip(brow*1.25,0,1)
    lash=sm(.0011 if fem else .0008,.0001,np.abs(op))*(o[...,1]>-.0005)*(np.abs(o[...,0])<.0150)*(z>.06)+.35*sm(.0007,.0001,np.abs(op))*(o[...,1]<=0)*(np.abs(o[...,0])<.014)*(z>.06); mul(np.clip(lash,0,1),(.16,.11,.10))
    hl=.176-.018*sm(.02,.055,x)+.006*np.cos(x*90)-.0*x; front=sm(-.004,.007,y-hl+.0025*noise(N,1.6,i+11)); side=sm(.060,.048,z)*sm(.098,.112,y+.35*np.clip(.02-z,0,.05))*sm(.052,.064,x+.0*y); back=sm(-.012,-.028,z)*sm(.045,.062,y); ear=sm(P['skw']-.004,P['skw']+.001,x)*sm(-.040,-.030,z)*sm(.020,.010,z)*sm(.075,.085,y)*sm(.155,.147,y); scalp=np.clip(np.maximum(np.maximum(front,side*(z<.05)),back),0,1)*(1-ear)
    bl=sm(.082,.070,y+.55*np.clip(.05-x,-.02,.05)*0+.0)*0; beard=np.maximum(sm(.092,.070,y-1.25*np.clip(x-.040,0,.05)-.0)*sm(.0,.004,y-.004)*sm(-.022,-.004,z),0); beard*=1-sm(.0,.006,.0745-y+0*x)*0; beard*=1-.92*np.exp(-(((x)/.030)**4+((y-my)/.0088)**4)); nose=sm(.079,.0815,y)*sm(.034,.026,x); beard*=1-nose; beard*=1-sm(.022,.034,(y-.074)*1.0+(.040-x)*.35)*(y>.074); beard=np.clip(beard*(.90+.12*noise(N,1.0,i+21)),0,1)
    # eye colours
    ox,oy=o[...,0],o[...,1]; sgn=np.sign(p[...,0]); rr=np.hypot(ox+.0006,oy-.0003); white=np.array([.60,.56,.52])*(1-.35*sm(.006,.014,rr))[...,None]; ir=np.array(P['iris']); ang=np.arctan2(oy,ox); irc=ir*(1.0+.35*np.sin(ang*17+3*np.sin(ang*5))*.6+.9*sm(.0050,.0026,rr)*.6)[...,None]*(1-.62*sm(.0046,.0060,rr))[...,None]; ec=white*(1-sm(.0063,.0056,rr))[...,None]+irc*sm(.0063,.0056,rr)[...,None]; ec*=(1-.97*sm(.0027,.0020,rr))[...,None]; ec*=(1-.55*sm(.0030,.0,P['eo']*np.power(np.clip(1-(ox/.0148)**2,0,1),.62)-oy))[...,None]; gl=np.exp(-((p[...,0]-sgn*ex-.0020)**2+(oy-.0026)**2)/.0000011); ec=ec+(gl*.75)[...,None]
    alb=np.clip(col*(.45+.55*ao)[...,None]*.62,0,1)*(1-eye[...,None])+np.clip(ec*.9,0,1)*eye[...,None]
    hairm=np.maximum(brow*.95,scalp); im=np.zeros((N,N*3,3)); im[:,:N]=np.power(alb,1/2.2); im[:,N:2*N]=n*.5+.5; im[:,2*N:]=np.stack([hairm,eye,beard],-1)
    R=march(dirs(97,73),P); return np.clip(im*255+.5,0,255).astype(np.uint8),R
if __name__=='__main__':
    ids=list(map(int,sys.argv[1].split(','))) if len(sys.argv)>1 else range(12); T=[];RR=[]
    for i in ids: im,R=bake(i,FACES[i]); T.append(im); RR.append(R); print(i,R.min(),R.max(),flush=True)
    im=np.concatenate(T,0); Image.fromarray(im).save('faces.png'); Image.fromarray(im).save('faces.webp',quality=92,method=6); np.clip((np.array(RR)*200000),0,65535).astype('<u2').tofile('faces.bin'); print(im.shape)
