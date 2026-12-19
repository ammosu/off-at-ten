import {Matrix4,Color,DynamicDrawUsage} from 'three';
import {instances} from './bodywork.js';
import {parkedGeometry,parkedMaterial} from './scooter-screen.js';
import {stepThrough} from './scooters.js';
import {emitters} from './scooter-lamps.js';
import {NIGHT,streetTrees} from './plan.js';
import {Pools} from './pools.js';

// Main two runs from the last turn. Axle midpoint X, Z offset from
// the painted bay, heading, shape, enamel, swivel and personal kit.
// The glazed lobby faces the fronts. The white and black pair sit
// diagonally at the tree, while the blue one across the gap sits square.
// A left turn of .5 radians marks a machine on its side stand.
const near=[
  [-1.315,.103,.453,'sport',0xe9e6de,.24],
  [-1.988,.099,.356,'commuter',0x212328,.5,'helmet'],
  [-2.74,.055,.146,'electric',0xffdf13,.08],
  [-3.444,-.037,.081,'electric',0x16171e,-.19,'box'],
  [-4.079,.024,.192,'commuter',0x85858a,.5,'rack'],
  [-4.803,.085,.287,'sport',0xf3f1eb,.24,'bag'],
  [-5.396,.091,.218,'city',0x262527,.5,'basket'],
  [-6.125,-.028,.107,'commuter',0x6d202a,.08,'screen'],
  [-6.841,.063,.112,'electric',0x1d1d22,-.19,'spare'],
  [-7.475,-.031,-.026,'city',0xbcbdbb,.24,'mesh']
];
const across=[
  [1.153,.012,.095,'commuter',0x172fa4,.24,'signal'],
  [1.806,.098,-.019,'city',0xbab8b5,.5,'phone'],
  [2.475,.022,.123,'electric',0xffefbe,.08,'pair'],
  [3.052,.106,.02,'city',0x84202b,.08,'mesh'],
  [3.712,-.059,.053,'city',0x991e25,-.19],
  [4.384,.065,-.029,'commuter',0xf0efee,.24,'lit'],
  [5.122,-.029,-.093,'commuter',0x363738,-.19,'box'],
  [5.941,.101,.071,'city',0xa5a1a3,.08,'spare'],
  [6.747,-.08,-.043,'sport',0x191b1b,.5,'cape'],
  [7.316,.068,.041,'commuter',0xc4c4bf,.08,'screen']
];

const types=['commuter','sport','city','commuter','electric','city','sport','commuter','city','commuter'];
// Warm and cool silvers, off-white, graphite and a few oxidised reds.
// Keep the single yellow and cobalt finishes for the two runs by the tree.
const paint=[
  0x212126,0xb8b9bc,0x621d2a,0x181919,0xe4e4df,
  0x777673,0xeae8e3,0x201d22,0xc1c1c1,0x313037,
  0xb0afab,0xc4c4c2,0x202022,0x862429,0x815456,
  0xdcdcd9,0x363635,0x70212a,0xe9e9e4,0x303236
];
const extras=['mesh','cape','spare','screen',null,'basket',null,'rack','phone','helmet'];
export function parkedFleet() {
  const out=[];
  function add(x,z,yaw,type,color,turn,kit) {
    const stand=turn===.5?'side':'centre';
    out.push({x,z,yaw,type,color,stand,turn,kit});
  }
  for(const [x,dz,yaw,type,c,t,kit] of [...near,...across])add(x,NIGHT.bay+dz,yaw,type,c,t,kit);
  for(const row of [0,1,4])for(let j=0;j<10;j++){
    const v=row*11+j, k=(v*7)%10;
    // Leave space to the rider's left for the leaned bars and mirror.
    const lean=k%4===1?.109:0;
    const x=streetTrees[row]-1.036-.718*j+.017*Math.sin(1.76*v)+lean;
    const z=NIGHT.bay+(row===0&&j===1?-.031:.024+.088*Math.sin(2.24*v));
    const yaw=.105*Math.cos(.737*v)+.052*Math.sin(.318*v);
    add(x,z,yaw,types[k],paint[(k+row*9)%paint.length],[.08,.5,.24,-.19][k%4],extras[k]);
  }
  add(1.597,7.469,.114,'sport',0xc8c7c6,.08,'strap');
  return out;
}

function shadeBike(shade,p,b) {
  const {x,z,yaw,turn}=p;
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const world=([a,,d])=>[x+c*a+s*d,z-s*a+c*d];
  const open=x>.83&&x<3.85&&z>9.6?.76:1;
  shade.ellipse(x,z,1.14,2.403,yaw,.771*open);
  shade.ellipse(x,z,.624,1.871,yaw,.461*open);
  shade.ellipse(x+.23,z+.18,1.144,2.366,yaw-.07,.341*open);
  shade.ellipse(x-.236,z+.212,1.42,2.22,yaw+.131,.29*open);
  for(const pt of b.contacts.feet) {
    shade.ellipse(...world(pt),.218,.234,yaw,.83);
    shade.ellipse(...world(pt),.093,.107,yaw,.99);
  }
  for(const id of ['front','rear']) {
    const pt=b.contacts[id],angle=yaw+(id==='front'?turn:0);
    const [u,v]=world(pt);
    shade.ellipse(u-.067,v-.078,.388,.797,angle+.41,.582);
    shade.ellipse(u,v,.391,.562,angle,.91);
    shade.ellipse(u,v,.184,.294,angle,pt[1]>.01?.63:.996);
    if(pt[1]<.01)shade.ellipse(u,v,.113,.153,angle,.98);
  }
}

function lamps(glow,{x,z,yaw},points) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  for(const [lamp,[u,y,v]] of Object.entries(points)){
    const a=x+c*u+s*(v-.037), d=z-s*u+c*(v-.037);
    if(lamp==='head'){
      glow.halo(a,y,d,2.49,1.84,0xffceb5,.71);
      glow.halo(a,y,d,.393,.38,0xffead4,1.557);
      glow.ellipse(x-.19,z-1.57,1.01,2.48,.061,.181,.006,0xffdfbd);
    } else {
      glow.halo(a,y,d,.337,.31,0xff8320,.416);
      glow.halo(a,y,d,.116,.214,0xffa028,.31);
      glow.halo(a,y,d,.073,.113,0xffad21,.26);
    }
  }
}

// Only repack when a machine crosses a detail boundary. A distant
// instance can share geometry with another bay without making the close
// example render at the lower resolution, or vice versa.
function groupBikes(parent,finish,bikes,shade,glow) {
  const p=bikes[0];
  const levels=[0,1,2].map(lod=>{
    const b=stepThrough(p.type,lod,p);
    if(!lod)for(const bike of bikes){
      shadeBike(shade,bike,b);
      if(p.kit==='lit'||p.kit==='signal')lamps(glow,bike,emitters(b));
    }
    return parkedGeometry(b);
  });
  const poses=bikes.map(({x,z,yaw,color})=>[x,z,yaw,color]);
  const material=parkedMaterial(finish,levels[0]);
  const label='Night / Parked scooters '+p.type;
  if(bikes.length===1) {
    const mesh=instances(parent,levels[2],material,label,poses);
    return ()=>{mesh.geometry=levels[p.lod];};
  }
  const matrix=new Matrix4(),tint=new Color();
  const rows=levels.map(level=>{
    const mesh=instances(parent,level,material,label,poses);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    return mesh;
  });
  return ()=>{
    for(const mesh of rows)mesh.count=0;
    for(const {lod,x,z,yaw,color} of bikes) {
      const mesh=rows[lod], i=mesh.count++;
      mesh.setMatrixAt(i,matrix.makeRotationY(yaw).setPosition(x,0,z));
      mesh.setColorAt(i,tint.set(color));
    }
    for(const mesh of rows) {
      mesh.visible=mesh.count>0;
      if(!mesh.visible)continue;
      mesh.computeBoundingSphere();
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
  };
}

export function parking(parent,finish) {
  const shade=new Pools(), glow=new Pools(true), groups=new Map();
  for(const p of parkedFleet()){
    const key=[p.type,p.turn,p.kit].join('/');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(p);
  }
  const rows=Array.from(groups.values(),bikes=>({
    bikes,update:groupBikes(parent,finish,bikes,shade,glow)
  }));
  shade.finish(parent,'Night / Contact shadows');
  glow.haze(3.376,.794,10.643,4.149,3.547,0xffbd89,.272);
  glow.haze(2.139,.563,10.438,5.581,3.826,0xffbb83,.081);
  glow.finish(parent,'Night / Ignition');
  function detail(q,pose) {
    const near=[0,2.35,3.16][q], far=[4.95,7.1,9.63][q];
    const x=pose?.x??0,z=pose?.z??4;
    for(const {bikes,update} of rows){
      let changed=false;
      for(const p of bikes) {
        const r=(p.x-x)**2+(p.z-z)**2;
        const lod=r<near*near?2:r<far*far?1:0;
        if(p.lod!==lod){p.lod=lod;changed=true;}
      }
      if(changed)update();
    }
  }
  detail(2);
  return detail;
}
