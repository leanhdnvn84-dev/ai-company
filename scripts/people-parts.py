# Continuation of build-people.py: assembles both figures, garments, hair, cap and apron, then writes people.bin/json and textures.
SCALP={}
HAIR={True:['long01','ponytail01'],False:['short01','short02','short04']}
GARMENT={'work':('male_casualsuit01',lambda x,y,s:'collar' if s[0]<.1 else 'pants' if x>.45 and x<.6 else 'shirt'),
  'skirt':('female_elegantsuit01',lambda x,y,s:'pants' if s[0]>.6 else 'collar' if x>.9 and y<.3 else 'shirt'),
  'suit':('male_elegantsuit01',lambda x,y,s:'pants' if y<.3 and s[0]>.3 else 'jacket' if s[0]>.085 and s[1]>.1 and not(.38<x<.45 and y>.85) else 'trim')}
body=BASE['group']==0
Q=BASE['fvert'].astype(int);UQ=BASE['fuvs'].astype(int);UV=BASE['texco']
body_v=np.zeros(NV,bool);body_v[np.unique(Q[body])]=True
smooth=lambda a,b,x:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
for f in(True,False):
    g='f' if f else 'm';com={**(COMMON_F if f else COMMON_M),**SMILE}
    base=shape(f,com);G,P=rest_matrices(base);shoes=Part('clothes','shoes03' if not f else 'shoes03')
    hip=(P['upperleg01.L']+P['upperleg01.R'])/2;sole=skin(shoes.fit(base),shoes.weights(),G)[:,1].min();S=.92/(hip[1]-sole);O=np.array([0,sole,hip[2]])
    J=lambda n:((P[n]-O)*S)
    sx,sy=abs(J('upperarm01.L')[0]),J('upperarm01.L')[1]
    def slope(v): # lowering the arms leaves the shoulder caps puffed up; ease them down and in
        b=np.exp(-((v[:,1]-sy-.005)/.075)**2)*smooth(sx-.075,sx+.03,np.abs(v[:,0]));v=v.copy();v[:,0]-=np.sign(v[:,0])*b*(.020 if f else .024);v[:,1]-=b*.014;return v
    fin=lambda c,w:slope((skin(c,w,G)-O)*S)
    m13=lambda w:w@MERGE
    v0=fin(base,W);n0=normals(v0,Q[body])
    eyeY=J('eye.L')[1];variants=[]
    c=base.copy();tgt(c,E+'eye-left-closure',1);tgt(c,E+'eye-right-closure',1);variants.append(c)
    vd=[fin(c,W)-v0 for c in variants]
    parts={};deles={k:Part('clothes',n) for k,(n,_) in GARMENT.items()}
    sd=shoes.c['dele'];headv=(m13(W)[:,2]>.35)&(v0[:,1]>J('neck03')[1]-.0);headv|=body_v&(v0[:,1]>J('head')[1]-.125)&(v0[:,2]>J('head')[2]+.012)&(np.abs(v0[:,0])<.1) # jaw and chin
    headq=body&(headv[Q].all(1)|(np.abs(np.stack(vd)).max((0,2))>1e-6)[Q].any(1))
    parts['head']=emit(v0,n0,UV,m13(W),Q[headq],UQ[headq],vd,keep=.7,far=.16)
    kinds=['work','skirt','suit'] if f else ['work','suit'];keeps={k:body&~headq&~(deles[k].c['dele']|sd)[Q].all(1) for k in kinds};shared=np.logical_and.reduce([keeps[k] for k in kinds])
    parts['hands']=emit(v0,n0,UV,m13(W),Q[shared],UQ[shared],keep=.3,far=.2)
    for k in kinds:
        p=deles[k];keep=keeps[k]&~shared
        if k=='skirt':
            low=v0[Q][:,:,1].max(1)<.95;parts['tights']=emit(v0,n0,UV,m13(W),Q[keep&low],UQ[keep&low],keep=.45,far=.3);keep=keep&~low
        if keep.any():parts['skin_'+k]=emit(v0,n0,UV,m13(W),Q[keep],UQ[keep])
        pos=fin(p.fit(base),p.weights());q=p.o['fvert'].astype(int);nr=normals(pos,q)
        for r,ms in region_split(p,GARMENT[k][1]).items():parts[f'{k}_{r}']=emit(pos,nr,p.o['texco'],m13(p.weights()),q[ms],p.o['fuvs'].astype(int)[ms],keep=.45 if r in('shirt','pants','jacket') and len(q)>3000 or r=='pants' else 1.,far=.18 if r in('shirt','pants','jacket') else 0.)
        if k=='work':workpos,workw,workn=pos,m13(p.weights()),nr
    def simple(folder,name,key,deltas=False,rigid=False):
        p=Part(folder,name);w=p.weights()
        if rigid or folder[:3]=='eye':w=np.zeros_like(w);w[:,BI['head']]=1
        pos=fin(p.fit(base),w);q=p.o['fvert'].astype(int);nr=normals(pos,q)
        parts[key]=emit(pos,nr,p.o['texco'],m13(w),q,p.o['fuvs'].astype(int),[fin(p.fit(c),w)-pos for c in variants] if deltas else (),keep=.35 if folder=='clothes' else 1.,far=.2 if folder=='clothes' else .35 if folder=='hair' else 0.);return pos
    simple('clothes','shoes03','shoes')
    ep=simple('eyes','low-poly','eyes',True);simple('eyelashes','eyelashes02' if f else 'eyelashes01','lash',True)
    simple('eyebrows','eyebrow001' if f else 'eyebrow008','brow',True)
    hp_=Part('hair','ponytail01' if f else 'short04');hw=np.zeros((len(hp_.c['ref']),len(MHB)),np.float32);hw[:,BI['head']]=1;hh=fin(hp_.fit(base),hw)
    hd=np.full(NV,1.);hi=np.flatnonzero(headv&(v0[:,1]>eyeY-.05));hd[hi]=np.sqrt(((v0[hi][:,None]-hh[None])**2).sum(2).min(1));SCALP[g]=(1-smooth(.003,.012,hd))*smooth(eyeY+.012,eyeY+.034,v0[:,1])
    for h in HAIR[f]:simple('hair',h,'hair_'+h,rigid=True)
    # ---- cap: an elliptical crown around the skull and a curved brim ----
    hv=headq;yb=eyeY+.050;SL=.16;up_=v0[headv&(v0[:,1]>eyeY+.03)];cz0=(up_[:,2].min()+up_[:,2].max())/2;ax=np.abs(up_[:,0]).max()+.009;az=(up_[:,2].max()-up_[:,2].min())/2+.010;Hc=v0[headv][:,1].max()+.013-yb
    cb=lambda z:yb+SL*(z-cz0)-SL*az*.55;M_,N_=40,12;cv=[];cuv=[]
    for i in range(N_+1):
        t=i/N_*np.pi/2;r=np.cos(t)**.82
        for j in range(M_+1):
            a_=2*np.pi*j/M_;x,z=ax*r*np.sin(a_),cz0+az*r*np.cos(a_);y0=cb(cz0+az*np.cos(a_));cv.append([x,y0+(yb+Hc-y0)*np.sin(t)**.9,z]);cuv.append([j/M_,i/N_])
    cv=np.array(cv);grid=lambda n,m:np.array([[i*(m+1)+j,i*(m+1)+j+1,(i+1)*(m+1)+j+1,(i+1)*(m+1)+j] for i in range(n) for j in range(m)]);cq=grid(N_,M_)
    wh=np.zeros((len(cv),13),np.float32);wh[:,2]=1;cn=normals(cv,cq)
    for i in range(N_+1):a_=i*(M_+1);m_=cn[a_]+cn[a_+M_];m_/=max(np.linalg.norm(m_),1e-9);cn[a_]=cn[a_+M_]=m_
    cn[-(M_+1):]=[0,1,0];parts['cap']=emit(cv,cn,np.array(cuv,np.float32),wh,cq,cq)
    bv=[];NA,NR=28,8
    for i in range(NR+1):
        t=i/NR
        for j in range(NA+1):
            a_=-1.18+2.36*j/NA;x,z=ax*np.sin(a_),cz0+az*np.cos(a_);ext=.078*max(np.cos(a_*1.3),0)**.55
            bv.append([x*(1+.02*t),cb(z)+.006-t*ext*.22-.030*t*(x/ax)**2,z+ext*t])
    bv=np.array(bv);bq=grid(NR,NA);bn=normals(bv,bq);bw=np.zeros((len(bv),13),np.float32);bw[:,2]=1;parts['brim']=emit(bv,bn*np.where(bn[:,1:2]<0,-1,1),np.array([[j/NA,i/NR] for i in range(NR+1) for j in range(NA+1)],np.float32),bw,bq,bq)
    # ---- apron: a sheet draped over the front of the shirt and trousers ----
    front=workpos[(workw[:,[3,4,5,6,7,8]].sum(1)<.25)&(workn[:,2]>-.1)]
    def zf(x,y,r=.03):
        d=np.hypot(front[:,0]-x,(front[:,1]-y));m=d<r;return front[m,2].max() if m.any() else np.nan
    neck=J('neck01')[1];top=neck-.115;waist=1.07;NX,NY=19,44;ys=np.linspace(top,.50,NY);av=[]
    for y in ys:
        hw=.108+(.185-.108)*smooth(top-.10,waist-.02,y) if y>waist else .185
        hw=.108+(.185-.108)*(1-smooth(waist-.02,top-.09,y))
        for x in np.linspace(-hw,hw,NX):av.append([x,y,zf(x,max(y,.86))])
    av=np.array(av).reshape(NY,NX,3);z=av[...,2]
    for j in range(NX):
        c=z[:,j];b=np.isnan(c);c[b]=np.interp(np.flatnonzero(b),np.flatnonzero(~b),c[~b]) if (~b).any() else 0
    for _ in range(6):
        p=np.pad(z,1,mode='edge');z=np.maximum(z,(p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:])/4)
    for _ in range(3):
        p=np.pad(z,1,mode='edge');z=(p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:]+4*z)/8
    for i in range(1,NY):
        if ys[i]<1.0:z[i]=np.maximum(z[i],z[i-1]-.0015)
    av[...,2]=z+.011+np.where(ys[:,None]<.8,.006*np.sin(np.linspace(0,9,NX))[None]*(.8-ys[:,None])/.3,0);av=av.reshape(-1,3)
    aq=np.array([[(i+1)*NX+j,(i+1)*NX+j+1,i*NX+j+1,i*NX+j] for i in range(NY-1) for j in range(NX-1)]);auv=np.array([[j/(NX-1),1-i/(NY-1)] for i in range(NY) for j in range(NX)],np.float32)
    aw=np.zeros((len(av),13),np.float32);u=smooth(.98,1.10,av[:,1]);lo=(1-smooth(.62,.86,av[:,1]))*.55;sd1=smooth(-.05,.05,av[:,0])
    aw[:,1]=u;aw[:,0]=(1-u)*(1-lo);aw[:,9]=(1-u)*lo*(1-sd1);aw[:,11]=(1-u)*lo*sd1
    upper=av[aq].mean(1)[:,1]>.93;an=normals(av,aq)
    parts['apron_top']=emit(av,an,auv,aw,aq[upper],aq[upper]);parts['apron_low']=emit(av,an,auv,aw,aq[~upper],aq[~upper])
    # neck strap: ribbon from the bib corners over the shoulders
    allt=workpos[(workw[:,[3,4,5,6,7,8]].sum(1)<.4)]
    def ribbon(path,half,off,K=18):
        """path(t,s)->x,y; follows the front of the shirt."""
        sv=[];sq=[]
        for s in(-1,1):
            o=len(sv);col=[]
            for i in range(K):
                x,y=path(i/(K-1),s);d=np.hypot(allt[:,0]-x,allt[:,1]-y)<.034;col.append((x,y,allt[d,2].max() if d.any() else col[-1][2]-.008))
            zz=np.array([c[2] for c in col]);
            for _ in range(5):zz=np.maximum(zz,np.convolve(np.pad(zz,1,mode='edge'),[.25,.5,.25],'valid'))
            for _ in range(3):zz=np.convolve(np.pad(zz,1,mode='edge'),[.25,.5,.25],'valid')
            # keep on one line below

            for (x,y,_),z0 in zip(col,zz):sv+=[[x-half,y,z0+off],[x+half,y,z0+off]]
            sq+=[[o+2*i,o+2*i+1,o+2*i+3,o+2*i+2] for i in range(K-1)]
        sv=np.array(sv);sq=np.array(sq);n=normals(sv,sq);n*=np.where(n[:,2:]<0,-1,1);sw=np.zeros((len(sv),13),np.float32);sw[:,1]=1
        return emit(sv,n,np.zeros((len(sv),2),np.float32),sw,sq,sq)
    parts['strap']=ribbon(lambda t,s:(s*(.098-.03*t),top-.012+(neck-.004-top)*t),.011,.008)
    parts['lanyard']=ribbon(lambda t,s:(s*(.004+.062*t**.8),neck-.23+.235*t),.0045,.005)
    # ---- anchors for hand props, headset, glasses, badge ----
    cz=lambda x,y:float(np.nan_to_num(zf(x,y,.02),nan=.1));nose=v0[headv&(np.abs(v0[:,0])<.01)];nose=nose[(nose[:,1]<eyeY-.01)&(nose[:,1]>eyeY-.06)]
    earv=v0[headv&(np.abs(v0[:,0])>np.abs(v0[headv][:,0]).max()-.012)]
    jt={'chest':[0,1.0,0],'head':J('head').tolist()}
    for s,x in((0,'.R'),(1,'.L')):
        jt.update({f'sh{s}':J('upperarm01'+x).tolist(),f'el{s}':J('lowerarm01'+x).tolist(),f'hand{s}':J('wrist'+x).tolist(),f'hp{s}':J('upperleg01'+x).tolist(),f'kn{s}':J('lowerleg01'+x).tolist(),f'palm{s}':J('finger3-1'+x).tolist()})
    META[g]=dict(joints={k:[round(float(a),4) for a in v] for k,v in jt.items()},top=float(v0[headv][:,1].max()),cap=[float(yb-SL*az*.55),SL,float(cz0)],
        eye=[float(abs(J('eye.L')[0])),float(eyeY),float(ep[:,2].max())],nose=float(nose[:,2].max()),ear=[float(np.abs(earv[:,0]).mean()),float(earv[:,1].mean()),float(earv[:,2].mean())],
        badge=[float(neck-.235),cz(0,neck-.26)],chestL=[.075,float(neck-.13),cz(.075,neck-.13)],parts=parts)
    print(g,'scale',round(S,4),'height',round(META[g]['top'],3),{k:(v['n'],v['i'][1]//3) for k,v in parts.items()})
import gzip
open(OUT+'people.bin','wb').write(gzip.compress(bytes(blob),9,mtime=0));import hashlib
VER=lambda:hashlib.sha1(bytes(blob)+b''.join(open(OUT+n,'rb').read() for n in sorted(os.listdir(OUT)) if n.endswith('.webp'))).hexdigest()[:8]
meta_out=lambda:json.dump(dict(v=VER(),bones=BONES,**META),open(sys.argv[3] if len(sys.argv)>3 else OUT+'people.json','w'),separators=(',',':'))
# ---- textures ----
def save(im,name,size,q=82):im.resize((size,size),Image.LANCZOS).save(OUT+name+'.webp',quality=q,alpha_quality=60,method=6)
from PIL import ImageDraw,ImageFilter
def scalp_mask(g):
    """Hair-coloured shading painted on the scalp, so hairlines fade into skin instead of ending in a hard edge."""
    im=Image.new('L',(1024,1024));d=ImageDraw.Draw(im);v=SCALP[g]
    for q,u in zip(Q[body],UQ[body]):
        a=v[q].mean()
        if a>.02:d.polygon([(float(x)*1024,(1-float(y))*1024) for x,y in UV[u]],fill=int(a*255))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(4))).astype(np.float32)[...,None]/255
yy,xx=np.mgrid[0:1024,0:1024]*2.
for n,s in(('skin_f1','young_lightskinned_female_diffuse3'),('skin_m1','young_lightskinned_male_diffuse3')):
    a=np.asarray(Image.open(f'{D}skins/textures/{s}.png').convert('RGB').resize((1024,1024),Image.LANCZOS)).astype(np.float32)/255;f=n[5]=='f'
    lx,ly=(1866,1057) if f else (1862,1059);red=a[...,0]-a[...,1];near=np.exp(-(((xx-lx)/38)**4+((yy-ly)/58)**4))
    lip=(near*smooth(.20,.34,red))[...,None];lip=np.maximum(lip,0);a=a*(1-lip)+a*np.array([.93,.62,.68] if f else [.84,.80,.78])*lip
    if f:
        blush=sum(np.exp(-(((xx-1822)/62)**2+((yy-c)/55)**2)) for c in(925,1190))[...,None]*.55;a=a*(1-blush)+a*np.array([1.,.84,.84])*blush
    else:
        jaw=np.exp(-(((xx-1868)/70)**4+((yy-1059)/150)**4))[...,None]*(1-lip)*.20;a=a*(1-jaw)+a*np.array([.72,.72,.76])*jaw
    m=scalp_mask(n[5])*(.6 if f else .3);a=a*(1-m)+np.array([.13,.09,.07])*m
    save(Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8)),n,1024,86)
a=np.asarray(Image.open(D+'eyes/materials/brown_eye.png').convert('RGB')).astype(np.float32);iris=smooth(18,50,a[...,0]-a[...,1])[...,None]*(a.mean(2,keepdims=True)<150);g_=a@np.array([.5,.3,.2]);a=a*(1-iris)+np.stack([g_*.80,g_*.50,g_*.34],-1)*iris
save(Image.fromarray(a.clip(0,255).astype(np.uint8)),'eye',256,88) # dark, neutral brown instead of red-brown
def grey(im,mean,lo=0.,contrast=1.):
    a=np.asarray(im.convert('L')).astype(np.float32)/255;return a
for k,(n,_) in GARMENT.items():
    a=grey(Image.open(f'{D}clothes/{n}/{n}_diffuse.png'),.8);aof=f'{D}clothes/{n}/{n}_ao.png';ao=np.asarray(Image.open(aof).convert('L').resize(a.shape[::-1])).astype(np.float32)/255 if os.path.exists(aof) else 1.
    if k=='skirt':a=np.full_like(a,.86)
    elif k=='work':
        h=a.shape[0];x=np.arange(h)/h;pants=(x>.352)&(x<.71);b=a.copy();b[:,pants]=np.clip(a[:,pants]/.27*.62,0,1);b[:,~pants]=np.clip(.86+(a[:,~pants]-np.median(a[:,~pants]))*1.6,0,1);a=b
    else:a=np.where(a<.35,np.clip(a/.16*.8,0,1),a)
    im=Image.fromarray((np.clip(a*(.45+.55*ao),0,1)*255).astype(np.uint8)).convert('RGB')
    if k=='suit': # a plain gold tie instead of the striped one
        Wd,Hd=im.size;tie=[(205,440),(240,392),(270,358),(315,343),(352,395),(360,460),(332,510),(302,570),(277,660),(232,732),(165,795),(100,850),(125,740),(148,600),(198,500)];m=Image.new('L',im.size);ImageDraw.Draw(m).polygon([((.34+x/800*.16)*Wd,(.01+y/900*.18)*Hd) for x,y in tie],fill=255);im.paste(Image.new('RGB',im.size,(222,170,52)),(0,0),m.filter(ImageFilter.GaussianBlur(Wd/1400)))
    save(im,'cloth_'+k,1024,80)
    if os.path.exists(f'{D}clothes/{n}/{n}_normal.png'):save(Image.open(f'{D}clothes/{n}/{n}_normal.png').convert('RGB'),'cloth_'+k+'_n',1024,78)
save(Image.open(D+'clothes/shoes03/shoes03_diffuse.png').convert('RGB'),'shoes',512,80)
for h in sorted(set(HAIR[True]+HAIR[False])):
    im=Image.open(f'{D}hair/{h}/{h}_diffuse.png').convert('RGBA');a=np.asarray(im).astype(np.float32)/255;l=a[...,:3]@[.3,.59,.11];al=a[...,3];m=l[al>.5].mean();l=np.clip(.62*(l/m)**.8,0,1)
    o=(np.dstack([l,l,l,al])*255).astype(np.uint8);save(Image.fromarray(o,'RGBA'),'hair_'+h,768,58)
for g,l,b in(('f','eyelashes02','eyebrow001'),('m','eyelashes01','eyebrow008')):
    for k,(d,n) in(('lash',('eyelashes',l)),('brow',('eyebrows',b))):
        im=Image.open(f'{D}{d}/{n}/{n}.png').convert('RGBA');a=np.asarray(im).copy();a[...,:3]=255 if k=='brow' else 20;save(Image.fromarray(a,'RGBA'),f'{k}_{g}',512 if k=='brow' else 256,80)
meta_out()
