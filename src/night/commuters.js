import { Color, Vector3 } from 'three';
import { alloy, shell, smoked } from './bodywork.js';
import { movePart, surface } from './scooter-surfaces.js';

const tau=Math.PI*2;
const edging=0x24232a, gloves=0x28272f;
const sides=[-1,1];
const tone=(col,k)=>new Color(col).multiplyScalar(k);
function select(lod,all,mid,far) {
  return lod===2 ? all : (lod===1?mid:far).map(i=>all[i]);
}

// Follow the cloth through a bend with one continuous ring per station.
// The ring's lateral radius and depth can change independently at each
// fold. Tilted folds darken in their valleys, especially at the elbows.
function garment(b,col,rows,n,vertical=false) {
  const last=rows.length-1;
  const along=new Vector3(), across=new Vector3(), front=new Vector3();
  const p=new Vector3(), base=new Color(col), tint=new Color();
  const index=surface(b,()=>tint,last,n,(u,v)=>{
    const i=Math.round(u*last), t=tau*v;
    const [x,y,z,width,depth=width,light=1]=rows[i];
    if(!v) {
      if(vertical)along.set(0,1,0);
      else along.fromArray(rows[Math.min(last,i+1)]).sub(p.fromArray(rows[Math.max(0,i-1)])).normalize();
      front.set(0,along.z,-along.y).normalize();
      across.crossVectors(front,along);
    }
    const fold=Math.sin(t*3+i*1.8+x*21);
    const w=1+.034*fold+.017*Math.cos(t*5-i*.8);
    tint.copy(base).multiplyScalar(light*(.976+.063*fold));
    return p.set(x,y,z).addScaledVector(across,w*width*Math.sin(t))
      .addScaledVector(front,w*depth*Math.cos(t)).addScaledVector(along,.005*fold).toArray();
  },false,true);
  // Sample a strip on the actual ring edges for zippers and piping.
  return (row,j,h=.0015)=>{
    const k=Math.floor(j), u=j-k;
    const a=index(row,k)*3, d=index(row,k+1)*3;
    return [0,1,2].map(c=>(b.p[a+c]+b.n[a+c]*h)*(1-u)+(b.p[d+c]+b.n[d+c]*h)*u);
  };
}

function tape(b,col,at,first,last,j,w,h) {
  for(let i=first;i<last;i++) {
    const a=at(i,j,h), d=at(i+1,j,h);
    b.quad(col,at(i,j-w,h),at(i+1,j-w,h),d,a);
    b.quad(col,a,d,at(i+1,j+w,h),at(i,j+w,h));
  }
}

// The visor wraps around to two pivots. Sweep both its margins up into
// the temple and lift the bottom of the padded liner clear of the nape.
// Painting and glazing use separate vertices at their shared boundary.
export function helmet(b,lod,col,full,y,z,yaw,pitch=-.037) {
  const start=b.p.length/3, n=[8,16,32][lod], quarter=n/4;
  const paint=new Color(col);
  paint.r=-3-paint.r;
  const edge=new Color(edging), mask=new Color(0x706d68);
  const columns=[];
  for(let j=0;j<n;j++) {
    const a=j*tau/n, s=Math.sin(a), c=Math.cos(a);
    const u=Math.min(1,Math.min(j,n-j)/quarter);
    const bottom=-.112+(full?-.012:.012)*Math.max(0,c)-.046*Math.min(0,c);
    const low=(full?-.042:-.069)*(1-u*u), high=.058-.029*u*u;
    const chin=full?Math.max(0,c):0;
    const profile=[
      [bottom,.094,.109+.035*chin,.014], [bottom+.01,.111,.132+.034*chin,.012],
      [low-.018,.131,.145+.031*chin,.008], [low-.006,.135,.148+.016*chin,.008],
      [low,.138,.16+.011*chin,.007], [low*.58+high*.42,.14,.166+.01*chin,.008],
      [high,.139,.161,.009], [high+.007,.141,.163,.009],
      [high+.023,.135,.154,.009], [.092,.122,.14,.01],
      [.119,.098,.115,.011], [.141,.069,.082,.011], [.154,.036,.044,.011],
      [.158,.002,.002,.011]
    ];
    columns.push(profile.map(([h,w,d,center])=>new Vector3(s*w,h,center-c*d)));
  }
  const rings=select(lod,[0,1,2,3,4,5,6,7,8,9,10,11,12,13],[0,1,2,4,5,6,7,9,11,13],[0,4,6,9,11,13]);
  const cached=[];
  const normal=new Vector3(), tangent=new Vector3();
  function vertex(j,i,c) {
    j%=n;
    // A shared normal across shell and rubber avoids a polygonal rim.
    const key=(j*14+i)*4+(c===paint?0:c===edge?1:c===mask?2:3);
    if(cached[key]!==undefined)return cached[key];
    const k=b.p.length/3, col=columns[j], p=col[i];
    normal.subVectors(col[Math.min(13,i+1)],col[Math.max(0,i-1)])
      .cross(tangent.subVectors(columns[(j+1)%n][i],columns[(j+n-1)%n][i])).normalize();
    b.p.push(p.x,p.y,p.z);
    b.n.push(normal.x,normal.y,normal.z);
    b.c.push(c.r,c.g,c.b);
    cached[key]=k;
    return k;
  }
  for(let j=0;j<n;j++)for(let k=1;k<rings.length;k++) {
    const i=rings[k-1], next=rings[k], segment=Math.min(j,n-1-j), a=segment/quarter;
    let c=paint;
    if(a<1&&i>=4&&i<6)c=smoked;
    else if((a<1&&(i===3||i===6))||next===1)c=edge;
    else if(!full&&a<.56&&i<4)c=mask;
    // Crown vents, chin intake and a reflective strip across the rear.
    else if(lod===2) {
      if(i===7&&segment===14)c=edge;
      if(i===3&&(segment===12||segment===13))c=mask;
    }
    const A=vertex(j,i,c), B=vertex(j,next,c), C=vertex(j+1,next,c), D=vertex(j+1,i,c);
    b.i.push(A,B,C,C,D,A);
  }
  // Black liner and a crown cap, also visible in the road reflection.
  for(let j=1;j<n-1;j++) {
    b.i.push(vertex(0,0,edge),vertex(j,0,edge),vertex(j+1,0,edge),
      vertex(0,13,paint),vertex(j+1,13,paint),vertex(j,13,paint));
  }
  if(lod===2) {
    // Scoop inlets on the shell. Interpolate the actual crown and chin
    // vertices, leaving a recess below the leading lip of each vent.
    const section=(a,k)=>{
      const j=Math.floor(a);
      const p=columns[(j+n)%n][k],q=columns[(j+n+1)%n][k];
      return p.clone().lerp(q,a-j);
    };
    function vent(center,half,start,end) {
      const hood=start>6;
      const face=(u,v,offset)=>{
        const t=2*v-1, w=half*(1-.31*u*u);
        const a=center+t*w;
        const i=start+(end-start)*u-.147*t*t;
        const h=Math.floor(i);
        const p=section(a,h).lerp(section(a,h+1),i-h);
        return p.addScaledVector(p.clone().normalize(),offset).toArray();
      };
      const lift=(u,t)=>.0003+(hood?.0082:.0063)*(hood?1-u*u:.584+.416*u)*(1-.764*t*t);
      const outer=(u,v)=>face(u,v,lift(u,2*v-1));
      const leading=hood?0:1;
      surface(b,hood?paint:edging,5,6,outer);
      for(const side of [0,1])surface(b,edging,5,1,(u,t)=>face(u,side,lift(u,1)*t),!side);
      for(const h of [0,1])surface(b,h===leading?0x0b0b11:edging,6,1,
        (v,t)=>face(h,v,lift(h,2*v-1)*t),!!h);
      if(!hood) {
        for(const u of [.19,.39,.59]){
          surface(b,0x08080a,7,1,(v,t)=>{
            const h=u+.094*t;
            return face(h,.133+.734*v,lift(h,(v-.5)*1.468)+.0013);
          });
        }
      }
    }
    for(const s of sides)vent(s*1.57,.614,8.11,10.37);
    if(full)vent(0,1.335,1.39,2.75);
  }
  if(lod===2)for(const s of sides) {
    // The bevel on the clear polycarbonate visor catches a continuous
    // thin line, independently of changes of colour inside the helmet.
    const p=(i,k)=>columns[(n+s*i)%n][k];
    for(let j=0;j<quarter;j++) {
      const rim=(i,k)=>p(i,k).clone().multiplyScalar(1.009).toArray();
      b.rod(0x5b6165,rim(j,4),rim(j+1,4),.0011,4);
      b.rod(0x232328,rim(j,6),rim(j+1,6),.0019,4);
    }
    for(const [x,r,tint] of [[.139,.023,edging],[.145,.015,0x615f60],[.149,.006,0x252329]]) {
      b.cylinder(tint,s*x,.013,.006,r,.008,10,0,Math.PI/2);
    }
  }
  movePart(b,start,[0,y,z],yaw,pitch);
}

function jacket(b,lod,body) {
  const {seat,hip,h,w,lean,cloth,bag,hood,yoke}=body;
  const shade=tone(cloth,.48), lining=tone(cloth,.23);
  const rows=[
    [.096,.013,.14,.118,.44],[.119,.012,.174,.134,.62],
    [.138,.011,.189,.141,.78],[.15,.003,.194,.143],
    [.166,-.003,.18,.132,.71],[.181,0,.193,.146],
    [.208,.002,.181,.137,.89],[.234,0,.188,.14],[.261,0,.174,.131,.82],
    [.32,-.006,.177,.137],[.393,-.009,.193,.144],[.453,-.009,.202,.135],
    [.495,0,.201,.123],[.519,0,.18,.112],[.548,0,.125,.092,.83],[.555,0,.09,.079,.71]
  ].map(([y,z,rx,rz,t=1])=>[0,seat+y*h,hip+z-lean*y/.54,w*rx,rz,yoke&&y>.446?t*.41:t]);
  const n=[7,12,20][lod];
  const sections=select(lod,rows,[0,2,4,5,7,8,10,12,13,15],[0,2,8,11,15]);
  const at=garment(b,cloth,sections,n,true);
  const neck=hip-lean;
  shell(b,edging,'y',[
    [seat+.517*h,neck,.084,.089],[seat+.637*h,neck-.021,.074,.081]
  ],[6,8,12][lod]);
  if(lod) {
    const collar=(hood?[
      [.481,.047,.135,.105],[.505,.064,.15,.108],[.534,.052,.157,.114],
      [.554,.036,.145,.11],[.588,.011,.115,.112],[.598,-.005,.081,.09]
    ]:[
      [.506,0,.096,.078],[.538,.001,.111,.101],[.566,.006,.104,.099],
      [.585,.006,.111,.105],[.593,.006,.097,.095],[.592,.006,.081,.09]
    ]).map(([y,z,rx,rz])=>[seat+y*h,neck+z,rx*w,rz]);
    const edge=shell(b,shade,'y',select(lod,collar,[0,2,4,5],[]),n);
    tape(b,lining,at,1,sections.length-1,0,.116);
    if(lod===2) {
      // A reflective welt across the back of the rain shell.
      if(yoke||hood&&!bag)for(let j=6;j<14;j++) {
        const u=at(11,j,.002),v=at(11,j+1,.002);
        b.quad(yoke?0xbcbab3:shade,u,v,[v[0],v[1]+.007,v[2]],[u[0],u[1]+.007,u[2]]);
      }
      tape(b,0x77706a,at,2,13,0,.041,.0025);
      b.rod(alloy,at(11,0,.004),at(12,0,.004),.0035,5);
      for(const s of sides) {
        tape(b,shade,at,3,7,s*2.55,.145);
        tape(b,0xaaa49a,at,11,12,s*3.45,.059);
        tape(b,lining,at,3,10,s*4.75,.17);
        if(hood) {
          const start=edge(4,s*.96,.001), mid=at(12,s*1.22,.004), tip=at(11,s*1.36,.005);
          b.rod(lining,start,mid,.0025,4);
          b.rod(lining,mid,tip,.0025,4);
          b.rod(edging,tip,at(11,s*1.36,.014),.0045,5);
        }
      }
    }
  }
  if(!bag)return;
  // A small day pack resting against the back, clear of the pillion.
  const pack=[
    [.112,.113,.097,.036],[.141,.16,.145,.077],[.202,.167,.153,.094],
    [.407,.157,.145,.092],[.469,.139,.129,.073],[.497,.13,.094,.042]
  ].map(([y,z,rx,rz])=>[seat+y*h,hip+z-lean*y/.54,rx,rz,.54]);
  const profile=shell(b,0x37363c,'y',select(lod,pack,[0,1,2,3,5],[0,2,3,5]),n);
  if(!lod)return;
  const k=n/2;
  for(const s of sides) {
    tape(b,edging,at,lod===2?7:4,sections.length-2,s*n*.128,n*.021,.003);
    b.quad(0xb8b7b4,profile(2.22,k),profile(2.3,k),profile(2.3,k+s),profile(2.22,k+s));
  }
  if(lod===2) {
    b.oval(0x24242a,0,seat+.231*h,hip+.244-lean*.48,.252,.134,.061,0,-lean,0,10,5);
  }
}

function sleeves(b,d,lod,body,s) {
  const {seat,hip,h,w,lean,cloth,back,yoke}=body;
  const shoulder=hip-lean*.92;
  const ex=back?.251:.23+.026*w, ey=seat+(back?.231:.269)*h;
  const ez=shoulder-(back?.121:.211);
  // The pillion wraps both arms around the jacket. Otherwise the wrist
  // reaches the grip centre, even on the lower bars of the city scooter.
  const x=back?.176:d.grip, y=back?d.seat+.189:d.barY, z=back?.155:d.barZ;
  const bend=(t,r,r2=r,light=1)=>[ex+(x-ex)*t,ey+(y+.018-ey)*t,ez+(z-ez)*t,r,r2,light];
  const rows=[
    [.127*w,seat+.493*h,shoulder+.015,.071,.059,.8],
    [.167*w,seat+.475*h,shoulder,.079,.086],
    [.196*w,seat+.445*h,shoulder-.02,.078,.081],
    [.21*w,seat+.401*h,shoulder-(back?.033:.077),.073,.078],
    [ex-.023,ey+.085,ez+(back?.067:.095),.071,.069],[ex-.014,ey+.069,ez+(back?.056:.071),.06,.065,.72],
    [ex-.01,ey+.052,ez+(back?.041:.054),.071,.069],[ex-.006,ey+.036,ez+.031,.065,.069],
    [ex,ey+.019,ez+.018,.067,.074],[ex,ey+.005,ez,.069,.071],
    bend(.08,.062,.066,.74),bend(.147,.071,.069),bend(.32,.065,.067),
    bend(.434,.058,.06,.86),bend(.486,.065,.062),bend(.594,.058,.057),
    bend(.634,.064,.059),bend(.685,.056,.053),bend(.732,.056,.055),
    bend(.751,.046,.045,.45),bend(.816,.044,.042,.42),bend(.847,.032,.027,.24)
  ].map(([x,y,z,r,q,light=1],i)=>[s*x,y,z,r,q,yoke&&i<4?light*.41:light]);
  const n=[5,8,12][lod];
  const at=garment(b,cloth,select(lod,rows,[0,1,2,3,5,6,8,9,11,13,16,18,21],[0,1,4,9,12,21]),n);
  if(lod===2) {
    tape(b,tone(cloth,.61),at,2,18,s*3,.088,.0025);
    tape(b,0xc8c5b9,at,5,8,s*3,.063,.0035);
    tape(b,0x989594,at,16,18,s*3,.063,.0035);
  }
  if(back) {
    b.oval(gloves,s*x,y+.012,z+.026,.098,.086,.149,0,0,0,lod?9:5,lod?5:3);
    return;
  }
  // Match the sweep of both grips. Bend the fingertips below the bar,
  // leaving daylight between the knuckles and the brake lever.
  const yaw=-s*Math.atan(.25);
  if(!lod) {
    b.oval(gloves,s*x,y+.011,z+.019,.103,.092,.144,yaw,0,0,6,4);
    return;
  }
  const first=b.p.length/3;
  const hand=[
    [-.044,.003,.036,.017],[-.024,.012,.047,.031],[.008,.024,.048,.025],
    [.049,.018,.045,.031],[.088,.017,.04,.034]
  ];
  shell(b,gloves,'z',hand,lod===2?10:7);
  if(lod===2) {
    b.oval(0x35343b,-s*.035,-.007,.014,.037,.044,.095,0,-.228,0,7,4);
    for(let j=0;j<4;j++) {
      b.oval(0x383640,s*(.021*j-.032),-.005,-.029,.023,.056-.003*j,.035,s*-.2,.27,0,6,4);
    }
  }
  movePart(b,first,[s*x,y,z],yaw);
}

function shoe(b,lod,x,y,z,back) {
  // Offsets from the ankle. The flat underside spans the whole peg, or
  // lands on the deck with the heel behind the ball of the foot.
  const sections=[
    [-.19,.021,.023,.007],[-.177,.016,.045,.012],[-.139,.012,.056,.012],
    [-.062,.012,.055,.012],[-.012,.014,.046,.014],[.045,.015,.046,.015],[.064,.02,.031,.012]
  ].map(([u,v,r,q])=>[u+z,y+v,r,q,.53,x]);
  if(lod)shell(b,back?0x8b8783:0x928d85,'z',select(lod,sections,[0,2,3,5,6],[]),lod===2?10:6);
  // At long range the mat merges into the rounded pan. Lower the
  // underside of the sole towards the hollow between its rising ends.
  const drop=u=>back?0:u<-.17?.003:u>.03?.0035:.0078;
  const profile=[
    [-.187,.033,.021,.009],[-.17,.039,.043,.021],[-.128,.046,.053,.026],
    [-.094,.05,.052,.032],[-.066,.057,.048,.039],[-.031,.069,.047,.051],
    [.006,.066,.043,.052],[.043,.058,.044,.04],[.061,.048,.032,.028]
  ].map(([u,v,r,q])=>[u+z,y+v,r,lod?q:v+drop(u),.75,x]);
  const at=shell(b,back?0xb0a79c:0x42424a,'z',select(lod,profile,[0,2,4,6,8],[0,2,5,8]),[6,8,12][lod]);
  if(lod!==2)return;
  for(const s of sides) {
    for(let j=0;j<3;j++) {
      const i=3+j*.639;
      b.quad(0xb2afa4,at(i,0),at(i+.138,0),at(i+.138,s),at(i,s));
    }
    b.quad(0x838289,at(6,3*s),at(7,3*s),at(7,3.52*s),at(6,3.52*s));
  }
}

function legs(b,d,lod,body,s) {
  const {seat,hip,pants,back}=body;
  // The peg axis is at 303 mm, plus 15 mm for its rubber. Only the
  // closest mat has raised tread. Bow the pillion calves around the tub.
  const x=back?.25:.11, y=back?.3185:d.deck+(lod===2?.0054:0), z=back?.344:-.044;
  const kx=back?.276:.105, ky=seat-(back?.137:.098), kz=back?.211:-.153;
  const calf=(t,r,r2=r,tone=1)=>[
    kx+(x-kx)*t+(back?.052*t*(1-t):0),ky+(y-ky)*t,kz+(z-kz)*t,r*(back?.929:1),r2,tone
  ];
  const rows=[
    [.07,seat+.068,hip+.071,.056,.055,.66],[.088,seat+.078,hip+.034,.089,.081,.85],
    [back?.142:.091,seat+.067,hip-.04,.093,.092],
    [back?.228:.098,seat+.036,hip-.148,.088,.092],
    [kx,ky+.076,kz+.096,.083,.08],[kx,ky+.062,kz+.054,.079,.076],
    [kx,ky+.039,kz+.017,.079,.08],[kx,ky,kz,.079,.082],
    calf(.107,.074,.079),calf(.16,.066,.073,.74),calf(.211,.073,.08),
    calf(.304,.071,.078),calf(.432,.066,.073),calf(.553,.058,.065),
    calf(.589,.054,.057,.78),calf(.644,.06,.06),calf(.69,.055,.056),
    calf(.72,.058,.056),calf(.76,.053,.053),calf(.79,.048,.046,.53)
  ].map(([x,...p])=>[s*x,...p]);
  const at=garment(b,pants,lod?rows:[0,2,3,5,7,10,19].map(i=>rows[i]),[5,10,12][lod]);
  if(lod) {
    tape(b,tone(pants,.55),at,2,18,s*(lod===2?3:2.5),.061,.002);
    // Gather at the cuff above the sneaker. Follow both sides of the seam.
    const n=lod===2?12:10;
    for(let j=0;j<n;j++) {
      b.quad(tone(pants,.68),at(17,j),at(18,j),at(18,j+1),at(17,j+1));
    }
  }
  shoe(b,lod?2:0,s*x,y,z,back);
}

// Dress is keyed to each entry on the lane timetable. Preserve the red
// helmet and sand jacket seen crossing behind the front row.
export function commuters(b,d,lod,cloth,passenger=false) {
  const sand=cloth===0xe3c6a8;
  const helmets=[0x272831,0x747982,0x403137,0xcec9bb,0x263448];
  const index=cloth%helmets.length;
  const color=sand?0xb33833:cloth===0xe2d9d5?0xebe6de:helmets[index];
  function rider(back) {
    const seat=d.seat+(back?d.step:0), hip=back?.574:passenger?.206:.236;
    const lean=back?.057:d.type==='sport'?.133:.078+.007*index;
    const h=back?.944:.968+index*.019, w=back?.905:.931+index*.032;
    const pants=back?0x393a49:sand?0x494754:cloth%2?0x394154:0x34323a;
    const bag=!back&&!passenger&&(cloth===0xeb5931||cloth===0xc05b6f);
    // Alternate hooded windbreakers with short collars and rain shells.
    const cut=(cloth>>>12)%3, hood=back?index%2===0:sand||cut===2, yoke=!back&&cut===0;
    const body={seat,hip,h,w,lean,pants,back,bag,hood,yoke,cloth:back?0x90878b:cloth};
    const hips=[[-.015,.01,.117,.086],[.022,.014,.162,.133],[.072,.012,.179,.144],[.14,-.01,.148,.118]]
      .map(([y,z,rx,rz])=>[seat+y,hip+z,rx*w,rz,.83]);
    shell(b,pants,'y',select(lod,hips,[0,2,3],[0,2,3]),[6,9,14][lod]);
    for(const s of sides)legs(b,d,lod,body,s);
    // Above a parked row the head and torso are usually the only parts
    // visible to the camera. Retain the folds and visor at street range.
    const upper=lod?2:0;
    jacket(b,upper,body);
    for(const s of sides)sleeves(b,d,upper,body,s);
    const pitch=back?-.116:sand?-.098:.024-.032*index;
    helmet(b,upper,back?0xe9e2cc:color,!back&&(sand||index<2),
      seat+.689*h,hip-lean-.045,back?.158:(index-2)*.047,pitch);
  }
  rider(false);
  if(passenger)rider(true);
}
