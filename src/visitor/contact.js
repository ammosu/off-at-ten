import * as T from 'three';
import { D } from '../dimensions.js';
import { NIGHT } from '../night/plan.js';
import { J } from './pattern.js';

// Shared receiver mask for the articulated and scanned shoes.
export const floorSupport = `
      // The rear wall, entrance, threshold gap and out-of-service shaft
      // interrupt the ground plane. Neither sill bridges the shaft gap.
      bool solid(vec2 p) {
        if(p.y<0.) {
          bool deck=support.x>.5&&abs(p.x)<${D.carW/2}&&p.y>${D.rear}&&p.y<=${D.front};
          bool stair=support.y>.5&&p.x>${D.officeX}&&p.x<${D.stairX}&&p.y>-2.9;
          bool sill=abs(p.x)<${D.doorW/2}&&(p.y>${D.landingSill}||
            (support.x>.5&&p.y>${D.front}&&p.y<${D.carSill}));
          bool parked=abs(p.x+${D.spacing.toFixed(3)})<${D.doorW/2}&&p.y>${D.landingSill};
          return deck || (support.z>.5&&(stair||sill||parked));
        }
        if(support.z<.5)return false;
        if(support.y>.5)return p.x>${D.officeX}&&p.x<${D.hallRight}&&p.y<${D.hallBack};
        return p.y>${NIGHT.glass}||(p.x>${NIGHT.minX}&&p.x<${NIGHT.maxX});
      }
`;

// Two sole-aligned quads in a single reflection-only draw. Projecting the
// tilted outsole lets the shadow open up under the heel before the toe.
export function footContact(body, bones) {
  const geometry=new T.BufferGeometry();
  const corners=[-1,0,-1, -1,0,1, 1,0,1, 1,0,-1];
  geometry.setAttribute('position',new T.Float32BufferAttribute(corners.concat(corners),3));
  geometry.setIndex([0,1,2, 0,2,3, 4,5,6, 4,6,7]);
  geometry.computeVertexNormals();
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),1.14);
  const support=new T.Vector3();
  const material=new T.ShaderMaterial({
    uniforms:{
      sole:{value:[bones[J.leftLeg+2],bones[J.rightLeg+2]]},support:{value:support}
    },
    transparent:true, depthWrite:false,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
    vertexShader:`
      uniform mat4 sole[2];
      varying vec2 room, local;
      varying float gap;
      void main() {
        local=position.xz*vec2(.49,.582);
        vec4 foot=sole[gl_VertexID/4]*vec4(local.x,-.082,local.y-.052,1.);
        gap=max(0.,foot.y);
        foot.y=.0017;
        vec4 world=modelMatrix*foot;
        room=world.xz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader:`
      uniform vec3 support;
      varying vec2 room, local;
      varying float gap;
      ${floorSupport}
      void main() {
        if(!solid(room))discard;
        vec2 d=abs(local)-vec2(.016,.083);
        float outside=max(0.,length(max(d,0.))-.034);
        float contact=.58*exp(-outside*57.-gap*49.);
        vec2 soft=local/vec2(.157+gap,.238+gap);
        float penumbra=.38*exp(-dot(soft,soft)-gap*8.);
        vec2 shade=local/vec2(.269,.323);
        float diffuse=.21*exp(-dot(shade,shade)-gap*4.);
        float alpha=1.-(1.-contact-penumbra)*(1.-diffuse);
        gl_FragColor=vec4(.006,.004,.008,alpha);
        #include <colorspace_fragment>
      }`
  });
  const shadow=new T.Mesh(geometry,material);
  shadow.name='Visitor · shoe contact';
  body.add(shadow);
  return ({ground,inCar},lift)=>{
    const aligned=Math.abs(ground-lift.y)<.002;
    support.set(+aligned,+(Math.abs(ground)>.5),+(!inCar||lift.door>0));
  };
}
