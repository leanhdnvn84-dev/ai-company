"""Crop and compress staff portraits (640x1152 PNG, named 01.png...) into public/staff. Usage: build-staff-photos.py <in> <out>"""
import sys,os,glob
import numpy as np
from PIL import Image
src,out=sys.argv[1],sys.argv[2];os.makedirs(out,exist_ok=True)
for p in sorted(glob.glob(src+'/[0-9][0-9].png')):
    n=int(os.path.basename(p)[:2]);im=Image.open(p).convert('RGB');im.resize((480,864),Image.LANCZOS).save(f'{out}/{n}.webp',quality=80,method=6)
    a=np.asarray(im,int);bg=a[:20,:60].reshape(-1,3).mean(0);d=np.abs(a-bg).sum(2)>90 # top of the head = first row that differs from the backdrop
    top=int(np.argmax(d.sum(1)>12));row=np.nonzero(d[top+60:top+110].any(0))[0];cx=int(np.median(np.nonzero(d[top+20:top+110])[1]));s=210
    y=max(0,top-22);x=min(max(0,cx-s//2),640-s);im.crop((x,y,x+s,y+s)).resize((320,320),Image.LANCZOS).save(f'{out}/{n}-face.webp',quality=82,method=6);print(n,top,cx)
