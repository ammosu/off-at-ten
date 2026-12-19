import { parking } from './kerb.js';
import { vehicleFinish } from './bodywork.js';
import { scooterFinish } from './scooter-finish.js';
import { movingVehicles } from './traffic.js';

export function transport(parent,lights) {
  const finish = vehicleFinish(lights);
  const enamel = scooterFinish(lights);
  const detail = parking(parent,enamel);
  const update = movingVehicles(parent,finish,lights,enamel);
  return (t,q,pose)=>{
    detail(q,pose);
    update(t,q,pose);
  };
}
