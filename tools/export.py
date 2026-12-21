"""Read only the labeled Water Street meshes. Generate self-contained glTF skins in Y-up space, no external images."""
import bpy, numpy as np, json,struct
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'public/cast'
out.mkdir(parents=True,exist_ok=True)
cast=[]
for rig in [o for o in bpy.context.scene.objects if o.type=='ARMATURE']:
    name=rig.name.split()[0]
    if name not in ['Dominic','Brandon','Cameron','Brody','Vince','Grant']:continue
    ob=rig.children[0];me=ob.data
    def read(data,field,k,ty='f'):
        buf=np.empty((len(data),k),ty);data.foreach_get(field,buf.ravel());return buf
    def flip(a):return a[..., [0,2,1]]*np.array([1,1,-1],'f')
    p=flip(read(me.vertices,'co',3));tri=read(me.loop_triangles,'vertices',3,'i')
    c=read(me.color_attributes.active_color.data,'color',4)[:,:3]
    # Cluster within spatial cells, averaging weights separately from positions. Hair gets a tighter cell.
    head=p[:,1]>1.47
    grid=np.where(head,.00285,np.where(p[:,1]>.8,.0094,.014))
    key=np.column_stack([np.rint(p/grid[:,None]),head]).astype('i')
    _,idx,rev=np.unique(key,axis=0,return_index=True,return_inverse=True);rev=rev.ravel()
    faces=rev[tri];faces=faces[(faces[:,0]!=faces[:,1])&(faces[:,0]!=faces[:,2])&(faces[:,1]!=faces[:,2])]
    count=np.bincount(rev)
    def avg(x):return np.column_stack([np.bincount(rev,weights=u)/count for u in x.T]).astype('f')
    pp=avg(p);cc=avg(c)
    # Preserve edge-on thin hair by keeping the source normals where possible.
    nn=avg(flip(read(me.vertices,'normal',3)));nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-7)
    nn[np.linalg.norm(nn,axis=1)<.5]=[0,1,0]
    bones=[rig.data.bones[g.name]for g in ob.vertex_groups]
    wt=np.zeros((len(pp),len(bones)),'f')
    for k,v in enumerate(me.vertices):
        for g in v.groups:wt[rev[k],g.group]+=g.weight
    j=np.argsort(-wt,axis=1)[:,:4];w=np.take_along_axis(wt,j,1);w[:,0]+=.00001
    w/=w.sum(1,keepdims=True)
    w=np.rint(w*255).astype('i');w[:,0]+=255-w.sum(1)
    nodes=[];mat=[];roots=[]
    for b in bones:
        pv=flip(np.array(b.head_local));t=pv.copy()
        if b.parent:t-=flip(np.array(b.parent.head_local))
        else:roots.append(len(nodes))
        node=dict(name=b.name,translation=t.tolist())
        children=[bones.index(z)for z in b.children]
        if children:node['children']=children
        nodes.append(node);m=np.eye(4);m[3,:3]=-pv;mat.append(m.flatten())
    data=bytearray();acc=[];views=[]
    def put(a,dt,typ,k,bounds=False,norm=False):
        a=np.asarray(a,dtype=dt);pos=len(data);data.extend(a.tobytes());data.extend(bytes(-len(data)%4))
        views.append(dict(buffer=0,byteOffset=pos,byteLength=a.nbytes))
        rec=dict(bufferView=len(views)-1,componentType=k,count=len(a),type=typ)
        if norm:rec['normalized']=True
        if bounds:rec.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        acc.append(rec);return len(acc)-1
    attr=dict(POSITION=put(pp,'f','VEC3',5126,True),NORMAL=put(nn,'f','VEC3',5126),COLOR_0=put(np.c_[np.clip(cc*255,0,255).round(),np.full(len(pp),255)],'B','VEC4',5121,norm=True),JOINTS_0=put(j,'B','VEC4',5121),WEIGHTS_0=put(w,'B','VEC4',5121,norm=True))
    facesid=put(faces.ravel(),'H' if len(pp)<65536 else 'I','SCALAR',5123 if len(pp)<65536 else 5125)
    skin=dict(joints=list(range(len(nodes))),inverseBindMatrices=put(mat,'f','MAT4',5126))
    nodes.append(dict(name=name,skin=0,mesh=0))
    gl=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=roots+[len(nodes)-1])],nodes=nodes,accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(data))],skins=[skin],meshes=[dict(primitives=[dict(attributes=attr,indices=facesid,material=0)])],materials=[dict(doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.83))])
    enc=json.dumps(gl,separators=(',',':')).encode();enc+=b' '*(-len(enc)%4)
    (out/(name+'.glb')).write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(enc)+len(data),len(enc),b'JSON')+enc+struct.pack('<I4s',len(data),b'BIN\0')+data)
    cast.append(dict(id=name,source=ob.get('Original character','Water Street.blend'),model='/cast/'+name+'.glb',height=float(pp[:,1].max()),scale=1,forward='+Z',rig=[b.name for b in bones],triangles=len(faces),slots={'head':'head','face':'head','neck':'neck01','back':'chest','waist':'pelvis','hands':['handL','handR']},motions='procedural: idle, wave, jog, sit, cheer, blush, event actions, freeze, sleep, wedding'))
    print(name,len(pp),len(faces),flush=True)
assert len(cast)==6
(out/'manifest.json').write_text(json.dumps(cast,indent=2))
