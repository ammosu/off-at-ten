import { Plane, Box3, Vector3 } from 'three';
import { D } from './dimensions.js';

// Rays which connect the cabin and hall must pass both moving door pairs.
// Form four inward-facing half-spaces through the eye for each opening.
// A small margin covers the steel edging and the gap between the jambs.
export function doorway() {
  const pool=Array.from({length:8},()=>new Plane()),planes=[];
  const bounds=new Box3(),corner=new Vector3();
  function set(eye,lift,intoCar) {
    planes.length=0;
    const half=Math.min(D.doorW*.5,D.travel*lift.door)+.014;
    const top=lift.y+D.doorH+.021,bottom=lift.y-.021;
    bounds.min.set(-half,bottom,D.carDoorZ-.023);
    bounds.max.set(half,top,D.landingZ+.023);
    const sense=intoCar?-1:1;
    function add(a,b,c) {
      const plane=pool[planes.length];
      plane.normal.set(a,b,c);
      plane.constant=-plane.normal.dot(eye);
      planes.push(plane.normalize());
    }
    function opening(z) {
      const dist=sense*(z-eye.z);
      if(dist<=.002)return;
      add(dist,0,sense*(half+eye.x));
      add(-dist,0,sense*(half-eye.x));
      add(0,dist,sense*(eye.y-bottom));
      add(0,-dist,sense*(top-eye.y));
    }
    opening(D.landingZ);
    opening(D.carDoorZ);
    return planes;
  }
  function touches(box) {
    for(const plane of planes) {
      const {x,y,z}=plane.normal;
      corner.set(x<0?box.min.x:box.max.x,y<0?box.min.y:box.max.y,z<0?box.min.z:box.max.z);
      if(plane.distanceToPoint(corner)<0)return false;
    }
    return true;
  }
  return {set,touches,bounds};
}
