import assert from 'node:assert/strict';
import {Box3,Ray,Triangle,Vector3} from 'three';
import {scooters} from '../src/dimensions.js';
import {Batch} from '../src/night/batch.js';
import {frame,sidePanel} from '../src/night/scooter-frame.js';

// Group indexed paint triangles by shared vertices. A separate cap or
// lip could meet the panel in space but reflect a strip light at a kink.
function paintedFaces(d,lod,utility) {
  const b=new Batch(true);
  frame(b,d,lod,{kit:utility?'rack':null});
  const faces=[],parent=new Map();
  function root(i) {
    while(parent.has(i))i=parent.get(i);
    return i;
  }
  for(let i=0;i<b.i.length;i+=3){
    const j=3*b.i[i];
    if(b.p[j+2]<=0 || b.c[j]!==-1 || b.c[j+1]<0 || b.c[j+2]!==0)continue;
    const ids=b.i.slice(i,i+3),start=root(ids[0]);
    for(const k of ids.map(root))if(k!==start)parent.set(k,start);
    const corners=array=>ids.map(k=>new Vector3().fromArray(array,3*k));
    const p=corners(b.p);
    const bounds=new Box3().setFromPoints(p).expandByScalar(.025);
    faces.push({start,tri:new Triangle(...p),normals:corners(b.n),bounds});
  }
  for(const f of faces)f.start=root(f.start);
  return faces;
}

// Cast along the mould normal. Parameter drift parallel to the
// surface is harmless and the grid density and diagonals can change.
const ray=new Ray(),hit=new Vector3(),normal=new Vector3();
function compare(faces,p,n,label) {
  ray.origin.copy(p).addScaledVector(n,.025);
  ray.direction.copy(n).negate();
  let nearest;
  for(const {tri,normals,bounds,start} of faces){
    if(!bounds.containsPoint(p))continue;
    if(!ray.intersectTriangle(tri.a,tri.b,tri.c,true,hit))continue;
    const mm=hit.distanceTo(p)*1000;
    if(mm>25||nearest&&mm>=nearest.mm)continue;
    tri.getInterpolation(hit,...normals,normal);
    nearest={start,mm,degrees:n.angleTo(normal)*180/Math.PI};
  }
  if(!nearest)assert.fail(label+' missing paint at '+p.toArray().map(v=>v.toFixed(4)));
  return nearest;
}

const p95=a=>a.sort((x,y)=>x-y)[Math.ceil(.95*a.length)-1];
const limits=[[7,14],[2.5,5.5],[1.2,3.5]]; // millimetres, degrees
// The two tight returns must join the panel. Measure the deviation from
// the mould over the exposed paint only, between those returns.
const samples=[.04,...Array.from({length:29},(_,j)=>.16+.68*j/28),.96];

// Electric scooters have a closed body. The three petrol designs share
// the side skin, with a lower edge variant on rack and box models.
for(const d of [scooters.commuter,scooters.sport,scooters.city])for(const utility of [false,true]){
  const shell=sidePanel(d,utility);
  for(const lod of [0,1,2]){
    const label=d.type+(utility?' utility':'')+' LOD '+lod;
    const faces=paintedFaces(d,lod,utility);
    for(const side of [-1,1]){
      const mm=[],degrees=[];
      const point=(u,v)=>new Vector3(...shell(u,v)).multiply({x:side,y:1,z:1});
      const groups=new Set(),h=1e-5;
      for(let i=0;i<23;i++)for(const v of samples){
        const u=.15+.66*i/22;
        const du=point(u+h,v).sub(point(u-h,v));
        const dv=point(u,v+h).sub(point(u,v-h));
        const n=du.cross(dv).normalize().multiplyScalar(side);
        const sample=compare(faces,point(u,v),n,label);
        groups.add(sample.start);
        if(v>.1&&v<.9) {
          mm.push(sample.mm);
          degrees.push(sample.degrees);
        }
      }
      assert.equal(groups.size,1,label+' split paint');
      const gap=p95(mm),angle=p95(degrees);
      assert.ok(gap<limits[lod][0],label+' p95 panel error '+gap+' mm');
      assert.ok(angle<limits[lod][1],label+' p95 normal error '+angle+' degrees');
    }
  }
}
console.log('Both painted sides joined across the rolled edges and matched the mould at every detail level.');
