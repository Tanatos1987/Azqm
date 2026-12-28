"""Mannequin and scanner: mesh.py <body3d.json> writes male.mesh and female.mesh (little endian) for modules/azqm-body.
body3d.json comes from the MakeHuman base mesh (CC0): one body in three weights (slim, mid, heavy) with the same triangles.
u32 vertices, u32 indices, f32 lo, f32 hi, 3 x (u32 start, u32 count) for skin, clothes, feet, then u16 indices, u16 height, arm, front (0..1 = 0..65535),
u16 x 3 per vertex slim, mid, heavy (lo..hi)."""
import base64,json,os,struct,sys
import numpy as np
D=json.load(open(sys.argv[1])); OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../modules/azqm-body/android/src/main/assets/body'); u=lambda s:np.frombuffer(base64.b64decode(s),'<u2')
for sex in('male','female'):
    d=D[sex]; n=d['n']; idx=u(d['idx']); assert [g[2] for g in d['groups']]==[0,1,2] and idx.max()<n and all(len(u(d[k]))==n for k in 'yaz') and all(len(u(d[k]))==3*n for k in('slim','mid','heavy'))
    b=struct.pack('<IIff',n,len(idx),d['lo'],d['hi'])+b''.join(struct.pack('<II',g[0],g[1]) for g in d['groups'])+b''.join(u(d[k]).tobytes() for k in('idx','y','a','z','slim','mid','heavy'))
    open(f'{OUT}/{sex}.mesh','wb').write(b)
    r=open(f'{OUT}/{sex}.mesh','rb').read(); a=np.frombuffer(r[40:],'<u2'); assert (a==np.concatenate([u(d[k]) for k in('idx','y','a','z','slim','mid','heavy')])).all(); print(sex,n,'vertices',len(r),'bytes, read back the same')
