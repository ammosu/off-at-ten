import { parking } from './scooters.js';
import { vehicleFinish } from './bodywork.js';
import { movingVehicles } from './traffic.js';

export function transport(parent,lights) {
  const finish = vehicleFinish(lights);
  const detail = parking(parent,finish);
  const update = movingVehicles(parent,finish,lights);
  return (t,q,pose)=>{
    detail(q,pose);
    update(t,q,pose);
  };
}
