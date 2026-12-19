import * as THREE from 'three';
import { finish } from './finish.js';
import { builder, group } from './parts.js';
import { D } from './dimensions.js';

const mats=new Map([
  [3,[0x715743,0]], [4,[0x3b4750,0]], [5,[0x85302c,1]],
  [8,[0x324449,1]], [11,[0x443d36,0]], [12,[0x6b3431,1]]
]);

export function thresholds(parent) {
  const fabric=finish('Walk-off carpet',`
    uniform vec3 albedo;
    vec3 finishSurface(vec3 eye) {
      vec2 p=at.xz;
      float weft=noiseAt(p*527.);
      float pile=noiseAt(p*vec2(342.,101.));
      float drag=noiseAt(p*vec2(7.,16.));
      float stitch=sin(412.5*p.x+weft)*sin(412.5*p.y+weft);
      float lint=smoothstep(.922,.994,pile);
      float light=.64+.24*weft+.16*pile+.17*drag+.12*stitch;
      float marks=bell((p.x+2.21)*2.31)*(.28+.72*noiseAt(p*43.));
      float r=rect(st-.5,vec2(.481,.473));
      float binding=1.-smoothstep(.0,.007,r);
      vec3 fibre=albedo*light*(1.-.16*marks)+.048*lint;
      vec3 edge=vec3(.009,.008,.009)*(.49+.91*weft);
      fibre= mix(edge,fibre,binding);
      fibre+=albedo*.24*bell((r+.025)*312.);
      return fibre*(.61+.39*max(.0,norm.y));
    }
  `,{albedo:{value:new THREE.Color()}});
  const mat=(x,z,turn)=>{
    const root=group(parent),p=builder(root);
    p.box(0x201d1f,1.493,.006,.728,0,.0034,0);
    p.plane(fabric,1.49,.726,0,.00661,0,-Math.PI/2);
    p.flush();
    root.position.set(x,0,z);
    root.rotation.y=turn;
    return root;
  };
  const front=mat(-2.005,2.194,-.011);
  const side=mat(-3.64,1.604,Math.PI*.5-.027);
  // Additional grille on the floors with separate air handling.
  const grill=group(parent),p=builder(grill);
  const y=D.hallH-.009;
  p.box(0x77736f,.554,.016,.39,.8,y,1.84);
  p.box(0xc5c4be,.548,.02,.384,.8,y-.004,1.84);
  p.box(0x363435,.489,.011,.337,.8,y-.012,1.84);
  for(let i=-8;i<=8;i++){
    p.box(0x94928d,.491,.021,.006,.8,y-.023,1.84+i*.019,.505);
  }
  p.box(0xc2bfb8,.014,.027,.351,.8,y-.019,1.84);
  p.flush();
  return f=>{
    const mat=mats.get(f);
    front.visible=!!mat;
    side.visible=!!mat?.[1];
    if(mat)fabric.uniforms.albedo.value.setHex(mat[0]);
    grill.visible=[4,7,8,11,12].includes(f);
  };
}
