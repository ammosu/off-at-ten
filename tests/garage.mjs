import assert from 'node:assert/strict';
import { Box3, Matrix4, Vector3 } from 'three';
import { garage as g, D } from '../src/dimensions.js';
import { layout } from '../src/basement/bays.js';
import { car } from '../src/night/traffic.js';
import { scooterModel } from '../src/night/scooters.js';

// Both traffic meshes must clear all four tyre envelopes, even on the
// coarse shell. Look for actual tread vertices at the four contact patches.
for(const wagon of [false,true])for(const coarse of [false,true]) {
  const model=car(wagon,coarse), contacts=new Set();
  const {position:p,normal:n,color}=model.attributes;
  for(let j=0;j<p.count;j++){
    const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
    assert.ok(Math.abs(Math.hypot(n.getX(j),n.getY(j),n.getZ(j))-1)<1e-5,'car normals');
    assert.ok(y>-.00001,'car is above road');
    if(y<.0001) {
      assert.ok(Math.abs(Math.abs(x)-1.445)<.001&&Math.abs(Math.abs(z)-.775)<.105,'tread position');
      contacts.add(Math.sign(x)+','+Math.sign(z));
    }
    if(color.getX(j)<0&&color.getY(j)===0&&color.getZ(j)===0&&Math.abs(z)>.67) {
      assert.ok(Math.hypot(Math.abs(x)-1.445,y-.334)>.3709,'wing is clear of tyre');
    }
  }
  assert.equal(contacts.size,4);
  model.dispose();
}

const envelopes=new Map();
let count=0, gap=Infinity, nearest=Infinity;
for(const f of [-2,-1]) {
  const cars=f===-2;
  const slots=layout(f);
  assert.equal(slots.length,cars?20:120);
  assert.deepEqual(slots,layout(f));
  const solid=[];
  for(let i=-2;i<=3;i++)for(const z of g.columnZ) {
    const x=g.firstColumn+i*g.columnPitch;
    const d=g.columnGuard;
    solid.push(new Box3(new Vector3(x-d,0,z-d),new Vector3(x+d,2.35,z+d)));
  }
  for(const {id,x,z,width,length,end,vehicle} of slots) {
    if(!vehicle)continue;
    count++;
    const label='B'+(-f)+' slot '+id+' '+vehicle.style;
    const {style,yaw}=vehicle;
    if(!envelopes.has(style)) {
      const mesh=cars?car(style==='wagon'):scooterModel(style,false).geometry();
      mesh.computeBoundingBox();
      envelopes.set(style,mesh.boundingBox);
      mesh.dispose();
    }
    const m=new Matrix4().makeRotationY(yaw).setPosition(vehicle.x,0,vehicle.z);
    const bounds=envelopes.get(style).clone().applyMatrix4(m);
    const {min,max}=bounds;
    assert.ok(min.x>=x-width/2 && max.x<=x+width/2,label+' outside sides');
    assert.ok(min.z>=z-length/2 && max.z<=z+length/2,label+' outside ends');
    assert.ok(min.x>-.5*g.width+.15 && max.x<g.width*.5-.15,label+' wall');
    assert.ok(min.z>D.hallBack && max.z<D.hallBack+g.depth-.15,label+' wall');
    assert.ok(min.y>=-.003 && min.y<.018 && max.y<2.06,label+' deck or overhead');
    for(const box of solid) {
      const d=Math.max(min.x-box.max.x,box.min.x-max.x,min.z-box.max.z,box.min.z-max.z);
      nearest=Math.min(nearest,d);
      assert.ok(d>0,label+' intersects another vehicle or pillar');
    }
    solid.push(bounds);
    if(!cars)continue;
    // At stopper height, the tyre reaches less far than its radius.
    // Use the full box of the rubber block, ignoring its bevels.
    const r=Math.sqrt(.334**2-(.334-g.stopHeight)**2);
    for(const side of [-1,1]) {
      const axle=-Math.sign(Math.sin(yaw))*end*1.445;
      const a=new Vector3(axle,.334,side*.671).applyMatrix4(m);
      const b=new Vector3(axle,.334,side*.879).applyMatrix4(m);
      const d=g.stopZ-Math.max((b.z-z)*end,(a.z-z)*end)-g.stopDepth/2-r;
      assert.ok(d>.003 && d<.17,label+' tyre-to-stop gap '+d);
      assert.ok(Math.abs(Math.abs((a.x+b.x)*.5-x)-g.stopX)+.06<g.stopWidth*.5,label+' misses stop');
      gap=Math.min(gap,d);
    }
  }
}
assert.equal(envelopes.size,6);
console.log('Two garages · '+count+' parked vehicles · nearest envelope '+Math.round(nearest*1000)+' mm · tyre-to-stop ≥ '+Math.floor(gap*1000)+' mm.');
