import {Color,Ray,Vector3,Triangle} from 'three';
import {paint,alloy} from './bodywork.js';
import {mould,curve,surface,sweep,skin,vinyl,inset,trim,mix,power,fair,smoothSurface} from './scooter-surfaces.js';

// The flat deck and inner leg shield form one footwell. The outer skin
// turns back under the leading edge, above the arc of the steering wheel.
function footwell(b,d,lod) {
  const h=d.deck, ev=d.type==='electric', sport=d.type==='sport';
  const count=[8,12,20][lod], parts=lod===2?2:1;
  const pan=mould(b,ev?paint:skin,'z',[
    [-.382,h+.107,h-.013,.109,.62],
    [-.341,h+.082,.143,.162,.54],
    [-.293,h+.009,.124,.184,.41],
    [-.213,h-.004,.126,.19,.33],
    [-.048,h-.004,.145,.188,.35],
    [.073,h+.004,.166,.185,.39],
    [.17,.326,.194,.182,.54],
    [.26,.381,.26,.156,.63]
  ],count,parts);
  if(lod) {
    mould(b,skin,'z',[
      [-.335,h+.045,h-.022,.146,.45],
      [-.281,h+.002,h-.033,.177,.36],
      [-.19,h,h-.032,.182,.26],
      [.03,h,h-.026,.175,.27],
      [.106,h+.024,h-.013,.154,.47]
    ],count,parts);
    for(const s of [-1,1]){
      const edge=[1.55,2,3,4,5,5.46,6.34].map(i=>pan(i,s*1.39,.001));
      sweep(b,inset,edge,.0045,5,parts);
      if(sport)sweep(b,paint,[1.43,2,3,4,5,6,6.37].map(i=>pan(i,s*1.93,.002)),.009,6,parts);
    }
  }
  if(lod===2) {
    // Recessed mat ribs and a centre battery/service hatch.
    for(const s of [-1,1]) {
      const v=(x,z)=>[s*x,h+.0018,z];
      for(let j=0;j<3;j++) {
        const x=.107+.0215*j;
        sweep(b,0x3d3c40,[v(x-.013,-.262),v(x,-.221),v(x+.002,-.169),v(x,-.043),v(x-.009,.017)],.0038,5,2);
      }
      for(let j=0;j<6;j++) {
        const z=-.227+j*.042;
        sweep(b,0x414145,[v(.009,z+.011),v(.041,z),v(.064,z-.014)],.0032,5);
      }
      sweep(b,inset,[v(0,-.265),v(.063,-.265),v(.081,-.247),v(.081,-.011),v(.064,.002),v(0,.002)],.003,4,2);
      for(const z of [-.249,-.012])b.cylinder(0x696669,...v(.066,z),.005,.003,8);
    }
  }
}

function saddle(b,d,lod,kit) {
  const sport=d.type==='sport', ev=d.type==='electric', small=d.type==='city';
  const h=d.seat, k=h+d.step, count=[8,16,24][lod], parts=[.58,1,2][lod];
  // The rear pad stands only a few centimetres proud. Keep a long
  // section either side of the ramp level, and carry enough foam right
  // back to the rail to leave a dark band over the painted return.
  const tip=small?.012:-.008, tail=d.end-(sport?.128:ev?.099:.109);
  const s=mould(b,vinyl,'z',[
    [tip,h-.066,h-.109,.049,.853],
    [tip+.01,h-.041,h-.135,.098,.722],
    [tip+.034,h-.014,h-.141,.136,.636],
    [tip+.082,h-.001,h-.135,.158,.564],
    [.139,h+.002,h-.122,.168,.538],
    [.222,h-.001,h-.115,.175,.525],
    [.296,h+d.step*.114,h-.107,.181,.509],
    [.37,h+d.step*.504,h-.1,.184,.493],
    [.45,k-.003,k-.102,.186,.51],
    [.543,k,k-.098,.182,.483],
    [tail-.131,k+.002,k-.096,.179,.511],
    [tail-.063,k+.002,k-.091,.168,.541],
    [tail-.026,k-.001,k-.087,.143,.617],
    [tail-.007,k-.015,k-.076,.112,.666],
    [tail,k-.036,k-.06,.065,.761]
  ],count,parts,true);
  if(kit==='strap'||kit==='basket') {
    // Reinforced passenger strap pulled over the dip between the pads.
    // Both stitched hems return under the cushion below the fasteners.
    const strap=(u,v)=>{
      const a=2.32*(2*v-1), lift=Math.exp(-a*a*.74);
      const p=s(7.368+u*.526-.189*lift,a,.009+.002*u*(1-u));
      p[1]+=.013*lift;
      return p;
    };
    const n=[12,20,38][lod];
    surface(b,0x312e2e,2,n,strap);
    for(const u of [0,1]){
      surface(b,0x221f23,n,1,(v,r)=>{
        const p=strap(u,v);
        return [p[0]*(1-.034*r),p[1]-.0058*r,p[2]];
      },u===0);
      if(lod) {
        const edge=Array.from({length:n+1},(_,j)=>strap(u,j/n));
        sweep(b,0x4b4641,edge,.0017,4);
        const pin=strap(.48,.028+.944*u);
        b.cylinder(0x66635f,...pin,.007,.006,8,0,Math.PI/2);
      }
    }
  }
  if(kit==='mesh'){
    // Removable open mesh drawn tight by an elasticated hem. Add the
    // ribbing in the seat's own length and girth coordinates.
    const net=new Color();
    const layer=(u,v,offset=0)=>{
      const w=v*2-1;
      const bunch=Math.sin(u*104+w*4)*w**4;
      return s(u*14,1.844*w,.008+.0025*bunch+offset);
    };
    surface(b,(u,v)=>net.setRGB(-13,u,v),[14,28,56][lod],[8,14,22][lod],layer);
    if(lod)for(const side of [0,1]){
      const edge=Array.from({length:29},(_,i)=>layer(i/28,side,.0007));
      sweep(b,0x333337,edge,.006,6,2);
    }
    return;
  }
  if(lod===2)for(const side of [-1,1]) {
    // Folded lower hem, raised cover piping and transverse seat join.
    const path=(a)=>Array.from({length:29},(_,i)=>s(i*.5,a*side,.001));
    sweep(b,inset,path(2.13),.0043,5);
    sweep(b,ev?0x555659:0x464548,path(1.16),.00165,5);
    if(!ev) {
      const seam=Array.from({length:13},(_,i)=>s(7.1+.52*(i/12)**2,side*i*.17,.001));
      sweep(b,sport?0x753c34:0x1c191b,seam,.0023,4);
    }
  }
}

// Locate each slot on the front face of the actual bucket. Its rake and
// rounding vary with the floor height and with the body cutout.
function vents(b,first,ev){
  const faces=[],ray=new Ray(new Vector3(),new Vector3(0,0,1)),hit=new Vector3();
  for(let i=first;i<b.i.length;i+=3){
    const at=j=>new Vector3().fromArray(b.p,b.i[i+j]*3);
    if(b.p[b.i[i]*3+2]>.095)continue;
    const tri=new Triangle(at(0),at(1),at(2));
    if(Math.min(tri.a.y,tri.b.y,tri.c.y)<.436)faces.push(tri);
  }
  for(const s of [-1,1])for(let i=0;i<4;i++) {
    const x=s*(.031+.014*i);
    const slot=(u,v)=>{
      const a=Math.PI*(u-.5);
      const y=(ev?.411:.396)+(ev?.023:.032)*Math.sin(a);
      const side=x+(.0036+.0008*Math.cos(a))*power(2*v-1,.82);
      ray.origin.set(side,y,0);
      let z=.095;
      for(const {a,b,c} of faces){
        if(ray.intersectTriangle(a,b,c,false,hit))z=Math.min(z,hit.z);
      }
      return [side,y,z-.0011-.0014*Math.sin(v*Math.PI)];
    };
    surface(b,inset,5,3,slot);
  }
}

function haunches(b,d,lod,utility) {
  const sport=d.type==='sport', ev=d.type==='electric', city=d.type==='city';
  const h=d.seat, k=h+d.step, count=[8,12,20][lod], parts=[.72,1,2][lod];
  // Front of storage bucket runs on into the footboard. The underside
  // clears the rear tyre by ~40 mm at the axle.
  const tail=d.end-.074;
  const first=b.i.length;
  const tub=mould(b,ev?paint:skin,'z',ev?[
    [.023,h-.119,h-.212,.089,.63],
    [.037,h-.104,.307,.141,.55],
    [.064,h-.096,.209,.164,.55],
    [.122,h-.094,.196,.174,.51],
    [.201,h-.088,.216,.184,.495],
    [.293,h-.079,.289,.197,.496],
    [.392,h-.064,.375,.209,.503],
    [.491,k-.076,.461,.216,.52],
    [.586,k-.059,.523,.213,.516],
    [.688,k-.045,.56,.195,.491],
    [tail-.03,k-.037,.604,.151,.535],
    [tail,k-.068,.646,.076,.72]
  ]:[
    // Raised hinge support nests in the underside of the seat.
    [.018,h-.107,h-.182,.078,.811],
    [.036,h-.091,.418,.132,.701],
    [.062,h-.086,d.deck-.022,.151,.635],
    [.115,h-.086,.215,.16,.56],
    [.19,h-.083,.249,.162,.56],
    [.287,h-.077,.323,.173,.56],
    [.371,h-.044,.383,.178,.55],
    [.465,k-.073,.45,.187,.59],
    [.56,k-.055,.503,.185,.56],
    [.669,k-.051,.533,.173,.58],
    [tail-.062,k-.069,.594,.14,.63],
    [tail,k-.101,.638,.079,.63]
  ],ev?[12,24,40][lod]:count,ev?[1,1.6,3][lod]:parts,true);
  if(lod===2)vents(b,first,ev);
  if(lod===2&&sport){
    // Access cover for the under-seat compartment. Wrap the inset onto
    // the storage tub so it follows the curved leading corner.
    for(const s of [-1,1]){
      const edge=[[.65,1.33],[.94,1.542],[1.51,1.686],[2.01,1.713],[2.18,1.706],[2.26,1.682],[2.28,1.604]];
      const p=q=>tub(q[0],s*q[1],q[0]>2.25?-.002:.0023);
      sweep(b,0x1f1e20,edge.map(p),.0028,5,2);
      const pin=tub(1.43,s*1.554,.004);
      b.cylinder(0x343337,...pin,.009,.005,10,0,Math.PI/2);
      pin[0]+=s*.004;
      b.cylinder(0x6c6763,...pin,.0045,.006,6,0,Math.PI/2);
    }
  }
  if(lod)for(const side of [-1,1]) {
    if(ev){
      // Return the rubber gasket into the cushion, including the rear
      // corner where the body starts rolling over towards the tail lamp.
      const lip=fair([[1,.36],[2,.641],[3,.671],[4,.739],[5,.798],
        [6,.813],[7,.829],[8,.797],[8.85,.685],[9.38,.411],[9.73,.101],[9.765,0]]);
      const gasket=Array.from({length:31},(_,i)=>{
        const [j,a]=lip(i/30);
        return tub(j,side*a,.0016);
      });
      sweep(b,trim,gasket,.0024,5);
      continue;
    }
    // Bring the seam out from under the front of the pad, folding
    // both ends inside the tub before they meet the painted shoulder.
    const joint=curve([[.226,.23,-.009],[.67,.583,.0007],[1,.812,.001],
      [1.36,.842,.001],[2.08,.799,.001],[2.66,.759,.001],[3.13,.724,0],[3.65,.656,-.009]]);
    const path=Array.from({length:21},(_,i)=>{
      const [j,a,r]=joint(7*i/20);
      return tub(j,side*a,r);
    });
    sweep(b,inset,path,.0028,5);
  }
  if(!ev)covers(b,d,lod,utility);
}

// One die from the forward edge of the storage bin around to the lamp.
// Z goes towards the tail. Each longitudinal station controls the two
// edges, shoulder width and depth of the rolled return. The first few
// stations turn in towards the dark knee panel, the last nest under the
// lens. No clipping plane runs through the paint.
export function sidePanel(d,utility=false) {
  const sport=d.type==='sport', city=d.type==='city';
  const h=d.seat, k=h+d.step, rear=d.end;
  const hem=utility?-.019:sport?.008:0;
  const nose=sport?.091:city?.023:.04;
  const taper=city?.009:0;
  const rise=sport?.016:city?-.017:0;
  const stations=fair([
    // top Z, Y, lower Z, Y, half beam, roll
    [.054+nose,h-.151,.048,.446,.108,.012],
    [.066+nose,h-.127,.064,.39,.154,.022],
    [.086+nose,h-.111,.082,.337,.176,.031],
    [.155+nose,h-.105,.128,.321,.185,.037],
    [.27+nose*.54,h-.094,.201,.363+hem+rise,.196,.044],
    [.416,k-.103,.32,.433+hem+rise,.211-taper,.051],
    [.516,k-.078,.453,.488+hem+rise,.22-taper,.053],
    [.602,k-.063,.561,.518+hem+rise*.55,.22-taper,.052],
    [rear-.221,k-.05,rear-.249,.556+hem,.208-taper,.048],
    [rear-.163,k-.046,rear-.181,.589+hem,.188,.044],
    [rear-.113,k-.047,rear-.123,.609+hem,.155,.037],
    [rear-.078,k-.056,rear-.088,.63+hem,.101,.027],
    [rear-.065,k-.073,rear-.079,.645+hem,.061,.017]
  ]);
  // Under-seat lip, shoulder, faint swage and sill are a single
  // section. Spacing slows at the two tight turns, with a longer
  // sweep across the flatter area above the air cleaner.
  const section=fair([
    [.044,-1.92],[-.008,-1.07],[-.011,-.681],[.047,-.396],
    [.155,-.171],[.266,-.038],[.352,.009],[.439,sport?-.061:-.023],
    [.551,-.092],[.676,-.125],[.828,-.273],[.937,-.585],
    [.995,-.722],[1.008,-1.197],[.973,-1.927]
  ]);
  return (u,v)=>{
    const [a,top,b,bottom,w,r]=stations(u);
    const [f,s]=section(v);
    // The crease rises a little as it goes aft. Fade it out over the
    // returns where the side turns away from the engine.
    const q=f+(.464-u)*.452*f*(1-f);
    const pinch=.005*Math.sin(Math.PI*q)**2*Math.exp(-(((u-.26)/.189)**2));
    return [w+r*s-pinch,mix(top,bottom,q),mix(a,b,q)];
  };
}

function covers(b,d,lod,utility) {
  const shell=sidePanel(d,utility);
  // On paint the spare green channel measures the shadow inside the
  // seat recess, along the knee cutout and beneath the rolled hem.
  const color=new Color();
  const enamel=(u,v)=>{
    const lip=.61*Math.exp(-47*v*v);
    const sill=.55*Math.exp(-53*(1-v)**2);
    const end=.32*Math.exp(-75*u*u);
    return color.setRGB(-1,Math.max(lip,sill,end),0);
  };
  const nx=[10,18,30][lod],ny=[11,16,22][lod];
  for(const side of [-1,1]){
    const point=(u,v,lift=0)=>{
      const [x,y,z]=shell(u,v);
      return [side*(x+lift),y,z];
    };
    smoothSurface(b,enamel,nx,ny,point,side<0);
    if(!lod)continue;
    // Beading on the turned-under edge, where the black liner clips in.
    const seam=Array.from({length:20},(_,i)=>point(.164+.666*i/19,.874,.0003));
    sweep(b,trim,seam,.0032,5);
    if(d.type==='city') {
      const wire=Array.from({length:21},(_,j)=>point(.19+j*.029,.635+.05*Math.cos(j*.115),.004));
      sweep(b,trim,wire,.005,5);
      sweep(b,alloy,wire.map(([x,y,z])=>[x+side*.0038,y+.001,z]),.0032,6);
    }
  }
}

function shield(b,d,lod,utility,retro) {
  const ev=d.type==='electric', sport=d.type==='sport', city=d.type==='city';
  const h=d.deck, top=d.barY-(ev?.089:sport?.105:.101);
  const chin=2*d.rf+(ev?.051:sport?.063:.058);
  const f=retro?-.673:ev?-.643:city?-.666:sport?-.728:-.684;
  const r=retro?.161:ev?.15:sport?.17:city?.15:.16;
  const parts=lod===2?2:1, count=[16,28,44][lod];
  // Retain the rider-facing toe box, pocket and knee clearances. The
  // steering stem nests between the two shoulders below the nacelle.
  const inside=mould(b,retro?paint:skin,'y',[
    [.151,-.337,-.187,.127,.67],
    [h,-.342,-.241,.157,.52],
    [h+.061,-.358,-.309,.149,.52],
    [.428,-.393,-.337,.129,.48],
    [.532,-.489,-.351,.119,.51],
    [.635,-.528,-.339,.126,.54],
    [.707,-.512,-.306,.139,.52],
    [.778,-.494,-.323,.13,.6],
    [top,-.478,-.36,.078,.76],
    [d.barY-.044,-.449,-.363,.054,.84]
  ],count,lod?parts:.66);
  // The narrow throat widens into the leg guard. Its two outside edges
  // lead to the footboard behind the fork. Only the centre projects
  // forward to form the nose above the mudguard.
  const path=fair([
    // height, leading Z, rear Z, half beam, cross-section exponent
    [.155,-.314,-.215,.133,.59],
    [h-.018,-.369,-.26,.177,.57],
    [h+.073,-.389,-.313,.172,.61],
    [chin-.096,-.417,-.351,.152,.63],
    [chin-.046,-.484,-.365,.139,.68],
    [chin-.021,-.554,-.372,r*.82,.818],
    [chin-.008,f+(city?.049:ev?.036:.019),-.37,r*(sport?.652:.746),.91],
    [chin+.017,f-(city?0:.008),-.362,r*(sport?.753:retro?.891:ev?.898:.839),.91],
    [mix(chin,top,.246),f+(ev?.012:city?.022:.025),-.352,r*(retro?.928:.978),.873],
    [mix(chin,top,.514),mix(f,-.526,ev?.316:.469),-.349,r*1.019,.812],
    [mix(chin,top,.738),mix(f,-.526,.74),-.35,r*.968,.776],
    [top-.041,-.538,-.366,r*(city?.75:ev&&!retro?.841:.833),.715],
    [top-.011,-.51,-.385,r*(sport?.69:.658),.688],
    [top,-.474,-.391,r*.426,.762]
  ]);
  const point=(t,a,depth=0)=>{
    const [y,z0,z1,width,e]=path(t/13);
    const sin=Math.sin(a),cos=Math.cos(a),v=Math.abs(sin);
    const face=Math.max(0,cos);
    const tilt=Math.exp(-(((t-7.65)/2.75)**2));
    const ridge=(sport?.022:city?.012:ev?.001:.014)*Math.exp(-v*v*9);
    const shoulder=(sport?.017:utility?.003:ev?.002:.009)*Math.exp(-((v-.59)**2)*54);
    const wing=(sport?.059:ev?.011:city?.016:.035)*v*v*tilt;
    const flare=(sport?.039:ev?.012:city?.021:.03)*v*v*tilt;
    const prof=e+(retro?-.076*tilt:ev?-.131*tilt:city?-.032*tilt:0);
    return [power(sin,prof)*(width+depth),y+wing,
      mix(z1,z0,.5+.5*power(cos,prof))+face*tilt*(shoulder-ridge)-flare-depth*cos];
  };
  const arc=2*Math.PI, sector=Math.round(count*.18), half=arc*sector/count;
  const low=[5,8,13][lod];
  smoothSurface(b,skin,low,sector*2,(u,v)=>point(u*5,(v*2-1)*half));
  // Continue the black rubber up the rider's side. Split at shared
  // stations to avoid a painted patch through the toe pocket. The
  // two edge strips roll inwards where the floor meets the apron.
  const joint=Math.round(count*.28125),theta=arc*joint/count;
  const split=u=>theta+(2.058-theta)*(1-u)**2;
  smoothSurface(b,skin,low,count-2*joint,(u,v)=>point(u*5,mix(split(u),arc-split(u),v)));
  for(const side of [-1,1]){
    smoothSurface(b,paint,low,joint-sector,(u,v)=>point(u*5,side*mix(half,split(u),v)),side<0);
  }
  // Continue the joint up the fairing, so the overlapping inner mould
  // never cuts a jagged two-colour boundary into the rider's side.
  const high=[8,16,26][lod];
  smoothSurface(b,paint,high,2*joint,(u,v)=>point(5+u*8,(2*v-1)*theta));
  smoothSurface(b,retro?paint:skin,high,count-2*joint,(u,v)=>point(5+u*8,mix(theta,arc-theta,v)));
  // Flush upper termination below the swivel cover.
  surface(b,paint,2,count,(u,v)=>{
    const [x,y,z]=point(13,v*2*Math.PI);
    return [x*(1-.98*u),y+.004*u,mix(z,-.432,.98*u)];
  },true,true);
  // Finisher across the underside of the toe.
  surface(b,skin,1,count,(u,v)=>{
    const [x,y,z]=point(0,v*2*Math.PI);
    return [x*(1-.99*u),y-.004*u,mix(z,-.27,.99*u)];
  },false,true);
  if(ev){
    mould(b,trim,'y',[
      [top-.008,-.491,-.34,.074,.832],
      [top+.008,-.489,-.345,.071,.739],
      [top+.016,-.475,-.352,.069,.695],
      [d.barY-.037,-.47,-.346,.061,.751]
    ],lod?16:8);
  }
  if(lod)for(const side of [-1,1]){
    const join=Array.from({length:25},(_,i)=>{
      const t=1+i/2;
      return point(t,side*(t<5?split(t/5):theta),.001);
    });
    sweep(b,trim,join,.00255,6,parts);
    const knee=[1.5,2,3,4,5,6,7].map(t=>inside(t,side*2.156,.001));
    sweep(b,inset,knee,.0045,5,parts);
  }
  return point;
}

export function frame(b,d,lod,options={}) {
  footwell(b,d,lod);
  const utility=options.kit==='box'||options.kit==='rack';
  haunches(b,d,lod,utility);
  saddle(b,d,lod,options.kit);
  return shield(b,d,lod,utility,options.kit==='pair');
}
