import assert from 'node:assert/strict';
import { Box3, Vector3, Vector4 } from 'three';
import { D, floorY } from '../src/dimensions.js';
import { doorway } from '../src/doorway.js';
import { makeClipper } from '../src/reflected-window.js';
import { random } from '../src/finish.js';

// Independent check by direct intersection with both door gaps. The crop
// must contain the glass point of every ray that clears both openings.
const gate=doorway(), clip=makeClipper();
const rnd=random(6416);
const frustum={planes:[]};
const tmp=new Box3(),window=new Vector4(),point=new Vector3();
let seen=0,culled=0;
for(const intoCar of [true,false]) {
  for(let i=0;i<1200;i++) {
    const y=floorY([10,1,-2][i%3]);
    const eye=new Vector3((rnd()-.5)*(intoCar?5.4:1.1),y+1+rnd()*.79,
      intoCar?rnd()*4.8:D.front-.035-rnd()*1.14);
    const target={
      width:intoCar?D.carW:4.64,height:intoCar?1.15:2.05,
      centre:new Vector3(0,y+(intoCar?1.68:1.08),intoCar?D.rear:D.hallBack),
      right:new Vector3(1,0,0)
    };
    const lift={y,door:rnd()};
    const planes=gate.set(eye,lift,intoCar);
    const visible=clip(frustum,target,window,planes);
    if(!visible)culled++;
    for(let j=0;j<27;j++) {
      const u=rnd(), v=rnd();
      point.copy(target.centre);
      point.x+=target.width*(u-.5);
      point.y+=target.height*(v-.5);
      let passes=true;
      for(const z of [D.landingZ,D.carDoorZ]) {
        const t=(z-eye.z)/(point.z-eye.z);
        const x=eye.x+t*(point.x-eye.x), h=eye.y-y+t*(point.y-eye.y);
        if(Math.abs(x)>Math.min(lift.door*D.travel,D.doorW/2)||h>D.doorH||h<0)passes=false;
      }
      if(!passes)continue;
      seen++;
      assert.ok(visible);
      assert.ok(gate.touches(tmp.set(point,point)));
      assert.ok(window.x<=u&&window.y<=v&&u<=window.z&&v<=window.w);
    }
  }
}
assert.ok(seen>10000&&culled>500);
console.log('Mirrors passed '+seen+' clear sight lines through both moving gaps, '+culled+' hidden panes rejected.');
