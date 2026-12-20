import * as THREE from 'three';
import { D, doorX, floorY, floors, pitch } from './dimensions.js';
import { group, builder, print } from './parts.js';
import { random } from './finish.js';
import { slab, paintLeaf, doorsteel, landingSill } from './hall-finish.js';
import { station, indicators } from './call.js';
import { NIGHT } from './night/plan.js';

function facade(parent, ground, finishes) {
  const {spacing:S, doorW:W, doorH:H, jamb:j} = D;
  const {stone,steel}=finishes;
  const max=ground ? NIGHT.maxX : D.hallRight, min=ground ? NIGHT.minX : D.stairX;
  const h=ground ? NIGHT.height : D.hallH;
  const p=builder(parent);
  const segments = [[min,-S-W/2-j],[-S+W/2+j,-W/2-j],[W/2+j,max]];
  const yy=[0,...(ground?D.groundCourses:D.courses),h];
  for(const [a,b] of segments) {
    p.box(0x39353a,b-a,h,.09,(a+b)/2,h/2,-.051);
    for(let i=0;i<3;i++) {
      const height=yy[i+1]-yy[i];
      p.box(stone,b-a-.0007,height-.0007,.036,(a+b)/2,yy[i]+height/2,-.018);
    }
  }
  for(const x of doorX) {
    p.box(stone,W+2*j,h-H-.038,.22,x,H+.038+(h-H-.038)/2,-.11);
    p.box(steel,W+j*2,.038,.27,x,H+.019,-.131);
    if(!ground){
      // Hem below the cornice, with two folded clips on the left
      // lintel and a strip of compressed black gasket at the ceiling.
      p.box(0x797571,W+.006,.0016,.0026,x,H+.0008,.0048);
      p.box(0x343238,W,.003,.015,x,H-.002,-.26);
      p.box(0x393539,W+2*j,.006,.0042,x,H+.035,.0057);
      if(x<0) {
        p.box(0x232020,.185,.004,.009,x+.166,h-.006,.025);
        p.box(0x393533,.025,.004,.013,x+.265,h-.008,.022,0,-.37);
        p.box(0x615d56,.112,.006,.016,x+.329,h-.007,.02);
        p.box(0x68655e,.033,.005,.012,x+.443,h-.015,.011);
      }
    }
    for(const side of [-1,1]) {
      p.box(steel,j,H,.268,x+side*(W+j)/2,H/2,-.134);
      p.box(steel,j-.002,H,.009,x+side*(W+j)/2,H/2,.003);
      p.box(0x39383c,.002,H,.001,x+side*(W/2+j-.001),H/2,.006);
      p.box(0x4b4847,.003,H,.002,x+side*(W/2+.001),H/2,.005);
    }
    // A fixed steel extrusion and the recessed guide slot. The moving
    // sill ends short of the gap at every landing including the one below.
    const z=D.landingSill;
    p.box(0x1d1a20,W+.1,.052,-z,x,-.041,z*.5);
    if(ground)p.box(0x2b292e,W+.02,.022,.267,x,-.011,-.1335);
    p.box(0x19171a,W,.013,.014,x,-.012,-.289);
    for(const [a,b] of [[z,-.295],[-.283,-.267]]) {
      p.box(finishes.sill,W,.018,b-a,x,-.008,(a+b)*.5);
      for(const sign of [-1,1]){
        p.box(0x70655d,W,.001,.00084,x,.001,(a+b)*.5+sign*(.5*(b-a)-.0022));
      }
    }
  }
  p.flush();
}

function graphics() {
  const sticker=print(192,192,(c,w,h)=>{
    c.beginPath();c.arc(96,96,95,0,2*Math.PI);
    const base=c.createLinearGradient(8,23,64,179);
    base.addColorStop(0,'#61342f');base.addColorStop(.51,'#75463c');base.addColorStop(1,'#946254');
    c.fillStyle=base;c.fill();
    c.clip();
    c.lineWidth=4;c.strokeStyle='#875749';c.stroke();
    c.fillStyle='#533c34';c.fillRect(52,58,88,69);
    c.fillStyle='#928982';c.fillRect(56,60,80,64);
    c.fillStyle='#1d1b1d';c.fillRect(61,78,70,26);
    c.fillStyle='#201f23';c.fillRect(102,71,16,38);
    c.fillStyle='#a68671'; c.textAlign='center';c.font='27px MingLiU';
    c.fillText('開  鎖',96,43);
    c.lineWidth=1.7;c.strokeStyle='#b78773';
    c.beginPath();c.arc(96,93,61,.826,2.23);c.stroke();
    const rng=random(4182);
    for(let i=0;i<301;i++){
      c.fillStyle=rng()<.56?'#28191745':'#eec7a83e';
      c.fillRect(192*rng(),192*rng(),3+8*rng(),.6+3*rng());
    }
  },{alphaTest:.33});
  const service=print(512,314,(c,w,h)=>{
    c.fillStyle='#c8b489';c.fillRect(0,0,w,h);
    c.strokeStyle='#78513c';c.lineWidth=6;c.strokeRect(14,14,w-28,h-28);
    c.fillStyle='#752f23';c.textAlign='center';c.font='bold 77px Microsoft JhengHei';
    c.fillText('暫停使用',w/2,111);c.font='bold 38px Arial';c.fillText('OUT OF SERVICE',w/2,175);
    c.fillStyle='#4e392e';c.font='36px Microsoft JhengHei';c.fillText('請改搭右側電梯',w/2,252);
  });
  return {sticker,service};
}

function doors(parent,x,finishes) {
  const leaves = [-1,1].map(side=>{
    const leaf=group(parent);
    const p=builder(leaf);
    const half=D.doorH/2;
    const z=D.landingZ;
    p.box(finishes.paint,D.travel-.002,D.doorH-.002,.031,side*(D.travel+.002)/2,half,z);
    p.box(0x191519, .0023,D.doorH,.0322,side*.00115,half,z);
    p.box(0x241f21,D.travel,.006,.032,side*D.travel*.5,.003,z);
    p.box(finishes.steel,.011,D.doorH-.005,.0018,side*.0078,half,z+.0161);
    if(side<0) p.plane(finishes.sticker,.05,.05,-.076,2.01,z+.0165,0,0,-.092);
    if(side<0 && x!==0) p.plane(finishes.service,.109,.078,-.368,1.335,z+.0168,0,0,-.019);
    p.flush();
    leaf.position.x=x;
    return leaf;
  });
  return u=>{
    leaves[0].position.x=x-D.travel*u;
    leaves[1].position.x=x+D.travel*u;
  };
}

function shaft(scene) {
  const p=builder(scene);
  const h0=floorY(floors[0])-1.6, h1=floorY(floors.at(-1))+4;
  const y=(h0+h1)/2, h=h1-h0;
  for(const x of doorX){
    // Concrete infill behind the lift bank also seals the gaps above
    // and below the nearest visible landing, including the pit.
    const lip=D.doorH+.012;
    const run=(D.shaftW-D.doorW)/2-.004;
    for(let i=floors[0]-1;i<floors.length+floors[0];i++){
      const y=i*pitch;
      p.box(0x191315,D.shaftW,pitch-lip-.006,.17,x,y+(pitch+lip-.006)/2,-.224);
      for(const side of [-1,1]) {
        p.box(0x191315,run,lip,.103,x+side*(D.shaftW-run)/2,y+lip/2,-.211);
      }
    }
    p.box(0x141317,D.shaftW,h,.112,x,y,-D.shaftD);
    for(const dir of [-1,1]){
      const side=dir*D.shaftW/2;
      p.box(0x19181a,.059,h,D.shaftD-.15,x+side,y,-(D.shaftD+.15)/2);
      p.box(0x3b3939,.068,h,.046,x+side-dir*.052,y,-1.273);
    }
    p.box(0x141013,D.shaftW,.155,D.shaftD,x,h0,-D.shaftD/2);
    p.box(0x1b1413,D.shaftW,.155,D.shaftD,x,h1,-D.shaftD/2);
  }
  p.flush();
}

// The moving door leaves exist at every landing. Detailed wall fittings
// are reused outside the visible floor.
export function createLandings(scene) {
  const decor=group(scene);
  const upper=group(decor),lower=group(decor);
  const shared={aperture:{value:0},night:{value:0},tint:{value:new THREE.Vector3(1,1,1)}};
  const finishes={stone:slab(shared),paint:paintLeaf(shared),steel:doorsteel(shared),sill:landingSill(shared),...graphics()};
  shaft(scene);
  facade(upper,false,finishes); facade(lower,true,finishes);
  const hall=station(decor,shared);
  const displays=indicators(decor,shared);
  const levels=floors.map(f=>{
    const g=group(scene);
    g.position.y=floorY(f);
    const set=doors(g,0,finishes);
    doors(g,-D.spacing,finishes);
    return {f,g,set};
  });
  function track(visitor) {
    hall.track(visitor);
    if (visitor.facade) {
      finishes.stone.defines.SCAN_SHADOW = 1;
      finishes.stone.uniforms.chest = {value:visitor.facade.chest};
      finishes.stone.uniforms.palm = {value:visitor.facade.palm};
    }
  }
  return {buttons:hall.buttons, track, update(f,lift,t) {
    decor.position.y=floorY(f);
    upper.visible=f!==1; lower.visible=!upper.visible;
    shared.night.value=f===1?1:0;
    shared.aperture.value=f===lift.display ? lift.door : 0;
    if(f===10||f===1||f===lift.origin) shared.tint.value.set(1,1,1);
    else if(f<0)shared.tint.value.set(.754,.845,.837);
    else shared.tint.value.set(.936+.061*Math.sin(f),.937,.922+.055*Math.cos(f*1.74));
    for(const v of levels) {
      v.g.visible=v.f===f;
      if(v.g.visible) v.set(v.f===lift.display ? lift.door : 0);
    }
    displays(lift,t);
    hall.update(f,lift);
  }};
}
