# the Poly Haven arms (CC0), laid along +X from the grip, cut down and put on one sheet
import json,numpy as np,struct,os
from PIL import Image
D='/home/claude/mhdl/phm/';S=1024;sheet=np.zeros((S,S,3));out=[]
CT={5126:('f4',4),5125:('u4',4),5123:('u2',2),5121:('u1',1)};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def node(n,d,M,f):
    L=np.eye(4)
    if 'matrix' in n: L=np.array(n['matrix']).reshape(4,4).T
    else:
        x,y,z,w=n.get('rotation',[0,0,0,1]);R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]);L[:3,:3]=R*np.array(n.get('scale',[1,1,1]));L[:3,3]=n.get('translation',[0,0,0])
    M=M@L
    if 'mesh' in n: f(d['meshes'][n['mesh']],M,n.get('name'))
    for c in n.get('children',[]): node(d['nodes'][c],d,M,f)
slots={'antique_estoc':(0,0,512),'ornate_medieval_dagger':(512,0,256),'ornate_medieval_mace':(768,0,256),'ornate_war_hammer':(512,256,256),'wooden_axe':(768,256,256),'kite_shield':(0,512,512)}
for n,(sx,sy,sz) in slots.items():
    d=json.load(open(D+n+'/m.gltf'));B=open(D+n+'/'+d['buffers'][0]['uri'],'rb').read()
    def acc(i):
        a=d['accessors'][i];v=d['bufferViews'][a['bufferView']];t,b=CT[a['componentType']];c=NC[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride',b*c);return np.stack([np.frombuffer(B,t,c,o+k*st) for k in range(a['count'])]).astype(float) if st!=b*c else np.frombuffer(B,t,a['count']*c,o).reshape(-1,c).astype(float)
    P=[];N=[];U=[];I=[];mats=[]
    def f(m,M,nm):
        for p in m['primitives']:
            q=acc(p['attributes']['POSITION'])@M[:3,:3].T+M[:3,3];k=acc(p['attributes']['NORMAL'])@np.linalg.inv(M[:3,:3]);uv=acc(p['attributes']['TEXCOORD_0']);ix=acc(p['indices']).astype(int).ravel();mt=p.get('material',0)
            if n=='ornate_medieval_dagger' : print('   ',nm,len(q),q.min(0).round(3),q.max(0).round(3))
            P.append(q);N.append(k);U.append(uv);I.append(ix);mats.append((mt,nm))
    for r in d['scenes'][0]['nodes']: node(d['nodes'][r],d,np.eye(4),f)
    mi=sorted({m for m,_ in mats});offs=0;PP=[];NN=[];UU=[];II=[]
    for q,k,uv,ix,(mt,nm) in zip(P,N,U,I,mats):
        if n=='ornate_medieval_dagger' and ('sheath' in (nm or '').lower() or 'scabbard' in (nm or '').lower()): continue
        j=mi.index(mt);w=sz//len(mi);uu=np.stack([(sx+j*w+2+(uv[:,0]%1.000001)*(w-4))/S,(sy+2+(uv[:,1]%1.000001)*(sz-4))/S],1);PP.append(q);NN.append(k);UU.append(uu);II.append(ix+offs);offs+=len(q)
    for j,mt in enumerate(mi):
        m=d['materials'][mt]['pbrMetallicRoughness'];im=d['images'][d['textures'][m['baseColorTexture']['index']]['source']]['uri'];w=sz//len(mi);c=np.array(Image.open(D+n+'/'+im).convert('RGB').resize((w,sz),Image.LANCZOS)).astype(float)/255;sheet[sy:sy+sz,sx+j*w:sx+j*w+w]=c
    p=np.concatenate(PP);e=p.max(0)-p.min(0);print(n,len(p),sum(map(len,II))//3,'size',e.round(3),'min',p.min(0).round(3),'mats',len(mi))
    out.append(dict(name=n,p=p.ravel().tolist(),n=np.concatenate(NN).ravel().tolist(),u=np.concatenate(UU).ravel().tolist(),i=np.concatenate(II).tolist()))
json.dump(out,open('/tmp/arms.json','w'));Image.fromarray((sheet*255).astype('u1')).save('/tmp/arms.png')
