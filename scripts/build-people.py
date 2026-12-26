"""Builds the realistic staff figures (public/people/*) from the MakeHuman 1.1.1 asset set.
Characters exported from MakeHuman data are CC0 1.0 (MakeHuman "output exception"; assets re-released CC0 in 2020).
Usage: python3 -I scripts/build-people.py <makehuman data dir> <output dir>      (needs numpy, pillow, meshoptimizer; PYLIB=<dir> adds a package folder)
"""
import sys,json,os
if os.environ.get('PYLIB'):sys.path.append(os.environ['PYLIB'])
import numpy as np,meshoptimizer
from PIL import Image
D,OUT=sys.argv[1].rstrip('/')+'/',sys.argv[2].rstrip('/')+'/'
os.makedirs(OUT,exist_ok=True)
T=np.load(D+'targets.npz');BASE=np.load(D+'3dobjs/base.npz')
SK=json.load(open(D+'rigs/default.mhskel'));WJ=json.load(open(D+'rigs/default_weights.mhw'))['weights']
NV=len(BASE['coord'])
# ---- runtime bones: axis aligned, identity at rest, arms hanging ----
BONES=['hips','chest','head','sh0','el0','hand0','sh1','el1','hand1','hp0','kn0','hp1','kn1']   # 0 = -x side, 1 = +x side
def runtime_bone(n):
    side='1' if n.endswith('.L') else '0'
    if n.startswith(('upperarm',)):return 'sh'+side
    if n.startswith('lowerarm'):return 'el'+side
    if n.startswith(('wrist','finger','metacarpal')):return 'hand'+side
    if n.startswith(('upperleg',)):return 'hp'+side
    if n.startswith(('lowerleg','foot','toe')):return 'kn'+side
    if n.startswith(('root','pelvis','spine05')):return 'hips'
    if n.startswith(('spine','clavicle','shoulder','breast','neck01')):return 'chest'
    return 'head'
MHB=list(SK['bones']);BI={b:i for i,b in enumerate(MHB)}
W=np.zeros((NV,len(MHB)),np.float32)
for b,l in WJ.items():
    a=np.array(l).reshape(-1,2);W[a[:,0].astype(int),BI[b]]=a[:,1]
W/=np.maximum(W.sum(1,keepdims=True),1e-6)
MERGE=np.zeros((len(MHB),len(BONES)),np.float32)
for b in MHB:MERGE[BI[b],BONES.index(runtime_bone(b))]=1
MERGE[BI['spine04']]=0;MERGE[BI['spine04'],[0,1]]=.5
MERGE[BI['neck02']]=0;MERGE[BI['neck02'],[1,2]]=.5
def tgt(c,name,v):
    if v:c[T[f'targets/{name}.index'].astype(int)]+=T[f'targets/{name}.vector'].astype(np.float32)*1e-3*v
def both(c,name,v):
    for s in 'lr':tgt(c,name.replace('?',s),v)
def shape(f,face):
    c=BASE['coord'].copy();g='female' if f else 'male'
    asian=.6 if f else .55
    tgt(c,f'macrodetails/asian-{g}-young',asian);tgt(c,f'macrodetails/caucasian-{g}-young',1-asian)
    tgt(c,f'macrodetails/universal-{g}-young-averagemuscle-averageweight',.55 if f else .75)
    tgt(c,f'macrodetails/universal-{g}-young-averagemuscle-minweight',.45 if f else 0)
    if not f:tgt(c,'macrodetails/universal-male-young-maxmuscle-averageweight',.25)
    p=f'macrodetails/proportions/{g}-young-averagemuscle-averageweight-idealproportions'
    if f'targets/{p}.index' in T.files:tgt(c,p,.8)
    if not f:tgt(c,'torso/torso-scale-horiz-decr',.45);tgt(c,'head/head-scale-vert-incr',.1);tgt(c,'head/head-scale-horiz-incr',.1)
    else:tgt(c,'torso/torso-scale-horiz-decr',.25)
    for k,v in face.items():(both if '?' in k else tgt)(c,k,v)
    return c
E='expression/units/asian/'
SMILE={'expression/units/caucasian/mouth-corner-puller':.5,'mouth/mouth-angles-up':.25,'mouth/mouth-trans-backward':.35}
COMMON_F={'eyes/?-eye-scale-incr':.45,'eyes/?-eye-height2-incr':.35,'nose/nose-scale-horiz-decr':.5,'nose/nose-volume-decr':.35,'nose/nose-width3-decr':.4,'nose/nose-point-width-decr':.3,'mouth/mouth-scale-horiz-decr':.2,'eyes/?-eye-corner2-up':.2,'chin/chin-width-decr':.3,'head/head-oval':.35,'mouth/mouth-upperlip-volume-incr':.3,'mouth/mouth-lowerlip-volume-incr':.25,'chin/chin-jaw-drop-decr':.2}
COMMON_M={'eyes/?-eye-scale-incr':.05,'eyes/?-eye-height2-incr':.2,'nose/nose-scale-horiz-decr':.55,'nose/nose-width3-decr':.5,'nose/nose-point-width-decr':.3,'chin/chin-prominent-incr':.35,'chin/chin-bones-incr':.4,'chin/chin-width-incr':.2,'mouth/mouth-upperlip-volume-decr':.5,'mouth/mouth-lowerlip-volume-decr':.4,'mouth/mouth-scale-horiz-incr':.15,'neck/neck-scale-horiz-incr':.2}
FACES={True:[{}, {'head/head-round':.45,'cheek/?-cheek-volume-incr':.4},{'head/head-invertedtriangular':.45,'cheek/?-cheek-bones-incr':.5,'nose/nose-scale-vert-incr':.2},
  {'nose/nose-width3-incr':.35,'mouth/mouth-scale-horiz-incr':.35,'eyes/?-eye-corner1-up':.4},{'head/head-diamond':.4,'nose/nose-greek-incr':.3,'eyes/?-eye-eyefold-up':.3,'mouth/mouth-scale-horiz-decr':.25}],
 False:[{}, {'head/head-square':.5,'chin/chin-width-incr':.35,'nose/nose-scale-vert-incr':.2},{'head/head-oval':.5,'nose/nose-greek-incr':.35,'cheek/?-cheek-bones-incr':.4},
  {'head/head-round':.45,'cheek/?-cheek-volume-incr':.35,'nose/nose-width3-incr':.35},{'head/head-rectangular':.4,'chin/chin-height-incr':.3,'mouth/mouth-scale-horiz-incr':.3,'eyes/?-eye-corner1-up':.3}]}
def joint(c,n):return c[SK['joints'][n]].mean(0)
def rot_to(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);k=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);return np.eye(3)+k+k@k/(1+a@b)
def axis_rot(ax,t):
    ax=ax/np.linalg.norm(ax);k=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(t)*k+(1-np.cos(t))*k@k
def rest_matrices(c):
    """MakeHuman A-pose -> arms hanging, fingers relaxed. Returns per-bone 4x4 and posed joint positions."""
    head={b:joint(c,SK['bones'][b]['head']) for b in MHB};tail={b:joint(c,SK['bones'][b]['tail']) for b in MHB}
    L={b:np.eye(3) for b in MHB}
    for s,x in(('.L',1),('.R',-1)):
        S,El,Wr=head['upperarm01'+s],head['lowerarm01'+s],head['wrist'+s]
        Rc=axis_rot(np.array([0,0,1.]),-x*.10);Rs=axis_rot(np.array([0,0,1.]),-x*.20);L['clavicle'+s]=Rc;L['shoulder01'+s]=Rs;Rp=Rc@Rs
        up=np.array([x*.13,-1,0.]);R1=rot_to(El-S,up);L['upperarm01'+s]=Rp.T@R1
        fd=np.array([x*.05,-1,.10]);R2=rot_to(R1@(Wr-El),fd)@R1;L['lowerarm01'+s]=R1.T@R2
        hd=np.array([x*.02,-1,.06]);R3=rot_to(R2@(head['finger3-1'+s]-Wr),hd)@R2;L['wrist'+s]=R2.T@R3
        side=head['finger2-1'+s]-head['finger5-1'+s];side/=np.linalg.norm(side)
        for k in range(2,6):
            for j,a in((1,.22+.05*k),(2,.38),(3,.25)):L[f'finger{k}-{j}{s}']=axis_rot(side,a*x)
        Hp,Kn,An=head['upperleg01'+s],head['lowerleg01'+s],head['foot'+s]
        A=rot_to(Kn-Hp,np.array([x*.035,-1,.015]));B=rot_to(A@(An-Kn),np.array([x*.02,-1,-.05]))@A
        L['upperleg01'+s]=A;L['lowerleg01'+s]=A.T@B;L['foot'+s]=B.T
    G={};P={}
    def solve(b):
        if b in G:return
        p=SK['bones'][b]['parent']
        if p:solve(p);R=G[p][:3,:3]@L[b];h=(G[p]@np.r_[head[b],1])[:3]
        else:R=L[b];h=head[b]
        m=np.eye(4);m[:3,:3]=R;m[:3,3]=h-R@head[b];G[b]=m;P[b]=h
    for b in MHB:solve(b)
    return np.stack([G[b] for b in MHB]),P
def skin(v,w,G):
    M=np.einsum('vb,bij->vij',w,G);return np.einsum('vij,vj->vi',M[:,:3,:3],v)+M[:,:3,3]
def mhclo(path):
    o=dict(ref=[],w=[],off=[],dele=np.zeros(NV,bool),scale={});mode=''
    for ln in open(path,encoding='utf8',errors='ignore'):
        t=ln.split()
        if not t or t[0][0]=='#':continue
        if t[0] in('x_scale','y_scale','z_scale'):o['scale'][t[0][0]]=(int(t[1]),int(t[2]),float(t[3]));continue
        if t[0]=='verts':mode='v';continue
        if t[0]=='delete_verts':mode='d';continue
        if not t[0].isdigit():continue
        if mode=='v':
            if len(t)==1:o['ref'].append([int(t[0])]*3);o['w'].append([1,0,0]);o['off'].append([0,0,0])
            else:o['ref'].append([int(x) for x in t[:3]]);o['w'].append([float(x) for x in t[3:6]]);o['off'].append([float(x) for x in t[6:9]] if len(t)>8 else [0,0,0])
        elif mode=='d':
            i=0
            while i<len(t):
                if not t[i].isdigit():i+=1;continue
                a=int(t[i])
                if i+2<len(t) and t[i+1]=='-':o['dele'][a:int(t[i+2])+1]=True;i+=3
                else:o['dele'][a]=True;i+=1
    for k in('ref','w','off'):o[k]=np.array(o[k])
    return o
class Part:
    def __init__(s,folder,name):
        s.c=mhclo(f'{D}{folder}/{name}/{name}.mhclo');s.o=np.load(f'{D}{folder}/{name}/{name}.npz')
    def fit(s,c):
        sc=np.ones(3)
        for i,a in enumerate('xyz'):
            if a in s.c['scale']:p,q,d=s.c['scale'][a];sc[i]=abs(c[p,i]-c[q,i])/d
        return (c[s.c['ref']]*s.c['w'][...,None]).sum(1)+s.c['off']*sc
    def weights(s):
        w=(W[s.c['ref']]*s.c['w'][...,None]).sum(1);w=np.maximum(w,0);return w/np.maximum(w.sum(1,keepdims=True),1e-6)
def normals(v,q):
    n=np.zeros_like(v);fn=np.cross(v[q[:,2]]-v[q[:,0]],v[q[:,3]]-v[q[:,1]]);
    for k in range(4):np.add.at(n,q[:,k],fn)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def tri(q,uvq):
    a=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);b=np.concatenate([uvq[:,[0,1,2]],uvq[:,[0,2,3]]])
    ok=(a[:,0]!=a[:,1])&(a[:,1]!=a[:,2])&(a[:,0]!=a[:,2]);return a[ok],b[ok]
blob=bytearray();META={}
def put(a):
    """Delta along the rows, zigzag, then split into byte planes: gzip packs this far better than raw arrays."""
    o=len(blob);c=a.shape[1] if a.ndim>1 else 1;v=a.reshape(-1,c).astype(np.int64);d=np.diff(v,axis=0,prepend=np.zeros((1,c),np.int64));bits=8*a.dtype.itemsize
    d=((d+2**(bits-1))%2**bits)-2**(bits-1);z=np.where(d>=0,2*d,-2*d-1).T.reshape(-1)
    for k in range(a.dtype.itemsize):blob.extend(((z>>(8*k))&255).astype(np.uint8).tobytes())
    return [o,int(a.size),c,a.dtype.name]
def emit(pos,nor,uv,w13,q,uvq,extra=(),keep=1.,far=0.):
    """Split vertices on UV seams, quantise and store. extra: list of position deltas (morphs)."""
    t,tu=tri(q,uvq);key=t.reshape(-1).astype(np.int64)*(len(uv)+1)+tu.reshape(-1);u,inv=np.unique(key,return_inverse=True)
    inv=inv.reshape(-1)
    if keep<1: # drop triangles where the surface is flat; vertices keep their place, so seams and weights stay exact
        pp=np.ascontiguousarray(pos[u//(len(uv)+1)],np.float32);dst=np.zeros(len(inv),np.uint32);k=meshoptimizer.simplify(dst,np.ascontiguousarray(inv,np.uint32),pp,target_index_count=int(len(inv)*keep)//3*3,target_error=.004,options=meshoptimizer.SIMPLIFY_LOCK_BORDER)
        used,inv=np.unique(dst[:k],return_inverse=True);u=u[used]
    vi=u//(len(uv)+1);ti=u%(len(uv)+1);w=w13[vi];top=np.argsort(-w,axis=1)[:,:4];tw=np.take_along_axis(w,top,1);tw/=tw.sum(1,keepdims=True)
    b=np.round(tw*255).astype(int);b[:,0]+=255-b.sum(1)
    m=dict(n=int(len(u)),p=put(np.round(pos[vi]*1e4).astype(np.int16)),nr=put(np.round(nor[vi]*127).astype(np.int8)),uv=put(np.round(np.clip(uv[ti],0,1)*65535).astype(np.uint16)),
        i=put(inv.reshape(-1).astype(np.uint16)))
    if far: # a second, much lighter triangle list over the same vertices, for people seen from a distance
        idx=np.ascontiguousarray(inv.reshape(-1),np.uint32);dst=np.zeros(len(idx),np.uint32);k=meshoptimizer.simplify(dst,idx,np.ascontiguousarray(pos[vi],np.float32),target_index_count=int(len(idx)*far)//3*3,target_error=.06);m['l']=put(dst[:k].astype(np.uint16))
    if (w13[:,2]<.999).any():m.update(j=put(top.astype(np.uint8)),w=put(b.astype(np.uint8)))
    if len(extra):
        m['d']=[]
        for e in extra:
            d=np.round(e[vi]*1e4).astype(np.int16);nz=np.flatnonzero(np.abs(d).any(1));m['d'].append([put(nz.astype(np.uint16)),put(d[nz])])
    return m
def region_split(part,fn):
    """fn(cx,cy) on the UV island centre -> material name. Returns quad masks."""
    q=part.o['fuvs'].astype(int);n=len(part.o['texco']);p=np.arange(n)
    def find(a):
        while p[a]!=a:p[a]=p[p[a]];a=p[a]
        return a
    for f in q:
        r=find(f[0])
        for k in f[1:]:p[find(k)]=r
    root=np.array([find(a) for a in q[:,0]]);out={}
    for r in np.unique(root):
        uv=part.o['texco'][np.unique(q[root==r])];c=(uv.min(0)+uv.max(0))/2;out.setdefault(fn(*c,uv.max(0)-uv.min(0)),np.zeros(len(q),bool))[root==r]=True
    return out
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'people-parts.py')).read())
