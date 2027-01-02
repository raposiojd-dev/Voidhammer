# one light pack per sex: shared skeleton, pieces to mix, one sheet of clothes and skin, one of hair
from wear import *
C=X+'%s/clothes/%s'
OUTD='/home/claude/voidhammer/g3d/assets/people/real/'; os.makedirs(OUTD,exist_ok=True)
def lum(a): return a@np.array([.3,.59,.11])
class Sheet:
    def __init__(s,S): s.S=S;s.im=np.zeros((S,S,4));s.im[...,3]=.5;s.x=s.y=s.h=0
    def put(s,a,w,h): # first free spot on a 32 px grid
        g=4;U=32;n=s.S//U
        if not hasattr(s,'free'): s.free=np.ones((n,n),bool)
        W_,H_=-(-w//U),-(-h//U)
        for y in range(n-H_+1):
            for x in range(n-W_+1):
                if s.free[y:y+H_,x:x+W_].all(): break
            else: continue
            break
        else: raise AssertionError(('full',w,h))
        s.free[y:y+H_,x:x+W_]=False;X0,Y0=x*U,y*U
        i=np.stack([np.array(Image.fromarray((np.clip(a[...,k],0,1)*255).astype('u1')).resize((w-2*g,h-2*g),Image.LANCZOS)) for k in range(4)],2)/255.;i=np.pad(i,((g,g),(g,g),(0,0)),'edge')
        s.im[Y0:Y0+h,X0:X0+w]=i;s.h=max(s.h,Y0+h);return (X0+g,Y0+g,w-2*g,h-2*g)
def crop(path,tu,pad=.004):
    im=Image.open(path).convert('RGBA');W_,H_=im.size;a=np.array(im).astype(float)/255;lo=np.maximum(tu.reshape(-1,2).min(0)-pad,0);hi=np.minimum(tu.reshape(-1,2).max(0)+pad,1)
    x0,x1=int(lo[0]*W_),int(np.ceil(hi[0]*W_));y0,y1=int((1-hi[1])*H_),int(np.ceil((1-lo[1])*H_));return a[y0:y1,x0:x1],(x0/W_,1-y1/H_,(x1-x0)/W_,(y1-y0)/H_)
def used(a,bb,tu,grow=6): # paint over everything no face of ours uses, with the middle tone of what it does
    from PIL import ImageDraw
    h,w=a.shape[:2];m=Image.new('L',(w,h),0);d=ImageDraw.Draw(m);P=(tu-np.array(bb[:2]))/np.array(bb[2:]);P=np.stack([P[...,0]*w,(1-P[...,1])*h],-1)
    for q in P: d.polygon([tuple(x) for x in q],fill=255,outline=255)
    from scipy.ndimage import distance_transform_edt as edt, binary_erosion
    m=np.array(m)>0;e=binary_erosion(m,iterations=2);m=np.where(e.any(),e,m);dist,ix=edt(~m,return_indices=True);o=a[ix[0],ix[1]];far=dist>24;o[far]=np.median(a[m],0);return o
class Pack:
    def __init__(s,who,S=2048,SH=1024): s.who=who;s.O=None;s.cl=Sheet(S);s.ha=Sheet(SH);s.P=[]
    def tex(s,path,tu,w,h,mask,sheet=None):
        a,bb=crop(path,tu);a=mask(a);sh=sheet or s.cl;r=sh.put(a,w,h);S=sh.S;u=(tu-np.array(bb[:2]))/np.array(bb[2:]);u=u%1.0001 if False else u
        return np.stack([(r[0]+u[...,0]*r[2])/S,(r[1]+(1-u[...,1])*r[3])/S],-1)
    def uvto(s,tu,r,bb,S): u=(tu-np.array(bb[:2]))/np.array(bb[2:]);return np.stack([(r[0]+u[...,0]*r[2])/S,(r[1]+(1-u[...,1])*r[3])/S],-1)
    def piece(s,name,p,t,w,tuv,slot,kind,n=None,lods=(1,.35,.12),alpha=0,**k): s.O.add(name,p,t,w,tuv=tuv,n=n,slot=slot,kind=kind,lods=lods,alpha=alpha,**k)
# masks: how much of the colour comes from the wearer
def skinm(a): m=np.median(a[...,:3].reshape(-1,3),0);o=a[...,:3]/m*.62;return np.concatenate([o,np.ones_like(a[...,:1])],2)
def plain(f=1,sat=1):
    def g(a): l=lum(a[...,:3])[...,None];return np.concatenate([(l+(a[...,:3]-l)*sat)*f,np.zeros_like(l)],2)
    return g
def dyeall(level=.6): # a cloth that takes its whole colour from the wearer
    def g(a): l=lum(a[...,:3]);return np.concatenate([np.repeat((l/np.median(l)*level)[...,None],3,2),np.ones_like(a[...,:1])],2)
    return g
def dyered(a): # the red wool of the gown takes the dye, its braid and linen keep their own
    c=a[...,:3];red=np.clip((c[...,0]-np.maximum(c[...,1],c[...,2]))*2.2,0,1);l=c.max(2);o=c*np.array([.78,.72,.60]);return np.concatenate([(l/.85*.6)[...,None]*red[...,None]+o*(1-red[...,None]),red[...,None]],2)
def mailm(a): # the mail keeps its steel; the badge comes off and the skirt takes the wearer's colour
    h,w=a.shape[:2];o=plain(1.1)(a)
    a0,a1=int(.463*h),int(.705*h);b=o[a0:a1,:int(.88*w),:3];l=lum(b);o[a0:a1,:int(.88*w),:3]=np.clip(l/np.median(l)*.5,0,1)[...,None];o[a0:a1,:int(.88*w),3]=1;return o
def hairm(a): l=lum(a[...,:3]);w=a[...,3];m=(l*w).sum()/max(w.sum(),1);return np.concatenate([np.repeat(np.clip(l/max(m,.02)*.5,0,1)[...,None],3,2),a[...,3:]],2)
def spread(path): # colour spread under the see-through parts
    i=Image.open(path).convert('RGBA');a=np.array(i).astype(float);m=a[...,3:]/255;r=i.size[0]//40
    b=np.array(Image.fromarray((a[...,:3]*m).astype('u1')).filter(ImageFilter.GaussianBlur(r))).astype(float);w=np.array(Image.fromarray((m[...,0]*255).astype('u1')).filter(ImageFilter.GaussianBlur(r))).astype(float)[...,None]/255
    c=np.where(m>.5,a[...,:3],b/np.maximum(w,.02));o='/tmp/spread.png';Image.fromarray(np.concatenate([np.clip(c,0,255),a[...,3:]],2).astype('u1')).save(o);return o
def dtex(f): o=load_mhclo(f);return os.path.join(os.path.dirname(f),mhmat(os.path.join(os.path.dirname(f),o['material']))['diffuseTexture'])
def run(who,body,faces,skins,hairs,beards,clothes,low,half):
    K_=Pack(who);raw0=human(who2[who],**body);B0=Body(raw0);B0.raw=raw0;O=Out(B0);O.who=who;K_.O=O;v0=B0.v
    nk=joint(v0,'neck')[1];bm=TG=='body';t=T_[bm];u=U_[bm];c=v0[t].mean(1);hw=W[t][:,:,HAND].sum(2).mean(1);la=[JN.index('LowerArm.L'),JN.index('LowerArm.R')]
    wr=[joint(v0,q+'-hand') for q in'lr'];d=np.minimum(np.linalg.norm(c-wr[0],axis=1),np.linalg.norm(c-wr[1],axis=1));hand=(hw>.25)|((d<.17)&(W[t][:,:,la].sum(2).mean(1)>.4));head=(c[:,1]>nk-low)&(np.abs(c[:,0])<half)
    cu=BT[u].mean(1);isl=cu[:,0]>.63;fc=head&isl&(cu[:,1]>.1);nk_=head&(np.abs(c[:,0])<(.105 if who=='f' else .12))&~isl&(cu[:,1]>.5)&(cu[:,0]>.01)&(c[:,1]<nk+.05);hand&=cu[:,1]<.2
    G3=[('f',fc),('n',nk_)];hu,nu,hdu=BT[u[fc]],BT[u[nk_]],BT[u[hand]];print('bbox',hu.reshape(-1,2).min(0),hu.reshape(-1,2).max(0),nu.reshape(-1,2).min(0),nu.reshape(-1,2).max(0),hdu.reshape(-1,2).min(0),hdu.reshape(-1,2).max(0))
    rects=[]
    for n,(f,sz) in skins.items():
        a,bb=crop(f,hu);a=used(a,bb,hu);med=np.median(a[int(a.shape[0]*.3):int(a.shape[0]*.7),int(a.shape[1]*.45):int(a.shape[1]*.75),:3].reshape(-1,3),0);sk_=lambda q:np.concatenate([q[...,:3]/med*.62,np.ones_like(q[...,:1])],2)
        b,bbn=crop(f,nu);b=used(b,bbn,nu);e_,bbh=crop(f,hdu);e_=used(e_,bbh,hdu);r=(K_.cl.put(sk_(a),*sz),K_.cl.put(sk_(b),224,128),K_.cl.put(sk_(e_),256,160) if not rects else rects[0][2]);rects.append(r);print('skin',n,a.shape,b.shape,e_.shape,med)
    a,bbe=crop(MS+'eyes/materials/brown_eye.png',np.array([[0,0],[1,1]]),0);re=K_.cl.put(plain(1)(a),128,128);a,_=crop(MS+'eyes/materials/grey_eye.png',np.array([[0,0],[1,1]]),0);re2=K_.cl.put(plain(1)(a),128,128)
    S=K_.cl.S;n0=normals(v0,t)
    O.add('hands',v0,t[hand],W,tuv=K_.uvto(hdu,rects[0][2],bbh,S),n=n0,slot=0,kind='hands',lods=[.3,.1,.03])
    ft,Hs=None,K_.ha.S
    bt=spread(dtex(glob.glob(MS+'eyebrows/eyebrow009/*.mhclo')[0]) if who=='m' else dtex(glob.glob(MS+'eyebrows/eyebrow010/*.mhclo')[0]));bf=glob.glob(MS+('eyebrows/eyebrow009' if who=='m' else 'eyebrows/eyebrow010')+'/*.mhclo')[0];lf=glob.glob(MS+'eyelashes/eyelashes01/*.mhclo')[0]
    a,bb_b=crop(bt,np.array([[0,0],[1,1]]),0);rb=K_.ha.put(hairm(a),192,192);a,_=crop(spread(dtex(lf)),np.array([[0,0],[1,1]]),0);a=hairm(a);a[...,:3]*=.3;rl=K_.ha.put(a,192,192);full=(0,0,1,1)
    from scipy.spatial import cKDTree
    pts=np.concatenate([mh_part(B0,glob.glob(hairs[q][0]+'/*.mhclo')[0])[0] for q in (('h_short',) if who=='m' else ('h_tail','h_bun'))]);dd,_=cKDTree(pts).query(v0);eye=joint(v0,'l-eye');cap=((dd<(.016 if who=='m' else .012))&(v0[:,1]>eye[1]-.075)&(v0[:,2]<eye[2]-.012+np.clip(v0[:,1]-eye[1]-.045,0,.02)*3)).astype(float)
    cap=np.where(np.abs(v0[:,0])>.068+.02*(v0[:,1]<eye[1]+.02),cap*(v0[:,2]<eye[2]-.1),cap)
    cap=cap*np.where(v0[:,1]<eye[1]-.01,v0[:,2]<eye[2]-.082,1)
    for i,(ex,sk,eye) in enumerate(faces): # every face sits on the same neck, so any head goes on any coat
        b2=dict(body);b2.update({k:x for k,x in ex.items() if k!='extra'});raw=human(who2[who],**{**body,**{k:x for k,x in ex.items() if k!='extra'}},extra=ex.get('extra',{}));
        # keep the body of the first, take only the head of this one, moved to sit on the first neck
        B=Body(raw);B.raw=raw;dv=joint(v0,'head')-joint(B.v,'head');y=v0[:,1];k=np.clip((y-(nk-.02))/.07,0,1)[:,None];k=k*k*(3-2*k);v=v0*(1-k)+(B.v+dv)*k
        O.add(f'head{i}',v,np.concatenate([t[fc],t[nk_]]),W,tuv=np.concatenate([K_.uvto(hu,rects[sk][0],bb,S),K_.uvto(nu,rects[sk][1],bbn,S)]),n=normals(v,t),ao=1+cap,slot=0,kind='head',lods=[.34,.11,.03])
        sh=lambda p:p+dv
        p,tt,w,tu=mh_part(B,MS+'eyes/low-poly/low-poly.mhclo');O.add(f'eyes{i}',sh(p),tt,w,tuv=K_.uvto(tu,re2 if eye else re,full,S),slot=7,kind='eyes',lods=[1,.6,.35])
        for nm,f,r,sl in(('brows',bf,rb,1),('lashes',lf,rl,1)): p,tt,w,tu=mh_part(B,f);O.add(f'{nm}{i}',sh(p),tt,w,tuv=K_.uvto(tu,r,full,Hs),slot=sl,kind=nm,alpha=1,lods=[1,0,0] if nm=='lashes' else [1,1,0])
    raw=raw0;B=B0
    for nm,(path,w_,h_,head1,l) in {**hairs,**beards}.items():
        f=glob.glob(path+'/*.mhclo')[0];p,tt,w,tu=mh_part(B,f)
        if who=='m' and nm in('h_long','h_bun'): p=p+normals(p,tt)*.004*np.clip((p[:,1]-joint(B.v,'l-eye')[1])/.05,0,1)[:,None]
        if nm=='b_full': q=joint(B.v,'l-eye')[1]-.103;y=p[:,1];p=p.copy();p[:,1]=np.where(y<q,q-(q-y)*.3,y);p[:,2]-=np.clip(q-y,0,.1)*.12 # the long beard, cut short
        if head1: w=w*0;w[:,JN.index('Head')]=1
        im,bb2=crop(spread(dtex(f)),tu);r=K_.ha.put(hairm(im),w_,h_);O.add(nm,p,tt,w,tuv=K_.uvto(tu,r,bb2,Hs),slot=1,kind='hair' if nm in hairs else 'beard',alpha=1,lods=l)
    for nm,(path,w_,h_,mask,slot,l,sc) in clothes.items():
        if callable(path): p,tt,w,tu,img=path(B)
        else: f=glob.glob(path+'/*.mhclo')[0];p,tt,w,tu=mh_part(B,f);img=dtex(f)
        if 'TUNIC_Viking' in img: # no badge: it belongs to no Realm of ours
            q=Image.open(img).convert('RGB');S_=q.size[0];bx=[int(z*S_) for z in(.165,.24,.262,.345)];q.paste(q.crop((bx[0],bx[1]+int(.108*S_),bx[2],bx[3]+int(.108*S_))),(bx[0],bx[1]));img='/tmp/tunic.png';q.save(img)
        im,bb2=crop(img,tu);im=used(im,bb2,tu);r=K_.cl.put(mask(im),w_,h_);n=normals(p,tt)
        if sc: p=p+n*sc
        O.add(nm,p,tt,w,tuv=K_.uvto(tu,r,bb2,S),n=n,slot=slot,kind='cloth',lods=l)
    print(who,'sheet used',K_.cl.y+K_.cl.h,'hair',K_.ha.y+K_.ha.h)
    im=K_.cl.im.copy();im[...,3]=.5+.5*im[...,3]
    Image.fromarray((np.clip(im,0,1)*255).round().astype('u1')).save('/tmp/%s_cl.png'%who);Image.fromarray((np.clip(K_.ha.im,0,1)*255).round().astype('u1')).save('/tmp/%s_ha.png'%who)
    Image.fromarray((np.clip(im,0,1)*255).round().astype('u1')).save(OUTD+who+'_cloth.webp',quality=86,exact=True,alpha_quality=90,method=6);Image.fromarray((np.clip(K_.ha.im,0,1)*255).round().astype('u1')).save(OUTD+who+'_hair.webp',quality=84,exact=True,method=6)
    O.save('/tmp/pk_'+who)
who2={'m':'male','f':'female'}
