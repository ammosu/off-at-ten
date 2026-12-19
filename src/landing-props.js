import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {finish,random} from './finish.js';
import {roomLight,steelFinish} from './upstairs-light.js';
import {builder,group,print} from './parts.js';
import {fittings} from './tenants.js';

const half=Math.PI/2;
const tau=Math.PI*2;
const round=(w,h,d,r)=>new RoundedBoxGeometry(w,h,d,2,r);
const lathe=points=>new THREE.LatheGeometry(points.map(([x,y])=>new THREE.Vector2(x,y)),28);
const side=0x5c5951;
function wire(p,tint,points,radius=.003) {
  const line=new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v)));
  p.add(new THREE.TubeGeometry(line,points.length*3,radius,8),tint,0,0,0);
}

// A palm in a glazed planter and a shorter variegated plant in clay.
// Each frond has one arched midrib. The leaflets pitch away from it
// and fold slightly about their own darker centre line.
function plant(p,palm) {
  const rng=random(palm?917:284);
  const pot=finish('Planter glaze',roomLight+`
    vec3 finishSurface(vec3 eye) {
      vec3 n=normalize(norm);
      vec3 c=vec3(${palm?'.681,.643,.554':'.489,.259,.176'});
      float ridges=cos(at.y*227.);
      c+=.027*(noiseAt(vec2(atan(n.z,n.x),at.y)*693.)-.5)+ridges*.012;
      float rim=bell((at.y-.366)*231.)+.43*bell((at.y-.374)*182.);
      c*=.79+.2*n.y-.293*rim-.29*bell(at.y*16.)+.15*abs(dot(n,eye));
      float reflection=bell((n.x+.51)*7.3)+.36*bell((n.x-.17)*16.);
      return linearize(c)+vec3(.137,.131,.116)*reflection*(.32+.63*max(.0,-n.z));
    }
  `,{},{side:THREE.DoubleSide});
  p.add(lathe([[.108,.001],[.125,.004],[.131,.007],[.153,.019],[.155,.036],
    [.151,.043],[.122,.046],[.122,.063],[.158,.339],[.166,.367],[.174,.371],[.174,.397],
    [.17,.404],[.157,.405],[.155,.4],[.152,.357],[.124,.267]]),pot,0,0,0);
  p.rod(0x403229,.147,.023,0,.358,0);
  for(let i=0;i<55;i++){
    const a=i*3.883,r=.136*Math.sqrt(rng());
    const stone=new THREE.IcosahedronGeometry(rng()*.009+.007);
    p.add(stone,rng()>.62?0x76604b:0x534230,r*Math.cos(a),.37,r*Math.sin(a));
  }
  function leaf(a,b,width,bend,colour) {
    const g=new THREE.PlaneGeometry(1,1,4,6),v=g.attributes.position;
    const dir=new THREE.Vector3().subVectors(b,a);
    const vx=new THREE.Vector3(-dir.z,0,dir.x).normalize();
    for(let k=0;k<v.count;k++) {
      const s=g.attributes.uv.getX(k)*2-1,t=g.attributes.uv.getY(k);
      const along=width*s*(.035+Math.sin(t*Math.PI)**.71);
      const droop=bend*4*t*(1-t)-Math.abs(along)*.395;
      v.setXYZ(k,a.x+dir.x*t+vx.x*along,a.y+dir.y*t+droop,a.z+dir.z*t+vx.z*along);
    }
    g.computeVertexNormals();
    p.add(g,colour,0,0,0);
  }
  if(palm) {
    const greens=[0x52703a,0x688549,0x426243,0x53763f,0x839447,0x425f28];
    for(let i=0;i<18;i++) {
      const a=i*3.71,dx=Math.cos(a),dz=Math.sin(a);
      const height=.651+rng()*.31+.21*(i%3);
      const spread=(1.69-height)*.363;
      function at(t) {
        const s=.046+spread*t*t;
        return new THREE.Vector3(dx*s,.365+height*t+.355*(4*t-4*t*t),dz*s);
      }
      const pts=[0,.16,.33,.5,.67,.84,1].map(at);
      p.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),13,.0046,6),0x6a7344,0,0,0);
      for(let j=0;j<12;j++){
        const t=.415+.048*j;
        const len=(.064+.056*Math.sin(j*.25)+.032*rng())*(1-.317*t);
        for(const side of [-1,1]){
          const x=at(t),y=at(t+.077);
          y.x+=side*len*dz;y.z-=side*len*dx;
          y.y-=.04+.07*rng();
          leaf(x,y,.017,.02+.018*rng(),greens[Math.floor(rng()*greens.length)]);
        }
      }
    }
  } else {
    for(let j=0;j<46;j++){
      const t=j/46;
      const a=t*72.78,dx=Math.cos(a),dz=Math.sin(a);
      const u=.061+.154*t+.063*rng();
      const th=.507+.164*rng()-.484*t;
      const bottom=new THREE.Vector3(dx*.025,.365,dz*.025);
      const top=new THREE.Vector3(dx*u,.36+th,dz*u);
      leaf(bottom,top,.024+u*.081,.09+.055*rng(),[0x657940,0x384e22,0x49662b,0x707e35][j%4]);
    }
  }
}

function rollingTubes(p,steel) {
  p.add(round(.348,.081,.341,.008),0x403d39,0,.091,0);
  const box=0x6e6961;
  for(const d of [-1,1]){
    p.box(box,.352,.466,.012,0,.364,d*.164);
    p.box(0x777368,.013,.44,.318,d*.166,.356,0);
    p.box(steel,.36,.017,.024,0,.592,d*.164);
    p.box(steel,.024,.017,.36,d*.166,.592,0);
    for(const s of [-1,1])p.rod(0x1a1a1e,.032,.028,d*.13,.035,s*.127,half);
  }
  p.box(0x2a272a,.114,.044,.021,0,.518,-.166);
  const rng=random(213);
  for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
    const H=.733+rng()*.53;
    const u=x*.098,v=z*.098;
    const c=rng()>.43?0xab805e:0xe3decc;
    const R=.037+.007*rng();
    p.add(lathe([[R,0],[R,H],[R-.006,H],[R-.006,H-.126]]),c,u,.132,v);
    p.rod(0x27221c,R-.005,.04,u,H+.02,v);
    p.rod(0x9f875e,R+.0006,.031,u,H-.087,v);
    if(z===-1)p.rod(x===0?0x3a4753:0x2f3231,R+.003,.021,u,H+.136,v);
    else if(x>0)p.rod(0xe2ddc6,R*.79,.128,u,H+.162,v);
  }
}

function lectern(p,steel) {
  const card=print(540,720,(c,w,h)=>{
    c.fillStyle='#322c29';c.fillRect(0,0,w,h);
    c.strokeStyle='#b8965a';c.lineWidth=3;c.strokeRect(21,21,w-42,h-42);
    c.textAlign='center';c.fillStyle='#d7b06c';
    c.font='68px Georgia';c.fillText('12 F',w/2,123);
    c.font='bold 69px MingLiU';c.fillText('會議室 Ａ',w/2,272);
    c.fillStyle='#ddd2b2';c.font='58px MingLiU';c.fillText('入 場 報 到',w/2,371);
    c.font='29px Georgia';c.fillText('R E C E P T I O N',w/2,448);
    c.beginPath();c.moveTo(354,568);c.lineTo(177,568);c.lineTo(233,519);c.moveTo(177,568);c.lineTo(233,617);
    c.lineWidth=18;c.stroke();
  });
  p.add(round(.391,.032,.356,.014),steel,0,.021,0);
  p.rod(0x534b42,.061,.024,0,.044,0);
  p.rod(steel,.021,.913,0,.478,0);
  p.box(0x544637,.428,.564,.04,0,1.199,0,.106);
  p.box(steel,.414,.551,.006,0,1.201,-.022,.106);
  p.plane(card,.39,.526,0,1.202,-.026,-.106,Math.PI);
}

function display(p,steel) {
  const ad=print(864,420,(c,w,h)=>{
    c.fillStyle='#d5c8ae';c.fillRect(0,0,w,h);
    for(let j=0;j<3;j++){
      const x=j*288;
      c.fillStyle=['#948451','#52787a','#834735'][j];
      c.fillRect(x,0,288,92);
      c.fillStyle='#ede6d2';c.font='bold 42px Microsoft JhengHei';c.textAlign='center';
      c.fillText(['體驗活動','空間導覽','公告事項'][j],x+144,60);
      c.fillStyle='#47413a';c.textAlign='left';c.font='25px Microsoft JhengHei';
      c.fillText(['歡迎填寫意見表','請於櫃台預約','室內請輕聲交談'][j],x+33,146);
      for(let i=0;i<13;i++){
        c.fillStyle='#6c655d';c.fillRect(x+33,205+i*13,i%4===0?129:211,4);
      }
      c.fillStyle='#5e554b';c.fillRect(x+281,0,7,h);
    }
  });
  p.add(round(.379,.039,.281,.011),0x343230,0,.025,0);
  for(const d of [-1,1]){
    p.rod(steel,.012,1.103,d*.162,.589,.078);
    p.rod(steel,.01,.782,d*.162,.397,-.112);
    p.rod(steel,.011,.176,d*.162,.13,-.012,half);
  }
  for(let j=0;j<4;j++){
    const y=.336+j*.231,z=-.12+j*.057;
    p.box(0x404041,.355,.227,.023,0,y,z,.228);
    p.box(0xb1aca0,.334,.19,.038,0,y,z-.029,.228);
    p.plane(ad,.334,.191,0,y+.01,z-.051,-.228,Math.PI);
    p.rod(steel,.004,.364,0,y-.006,z-.061,0,0,half);
    p.box(steel,.371,.024,.098,0,y-.104,z-.044);
    p.box(side,.362,.021,.178,0,y-.096,z+.036);
  }
}

function deliveries(p,steel,cart) {
  const label=print(432,283,(c,w,h)=>{
    c.fillStyle='#dedbd2';c.fillRect(0,0,w,h);
    c.fillStyle='#353432';c.font='bold 45px Microsoft JhengHei';
    c.fillText('文件請勿折疊',34,63);c.fillRect(22,88,388,3);
    c.font='34px Microsoft JhengHei';c.fillText('收發室留置',28,143);
    for(let j=0;j<44;j++)c.fillRect(32+8*j,177,2+(j*7%4),73);
  });
  function parcel(x,y,z,w,h,d,c,shipping) {
    p.add(round(w,h,d,.003),c,x,y+h*.5,z);
    p.box(0xaf936a,.047,h+.001,d+.002,x,y+h*.5,z);
    p.box(0x6e5e4c,.001,.002,d,x,y+h+.001,z);
    p.box(0x75593f,w-.009,.0015,.001,x,y+h-.015,z-d*.5);
    p.box(0x8c704f,.002,h-.048,d-.025,x+w*.5,y+h*.5,z);
    for(const s of [-1,1]){
      p.box(0xd6b383,.028,.004,d+.002,x+w*.411*s,y+h-.001,z);
      p.box(0xc39d70,.027,.077,.002,x+w*.411*s,y+h-.039,z-d*.5);
    }
    if(shipping) p.plane(label,.119,.078,x+w*.218,y+h*.612,z-d*.5-.002,0,Math.PI,-.031);
    else {
      const u=x-w*.277, v=y+h*.43;
      for(const dx of [-.01,.01]){
        p.box(0x483d33,.004,.026,.002,u+dx,v,z-d*.5);
        for(const s of [-1,1])p.box(0x483d33,.004,.013,.002,u+dx+s*.004,v+.009,z-d*.5,0,0,s*.727);
      }
      p.box(0x53463b,.037,.004,.002,u,v-.014,z-d*.5);
    }
  }
  if(cart) {
    for(const x of [-.353,.353])for(const z of [-.214,.214]){
      p.rod(0x292623,.065,.039,x,.066,z,half);
      p.rod(steel,.036,.046,x,.066,z,half);
      p.box(side,.034,.097,.046,x+.027,.102,z,0,0,-.43);
      p.rod(steel,.032,.026,x+.046,.135,z);
    }
    p.add(round(.966,.077,.604,.021),0x273740,0,.181,0);
    p.add(round(.946,.027,.58,.009),0x395a6c,0,.224,0);
    for(let j=-5;j<=5;j++)p.box(0x4c7182,.909,.002,.009,0,.238,j*.05);
    wire(p,steel,[[.413,.214,-.213],[.453,.724,-.213],[.467,.912,-.21],[.467,.954,-.163],[.467,.954,.163],[.467,.912,.21],[.453,.724,.213],[.413,.214,.213]],.014);
    p.rod(0x272724,.02,.331,.467,.957,0,half);
    p.rod(steel,.011,.433,.439,.572,0,half);
    parcel(-.19,.239,.012,.491,.232,.415,0xb5956c,true);
    parcel(.217,.239,-.019,.31,.324,.371,0xb09270,false);
    parcel(-.191,.471,.016,.469,.292,.341,0xb69a77,false);
    parcel(-.152,.763,-.007,.37,.12,.29,0x917251,true);
    parcel(.223,.563,.008,.272,.148,.262,0xc09d78,true);
  } else {
    for(let i=0;i<6;i++){
      p.add(round(.689,.127,.406,.011),0xa4a49b,0,.086+i*.129,0);
      p.box(0x787971,.645,.099,.014,0,.084+i*.129,-.207);
      p.box(0xd0cbbb,.116,.026,.003,.123,.092+i*.129,-.216);
      p.box(0x504945,.08,.021,.011,0,.085+i*.129,-.219);
      p.box(steel,.081,.009,.019,0,.091+i*.129,-.227);
    }
    parcel(.079,.8,.0,.442,.277,.331,0xbf9c79,true);
    parcel(.052,1.077,.01,.256,.083,.208,0x927853,false);
  }
}


export function landingProps(parent) {
  const steel=steelFinish(.473,.79);
  const paint=finish('Lobby furniture',`
    vec3 finishSurface(vec3 eye) {
      vec3 n=norm*inversesqrt(max(.0001,dot(norm,norm)));
      if(!gl_FrontFacing)n=-n;
      float edge=pow(max(.0,1.-abs(dot(n,eye))),2.);
      float lamp=.56+.222*at.y+.23*max(n.y,-.35)-.085*n.z-.052*n.x;
      float ambient=1.-.22*bell((at.y-.24)*41.)-.095*bell((at.y-.469)*81.);
      float surround=1.-.15*smoothstep(-.1,.171,at.z)*bell((at.y-.646)*2.41);
      lamp*=ambient*surround;
      float floorAO=.31+.69*smoothstep(.007,.214,at.y);
      float fibre=.94+.115*noiseAt(vec2(at.x+at.z,at.y)*473.);
      float spot=.075*pow(max(.0,dot(n,normalize(vec3(.9,.86,-.58)+eye))),31.);
      return (swatch*fibre*lamp+edge*.022+spot)*floorAO;
    }
  `,{},{vertexColors:true,side:THREE.DoubleSide});
  const instances=new Map();
  for(const list of fittings.values())for(const [id] of list){
    if(instances.has(id)||id==='stand')continue;
    const root=group(parent),p=builder(root);
    root.visible=false;
    switch(id){
      case 'palm':case 'pot':plant(p,id==='palm');break;
      case 'tubes':rollingTubes(p,steel);break;
      case 'leaflets':display(p,steel);break;
      case 'lectern':lectern(p,steel);break;
      case 'mail':case 'cart':deliveries(p,steel,id==='cart');break;
    }
    for(const m of p.flush())if(m.material.vertexColors)m.material=paint;
    instances.set(id,root);
  }
  let active=0;
  return floor=>{
    if(floor===active)return;
    active=floor;
    for(const node of instances.values())node.visible=false;
    for(const [id,x,z] of fittings.get(floor)??[]) {
      const node=instances.get(id);
      if(!node)continue;
      node.visible=true;
      node.position.set(x,0,z);
      node.rotation.y=id==='lectern'?-.357:id==='leaflets'?.12*Math.sign(x):0;
    }
  };
}
