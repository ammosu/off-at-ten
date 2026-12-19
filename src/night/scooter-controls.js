import {alloy,smoked} from './bodywork.js';
import {trim,inset,graphite,mirror,movePart,sweep,power,surface,curve,mould} from './scooter-surfaces.js';

const pi=Math.PI;
const screw=0x85817c, black=0x18171c;

// The right-hand shell also locates the open face of a stowed helmet.
export function mirrorCentre(d,side) {
  const ev=d.type==='electric', city=d.type==='city', sport=d.type==='sport';
  const rise=ev?.304:city?.311:sport?.287:.32;
  const reach=city?.078:sport?.116:ev?.096:.108;
  return [side*(city?.263:ev?.277:.283),d.barY+rise,d.barZ-reach];
}

// The mirror shell, stepped rubber surround and silvered glass have
// different edge radii. The outer corner sits above the stem joint.
export function mirrors(b,d,lod) {
  const ev=d.type==='electric', city=d.type==='city', sport=d.type==='sport';
  const width=city?.054:ev?.059:.068;
  const high=city?.047:ev?.04:.038;
  const finish=city||ev?alloy:trim;
  const span=city?.161:ev?.15:.176;
  for(const s of [-1,1]){
    const [sx,y,z]=mirrorCentre(d,s);
    const x=s*sx;
    // End of the threaded post enters the lever casting. Leave a long
    // run of bare steel between the gaiter and the adjustable joint.
    const base=[s*span,d.barY+.003,d.barZ-.041];
    const atStem=t=>[s*span,d.barY+t,d.barZ-.041-t*.295];
    const elbow=[s*(span+.007),d.barY+(sport?.121:.147),z+.022];
    const last=[s*(x-.021),y-.022,z-.008];
    const points=[base,atStem(.078),elbow,[s*(span+.023),elbow[1]+.034,z+.012],
      [s*(x-.043),y-.049,z-.005],last];
    sweep(b,finish,points,lod?(sport?.0041:.00365):.00443,lod?7:5,lod===2?3:1);
    if(lod) {
      b.rod(trim,base,atStem(.07),.0101,8);
      b.rod(black,points[4],last,.00745,8);
      if(lod===2) {
        b.cylinder(graphite,...atStem(.073),.0105,.011,6,-.286);
        for(let j=0;j<4;j++)b.cylinder(black,...atStem(.039+.007*j),.0131-.00045*j,.004,10,-.286);
      }
    }
    const first=b.p.length/3;
    const ring=(v,scale,w)=>{
      const a=pi*2*v, u=power(Math.sin(a),ev?.61:city?.942:.799);
      const top=power(Math.cos(a),ev?.636:city?.966:.776);
      const taper=1+(sport?.21:city?.036:.135)*u*s;
      return [width*u*scale,high*top*taper*scale,w];
    };
    // Shallow convex back and a small lip over the glass.
    const path=curve([[.018,-.034],[.58,-.03],[.902,-.019],[1,-.003],
      [.998,.009],[.978,.014],[.891,.014],[.877,.01]]);
    const n=[8,12,24][lod];
    const cap=city?alloy:trim;
    surface(b,cap,[2,5,10][lod],n,(u,v)=>ring(v,...path(u*7)),false,true);
    if(lod) {
      // Moulded seam around the lip and the ball socket below it.
      surface(b,inset,1,n,(u,v)=>ring(v,1.012,-.0005+.005*u),false,true);
      b.oval(inset,-s*.022,-.024,-.012,.031,.038,.032,0,0,0,8,4);
    }
    // Analytic slope of a very shallow spherical mirror, including the
    // centre of the fan. Triangle normals there made a star-shaped glare.
    const glass=b.p.length;
    const curvature=city?.63:.458;
    surface(b,mirror,lod===2?3:1,n,(u,v)=>{
      const [x,y]=ring(v,.895-.894*u,0);
      return [x,y,.013-curvature*(x*x+y*y)];
    },false,true);
    for(let i=glass;i<b.p.length;i+=3){
      const a=2*curvature*b.p[i],c=2*curvature*b.p[i+1],k=1/Math.hypot(1,a,c);
      b.n[i]=a*k;
      b.n[i+1]=c*k;
      b.n[i+2]=k;
    }
    movePart(b,first,[s*x,y,z],s*(sport?.419:city?.286:ev?.312:.36)+.026,-(ev?.088:city?.147:.102)+s*.047,s*(city?.064:sport?.229:.142));
  }
}

export function lever(b,d,s,lod) {
  const h=d.barY,g=d.grip,z=d.barZ;
  const p=(x,y,w)=>[s*x,h+y,z+w];
  const body=p(g-.083,.018,-.051);
  const pin=p(g-.069,.002,-.075);
  // Front reservoir, pivot, lever, rounded safety bead.
  if(lod===2){
    const brake=b.p.length/3;
    mould(b,trim,'y',[
      [-.021,-.018,.017,.019,.71],[-.013,-.022,.022,.028,.57],
      [.016,-.023,.022,.032,.47],[.021,-.024,.024,.032,.45]
    ],12);
    mould(b,graphite,'y',[
      [.021,-.024,.024,.033,.42],[.025,-.024,.024,.033,.41],
      [.028,-.02,.02,.03,.51]
    ],12);
    for(const x of [-.02,.02])b.cylinder(screw,x,.028,0,.004,.003,6);
    movePart(b,brake,body,-s*.22);
    b.cylinder(screw,...pin,.009,.022,7);
  }
  const end=p(g+.059,-.005,-.056);
  sweep(b,d.type==='sport'||d.type==='electric'?0x555359:alloy,[body,pin,p(g-.049,-.003,-.08),
    p(g-.027,-.004,-.072),p(g+.046,-.006,-.054),end],.0056,lod===2?8:5,lod===2?2:1);
  b.oval(screw,...end,.017,.017,.017,0,0,0,7,4);
  if(lod===2) {
    // Clamping rings, grip ribs, bar-end cap and two switches.
    for(const [offset,r,len,tint] of [[-.053,.023,.009,trim],[-.047,.019,.004,graphite],
      [.046,.019,.004,graphite],[.053,.019,.013,trim],[.062,.018,.011,black]]){
      const q=v=>p(g+v,0,v*.244);
      b.rod(tint,q(offset-len*.5),q(offset+len*.5),r,12);
    }
    for(let j=-4;j<=4;j++){
      const k=.01*j;
      b.rod(0x29282e,p(g+k,0,k*.25),p(g+k+.003,0,k*.25+.001),.0189,9);
    }
    b.oval(black,...p(g+.066,0,.017),.006,.036,.036,-s*.24,0,0,10,6);
    const block=b.p.length/3;
    mould(b,trim,'y',[
      [-.033,-.017,.012,.017,.75],[-.027,-.03,.025,.022,.64],
      [-.012,-.036,.031,.023,.55],[.015,-.035,.03,.023,.56],
      [.027,-.025,.024,.022,.65],[.033,-.012,.017,.015,.74]
    ],16);
    mould(b,inset,'y',[[-.002,-.036,.032,.024,.55],[0,-.036,.032,.024,.55]],16);
    const pad=(col,y,w,rise)=>{
      const button=b.p.length/3;
      mould(b,col,'z',[[.021,.007,-.007,w,.51],[.033,.008,-.007,w,.59],
        [.039,.006,-.007,w-.001,.626],[.041,.004,-.005,w-.003,.68]],12);
      movePart(b,button,[0,y,0],0,rise);
    };
    pad(s>0?0x9d3526:graphite,.005,.014,-.207);
    pad(black,-.013,.016,-.052);
    b.box(0x9f9d97,s*.006,-.011,.041,.007,.0016,.0015);
    movePart(b,block,p(g-.075,.004,-.016),-s*.23,-.136);
    sweep(b,black,[p(g-.083,-.013,-.035),p(.17,-.061,-.043),
      p(.126,-.08,-.057),p(.069,-.082,-.073),p(.033,-.072,-.074)],.0056,6,3);
    b.rod(trim,p(.067,-.082,-.073),p(.041,-.076,-.073),.009,7);
  }
}

// Dark binnacle. The LCD is unpowered while parked. Small telltale
// windows sit to the right of the sweep on the analogue machines.
export function dashboard(b,d,lod,running) {
  const digital=d.type==='sport'||d.type==='electric';
  const first=b.p.length/3, scale=d.type==='electric'?.87:1;
  const ring=(u,v,w,x=0,y=0,r=.126,h=.067,e=.679)=>{
    const a=pi*2*v;
    return [x+scale*r*power(Math.sin(a),e)*u,y+h*power(Math.cos(a),e)*u,w];
  };
  const path=curve([[.71,-.047],[1,-.011],[.981,.008],[.866,.012],[.822,.004]]);
  const count=[8,14,28][lod];
  surface(b,trim,lod===2?8:4,count,(u,v)=>{
    const [r,z]=path(u*4);
    return ring(r,v,z);
  },false,true);
  surface(b,0x17161b,1,count,(u,v)=>ring(.859-u*.858,v,.005),false,true);
  const display=(col,x,y,w,h,z=.008)=>b.quad(col,
    [x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z]);
  // Tiny numerals on the analogue scale. The six digits of the
  // kilometre counter are read through the cutout below the needle.
  function number(value,x,y,r,z,tint) {
    const digits=String(value);
    const segments=[0x3f,6,0x5b,0x4f,0x66,0x6d,0x7d,7,0x7f,0x6f];
    const loc=[[0,2],[1,1],[1,-1],[0,-2],[-1,-1],[-1,1],[0,0]];
    for(let j=0;j<digits.length;j++) {
      const mask=segments[+digits[j]],cx=x+3.54*r*(j-(digits.length-1)*.5);
      for(let i=0;i<7;i++)if(mask&(1<<i)) {
        const [u,v]=loc[i];
        display(tint,cx+r*u,y+r*v,r*(u?.206:1.08),r*(u?1.08:.206),z);
      }
    }
  }
  if(digital) {
    display(0x363639,0,.001,.073,.035);
    display(running?0x85b0b4:0x454d4b,0,.002,.067,.029,.009);
    if(lod===2){
      // Recessed telltales and silk-screened arc on the black surround.
      for(let k=0;k<4;k++)display([0x314231,0x4d2d1d,0x3c2e2a,0x213443][k],-.043+k*.03,-.039,.008,.003,.009);
      for(const s of [-1,1]){
        for(let i=-3;i<=3;i++){
          const y=i*.0075;
          display(i>1?0x744238:0x7d7c7c,s*(.086-y*y*19),y,.003,.0013,.009);
        }
        b.cylinder(graphite,s*.089,-.017,.009,.006,.005,10,pi/2);
      }
      if(running) {
        // Backlit range gauge and trip counter on the moving bikes.
        for(let j=0;j<9;j++){
          const t=j/8;
          display(j>7?0x7c969c:0x26343a,-.055+.008*j,.021,.0024,.002+.002*t,.01);
        }
        number(100,.042,.02,.00176,.01,0x26343a);
      }
      b.quad(0x505855,[-.067,-.023,.0093],[-.029,.031,.0093],
        [-.061,.031,.0093],[-.067,.021,.0093]);
    }
  } else {
    b.cylinder(0x39363b,-.019,0,.008,.051,.003,count,pi/2);
    b.cylinder(black,-.019,0,.011,.046,.003,count,pi/2);
    display(0x666952,.056,.007,.018,.013);
    if(lod===2) {
      const f=(a,r,h=.014)=>[-.019+Math.sin(a)*r,Math.cos(a)*r,h];
      for(let j=0;j<=24;j++){
        const a=(j/12-1)*2.24, thick=j%4===0;
        const w=thick?.032:.017, r=thick?.032:.037;
        if(thick){
          const [x,y]=f(a,.025);
          number(j*5,x,y,.00117,.014,j>20?0xdf7159:0xeae3d1);
        }
        b.quad(j>20?0xc34c36:thick?0xeae3d1:0x968f82,
          f(a-w,.043),f(a+w,.043),f(a+w,r),f(a-w,r));
      }
      const angle=running?-1.28:-2.2;
      b.triangle(0xe45b2c,f(angle,.034,.015),f(angle+1.95,.004,.015),f(angle-1.95,.004,.015));
      b.cylinder(screw,-.019,0,.016,.003,.003,8,pi/2);
      display(0x73726c,-.019,-.023,.015,.004,.014);
      display(0x17171b,-.019,-.023,.0145,.00355,.0143);
      for(let j=0;j<6;j++){
        const x=-.03+.00437*j;
        if(j===5)display(0xddd9d1,x,-.023,.00212,.00352,.0146);
        number('187263'[j],x,-.023,.00101,.015,j===5?0x332f2a:0xd6d4ca);
      }
      for(let j=0;j<3;j++)display([0x344933,0x364155,0x6a3030][j],.042+.013*j,-.02,.004,.004);
    }
  }
  movePart(b,first,[0,d.barY+.048,-.327],0,-.845);
}

// Keys, open storage recess and bag hook on the inside of the shield.
export function innerPanel(b,d,lod) {
  if(lod===1) {
    b.cylinder(trim,-.074,.743,-.312,.041,.017,9,pi/2-.37);
    b.cylinder(d.type==='electric'?smoked:alloy,-.074,.748,-.301,.024,.01,9,pi/2-.37);
    b.oval(inset,.071,.677,-.318,.121,.083,.053,0,0,0,7,3);
    sweep(b,graphite,[[0,.627,-.347],[0,.619,-.303],[0,.629,-.292],[0,.647,-.291]],.009,5);
    return;
  }
  const ev=d.type==='electric';
  const left=-.074;
  const start=b.p.length/3;
  b.cylinder(black,left,0,0,.041,.019,13,pi/2);
  b.cylinder(graphite,left,0,.01,.034,.009,16,pi/2);
  b.cylinder(ev?smoked:alloy,left,0,.017,.022,.009,16,pi/2);
  if(!ev)b.box(inset,left,0,.023,.006,.026,.004,0,0,-.39);
  movePart(b,start,[0,.743,-.312],0,-.37);
  b.oval(inset,.071,.677,-.318,.121,.083,.053,0,0,0,13,6);
  sweep(b,trim,[[.009,.693,-.328],[.027,.702,-.283],[.085,.703,-.276],
    [.126,.701,-.301],[.137,.694,-.364]],.01,6,2);
  sweep(b,graphite,[[0,.627,-.347],[0,.619,-.303],[0,.629,-.292],[0,.647,-.291]],.009,7,2);
  b.box(trim,0,.647,-.335,.032,.048,.023);
  b.cylinder(0x6a6764,0,.648,-.321,.005,.005,6,pi/2);
}
