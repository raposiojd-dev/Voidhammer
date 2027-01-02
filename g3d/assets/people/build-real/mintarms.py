# Mint's arms, shields and helms (CC0), laid the way the game holds them and put on one 1024 sheet
import sys; sys.path[:0]=['/tmp']
import json,numpy as np
from PIL import Image
from suit import glb
S=1024;sh=Image.new('RGB',(S,S));D='/home/claude/mhdl/mint/';O=[];k=0
def go(src,name,sz,fn,col=None,more=()):
    global k
    P,N,T,I,im,mr=glb(D+src+'.glb');x,y=sz[0],sz[1];w=sz[2];a=np.asarray(im.resize((w,w),Image.LANCZOS)).astype(float)/255
    if col: a=col(a)
    sh.paste(Image.fromarray((np.clip(a,0,1)*255).astype('u1')),(x,y));U=np.stack([(x+1+(T[:,0]%1.000001)*(w-2))/S,(y+1+(T[:,1]%1.000001)*(w-2))/S],1)
    for nm,f in ((name,fn),)+tuple(more):
        r=f(P.copy(),N.copy(),I,a,T);p,n,i=r[:3];u=U
        if len(r)>3: p=np.concatenate([p,r[3]]);n=np.concatenate([n,r[4]]);i=np.concatenate([i,r[5]+len(U)]);q=np.array([(x+1+r[6][0]*(w-2))/S,(y+1+r[6][1]*(w-2))/S]);u=np.concatenate([U,np.repeat(q[None],len(r[3]),0)])
        used=np.unique(i);m=np.full(len(p),-1);m[used]=range(len(used));p,n,u_,i=p[used],n[used],u[used],m[i];n=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9);print(nm,len(i),p.min(0).round(2),p.max(0).round(2));O.append(dict(name=nm,p=p.ravel().tolist(),n=n.ravel().tolist(),u=u_.ravel().tolist(),i=i.ravel().tolist()))
def along(s,g,wd=1,th=1): return lambda p,n,i,a,t:(np.stack([(p[:,1]-g)*s,p[:,2]*s*wd,p[:,0]*s*th],1),n[:,[1,2,0]],i)
def face(s,z=1): return lambda p,n,i,a,t:(p*np.array([s,s,s*z]),n,i)
def grey(a): # paint gives way to the bearer's colour
    mx,mn=a.max(2),a.min(2);sat=(mx-mn)/np.maximum(mx,.01);m=((sat>.45)&(mx>.18)).astype(float)[...,None];l=mx[...,None];return a*(1-m)+m*np.clip(l/np.median(l[m[...,0]>0])*.55,0,1)
def visor(p,n,i,a,t): keep=(p[i].mean(1)[:,1]>-.78);return p*np.array([.215,.205,.27])+np.array([0,.095,.05]),n,i[keep]
def nasal(p,n,i,a,t):
    c=p[i].mean(1);uv=t[i].mean(1);w=a.shape[0];px=a[np.clip((uv[:,1]%1*w).astype(int),0,w-1),np.clip((uv[:,0]%1*w).astype(int),0,w-1)];horn=(np.abs(c[:,0])>.47)|((np.abs(c[:,0])>.36)&(px.mean(1)>.42)&(c[:,1]>-.3));s=np.array([.285,.28,.3]);o=np.array([0,.25,.012]);b=p[i[horn]].reshape(-1,3);b=b[np.abs(b[:,0])<.47];cy,cz,r=.0,.02,.2;print('horn seat',cy,cz,r)
    V=[];Nn=[];F=[]
    for g in(1,-1):
        o0=len(V);X0=.385
        for j in range(5):
            th=j/4*np.pi/2
            for q in range(14): al=q/14*2*np.pi;V.append([g*(X0+.1*np.sin(th)),cy+r*np.cos(th)*np.cos(al),cz+r*np.cos(th)*np.sin(al)]);Nn.append([g*np.sin(th),np.cos(th)*np.cos(al),np.cos(th)*np.sin(al)])
        for j in range(4):
            for q in range(14): A=o0+j*14+q;B=o0+j*14+(q+1)%14;F+=[[A,B,A+14],[B,B+14,A+14]]
    top=np.argmax(p[:,1]*(np.abs(p[:,0])<.1));return p*s+o,n,i[~horn],np.array(V)*s+o,np.array(Nn),np.array(F),t[top]%1
go('medieval-knight-helmet','visor',(0,0,256),visor);go('viking-horned-helmet','nasal',(256,0,256),nasal)
go('knight-heater-shield','heater',(512,0,256),face(.33),grey);go('round-wooden-viking-shield','round',(768,0,256),face(.37,.8),grey)
go('steel-round-buckler','buckler',(0,256,256),face(.2));go('norman-kite-shield','kite',(256,256,256),face(.42,.8),grey)
go('medieval-longsword','sword',(512,256,256),along(.52,-.6),None,(('long',along(.6,-.6)),('short',lambda *z:(lambda p,n,i:(np.where(p[:,:1]>.12,np.concatenate([.12+(p[:,:1]-.12)*.66,p[:,1:]],1),p),n,i))(*along(.5,-.6)(*z)))))
go('claymore-greatsword','great',(768,256,256),along(.76,-.66));go('viking-battle-axe','axe',(0,512,256),along(.42,-.55),None,(('greataxe',along(.62,-.45,1.1,1)),))
go('medieval-war-hammer','hammer',(256,512,256),along(.4,-.6),None,(('maul',along(.6,-.5)),));go('medieval-spear','spear',(512,512,256),along(1.08,-.1));go('medieval-halberd','halberd',(768,512,256),along(1.05,-.25))
go('flanged-mace','mace',(0,768,256),along(.37,-.55));go('archery-quiver','quiver',(256,768,256),face(.3))
json.dump([dict(o,lo=0,hi=0) for o in O],open('/tmp/arms3.json','w'));sh.save('/home/claude/voidhammer/g3d/assets/people/real/arms2.webp',quality=88,method=6)
