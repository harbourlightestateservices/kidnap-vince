"""Blender background task. Read Water Street, save only role-labelled van parts."""
import bpy,numpy as np, json,struct
from pathlib import Path
scene=bpy.context.scene
out=Path(__file__).resolve().parents[1]/'public'/'world'
out.mkdir(exist_ok=True)
bin=bytearray();views=[];acc=[];nodes=[];meshes=[]
def put(x,ty,ct,bounds=False):
    while len(bin)%4:bin.extend(b'\0')
    off=len(bin);bin.extend(x.tobytes())
    views.append(dict(buffer=0,byteOffset=off,byteLength=len(bin)-off))
    a=dict(bufferView=len(views)-1,count=len(x),type=ty,componentType=ct)
    if bounds:a.update(min=x.min(0).tolist(),max=x.max(0).tolist())
    if ct==5121:a['normalized']=True
    acc.append(a)
    return len(acc)-1
def mesh(o):
    m=o.data
    def get(v,k,n,d='f'):
        a=np.empty(len(v)*n,d);v.foreach_get(k,a);return a.reshape(-1,n)
    return (get(m.vertices,'co',3),get(m.vertices,'normal',3),get(m.color_attributes.active_color.data,'color',4),get(m.loop_triangles,'vertices',3,'i'))
def name(n):return next(a for a in scene.objects if a.name.startswith(n))
def part(n,p,norm,col,t,offset=(0,0,0)):
    def xyz(a):return np.ascontiguousarray(a[:,[1,2,0]]*np.array([-1,1,-1],'f'),dtype='f')
    ids,inv=np.unique(t.ravel(),return_inverse=True)
    attr=dict(POSITION=put(xyz(p[ids]),'VEC3',5126,True),NORMAL=put(xyz(norm[ids]),'VEC3',5126),COLOR_0=put(np.clip(col[ids]*255,0,255).round().astype('B'),'VEC4',5121))
    nodes.append(dict(name=n,mesh=len(meshes),translation=list(offset)))
    meshes.append(dict(primitives=[dict(attributes=attr,indices=put(inv.astype('H'),'SCALAR',5123),material=0)]))
    print(n,len(t),p[ids].min(0),p[ids].max(0))
cab=mesh(name('Cab '));p,no,c,t=mesh(name('Cargo van'))
def key(a):return tuple(np.rint(a*10000).astype(int))
match=set(key(a*np.array([1,-1,1])) for a in cab[0])
mask=np.array([key(a) in match for a in p])[t].all(axis=1)
part('Body',p,no,c,t[~mask])
part('Driver',p,no,c,t[mask])
part('Passenger',*cab)
part('Slider',*mesh(name('Side ')))
for j,a in enumerate([o for o in scene.objects if o.name.startswith('Wheel ')]):
    part('Wheel'+str(j),*mesh(a),offset=(-float(a.location.y),.415,-float(a.location.x-name('Cargo van').location.x)))
while len(bin)%4:bin.extend(b'\0')
gl=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=list(range(len(nodes))))],nodes=nodes,meshes=meshes,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(bin))],materials=[dict(doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=.045,roughnessFactor=.74))])
enc=json.dumps(gl,separators=(',',':')).encode()
enc+=b' '*(-len(enc)%4)
(out/'panel-van.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(enc)+len(bin),len(enc),b'JSON')+enc+struct.pack('<I4s',len(bin),b'BIN\0')+bin)
