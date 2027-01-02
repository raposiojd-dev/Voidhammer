import json,struct,io,numpy as np
from PIL import Image,ImageDraw
def glb(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];J=json.loads(b[20:20+n]);B=b[28+n:]
    def acc(i):
        a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];t,k={5123:('<u2',1),5125:('<u4',1),5126:('<f4',1)}[a['componentType']][0],{'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);return np.frombuffer(B,t,a['count']*k,o).reshape(-1,k)
    p=J['meshes'][0]['primitives'][0];A=p['attributes'];m=J['materials'][p.get('material',0)];pb=m['pbrMetallicRoughness'];im=lambda r:Image.open(io.BytesIO((lambda v:B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])(J['bufferViews'][J['images'][J['textures'][r['index']]['source']]['bufferView']]))).convert('RGB')
    return acc(A['POSITION']).astype(float),acc(A['NORMAL']).astype(float),acc(A['TEXCOORD_0']).astype(float),acc(p['indices']).reshape(-1,3).astype(int),im(pb['baseColorTexture']),(im(pb['metallicRoughnessTexture']) if 'metallicRoughnessTexture' in pb else None)
if __name__=='__main__':
    P,N,T,I,im,mr=glb('/home/claude/mhdl/mint/medieval-knight-armor.glb');print(P.min(0),P.max(0),im.size)
    W=Image.new('RGB',(1500,1500),(30,30,40));d=ImageDraw.Draw(W);o=np.argsort(P[I].mean(1)[:,2])
    for ox,ax,sg in((400,0,1),(1100,2,-1)):
        o=np.argsort(P[I].mean(1)[:,2 if ax==0 else 0])
        for t in o:
            q=P[I[t]];n=np.cross(q[1]-q[0],q[2]-q[0]);n/=np.linalg.norm(n)+1e-9;s=n[2] if ax==0 else n[0]
            if s<=0: continue
            d.polygon([(ox+v[ax]*sg*720,750-v[1]*720) for v in q],fill=tuple(int(40+190*s) for _ in '123'))
        for k in range(-10,11): d.line([(ox-360,750-k*72),(ox+360,750-k*72)],fill=(200,90,60));d.text((ox-360,750-k*72),'%.1f'%(k/10),fill=(255,255,0))
        for k in range(-4,5): d.line([(ox+k*72,20),(ox+k*72,1480)],fill=(60,120,90))
    W.save('/tmp/suit.jpg')
