from build import *
from PIL import Image, ImageFilter
import glob
MS=X+'makehuman_system_assets/'; RT='/home/claude/voidhammer/g3d/assets/people/rt/'
def mhmat(p):
    d={}
    for l in open(p,errors='ignore'):
        a=l.split(None,1)
        if len(a)==2 and a[0] not in('#','//'): d[a[0]]=a[1].strip()
    return d
def tex(path,out,size,alpha=False,q=88):
    i=Image.open(path); i=i.convert('RGBA' if alpha else 'RGB')
    if alpha: # spread colour under the see-through parts, so edges don't go dark
        a=np.array(i).astype(float);m=a[...,3:]/255;b=np.array(Image.fromarray((a[...,:3]*m).astype('u1')).filter(ImageFilter.GaussianBlur(12))).astype(float);w=np.array(Image.fromarray((m[...,0]*255).astype('u1')).filter(ImageFilter.GaussianBlur(12))).astype(float)[...,None]/255
        c=np.where(m>.5,a[...,:3],b/np.maximum(w,.02));i=Image.fromarray(np.concatenate([np.clip(c,0,255),a[...,3:]],2).astype('u1'))
    i.resize((size,size),Image.LANCZOS).save(RT+out+'.webp',quality=q)
def clo(B,O,name,path,size=1024,head=False,**k):
    f=glob.glob(path+'/*.mhclo')[0];o=load_mhclo(f);p,t,w,tu=mh_part(B,f)
    m=mhmat(os.path.join(os.path.dirname(f),o['material'])) if 'material' in o else {}
    if head: w[:]=0;w[:,JN.index('Head')]=1
    al=k.pop('alpha',False);d=m.get('diffuseTexture');im=k.pop('img',None) or (os.path.join(os.path.dirname(f),d) if d else None);info={}
    if im: tex(im,O.who+'_'+name,size,al);info['map']=O.who+'_'+name
    nm=m.get('normalmapTexture') or m.get('bumpmapTexture')
    if nm and 'normalmapTexture' in m: tex(os.path.join(os.path.dirname(f),nm),O.who+'_'+name+'_n',size);info['nmap']=O.who+'_'+name+'_n'
    if al: info['alpha']=1
    info.update(k); O.add(name,p,t,w,tuv=tu,**info); print('   ',{a:b for a,b in m.items() if 'exture' in a}); return p,t,w
def skin(B,O,img,low=.075,half=.15,arm=.2,size=2048):
    v=B.v;nk=joint(v,'neck')[1];bm=TG=='body';t=T_[bm];u=U_[bm];c=v[t].mean(1);la=[JN.index('LowerArm.L'),JN.index('LowerArm.R')];hw=W[t][:,:,HAND].sum(2).mean(1)+W[t][:,:,la].sum(2).mean(1)*(0 if arm<=0 else 1)
    wr=[joint(v,s+'-hand') for s in'lr'];d=np.minimum(np.linalg.norm(c-wr[0],axis=1),np.linalg.norm(c-wr[1],axis=1));hand=W[t][:,:,HAND].sum(2).mean(1)>.25
    keep=(c[:,1]>nk-low)&(np.abs(c[:,0])<half)|hand|((d<arm)&(hw>.5));tex(img,O.who+'_skin',size,q=90);O.add('skin',v,t[keep],W,tuv=BT[u[keep]],n=normals(v,t),map=O.who+'_skin',skin=1)
def face(B,O,brow='eyebrow001',eye='brown'):
    clo(B,O,'eyes',MS+'eyes/low-poly',256,img=MS+f'eyes/materials/{eye}_eye.png',eye=1)
    clo(B,O,'brows',MS+'eyebrows/'+brow,512,alpha=True);clo(B,O,'lashes',MS+'eyelashes/eyelashes01',512,alpha=True)
