"""Fits the rigged heads in public/people to the staff portraits, so the 3D staff wear the faces of the photos.
For each photo: find face landmarks, move the head mesh so its features line up with them, then project the photo onto the mesh.
Usage: python3 build-staff-heads.py <repo> <folder with 01.png...> <face_landmarker.task> <debug dir>     (numpy pillow scipy opencv mediapipe)"""
import sys,json,gzip,hashlib,os
import numpy as np,cv2
from scipy.interpolate import RBFInterpolator
from PIL import Image
import mediapipe as mp
from mediapipe.tasks.python import vision,BaseOptions
REPO,SRC,TASK,DBG=sys.argv[1:5];P=REPO+'/public/people/'
DATA=json.load(open(REPO+'/src/people-data.json'));BUF=gzip.open(P+'people.bin').read()
WOMEN={1,3,5,7,9,11,13};GLASSES={6,9,13};MIC={5,14};CAP={1,2}
TW,TH=640,512
def unpack(m):
    off,n,c,t=m;dt=np.dtype(t);b=np.frombuffer(BUF,np.uint8,n*dt.itemsize,off);z=sum(b[k*n:(k+1)*n].astype(np.int64)<<(8*k) for k in range(dt.itemsize))
    d=np.where(z&1,-((z+1)>>1),z>>1).reshape(c,-1).T;return np.cumsum(d,0).astype(dt)
class Part:
    def __init__(s,g,n):
        m=DATA[g]['parts'][n];s.p=unpack(m['p'])*1e-4;s.n=unpack(m['nr'])/127.;s.uv=unpack(m['uv'])/65535.;s.i=unpack(m['i']).reshape(-1,3)
        s.w=(unpack(m['j']),unpack(m['w'])) if 'j' in m else None;s.l=unpack(m['l']).reshape(-1,3) if 'l' in m else None
def raster(xy,z,tri,W,H,zb=None):
    """Nearest surface per pixel: triangle id and barycentrics."""
    zb=np.full((H,W),-1e9) if zb is None else zb;ti=np.full((H,W),-1);bc=np.zeros((H,W,3))
    for k,t in enumerate(tri):
        a,b,c=xy[t];x0,y0=np.floor(np.minimum(np.minimum(a,b),c)).astype(int);x1,y1=np.ceil(np.maximum(np.maximum(a,b),c)).astype(int)
        x0,y0=max(x0,0),max(y0,0);x1,y1=min(x1,W-1),min(y1,H-1)
        if x1<x0 or y1<y0:continue
        d=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
        if abs(d)<1e-12:continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));u=((X-a[0])*(c[1]-a[1])-(c[0]-a[0])*(Y-a[1]))/d;v=((b[0]-a[0])*(Y-a[1])-(X-a[0])*(b[1]-a[1]))/d;w=1-u-v
        zz=w*z[t[0]]+u*z[t[1]]+v*z[t[2]];m=(u>=-1e-6)&(v>=-1e-6)&(w>=-1e-6)&(zz>zb[y0:y1+1,x0:x1+1])
        zb[y0:y1+1,x0:x1+1][m]=zz[m];ti[y0:y1+1,x0:x1+1][m]=k;bc[y0:y1+1,x0:x1+1][m]=np.stack([w,u,v],-1)[m]
    return ti,bc,zb
def samp(im,x,y):return cv2.remap(im,x.astype(np.float32),y.astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
lm=vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=TASK),min_face_detection_confidence=.2))
def marks(a):
    r=lm.detect(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(a.astype(np.uint8)))).face_landmarks
    assert r,'no face';h,w=a.shape[:2];return np.array([[p.x*w,p.y*h,-p.z*w] for p in r[0]])
OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
INNER={78,191,80,81,82,13,312,311,310,415,308,95,88,178,87,14,317,402,318,324}
EYES=[[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246],[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466]]
BROWS=[[70,63,105,66,107,55,65,52,53,46],[300,293,334,296,336,285,295,282,283,276]]
smooth=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
blur=lambda a,s:cv2.GaussianBlur(a.astype(np.float32),(0,0),s)
def poly(shape,pts,v=1.):m=np.zeros(shape,np.float32);cv2.fillPoly(m,[np.round(pts).astype(np.int32)],v);return m
blob=bytearray();META={'f':{},'m':{},'who':{}}
def put(a):
    o=len(blob);c=a.shape[1] if a.ndim>1 else 1;v=a.reshape(-1,c).astype(np.int64);d=np.diff(v,axis=0,prepend=np.zeros((1,c),np.int64));bits=8*a.dtype.itemsize
    d=((d+2**(bits-1))%2**bits)-2**(bits-1);z=np.where(d>=0,2*d,-2*d-1).T.reshape(-1)
    for k in range(a.dtype.itemsize):blob.extend(((z>>(8*k))&255).astype(np.uint8).tobytes())
    return [o,int(a.size),c,a.dtype.name]
R=768;SC=2600. # pixels per metre in the reference front view
BASE={}
for g in 'fm':
    D=DATA[g];H,E,B=Part(g,'head'),Part(g,'eyes'),Part(g,'brow');ey=D['eye'][1];cy=ey-.02
    xy=lambda p:np.stack([R/2+p[:,0]*SC,R/2-(p[:,1]-cy)*SC],1);img=np.full((R,R,3),200.,np.float32);zb=None
    skin=np.asarray(Image.open(f'{P}skin_{g}1.webp').convert('RGB')).astype(np.float32);br=np.asarray(Image.open(f'{P}brow_{g}.webp').convert('RGBA')).astype(np.float32);eye=np.asarray(Image.open(P+'eye.webp').convert('RGB')).astype(np.float32)
    for part,tex in((H,skin),(E,eye),(B,br)):
        old=zb.copy() if zb is not None else None;ti,bc,zb=raster(xy(part.p),part.p[:,2],part.i,R,R,zb);m=ti>=0;t=part.i[ti.clip(0)];uv=(part.uv[t]*bc[...,None]).sum(2);c=samp(tex,uv[...,0]*tex.shape[1]-.5,(1-uv[...,1])*tex.shape[0]-.5)
        n=(part.n[t]*bc[...,None]).sum(2);sh=np.clip(.55+.45*n[...,2:3],.3,1)
        if part is B:al=c[...,3:]/255*m[...,None];img=img*(1-al)+np.array([35,25,20.])*al;zb=old
        else:img=np.where(m[...,None],c[...,:3]*sh,img)
        if part is H:hz=np.where(m,(part.p[t]*bc[...,None]).sum(2)[...,2],np.nan)
    L=marks(img);dbg=img.copy()
    for q in L:cv2.circle(dbg,(int(q[0]),int(q[1])),2,(0,200,0),-1)
    Image.fromarray(dbg.astype(np.uint8)).save(f'{DBG}/ref_{g}.jpg')
    # custom UV: an unwrapped cylinder around the skull; the face gets most of the width
    ax,az=0.,D['ear'][2]+.02;a=np.arctan2(H.p[:,0]-ax,H.p[:,2]-az)/np.pi;warp=lambda a:np.sign(a)*(1-(1-np.abs(a))**1.9);yl,yh=H.p[:,1].min(),H.p[:,1].max();u=.5+.5*warp(a);v=np.interp(H.p[:,1],[yl,ey-.135,ey+.07,yh],[0,.13,.86,1])
    vm=list(range(len(H.p)));us=list(u);dup={}
    def fix(tri):
        out=tri.astype(np.int64).copy()
        for r in out:
            if u[r].max()-u[r].min()>.5:
                for k in range(3):
                    if u[r[k]]<.5:
                        if r[k] not in dup:dup[r[k]]=len(vm);vm.append(int(r[k]));us.append(u[r[k]]+1)
                        r[k]=dup[r[k]]
        return out
    I=fix(H.i);Lo=fix(H.l);vm=np.array(vm);UVN=np.stack([np.array(us),v[vm]],1)
    META[g]=dict(m=put(vm.astype(np.uint16)),uv=put(np.round(UVN/2*65535).astype(np.uint16)),i=put(I.reshape(-1).astype(np.uint16)),l=put(Lo.reshape(-1).astype(np.uint16)))
    BASE[g]=dict(H=H,E=E,L=L,cy=cy,ey=ey,ex=D['eye'][0],vm=vm,UVN=UVN,I=I,skin=skin,hz=hz,D=D)
def fit(n):
    g='f' if n in WOMEN else 'm';b=BASE[g];H=b['H'];im=np.asarray(Image.open(f'{SRC}/{n:02d}.png').convert('RGB'));f=np.asarray(Image.open(f'{REPO}/public/staff/{n}-face.webp').convert('RGB'))
    m0=marks(f) # rough place from the face crop, then exact marks on an enlarged crop of the original
    res=cv2.matchTemplate(im,cv2.resize(f,(210,210),interpolation=cv2.INTER_AREA),cv2.TM_CCOEFF_NORMED);_,_,_,(x,y)=cv2.minMaxLoc(res);x0,y0=max(x-25,0),max(y-20,0);K=4
    ph=cv2.resize(im[y0:y0+260,x0:x0+260],None,fx=K,fy=K,interpolation=cv2.INTER_LANCZOS4);L=marks(ph);hh,ww=ph.shape[:2];ph=ph.astype(np.float32)
    # photo -> model frame: eyes land exactly on the model's eyes
    R3=np.stack([(b['L'][:,0]-R/2)/SC,b['cy']-(b['L'][:,1]-R/2)/SC,b['L'][:,2]/SC],1)
    ec=lambda q:np.array([q[e].mean(0) for e in EYES]);ep,er=ec(L),ec(R3);d=ep[1,:2]-ep[0,:2];th=np.arctan2(d[1],d[0]);s=np.linalg.norm(er[1,:2]-er[0,:2])/np.linalg.norm(d);c,sn=np.cos(-th),np.sin(-th);mid=ep.mean(0);midr=er.mean(0)
    def to3(q):q=q-mid[:q.shape[1]];X=c*q[:,0]-sn*q[:,1];Y=sn*q[:,0]+c*q[:,1];o=[midr[0]+X*s,midr[1]-Y*s];return np.stack(o+([midr[2]+q[:,2]*s] if q.shape[1]>2 else []),1)
    def to2(p):X=(p[...,0]-midr[0])/s;Y=-(p[...,1]-midr[1])/s;return np.stack([mid[0]+c*X+sn*Y,mid[1]-sn*X+c*Y],-1)
    T=to3(L);keep=np.array([k for k in range(468) if k not in INNER]);de=T[keep]-R3[keep]
    de[:,2]=np.clip((de[:,2]-np.median(de[:,2]))*.5,-.006,.006);de[:,:2]=np.clip(de[:,:2],-.022,.022)
    # surface depth of every reference mark, so the field is evaluated on the mesh itself
    px=np.clip(np.round(b['L'][keep,:2]).astype(int),0,R-1);z=b['hz'][px[:,1],px[:,0]];ok=~np.isnan(z);src=np.c_[R3[keep][:,:2],z][ok];field=RBFInterpolator(src,de[ok],kernel='thin_plate_spline',smoothing=2e-6,neighbors=60)
    front=smooth(.0,.05,H.p[:,2]-(b['D']['joints']['head'][2]+.0));top=1-smooth(b['ey']+.035,b['ey']+.075,H.p[:,1]);low=smooth(b['D']['joints']['head'][1]-.075,b['D']['joints']['head'][1]-.02,H.p[:,1]);mask=front*top*low
    full=np.zeros_like(H.p);near=mask>0;full[near]=np.clip(field(H.p[near]),-.024,.024);dl=full*mask[:,None];new=H.p+dl
    # ---- clean the photo: glasses, headset arm, hair and cap over the forehead ----
    lab=cv2.cvtColor((ph/255).astype(np.float32),cv2.COLOR_RGB2LAB);cheek=[50,280,205,425,117,346];sk=np.median(np.concatenate([lab[int(L[k,1])-12:int(L[k,1])+12,int(L[k,0])-12:int(L[k,0])+12].reshape(-1,3) for k in cheek]),0)
    sh=ph.shape[:2];Yg,Xg=np.mgrid[0:sh[0],0:sh[1]];iod=np.linalg.norm(d);oval=poly(sh,L[OVAL,:2]);bad=np.zeros(sh,np.float32)
    feat=sum(poly(sh,L[e,:2]) for e in EYES)+sum(poly(sh,L[e,:2]) for e in BROWS);feat=cv2.dilate(np.minimum(feat,1),np.ones((int(iod*.05),)*2))
    clean=ph.copy()
    if n in GLASSES:
        g0=lab[...,0];k=int(iod*.13)|1;hat=cv2.morphologyEx(g0,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)))-g0;hat2=g0-cv2.morphologyEx(g0,cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k)))
        zone=np.zeros(sh,np.float32)
        for q in ep:zone=np.maximum(zone,((np.abs(Xg-q[0])<iod*.52)&(np.abs(Yg-q[1])<iod*.42)).astype(np.float32))
        eyeonly=cv2.dilate(sum(poly(sh,L[e,:2]) for e in EYES),np.ones((int(iod*.07),)*2));brow=cv2.dilate(sum(poly(sh,L[e,:2]) for e in BROWS),np.ones((int(iod*.03),)*2))
        gm=((hat>4)|(hat2>7))*zone*(1-eyeonly.clip(0,1))*(1-brow.clip(0,1));gm=cv2.dilate(cv2.morphologyEx(gm.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2))),np.ones((5,5)));clean=cv2.inpaint(clean.astype(np.uint8),gm,9,cv2.INPAINT_TELEA).astype(np.float32)
    lab=cv2.cvtColor((blur(clean,2)/255).astype(np.float32),cv2.COLOR_RGB2LAB);far=np.sqrt((((lab-sk)*[.7,1.3,1.3])**2).sum(2));dark=sk[0]-lab[...,0]
    browtop=L[[70,63,105,66,107,336,296,334,293,300],1].min();bad=np.maximum(bad,((dark>17)&(Yg<browtop-iod*.04)).astype(np.float32))
    if n==5:browtop=L[EYES[0]+EYES[1],1].min()+iod*.01;bad=np.maximum(bad,((dark>12)&(Yg<browtop-iod*.06)).astype(np.float32)) # brows are under the fringe
    side=((np.abs((Xg-mid[0])*c+(Yg-mid[1])*-sn)>iod*.72)&(dark>24)).astype(np.float32);bad=np.maximum(bad,side)
    if n in MIC:jaw=((far>24)&(Yg>L[2,1])&(np.hypot(Xg-L[[13,14],0].mean(),(Yg-L[[13,14],1].mean())*1.3)>iod*.52)).astype(np.float32);bad=np.maximum(bad,jaw)
    if n in CAP:bad=np.maximum(bad,(Yg<browtop-iod*.10).astype(np.float32))
    bad=cv2.dilate(bad,np.ones((int(iod*.11),)*2))
    # ---- texture ----
    tu,tv=b['UVN'][:,0]*TW-.5,(1-b['UVN'][:,1])*TH-.5;vm=b['vm'];ti,bc,_=raster(np.stack([tu,tv],1),np.hypot(H.p[vm][:,0],H.p[vm][:,2]-b['D']['ear'][2]-.02),b['I'],TW,TH);hit=ti>=0;t=vm[b['I'][ti.clip(0)]];pos=(new[t]*bc[...,None]).sum(2);nr=(H.n[t]*bc[...,None]).sum(2);nz=nr[...,2]/np.maximum(np.linalg.norm(nr,axis=-1),1e-6)
    ouv=(H.uv[t]*bc[...,None]).sum(2);sw=b['skin'];bs=samp(sw,ouv[...,0]*sw.shape[1]-.5,(1-ouv[...,1])*sw.shape[0]-.5);q=to2(pos);inside=(1-cv2.dilate(1-oval,np.ones((int(iod*.10),)*2)))*(1-bad)
    w=samp(blur(inside,iod*.09),q[...,0],q[...,1])*smooth(.12,.42,nz)*hit;w=smooth(.4,.98,w)
    pj=samp(clean,q[...,0],q[...,1])
    if bad[int(L[:,1].min()):].any(): # borrow the clean half of the face
        qm=to2(pos*np.array([-1,1,1])+np.array([2*midr[0],0,0]));wm=samp(blur(inside,iod*.09),qm[...,0],qm[...,1])*smooth(.12,.42,nz)*hit;wm=smooth(.4,.98,wm)*(1-w);pm=samp(clean,qm[...,0],qm[...,1]);tot=np.maximum(w+wm,1e-4);pj=(pj*w[...,None]+pm*wm[...,None])/tot[...,None];w=np.clip(w+wm,0,1)
    if True: # everywhere else: the model's own skin detail with the photo's colour carried over smoothly
        lin=w[...,None];featT=samp(cv2.dilate(np.maximum(feat,poly(sh,L[[61,40,37,0,267,270,291,321,314,17,84,91],:2])),np.ones((25,25))),q[...,0],q[...,1]);ws=w*(1-featT.clip(0,1));lp=cv2.cvtColor((blur(pj,3)/255).clip(0,1),cv2.COLOR_RGB2LAB);ws=ws*(np.sqrt((((lp-sk)*[.8,1.2,1.2])**2).sum(2))<15);num=0;den=1e-6
        tone=(pj*ws[...,None]).sum((0,1))/ws.sum();
        lown=blur(pj*ws[...,None],38)+tone*.03;lowd=blur(ws,38)[...,None]+.03;pj=np.clip(pj*np.clip(tone/(lown/lowd),.8,1.3)**.8,0,255)
        for sg,k in((10,1.),(35,.05),(110,.002)):num=num+k*blur(pj*ws[...,None],sg);den=den+k*blur(ws,sg)[...,None]
        ext=num/den;top_=smooth(b['ey']+.035,b['ey']+.06,pos[...,1])[...,None];ext=ext*(1-.6*top_)+tone*.6*top_;hb=hit.astype(np.float32);bl=blur(bs*hb[...,None],14)/np.maximum(blur(hb,14),1e-3)[...,None];fill=np.clip(ext*np.clip(bs/np.maximum(bl,1),.75,1.2),0,255)
        sc_=bl.mean(2)/np.median(bl[hit].mean(1));fill=fill*(1-top_+top_*np.clip(sc_*1.15,.4,1)[...,None]);out=pj*lin+fill*(1-lin)
    m8=(~hit).astype(np.uint8);out=cv2.inpaint(out.clip(0,255).astype(np.uint8),m8,3,cv2.INPAINT_TELEA) if m8.any() else out.astype(np.uint8)
    Image.fromarray(out).save(f'{REPO}/public/people/face_{n}.webp',quality=80,method=6)
    # hands take the photo's skin tone through the material colour
    hm=np.median(sw[(sw.sum(2)>330)],0);col=np.clip((tone/255)**2.2/(hm/255)**2.2,.3,1.6);hl=np.clip(col/max(col.max(),1.),0,1)**(1/2.2)
    di=np.round(dl*1e4).astype(np.int16);nzr=np.flatnonzero(np.abs(di).any(1));META['who'][n]=dict(g=g,at=put(nzr.astype(np.uint16)),d=put(di[nzr]),tone='#%02x%02x%02x'%tuple(np.round(hl*255).astype(int)),**({'brow':1} if n==5 else {}))
    prev=np.full((420,420,3),190.,np.float32);sc=1450;pp=np.stack([210+new[:,0]*sc,190-(new[:,1]-b['cy'])*sc],1)[vm];zz=new[vm,2];ti,bc,zb=raster(pp,zz,b['I'],420,420);tt=b['I'][ti.clip(0)];uu=(b['UVN'][tt]*bc[...,None]).sum(2);cc=samp(out.astype(np.float32),(uu[...,0]%1)*TW-.5,(1-uu[...,1])*TH-.5);prev=np.where((ti>=0)[...,None],cc,prev)
    E=b['E'];e2=np.stack([210+E.p[:,0]*sc,190-(E.p[:,1]-b['cy'])*sc],1);ti,bc,_=raster(e2,E.p[:,2],E.i,420,420,zb);tt=E.i[ti.clip(0)];uu=(E.uv[tt]*bc[...,None]).sum(2);et=np.asarray(Image.open(P+'eye.webp').convert('RGB')).astype(np.float32);cc=samp(et,uu[...,0]*256,(1-uu[...,1])*256);prev=np.where((ti>=0)[...,None],cc,prev)
    ref=cv2.resize(ph,(420,420),interpolation=cv2.INTER_AREA);print(n,g,'max move mm',round(float(np.abs(dl).max()*1000),1),META['who'][n]['tone'],flush=True)
    return np.vstack([ref,prev,cv2.resize(out,(420,336)).astype(np.float32)]).clip(0,255).astype(np.uint8)
from concurrent.futures import ThreadPoolExecutor
ids=[int(x) for x in sys.argv[5].split(',')] if len(sys.argv)>5 else list(range(1,15));cols=[fit(n) for n in ids]
Image.fromarray(np.hstack(cols)).save(DBG+'/faces.jpg',quality=88)
raw=bytes(blob);open(P+'staff.bin','wb').write(gzip.compress(raw,9,mtime=0));META['v']=hashlib.sha1(raw+b''.join(open(f'{P}face_{n}.webp','rb').read() for n in ids)).hexdigest()[:8];json.dump(META,open(REPO+'/src/staff-heads.json','w'),separators=(',',':'))
