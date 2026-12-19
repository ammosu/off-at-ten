import * as T from 'three';
import {instances} from './bodywork.js';
import {car} from './car-panels.js';
export {car};
import { roadBike, rides } from './road-bike.js';
import { Pools } from './pools.js';
import { traffic, NIGHT } from './plan.js';

function halos(shadow,halo,bike) {
  const scooter=!!bike;
  const scale=scooter ? .44 : 1;
  shadow.ellipse(0,0,6.17*scale,3.42*scale,0,.911,.005);
  shadow.ellipse(0,0,5.86*scale,2.79*scale,0,.94,.005);
  shadow.ellipse(0,0,4.98*scale,2.09*scale,0,.941,.005);
  for(const axle of [-1,1]){
    if(scooter) {
      const x=axle>0?-bike.profile.front:-bike.profile.rear;
      shadow.ellipse(x,0,.59,.38,0,.87,.0055);
      shadow.ellipse(x,0,.29,.21,0,.97,.0055);
    } else for(const side of [-1,1]){
      shadow.ellipse(axle*1.445,side*.775,.723,.446,0,.964,.0055);
      shadow.ellipse(axle*1.445,side*.63,1.602,1.223,0,.819,.0055);
      shadow.ellipse(axle*1.445,side*.775,.611,.471,0,.97,.0055);
      shadow.ellipse(axle*1.445,side*.775,.417,.277,0,.987,.0055);
    }
  }
  if(scooter) {
    const {head,stop}=bike.lights;
    const twin=bike.profile.type==='sport';
    halo.halo(-head[2]+.067,head[1],0,1.27,.931,0xffe9bf,.96);
    for(const side of twin?[-1,1]:[0]){
      halo.halo(-head[2]+.042,head[1],side*.117,.419,.257,0xffedd7,1.31);
    }
    halo.halo(-stop[2]-.043,stop[1],0,1.08,.714,0xff2323,.59);
    halo.halo(-stop[2]-.026,stop[1],0,.396,.27,0xff2a1e,.81);
  } else for(const side of [-1,1]) {
    halo.halo(2.276,.654,side*.658,1.931,1.51,0xffe7ca,.652);
    halo.halo(2.286,.654,side*.637,.692,.39,0xf6fcff,.98);
    halo.halo(-2.284,.844,side*.735,1.24,.721,0xff282a,.31);
    halo.ellipse(2.491,side*.753,2.33,1.9,-side*.11,.063,.008,0xffe0b1);
    halo.ellipse(-2.394,side*.613,1.925,.91,0,.181,.009,0xff3924);
  }
  halo.ellipse(3.311*scale,0,3.35,2.338*scale,0,.061,.006,0xffe3ba);
  halo.ellipse(-2.27*scale,0,1.23,2*scale,0,.087,.006,0xff241e);
}

// Each moving vehicle contributes a short run to both batches. Bake the
// fixed rotation, height and lateral offset once, then update only X at
// runtime. This keeps the light fields in two draws across all lanes.
function movingBatch(parent,pool,name,starts,fleet) {
  const mesh=pool.finish(parent,name);
  // Keep these two moving batches ahead of the fixed pools (-3 and 5).
  // Otherwise Three sorts by the first frame's cached bounding sphere,
  // so loading directly on the street can change half-float rounding.
  mesh.renderOrder=pool.glow?4:-4;
  mesh.frustumCulled=false;
  const pos=mesh.geometry.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  const base=new Float32Array(pos.count), lateral=new Float32Array(pos.count);
  starts.push(pos.count);
  for(let k=0;k<fleet.length;k++){
    const {chassis,direction,wagon}=fleet[k],s=chassis.scale.x;
    for(let i=starts[k];i<starts[k+1];i++){
      const x=pos.getX(i), y=pos.getY(i);
      base[i]=(wagon ? compactAxle(x) : x)*direction*s;
      pos.setY(i,(wagon&&y>.7 ? y+.071 : y)*s+chassis.position.y);
      lateral[i]=chassis.position.z+pos.getZ(i)*direction*s;
      pos.setZ(i,lateral[i]);
    }
  }
  return ()=>{
    for(let k=0;k<fleet.length;k++){
      const {chassis,scooter,direction}=fleet[k];
      const offset=chassis.visible?chassis.position.x:500;
      const lean=scooter?direction*Math.sin(chassis.rotation.x):0;
      for(let j=starts[k];j<starts[k+1];j++){
        pos.setX(j,base[j]+offset);
        if(scooter&&pool.glow)pos.setZ(j,lateral[j]+(pos.getY(j)-chassis.position.y)*lean);
      }
    }
    pos.needsUpdate=true;
  };
}

// Shorten the wheelbase at the centre of the doors so the lights, tyres
// and fender profiles retain their shape. The garage keeps the long body.
function compactAxle(x) {
  return x-.109*Math.max(-1,Math.min(1,x/.983));
}

export function movingVehicles(parent,finish,lights,scooterFinish) {
  const forms={wagon:car(true),saloon:car(false)};
  const compact={wagon:car(true,true),saloon:car(false,true)};
  // The passing wagon has a taller cabin than the cars in the garage.
  // Lift the shoulder above the axles on both levels of detail.
  for(const model of [forms.wagon,compact.wagon]) {
    const {position:p,normal}=model.attributes;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      const v=Math.max(0,Math.min(1,(y-.7)/.36));
      const ax=Math.abs(p.getX(i))<.983 ? 1-.109/.983 : 1;
      const ay=1+.113*6*v*(1-v)/.36;
      const x=normal.getX(i)/ax, h=normal.getY(i)/ay, z=normal.getZ(i);
      const r=Math.hypot(x,h,z)||1;
      normal.setXYZ(i,x/r,h/r,z/r);
      p.setX(i,compactAxle(p.getX(i)));
      p.setY(i,y+.113*v*v*(3-2*v));
    }
  }
  const shadow=new Pools(), halo=new Pools(true), lightStarts=[], shadowStarts=[];
  let nextRide=0;
  const fleet=traffic(0).map(({type,scooter,velocity,z,col,jacket})=>{
    const chassis=new T.Group();
    const [shape,passenger]=scooter?rides[nextRide++]:[];
    const model=scooter?roadBike(shape,1,jacket,passenger):forms[type];
    const small=scooter?roadBike(shape,0,jacket,passenger):compact[type];
    const mesh=instances(chassis,model,scooter?scooterFinish:finish,'Night / '+type,
      [[0,0,scooter?-Math.PI/2:0,col]]);
    // Give the tinted windows a complete depth quad before occlusion
    // by the parked row. ANGLE's single-sample path otherwise occasionally
    // shades edge fragments slightly differently across repeated seeks.
    mesh.renderOrder=-1;
    lightStarts.push(halo.positions.length/3);
    shadowStarts.push(shadow.positions.length/3);
    const bike=scooter?model.userData:null;
    halos(shadow,halo,bike);
    chassis.rotation.set(0,velocity<0?Math.PI:0,0,'YXZ');
    chassis.position.z=z;
    chassis.position.y=NIGHT.roadY;
    chassis.scale.setScalar(scooter ? 1 : type==='wagon' ? .876 : .915);
    parent.add(chassis);
    return {chassis,mesh,model,small,scooter,bike,wagon:type==='wagon',direction:Math.sign(velocity)};
  });
  const fixtures=fleet.map(v=>v.bike?.lights);
  const contact=movingBatch(parent,shadow,'Night / Traffic shadow',shadowStarts,fleet);
  const beams=movingBatch(parent,halo,'Night / Headlights and tail lights',lightStarts,fleet);
  return (t,quality,pose)=>{
    const positions=traffic(t);
    lights?.read(positions,quality,fixtures);
    const range=[6,10.5,16.5][quality];
    positions.forEach(({x,z},i)=>{
      const {chassis,mesh,model,small}=fleet[i];
      chassis.position.x=x;
      if(fleet[i].scooter){
        // A shallow bend across the avenue and small independent balance
        // corrections. Rotate around the tyre contact line in local space.
        const bend=Math.sin((x+3.7)*.148);
        const sway=Math.sin(x*.689+i*2.15);
        chassis.rotation.x=.038*bend* fleet[i].direction+.009*sway;
      }
      chassis.visible=Math.abs(x)<(quality===0?34:55);
      const distance=Math.hypot(x-(pose?.x??0),z-(pose?.z??4));
      mesh.geometry=distance<range?model:small;
    });
    contact();beams();
  };
}
