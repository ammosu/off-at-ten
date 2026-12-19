import * as T from 'three';
import { alloy, amber, paint, shell } from './bodywork.js';
import { surface, smoothSurface, sweep, movePart } from './scooter-surfaces.js';

// Axles run along X. Y is measured up from a level road, Z towards the
// tail. The tyre crown, hub and fork use the actual axle height of each
// wheel. The rear tyre can have a different profile from the front.
const rubber=new T.Color(-2,0,0);
const brushed=new T.Color(0,-1,.4);
const black=0x1b191f, abs=0x302e32, graphite=0x444247, steel=0x807d7c;
const tau=2*Math.PI, halfPi=Math.PI/2;
const {sin,cos}=Math;

// Revolve a section [axial position, distance from hub]. Cross the ring
// tangent with the profile tangent for smooth normals on the shoulder.
// The first and last rings are separate, so the rim can have a crisp lip.
function lathe(b,col,y,z,profile,sides) {
  const tint=new T.Color(col), start=b.p.length/3;
  for(let i=0;i<profile.length;i++){
    const [x,r]=profile[i],u=profile[Math.max(0,i-1)],v=profile[Math.min(profile.length-1,i+1)];
    const dx=v[0]-u[0],dr=v[1]-u[1],len=Math.hypot(dx,dr);
    for(let j=0;j<sides;j++){
      const t=tau*j/sides, cy=cos(t), sz=sin(t);
      b.p.push(x,y+r*cy,z+r*sz);
      b.n.push(-dr/len,dx*cy/len,dx*sz/len);
      // The tyre's width and unsteered azimuth are baked before posing.
      if(col===rubber)b.c.push(-2,x,t);
      else b.c.push(tint.r,tint.g,tint.b);
      if(i===0)continue;
      const a=start+(i-1)*sides+j,c=start+(i-1)*sides+(j+1)%sides;
      b.i.push(a,c,c+sides,a,c+sides,a+sides);
    }
  }
}

function tyre(b,d,lod,y,z,w,metal,running) {
  const n=[16,running?32:24,48][lod],r=d.rim;
  // The centreline is the only ring touching the road. Moulded ridges
  // run around the lettering-free sidewalls, just outside the bead.
  const shoulder=lod===2?[
    [.69*w,r-.003],[.86*w,r+.009],[.98*w,r+.028],
    [w,y-.046],[.977*w,y-.033],[.858*w,y-.021],[.67*w,y-.011],[.37*w,y-.003]
  ]:lod===1?[[.78*w,r],[w,y-.039],[.908*w,y-.021],[.52*w,y-.005]]:[[.84*w,r],[w,y-.025]];
  lathe(b,rubber,y,z,[...shoulder.map(([x,h])=>[-x,h]),[0,y],...shoulder.reverse()],n);
  if(lod===2)for(const s of [-1,1]){
    const bead=[[.857*w,r+.008],[.934*w,r+.014],[.926*w,r+.018]].map(([x,h])=>[x*s,h]);
    lathe(b,abs,y,z,s<0?bead:bead.reverse(),n);
    // Shallow moulding on the sidewall, inside the shoulder. Keep the
    // ridges dark and break them up with short, raised oblique bars.
    const wall=y-.046;
    const ridge=[[.993*w,wall-.0058],[w+.0012,wall-.0047],
      [w+.0014,wall-.003],[w,wall-.002], [w,wall+.002],
      [w+.0009,wall+.0032],[.994*w,wall+.0047]].map(([x,h])=>[x*s,h]);
    lathe(b,0x262529,y,z,s<0?ridge:ridge.reverse(),n);
    const mark=(a,r)=>[s*(w+.0007),y+r*cos(a),z+r*sin(a)];
    for(let j=0;j<6;j++)for(let k=0;k<5;k++) {
      const a=tau*(j+.062*k)/6;
      const patch=[mark(a,wall-.009),mark(a+.012,wall-.009),
        mark(a+.062,wall-.018),mark(a+.046,wall-.018)];
      b.quad(0x2c2b2c,...(s>0?patch:patch.reverse()));
    }
  }
  const lip=.77*w;
  const section=lod===2?[
    [-lip,r+.004],[-lip-.002,r+.001],[-lip,r-.004],[-lip+.013,r-.013],
    [lip-.013,r-.013],[lip,r-.004],[lip+.002,r+.001],[lip,r+.004]
  ]:lod===1?[[-lip,r+.003],[-lip,r-.011],[lip,r-.011],[lip,r+.003]]
    :[[-lip,r+.004],[0,r-.012],[lip,r+.004]];
  lathe(b,metal,y,z,section.reverse(),n);
}

function casting(b,d,lod,y,z,col) {
  const sport=d.type==='sport',electric=d.type==='electric',city=d.type==='city';
  const hub=electric&&z>0?.083:city?.053:.036;
  const count=city?3:electric?6:5;
  const disk=(t,r,x)=>[x,y+r*cos(t),z+r*sin(t)];
  for(let k=0;k<count;k++) {
    const a=tau*k/count;
    // Canted blades with a hollow web between them. A split at the tip
    // distinguishes the larger, darker wheels on the sport machines.
    for(const fork of sport&&lod?[-1,1]:[0]){
      const m=city?.39:.235, outer=d.rim-.008;
      const sections=lod===2?[
        [hub-.01,0,m,.018],[(hub+outer)*.5,.12+fork*.075,m*.56,.013],
        [outer,.222+fork*.142,m*.31,.022]
      ]:[[hub-.011,0,m,.013],[outer,.23+fork*.137,m*.39,.018]];
      for(let i=1;i<sections.length;i++){
        const point=(j,s,p)=>{
          const [r,t,span,x]=sections[j];
          return disk(a+t+p*span,r,s*x);
        };
        for(const s of [-1,1]){
          b.quad(col,point(i-1,s,-s),point(i,s,-s),point(i,s,s),point(i-1,s,s));
          if(lod)b.quad(graphite,point(i-1,s,s),point(i,s,s),point(i,-s,s),point(i-1,-s,s));
        }
        if(lod===2)for(const s of [-1,1]){
          b.rod(steel,point(i-1,s,s),point(i,s,s),.0017,4);
        }
      }
    }
  }
  b.cylinder(graphite,0,y,z,hub,.076,[8,12,22][lod],0,halfPi);
  if(lod===2) {
    const angle=.47;
    b.rod(black,disk(angle,d.rim-.012,.012),disk(angle,d.rim-.034,.022),.004,6);
    b.rod(steel,disk(angle,d.rim-.031,.021),disk(angle,d.rim-.038,.024),.0043,6);
  }
}

function brake(b,d,lod,y,z,w,front) {
  const sport=d.type==='sport';
  const r=front?(sport?.13:.099):.105;
  const x=(front?-1:1)*(w+.002),n=lod===2?36:16;
  const point=(angle,radius,offset=0)=>[x+offset,y+radius*cos(angle),z+radius*sin(angle)];
  // The band of holes in the rotor is open. At a distance it is reduced
  // to one swept ring to avoid flickering points on the moving wheel.
  const offset=front?.0036:-.0036;
  const inner=p=>[p[0]+offset,p[1],p[2]];
  const plate=(...vertices)=>{
    if(!front)vertices.reverse();
    b.quad(brushed,...vertices);
    if(lod===2)b.quad(steel,...vertices.map(inner).reverse());
  };
  const thickness=(a,c)=>b.quad(steel,a,c,inner(c),inner(a));
  for(let i=0;i<n;i++) {
    const a=i*tau/n,h=tau/n;
    const p=(t,v)=>point(a+h*t,r-v);
    if(lod===1) {
      plate(p(0,.032),p(1,.032),p(1,0),p(0,0));
    } else {
      // Drill each sector through the rotor. Stagger the hole centres
      // radially across the swept area, keeping the web rivets clear.
      const depth=.0127+.0032*(i%2);
      const rim=[p(1,depth),p(1,0),p(.5,0),p(0,0),
        p(0,depth),p(0,.032),p(.5,.032),p(1,.032)];
      const bore=rim.map((_,j)=>{
        const angle=j*tau/8;
        return p(.5+.00365*cos(angle)/(h*(r-depth)),depth-.00365*sin(angle));
      });
      for(let j=0;j<8;j++) {
        const k=(j+1)%8;
        plate(bore[j],rim[j],rim[k],bore[k]);
        thickness(bore[k],bore[j]);
        if(j%4===1||j%4===2)thickness(rim[j],rim[k]);
      }
    }
  }
  for(let k=0;k<6;k++){
    const a=k*tau/6;
    const web=[point(a-.28,.022,-x*.41),point(a+.21,.022,-x*.41),
      point(a+.25,r-.03),point(a-.02,r-.03)];
    b.quad(0x605e60,...(front?web:web.reverse()));
    if(lod===2){
      const seat=point(a+.056,.049,-x*.18);
      b.cylinder(graphite,...seat,.0085,.014,10,0,halfPi);
      seat[0]-=offset*2.1;
      b.cylinder(steel,...seat,.0058,.0064,6,0,halfPi);
      // Pressed bobbin joining the friction ring to the carrier.
      const lip=point(a+.116,r-.026);
      b.cylinder(0x908579,...lip,.0048,.008,10,0,halfPi);
      b.cylinder(graphite,...lip,.0026,.009,8,0,halfPi);
    }
  }
}

function wheel(b,d,lod,front,running,polished) {
  const start=b.p.length/3;
  const y=front?d.rf:d.rr,z=front?d.front:d.rear,w=.5*(front?d.frontWidth:d.rearWidth);
  const col=d.type==='sport'?0x514f53:d.type==='city'?0x878483:0x68666b;
  tyre(b,d,lod,y,z,w,col,running);
  // Machined spoke faces and a polished rim lip on a handful of castings.
  // The recessed web remains dark even on the polished wheels.
  if(polished&&lod)for(const s of [-1,1]) {
    const lip=.79*w;
    const arc=[[lip-.002,d.rim+.004],[lip+.003,d.rim+.001],[lip+.001,d.rim-.009]]
      .map(([a,r])=>[s*a,r]);
    lathe(b,alloy,y,z,s>0?arc:arc.reverse(),lod===2?48:20);
  }
  casting(b,d,lod,y,z,polished?alloy:col);
  if((front&&d.type!=='city')||(lod&&!front&&(d.type==='sport'||d.type==='electric')))
    brake(b,d,running&&lod?2:lod||1,y,z,w,front);
  if(running)b.spin.push([start,b.p.length/3,z,y]);
}

// Fork covers and the steel brake line stay stationary while the wheel
// spins. All of these parts, including the caliper, steer together.
function fork(b,d,lod) {
  const r=d.rf,z=d.front,offset=d.frontWidth*.5+.043;
  // The fork does not continue up through the fairing. Both legs
  // terminate in the lower yoke. Only the steering stem goes inside.
  const top=2*r+.035,reach=y=>z+(y-r)*(-.51-z)/(.635-r);
  const crown=reach(top), first=b.i.length;
  b.rod(black,[-offset,top,crown],[offset,top,crown],.013,lod?10:5);
  b.rod(abs,[0,top+.023,crown],[0,.617,-.504],.022,lod?10:6);
  b.cylinder(abs,0,top+.008,crown,.025,.035,lod?10:6);
  if(lod)for(const x of [-offset,offset]){
    b.rod(black,[x,top-.012,reach(top-.012)],[x,top+.008,reach(top+.008)],.021,10);
  }
  b.yoke=[first,b.i.length];
  for(const s of [-1,1]){
    const x=offset*s;
    const p=y=>[x,y,reach(y)];
    const sleeve=d.type==='city'?0x777476:d.type==='sport'?0x323034:graphite;
    b.rod(sleeve,p(r-.033),p(r+.186),.024,lod===2?12:6);
    // A rubber gaiter under the lower fork bridge shades the upper part
    // of each stanchion but leaves some polished slider in the light.
    const start=r+(d.type==='sport'?.246:d.type==='city'?.212:.221);
    b.rod(alloy,p(r+.18),p(start),.016,lod===2?10:5);
    b.rod(abs,p(start),p(top),.016,lod===2?10:5);
    if(!lod)continue;
    b.rod(black,p(r+.169),p(r+.193),.025,lod===2?12:6);
    b.cylinder(sleeve,x,r,z,.023,.055,10,0,halfPi);
    b.cylinder(steel,x+s*.028,r,z,.013,.015,6,0,halfPi);
    if(lod===2){
      b.rod(steel,p(r+.151),p(r+.155),.025,12);
      b.rod(black,p(r+.164),p(r+.169),.026,12);
      b.cylinder(abs,x+s*.037,r,z,.007,.005,8,0,halfPi);
    }
    {
      const [u,v,t]=p(r+.105);
      if(lod===2)b.cylinder(black,u+.022*s,v,t,.024,.009,16,0,halfPi);
      b.cylinder(amber,u+.027*s,v,t,.02,lod===2?.006:.014,lod===2?16:8,0,halfPi);
    }
  }
  if(!lod)return;
  b.rod(graphite,[-offset,r,z],[offset,r,z],.012,8);
  const x=-offset+.026,hub=d.type==='sport'?.11:d.type==='city'?.045:.086;
  const y=r+.045,c=z+hub;
  if(d.type==='city'){
    // The small drum has a cable-operated lever on the left side.
    b.cylinder(steel,-.043,r,z,.051,.014,14,0,halfPi);
    b.rod(graphite,[-.052,r-.008,z+.024],[x,y,c],.009,6);
    b.cylinder(steel,x,y,c,.008,.02,6,0,halfPi);
  } else {
    shell(b,graphite,'y',[
      [y-.044,c+.005,.013,.014,.5,x],[y-.033,c+.003,.028,.023,.55,x],
      [y+.026,c-.013,.027,.023,.54,x],[y+.049,c-.018,.019,.014,.62,x]
    ],lod===2?10:6);
    b.rod(graphite,[x,y,c],[-offset,y,z+.008],.014,6);
    if(lod===2)for(const dy of [-.016,.017]){
      b.cylinder(abs,x-.024,y+dy,c-dy*.52,.012,.012,10,0,halfPi);
      b.cylinder(steel,x-.032,y+dy,c-dy*.52,.005,.005,6,0,halfPi);
    }
  }
  if(lod===2) {
    const hose=[[x,y,c],[-offset-.008,r+.114,z+.092],
      [-offset-.014,r+.196,z+.094],[-offset-.004,top-.015,crown+.029],[-offset-.005,top+.028,crown+.047],[-.026,.601,-.49]];
    sweep(b,black,hose,.004,5,2);
    b.rod(steel,[-offset,r+.127,z+.053],[-offset-.005,r+.117,z+.093],.0035,4);
  }
}

// The crown follows the wheel. A narrow prow blends into a much deeper
// skirt where the guard clips over the two fork sliders.
function mudguard(b,d,lod,retro) {
  const sport=d.type==='sport', city=d.type==='city',r=d.rf,z=d.front;
  const w=d.frontWidth*.5+.015;
  const nu=[10,17,28][lod],nv=[6,10,16][lod];
  const shellColour=d.type==='electric'&&!retro?0x353338:paint;
  // A 3 mm return on a concentric crown. Keep the extra clearance
  // needed for the chords of the low-detail wheel and guard at speed.
  const gap=lod?.016:.019;
  const lead=sport?-1.231:city?-1.287:-1.238;
  const length=z-d.nose+(r+gap)*sin(lead);
  const shape=(u,v,inside=0)=>{
    const angle=lead+(1.327-lead)*u, a=halfPi*(2*v-1);
    const edge=1-cos(a), t=sin(a);
    const front=Math.max(0,1-4.55*u);
    const ear=Math.exp(-(((angle-.222)/.307)**2));
    const width=w*(.985+.082*ear-.096*front**3);
    // Fold down beside the fork, well outside the rounded tyre shoulder.
    const lip=.037*edge+ear*(sport?.061:.054)*edge**3;
    const rib=sport?.0037*sin(a*3)**2*(1-front):0;
    const radius=r+gap-lip+rib-.003*inside*(1-edge);
    const corner=t*t*(sport?.033:.027)*front**3;
    return [t*(width-.003*inside),r+radius*cos(angle)+corner*.38,
      z+radius*sin(angle)-length*front**2+corner];
  };
  smoothSurface(b,shellColour,nu,nv,shape);
  // Close the arch instead of leaving a paper-thin silhouette over rubber.
  const wall=(u,v)=>shape(u,v,1);
  if(lod===2)smoothSurface(b,black,nu,nv,wall,true);
  for(const s of [0,1]){
    surface(b,abs,nu,1,(u,v)=>shape(u,s,v),!s);
    surface(b,abs,nv,1,(u,v)=>shape(s,u,v),!!s);
    if(lod===2){
      const edge=Array.from({length:nu+1},(_,i)=>shape(i/nu,s));
      sweep(b,shellColour,edge,.0021,5);
    }
  }
  if(lod)for(const side of [-1,1]) {
    const x=side*w;
    shell(b,abs,'y',[
      [r+.111,z+.051,.009,.011,.71,x+.014*side],
      [r+.124,z+.044,.014,.026,.62,x+.011*side],
      [r+.151,z+.041,.013,.044,.54,x+.006*side],
      [r+.19,z+.029,.009,.035,.66,x]
    ],lod===2?10:6);
    if(lod===2)for(const off of [.018,.071]){
      b.cylinder(black,x+.019*side,r+.148,z+off,.009,.01,9,0,halfPi);
      b.cylinder(steel,x+.024*side,r+.148,z+off,.0055,.007,6,0,halfPi);
    }
  }
}

// Telescopic damper with a helical wire, capped by the two spring seats.
// The wire cross section rotates with the tangent to the helix, leaving
// space between coils for the polished centre rod to show through.
function damper(b,d,lod,s) {
  const x=s>0?.097:-.114;
  const point=t=>[x,d.rr+.031+t*.293,d.rear+.002-t*.092];
  b.rod(graphite,point(0),point(.405),.022,lod===2?10:6);
  b.rod(alloy,point(.4),point(1),.012,lod===2?9:5);
  const colour=d.type==='sport'?0xa4663a:steel;
  if(lod===1){
    for(let i=0;i<5;i++)b.rod(colour,point(.325+i*.116),point(.37+i*.116),.028,5);
    return;
  }
  b.rod(abs,point(.297),point(.35),.031,12);
  b.rod(abs,point(.881),point(1),.03,12);
  for(const t of [0,.948]){
    b.cylinder(graphite,...point(t),.023,.056,9,0,halfPi);
    b.cylinder(steel,...point(t).map((v,i)=>i?v:v+s*.031),.011,.014,6,0,halfPi);
  }
  const axis=new T.Vector3().fromArray(point(1)).sub(new T.Vector3().fromArray(point(0))).normalize();
  const u=new T.Vector3(1,0,0),v=new T.Vector3().crossVectors(axis,u);
  const tangent=new T.Vector3(),cross=new T.Vector3(),ring=new T.Vector3(),centre=new T.Vector3();
  const normal=new T.Vector3(),turns=6;
  surface(b,colour,turns*10,5,(t,s)=>{
    if(!s){
      const angle=tau*t*turns;
      ring.copy(u).multiplyScalar(cos(angle)).addScaledVector(v,sin(angle));
      centre.fromArray(point(.344+.554*t)).addScaledVector(ring,.024);
      tangent.crossVectors(axis,ring).multiplyScalar(.024*tau*turns).addScaledVector(axis,.173).normalize();
      cross.crossVectors(tangent,ring);
    }
    normal.copy(ring).multiplyScalar(cos(tau*s)).addScaledVector(cross,sin(tau*s));
    return normal.multiplyScalar(.0045).add(centre).toArray();
  },true,true);
}

function passengerPegs(b,lod,running,electric) {
  for(const side of [-1,1]){
    const p=(x,y,z)=>[side*x,y,z];
    const root=p(electric&&!running?.209:.164,running?.303:.321,.282);
    const tip=running?p(.264,.303,.282):p(electric?.212:.182,.343,.186);
    b.rod(graphite,p(.127,.298,.291),root,.023,6);
    b.rod(steel,root,tip,.016,7);
    if(lod===2){
      b.cylinder(abs,...root,.018,.041,9);
      b.cylinder(steel,...p(Math.abs(root[0]),root[1]+.022,.282),.007,.008,6);
      const mid=t=>tip.map((v,k)=>v*t+root[k]*(1-t));
      for(let j=0;j<5;j++)b.rod(abs,mid(.22+j*.15),mid(.33+j*.15),.018,6);
      b.oval(steel,...tip,.03,.029,.031,0,0,0,7,4);
    }
  }
}

// The engine, belt case and rear wheel pivot as a unit. Keep the inner
// edge of the case clear of the full-width tyre and expose the gap above
// the axle between the silencer bracket and the seat tub.
function transmission(b,d,lod) {
  const electric=d.type==='electric',r=d.rr,z=d.rear;
  if(!lod){
    // A narrow tail on the dark engine block keeps the full tyre clear.
    shell(b,graphite,'z',[
      [.175,r,.122,.069,.6,-.031],[.313,r+.024,.141,.11,.52,-.025],
      [.385,r,.056,.074,.63,-.12],
      [z+.069,r,.052,.068,.56,-.121]
    ],5);
    b.rod(abs,[.09,r,.286],[.115,r,z],.037,5);
    b.rod(steel,[-.112,r,z],[-.112,r+.303,z-.089],.022,5);
    b.rod(abs,[-.111,r+.064,z-.077],[-.128,r+.144,z-.198],.073,5);
    return;
  }
  const sides=lod===2?14:8;
  shell(b,abs,'z',[
    [.14,.208,.115,.067,.54],[.248,.232,.146,.107,.48],
    [.35,.248,.126,.091,.61],[.377,.252,.094,.061,.74]
  ],sides);
  // Drive cover, narrower at the clutch on belt-drive electrics.
  const front=electric?.333:.282,back=z-.027;
  const y=r+.011,bulge=electric?.053:.094;
  const belt=[
    [front-bulge,y,.032,.018,.85,-.125],
    [front-.84*bulge,y,.051,.064,.67,-.125],
    [front-.48*bulge,y,.063,.087,.55,-.125],
    [front,y,.068,.096,.56,-.125],
    [front+.074,y,.059,.086,.55,-.122],
    [back-.083,r,.047,.068,.52,-.116],
    [back,r,.052,.085,.59,-.118],
    [back+.06,r,.045,.074,.59,-.119],
    [back+.091,r,.034,.038,.73,-.117],
    [back+.099,r,.021,.011,.79,-.117]
  ];
  const cast=shell(b,electric?0x55545a:graphite,'z',belt,sides);
  // Bearing support on the other side. The heat shield leaves its lower
  // edge, axle nut and a little of the shock bolt visible.
  const arm=electric?0x646164:0x39363b;
  shell(b,arm,'z',[
    [.24,.236,.042,.071,.62,.097],[.363,.253,.033,.057,.52,.099],
    [z-.034,r+.008,.028,.037,.6,.101],[z+.033,r,.018,.022,.79,.098]
  ],sides);
  b.rod(graphite,[-.085,r,z],[.089,r,z],.015,8);
  b.cylinder(abs,.121,r,z,.024,.031,12,0,halfPi);
  b.cylinder(steel,.142,r,z,.013,.014,6,0,halfPi);
  b.cylinder(abs,-.183,y,front,.074,.032,18,0,halfPi);
  b.cylinder(electric?steel:0x514f51,-.2,y,front,.061,.009,18,0,halfPi);
  // The air cleaner is a separate black moulding, sitting above the belt.
  if(!electric)shell(b,abs,'z',[
    [.282,y+.102,.029,.032,.54,-.109],[.351,y+.12,.061,.057,.61,-.112],
    [.416,y+.146,.066,.071,.48,-.12],[.481,y+.163,.048,.062,.51,-.131],
    [.519,y+.166,.022,.033,.54,-.135]
  ],sides);
  if(lod!==2) {
    if(!electric)for(let j=-2;j<=2;j++){
      const h=.015*j;
      b.rod(0x252328,[-.205,y+h,front-.04],[-.205,y+h,front+.04],.004,4);
    }
    return;
  }
  for(let j=0;j<6;j++) {
    const t=tau*j/6+.14;
    b.cylinder(steel,-.202,y+.068*cos(t),front+.068*sin(t),.0052,.011,6,0,halfPi);
  }
  if(!electric){
    b.cylinder(black,-.205,y,front,.05,.004,20,0,halfPi);
    // Shuttered cooling intake on the front pulley.
    for(let j=-3;j<=3;j++){
      const h=.012*j,w=Math.sqrt(.05**2-h*h);
      b.rod(0x524e4d,[-.209,y+h,front-w],[-.209,y+h,front+w],.0037,5);
    }
    for(let j=0;j<3;j++){
      const h=y+.116+.017*j;
      b.rod(0x555255,[-.17,h,.362],[-.185,h+.025,.416],.0035,5);
      b.rod(0x555255,[-.185,h+.025,.416],[-.178,h+.044,.481],.0035,5);
    }
    b.rod(abs,[-.116,y+.09,.271],[-.165,y+.117,.324],.026,7);
  }
  for(const f of [-.191,-.31]){
    const p=k=>cast(k,f*sides,.003);
    for(let i=3;i<8;i++)b.rod(0x676368,p(i),p(i+1),.003,4);
    for(const i of [4,6,7])b.cylinder(steel,...p(i),.006,.011,6,0,halfPi);
  }
  b.cylinder(abs,-.162,r,z,.038,.02,14,0,halfPi);
  b.cylinder(0x59585b,-.173,r,z,.031,.006,14,0,halfPi);
  b.cylinder(steel,-.179,r,z,.012,.01,6,0,halfPi);
}

function silencer(b,d,lod) {
  const sport=d.type==='sport',city=d.type==='city';
  const end=d.end-(sport?.132:.082);
  const lift=sport?.375:city?.317:.346,delta=(lift-.196)/(end-.309);
  const y=z=>lift+(z-end)*delta;
  const x=sport?.161:.156;
  if(!lod){
    b.rod(abs,[x,.197,.311],[x,lift,end],.074,8);
    // Retain the glint of the heat guard on the distant silhouette.
    const side=(z,h)=>[x+.074,y(z)+h,z];
    const tone=sport?0xbdbbb8:0x919091;
    b.quad(tone,side(.365,.024),side(.365,-.021),side(.484,-.052),side(.484,.052));
    b.quad(tone,side(.484,.052),side(.484,-.052),side(end-.06,.013),side(end-.06,.047));
    return;
  }
  const header=[[.064,.201,.18],[.094,.144,.191],[.137,.136,.236],[x,.177,.313],[x,.228,.392]];
  sweep(b,0x574c46,header,.021,lod===2?9:6,lod===2?2:1);
  const ease=sport?.61:.83;
  const body=[
    [.303,y(.303),.034,.033,.8,x],[.34,y(.34),.056,.067,ease,x],
    [.413,y(.413),sport?.057:.068,.083,ease,sport?.172:x],
    [end-.091,y(end-.091),sport?.051:.07,.086,ease,sport?.18:x],
    [end-.044,y(end-.044),.063,.081,ease,x],[end-.024,y(end-.024),.056,.068,ease,x]
  ];
  shell(b,abs,'z',body,lod===2?18:12);
  // Pressed metal cover tapers up to the tail. A shallow second section
  // catches the street lamps along the rolled upper edge.
  const cover=shell(b,sport?0xbdbbb8:city?0x9b9996:0x848385,'z',[
    [.341,y(.341)+.006,.008,.022,.73,x+.054],
    [.411,y(.411)+.004,.012,.048,.55,x+.062],
    [.487,y(.487),.014,.055,.52,x+.066],
    [end-.151,y(end-.151)+.006,.013,.048,.56,x+.067],
    [end-.088,y(end-.088)+.023,.01,.031,.63,x+.066],
    [end-.065,y(end-.065)+.031,.006,.013,.69,x+.063]
  ],lod===2?12:6);
  const centre=t=>[x,y(t),t];
  // Rolled muffler lip and short soot-darkened outlet. The shoulders
  // have different slopes and the bore returns back into the silencer.
  const start=b.p.length/3, n=lod===2?28:14;
  lathe(b,graphite,0,0,[[-.056,.061],[-.038,.071],[-.016,.065],[-.012,.051]],n);
  lathe(b,sport?brushed:city?0x81807e:0x696967,0,0,[
    [-.026,.063],[-.023,.066],[-.011,.065],[-.003,.059],[.002,.046],[.002,.041]
  ],n);
  lathe(b,black,0,0,[[.002,.042],[.001,.031],[-.004,.019]],n);
  lathe(b,0x555456,0,0,[[-.007,.022],[.012,.022],[.014,.021],[.014,.017]],n);
  lathe(b,0x0d0c10,0,0,[[.014,.017],[-.017,.015],[-.018,.00001]],n);
  if(lod===2){
    lathe(b,steel,0,0,[[-.044,.069],[-.042,.072],[-.036,.072],[-.035,.069]],n);
    for(const a of [.28,2.381,4.47]){
      b.cylinder(graphite,.0003,.051*cos(a),.051*sin(a),.004,.007,6,0,halfPi);
    }
  }
  movePart(b,start,centre(end),-halfPi,0,Math.atan(delta));
  if(lod===2){
    for(const i of [1,4]) {
      b.cylinder(black,...cover(i,3,.001),.012,.004,12,0,halfPi);
      b.cylinder(steel,...cover(i,3,.003),.007,.007,6,0,halfPi);
    }
    for(const j of [1.53,3.72]){
      for(let i=1;i<=3;i++){
        const tone=j<2?alloy:abs;
        b.rod(tone,cover(i,j,.001),cover(i+1,j,.001),.0027,4);
      }
    }
    // Slotted pressings follow the changing slope of the cover.
    if(sport)for(let i=0;i<3;i++){
      const a=2.1+i*.22;
      const p=(u,v)=>cover(a+u,v,.002);
      b.quad(0x343036,p(0,2.38),p(.109,2.28),p(.35,3.46),p(.247,3.46));
    }
    for(const z of [.423,.553])b.rod(graphite,[.112,.241,z-.065],[x,y(z),z],.017,6);
  }
}

export function runningGear(b,d,lod,running=false,polished=false,retro=false) {
  const first=b.p.length/3;
  wheel(b,d,lod,true,running,polished);
  fork(b,d,running&&lod?2:lod);
  const guard=b.i.length;
  mudguard(b,d,lod,retro);
  b.guard=[guard,b.i.length];
  b.steer.push([first,b.p.length/3]);
  wheel(b,d,lod,false,running,polished);
  transmission(b,d,running&&lod?2:lod);
  if(d.type!=='electric')silencer(b,d,lod);
  if(lod){
    damper(b,d,lod,-1);
    if(d.type==='sport'||d.type==='electric')damper(b,d,lod,1);
  }
  if(lod||running)passengerPegs(b,lod,running,d.type==='electric');
}
