import * as T from 'three';
import { seedRandom } from './batch.js';

// Small feldspar and mica facets packed into a repeating slab. Each splinter
// has a clipped polygonal outline, a diffuse value and its own pair of
// reflection angles. Polishing streaks and veining use larger scales in
// the paving shader; the grain here is about 2 to 11 mm across.
let sample;
export function granite() {
  if(sample)return sample;
  const rand=seedRandom(2317789), n=256, mask=n-1;
  const rgba=new Uint8Array(n*n*4);
  for(let i=0;i<rgba.length;i+=4) {
    rgba[i]=rand()*119+69;
    rgba[i+1]=141;
    rgba[i+2]=97;
    rgba[i+3]=rand()*110;
  }
  function crystal(width,ratio) {
    const ox=rand()*n,oy=rand()*n;
    const phi=rand()*Math.PI,cos=Math.cos(phi),sin=Math.sin(phi);
    const left=.57+.51*rand(),clip=1.11+.491*rand(),taper=1.084+.481*rand();
    const mix=rand();
    const value=mix<.164 ? 20+rand()*39 : mix<.381 ? 212+rand()*43 : 63+rand()*127;
    const slopeX=rand()*255,slopeY=rand()*255;
    const brightness=rand()<.241?rand()*62+193:rand()*105;
    const dx=width*(Math.abs(cos)+Math.abs(sin)*ratio);
    const dy=width*(Math.abs(sin)+Math.abs(cos)*ratio);
    for(let y=Math.ceil(oy-dy);y<=oy+dy;y++) {
      for(let x=Math.ceil(ox-dx);x<=ox+dx;x++) {
        const u=((x-ox)*cos+(y-oy)*sin)/width;
        if(u>1||u< -left)continue;
        const v=((y-oy)*cos-(x-ox)*sin)/(width*ratio);
        if(Math.abs(v)>1||Math.abs(u+v)>clip||Math.abs(u-v)>taper)continue;
        const i=4*((x&mask)+(y&mask)*n);
        rgba[i]=value;
        rgba[i+1]=slopeX;
        rgba[i+2]=slopeY;
        rgba[i+3]=brightness;
      }
    }
  }
  for(let k=0;k<1272;k++)crystal(3.1+rand()*3.9,.21+rand()*.624);
  for(let k=0;k<5194;k++)crystal(.832+rand()*2.091,.26+rand()*.734);
  for(let k=0;k<9531;k++)crystal(.691+rand()*.796,.32+rand()*.681);
  sample=new T.DataTexture(rgba,n,n,T.RGBAFormat);
  sample.wrapS=sample.wrapT=T.RepeatWrapping;
  sample.minFilter=T.LinearMipMapLinearFilter;
  sample.magFilter=T.LinearFilter;
  sample.generateMipmaps=true;
  sample.anisotropy=4;
  sample.needsUpdate=true;
  return sample;
}