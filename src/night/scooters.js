import {Batch} from './batch.js';
import {scooters} from '../dimensions.js';
import {runningGear} from './scooter-gear.js';
import {frame} from './scooter-frame.js';
import {fittings} from './scooter-trim.js';
import {parkOnStand} from './scooter-stand.js';
import {belongings} from './scooter-kit.js';

export function stepThrough(type,lod=2,options={}) {
  const d=scooters[type];
  const b=new Batch(true);
  b.steer=[];
  b.spin=[];
  const polished=options.kit==='rack'||options.kit==='signal'||options.kit==='spare';
  runningGear(b,d,lod,options.running,polished,options.kit==='pair');
  const apron=frame(b,d,lod,options);
  fittings(b,d,lod,apron,options);
  if(!options.running) {
    belongings(b,d,lod,options.kit);
    parkOnStand(b,d,lod,options);
  }
  return b;
}

// The basement uses a different shader under its overhead tubes. Match
// its swatches without adding street lighting to the garage material.
const garageShapes={classic:'electric',sport:'sport',box:'commuter',basket:'city'};
const garageFinish={
  2:[.014,.013,.014],5:[.031,.030,.033],6:[.031,.024,.025],
  7:[-1,0,-1],8:[0,-1,0],9:[-1,-1,0],10:[0,-1,-1],11:[-1,0,-1]
};
export function scooterModel(style,detail=true) {
  const kit=style==='box'||style==='basket'?style:null;
  const b=stepThrough(garageShapes[style],detail?1:0,{kit});
  for(let i=0;i<b.c.length;i+=3){
    const color=garageFinish[-b.c[i]];
    if(color)for(let j=0;j<3;j++)b.c[i+j]=color[j];
  }
  return b;
}
