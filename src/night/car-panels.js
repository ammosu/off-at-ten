// Shared sheet metal for the passing cars and the B2 bays.
// The design coordinates are metres, with +X pointing forwards.
import {Batch} from './batch.js';
import {paint,alloy,beam,smoked,tail,amber} from './bodywork.js';
import {surface,sweep,mix,curve,inset,trim} from './scooter-surfaces.js';
import {stamp} from './scooter-plate.js';
import {wheels} from './car-wheels.js';
import {glazing} from './windscreen.js';

const hinge=2.02;
const sill=x=>.172+.056*Math.max(0,Math.abs(x)-1.18);
const belt=x=>.988-.035*x-.080*Math.max(0,x-.86)**2-.117*Math.max(0,-x-1.66)**2;
const rim=.371;
const width=x=>.928-.137*Math.max(0,Math.abs(x)-1.594)**2;
const sq=x=>x*x;

// The return into the wheel well, the crease along the doors and the
// rolled shoulder all share this profile. Heights refer to the belt.
const roll=curve([[0,.0],[.034,.004],[.041,-.002],[.073,-.011],[.105,-.041],[.121,-.089]]);
function side(x,y,s,d=0) {
  const h=belt(x), rise=y-h+.121;
  const flare=Math.hypot(Math.abs(x)-1.445,Math.max(0,y-.334));
  const bead=.013*Math.max(0,1-Math.abs(flare-.396)/.056);
  const hem=.014*Math.max(0,1-Math.abs(y-.265)/.065);
  const a=rise<=0?-sq(rise)*.136+hem:
    roll(rise<.034?rise/.034:rise<.041?1+(rise-.034)/.007:
      rise<.105?2+(rise-.041)/.032:4+(rise-.105)/.016)[1];
  return [x,y,s*(width(x)+bead+a+d)];
}

// A horizontal section round each bumper, measured from the centre
// line to the flank. Follow the same curves to set lights and grilles.
const corner=curve([[1,0],[.998,.123],[.992,.246],[.98,.369],[.961,.492],
  [.929,.613],[.875,.732],[.786,.838],[.641,.927],[.393,.986],[0,1]]);
const endHeight=(dir,u)=>belt(dir*hinge)-(dir>0?.066:.042)*(1-u*u);
function cap(dir,k,y,s,d=0) {
  if(k>1)return side(dir*(hinge+1-k),y,s,d);
  const [reach,span]=corner(10*k);
  const edge=endHeight(dir,k);
  const drop=Math.min(1,(edge-y)/.102);
  const skirt=Math.max(0,.37-y);
  const depth=(dir>0?.299:.309)-1.32*skirt*skirt-.021*sq(1-drop);
  const half=side(dir*hinge,y+belt(dir*hinge)-edge,1)[2];
  return [dir*(hinge+reach*(depth+d)),y,s*span*(half+d)];
}

function panels(b,s,coarse) {
  const opening=coarse?10:22;
  const stations=[];
  const add=(x,y=sill(x))=>stations.push([x,y]);
  add(-hinge);
  for(const a of [-1.445,1.445]) {
    if(a>0)for(const x of (coarse?[0]:[-.932,-.667,-.24,.25,.71,.961]))add(x);
    if(!coarse&&a<0)add(-1.918);
    add(a-.387);
    for(let j=0;j<=opening;j++) {
      const theta=Math.PI*j/opening;
      add(a-rim*Math.cos(theta),.334+.377*Math.sin(theta));
    }
    add(a+.387);
    if(!coarse&&a>0)add(1.918);
  }
  add(hinge);
  const nx=stations.length-1;
  const section=u=>stations[Math.round(nx*u)];
  // Start every vertical course on the opening. The thin flange is
  // turned in, then the dark inner panel runs all the way to the chassis.
  const rows=coarse?[0,.45,1]:[0,.067,.172,.316,.49,.765,1];
  const lip=coarse?[0,.034,.105,.121]:[0,.034,.041,.073,.105,.121];
  surface(b,paint,nx,rows.length-1,(u,v)=>{
    const [x,lo]=section(u);
    return side(x,mix(lo,belt(x)-.121,rows[Math.round(v*(rows.length-1))]),s);
  },s<0);
  surface(b,paint,nx,lip.length-1,(u,v)=>{
    const [x]=section(u);
    return side(x,belt(x)-.121+lip[Math.round(v*(lip.length-1))],s);
  },s<0);
  for(const [color,start,stop] of [[paint,0,.016],[0x141317,.016,.29]]){
    surface(b,color,nx,1,(u,v)=>{
      const [x,y]=section(u);
      return side(x,y,s,-mix(start,stop,v));
    },s>0);
  }
  for(const axle of [-1.445,1.445]) {
    const arc=(theta,r)=>[axle+r*Math.cos(theta),.334+r*Math.sin(theta),s*.617];
    for(let i=0;i<opening;i++)b.triangle(0x161517,[axle,.334,.617*s],
      arc(i*Math.PI/opening,.404),arc((i+1)*Math.PI/opening,.404));
  }
  // The bonnet and deck carry a subtle crown and paired creases.
  const crown=t=>(1-t*t)*(.024+.027*Math.exp(-sq((t-.77)/.113)));
  const m=coarse?5:20;
  const fraction=v=>corner(v*10)[1];
  const deck=(x,v)=>{
    const h=belt(x);
    return [x,h+crown(fraction(v)),s*fraction(v)*side(x,h,1)[2]];
  };
  surface(b,paint,nx,m,(u,v)=>deck(section(u)[0],v),s>0);
  for(const dir of [-1,1]){
    const x0=dir*hinge;
    const n=rows.length+lip.length-2;
    surface(b,paint,m,n,(u,v)=>{
      const j=Math.round(v*n), h=endHeight(dir,u);
      const y=j<rows.length?mix(sill(x0),h-.121,rows[j]):h-.121+lip[j-rows.length+1];
      return cap(dir,u,y,s);
    },dir*s>0);
    if(!coarse) {
      // Roll the panel shut lines over the shoulder to meet the glass.
      const ends=dir>0?[1.15,1.244,1.402,1.65,1.81,1.96,2.02]:[-1.774,-1.898,-2.02];
      sweep(b,0x534e4c,ends.map(x=>{
        const p=deck(x,dir>0?.601+.182*(x-1.15):.694);
        p[1]+=.002;
        return p;
      }),.0028,4,2);
    }
    // Turn the top of the bumper over to meet the bonnet. Resolve the
    // last triangle separately, where both sides meet on the wing.
    const a=v=>deck(x0,v), z=v=>cap(dir,v,endHeight(dir,v),s);
    if(!coarse) {
      const y=dir>0?.758:.694;
      const start=a(y), end=z(y);
      start[1]+=.003;
      end[1]+=.003;
      sweep(b,0x514f50,[start,[(start[0]+end[0])*.5,(start[1]+end[1])*.5+.002,(start[2]+end[2])*.5],end],.003,4);
    }
    const last=(m-1)/m;
    surface(b,paint,coarse?1:3,m-1,(u,v)=>{
      const p=a(v*last), q=z(v*last);
      return [mix(p[0],q[0],u),mix(p[1],q[1],u)+.018*u*(1-u)*(1-v),mix(p[2],q[2],u)];
    },dir*s>0);
    const end=a(1), inside=a(last), outside=z(last);
    if(dir*s>0)b.triangle(paint,inside,end,outside);
    else b.triangle(paint,inside,outside,end);
    for(let i=0;i<m;i++) b.triangle(0x2d2928,[x0,sill(x0),0],
      cap(dir,i/m,sill(x0),s),cap(dir,(i+1)/m,sill(x0),s));
  }
}

// Every fixture is sampled on the bumper or its continuation round the
// wing. There is no floating billboard at the corners of the car.
function lamps(b,s,dir,coarse,wagon) {
  const front=dir>0;
  const path=curve(front?[
    [.39,.614,.008],[.445,.632,.043],[.55,.643,.071],[.664,.658,.077],
    [.768,.679,.065],[.881,.694,.05],[1,.714,.032],[1.141,.745,.006]
  ]:[
    [.31,.827,.008],[.346,.825,.038],[.508,.832,.062],[.676,.839,.085],
    [.804,.844,.081],[.917,.852,.076],[1.07,.872,.047],[1.274,.908,.006]
  ]);
  function band(tint,start,end,low,high,depth,n=coarse?5:12) {
    surface(b,tint,n,1,(u,v)=>{
      const k=mix(start,end,u);
      const [f,y,r]=path(k);
      const a=mix(low,high,v);
      const rise=wagon?(front?.013*k/7:.022*k/7):0;
      return cap(dir,f,y+rise+r*a,s,depth+.006*(1-a*a));
    },dir*s>0);
  }
  band(front?0x1e1f25:0x46151b,0,7,-1,1,.009);
  band(front?0x9d9ea6:0x98222b,.24,6.66,-.8,.836,.016);
  if(front){
    band(beam,.458,5.54,.443,.705,.026);
    band(beam,1.77,3.76,-.357,.263,.029,coarse?2:6);
    if(!coarse) {
      band(inset,1.04,1.78,-.493,.342,.024,3);
      band(amber,4.137,5.96,-.53,.099,.023,5);
      band(alloy,1.14,5.01,-.743,-.614,.024);
      band(0x555258,2.589,2.715,-.528,.388,.034,1);
    }
  } else {
    band(tail,.367,6.27,.279,.648,.024);
    band(tail,1.78,5.759,-.487,-.218,.024);
    if(!coarse){
      band(tail,2.84,3.174,-.48,.49,.029,2);
      band(0xccbbb0,1.163,2.626,-.212,.067,.026,5);
      band(0xbb4833,3.378,5.979,-.126,.16,.026,7);
    }
  }
}

function bumper(b,s,coarse) {
  // Lower valance, grille, air tunnels and rub strips.
  const stripe=(dir,col,y0,y1,t0,t1,x0,x1,d,k=coarse?4:8)=>{
    surface(b,col,k,1,(u,v)=>cap(dir,mix(mix(t0,t1,v),mix(x0,x1,v),u),mix(y0,y1,v),s,d),dir*s>0);
  };
  stripe(1,inset,.265,.483,0,0,.511,.423,.009);
  stripe(1,trim,.546,.654,0,0,.352,.443,.011);
  stripe(1,inset,.276,.439,.585,.576,.732,.7,.011);
  stripe(-1,trim,.183,.309,0,0,.899,.792,.012);
  stripe(-1,0xa21c22,.344,.374,.607,.617,.821,.817,.014);
  if(coarse)return;
  stripe(1,alloy,.639,.651,0,0,.439,.442,.022);
  stripe(1,alloy,.545,.556,0,0,.342,.354,.019);
  stripe(1,0x635d59,.201,.216,0,0,.792,.802,.021);
  stripe(1,trim,.233,.263,0,0,.751,.712,.012);
  for(let j=0;j<4;j++){
    const y=.291+j*.051,k=.478-j*.018;
    stripe(1,0x57575a,y,y+.009,0,0,k,k-.003,.017);
  }
  for(let j=0;j<3;j++){
    const y=.571+j*.023,k=.368+j*.024;
    stripe(1,0x47454b,y,y+.007,0,0,k,k+.007,.021);
  }
  stripe(1,0x797779,.334,.35,.599,.597,.707,.706,.024,4);
  stripe(-1,alloy,.714,.735,0,0,.615,.608,.015);
  stripe(-1,inset,.674,.701,0,0,.214,.227,.015);
  stripe(-1,0x8c887d,.688,.703,.083,.074,.182,.178,.021);
  stripe(-1,inset,.493,.514,0,0,.261,.278,.02);
  stripe(-1,0x37363a,.484,.498,.252,.253,.488,.499,.008);
  stripe(-1,0x37363a,.48,.724,.472,.611,.481,.62,.008,2);
  stripe(-1,0x4a4342,.721,.761,.611,.652,.617,.66,.013,2);
  stripe(-1,0x605552,.25,.263,0,0,.721,.7,.023);
}

function trimDoors(b,s,wagon,coarse) {
  const flow=(x,y,d)=>side(x,y,s,d);
  const stem=[.796,belt(.796)+.024,s*.837];
  const glass=[.668,1.042,s*1.001];
  b.rod(inset,stem,glass,.026,coarse?4:8);
  b.oval(trim,...glass,.182,.113,.214,-s*.356,.0,.108,coarse?8:14,coarse?4:7);
  b.oval(paint,.684,1.059,s*.996,.173,.097,.222,-s*.356,.0,.108,coarse?8:14,coarse?4:7,0);
  b.oval(smoked,.597,1.041,s*.986,.039,.087,.165,-s*.356,.0,0,coarse?6:12,coarse?3:6,0);
  for(const x of [-1.012,.022]){
    const h=belt(x)-.152;
    const y=flow(x,h,.001);
    b.oval(0x574e4b,...y,.174,.053,.023,0,0,-.04,coarse?6:12,coarse?3:5);
    b.oval(paint,...flow(x,h+.006,.018),.188,.034,.033,0,0,-.039,coarse?6:12,coarse?3:5,0);
  }
  if(coarse)return;
  function reveal(color,points,r=.0031) {
    sweep(b,color,points.map(([x,y])=>flow(x,y,.003)),r,4,2);
  }
  for(const x of [-1.368,-.146,1.022]) {
    const h=belt(x), z=s*(width(x)-.092);
    const course=[.123,.11,.089,.074,.055,.037,.016,.001];
    const points=course.map(d=>flow(x,h-d,.003));
    points.push([x,h+.009,z],[x,h+.015,z-s*.021]);
    sweep(b,0x3f393a,points,.0031,4);
  }
  if(s<0) {
    const port=Array.from({length:25},(_,j)=>{
      const a=j*Math.PI/12;
      const round=x=>Math.sign(x)*Math.pow(Math.abs(x),.627);
      return flow(-1.601+.094*round(Math.cos(a)),.806+.073*round(Math.sin(a)),.004);
    });
    sweep(b,0x544d4e,port,.0026,4);
  }
  reveal(0x383235,[[1.022,.842],[1.001,.771],[.998,.699],[.96,.424],[.93,.281]]);
  reveal(0x342d31,[[-.146,.872],[-.131,.806],[-.117,.697],[-.108,.53],[-.086,.269]]);
  reveal(0x372e2f,[[-1.368,.917],[-1.349,.856],[-1.298,.784],[-1.235,.679],
    [-1.074,.482],[-1.032,.342],[-.997,.266]]);
  reveal(0x373135,[[-.997,.268],[-.453,.26],[.198,.268],[.93,.281]]);
  reveal(0x6b6869,[[-1.04,.222],[-.543,.214],[.512,.214],[1.035,.234]],.012);
  sweep(b,trim,[.685,.761,.82,.899,.95,1].map(k=>cap(1,k,.49+.143*(1-k),s,.004)),.0036,4);
  sweep(b,trim,[.573,.683,.782,.858,.933,1].map(k=>cap(-1,k,.602+.171*(1-k),s,.005)),.0035,4);
  for(const [dir,k,y] of [[-1,.694,.924],[1,.758,.707]]){
    const h=endHeight(dir,k);
    const pts=Array.from({length:7},(_,i)=>cap(dir,k+(.001*i-.006)*dir,mix(y,h,i/6),s,.003));
    sweep(b,0x424044,pts,.003,4);
  }
  reveal(trim,[[2.017,.49],[1.937,.48],[1.858,.462],[1.797,.456]]);
  reveal(trim,[[-2.024,.603],[-1.932,.58],[-1.843,.563],[-1.76,.551]]);
}

function registration(b,dir,wagon,coarse) {
  const x=dir>0?2.339:-2.349;
  const y=dir>0?.454:.606;
  const sx=.381,sy=.133;
  b.box(0x2d2c2b,x-dir*.015,y,0,.036,sy+.015,sx+.019);
  b.box(0xdad6c8,x+dir*.002,y,0,.01,sy,sx);
  if(coarse)return;
  const first=b.p.length;
  stamp(b,(wagon?4:2)+dir);
  for(let j=first;j<b.p.length;j+=3){
    const u=b.p[j];
    b.p[j]=x+dir*.009;
    b.p[j+1]=y+.004+1.16*b.p[j+1];
    b.p[j+2]=-dir*1.91*u;
    b.n[j]=dir;b.n[j+1]=b.n[j+2]=0;
  }
  for(const k of [-1,1])b.cylinder(0x515153,x+dir*.009,y+.051,k*.127,.006,.005,6,0,Math.PI/2);
}

export function car(wagon,coarse=false) {
  const b=new Batch(true);
  b.box(0x1b1a1c,0,.256,0,4.347,.226,1.239);
  for(const s of [-1,1]) {
    panels(b,s,coarse);
    bumper(b,s,coarse);
    trimDoors(b,s,wagon,coarse);
    for(const dir of [-1,1])lamps(b,s,dir,coarse,wagon);
  }
  for(const dir of [-1,1])registration(b,dir,wagon,coarse);
  glazing(b,wagon,coarse,belt,width);
  wheels(b,coarse);
  return b.geometry();
}
