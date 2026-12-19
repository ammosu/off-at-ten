import {BufferAttribute} from 'three';
import {stepThrough} from './scooters.js';
import {scooters} from '../dimensions.js';
import {commuters} from './commuters.js';
import {emitters} from './scooter-lamps.js';

// Order in the traffic loop, starting with the first motorcyclist.
// The sand jacket on the blue machine crosses at 48.343 s.
export const rides=[
  ['commuter'],['city'],['sport'],['commuter',true],
  ['electric'],['commuter'],['city'],['sport'],
  ['commuter'],['sport'],['city',true],['electric']
];

export function roadBike(type,lod,jacket,passenger) {
  const d=scooters[type];
  const b=stepThrough(type,lod,{running:true});
  const lights=emitters(b);
  commuters(b,d,lod,jacket,passenger);
  const g=b.geometry();
  // Each rolling vertex carries its own axle centre (Z, radius).
  // All the stationary surfaces use (0,0), including the calipers.
  const axle=new BufferAttribute(new Float32Array(g.attributes.position.count*2),2);
  for(const [start,end,z,r] of b.spin){
    for(let i=start;i<end;i++)axle.setXY(i,z,r);
  }
  g.setAttribute('axle',axle);
  g.userData.lights=lights;
  g.userData.profile=d;
  return g;
}
