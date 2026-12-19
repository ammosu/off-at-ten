import assert from 'node:assert/strict';
import {Box3, Triangle, Vector3} from 'three';
import {scooters} from '../src/dimensions.js';
import {NIGHT, nightBoxes, streetTrees} from '../src/night/plan.js';
import {parkedFleet} from '../src/night/kerb.js';
import {stepThrough} from '../src/night/scooters.js';

const levels=[0,1,2];
function close(value,expected,tolerance,label) {
  assert.ok(Math.abs(value-expected)<=tolerance,label+' measured '+value+', expected '+expected);
}

// The rubber rings are sampled evenly around the axle. Recover the hub
// and the wheel direction in plan from the actual transformed vertices.
// This also catches a steering rotation accidentally applied to both ends.
function wheel(b,front) {
  let n=0,x=0,y=0,z=0,xx=0,zz=0,xz=0,low=Infinity,left=Infinity,right=-Infinity;
  for(let i=0;i<b.p.length;i+=3) {
    if(b.c[i]!==-2 || (b.p[i+2]<0)!==front)continue;
    const u=b.p[i],v=b.p[i+1],w=b.p[i+2];
    n++; x+=u; y+=v; z+=w;
    xx+=u*u; zz+=w*w; xz+=u*w;
    low=Math.min(low,v);
    left=Math.min(left,u);
    right=Math.max(right,u);
  }
  assert.ok(n>0,'missing tyre');
  const turn=.5*Math.atan2(2*(xz-x*z/n),zz-z*z/n-xx+x*x/n);
  return {x:x/n,y:y/n,z:z/n,turn,low,width:right-left};
}

// Section the actual mesh in side elevation. Through the hinge and
// storage bin, the bottom of the cushion must sit on the shell. Use
// paint and textured plastic only so a strap or grab rail can't mask a gap.
function profile(b,d,label) {
  const sections=149;
  const bottom=new Float64Array(sections).fill(Infinity);
  const upper=new Float64Array(sections).fill(-Infinity);
  let nose=1,end=0,step=0,low=2,high=0,left=1,right=-1,rear=0,reach=2;
  for(let i=0;i<b.p.length;i+=3) {
    const x=b.p[i],y=b.p[i+1],z=b.p[i+2],tag=-b.c[i];
    if(tag===6) {
      nose=Math.min(nose,z);end=Math.max(end,z);
      if(z>.47&&z<.65)step=Math.max(step,y);
    } else if(tag===8) {
      low=Math.min(low,y);high=Math.max(high,y);
      left=Math.min(left,x);right=Math.max(right,x);
    } else if(tag===15) {
      rear=Math.max(rear,z);reach=Math.min(reach,z);
    }
  }
  assert.ok(end-nose>.74&&end-nose<.84,label+'bench length');
  close(step,d.seat+d.step,.004,label+'pillion height');
  assert.ok(left<-.27&&right>.27&&low>d.barY+.225&&high<d.barY+.384,label+'mirrors above grips');
  assert.ok(rear>d.end-.066&&rear-reach>.158,label+'return of stop lamp');
  for(let k=0;k<b.i.length;k+=3) {
    const tag=-b.c[b.i[k]*3];
    if(tag!==1&&tag!==5&&tag!==6)continue;
    for(let j=0;j<3;j++) {
      const a=3*b.i[k+j],c=3*b.i[k+(j+1)%3];
      const z=b.p[a+2],dz=b.p[c+2]-z;
      if(dz<=0)continue;
      const first=Math.max(0,Math.ceil((z-.0245)/.005));
      for(let i=first;i<sections;i++) {
        const t=(.0245+.005*i-z)/dz;
        if(t>1)break;
        const y=b.p[a+1]+t*(b.p[c+1]-b.p[a+1]);
        if(tag===6)bottom[i]=Math.min(bottom[i],y);
        else upper[i]=Math.max(upper[i],y);
      }
    }
  }
  for(let i=0;i<sections;i++)
    assert.ok(upper[i]>=bottom[i],label+'gap under seat at '+(24.5+5*i)+' mm');
}

for(const d of Object.values(scooters)) {
  assert.ok(d.length>=1.75 && d.length<=1.9 && d.base>=1.25 && d.base<=1.30);
  assert.ok(d.seat>=.74 && d.seat<=.78 && d.bars>=.65 && d.bars<=.71);
  assert.ok(d.inches>=10 && d.inches<=12);
  close(d.rim,d.inches*.0254/2,1e-6,'rim radius');
  for(const lod of levels) {
    const label=d.type+' LOD '+lod+' ';
    const b=stepThrough(d.type,lod,{running:true});
    const front=wheel(b,true), rear=wheel(b,false);
    close(front.low,0,1e-5,label+'front contact');
    close(rear.low,0,1e-5,label+'rear contact');
    close(front.y,d.rf,1e-5,label+'front axle height');
    close(rear.y,d.rr,1e-5,label+'rear axle height');
    close(front.width,d.frontWidth,1e-5,label+'front tyre width');
    close(rear.width,d.rearWidth,1e-5,label+'rear tyre width');
    close(rear.z-front.z,d.base,1e-5,label+'wheelbase');
    let nose=Infinity,tail=-Infinity,left=Infinity,right=-Infinity,saddle=-Infinity;
    for(let i=0;i<b.p.length;i+=3) {
      const x=b.p[i],y=b.p[i+1],z=b.p[i+2];
      nose=Math.min(nose,z); tail=Math.max(tail,z);
      if(Math.abs(x)<.025 && z>.19 && z<.26)saddle=Math.max(saddle,y);
      if(Math.abs(y-d.barY)<.035 && Math.abs(z-d.barZ)<.06){
        left=Math.min(left,x); right=Math.max(right,x);
      }
    }
    close(tail-nose,d.length,.002,label+'overall length');
    profile(b,d,label);
    close(saddle,d.seat,.004,label+'saddle hollow');
    close(right-left,d.bars,.012,label+'bars including rounded grip ends');
  }
}

function support(b,p,label) {
  const side=p.stand==='side';
  const front=wheel(b,true),rear=wheel(b,false);
  close(front.low,0,.0001,label+'front contact');
  close(rear.low,side?0:.024,.0005,label+'rear contact');
  close(front.turn,p.turn,.006,label+'fork swivel');
  close(rear.turn,0,.001,label+'fixed rear axle');
  assert.ok(side?rear.x<-.01:Math.abs(rear.x)<.001,label+'stand lean');
  assert.equal(b.contacts.feet.length,side?1:2);
  for(const [x,,z] of b.contacts.feet) {
    let low=Infinity;
    for(let i=0;i<b.p.length;i+=3) {
      if(Math.abs(b.p[i]-x)<.05 && Math.abs(b.p[i+2]-z)<.05)low=Math.min(low,b.p[i+1]);
    }
    close(low,0,.0001,label+'stand foot');
  }
}

// Sweep from left to right through the kerb row. Each triangle contributes
// its entire X range to every cell in its projected YZ bounding rectangle.
// Inflate by 5 mm on both axes. Two surfaces closer than 10 mm would then
// share a cell and fail the X test. Union all three levels per bike before
// advancing, so adjacent bikes can switch levels at different distances.
const pad=.005, scale=80, start=NIGHT.walkEnd-.02;
const stride=Math.ceil((NIGHT.kerb-start+.02)*scale);
const cells=stride*Math.ceil(1.7*scale);
const occupied=new Float64Array(cells).fill(-Infinity),owner=new Float64Array(cells);
const lo=new Float64Array(cells),hi=new Float64Array(cells);
const fleet=parkedFleet().sort((a,b)=>a.x-b.x);
const models=new Map();
const tri=new Triangle();
let row=0,solo=0;
for(const p of fleet) {
  lo.fill(Infinity); hi.fill(-Infinity);
  const single=p.z<NIGHT.walkEnd;
  if(single)solo++; else row++;
  const [x0,x1,z0,z1]=single?nightBoxes.at(-1):[-Infinity,Infinity,NIGHT.walkEnd,NIGHT.kerb];
  const co=Math.cos(p.yaw),si=Math.sin(p.yaw);
  // The footage sees the front wheels from inside the lobby.
  // A diagonal pair still needs both tails toward the road.
  if(!single)assert.ok(co>.8,'backwards parking at '+p.x);
  const tree=streetTrees.reduce((a,t)=>Math.abs(t-p.x)<Math.abs(a-p.x)?t:a);
  const drainX=tree-NIGHT.drainOffset;
  const drain=new Box3(
    new Vector3(drainX-NIGHT.drainW/2-.002,-.01,NIGHT.kerb-NIGHT.drainInset-.003),
    new Vector3(drainX+NIGHT.drainW/2+.002,.028,NIGHT.kerb));
  for(const lod of levels) {
    const label=p.type+' at '+p.x+' LOD '+lod+' ';
    const key=[p.type,p.stand,p.turn,p.kit,lod].join('/');
    if(!models.has(key)){
      const b=stepThrough(p.type,lod,p);
      support(b,p,label);
      assert.equal(b.n.length,b.p.length,label+'normal count');
      for(let i=0;i<b.n.length;i+=3) {
        const m=b.n[i]**2+b.n[i+1]**2+b.n[i+2]**2;
        if(!(Math.abs(m-1)<1e-4))assert.fail(label+'invalid normal '+i/3);
      }
      models.set(key,{points:new Float32Array(b.p),indices:new Uint32Array(b.i)});
    }
    const {points,indices}=models.get(key),v=points.slice();
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
    for(let k=0;k<v.length;k+=3) {
      const x=v[k]=p.x+co*points[k]+si*points[k+2];
      const z=v[k+2]=p.z-si*points[k]+co*points[k+2];
      minX=Math.min(minX,x); maxX=Math.max(maxX,x);
      minY=Math.min(minY,v[k+1]); maxY=Math.max(maxY,v[k+1]);
      minZ=Math.min(minZ,z); maxZ=Math.max(maxZ,z);
    }
    assert.ok(minY>=-.0001 && maxY<1.68,label+'pavement and grid limits');
    assert.ok(minX>=x0 && maxX<=x1 && minZ>=z0 && maxZ<=z1,label+'inside parking strip');
    if(single)continue;
    for(const t of streetTrees)assert.ok(minX>t+.45 || maxX<t-.45,label+'tree trunk');
    for(let j=0;j<indices.length;j+=3) {
      const a=3*indices[j],b=3*indices[j+1],c=3*indices[j+2];
      const left=Math.min(v[a],v[b],v[c]),right=Math.max(v[a],v[b],v[c]);
      const bottom=Math.min(v[a+1],v[b+1],v[c+1]),top=Math.max(v[a+1],v[b+1],v[c+1]);
      const near=Math.min(v[a+2],v[b+2],v[c+2]),far=Math.max(v[a+2],v[b+2],v[c+2]);
      // Paving stones and grate dimensions in night/groundtrim.js.
      if(bottom<.082 && far>10.16 && near<11.64)
        assert.ok(left>tree+.714 || right<tree-.714,label+'tree well');
      if(bottom<.022)assert.ok(far<NIGHT.kerb-.06,label+'kerb bevel');
      if(bottom<drain.max.y && far>drain.min.z && right>drain.min.x && left<drain.max.x) {
        tri.a.fromArray(v,a); tri.b.fromArray(v,b); tri.c.fromArray(v,c);
        assert.ok(!drain.intersectsTriangle(tri),label+'grate');
      }
      const first=Math.floor((bottom+.02-pad)*scale),last=Math.floor((top+.02+pad)*scale);
      const l=Math.floor((near-start-pad)*scale),r=Math.floor((far-start+pad)*scale);
      for(let y=first;y<=last;y++)for(let k=y*stride+l;k<=y*stride+r;k++) {
        lo[k]=Math.min(lo[k],left);
        hi[k]=Math.max(hi[k],right);
      }
    }
  }
  for(let k=0;k<cells;k++) {
    if(lo[k]-occupied[k]<2*pad)
      assert.fail('Scooters at '+owner[k]+' and '+p.x+' too close near Y '+(Math.floor(k/stride)/scale-.02)+' Z '+(k%stride/scale+start));
    if(hi[k]>occupied[k]){occupied[k]=hi[k]; owner[k]=p.x;}
  }
}
assert.ok(row>40 && solo===1);
console.log(row+' kerb scooters and one under the arcade passed dimensions, support and clearance checks across all detail levels.');
