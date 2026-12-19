import * as T from 'three';
import {alloy,smoked,paint} from './bodywork.js';
import {surface,curve,sweep,mix,power,trim,inset,lampHeight,fair,smoothSurface} from './scooter-surfaces.js';

// The two remaining colour channels carry continuous lens coordinates
// through each reflector. They also follow it when the steering is turned.
const optic=id=>(u,v)=>new T.Color(-id,u,v);
const clear=optic(9), orange=optic(10), ruby=optic(11), runningAmber=optic(12);
const beam=optic(14), tail=optic(15);

// Stamp a domed insert onto the actual mould. Function xy parametrises
// the aperture, p returns world units on the cowl. Individual lips stand
// a few mm proud of one another, leaving a black reveal and a rolled rim.
function insert(b,lod,p,xy,col,flip=false,rim=alloy,depth=.019) {
  const nu=[4,8,16][lod], nv=[2,4,8][lod];
  function layer(tint,scale,h,bulge,bevel) {
    const point=(u,v,depth=h)=>{
      const [x,y]=xy(.5+(u-.5)*scale,.5+(v-.5)*scale);
      return p(x,y,depth+16*bulge*u*v*(1-u)*(1-v));
    };
    surface(b,tint,nu,nv,point,flip);
    if(bevel) {
      // On the bar-mounted lamps this return is also the painted lip
      // of the nacelle. Roll out around the glass before tucking the
      // far edge several centimetres back into the handlebar cover.
      const collar=depth>.019, count=collar?[2,4,7][lod]:1;
      const path=collar?curve([[1,0],[1.045,.018],[1.083,.077],[1.176,.231],
        [1.275,.646],[1.08,1.18],[.719,1.5]]):null;
      function edge(u,v,r){
        if(!collar)return point(u,v,h-depth*r);
        const [k,t]=path(6*r);
        const [x,y]=xy(u,v);
        return p(x*k,y*(1+.543*(k-1)),h-depth*t);
      }
      const color=collar?paint:bevel;
      for(const j of [0,1]) {
        surface(b,color,nu,count,(u,r)=>edge(u,j,r),!!j===flip);
        surface(b,color,nv,count,(v,r)=>edge(j,v,r),!!j!==flip);
      }
    }
  }
  if(lod||depth>.019)layer(inset,1,.006,.001,trim);
  if(lod===2)layer(rim,.927,.008,.001);
  layer(col,lod===2?.865:lod?.893:.969,.01,.009);
}

// A station is [across, lower, upper]. Cubics keep the two flanks
// tangent through long swept-back turn indicators.
function outline(points) {
  const sample=curve(points);
  return (u,v)=>{
    const [x,lo,hi]=sample((points.length-1)*u);
    return [x,mix(lo,hi,v)];
  };
}

function capsule(w,h,exponent=.68) {
  return (u,v)=>{
    const a=(u-.5)*Math.PI;
    return [Math.sin(a)*w,(2*v-1)*(.015+.985*power(Math.cos(a),exponent))*h];
  };
}

export function headlamp(b,d,lod,housing,options) {
  if(d.type==='sport'||d.type==='electric')return;
  const city=d.type==='city', lit=options.running||options.kit==='lit';
  const h=d.barY;
  // Set the back of the headlight into the steering nacelle. The
  // shoulder curves away into the black instrument moulding.
  const square=options.kit==='rack'||options.kit==='box'||options.kit==='mesh';
  const shape=square?capsule(city?.086:.112,city?.046:.052,.354):
    city?capsule(.076,.064,.959):outline([
    [-.112,.011,.024],[-.108,-.015,.049],[-.078,-.048,.05],
    [-.053,-.058,.049],[0,-.063,.046],
    [.053,-.058,.049],[.078,-.048,.05],[.108,-.015,.049],[.112,.011,.024]
  ]);
  const front=(x,y,r)=>[x,h+y,-.569+(city?.156:.292)*y+(city?2.975:3.667)*x*x-r+(city?-.011:0)];
  insert(b,lod,front,shape,lit?beam:clear,true,city||square?alloy:0x68686c,.102);
  if(lod)for(const s of [-1,1]){
    const p=(i,v)=>housing(i,v*s,.003);
    sweep(b,trim,[p(4.02,1.65),p(4.17,1.28),p(4.12,1.13),p(4.81,.818),p(4.93,.559)],.0014,5);
  }
}

export function face(b,d,lod,point,options) {
  const sport=d.type==='sport', ev=d.type==='electric', city=d.type==='city';
  const lit=options.running||options.kit==='lit';
  const indicator=options.kit==='signal'?runningAmber:orange;
  const mount=s=>(x,y,h)=>{
    const p=point(y,x*s,h);
    p[1]+=h*.45;
    return p;
  };
  if(city&&options.kit==='mesh'){
    // A pressed vent on the older rounded city apron. Each louvre
    // follows the nose, including its upper return above the opening.
    const grille=(u,v,h)=>{
      const a=2*v-1;
      return point(7.69+u*1.99+.074*a*a,a*(.216+.093*u)*(1-.118*Math.abs(2*u-1)**8),h);
    };
    surface(b,alloy,lod?10:3,lod?8:4,(u,v)=>grille(u,v,.005));
    for(let i=0;i<5;i++){
      const slot=(u,v,h)=>grille(.131+i*.167+.09*u,.116+.768*v,h);
      surface(b,trim,1,lod?7:4,(u,v)=>slot(u,v,.0084));
      if(lod)surface(b,0xa6a5a3,1,7,(u,v)=>slot(.88+.41*u,v,.012-.005*u));
    }
  }
  if(ev&&options.kit==='pair') {
    // Small round projectors, high on the ivory city runabout.
    for(const s of [-1,1]){
      const glass=capsule(.248,.533,.957),project=mount(s);
      const aperture=(u,v)=>{
        const [x,y]=glass(u,v);
        return [.34+x,9.963+y];
      };
      insert(b,lod,project,aperture,lit?beam:clear,s>0,alloy);
      if(lod) {
        // A short turned bezel follows the curvature of the apron.
        const rim=Array.from({length:29},(_,i)=>{
          const a=Math.PI*i/14;
          return project(.34+.248*Math.sin(a),9.963+.533*Math.cos(a),.01);
        });
        sweep(b,alloy,rim,.0033,6);
      }
    }
  } else if(ev) {
    // An oblong headlight set into the low leading edge. A narrow lip
    // catches the strip light above the recess.
    const aperture=outline([[-.63,7.26,7.41],[-.573,7.04,7.866],
      [-.453,6.988,7.949],[0,6.946,8.023],[.453,6.988,7.949],
      [.573,7.04,7.866],[.63,7.26,7.41]]);
    insert(b,lod,mount(1),aperture,lit?beam:clear,true,alloy);
    if(lod){
      const peak=Array.from({length:19},(_,i)=>{
        const [a,t]=aperture(i/18,1);
        return point(t+.012,a,.004);
      });
      sweep(b,smoked,peak,.004,6);
      // Recessed fastener behind the small inspection plug in the leg shield.
      const face=(u,v,r)=>{
        const [x,y]=capsule(.042,.171,.846)(u,v);
        return point(9.124+y,x+.101,r);
      };
      surface(b,trim,8,6,(u,v)=>face(u,v,.0029));
      surface(b,inset,8,6,(u,v)=>face(.1+.8*u,.065+.87*v,.0038));
    }
  }
  if(sport){
    // A recessed central brow between two independently glazed optics.
    const profile=curve([[6.814,.054],[7.35,.119],[8.53,.197],[10.31,.377],[11.59,.519],[12.63,.406]]);
    const strip=(u,v,h)=>{
      const [t,a]=profile(u*5);
      const p=point(t,(v*2-1)*a,h);
      p[1]+=h*.48;
      return p;
    };
    const n=[5,10,20][lod];
    surface(b,smoked,n,[4,6,12][lod],(u,v)=>strip(u,v,.009));
    if(lod) {
      for(const s of [0,1])sweep(b,inset,Array.from({length:n+1},(_,j)=>strip(j/n,s,.008)),.0049,6);
      if(lod===2)for(const i of [.63,.698,.762]){
        const lip=v=>strip(i+.053*(v-.5)**2,v,.012);
        sweep(b,0x484950,[lip(.18),lip(.34),lip(.5),lip(.66),lip(.82)],.0029,5,2);
      }
    }
  }
  for(const s of [-1,1]){
    if(sport) {
      insert(b,lod,mount(s),outline([[.137,6.991,7.115],[.217,6.833,8.056],
        [.373,6.972,8.462],[.637,7.372,8.777],[.928,8.423,9.046],
        [1.07,9.214,9.254]]),lit?beam:clear,s>0,0x45464b);
      insert(b,lod,mount(s),outline([[1.004,8.06,8.27],[1.156,8.258,8.673],
        [1.287,8.527,8.906],[1.437,9.185,9.209]]),indicator,s>0,0x49474c);
      if(lod) {
        const pipe=[[8.77,1.334],[9.33,1.244],[10.05,1.093],
          [10.92,.873],[11.61,.613]].map(([t,a])=>point(t,s*a,.002));
        sweep(b,trim,pipe,.0019,5,2);
      }
    } else {
      const utility=options.kit==='box'||options.kit==='rack';
      const signal=ev?[[.842,7.773,7.936],[.921,7.886,8.65],[1.044,8.349,9.247],[1.164,9.255,9.585]]
        :utility?[[.585,8.72,8.963],[.72,8.674,9.066],[.884,8.718,9.208],[1.015,8.964,9.241],[1.075,9.2,9.297]]
        :city?[[.654,7.756,7.81],[.728,7.584,8.643],[.838,7.831,9.16],[.972,8.594,9.589],[1.063,9.371,9.682]]
          :[[.435,7.32,7.57],[.571,7.451,8.346],[.776,7.848,9.214],[1.053,8.525,9.63],[1.161,9.172,9.513],[1.189,9.493,9.521]];
      insert(b,lod,mount(s),outline(signal),indicator,s>0,ev?trim:alloy);
      if(ev&&options.kit==='pair'&&lod) {
        // A rolled bead follows the apron around the indicators.
        const bead=curve([[1.713,5.43],[1.554,6.51],[1.315,7.146],
          [1.242,7.84],[1.313,9.114],[1.361,10.619],[1.186,11.393],
          [.883,11.745],[.496,11.815],[0,11.817]]);
        const trimLine=Array.from({length:31},(_,i)=>{
          const [a,t]=bead(9*i/30);
          return point(t,s*a,.003);
        });
        sweep(b,trim,trimLine,.0041,6);
        sweep(b,alloy,trimLine.map(([x,y,z],i)=>[x+s*.003*(1-i/30),y+.001,z-.0024]),.0026,6);
      }
      if(utility)continue;
      if(lod&&!ev) {
        const edge=city?[[1.446,11.3],[1.326,10.4],[1.182,9.4],[1.145,8.4],[1.235,7.48]]:
          [[.249,6.941],[.359,7.66],[.492,8.835],[.689,10.122],[.954,11.409],[1.247,11.945]];
        const path=curve(edge);
        const lip=Array.from({length:22},(_,i)=>{
          const [a,t]=path(i*(edge.length-1)/21);
          return point(t,s*a,.0027);
        });
        sweep(b,city?alloy:trim,lip,.0017,5);
      }
    }
  }
}

// Sample the actual illuminated faces after steering and setting the
// stand. This keeps the external halos aligned with all four shells.
export function emitters(b) {
  const sum={};
  for(let i=0;i<b.p.length;i+=3){
    const r=b.c[i];
    const light=r===-12?(b.p[i]<0?'left':'right'):
      r===-14?'head':r===-15?'stop':null;
    // The side returns shine across the street. Place the rear-facing
    // sprite at the reflector behind the red centre section.
    if(!light||(light==='stop'&&Math.abs(b.p[i])>.104))continue;
    const p=sum[light]??=[0,0,0,0];
    for(let j=0;j<3;j++)p[j]+=b.p[i+j];
    p[3]++;
  }
  for(const p of Object.values(sum)){
    const count=p.pop();
    for(let j=0;j<3;j++)p[j]/=count;
  }
  return sum;
}

export function stoplamp(b,d,lod,{running,kit}) {
  const z=d.end;
  const ev=d.type==='electric', sport=d.type==='sport', city=d.type==='city';
  const utility=kit==='rack'||kit==='box';
  const height=lampHeight(d);
  // Across, inset from the tail, lower and upper edge, radial direction.
  // Continue around the corner until the optical axis faces sideways.
  // A reflected control net keeps the centre tangent through both halves.
  const reach=sport?.291:ev?.256:city?.242:utility?.222:.261;
  // Control curves of the lower and upper reveal, relative to the
  // optical centre. The EV has a thinner horizontal bar. The raised
  // corners of the sport lamp follow the upswept pillion pad.
  const [lower,upper]=sport?
    [[-.053,-.093,-.08,-.051,-.031,-.012,.003,.016,.024],
     [.032,.071,.068,.055,.057,.051,.045,.038,.027]]:
    ev?[[-.062,-.061,-.056,-.047,-.038,-.031,-.022,-.011,.005],
        [.036,.037,.037,.034,.027,.026,.023,.018,.012]]:
    city?[[-.074,-.078,-.058,-.029,-.013,-.011,-.006,.001,.011],
          [.048,.069,.058,.041,.035,.036,.032,.026,.018]]:
    utility?[[-.061,-.062,-.061,-.058,-.049,-.037,-.022,-.003,.012],
             [.061,.063,.062,.049,.042,.036,.034,.028,.019]]:
      [[-.074,-.073,-.064,-.049,-.028,-.009,.002,.012,.021],
       [.065,.063,.061,.054,.048,.046,.044,.039,.026]];
  const strip=[
    // Lateral distance, depth and outward normal of the lens rim
    [0,.048,0,1],
    [.074,.05,.136,.991],
    [.129,.067,.509,.861],
    [.166,.11,.795,.607],
    [.188,.149,.91,.414],
    [.201,.174,.949,.316],
    [.21,reach*.821,.981,.194],
    [.212,reach*.936,.994,.114],
    [.206,reach,1,0]
  ].map(([x,w,n,h],i)=>{
    const taper=i<4?1:ev?.959:city||utility?.981:1;
    return [x*taper,w,lower[i],upper[i],n,h];
  });
  const rail=fair([...strip.slice(1).reverse().map(([x,w,a,c,n,h])=>[-x,w,a,c,-n,h]),...strip]);
  const point=(t,v,r=0)=>{
    const [x,w,low,high,nx,nz]=rail((1+t)/2);
    const y=mix(low,high,v);
    const depth=r+(high-low)*.258*v*(1-v);
    return [x+nx*depth,height+y,z-w+nz*depth+.084*y];
  };
  const nx=[16,30,48][lod], nv=[4,6,11][lod];
  smoothSurface(b,inset,nx,nv,(u,v)=>point(2*u-1,v));
  for(const v of [0,1]) {
    // The top of the shell rolls over into the underside of the rail.
    // The lower return tucks behind the fender and plate lamp.
    const back=(u,s)=>{
      const t=u*2-1;
      const [x,y,w]=point(t,v);
      const arch=Math.sin(Math.PI*s);
      const centre=1-t*t;
      return [x*(1-.246*s*s),y+s*(v?-.008:-.013)*centre+(v?.016:-.009)*arch*centre,
        w-(v?.113:.072)*s];
    };
    smoothSurface(b,v?paint:trim,nx,lod?6:2,back,v===0);
    if(lod){
      const edge=Array.from({length:nx+1},(_,i)=>point(i*2/nx-1,v,.001));
      sweep(b,trim,edge,.0034,5);
    }
  }
  // The clear indicator occupies the outboard part of the cover.
  // The city version has the indicator above the red reflector.
  const start=ev?.128:city?.216:utility?.192:sport?.186:.163;
  const end=ev?.777:city?.697:utility?.698:sport?.885:.802;
  const divide=t=>{
    if(t<=start||t>=end)return 0;
    const q=(t-start)/(end-start);
    return (sport?.371:city?.531:ev?.361:utility?.684:.522)*Math.sin(Math.PI*q)**(utility?.48:.86);
  };
  const red=(u,v,r=0)=>{
    const t=(2*u-1)*.96;
    const corner=Math.abs(t);
    const dart=divide(corner);
    const low=(ev?.446:.066)+(city||ev?0:dart)+.045*corner**8;
    const top=.939-.112*corner**8-(city?dart:0);
    const dome=.0073+.0056*Math.sin(v*Math.PI);
    return point(t,mix(low,top,v),r+dome*(1-.85*corner**10));
  };
  // Spare integer part of lens U selects the reflector pattern. The
  // tag stays the same for the moving light and wet-road calculations.
  const kind=sport?1:ev?2:city?3:utility?4:5;
  const lens=(u,v)=>(running?tail:ruby)(u+2*kind,v);
  smoothSurface(b,lens,nx,nv,red);
  for(const s of [-1,1]){
    const turn=(u,v)=>{
      const t=mix(start+.002,end-.002,u);
      const opening=divide(t);
      const q=city?.955-opening*(1-v):ev?.239+(v-.5)*opening:.048+opening*v;
      return point(t*s,q,.0073+.0031*Math.sin(v*Math.PI));
    };
    smoothSurface(b,orange,[6,12,20][lod],lod?5:2,turn,s<0);
  }
  if(lod) {
    for(const j of [0,1]) {
      const path=Array.from({length:nx+1},(_,i)=>red(i/nx,j));
      sweep(b,j&&city?alloy:0x60151a,path,.0024,5);
    }
    const cat=(x,y,r)=>[x,.357+y,z-.021-.36*y+r];
    insert(b,lod,cat,capsule(.048,.016,.37),ruby,false,0x362934);
  }
}
