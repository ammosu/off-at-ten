// Launch options are also used by the render host. Keep a malformed URL
// or a partially specified camera from feeding NaNs to a WebGL uniform.
import { floors, floorY, nearestFloor } from './dimensions.js';
import { Lift } from './lift.js';

function number(value,fallback) {
  return value!=null && String(value).trim()!=='' && Number.isFinite(+value)?+value:fallback;
}
function limit(n,min,max) {
  return Math.max(min,Math.min(max,n));
}
function level(f,fallback) {
  const id=/^B[12]$/i.test(f)?-Number(f[1]):Number(f);
  return floors.includes(id)?id:fallback;
}

export const qualityIndex=(n,fallback=2)=>limit(Math.round(number(n,fallback)),0,2);
export const clipTime=t=>limit(number(t,0),0,50);

export function launch(query,defaultQuality) {
  const get=k=>query.get(k);
  const flag=(k,d=false)=>!!number(get(k),d);
  const mode=flag('explore')||flag('haunt')||get('view')==='explore'?'explore':
    query.has('cam')||query.has('floor')||query.has('liftY')?'view':
    flag('replay')||query.has('t')||query.has('freeze')||get('view')==='replay'?'replay':'title';
  const freeze=flag('freeze'), floor=level(get('floor'),10);
  const inside=flag('inside'),door=limit(number(get('door'),0),0,1);
  const carFloor=level(get('lift'),inside||door>0?floor:1);
  const t=mode==='view'?number(get('t'),0):clipTime(get('t'));
  return {
    mode,t,freeze,origin:get('origin')==='3'?3:10,hud:flag('hud',!freeze),
    quality:qualityIndex(get('q'),defaultQuality),fill:flag('fill'),
    fx:flag('fx',true),warm:flag('warm',true),
    haunt:flag('haunt'),
    explore:{floor,carFloor,inside,door,closing:flag('closing'),freeze,
      x:number(get('x')),z:number(get('z')),yaw:number(get('yaw')),pitch:number(get('pitch'))},
    view:{floor,cam:get('cam')?.split(','),door,time:t,lift:level(get('lift'),floor),
      closing:flag('closing'),liftY:number(get('liftY')),down:flag('down'),ride:flag('ride')}
  };
}

// Between stops, locate a point on an actual full-length trip. The LED,
// direction and speed are the same as they would be in Explore. A gap is
// possible only at a level landing. For a moving shot use ride=1 and a
// camera behind the car doors.
function liftAt(options,floor) {
  const y=number(options.liftY);
  if(y===undefined)return Lift.parked(level(options.lift,floor),options.door,options.closing).snapshot();
  const f=nearestFloor(y);
  if(Math.abs(floorY(f)-y)<1e-7 || y<floorY(floors[0]) || y>floorY(floors.at(-1)))
    return Lift.parked(f,options.door,options.closing).snapshot();
  const dir=options.down?-1:1;
  function trip(t) {
    const car=new Lift(floors.at(dir===1?0:-1));
    car.press(floors.at(dir===1?-1:0));
    car.step(t);
    return car;
  }
  let lo=0,hi=60;
  for(let i=0;i<36;i++){
    const t=(lo+hi)*.5;
    if(dir*(trip(t).y-y)<0)lo=t;
    else hi=t;
  }
  return trip(lo).snapshot();
}

export function photograph(options={}) {
  const landing=level(options.floor,10);
  const lift=liftAt(options,landing);
  const floor=options.ride?lift.display:landing;
  const base=options.ride?lift.y:floorY(floor);
  const defaults=options.ride?[0,1.42,-1.2,180,0,0,68]:[-1,1.42,2,0,0,0,68];
  const [x,y,z,yaw,pitch,roll,fov]=defaults.map((d,i)=>number(options.cam?.[i],d));
  return {time:number(options.time,30),floor,lift,
    pose:{x,y:base+y,z,yaw,pitch,roll,fov:limit(fov,15,145)}};
}
