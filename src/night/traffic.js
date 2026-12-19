import * as T from 'three';
import { Batch } from './batch.js';
import { alloy, beam, tail, smoked, paint, spokes, shell, instances } from './bodywork.js';
import { scooterModel } from './scooters.js';
import { Pools } from './pools.js';
import { traffic, NIGHT } from './plan.js';
import { dressRider } from './rider.js';
import { glazing } from './windscreen.js';

const quarter=Math.PI/2;
const rubber=new T.TorusGeometry(.274,.062,8,32);
const alloyLip=new T.TorusGeometry(.217,.011,4,20);
const tyreRidge=new T.TorusGeometry(.287,.007,3,24);

function tyres(b) {
  for(const axle of [-1.445,1.445]) for(const side of [-1,1]) {
    const d=side;
    // The arch lip darkens the sheet metal around the shoulder of each tyre.
    b.cylinder(0x28272b,axle,.354,d*.881,.351,.054,32,quarter);
    b.solid(rubber,0x161519,axle,.334,d*.897,1,1,1.12);
    b.solid(tyreRidge,0x2c2a2a,axle,.334,d*.962,1,1,1);
    b.cylinder(0x343239,axle,.334,d*.915,.224,.087,19,quarter);
    b.solid(alloyLip,alloy,axle,.334,d*.955,1,1,1);
    b.cylinder(0x686669,axle,.334,d*.955,.157,.011,15,quarter);
    b.cylinder(0x343235,axle,.334,d*.962,.118,.009,15,quarter);
    b.cylinder(alloy,axle,.334,d*.972,.058,.017,10,quarter);
    b.cylinder(0x706868,axle,.334,d*.985,.028,.013,8,quarter);
    for(let i=0;i<5;++i) {
      const a=i*Math.PI*.4;
      const point=(angle,r,z)=>[axle+r*Math.sin(angle),.334+r*Math.cos(angle),d*z];
      b.cylinder(0x494442,...point(a,.041,.986),.009,.016,5,quarter);
      for(const dt of [-1,1]) {
        const blade=(offset,r,z)=>point(a+dt*offset,r,z);
        b.quad(spokes,blade(.029,.04,.976),blade(.219,.21,.968),
          blade(.323,.21,.969),blade(.431,.046,.976));
      }
    }
    const trim=(arc)=>[axle+.367*Math.cos(arc),.336+.372*Math.sin(arc),d*(.899-.012*Math.sin(arc))];
    for(let k=0;k<14;k++) {
      const angle=-.312+.269*k;
      b.rod(0x393639,trim(angle),trim(angle+.269),.009,4);
    }
  }
}

// Belt line and bodyside mouldings follow the lofted lower shell.
function canopy(b,wagon,body) {
  glazing(b,wagon);
  for(const s of [-1,1]) {
    const rail=.833*s;
    // Door reveals, handles, rain strip and repeater mirror.
    for(const station of [3.20,3.834,4.983]) {
      const p=(j)=>body(station,-j*s,.005);
      for(let j=2.5;j<5.5;j+=.5)b.rod(0x484341,p(j),p(j+.5),.0033,4);
    }
    for(let i=2;i<5;++i) {
      b.rod(alloy,body(i,-2.31*s,.005),body(i+1,-2.31*s,.005),.008,5);
      b.rod(0x514d4b,body(i,-5.51*s,.005),body(i+1,-5.51*s,.005),.006,5);
    }
    for(let i=3;i<5;++i){
      b.rod(0x766f6e,body(i,-4.826*s,.006),body(i+1,-4.826*s,.006),.008,5);
      b.rod(0x514b4c,body(i,-5.073*s,.004),body(i+1,-5.073*s,.004),.006,5);
    }
    b.rod(0x352e31,body(3.701,-5.36*s,.01),body(4.623,-5.357*s,.01),.006,5);
    b.rod(0x706e6d,body(3.701,-5.32*s,.012),body(4.623,-5.317*s,.012),.005,5);
    for(const x of [-.912,.036]){
      b.oval(0x514b49,x,.824,.874*s,.194,.05,.024,0,0,.021,10,5);
      b.oval(alloy,x,.837,.884*s,.181,.029,.031,0,0,.021,10,5);
      b.box(0x4d4448,x-.043,.836,.902*s,.006,.026,.008);
    }
    b.rod(0x24232b,[.782,.981,rail],[.725,1.027,.936*s],.028,6);
    b.oval(paint,.748,1.053,1.009*s,.169,.122,.19,0,0,-.2,12,6);
    b.oval(smoked,.683,1.052,1.026*s,.033,.086,.135,0,0,0,7,4);
    b.rod(0x302c2d,[-1.534,.222,.833*s],[1.503,.223,.833*s],.028);
    b.rod(0x393537,[-.983,.275,.899*s],[1.038,.258,.9*s],.011,5);
    b.rod(0x302c2b,[-2.23,.704,.788*s],[-2.024,.692,.849*s],.005,4);
    b.rod(0x69504c,[-2.013,.641,.863*s],[-1.914,.635,.872*s],.006,4);
    b.rod(0x444144,[2.188,.442,.755*s],[1.925,.416,.857*s],.005,4);
    b.rod(0x393437,[1.91,.419,.849*s],[1.815,.392,.875*s],.005,4);
    b.rod(0x383135,[-2.361,.678,.523*s],[-2.357,.577,.466*s],.006,4);
    b.rod(0x383135,[-2.357,.577,.466*s],[-2.35,.463,.376*s],.006,4);
    b.rod(0x383135,[-2.35,.463,.376*s],[-2.346,.448,0],.006,4);
  }
}

// Surface-mounted lenses. Sections are stations on the same rounded
// sheet metal as the wing panels. The first two are on the flat ends.
function lamps(b,s,body,front) {
  const profile=front?[
    [-.46,.577,.015],[-.573,.564,.044],[9,.549,.056],
    [8,.59,.079],[7.47,.638,.069],[7,.664,.053],[6.512,.706,.034],[6.324,.734,.004]
  ]:[
    [-.353,.819,.013],[-.515,.798,.04],[0,.788,.062],
    [.45,.795,.078],[1,.792,.079],[1.678,.796,.066],[2,.812,.051],[2.191,.844,.004]
  ];
  const panel=(j,y,d)=>{
    const [row,h,spread]=profile[j];
    const height=h+spread*y;
    if(row<0) return [front?2.254+d:-2.35-d,height,-row*s];
    // Find the angular coordinate on this station at the lens height.
    let low=0,high=5;
    for(let i=0;i<8;i++) {
      const m=.5*(low+high);
      if(body(row,-m*s,0)[1]>height)low=m;
      else high=m;
    }
    return body(row,-(low+high)*s*.5,d);
  };
  for(let i=0;i<profile.length-1;i++) {
    const a=(h,r=.009)=>panel(i,h,r), c=(h,r=.009)=>panel(i+1,h,r);
    const stripe=(color,lo,hi,d)=>b.quad(color,a(lo,d),a(hi,d),c(hi,d),c(lo,d));
    stripe(front?0x323138:0x3d171c,-1,1,.012);
    stripe(front?0x878790:0x8c2828,-.604,.842,.017);
    if(front) {
      stripe(i<=3?beam:alloy,.391,.717,.023);
      stripe(i===2||i===3?beam:0x565158,-.327,.136,.024);
      if(i===5)stripe(0xae713c,-.563,.19,.021);
      b.rod(alloy,a(.886,.019),c(.886,.019),.003,4);
    } else {
      stripe(i===6?0x962819:tail,-.287,.193,.023);
      stripe(i<4?0x853128:0xb6a19a,.411,.761,.021);
      if(i>0&&i<5)stripe(0x981f22,-.754,-.525,.02);
    }
  }
}

function fascia(b,s,body) {
  lamps(b,s,body,true);
  lamps(b,s,body,false);
  b.oval(0x2c2c2f,2.201,.364,.653*s,.086,.14,.128,-s*.11,0,-.093,8,4);
  b.oval(alloy,2.239,.361,.654*s,.022,.079,.076,-s*.11,0,-.093,7,4);
  b.rod(0x303032,[-2.298,.298,.717*s],[-2.339,.298,.502*s],.026,6);
  b.rod(0x231f20,[2.208,.302,.729*s],[2.248,.314,.49*s],.022,6);
  b.rod(alloy,[-2.356,.703,.633*s],[-2.354,.719,.216*s],.008,5);
  b.cylinder(0x5b5755,-2.177,.234,.552*s,.054,.241,9,0,quarter);
  b.cylinder(0x19181c,-2.298,.234,.552*s,.04,.013,8,0,quarter);
  b.box(0x383637,-2.346,.513,.174*s,.013,.019,.197);
  b.cylinder(0x403936,-2.367,.634,.154*s,.007,.013,6,0,quarter);
}

// Local +X is forward. Bodies share the same axle positions and drivetrain.
export function car(wagon) {
  const b = new Batch(true);
  shell(b,0x221f20,'x',[
    [-2.225,.279,.618,.063],[-1.842,.244,.768,.092,.464],
    [1.77,.219,.759,.082,.487],[2.178,.236,.647,.06]
  ],10);
  const body=shell(b,paint,'x',[
    [-2.343,.618,.727,.273,.41],[-2.258,.624,.829,.376,.41],
    [-2.105,.606,.86,.438,.442],[-1.31,.6,.9,.424,.458],
    [.11,.588,.897,.413,.452],[.968,.573,.897,.401,.411],
    [1.66,.527,.883,.37,.406],[2.042,.516,.827,.313,.437],
    [2.202,.49,.783,.227,.495],[2.24,.461,.718,.184,.56]
  ],16);
  canopy(b,wagon,body);
  // Offset blades and blank, featureless plate inserts.
  shell(b,0x151518,'grille',[
    [.291,2.222,.539,.031,.29],[.42,2.232,.488,.027,.34],[.517,2.233,.413,.022,.39]
  ],10);
  for(let i=0;i<4;++i)b.box(0x82776f,2.26,.324+.053*i,0,.011,.009,.992-.065*i);
  shell(b,0x282229,'grille',[
    [.531,2.24,.421,.013,.27],[.574,2.23,.492,.019,.29],[.608,2.21,.513,.023,.274]
  ],12);
  b.rod(0x716961,[2.248,.553,-.417],[2.248,.553,.417],.008,5);
  b.rod(alloy,[2.244,.601,-.483],[2.244,.601,.483],.009,5);
  for(const s of [-1,1]){
    b.rod(alloy,[2.247,.544,.395*s],[2.176,.612,.666*s],.015,6);
    b.rod(0x222022,[2.219,.541,.422*s],[2.214,.604,.507*s],.019,6);
    b.rod(alloy,[2.219,.602,.529*s],[2.18,.624,.638*s],.011,5);
    b.rod(0x605d5a,[2.077,.759,.533*s],[1.212,.938,.673*s],.006,4);
  }
  b.box(0x7d7467,2.261,.362,0,.017,.116,.374);
  b.box(0x363335,-2.348,.592,0,.012,.15,.411);
  b.box(0xc6c1b2,-2.36,.592,0,.011,.131,.369);
  b.box(0x333037,-2.353,.725,0,.023,.03,.439);
  for(const s of [-1,1]) fascia(b,s,body);
  tyres(b);
  return b.geometry();
}

// Helmeted, clothed riders with the forearms ending at the real grips.
// No face texture or identifying details.
function rider(cloth) {
  const b=scooterModel('sport',false,true);
  dressRider(b,cloth);
  return b.geometry();
}

// Preserve the silhouettes, glazing and all the moving lights when
// individual pieces of trim are too small to resolve.
function smallCar(wagon) {
  const b=new Batch(true), h=wagon?1.497:1.403;
  shell(b,paint,'x',[
    [-2.343,.618,.727,.273,.41],[-2.105,.606,.86,.438,.442],
    [-1.31,.6,.9,.424,.458],[.11,.588,.897,.413,.452],
    [1.66,.527,.883,.37,.406],[2.042,.516,.827,.313,.437],
    [2.235,.49,.783,.213,.495]
  ],12);
  const rear=wagon?-2.196:-1.761,aft=wagon?-1.957:-1.109;
  shell(b,smoked,'x',[
    [rear,.923,.794,.056,.41],[aft,h*.5+.415,.764,(h-.91)*.5,.37],
    [.141,h*.5+.412,.753,(h-.91)*.5,.346],[1.261,.927,.788,.049,.537]
  ],10);
  shell(b,paint,'x',[
    [aft-.069,h-.061,.648,.038],[(aft+.132)*.5,h-.03,.707,.055,.423],[.212,h-.067,.667,.041]
  ],8);
  b.box(0x241f21,2.227,.391,0,.058,.178,.971);
  b.box(0x5c5148,2.266,.367,0,.014,.104,.374);
  b.box(0x645e5c,-2.35,.59,0,.017,.141,.381);
  for(const s of [-1,1]){
    b.rod(paint,[.159,h-.065,.672*s],[1.239,.947,.812*s],.033,5);
    b.rod(paint,[aft,h-.065,.672*s],[rear,.963,.808*s],.041,5);
    b.rod(0x26232b,[-.245,h-.067,.708*s],[-.245,.954,.825*s],.038,5);
    b.rod(0x514d49,[rear,.978,.828*s],[1.224,.949,.828*s],.014,4);
    b.oval(paint,.746,1.049,.984*s,.177,.114,.218,0,0,0,7,3);
    b.oval(beam,2.135,.624,.715*s,.349,.088,.254,0,0,-.179,7,3);
    b.oval(tail,-2.207,.811,.791*s,.347,.094,.173,0,0,0,7,3);
    b.rod(tail,[-2.375,.811,.772*s],[-2.353,.815,.429*s],.022,4);
    for(const x of [-1.445,1.445]) {
      b.cylinder(0x262328,x,.334,.883*s,.334,.131,13,quarter);
      b.cylinder(0x766f69,x,.334,.958*s,.213,.041,10,quarter);
      b.cylinder(0x37343a,x,.334,.984*s,.068,.023,8,quarter);
    }
  }
  return b.geometry();
}

function smallRider(cloth) {
  const b=new Batch(true);
  const pants=cloth===0xe3c6a8?0x987c62:0x35313a;
  const red=cloth===0xe3c6a8;
  for(const z of [-.611,.61]) {
    b.cylinder(0x17161c,0,.213,z,.213,.131,10,0,quarter);
    b.cylinder(0x4c4950,0,.213,z,.118,.148,8,0,quarter);
  }
  b.box(0x292728,0,.22,.031,.359,.126,.939);
  b.oval(paint,0,.524,.406,.437,.454,.893,0,-.216,0,9,4);
  b.oval(0x232129,0,.703,.41,.424,.154,.799,0,-.129,0,8,4);
  b.oval(paint,0,.61,-.511,.408,.661,.325,0,.249,0,9,4);
  b.oval(smoked,0,.743,-.604,.232,.511,.156,0,.514,0,8,4);
  b.rod(0x272427,[0,.25,-.608],[0,.912,-.384],.056,5);
  b.box(0x25252d,0,.935,-.372,.634,.05,.066);
  b.oval(beam,0,.644,-.718,.318,.094,.058,0,0,0,7,3);
  b.oval(tail,0,.68,.826,.29,.083,.098,0,0,0,7,3);
  b.oval(pants,0,.786,.267,.361,.233,.381,0,.156,0,7,4);
  b.oval(cloth,0,1.026,.197,.404,.594,.326,0,-.235,0,9,5);
  b.oval(red?0xad3536:0x35333a,0,1.434,.116,.282,.314,.319,0,0,0,8,5);
  b.oval(smoked,0,1.438,-.019,.247,.127,.106,0,0,0,7,3);
  for(const s of [-1,1]){
    b.rod(pants,[s*.123,.763,.256],[s*.153,.644,-.063],.092,6);
    b.rod(pants,[s*.153,.644,-.063],[s*.126,.307,.07],.068,6);
    b.rod(cloth,[s*.133,1.199,.167],[s*.27,1.014,-.064],.076,6);
    b.rod(cloth,[s*.27,1.014,-.064],[s*.277,.946,-.31],.061,6);
    b.oval(0x293133,s*.273,.942,-.315,.109,.106,.117,0,0,0,6,3);
  }
  return b.geometry();
}

function halos(shadow,halo,scooter) {
  const scale=scooter ? .44 : 1;
  shadow.ellipse(0,0,6.17*scale,3.42*scale,0,.911,.005);
  shadow.ellipse(0,0,5.86*scale,2.79*scale,0,.94,.005);
  shadow.ellipse(0,0,4.98*scale,2.09*scale,0,.941,.005);
  for(const axle of [-1,1]){
    if(scooter) {
      shadow.ellipse(axle*.61,0,.59,.38,0,.87,.0055);
      shadow.ellipse(axle*.61,0,.29,.21,0,.97,.0055);
    } else for(const side of [-1,1]){
      shadow.ellipse(axle*1.445,side*.84,.723,.446,0,.964,.0055);
      shadow.ellipse(axle*1.445,side*.63,1.602,1.223,0,.819,.0055);
      shadow.ellipse(axle*1.445,side*.841,.611,.471,0,.97,.0055);
      shadow.ellipse(axle*1.445,side*.873,.417,.277,0,.987,.0055);
    }
  }
  if(scooter) {
    halo.halo(.797,.626,0,1.27,.931,0xffe9b7,1.07);
    halo.halo(.719,.642,.157,.413,.265,0xffedd7,1.53);
    halo.halo(.719,.642,-.157,.413,.265,0xffedd7,1.53);
    halo.halo(-.889,.704,0,1.08,.714,0xff2323,.53);
  } else for(const side of [-1,1]) {
    halo.halo(2.247,.599,side*.766,1.931,1.51,0xffe7ca,.652);
    halo.halo(2.299,.611,side*.728,.692,.39,0xf6fcff,.98);
    halo.halo(-2.288,.786,side*.838,1.24,.721,0xff282a,.31);
    halo.ellipse(2.491,side*.753,2.33,1.9,-side*.11,.063,.008,0xffe0b1);
    halo.ellipse(-2.394,side*.613,1.925,.91,0,.181,.009,0xff3924);
  }
  halo.ellipse(3.311*scale,0,3.35,2.338*scale,0,.061,.006,0xffe3ba);
  halo.ellipse(-2.27*scale,0,1.23,2*scale,0,.087,.006,0xff241e);
}

// Each moving vehicle contributes a short run to both batches. Bake the
// fixed rotation, height and lateral offset once, then update only X at
// runtime. This keeps the light fields in two draws across all lanes.
function movingBatch(parent,pool,name,starts,fleet) {
  const mesh=pool.finish(parent,name);
  // Keep these two moving batches ahead of the fixed pools (-3 and 5).
  // Otherwise Three sorts by the first frame's cached bounding sphere,
  // so loading directly on the street can change half-float rounding.
  mesh.renderOrder=pool.glow?4:-4;
  mesh.frustumCulled=false;
  const pos=mesh.geometry.attributes.position;
  pos.setUsage(T.DynamicDrawUsage);
  const base=new Float32Array(pos.count);
  starts.push(pos.count);
  for(let k=0;k<fleet.length;k++){
    const {chassis,direction,wagon}=fleet[k],s=chassis.scale.x;
    for(let i=starts[k];i<starts[k+1];i++){
      const x=pos.getX(i), y=pos.getY(i);
      base[i]=(wagon ? compactAxle(x) : x)*direction*s;
      pos.setY(i,(wagon&&y>.7 ? y+.071 : y)*s+chassis.position.y);
      pos.setZ(i,chassis.position.z+pos.getZ(i)*direction*s);
    }
  }
  return ()=>{
    for(let k=0;k<fleet.length;k++){
      const {chassis}=fleet[k];
      const offset=chassis.visible?chassis.position.x:500;
      for(let j=starts[k];j<starts[k+1];j++)pos.setX(j,base[j]+offset);
    }
    pos.needsUpdate=true;
  };
}

// Shorten the wheelbase at the centre of the doors so the lights, tyres
// and fender profiles retain their shape. The garage keeps the long body.
function compactAxle(x) {
  return x-.109*Math.max(-1,Math.min(1,x/.983));
}

export function movingVehicles(parent,finish,lights) {
  const forms={wagon:car(true),saloon:car(false)};
  const compact={wagon:smallCar(true),saloon:smallCar(false)};
  // The passing wagon has a taller cabin than the cars in the garage.
  // Lift the shoulder above the axles on both levels of detail.
  for(const model of [forms.wagon,compact.wagon]) {
    const p=model.attributes.position;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      // Deep door skin, shallow side windows and a thin curved roof.
      const belt=Math.max(0,Math.min(1,(y-.669)/.31));
      const glass=Math.max(0,Math.min(1,(y-.979)/.46));
      p.setX(i,compactAxle(p.getX(i)));
      p.setY(i,y+.202*belt-.068*glass);
    }
  }
  const shadow=new Pools(), halo=new Pools(true), lightStarts=[], shadowStarts=[];
  const fleet=traffic(0).map(({type,scooter,velocity,z,col,jacket})=>{
    const chassis=new T.Group();
    const model=scooter?rider(jacket):forms[type];
    const small=scooter?smallRider(jacket):compact[type];
    const mesh=instances(chassis,model,finish,'Night / '+type,[[0,0,scooter?-Math.PI/2:0,col]]);
    // Give the tinted windows a complete depth quad before occlusion
    // by the parked row. ANGLE's single-sample path otherwise occasionally
    // shades edge fragments slightly differently across repeated seeks.
    mesh.renderOrder=-1;
    lightStarts.push(halo.positions.length/3);
    shadowStarts.push(shadow.positions.length/3);
    halos(shadow,halo,scooter);
    chassis.rotation.y=velocity<0?Math.PI:0;
    chassis.position.z=z;
    chassis.position.y=NIGHT.roadY;
    chassis.scale.setScalar(scooter ? .887 : type==='wagon' ? .876 : .915);
    parent.add(chassis);
    return {chassis,mesh,model,small,wagon:type==='wagon',direction:Math.sign(velocity)};
  });
  const contact=movingBatch(parent,shadow,'Night / Traffic shadow',shadowStarts,fleet);
  const beams=movingBatch(parent,halo,'Night / Headlights and tail lights',lightStarts,fleet);
  return (t,quality,pose)=>{
    const positions=traffic(t);
    lights?.read(positions,quality);
    const range=[6,10.5,16.5][quality];
    positions.forEach(({x,z},i)=>{
      const {chassis,mesh,model,small}=fleet[i];
      chassis.position.x=x;
      chassis.visible=Math.abs(x)<(quality===0?34:55);
      const distance=Math.hypot(x-(pose?.x??0),z-(pose?.z??4));
      mesh.geometry=distance<range?model:small;
    });
    contact();beams();
  };
}
