import assert from 'node:assert/strict';
import {Box3,Ray,Vector3} from 'three';
import {scooters} from '../src/dimensions.js';
import {Batch} from '../src/night/batch.js';
import {parkedFleet} from '../src/night/kerb.js';
import {runningGear} from '../src/night/scooter-gear.js';
import {frame} from '../src/night/scooter-frame.js';
import {fittings} from '../src/night/scooter-trim.js';
import {parkOnStand} from '../src/night/scooter-stand.js';

const ray=new Ray(),hit=new Vector3();
function cuts(p,q,{a,b,c}) {
  ray.origin.copy(p);
  const lengthSq=ray.direction.subVectors(q,p).lengthSq();
  ray.direction.normalize();
  return ray.intersectTriangle(a,b,c,false,hit) && hit.distanceToSquared(p)<=lengthSq;
}

function crosses(p,q) {
  return cuts(p.a,p.b,q)||cuts(p.b,p.c,q)||cuts(p.c,p.a,q);
}

// Reject panels outside the wheel bounds before checking triangle pairs.
// Try all six edges. A thin flange can cross a tyre between vertices.
function clearance(mesh,indices,start,end,label) {
  assert.ok(indices.length>0,label+' missing geometry');
  const point=i=>new Vector3().fromArray(mesh.p,3*mesh.i[i]);
  function face(i) {
    const a=point(i),b=point(i+1),c=point(i+2);
    return {a,b,c,box:new Box3().setFromPoints([a,b,c])};
  }
  const wheel=indices.map(face),bounds=new Box3();
  for(const p of wheel)bounds.union(p.box);
  for(let i=start;i<end;i+=3) {
    const q=face(i);
    if(!bounds.intersectsBox(q.box))continue;
    for(const p of wheel) {
      if(!p.box.intersectsBox(q.box))continue;
      if(crosses(p,q)||crosses(q,p))
        assert.fail(label+' intersects body at '+hit.toArray().map(x=>x.toFixed(4)).join(', '));
    }
  }
}

// Share the actual parking transform for both steering directions,
// including the side stand lean. Straight ahead also covers the garage.
// Check the utility mould and the twin-lamp apron as well.
const fleet=parkedFleet();
const turns=new Map([[0,{turn:0,stand:'centre'}]]);
for(const {turn,stand} of fleet)turns.set(turn,{turn,stand});
for(const d of Object.values(scooters))for(const lod of [0,1,2]) {
  const poses=new Map(turns);
  for(const p of fleet)if(p.type===d.type&&(p.kit==='box'||p.kit==='rack'||p.kit==='pair'))poses.set(p.kit+p.turn,p);
  for(const options of poses.values()) {
    const b=new Batch(true);
    b.steer=[];
    runningGear(b,d,lod,false,false,options.kit==='pair');
    const start=b.i.length,front=[],rear=[],tyre=[];
    // Select the wheel and curved guard between the fork legs before
    // posing. The upper fork tubes and hose must enter the leg shield.
    const inside=v=>Math.abs(b.p[3*v])<d.frontWidth/2+.027 && b.p[3*v+1]<2*d.rf+.044;
    for(let i=0;i<start;i+=3) {
      if(b.i[i]<b.steer[0][1]) {
        // The centre steering stem must join the body. Test all the
        // guard triangles, including the flared mounting ears.
        if(i>=b.yoke[0]&&i<b.yoke[1])continue;
        if(i>=b.guard[0]||inside(b.i[i])||inside(b.i[i+1])||inside(b.i[i+2]))front.push(i);
        if(b.c[3*b.i[i]]===-2)tyre.push(i);
      } else if(b.c[3*b.i[i]]===-2)rear.push(i);
    }
    const apron=frame(b,d,lod,options);
    fittings(b,d,lod,apron,options);
    const end=b.i.length;
    parkOnStand(b,d,lod,options);
    const label=d.type+' LOD '+lod+' turn '+options.turn+' '+(options.kit??'plain')+' ';
    clearance(b,front,start,end,label+'front wheel or mudguard');
    // The rear wheel never swivels. Check it once per body profile.
    if(!options.turn||options.kit)clearance(b,rear,start,end,label+'rear tyre');
    // Tyre, guard and yoke move as one rigid assembly.
    if(!options.turn) {
      clearance(b,tyre,...b.guard,label+'tyre inside front guard');
      clearance(b,front.filter(i=>i>=b.guard[0]),...b.yoke,label+'guard beneath fork bridge');
    }
  }
}
console.log('Scooter wheels and mudguards cleared the frame at all parked steering angles and detail levels.');
