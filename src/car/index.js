import * as THREE from 'three';
import { D } from '../dimensions.js';
import { assembly } from './assembly.js';
import { controls } from './controls.js';
import { carMaterials } from './finishes.js';
import { ceiling } from './ceiling.js';

const pi = Math.PI;

// Cross section of the folded retaining strip below each mirror. Its
// projecting shelf is seen twice, first directly and again in the glass.
function retainer(width) {
  const pos=[],normals=[],uv=[],indices=[];
  const profile=[[12.01,-2,1,0],[12,5,1,0]];
  for(const angle of [30,60,90]) {
    const a=angle*pi/180;
    profile.push([10.5+1.5*Math.cos(a),5+1.5*Math.sin(a),Math.cos(a),Math.sin(a)]);
  }
  for(const [y,z,ny,nz] of profile.slice().reverse())profile.push([-y,z,-ny,nz]);
  for (const [i,[y,z,ny,nz]] of profile.entries()) {
    for(const s of [-1,1]) {
      pos.push(s*width*.5,y*.001,z*.001);
      normals.push(0,ny,nz);
      uv.push(2.5+.5*s,0);
    }
    const k=(i-1)*2;
    if(i)indices.push(k,k+2,k+1,k+1,k+2,k+3);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return geometry;
}

function cladding(A, finish) {
  const { box, plane, rod } = A;
  const { steel, satin, carpet, laminate, dark } = finish;
  const { carW: w, carH: h, carD: d, front, rear, doorW, doorH, mirror, rail } = D;
  const z = (front + rear) * .5;
  box(carpet, w, .025, d, 0, -.0125, z);
  // A folded backing continues behind the joints. Butt joints alone can
  // leak single pixels when the camera looks along a wall at a grazing angle.
  box(dark, w+.02, .2, d+.02, 0, -.128, z);
  const low = mirror - .012;
  const mirrors = [];
  function wall(width, x, cz, angle) {
    const sx = Math.sin(angle), sz = Math.cos(angle);
    const at = (y, offset) => [x + sx * offset, y, cz + sz * offset, 0, angle];
    box(dark, width+.024, h+.024, .018, ...at(h * .5, -.012));
    plane(laminate, width, low - .04, ...at((low + .04) * .5, 0));
    A.part(retainer(width),steel,...at(mirror,0));
    box(satin, width, .04, .004, ...at(.02, 0));
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(width, h - mirror - .012),
      new THREE.MeshBasicMaterial({color:0x8b9692})
    );
    pane.position.set(x, (h + mirror + .012) * .5, cz);
    pane.rotation.y = angle;
    A.parent.add(pane);
    mirrors.push(pane);
  }
  wall(w, 0, rear, 0);
  for (const side of [-1, 1]) {
    wall(d, side * w / 2, z, -side * pi / 2);
    box(steel, .009, h - low, .009, side * (w / 2 - .004), (h + low) * .5, rear + .004);
    box(steel, .0032,h-low,.0035,side*(w/2-.0017),(h+low)*.5,front-.00165);
    const post=side*(w/2-.14);
    rod(steel,.0105,.068,post,rail-.006,rear+.034,pi/2-.158);
    A.detail(rod(steel,.0176,.004,post,rail-.011,rear+.002,pi/2));
    A.detail(rod(steel,.0144,.006,post,rail-.011,rear+.006,pi/2));
    A.detail(rod(steel,.0152,.0024,side*(w/2-.0748),rail,rear+.068,0,0,pi/2));
    box(satin,(w-doorW)/2+.008,h,.028,side*((w+doorW)/4+.004),h/2,front+.014);
    // A formed edge rather than a square-cut sheet on the opening.
    // The outside lip is flush and the inside edge stands off 3 mm.
    const bevel=new THREE.BoxGeometry(.016,doorH,.004);
    const edge=bevel.attributes.position;
    for(let i=0;i<edge.count;i++) if(side*edge.getX(i)>0 && edge.getZ(i)<0)
      edge.setZ(i,.00062);
    bevel.computeVertexNormals();
    A.part(bevel,satin,side*(doorW/2+.008),doorH/2,front-.001);
    // The transom cap tapers across each return, clearing the swivel
    // camera and leaving a narrow folded edge at the side mirror.
    const cap=new THREE.BoxGeometry((w-doorW)/2,.003,.135);
    const p=cap.attributes.position;
    for(let i=0;i<p.count;i++) if(side*p.getX(i)>0 && p.getZ(i)<0)
      p.setZ(i,.056);
    cap.computeVertexNormals();
    A.part(cap,satin,side*(w+doorW)/4,h-.0015,front-.0675);
  }
  rod(steel, .016, w - .15, 0, rail, rear + .068, 0, 0, pi / 2);
  box(satin, doorW, h - doorH, .028, 0, (h + doorH) * .5, front + .014);
  // The stainless transom returns across the front of the soffit.
  box(satin,doorW,.003,.135,0,h-.0015,front-.0675);
  tracks(A,finish);
  return mirrors;
}

function tracks(A,finish) {
  const {box}=A;
  const {steel,satin,carpet,dark}=finish;
  const {front,doorH:h,carDoorZ:z,carSill:end,travel,doorW}=D;
  // The leaf and its upper hangers slide behind the solid jambs. Extend
  // both tracks through the full stroke, including each concealed pocket.
  const span=4*travel+.06;
  const beam=(m,y,depth,a,b)=>box(m,span,depth,b-a,0,y,(a+b)*.5);
  beam(dark,h+.045,.054,z-.031,end);
  beam(satin,h+.014,.011,z-.023,z-.009);
  beam(satin,h+.014,.011,z+.009,z+.021);
  beam(satin,h+.016,.008,z+.043,z+.053);

  // The guide shoes run in the recessed black channel, between smooth
  // and fluted extrusions. The landing sills have a separate channel.
  beam(steel,-.026,.034,front-.011,end);
  beam(steel,-.005,.012,front+.003,z-.008);
  beam(steel,-.005,.012,z+.006,end-.012);
  beam(steel,-.007,.011,end-.012,end);
  box(carpet,doorW,.004,.041,0,.0004,front-.0005);
  // Folded toe guard below the outer lip. Nothing bridges the 32 mm
  // clearance, even during acceleration through an intermediate level.
  box(dark,doorW+.084,.745,.008,0,-.412,end-.008);
  box(dark,doorW+.084,.056,.008,0,-.806,end-.025,.65);
}

function leaves(parent, finish) {
  const { doorH, carDoorZ, travel } = D;
  // The overlap must cover the 4 mm running clearance even from a
  // crouched position up against the opposite jamb.
  const width=travel+.018;
  const leaves = [-1,1].map(side => {
    const leaf = new THREE.Group();
    parent.add(leaf);
    const A = assembly(leaf);
    const skin = new THREE.Mesh(
      new THREE.BoxGeometry(width,doorH-.005,.032)
        .translate(side*width/2,(doorH+.005)/2,carDoorZ),
      finish.laminate
    );
    leaf.add(skin);
    // The seals and moving track hardware share the steel draw call. A
    // second UV range distinguishes the unpolished rubber components.
    const rubber=(...args)=>{
      const uv=A.box(finish.return,...args).attributes.uv;
      for(let i=0;i<uv.count;i++) uv.setX(i,uv.getX(i)+2);
    };
    rubber(width,.0039,.021,side*width*.5,.00368,carDoorZ);
    // A dark brush strip covers the gap below the hangers. Without it
    // bare guide steel is visible between them even with both leaves shut.
    rubber(width,.0101,.005,side*width*.5,doorH+.0048,carDoorZ-.0122);
    for (const pin of [.063,travel-.068]) {
      rubber(.078,.011,.006,side*pin,-.0002,carDoorZ);
      rubber(.096,.015,.016,side*pin,doorH+.007,carDoorZ);
    }
    // The stainless safety shoe is exposed when the leaves separate and
    // sinks into its housing on contact. The rubber edge stays at x=gap/2.
    rubber(.001,doorH,.0318,side*.0005,doorH/2,carDoorZ+.0002);
    A.box(finish.return,.022,doorH,.058,side*.0118,doorH/2,carDoorZ+.014);
    rubber(.0024,doorH,.015,side*.0012,doorH/2,carDoorZ+.037);
    A.flush();
    return {leaf,skin,side};
  });
  return (fraction, edge) => {
    const travelX = travel*fraction;
    // In a free camera photograph the debug door fraction can override
    // a parked lift, whose snapshot otherwise has no exposed shoe.
    const reveal = edge || .019 * THREE.MathUtils.smoothstep(fraction,0,.008)
      * (1-THREE.MathUtils.smoothstep(fraction,.8,1));
    for(const {leaf,skin,side} of leaves) {
      leaf.position.x=travelX*side;
      skin.position.x=reveal*side;
    }
    return travelX+reveal+.001;
  };
}

export function createCar(parent, ctx) {
  const A = assembly(parent);
  const finish = carMaterials();
  const mirrors = cladding(A, finish);
  ceiling(A);
  const animateDoors = leaves(parent, finish);
  const panel = controls(A, finish);
  A.flush();
  // Rasterize the opaque lining before the overlapping steel fittings
  // in each pass. On ANGLE, batching the lining directly after the
  // trim gave unstable occlusion in an 8 × 4 tile of the second mirror.
  parent.traverse(mesh=>{
    if(mesh.material===finish.satin)mesh.renderOrder=-1;
  });
  return {
    mirrors, buttons:panel.buttons,
    update(lift,t,quality,activeButton,pose,occluder) {
      const skinX=animateDoors(lift.door,lift.edge);
      finish.update(lift,skinX,pose,occluder);
      panel.update(lift,t,activeButton);
    }
  };
}
