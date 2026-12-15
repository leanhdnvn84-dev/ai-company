import * as THREE from 'three';

// Procedural canvas textures: no external image assets, so nothing with an unclear licence ships.
function canvasTexture(width,height,draw,{repeat=[1,1],srgb=true}={}){
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  draw(canvas.getContext('2d'),width,height);
  const texture=new THREE.CanvasTexture(canvas);
  if(srgb)texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(...repeat);texture.anisotropy=4;
  return texture;
}
function rng(seed){let s=seed>>>0||1;return ()=>((s=Math.imul(s^s>>>15,2246822507)^Math.imul(s^s>>>13,3266489909),(s^=s>>>16)>>>0)/4294967296)}

export function marbleTexture(seed=3,base='#f1ede6',vein='rgba(120,110,100,'){
  return canvasTexture(1024,1024,(c,w,h)=>{
    const r=rng(seed);c.fillStyle=base;c.fillRect(0,0,w,h);
    for(let i=0;i<4000;i++){c.fillStyle=`rgba(255,255,255,${r()*.06})`;c.fillRect(r()*w,r()*h,2+r()*6,2+r()*6)}
    for(let v=0;v<14;v++){let x=r()*w,y=r()*h,a=r()*Math.PI*2;c.beginPath();c.moveTo(x,y);c.lineWidth=.6+r()*2.4;c.strokeStyle=vein+(.12+r()*.28)+')';for(let s=0;s<90;s++){a+=(r()-.5)*.5;x+=Math.cos(a)*14;y+=Math.sin(a)*14;c.lineTo(x,y)}c.stroke()}
    // tile joints
    c.strokeStyle='rgba(90,80,70,.25)';c.lineWidth=2;c.strokeRect(0,0,w,h);
  },{repeat:[3,2]});
}

export function woodTexture(seed=5,dark='#4a3125',light='#7a5440'){
  return canvasTexture(512,512,(c,w,h)=>{
    const r=rng(seed);const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,dark);g.addColorStop(.5,light);g.addColorStop(1,dark);c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<120;i++){const x=r()*w;c.strokeStyle=`rgba(30,18,10,${.05+r()*.12})`;c.lineWidth=.5+r()*2;c.beginPath();c.moveTo(x,0);for(let y=0;y<=h;y+=16)c.lineTo(x+Math.sin(y*.02+i)*6,y);c.stroke()}
    for(let p=0;p<=w;p+=128){c.fillStyle='rgba(20,12,8,.35)';c.fillRect(p,0,2,h)}
  });
}

export function rugTexture(accent='#c9a86a',field='#1d2b3a'){
  return canvasTexture(1024,640,(c,w,h)=>{
    c.fillStyle=field;c.fillRect(0,0,w,h);
    c.strokeStyle=accent;c.lineWidth=10;c.strokeRect(30,30,w-60,h-60);c.lineWidth=3;c.strokeRect(58,58,w-116,h-116);
    c.globalAlpha=.55;c.lineWidth=2;for(let i=0;i<9;i++){c.beginPath();c.ellipse(w/2,h/2,60+i*38,36+i*24,0,0,Math.PI*2);c.stroke()}c.globalAlpha=1;
    const r=rng(11);for(let i=0;i<6000;i++){c.fillStyle=`rgba(255,255,255,${r()*.035})`;c.fillRect(r()*w,r()*h,1.5,1.5)}
  });
}

export function skyTexture(){
  return canvasTexture(16,512,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0b1a2e');g.addColorStop(.45,'#23365a');g.addColorStop(.72,'#b9785a');g.addColorStop(.86,'#efb27a');g.addColorStop(1,'#f6d3a3');c.fillStyle=g;c.fillRect(0,0,w,h);
  },{repeat:[1,1]});
}

export function artTexture(seed=1){
  return canvasTexture(512,384,(c,w,h)=>{
    const r=rng(seed*97+1);c.fillStyle='#efe8dc';c.fillRect(0,0,w,h);
    const colors=['#1f3a4d','#c9a86a','#8a3b2e','#2f5d50','#d9cbb3','#0f1d29'];
    for(let i=0;i<7;i++){c.globalAlpha=.75;c.fillStyle=colors[Math.floor(r()*colors.length)];c.beginPath();c.arc(r()*w,r()*h,30+r()*140,0,Math.PI*2);c.fill()}
    c.globalAlpha=1;c.strokeStyle='#0f1d29';c.lineWidth=4;c.beginPath();c.moveTo(0,h*.7);for(let x=0;x<=w;x+=20)c.lineTo(x,h*.7+Math.sin(x*.03+seed)*30);c.stroke();
  });
}

export function keyboardTexture(){
  return canvasTexture(512,160,(c,w,h)=>{
    c.fillStyle='#1b1d22';c.fillRect(0,0,w,h);c.fillStyle='#3a3d45';
    for(let row=0;row<5;row++)for(let col=0;col<15;col++)c.fillRect(8+col*33,8+row*30,28,24);
  });
}

export function cityTexture(seed=2){
  return canvasTexture(2048,512,(c,w,h)=>{
    const r=rng(seed);c.clearRect(0,0,w,h);
    for(let layer=0;layer<3;layer++){
      c.fillStyle=['#2a3a55','#1c2940','#121c2e'][layer];
      for(let x=0;x<w;){const bw=30+r()*90,bh=h*(.25+r()*.55)*(1-layer*.15);c.fillRect(x,h-bh,bw,bh);
        for(let y=h-bh+8;y<h-6;y+=14)for(let wx=x+6;wx<x+bw-6;wx+=12)if(r()<.38){c.fillStyle=`rgba(255,${200+r()*40|0},${130+r()*60|0},${.55+r()*.4})`;c.fillRect(wx,y,5,7);c.fillStyle=['#2a3a55','#1c2940','#121c2e'][layer]}
        x+=bw+r()*12}
    }
  },{repeat:[1,1]});
}
