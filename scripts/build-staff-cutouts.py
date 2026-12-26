"""Cuts the staff photos out of their studio background. usage: cutout.py <src dir> <segmenter.tflite> <out dir> [ids]"""
import sys,numpy as np,cv2,mediapipe as mp,os
from PIL import Image
from mediapipe.tasks.python import vision,BaseOptions
src,task,out=sys.argv[1:4];ids=[int(x) for x in sys.argv[4].split(',')] if len(sys.argv)>4 else range(1,15);os.makedirs(out,exist_ok=True)
seg=vision.ImageSegmenter.create_from_options(vision.ImageSegmenterOptions(base_options=BaseOptions(model_asset_path=task),output_confidence_masks=True))
def conf(a):
    r=seg.segment(mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(a))).confidence_masks[0].numpy_view();return 1-np.squeeze(r)
for n in ids:
    im=np.asarray(Image.open(f'{src}/{n:02d}.png').convert('RGB'));h,w=im.shape[:2];p=np.zeros((h,w),np.float32);c=np.zeros((h,w),np.float32)
    for y in range(0,h-w+1,128): # square windows keep the 256 px mask sharp
        a=im[y:y+w];p[y:y+w]+=conf(a);c[y:y+w]+=1
    p/=np.maximum(c,1)
    gm=np.where(p>.9,cv2.GC_FGD,np.where(p>.5,cv2.GC_PR_FGD,np.where(p>.06,cv2.GC_PR_BGD,cv2.GC_BGD))).astype(np.uint8)
    gm[(cv2.erode((p>.9).astype(np.uint8),np.ones((9,9)))==0)&(gm==cv2.GC_FGD)]=cv2.GC_PR_FGD
    cv2.grabCut(im[...,::-1].copy(),gm,None,np.zeros((1,65)),np.zeros((1,65)),5,cv2.GC_INIT_WITH_MASK);m=((gm==1)|(gm==3)).astype(np.uint8)
    k,l,s,_=cv2.connectedComponentsWithStats(m);m=(l==1+np.argmax(s[1:,4])).astype(np.float32)
    a=cv2.GaussianBlur(m,(0,0),1.1);a=np.clip((a-.45)/.45,0,1)
    # edge pixels take the colour of the person next to them, so no grey rim remains
    core=(cv2.erode(m,np.ones((5,5)))>0).astype(np.float32);num=im.astype(np.float32)*core[...,None];f=im.astype(np.float32);nb=cv2.GaussianBlur(num,(0,0),3);db=cv2.GaussianBlur(core,(0,0),3)[...,None];f=np.where((core[...,None]==0)&(db>1e-3),nb/np.maximum(db,1e-3)*.75+f*.25,f)
    ys,xs=np.where(a>.02);x0,x1,y0,y1=max(xs.min()-4,0),min(xs.max()+5,w),max(ys.min()-4,0),min(ys.max()+2,h)
    o=np.dstack([f.clip(0,255),a*255]).astype(np.uint8)[y0:y1,x0:x1];Image.fromarray(o,'RGBA').save(f'{out}/{n}-cut.webp',quality=88,method=6,alpha_quality=90);print(n,o.shape,os.path.getsize(f'{out}/{n}-cut.webp'))
