import * as T from 'three';
import { noiseSource } from '../finish.js';
import { roomLights } from './illumination.js';
import { fade } from './shape.js';
import { makeGuide, reflectance } from './reflectance.js';
import { cavity } from './cavity.js';
import { response } from './response.js';

// This order is shared with the capsule pairs below. Use world-space
// joints from the final pose, including the reach and foot constraints.
const limbs = ['L','R'].flatMap(side =>
  ['Thigh','Calf','Foot','Upperarm','Forearm','Hand'].map(bone=>side+'_'+bone)
).concat('NeckTwist01','L_Mid2','R_Mid2');

const vertexShader = `
  #include <skinning_pars_vertex>
  attribute vec4 occlusion;
  varying float blocked, contact;
  varying vec3 world, normalW, rest, obstruction;
  varying vec2 st;
  uniform vec3 joints[${limbs.length}];

  vec3 toSegment(vec3 a,vec3 b) {
    vec3 axis = b-a;
    vec3 ray = a-world;
    return ray+axis*clamp(-dot(axis,ray)/dot(axis,axis),0.,1.);
  }
  // Solid angle of the closest section of a limb on the receiving
  // hemisphere. Faces pointing away from a bone get no self-occlusion.
  float limb(vec3 ray,float radius) {
    float inv = inversesqrt(max(dot(ray,ray),radius*radius));
    float angle = radius*inv;
    return max(0.,dot(normalW,ray)*inv)*angle*angle;
  }
  float overlaps() {
    float o = limb(toSegment(.5*(joints[0]+joints[6]),joints[12]),.131);
    float legDistance = 1., handDistance = 1.;
    for (int i=0;i<=6;i+=6) {
      vec3 thigh = toSegment(joints[i],joints[i+1]);
      vec3 wrist = joints[i+5];
      vec3 hand = toSegment(wrist,mix(wrist,joints[13+i/6],1.24));
      o += max(limb(thigh,.089),limb(toSegment(joints[i+1],joints[i+2]),.065));
      o += max(limb(toSegment(joints[i+3],joints[i+4]),.068),
               limb(toSegment(joints[i+4],wrist),.052));
      legDistance = min(legDistance,length(thigh));
      handDistance = min(handDistance,length(hand));
    }
    // At contact the cloth also cuts off light grazing the fingers.
    // Both rigs have a clear gap in bind space between trousers (up
    // to .12 of stature from centre) and wrists (beyond .19).
    float arm = smoothstep(.13,.19,abs(rest.z));
    float atHip = smoothstep(.27,.34,rest.y)*(1.-smoothstep(.54,.63,rest.y));
    contact = atHip*mix(.38*(1.-smoothstep(.016,.084,handDistance)),
                        .78*(1.-smoothstep(.083,.119,legDistance)),arm);
    return o/(.97+o);
  }
  void main() {
    #include <skinbase_vertex>
    #include <beginnormal_vertex>
    #include <skinnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    rest = position;
    st = uv;
    vec4 v = modelMatrix * vec4(transformed,1.);
    world = v.xyz;
    vec3 norm = mat3(modelMatrix)*objectNormal;
    normalW = normalize(norm);
    // Rotate the local shadow with the same bones as the surface.
    // Cancel model scale while preserving the amount of occlusion.
    obstruction = mat3(modelMatrix)*mat3(skinMatrix)*occlusion.xyz/length(norm);
    blocked = occlusion.w+(1.-occlusion.w)*overlaps();
    gl_Position = projectionMatrix*viewMatrix*v;
  }
`;

const fragmentShader = `
  varying vec3 world, normalW, rest, obstruction;
  varying float blocked, contact;
  varying vec2 st;
  uniform sampler2D colour, detail;
  uniform vec2 relief;
  uniform float deck, gain;
  #define USE_NORMALMAP_TANGENTSPACE
  #include <normalmap_pars_fragment>
  ${reflectance}
  ${response}
  ${roomLights}

  void main() {
    vec3 p = world-vec3(0.,deck,0.);
    vec3 n = normalize(normalW);
    Surface surface = fabric(texture2D(colour,st).rgb,rest,texture2D(guide,st).rg);
    mat3 frame = getTangentFrame(world,n,st);
    vec3 bumps = texture2D(detail,st).xyz*2.-1.;
    bumps.xy *= relief*mix(.49,.28,surface.skin);
    n = normalize(frame*bumps);
    if (!gl_FrontFacing) n = -n;
    material = finish(surface,n,normalize(cameraPosition-world));
    float belowHead = 1.-smoothstep(.834,.877,rest.y);
    vec3 light = roomRadiance(p,n,belowHead);
    // Less diffuse light reaches the eye sockets, folds and collar.
    // Retain more fill on flesh to allow for subsurface scattering.
    light *= (1.-blocked*mix(.64,.35,surface.skin))*(1.-contact);
    float neck = (1.-smoothstep(.137,.251,length(head-p)))*belowHead;
    light *= 1.-neck*(.224+.19*max(-n.y,0.));
    light *= 1.-(.41-.26*n.y)*(1.-smoothstep(.001,.051,p.y));
    gl_FragColor = vec4(gain*light,1.);
    #include <colorspace_fragment>
  }
`;

// Only a new material, never a second model or a screen-space composite.
// Keep Three's linear sRGB decode, GLTF normal convention and skinning.
export function scanFinish(mesh,id,gain) {
  const source = mesh.material;
  const {position,normal} = mesh.geometry.attributes;
  const occlusion = cavity(position.array,normal.array,mesh.geometry.index.array);
  mesh.geometry.setAttribute('occlusion',new T.BufferAttribute(occlusion,4));
  const rig = mesh.skeleton;
  const bones = limbs.map(name=>rig.getBoneByName(name));
  const joints = bones.map(()=>new T.Vector3());
  const uniforms = {
    joints:{value:joints},
    fibres:{value:noiseSource()},
    colour:{value:source.map}, detail:{value:source.normalMap}, relief:{value:source.normalScale},
    guide:{value:makeGuide(source.map)}, blouse:{value:id==='b' ? 1 : 0},
    head:{value:new T.Vector3()}, deck:{value:0}, gain:{value:gain},
    groundLobby:{value:0}, opening:{value:0}
  };
  mesh.material = new T.ShaderMaterial({
    name:'Visitor · ceiling light', vertexShader, fragmentShader, uniforms, side:T.DoubleSide
  });

  // Locate the centre of the skull in bind space, then carry it with the
  // head bone. It shadows the neck even if the head turns across the body.
  const joint = rig.getBoneByName('Head');
  const centre = id==='a' ? new T.Vector3(.025,.919,0) : new T.Vector3(.007,.915,0);
  centre.applyMatrix4(mesh.bindMatrix).applyMatrix4(rig.boneInverses[rig.bones.indexOf(joint)]);
  return (root,frame) => {
    const y = root.ground;
    const lift = frame.sceneLift ?? frame.lift;
    for (let i=0;i<bones.length;i++)
      joints[i].setFromMatrixPosition(bones[i].matrixWorld);
    uniforms.head.value.copy(centre).applyMatrix4(joint.matrixWorld);
    uniforms.head.value.y -= y;
    uniforms.deck.value = y;
    uniforms.opening.value = Math.abs(lift.y-y)<.01 ? lift.door : 0;
    uniforms.groundLobby.value = fade(2,.5,Math.abs(y));
  };
}
