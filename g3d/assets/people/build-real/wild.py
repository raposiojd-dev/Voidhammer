# boulders: read, sample colour per vertex, hand to wild.mjs to simplify
import json,struct,numpy as np,os
from PIL import Image
from scipy.spatial import cKDTree
def ico(n):
    t=(1+5**.5)/2;V=[(-1,t,0),(1,t,0),(-1,-t,0),(1,-t,0),(0,-1,t),(0,1,t),(0,-1,-t),(0,1,-t),(t,0,-1),(t,0,1),(-t,0,-1),(-t,0,1)];V=[np.array(v)/np.linalg.norm(v) for v in V];F=[(0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),(3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1)]
    for _ in range(n):
        M={};G=[]
        def mid(a,b):
            k=(min(a,b),max(a,b))
            if k not in M: v=V[a]+V[b];V.append(v/np.linalg.norm(v));M[k]=len(V)-1
            return M[k]
        for a,b,c in F: x,y,z=mid(a,b),mid(b,c),mid(c,a);G+=[(a,x,z),(b,y,x),(c,z,y),(x,y,z)]
        F=G
    return np.array(V),np.array(F)
R='/home/claude/mhdl/phm/plants/';CT={5121:('u1',1),5123:('<u2',2),5125:('<u4',4),5126:('<f4',4)};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def load(n,mesh):
    J=json.load(open(R+f'{n}/{n}.gltf'));B=[open(R+n+'/'+b['uri'],'rb').read() for b in J['buffers']]
    def acc(i):
        a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];t,s=CT[a['componentType']];k=NC[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(B[v['buffer']],t,a['count']*k,o).reshape(-1,k).astype(float if t=='<f4' else int)
    m=[q for q in J['meshes'] if q['name']==mesh][0];p=m['primitives'][0];A=p['attributes'];im=np.asarray(Image.open([R+n+'/'+i['uri'] for i in J['images'] if 'diff' in i['uri']][0]).convert('RGB').resize((512,512)),float)/255
    u=acc(A['TEXCOORD_0']);P=acc(A['POSITION']);c=im[np.clip((u[:,1]%1*512).astype(int),0,511),np.clip((u[:,0]%1*512).astype(int),0,511)]
    return P,acc(A['NORMAL']),c,acc(p['indices']).reshape(-1,3)
L=[('rock1','rock_moss_set_01','medium.001',('h',1.35),400),('rock2','rock_moss_set_02','moss rock 14.001',('w',1.05),400),('rock3','namaqualand_boulder_02','boulder_02_5m',('w',1.15),400),('rockmoss','rock_moss_set_01','mesh1-geometry.003',('w',1.15),400),('rocksnow','rock_moss_set_02','moss rock 12',('w',1.1),400)]
O=[];buf=b''
for k,n,m,(ax,s),t in L:
    P,N,c,I=load(n,m);lo,hi=P.min(0),P.max(0);sz=hi-lo;f=s/(sz[1] if ax=='h' else max(sz[0],sz[2]));P=(P-[(lo[0]+hi[0])/2,lo[1]+sz[1]*.06,(lo[2]+hi[2])/2])*f
    l=c@np.array([.3,.59,.11]);c=(l[:,None]+(c-l[:,None])*.45)/np.median(l);c=np.clip(1+(c-1)*.9,.35,1.9)*.42;h=P[:,1]/max(P[:,1].max(),.01);c*=(.62+.45*np.clip(h*1.6,0,1))[:,None]
    up=N[:,1]
    if k=='rockmoss': g=np.clip((up-.45)/.3,0,1)[:,None]*np.clip((l/np.median(l)-.55)*1.4,.25,1)[:,None];c=c*(1-g*.85)+np.array([.2,.3,.1])*g*.85*(.7+.5*l[:,None]/np.median(l))
    if k=='rocksnow': g=np.clip((up-.3)/.25,0,1)[:,None];c=c*(1-g)+np.array([.86,.9,.96])*g
    # wrap a clean ball over the scan: one even skin, no holes, the scan's own bumps and light
    V,F=ico(2);cen=np.array([0,P[:,1].max()*.42,0]);D=(P-cen);rl=np.linalg.norm(D,axis=1);U=D/rl[:,None];tr=cKDTree(U);d,ix=tr.query(V,k=24);w=np.exp(-(d/.09)**2)+1e-6;w/=w.sum(1,keepdims=True);r_=np.sort(rl[ix],1)[:,-10:].mean(1);X=cen+V*r_[:,None];X[:,1]=np.maximum(X[:,1],-.08*P[:,1].max())
    n2=(N[ix]*w[...,None]).sum(1);fn=np.zeros_like(X);f=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]);[np.add.at(fn,F[:,q],f) for q in range(3)];fn/=np.linalg.norm(fn,axis=1,keepdims=True)+1e-9;n2=n2*.5+fn;n2/=np.linalg.norm(n2,axis=1,keepdims=True)+1e-9;c2=(c[ix]*w[...,None]).sum(1);P,N,c,I=X,n2,c2,F
    print(k,len(I),'size',np.round(P.max(0)-P.min(0),2));a=np.concatenate([P,N,c],1).astype('<f4');i=I.astype('<u4');O.append(dict(name=k,n=len(a),t=len(i)*3,o=len(buf),i=len(buf)+a.nbytes,want=t));buf+=a.tobytes()+i.tobytes()
open('/tmp/wild.bin','wb').write(buf);json.dump(O,open('/tmp/wild.json','w'))
