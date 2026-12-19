import assert from 'node:assert/strict';
import {Box3,Ray,Triangle,Vector3} from 'three';
import {scooters} from '../src/dimensions.js';
import {Batch} from '../src/night/batch.js';
import {stepThrough} from '../src/night/scooters.js';
import {commuters} from '../src/night/commuters.js';

// Probe actual triangles, including the undersides between rings. Keep
// these rays in the bike's local frame before the whole assembly leans.
const ray=new Ray(), hit=new Vector3();
function geometry(batch) {
  const points=Array.from({length:batch.p.length/3},(_,i)=>new Vector3().fromArray(batch.p,3*i));
  const faces=[];
  for(let j=0;j<batch.i.length;j+=3) {
    const [a,b,c]=[points[batch.i[j]],points[batch.i[j+1]],points[batch.i[j+2]]];
    const triangle=new Triangle(a,b,c);
    triangle.bounds=new Box3().expandByPoint(a).expandByPoint(b).expandByPoint(c);
    faces.push(triangle);
  }
  function inBox(lo,hi) {
    const bounds=new Box3(new Vector3(...lo),new Vector3(...hi));
    return faces.filter(t=>bounds.intersectsBox(t.bounds));
  }
  return {points,inBox};
}

function first(faces,x,y,z,axis,sign) {
  ray.origin.set(x,y,z);
  ray.direction.set(0,0,0);
  ray.direction[axis]=sign;
  let result=Infinity;
  for(const {a,b,c} of faces) {
    if(ray.intersectTriangle(a,b,c,false,hit))result=Math.min(result,hit[axis]*sign);
  }
  return sign*result;
}

let count=0, toe=Infinity, knee=Infinity, contact=0, brake=Infinity;
for(const d of Object.values(scooters))for(const lod of [0,1,2]) {
  const bike=geometry(stepThrough(d.type,lod,{running:true}));
  const {grip,barY,barZ,deck,seat}=d;
  const apron=bike.inBox([-.2,deck,-.44],[.2,seat+.06,-.16]);
  const flank=bike.inBox([-.3,.37,.1],[.3,.67,.42]);
  const controls=[[-.36,barY-.07,barZ-.1],[.36,barY+.07,barZ+.08]];
  const bars=bike.inBox(...controls);
  const floor=bike.inBox([-.32,.1,-.27],[.32,.4,.35]);
  const saddle=bike.inBox([-.13,.65,.17],[.13,.9,.64]);
  for(const passenger of [false,true]) {
    const label=d.type+' LOD '+lod+(passenger?' pair ':' solo ');
    const b=new Batch(true);
    commuters(b,d,lod,passenger?0x282931:0xe3c6a8,passenger);
    const body=geometry(b);
    const shoes=body.inBox([-.32,.2,-.27],[.32,.4,.35]);
    const gloves=body.inBox(...controls);
    const hips=body.inBox([-.12,.62,.16],[.12,.95,.64]);
    const check=(name,a,lo,hi)=>assert.ok(a>=lo&&a<=hi,label+name+' '+a);
    for(const p of body.points) {
      assert.ok(p.y>=deck-.01&&p.y<1.75&&Math.abs(p.x)<.37,label+'rider envelope');
    }
    for(const s of [-1,1]) {
      // A little saddle compression is intentional on each occupied pad.
      const x=s*.045;
      for(const z of passenger?[.22,.57]:[.22]) {
        const base=first(saddle,x,.95,z,'y',-1);
        const low=first(hips,x,.62,z,'y',1);
        check('seat contact',base-low,0,.04);
      }
      // The coarse pan is a few mm below the nominal deck. On
      // the nearest mesh the moulded rubber ribs rise above that datum.
      function support(x,z) {
        return first(shoes,s*x,.1,z,'y',1)-first(floor,s*x,.4,z,'y',-1);
      }
      const gap=Math.min(...[-.18,-.12,-.075].map(z=>support(.11,z)));
      check('shoe to floor',gap,-.0015,.0015);
      contact=Math.max(contact,Math.abs(gap));
      if(passenger) {
        const peg=support(.25,.282);
        check('shoe to peg',peg,-.0015,.0015);
        contact=Math.max(contact,Math.abs(peg));
      }
      // Both gloves cover their grips and curl ahead of the rubber.
      const top=first(bars,s*grip,barY+.08,barZ,'y',-1);
      const palm=first(gloves,s*grip,barY+.08,barZ,'y',-1);
      const finger=first(gloves,s*grip,barY-.004,barZ-.07,'z',1);
      check('rubber',top-barY,.012,.024);
      check('palm above grip',palm-top,.012,.042);
      check('fingers ahead of grip',barZ-finger,.024,.052);
      if(lod) {
        const lever=first(bars,s*grip,barY-.004,barZ-.038,'z',-1);
        check('lever clearance',finger-lever,.005,.036);
        brake=Math.min(brake,finger-lever);
      }
      // Measure forward to the inner shield and sideways to the tub.
      let shoesGap=Infinity,kneesGap=Infinity,calf=Infinity;
      for(const {x,y,z} of body.points) {
        if(s*x<0)continue;
        if(y<deck+.04&&z<.025) {
          const surface=first(floor,x,.4,z,'y',-1);
          check('sole above mat',y-surface,-.0015,.08);
        }
        if(z<-.08&&y>deck+.008&&y<seat+.04) {
          const clearance=z-first(apron,x,y,-.04,'z',-1);
          if(y<deck+.13)shoesGap=Math.min(shoesGap,clearance);
          else kneesGap=Math.min(kneesGap,clearance);
        }
        if(passenger&&z>.14&&z<.41&&y>.4&&y<.65) {
          calf=Math.min(calf,s*(x-first(flank,s*.4,y,z,'x',-s)));
        }
      }
      check('toe to apron',shoesGap,.015,.08);
      check('knee to apron',kneesGap,.04,.17);
      if(passenger)check('calf to side cover',calf,.002,.06);
      toe=Math.min(toe,shoesGap);
      knee=Math.min(knee,kneesGap);
    }
    count++;
  }
}
const minima=[toe,knee,brake].map(x=>Math.floor(x*1000)).join('/');
console.log(count+' riding poses, sole contact within '+Math.ceil(contact*1000)+' mm, minimum toe/knee/lever clearances '+minima+' mm.');
