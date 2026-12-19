import {Color} from 'three';
import {alloy,smoked} from './bodywork.js';
import {mould,sweep,skin,trim,inset,redGlass,movePart,surface,power,curve} from './scooter-surfaces.js';
import {mirrorCentre} from './scooter-controls.js';
import {screen} from './scooter-screen.js';
import {helmet} from './commuters.js';

const sides=[-1,1], tau=2*Math.PI;

// A welded carrier supported on the grab rail. The case has two pressings
// with a continuous overlapping edge, back pad and reflector on the lid.
function carrier(b,d,lod,box) {
  const h=d.seat+d.step+.064, z=d.end-.165;
  const tube=box?trim:alloy;
  const point=(x,y,w)=>[x,h+y,z+w];
  for(const s of sides) {
    const p=(x,y,w)=>point(s*x,y,w);
    sweep(b,tube,[p(.202,-.045,-.066),p(.158,-.008,-.053),p(.135,0,-.025),
      p(.135,0,.159),p(.121,0,.176),p(.074,0,.186),p(0,0,.186)],.0093,lod?8:5,lod===2?3:1);
    b.rod(tube,p(.119,-.03,.093),p(.135,0,.145),.008,6,0);
    if(lod)b.cylinder(0x6f6d6a,...p(.133,-.001,.052),.008,.021,6);
  }
  const wires=box?2:5;
  for(let j=0;j<wires;j++) {
    const w=-.025+.174*j/(wires-1);
    b.rod(tube,point(-.136,0,w),point(.136,0,w),.0061,lod?7:4,0);
  }
  if(!box)return;
  const n=[8,16,32][lod];
  const shape=(col,rows)=>mould(b,col,'y',rows.map(([y,a,c,r,e])=>[h+y,z+a,z+c,r,e]),n,lod===2?2:1);
  shape(0x242426,[
    [.003,-.098,.15,.136,.49],[.031,-.144,.17,.171,.51],
    [.052,-.161,.178,.181,.51],[.137,-.188,.201,.219,.46],
    [.151,-.188,.203,.224,.43],[.164,-.184,.204,.226,.44]
  ]);
  shape(inset,[[.144,-.193,.206,.226,.47],[.163,-.193,.207,.227,.47]]);
  const lid=shape(skin,[
    [.163,-.193,.207,.227,.47],[.174,-.195,.208,.228,.46],
    [.215,-.193,.204,.223,.49],[.263,-.181,.196,.211,.48],
    [.297,-.159,.167,.182,.55],[.312,-.083,.107,.12,.68],
    [.315,-.027,.053,.057,.76]
  ]);
  shape(0x333336,[[.099,-.182,-.155,.109,.56],[.137,-.211,-.15,.144,.64],
    [.218,-.212,-.15,.137,.65],[.242,-.184,-.131,.112,.74]]);
  for(const s of sides){
    const stripe=(u,v)=>lid(1.14+v*(1.66-u*.44),Math.PI+s*(.029+u*1.25),.0035);
    surface(b,redGlass,lod?13:5,lod?3:1,stripe,s>0);
    if(lod===2) {
      for(const v of [0,1])sweep(b,trim,Array.from({length:13},(_,i)=>stripe(i/12,v)),.0026,5);
      b.box(inset,...point(s*.116,.161,-.173),.061,.029,.037);
    }
  }
  if(lod){
    b.box(inset,...point(0,.14,.206),.084,.103,.021);
    b.box(0x514e51,...point(0,.14,.22),.062,.046,.012);
    b.cylinder(alloy,...point(0,.138,.23),.012,.007,11,Math.PI/2);
    b.box(inset,...point(0,.138,.234),.004,.013,.003);
  }
}

function personalHelmet(b,d,lod,mirror) {
  const start=b.p.length/3;
  helmet(b,lod,mirror?0x21232c:d.type==='electric'?0x9e2c27:0xe6decb,true,0,0,0);
  if(lod) {
    // Dropped webbing and the catch at the end of the strap.
    const length=mirror?.228:.144;
    const strap=curve([[.091,-.086,.015],[.112,-.128,.005],
      [.131,-length+.021,.008],[.127,-length,.024]]);
    surface(b,inset,10,1,(u,v)=>{
      const [x,y,z]=strap(3*u);
      return [x,y,z+.022*(v-.5)];
    });
    b.box(0x832726,.127,-length,.022,.013,.021,.032);
    b.box(trim,.124,-length+.01,.022,.016,.019,.035);
  }
  if(mirror) {
    const [x,y,z]=mirrorCentre(d,1);
    movePart(b,start,[x-.029,y-.055,z-.01],.847,-.363,-.273);
    b.steer.push([start,b.p.length/3]);
  } else {
    movePart(b,start,[.039,d.seat+d.step+.113,.54],1.026,-.039,-.072);
  }
}

function phone(b,d,lod) {
  const start=b.p.length/3;
  const x=-.15,h=d.barY,z=d.barZ;
  b.rod(trim,[x,h+.026,z-.028],[x+.019,h+.112,z+.002],.008,7);
  b.oval(inset,x+.02,h+.107,z,.037,.04,.04);
  const holder=b.p.length/3;
  b.box(trim,0,0,0,.061,.111,.021);
  b.box(0x595453,0,0,.014,.069,.143,.012);
  b.box(smoked,0,0,.021,.065,.136,.003,0,0,0,0);
  if(lod) {
    for(const s of sides) {
      b.box(inset,.036*s,-.006,.013,.009,.057,.024);
      b.box(trim,.033*s,-.006,.025,.009,.052,.007);
      b.box(inset,.018*s,-.072,.013,.015,.008,.029);
    }
    b.cylinder(0x3b3b42,-.024,.057,.005,.006,.007,7,Math.PI/2);
    b.box(0xac5032,-.039,-.01,.003,.006,.031,.012);
  }
  movePart(b,holder,[x+.019,h+.14,z+.019],.294,-.572);
  b.steer.push([start,b.p.length/3]);
}

// A carrier bag or bundled rain cape hung in the footwell. Pull the
// corners in towards the hook and gather the fabric between its handles.
function bundle(b,d,lod,rain) {
  const h=d.deck+.009, rows=curve([
    [h,.096,.062,.07,-.147],[h+.022,.137,.094,.08,-.138],
    [.407,.152,.121,.079,-.147],[.492,.113,.115,.056,-.165],
    [.537,.084,.078,.019,-.211],[.566,.046,.029,.016,-.241]
  ]);
  const cloth=new Color(rain?0x364c68:0xb22127), shade=new Color();
  const n=[10,18,36][lod];
  function point(u,v) {
    const [y,rx,rz,x,z]=rows(u*5), a=v*tau;
    const fold=Math.sin(a*7+1.4*u)+.6*Math.cos(a*5+u*4)+.58*Math.sin(a*13-u*1.3);
    const k=1+(.054+u*.044)*fold;
    shade.copy(cloth).multiplyScalar((1+fold*.148)*(.81+.19*u));
    return [x+k*rx*power(Math.sin(a),.683),y+.006*fold,z-k*rz*power(Math.cos(a),.725)];
  }
  surface(b,()=>shade,lod===2?18:7,n,point,false,true);
  if(lod) {
    for(const v of [.244,.738]){
      const path=Array.from({length:13},(_,i)=>point(.04+i*.077,v));
      sweep(b,rain?0x8295a5:0x79171d,path,.0028,5);
    }
    for(const s of sides){
      const p=(a,y,z)=>[s*a,y,z];
      sweep(b,cloth,[p(.041,.53,-.249),p(.038,.578,-.265),
        p(.019,.618,-.305),p(.004,.637,-.308),p(.006,.622,-.294),
        p(.018,.587,-.231),p(.012,.54,-.167)],.009,6,2);
    }
  }
  if(rain) {
    const ribbon=(u,v)=>point(.26+v*.074,u);
    surface(b,0xb9b9ad,n,1,(u,v)=>{const p=ribbon(u,v);p[0]*=1.018;return p;},true);
  }
}

function basket(b,d,lod) {
  const y=.549,z=-.764;
  const shape=(u,v)=>{
    const a=v*tau;
    return [(.153+.029*u)*power(Math.sin(a),.598),y+u*.189,
      z-.032*u-(.095+.023*u)*power(Math.cos(a),.525)];
  };
  for(const s of sides)b.rod(trim,[s*.074,y+.041,z+.107],[s*.069,y+.065,-.544],.009,5);
  const sidesCount=[12,16,36][lod];
  for(const h of lod?[0,.33,.68,1]:[0,1])
    sweep(b,trim,Array.from({length:sidesCount+1},(_,j)=>shape(h,j/sidesCount)),h===1?.006:.003,lod?5:3);
  const bars=lod===2?48:lod?24:12;
  for(let j=0;j<bars;j++)b.rod(trim,shape(0,j/bars),shape(1,j/bars),.0027,4);
  for(let i=0;i<16;i++){
    b.triangle(trim,[0,y,z],shape(0,(i+1)/16),shape(0,i/16));
  }
}

export function belongings(b,d,lod,kit) {
  switch(kit) {
    case 'bag': case 'cape': return bundle(b,d,lod,kit==='cape');
    case 'box': case 'rack': return carrier(b,d,lod,kit==='box');
    case 'helmet': case 'spare': return personalHelmet(b,d,lod,kit==='helmet');
    case 'screen': return screen(b,d,lod);
    case 'phone': return phone(b,d,lod);
    case 'basket': return basket(b,d,lod);
  }
}
