import json,numpy as np
from PIL import Image
A={a['name']:a for a in json.load(open('/tmp/arms.json'))};im=Image.open('/tmp/arms.png');front=im.crop((108,512,210,1024)).resize((106,512)).transpose(Image.FLIP_LEFT_RIGHT);a=np.array(front).astype(float);l=(a@[.3,.59,.11]);l=np.clip(l/np.median(l)*150,0,255);im.paste(Image.fromarray(np.stack([l]*3,2).astype('u1')),(0,512));im.save('/tmp/arms_s.png');im.save('/home/claude/voidhammer/g3d/assets/people/real/arms.webp',quality=86)
def go(n,ax,fn=None,out=None):
    q=A[n];p=np.array(q['p']).reshape(-1,3);k=np.array(q['n']).reshape(-1,3);p=p[:,ax];k=k[:,ax]
    if np.linalg.det(np.eye(3)[:,ax])<0: p[:,2]*=-1;k[:,2]*=-1
    if fn: p,k=fn(p.copy(),k.copy())
    return dict(name=out or n,p=p.ravel().tolist(),n=k.ravel().tolist(),u=q['u'],i=q['i'],lo=p.min(0).tolist(),hi=p.max(0).tolist())
def blade(L,wd,gw=.8):
    def f(p,k): # blade beyond the guard: as wide and long as asked; the guard drawn in a little
        x=p[:,0];g=.11;top=x.max();b=(x>g)&(np.abs(p[:,1])<.03);p[:,1]=np.where(b,p[:,1]*wd,p[:,1]*gw);p[b,0]=g+(x[b]-g)*(L-g)/(top-g);p[:,2]*=.8;k=k*np.where(b,1/wd,1)[:,None]**np.array([0,1,0]);return p,k/np.linalg.norm(k,axis=1,keepdims=True)
    return f
O=[go('antique_estoc',[1,0,2],blade(1.02,1.0),'estoc'),go('antique_estoc',[1,0,2],blade(.80,2.1),'sword'),go('antique_estoc',[1,0,2],blade(1.18,2.4,1),'great'),go('antique_estoc',[1,0,2],blade(.58,2.2,.62),'short'),
 go('ornate_medieval_dagger',[1,0,2],None,'dagger'),go('ornate_medieval_mace',[1,0,2],None,'mace'),go('ornate_war_hammer',[1,0,2],None,'hammer'),go('wooden_axe',[1,2,0],None,'axe'),go('kite_shield',[0,1,2],lambda p,k:(p*np.array([.86,.74,.9]),k),'kite')]
for o in O: print(o['name'],np.round(o['lo'],3),np.round(o['hi'],3))
json.dump(O,open('/tmp/arms2.json','w'))
