import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

// Photographic finish for a scene: ambient occlusion (contact shadows in corners, under desks and
// around people), a soft glow on lamps and screens, and anti-aliasing. Heavy for phones, so callers
// only turn it on where `highQualityDefault()` says the device can take it.
export const highQualityDefault=()=>{try{const q=localStorage.getItem('render-quality');if(q)return q==='high'}catch{}
  return !matchMedia('(pointer: coarse)').matches&&innerWidth>980};
export function setQualityPref(high){try{localStorage.setItem('render-quality',high?'high':'low')}catch{}}

// ao:false for scenes with floating sprite labels (the AO depth pass would draw them as solid boxes).
export function makeFX(renderer,scene,camera,{ao:useAO=true,aoRadius=.5,bloom=.14}={}){
  const size=renderer.getSize(new THREE.Vector2()),pr=renderer.getPixelRatio();
  const target=new THREE.WebGLRenderTarget(size.x*pr,size.y*pr,{type:THREE.HalfFloatType,samples:0});
  const composer=new EffectComposer(renderer,target);
  composer.addPass(new RenderPass(scene,camera));
  if(useAO){const ao=new GTAOPass(scene,camera,size.x,size.y);ao.output=GTAOPass.OUTPUT.Default;
  ao.updateGtaoMaterial({radius:aoRadius,distanceExponent:1.4,thickness:1,scale:1.15,samples:12,distanceFallOff:1});
  ao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:6,rings:2,samples:12});
  composer.addPass(ao)}
  const glow=new UnrealBloomPass(new THREE.Vector2(size.x,size.y),bloom,.4,1.15);composer.addPass(glow);
  composer.addPass(new OutputPass());
  composer.addPass(new SMAAPass());
  return {
    render(){composer.render()},
    setSize(w,h){composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(w,h)},
    dispose(){composer.passes.forEach(p=>p.dispose?.());target.dispose();composer.dispose?.()}
  };
}
