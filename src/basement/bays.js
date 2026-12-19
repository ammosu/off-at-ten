import { garage as g } from '../dimensions.js';
import { random } from '../finish.js';

const colours=[0xe1dfd6,0xb0a9a2,0x417086,0x8c1615,0x181a22,0x383336,0x283f47,0xe9e2d8,0x525969,0x5e6a6d];

// Drivers are imperfectly aligned within their painted bays, with some
// nose in and some backed in. Stop offsets refer to the bay, never the
// vehicle. The gaps are checked against the geometry in tests/garage.mjs.
export function layout(f) {
  const cars=f===-2, rnd=random(1234-f);
  const rows=cars?g.cars:g.scooters;
  const count=cars?2:6, width=g.columnPitch/count;
  const styles=cars?['wagon','saloon']:['classic','sport','box','basket'];
  const slots=[];
  for(const [row,z] of rows.entries()) {
    for(let i=-count*2;i<count*3;i++){
      const x=g.firstColumn+(i+.5)*width;
      const empty=cars?(row===0&&[-2,1,4,5].includes(i)||row===1&&i===1):
        (row===0&&[0,4,9].includes(i)||rnd()<.24);
      const dx=(rnd()-.5)*(cars?.201:.066), dz=(rnd()-.5)*(cars?.052:.165);
      const style=styles[Math.floor(rnd()*styles.length)];
      const sign=cars&&rnd()<.39?-1:1;
      const reverse=row%2===1;
      const yaw=(cars?sign*Math.PI/2:0)+(reverse?Math.PI:0)+(rnd()-.5)*(cars?.049:.142);
      const colour=colours[Math.floor(rnd()*colours.length)];
      const length=cars?g.carBay:g.scooterBay;
      const end=reverse?-1:1;
      const vehicle=empty?null:{style,x:x+dx,z:z+dz,yaw,colour};
      slots.push({id:slots.length+1,x,z,end,length,width,vehicle});
    }
  }
  return slots;
}
