import * as T from 'three';
import { floorSupport } from './contact.js';
import { floorLight } from './illumination.js';
import { fade } from './shape.js';

// Short cross sections through heel, waist, ball and toe, in metres along
// the bind-pose +X axis. The heel of the court shoe is a separate pad.
// Indices are found once on the supplied soles, without using a motion
// phase, an assumed ankle height or any change to the rig.
const sections = {
  a: [-.068,.001,.082,.132],
  b: [-.076,-.012,.051,.118]
};

export function outsole(mesh,id,height) {
  const pos = mesh.geometry.attributes.position;
  const samples = [], sole = [];
  for (const side of [-1,1]) {
    for (const x of sections[id]) {
      let bottom = Infinity;
      const slice = [];
      for (let i=0;i<pos.count;i++) {
        if (side*pos.getZ(i)<0 || Math.abs(height*pos.getX(i)-x)>.014) continue;
        slice.push(i);
        bottom = Math.min(bottom,pos.getY(i));
      }
      const low = slice.filter(i => (pos.getY(i)-bottom)*height < .009);
      low.sort((i,j) => pos.getZ(i)-pos.getZ(j));
      samples.push(low);
      sole.push(new T.Vector4());
    }
  }
  const v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
  function update(ground) {
    // Project both sides of each section. Use the lowest intervening
    // vertex so a rolling foot keeps contact until that section lifts.
    for (let i=0;i<samples.length;i++) {
      const ids = samples[i];
      let base = Infinity;
      for (let j=0;j<ids.length;j++) {
        mesh.getVertexPosition(ids[j],v).applyMatrix4(mesh.matrixWorld);
        base = Math.min(base,v.y);
        if (j===0) a.copy(v);
        if (j===ids.length-1) b.copy(v);
      }
      const radius = .5*Math.hypot(a.x-b.x,a.z-b.z);
      sole[i].set((a.x+b.x)*.5,(a.z+b.z)*.5,Math.max(0,base-ground),radius);
    }
  }
  return {sole,update};
}

const vertexShader = `
  varying vec2 room;
  void main() {
    vec4 p = modelMatrix*vec4(position,1.);
    room = p.xz;
    gl_Position = projectionMatrix*viewMatrix*p;
  }
`;

const fragmentShader = `
  varying vec2 room;
  uniform vec3 support;
  uniform vec4 sole[8];
  uniform vec4 spread, knees;
  uniform vec2 hips;
  uniform float splitHeel;
  ${floorSupport}

  // Signed distance to the projected sole. Both the contact edge and the
  // larger soft lobe open out and fade with the local clearance.
  float pad(vec2 p,vec4 a,vec4 b) {
    vec2 ab = b.xy-a.xy;
    float t = clamp(dot(p-a.xy,ab)/max(.000001,dot(ab,ab)),0.,1.);
    vec4 s = mix(a,b,t);
    float h = s.z;
    float d = max(0.,length(p-s.xy)-s.w);
    float nearEdge = exp(-d/(.013+h*.7)-h*53.);
    float u = d/(.083+h*.68);
    // Solid angle falls off more slowly than the narrow contact line.
    // At 10 cm clearance the foot still blocks part of a ceiling panel.
    float soft = exp(-u*u)/(1.+32.*h*h);
    return .55*nearEdge+.301*soft;
  }
  float foot(vec2 p,vec2 knee,vec4 heel,vec4 waist,vec4 ball,vec4 toe) {
    float fore = max(pad(p,waist,ball),pad(p,ball,toe));
    float contact = max(fore,pad(p,heel,mix(waist,heel,splitHeel)));
    // Even the high foot blocks a large solid angle just below it.
    vec3 ankle = mix(heel.xyz,waist.xyz,.62);
    vec2 delta = (p-mix(ankle.xy,knee,.41)-spread.xy*.29)/(.179+.39*ankle.z);
    float calf = .163*exp(-dot(delta,delta)-ankle.z*2.5);
    return contact+(1.-contact)*calf;
  }

  void main() {
    if (!solid(room)) discard;
    float a = foot(room,knees.xy,sole[0],sole[1],sole[2],sole[3]);
    float b = foot(room,knees.zw,sole[4],sole[5],sole[6],sole[7]);
    vec2 centre = room-hips;
    vec2 d = (centre-spread.xy)/spread.z;
    float torso = spread.w*(.68*exp(-dot(d,d))+.32*exp(-dot(centre,centre)*6.));
    float light = (1.-a)*(1.-b)*(1.-torso);
    light = mix(light,1.,smoothstep(1.11,1.29,max(abs(centre.x),abs(centre.y))));
    gl_FragColor = vec4(vec3(light),1.);
    #include <colorspace_fragment>
  }
`;

// A separate receiver so the direct first-person view retains contact
// even when the model is hidden. The front faces point up, away from the
// reflected camera below the marble. No second model or depth capture.
export function grounding(parent,mesh,id,height,facade) {
  const {sole,update} = outsole(mesh,id,height);
  const support = new T.Vector3();
  const hips = new T.Vector2(), spread = new T.Vector4(), knees = new T.Vector4();
  const left = mesh.skeleton.getBoneByName('L_Thigh');
  const right = mesh.skeleton.getBoneByName('R_Thigh');
  const leftKnee = mesh.skeleton.getBoneByName('L_Calf');
  const rightKnee = mesh.skeleton.getBoneByName('R_Calf');
  const chest = mesh.skeleton.getBoneByName('Spine02');
  const wrist = mesh.skeleton.getBoneByName('L_Hand');
  const knuckle = mesh.skeleton.getBoneByName('L_Mid1');
  const material = new T.ShaderMaterial({
    name:'Visitor · ground contact',
    uniforms:{
      sole:{value:sole},support:{value:support},splitHeel:{value:id==='b'?1:0},
      hips:{value:hips},spread:{value:spread},knees:{value:knees}
    },
    transparent:true, depthWrite:false, blending:T.MultiplyBlending, premultipliedAlpha:true,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
    vertexShader,fragmentShader
  });
  const shadow = new T.Mesh(new T.PlaneGeometry(2.6,2.6).rotateX(-Math.PI/2),material);
  shadow.name = 'Visitor · ground contact';
  shadow.visible = false;
  parent.add(shadow);
  return (root,frame) => {
    shadow.visible = frame.mode!=='title';
    if (!shadow.visible) {
      facade.chest.w = facade.palm.w = 0;
      return;
    }
    const {ground,inCar} = root, lift = frame.sceneLift ?? frame.lift;
    update(ground);
    const a=left.matrixWorld.elements, b=right.matrixWorld.elements;
    hips.set(.5*(a[12]+b[12]),.5*(a[14]+b[14]));
    const l=leftKnee.matrixWorld.elements, r=rightKnee.matrixWorld.elements;
    knees.set(l[12],l[14],r[12],r[14]);
    const aligned = Math.abs(ground-lift.y)<.002;
    floorLight(spread,hips.x,hips.y,ground,aligned?lift.door:0);
    support.set(+aligned,+(Math.abs(ground)>.5),+(!inCar||lift.door>0));
    shadow.position.set(hips.x,ground+.0017,hips.y);

    // The call station is set into the stone at z = 0. A palm close to
    // it intercepts a much wider angle of light than a distant torso.
    const c=chest.matrixWorld.elements;
    const w=wrist.matrixWorld.elements, k=knuckle.matrixWorld.elements;
    const gap = (w[14]+k[14])*.5;
    facade.chest.set(c[12],c[13],c[14],fade(0,.19,c[14])*fade(.92,.24,c[14]));
    facade.palm.set((w[12]+k[12])*.5,(w[13]+k[13])*.5,gap,
      fade(0,.043,gap)*fade(.37,.038,gap));
  };
}
