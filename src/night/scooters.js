import * as T from 'three';
import { Batch, seedRandom } from './batch.js';
import { NIGHT, streetTrees } from './plan.js';
import { paint, alloy, smoked, beam, tail, amber, lens, spokes, shell, instances, steer } from './bodywork.js';
import { Pools } from './pools.js';
import { roundShield, parkedHelmet, compactShield, outline } from './fairings.js';

const rubber=0x141316, vinyl=0x2e282c, plastic=0x29272b, grey=0x49464a;
const detailTyre = new T.TorusGeometry(.164,.049,8,24);
const movingTyre = new T.TorusGeometry(.164,.049,6,15);
const distantTyre = new T.TorusGeometry(.164,.049,4,12);
const sparseLip=new T.TorusGeometry(.121,.008,3,12);
const rim = new T.TorusGeometry(.122,.0075,4,20);
const halfPi=Math.PI/2;

function wheels(b,detail,running,style) {
  const guard=['lemon','box','twin'].includes(style)?plastic:paint;
  const gloss=['cobalt','beige','ruby','cherry','chrome','sport','classic','twin','lit'].includes(style);
  for(const z of [-.612,.61]) {
    const start=b.p.length/3;
    b.solid(detail?detailTyre:running?movingTyre:distantTyre,rubber,0,.213,z,1,1,1,halfPi);
    b.cylinder(0x28272c,0,.213,z,.137,.063,detail?18:9,0,halfPi);
    const rimTone=gloss?alloy:0x434145;
    b.cylinder(alloy,0,.213,z,.028,.147,10,0,halfPi);
    if(running){
      for(let j=0;j<5;j++) {
        const angle=j*Math.PI*.4;
        b.box(spokes,0,.213+.072*Math.cos(angle),z+.072*Math.sin(angle),.081,.103,.016,0,angle+.26);
      }
      for(const s of [-1,1])b.solid(rim,alloy,s*.037,.213,z,1,1,1,halfPi);
    }
    if(!detail&&!running&&z<0) {
      for(const s of [-1,1]) {
        b.solid(sparseLip,rimTone,s*.043,.213,z,1,1,1,halfPi);
        for(let i=0;i<5;i++) {
          const point=(r,t)=>[s*.044,.213+r*Math.cos(t),z+r*Math.sin(t)];
          const a=i*Math.PI*.4;
          b.quad(rimTone,point(.029,a),point(.125,a+.224),point(.125,a+.43),point(.023,a+.648));
        }
      }
    }
    if(detail) {
      for(const s of [-1,1]) {
        b.solid(rim,rimTone,s*.038,.213,z,1,1,1,halfPi);
        b.cylinder(grey,s*.078,.213,z,.014,.012,6,0,halfPi);
      }
      for(let j=0;j<5;j++) {
        const t=j*Math.PI*.4;
        b.box(rimTone,0,.213+.073*Math.cos(t),z+.073*Math.sin(t),.079,.106,.019,0,t+.19);
      }
      b.cylinder(0x9c968f,-.052,.213,z,.091,.006,14,0,halfPi);
      for(let i=0;i<8;i++) {
        const t=i*Math.PI*.25;
        const p=(u,r)=>[-.056,.213+r*Math.cos(t+u),z+r*Math.sin(t+u)];
        b.quad(0x2c2c32,p(0,.071),p(.11,.082),p(.22,.082),p(.23,.071));
      }
      b.cylinder(0x302e35,-.053,.213,z,.064,.012,14,0,halfPi);
      if(z<0) {
        b.box(0x353439,-.061,.216,z+.079,.048,.071,.043,0,-.31);
        b.rod(0x161616,[-.082,.231,z+.088],[-.075,.493,-.405],.005,5);
      }
    }
    if(z<0)b.steer.push([start,b.p.length/3]);
  }
  // Front fork, rubber gaiters and moulded mudguard.
  const start=b.p.length/3;
  for(const s of [-1,1]){
    b.rod(grey,[s*.079,.184,-.617],[s*.079,.602,-.489],.019,7);
    b.rod(style==='slim'?0xb69159:alloy,[s*.079,.275,-.59],[s*.079,.365,-.56],.021,7);
  }
  shell(b,guard,'z',[
    [-.835,.338,.054,.019],[-.758,.404,.081,.027],[-.614,.447,.082,.031],
    [-.473,.406,.076,.026],[-.418,.312,.071,.012]
  ],detail?12:8);
  for(const s of [-1,1]) {
    b.rod(guard,[s*.064,.312,-.736],[s*.064,.408,-.651],.014,5);
    b.rod(0x232227,[s*.071,.168,-.627],[s*.073,.287,-.593],.025,6);
    if(detail) {
      b.cylinder(grey,s*.083,.213,-.612,.025,.018,8,0,halfPi);
      b.cylinder(alloy,s*.096,.213,-.612,.013,.014,6,0,halfPi);
      b.rod(0x19191b,[s*.073,.192,-.627],[s*.072,.412,-.655],.006,5);
      b.oval(amber,s*.092,.299,-.584,.011,.054,.03,0,-.19,0,7,4);
    }
    if(detail)b.rod(0x121418,[s*.076,.294,-.592],[s*.076,.435,-.509],.018,6);
  }
  b.steer.push([start,b.p.length/3]);
}

function chassis(b,detail,running,style) {
  const sharp=style==='slim'||style==='bag';
  // Footboard tapers into the air-cooled transmission housing.
  shell(b,plastic,'z',[
    [-.423,.285,.119,.066],[-.351,.217,.173,.046,.41],[-.23,.199,.188,.044,.37],
    [.064,.191,.179,.061,.37],[.22,.229,.167,.092],[.44,.243,.132,.072]
  ],8);
  b.box(0x17171a,0,.258,-.119,.326,.031,.473);
  if(detail)for(let i=0;i<9;i++)
    b.box(0x433d3c,0,.277,-.302+i*.045,.284,.009,.009);
  b.oval(0x363135,-.092,.243,.428,.177,.192,.59,0,0,0,9,4);
  b.cylinder(grey,-.19,.255,.318,.071,.013,10,0,halfPi);
  b.rod(grey,[.137,.202,.304],[.165,.356,.836],.072,9);
  b.rod(0x18181b,[.162,.329,.775],[.166,.369,.855],.044,8);
  b.oval(0x292629,.165,.356,.83,.137,.137,.034,0,-.284,0,10,5);
  b.oval(0x101013,.165,.358,.851,.073,.073,.019,0,-.293,0,8,4);
  b.oval(0x464248,.138,.201,.305,.132,.135,.041,0,-.285,0,9,4);
  b.oval(0x474544,.206,.292,.588,.034,.091,.409,0,-.285,0,9,4);
  if(detail)b.rod(0xaeaba4,[.211,.239,.414],[.224,.337,.768],.008,5);
  if(!running) {
    if(sharp) {
      // The white sports machines use a centre stand with a second toe.
      for(const s of [-1,1]) {
        b.rod(0x222127,[s*.067,.209,.207],[s*.107,.019,.315],.014,6);
        b.box(0x343136,s*.112,.009,.314,.042,.014,.065);
      }
      b.rod(0x252427,[-.109,.071,.291],[.109,.071,.291],.012,5);
      b.rod(0x36353d,[-.093,.083,.292],[-.197,.031,.373],.011,5);
    } else {
      b.rod(grey,[-.088,.239,.179],[-.177,.016,.337],.013,6);
      b.box(0x3c3434,-.183,.008,.336,.076,.013,.047);
    }
  }
  for(const s of [-1,1]){
    b.rod(0x403a3c,[s*.09,.27,.605],[s*.12,.581,.47],.017,6);
    if(!detail)continue;
    for(let i=0;i<5;i++) b.cylinder(0x817a73,s*.104,.367+i*.028,.574-i*.012,.025,.012,6,-.4);
    b.rod(0x4c4747,[s*.143,.397,.12],[s*.19,.319,.202],.025,8);
  }
  shell(b,0x29272b,'z',[
    [.026,.286,.122,.049],[.11,.419,.169,.174],[.277,.474,.196,.163],
    [.592,.563,.183,.126],[.796,.617,.103,.051]
  ],10);
  const fair=shell(b,paint,'z',sharp?[
    [.166,.449,.159,.032],[.231,.498,.208,.061],[.35,.549,.223,.092],
    [.573,.632,.233,.11],[.691,.672,.213,.092],[.831,.733,.151,.056],[.862,.746,.087,.031]
  ]:[
    [.106,.531,.159,.052],[.169,.529,.203,.094],[.325,.549,.218,.125],
    [.577,.604,.227,.111],[.714,.651,.206,.101],[.818,.685,.149,.082],[.85,.711,.083,.033]
  ],12);
  if(sharp)for(const s of [-1,1]) {
    const trim=moulding(b,fair,s);
    trim(0x25252d,.003,[1,3.132],[3,2.953],[2,3.526],[1,3.339]);
    trim(0x29262d,.003,[2,3.372],[3,3.289],[5,2.862],[3,3.441]);
    trim(0x9b8673,.005,[2,2.526],[2.19,2.528],[4,2.851],[4,2.924]);
    trim(0x373338,.005,[2,3.77],[2.18,3.68],[4,3.513],[4,3.611]);
    b.rod(plastic,[s*.154,.586,.469],[s*.201,.726,.513],.015,6);
    b.rod(plastic,[s*.201,.723,.509],[s*.199,.827,.777],.017,6);
    b.rod(plastic,[s*.199,.827,.777],[s*.128,.824,.861],.019,6);
  }
  // Tapered leather saddle with a shallow step up for the pillion.
  const saddle=shell(b,style==='slim'?0x3f393e:vinyl,'z',sharp?[
    [.042,.607,.087,.038],[.126,.63,.155,.073],[.279,.656,.181,.087],
    [.432,.698,.192,.079],[.519,.726,.194,.065],[.656,.768,.18,.051],[.777,.75,.125,.033]
  ]:[
    [.002,.654,.096,.038],[.097,.664,.181,.066],[.276,.662,.207,.074],
    [.43,.704,.214,.077],[.521,.728,.213,.077],[.688,.768,.198,.066],[.781,.751,.162,.041]
  ],12);
  b.oval(running?tail:0x9f2421,0,.683,.821,.296,.079,.117,0,0,0,9,4);
  b.box(0x242327,0,.487,.794,.134,.31,.026,0,.177);
  b.box(0x928b7c,0,.526,.827,.177,.117,.009,0,.177);
  b.rod(0x302b2c,[0,.424,.741],[0,.611,.692],.042,6);
  if(detail) {
    for(const s of [-1,1]) {
      if(!sharp)b.rod(0x5d5553,[s*.141,.713,.55],[s*.142,.813,.839],.014,8);
      if(!sharp)b.rod(0xede3cc,fair(2,s*3.134),fair(3,s*3.281),.0032,5);
      if(!sharp)b.rod(0x4b4444,[s*.16,.26,-.291],[s*.166,.238,.089],.006,5);
      for(let i=0;i<5;++i) b.rod(0x625c5e,saddle(i,3.47*s),saddle(i+1,3.47*s),.002,4);
      if(!sharp) {
        b.rod(0x221d23,fair(2,s*3.872),fair(4,s*3.849),.007,5);
        b.rod(0x4d4643,fair(1,s*3.414),fair(2,s*3.269),.012,5);
      }
      b.oval(amber,s*.135,.689,.79,.063,.043,.079,s*.291,0,0,6,3);
    }
    if(sharp) {
      b.rod(plastic,[-.142,.824,.861],[.142,.824,.861],.019,7);
      b.cylinder(0x26262b,-.199,.255,.318,.052,.009,14,0,halfPi);
      b.cylinder(0x38373d,-.204,.255,.318,.037,.009,14,0,halfPi);
      for(let i=0;i<6;i++) {
        const t=i*Math.PI/3;
        b.cylinder(0x5d5b5b,-.207,.255+.06*Math.sin(t),.318+.06*Math.cos(t),.006,.009,6,0,halfPi);
      }
      b.rod(0x2b2a2e,[-.193,.248,.382],[-.165,.221,.62],.027,7);
      b.rod(0x575259,[-.216,.237,.369],[-.171,.209,.591],.005,5);
      for(let j=0;j<4;j++) {
        b.rod(0x27272d,[-.173,.219+j*.011,.435],[-.149,.19+j*.009,.633],.004,5);
      }
      for(const s of [-1,1]){
        b.cylinder(0x555356,s*.067,.565,.839,.008,.009,6,halfPi+.177);
        b.rod(0x1e1d22,[s*.076,.587,.812],[s*.103,.663,.747],.012,6);
        b.rod(0x464449,[s*.18,.682,.497],[s*.201,.723,.509],.021,6);
        b.cylinder(0x726358,s*.198,.719,.513,.008,.012,6);
        b.rod(0x201e24,[s*.154,.263,-.338],[s*.161,.266,.024],.01,6);
      }
      shell(b,0x222125,'z',[
        [.024,.421,.117,.099],[.045,.412,.136,.147],[.123,.415,.164,.191]
      ],10);
      for(let j=0;j<3;j++){
        const h=.397-.022*j;
        b.rod(0x524d52,[-.103,h,.031],[.103,h,.031],.003,4);
      }
      b.rod(0x27252b,[.188,.384,.11],[.203,.333,.224],.014,7);
      b.rod(0x27252b,[-.188,.384,.11],[-.203,.333,.224],.014,7);
    }
    else b.rod(0x6b635d,[-.145,.81,.839],[.145,.81,.839],.015,8);
  }
}

// Cut inserts along the exact triangulation of a curved moulding. The
// coordinates are rows along the body and fractional facets around it.
// Clipping before interpolation keeps the stripes flush on a tight bend.
function cut(window,u,v,k) {
  const result=[];
  if(!window.length)return result;
  let a=window.at(-1),da=a[0]*u+a[1]*v-k;
  for(const b of window) {
    const db=b[0]*u+b[1]*v-k;
    if((da>0)!==(db>0)) {
      const t=da/(da-db);
      result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
    if(db>=0)result.push(b);
    a=b;da=db;
  }
  return result;
}

function moulding(b,surface,side) {
  return (colour,depth,...shape)=>{
    const rows=shape.map(v=>v[0]),cols=shape.map(v=>v[1]*side);
    const uv=rows.map((u,i)=>[u,cols[i]]);
    const project=([u,v])=>surface(u,v,depth);
    for(let i=Math.floor(Math.min(...rows));i<Math.max(...rows);i++) {
      const band=cut(cut(uv,1,0,i),-1,0,-i-1);
      if(!band.length)continue;
      for(let j=Math.floor(Math.min(...cols));j<Math.max(...cols);j++) {
        const cell=cut(cut(band,0,1,j),0,-1,-j-1);
        for(const d of [-1,1]) {
          const patch=cut(cell,d,-d,d*(i-j));
          if(patch.length<3)continue;
          const a=patch[0];
          for(let m=2;m<patch.length;m++) {
            const c=patch[m-1],e=patch[m];
            const area=(c[0]-a[0])*(e[1]-a[1])-(e[0]-a[0])*(c[1]-a[1]);
            if(Math.abs(area)<.00009)continue;
            if(area>0)b.triangle(colour,project(a),project(c),project(e));
            else b.triangle(colour,project(e),project(c),project(a));
          }
        }
      }
    }
  };
}

function controls(b) {
  // Analogue dial and auxiliary LCD on a sloping instrument binnacle.
  const c=Math.cos(.633),s=Math.sin(.633);
  const p=(x,y,h=0)=>[x,1.006+s*y+c*h,-.332-c*y+s*h];
  b.oval(plastic,0,.979,-.342,.317,.121,.169,0,.633,0,13,6);
  b.cylinder(0x464248,...p(-.021,0,.02),.075,.018,22,.633);
  b.cylinder(0x18171b,...p(-.021,0,.032),.068,.012,24,.633);
  const tick=(u,r,h=.041)=>p(-.021+r*Math.sin(u),r*Math.cos(u),h);
  for(let i=-12;i<=12;i++) {
    const u=i*.174,w=i%3===0?.033:.019;
    const mark=i%3===0?.043:.051;
    const colour=i>8?0xe34f2e:i%3===0?0xfbf8e7:0x998f88;
    b.quad(colour,tick(u-w,mark),tick(u-w,.061),tick(u+w,.061),tick(u+w,mark));
  }
  b.triangle(0xf25428,tick(-2.12,.056,.042),tick(-.54,.005,.042),tick(-3.64,.005,.042));
  b.cylinder(0x504952,...p(-.021,0,.042),.006,.007,9,.633);
  const display=(tint,x,y,w,h,d)=>b.quad(tint,p(x,y,d),p(x+w,y,d),p(x+w,y+h,d),p(x,y+h,d));
  display(0x605f58,-.044,-.032,.046,.016,.041);
  display(0x151518,.064,-.041,.048,.063,.026);
  display(0x575b4c,.07,-.033,.035,.022,.027);
  for(let i=0;i<3;i++)display([0x42221d,0x253a25,0x242b42][i],.07+i*.012,.004,.008,.011,.027);
  for(const side of [-1,1]) {
    b.box(0x27232a,side*.183,.946,-.358,.054,.064,.081,-.227*side);
    b.box(side>0?0x73312a:0x524d51,side*.187,.969,-.314,.034,.023,.018,-.227*side,.041);
    b.rod(0x141418,[side*.184,.94,-.327],[side*.123,.894,-.303],.007,6);
    b.rod(0x141418,[side*.123,.894,-.303],[side*.064,.81,-.399],.007,6);
    b.rod(0x59565b,[side*.176,.942,-.369],[side*.189,.935,-.404],.007,5);
    b.rod(0x575459,[side*.19,.935,-.404],[side*.218,.932,-.402],.006,5);
    b.rod(0x777273,[side*.217,.932,-.402],[side*.323,.927,-.383],.0055,5);
    b.oval(0x767174,side*.327,.927,-.383,.016,.016,.016,0,0,0,6,3);
    for(let i=0;i<4;i++){
      const x=side*(.235+i*.021);
      b.rod(0x302f35,[x,.929,-.349+i*.008],[x+side*.005,.929,-.348+i*.008],.018,6);
    }
    b.rod(plastic,[side*.309,.924,-.316],[side*.337,.923,-.308],.021,7);
  }
}

function apron(b,style,running,detail) {
  const compact=['cobalt','beige','ruby','cherry'].includes(style);
  const upright=['courier','box','twin','lemon'].includes(style);
  const classic=['classic','retro','basket'].includes(style);
  shell(b,plastic,'y',[
    [.207,-.311,.131,.078],[.416,-.414,.136,.111],[.627,-.486,.157,.103],
    [.896,-.401,.088,.082],[.988,-.399,.068,.061]
  ],8);
  if(style==='slim'||style==='bag') {
    // Split nose on the narrower angular step-throughs. The unpainted
    // footwell is a separate moulding; its outer lip bends into the floor.
    const skin=shell(b,paint,'y',[
      [.198,-.202,.16,.049],[.281,-.273,.185,.068,.55],
      [.388,-.408,.174,.081,.62],[.465,-.517,.164,.13,.65],
      [.49,-.687,.132,.154],[.538,-.709,.134,.123],
      [.611,-.654,.173,.12],[.68,-.586,.189,.14,.69],
      [.808,-.471,.172,.156,.77],[.897,-.416,.123,.095],[.951,-.411,.084,.072]
    ],12);
    shell(b,style==='bag'?paint:smoked,'y',[
      [.602,-.71,.057,.071],[.697,-.637,.111,.103],
      [.837,-.519,.113,.102],[.911,-.474,.101,.076],[1.011,-.443,.098,.031]
    ],10);
    for(const s of [-1,1]) {
      const p=(i,j,d=.006)=>skin(i,s*j,d);
      const trim=moulding(b,skin,s);
      if(style==='bag')trim(0x1f1d24,.004,[4.12,.524],[5.67,1.768],[6.587,3.178],[5.469,2.505]);
      trim(0x18181d,.003,[3.77,.311],[4.84,.117],[6.42,2.61],[5,2.074]);
      trim(0x11131b,.003,[5.7,1.913],[6.81,2.732],[7.097,3.431],[6.457,2.969]);
      trim(lens,.007,[4.172,.276],[4.9,.263],[6.216,2.176],[5.02,1.781]);
      trim(smoked,.008,[4.317,.421],[4.516,.391],[5.424,1.93],[5.29,1.881]);
      trim(amber,.009,[5.594,1.354],[6.219,2.197],[6.148,2.283],[5.412,1.86]);
      trim(0x15131b,.004,[6.59,1.883],[7.211,2.075],[8.467,3.193],[7.192,2.56]);
      trim(0x1c1a22,.003,[7.682,1.211],[8.31,1.485],[9.341,2.811],[8.263,1.94]);
      trim(smoked,.003,[.621,2.612],[1.162,2.56],[3.559,3.79],[1.881,3.216]);
      b.rod(plastic,p(8,2.923),p(9,3.261),.007,5);
      b.rod(0x292931,p(1,2.941),[s*.169,.22,.021],.009,5);
      if(style==='slim'){
        trim(paint,.007,[1.279,2.067],[2.968,1.858],[5.248,2.298],[2.087,2.722]);
        b.rod(0x15141a,p(2.09,2.678),p(5.248,2.293),.008,5);
      }
      if(style==='bag') {
        trim(0x1b1920,.006,[5.773,1.532],[6.195,1.652],[8.061,3.174],[7.176,2.693]);
        trim(0x423e45,.007,[4.71,1.321],[5.168,1.83],[6.821,3.311],[6.254,3.046]);
      }
      trim(0x9e9689,.01,[4.12,.271],[4.28,.263],[5.01,1.712],[5.,1.77]);
      if(detail) {
        trim(0x312f36,.003,[3.117,3.228],[3.16,3.214],[6.983,3.521],[6.923,3.54]);
        trim(alloy,.006,[7.022,1.367],[7.086,1.36],[8.238,1.883],[8.218,1.909]);
        b.oval(0x1b191e,s*.07,.778,-.373,.106,.118,.083,0,.41,0,7,4);
        b.rod(0x1f1d21,[s*.102,.78,-.351],[s*.079,.678,-.382],.009,6);
      }
    }
    // Moulded knee panel above the footboard, edged with black rubber.
    for(const side of [-1,1]) {
      const p=(y,x,z)=>[side*x,y,z];
      const a=p(.281,.173,-.322), c=p(.374,.169,-.39), d=p(.59,.181,-.583);
      const e=p(.541,.143,-.469),f=p(.41,.145,-.312),g=p(.284,.163,-.227);
      const m=p(.387,.176,-.357);
      b.quad(paint,a,c,m,g);
      b.quad(paint,m,c,d,e);
      b.quad(paint,g,m,e,f);
      b.rod(0x28272c,e,f,.007,5);
      b.rod(0x28272c,f,g,.008,5);
    }
    b.oval(plastic,0,.938,-.414,.342,.135,.199,0,0,0,10,5);
    if(!detail)b.oval(smoked,0,.972,-.348,.253,.095,.161,0,-.45,0,9,5);
    if(detail) {
      const start=b.p.length/3;
      controls(b);
      b.steer.push([start,b.p.length/3]);
      shell(b,0x29282e,'y',[
        [.492,-.405,.077,.049],[.539,-.406,.108,.083],
        [.661,-.411,.124,.084],[.73,-.412,.13,.106],
        [.808,-.388,.118,.085],[.883,-.404,.104,.049]
      ],10);
      b.cylinder(0x272529,-.068,.808,-.314,.034,.044,11,halfPi-.365);
      b.cylinder(0x756f6d,-.068,.813,-.294,.021,.009,12,halfPi-.365);
      b.box(0x111115,-.068,.816,-.287,.006,.02,.008,0,.228,.22);
    }
  } else if(compact) {
    compactShield(b,style,detail,moulding);
  } else if(upright) {
    roundShield(b,style,detail);
  } else if(classic) {
    shell(b,paint,'y',[
      [.172,-.203,.157,.055],[.249,-.323,.184,.056],[.385,-.411,.193,.072],
      [.554,-.563,.202,.109,.58],[.703,-.576,.211,.121,.69],
      [.827,-.523,.203,.113,.56],[.889,-.456,.117,.091]
    ],12);
    const start=b.p.length/3;
    b.oval(paint,0,.969,-.413,.349,.144,.212,0,0,0,10,6);
    b.oval(smoked,0,.997,-.333,.231,.09,.13,0,-.348,0,8,4);
    if(style==='retro'||style==='basket'){
      b.cylinder(alloy,0,.982,-.497,.096,.137,14,halfPi);
      b.cylinder(0x252228,0,.982,-.569,.088,.012,14,halfPi);
      b.oval(lens,0,.982,-.576,.162,.162,.041,0,0,0,12,6);
      for(const s of [-1,1])b.oval(amber,.123*s,.962,-.48,.065,.05,.074,0,0,0,7,4);
    }
    b.steer.push([start,b.p.length/3]);
    if(style==='classic'||style==='retro'){
      b.oval(0x766351,0,.717,-.699,.031,.062,.017,0,0,0,6,4);
      b.oval(0x18171b,0,.574,-.674,.22,.135,.071,0,.13,0,10,4);
      if(style==='classic'){
        b.oval(alloy,0,.574,-.682,.21,.125,.071,0,.13,0,10,4);
        b.oval(lens,0,.581,-.703,.187,.097,.052,0,.177,0,10,6);
      } else if(detail)for(let j=-2;j<3;j++) {
        b.box(0x6d6462,0,.574+j*.017,-.71,.149,.006,.012,0,.178);
      }
      if(detail)for(const s of [-1,1]) {
        b.rod(alloy,[s*.175,.506,-.572],[s*.191,.692,-.641],.005,5);
        b.rod(alloy,[s*.191,.692,-.641],[s*.166,.823,-.604],.005,5);
      }
    }
  } else {
    const f=shell(b,paint,'y',[
      [.178,-.219,.166,.052],[.278,-.354,.162,.058],[.463,-.475,.168,.069,.56],
      [.512,-.597,.161,.136,.75],[.573,-.606,.185,.162,.692],
      [.685,-.549,.192,.151,.48],[.813,-.491,.197,.128,.45],[.903,-.41,.144,.092]
    ],12);
    const brow=shell(b,style==='chrome'?paint:smoked,'y',[
      [.566,-.743,.047,.043],[.669,-.683,.069,.057],[.797,-.59,.116,.089],
      [.908,-.498,.143,.072],[.982,-.447,.121,.036],[1.011,-.404,.091,.023]
    ],10);
    for(const s of [-1,1]) {
      // Blade-shaped fairing with separate inner lamp and lower intake.
      const point=(i,j,r)=>f(i,s*j,r);
      const film=moulding(b,f,s);
      const a=point(4,.61,.006), d=point(5,.77,.006);
      const c=point(5,1.74,.006), e=point(4,.94,.006);
      film(0x18171a,.003,[4,.61],[5,.77],[5,1.74],[4,.94]);
      film(0x18171a,.003,[5,.77],[5.36,1.25],[5.51,1.82],[5,1.74]);
      if(style==='chrome'){
        const visor=moulding(b,brow,s);
        visor(smoked,.005,[1.61,.001],[2.839,.001],[3.366,2.64],[2.651,2.133]);
        visor(0x211d25,.005,[.166,.001],[1.589,.001],[2.087,1.399],[.676,1.113]);
        visor(lens,.008,[.313,.002],[1.432,.002],[1.918,1.261],[.758,1.012]);
        visor(0x55535a,.012,[.538,.005],[.618,.005],[1.096,1.112],[.974,.981]);
      }
      film(running?beam:style==='helmet'||style==='chrome'?smoked:lens,.006,[4.12,.68],[5,.84],[5,1.59],[4.17,.96]);
      film(style==='helmet'?0x4a3835:amber,.006,[5,.91],[5.31,1.27],[5.36,1.71],[5,1.56]);
      film(0x1f1b23,.003,[3,1.81],[4,1.92],[4,2.18],[3,1.94]);
      film(0x1f1b23,.003,[4,1.92],[4.85,2.72],[4.49,2.62],[4,2.18]);
      if(detail) {
        b.rod(0xe3ded8,a,d,.0043,5);
        b.rod(0x938d85,d,c,.005,5);
        b.rod(0x353337,c,e,.006,5);
        b.rod(0x27262a,[s*.058,.567,-.77],[s*.095,.743,-.712],.006,5);
        b.rod(0x1c1b21,[s*.095,.743,-.712],[s*.137,.882,-.582],.006,5);
        b.rod(0xc3bdaf,point(4.24,.84,.009),point(4.9,1.171,.009),.003,5);
        b.rod(0xc3bdaf,point(4.29,.94,.009),point(4.94,1.36,.009),.0025,5);
      }
    }
  }
  for(const s of [-1,1]) {
    if(!upright&&!compact&&style!=='slim'&&style!=='bag')b.oval(amber,s*.185,classic ? .624 : .785,classic ? -.625 : -.569,.038,.084,.046,0,.432,0,6,3);
    const start=b.p.length/3;
    b.rod(plastic,[0,.963,-.412],[s*.216,.937,-.349],.032,7);
    b.rod(rubber,[s*.204,.934,-.35],[s*.331,.925,-.309],.019,8);
    if(detail&&style!=='bag'&&style!=='slim') b.rod(alloy,[s*.21,.933,-.364],[s*.328,.916,-.373],.006,5);
    const riser=style==='slim'?.094:style==='helmet'?.117:style==='courier'?.029:0;
    const tip=(compact?1.088:classic?1.124:upright?1.103:1.139)+s*.016+riser;
    const stem=classic || upright || compact ? .243 : .296;
    const oval=style==='classic'||style==='retro';
    b.rod(oval?alloy:0x272529,[s*.183,.936,-.37],[s*stem,tip,-.474],.0068,5);
    b.oval(oval?paint:plastic,s*stem,tip,-.47,oval ? .098 : .133,oval ? .097 : .073,.062,s*.44,.11,s*.24,8,4);
    if(detail){
      b.oval(smoked,s*(stem+.005),tip,-.444,oval ? .091 : .117,oval ? .088 : .058,.019,s*.44,.11,s*.24,8,4);
      b.rod(0x514846,[s*.182,.938,-.371],[s*.203,.98,-.391],.012,5);
      b.rod(alloy,[s*(stem-.027),tip+.027,-.469],[s*(stem+.021),tip+.036,-.478],.0024,4);
      if(riser) {
        b.rod(alloy,[s*.203,.979,-.391],[s*(stem-.014),tip-.038,-.468],.0042,6);
        b.rod(0x17161b,[s*(stem-.013),tip-.051,-.462],[s*stem,tip-.013,-.474],.01,6);
      }
    }
    b.steer.push([start,b.p.length/3]);
  }
}

function cargo(b,style,detail) {
  if(style==='basket') {
    // Open wire baskets on the older, smaller step-throughs.
    for(const s of [-1,1]){
      b.rod(0x383237,[s*.078,.567,-.628],[s*.093,.681,-.854],.011,6);
      b.rod(0x383237,[s*.078,.819,-.546],[s*.085,.765,-.704],.008,5);
    }
    const dark=0x3b3435;
    for(let j=0;j<6;j++) {
      const y=.614+j*.039, d=.139+j*.007;
      b.rod(dark,[-d,y,-.851],[d,y,-.851],.004,5);
      b.rod(dark,[-d,y,-.666],[d,y,-.666],.004,5);
      for(const s of [-1,1])b.rod(dark,[s*d,y,-.851],[s*d,y,-.666],.004,5);
    }
    for(let i=-4;i<=4;i++)
      b.rod(dark,[i*.035,.614,-.851],[i*.043,.81,-.851],.0035,5);
    b.box(0x242227,0,.613,-.749,.286,.009,.209);
    b.oval(0xa19375,.051,.677,-.756,.174,.148,.145,0,.14,.21,9,4);
  }
  if(style==='chrome'||style==='box') {
    shell(b,plastic,'y',[
      [.815,.73,.183,.113,.32],[.91,.71,.233,.18,.34],
      [1.08,.712,.233,.187,.32],[1.125,.702,.191,.141,.4]
    ],12);
    b.box(0x484348,0,1.013,.527,.441,.024,.019);
    b.box(0x512427,0,.962,.89,.359,.034,.014);
    b.box(0x17171c,0,1.018,.891,.393,.012,.019);
    b.box(0x302829,0,1.024,.903,.092,.126,.022);
    b.cylinder(alloy,0,1.007,.918,.009,.008,8,halfPi);
  }
  if(style==='bag') {
    b.rod(0xae2827,[.171,.933,-.34],[.187,.711,-.255],.009,5);
    b.oval(0xbf292c,.185,.585,-.278,.145,.398,.262,0,.19,-.194,9,6);
    b.rod(0x982224,[.159,.93,-.353],[.17,.758,-.205],.011,5);
    b.rod(0x74242b,[.171,.93,-.344],[.176,.779,-.377],.007,5);
    b.rod(0x98252a,[.249,.508,-.196],[.241,.668,-.211],.005,5);
  }
  if(style==='helmet')parkedHelmet(b,detail);
  if(style==='lit') {
    b.oval(0x161519,0,.928,-.561,.218,.106,.071,0,.31,0,8,4);
    b.oval(beam,0,.931,-.593,.164,.059,.052,0,.31,0,8,4);
  }
}

export function scooterModel(style,detail=true,running=false) {
  const b=new Batch(true);
  b.steer=[];
  wheels(b,detail,running,style);
  chassis(b,detail,running,style);
  apron(b,style,running,detail);
  cargo(b,style,detail);
  return b;
}

function simpleScooter() {
  const b=new Batch(true);
  for(const z of [-.61,.61]){
    b.cylinder(rubber,0,.213,z,.213,.112,9,0,halfPi);
    b.cylinder(0x6c6361,0,.213,z,.119,.143,7,0,halfPi);
  }
  b.box(plastic,0,.226,0,.327,.08,.84);
  b.oval(paint,0,.53,.382,.432,.426,.857,0,-.23,0,8,4);
  b.oval(vinyl,0,.731,.391,.42,.147,.79,0,-.13,0,8,4);
  b.oval(paint,0,.622,-.504,.415,.634,.283,0,.21,0,9,4);
  b.oval(plastic,0,.942,-.427,.398,.18,.245,0,0,0,7,4);
  b.oval(smoked,0,.775,-.58,.214,.447,.172,0,.497,0,7,3);
  b.oval(paint,0,.424,-.607,.195,.105,.361,0,.044,0,6,3);
  b.box(0x8e2824,0,.642,.814,.283,.068,.082);
  b.box(0x77716d,0,.527,.803,.16,.109,.017);
  b.box(plastic,0,.936,-.383,.634,.045,.055);
  b.box(vinyl,0,.343,-.586,.1,.332,.161,0,.38);
  for(const s of [-1,1]) {
    b.box(lens,.116*s,.586,-.658,.062,.114,.048,0,.18,s*.28);
    b.box(amber,.128*s,.643,-.649,.052,.042,.032,0,.18,s*.28);
    b.box(plastic,s*.19,1.045,-.43,.013,.221,.017,0,0,-s*.37);
    b.oval(plastic,s*.248,1.143,-.43,.126,.071,.073,0,0,0,6,3);
  }
  return b;
}

export function parking(parent,finish) {
  const rng=seedRandom(8931);
  const palette=[0xe7e4df,0x171621,0xffef09,0x211e22,0x545258,0xf2eee9,0x171826,
    0x412a3a,0x10141b,0x162136,0x17171e,0x3a3f4a];
  const groups = new Map(), geometry = new Map();
  const shade = new Pools(), glow = new Pools(true);
  function park(style,pose) {
    const [x,z,yaw,,scale]=pose;
    const part=style==='distant'?Math.sign(x):Math.floor(x/4.4);
    const key=style+part;
    if(!groups.has(key))groups.set(key,{style,poses:[],x,z});
    groups.get(key).poses.push(pose);
    if(z>9.6){
      const open=x>.83&&x<3.85?.741:1;
      shade.ellipse(x,z,.96,2.217,yaw,.661*open);
      shade.ellipse(x+.27,z+.11,.993,2.351,yaw,.323*open);
      shade.ellipse(x-.38,z+.21,1.491,2.04,yaw-.18,.159*open);
      shade.ellipse(x-.286,z-.277,1.057,2.034,yaw+.133,.198*open);
    }
    const sx=x+(-.184*Math.cos(yaw)+.338*Math.sin(yaw))*scale;
    const sz=z+(.184*Math.sin(yaw)+.338*Math.cos(yaw))*scale;
    shade.ellipse(sx,sz,.25,.193,yaw,.88);
    for(const dz of [-.61,.61]){
      const wheel=dz<0?yaw-steer(x):yaw;
      const tx=x+(Math.sin(yaw)*(-.412)+Math.sin(wheel)*(dz+.412))*scale;
      const tz=z+(Math.cos(yaw)*(-.412)+Math.cos(wheel)*(dz+.412))*scale;
      const front=x>.83&&x<3.85&&z>9.6&&dz<0;
      shade.ellipse(tx-.097,tz-.136,.341,.886,yaw+.419,front?.343:.613);
      shade.ellipse(tx,tz,.435,.61,wheel,.92);
      shade.ellipse(tx,tz,.268,.287,wheel,.996);
    }
  }
  // The last bay is tightly packed. Opposite headings and alternating
  // stand positions let the handlebars overlap without locking together.
  const westBay=[7.68,7.037,6.446,5.821,5.212,4.593,4.015,3.492,2.935,2.452,1.977,1.576,1.142];
  const eastBay=[-1.379,-1.979,-2.485,-3.018,-3.558,-4.104,-5.071,-5.811,-6.421,-7.032];
  const westPaint=[0x26192a,0xb5b1b2,0x162136,0x393c48,0x5a5662,0x2f4978,
    0x383645,0x78747f,0xbb0210,0xa00218,0xece2b4,0xd7b997,0x0f0486];
  const westStyle=['sport','classic','sport','sport','sport','classic',
    'sport','lit','cherry','ruby','twin','beige','cobalt'];
  for(let row=0;row<streetTrees.length;++row) {
    const tree=streetTrees[row];
    for(let i=0;i<(row===3?westBay.length:10);++i) {
      const x=row===3?westBay[i]:row===2?eastBay[i]:tree-1.29-i*.673;
      let z=NIGHT.bay+.043+rng()*.139;
      let style=rng()>.61?'classic':'sport', color=palette[Math.floor(rng()*palette.length)];
      let yaw=-.106+rng()*.311;
      const wave=Math.sin(7.593*i+4.831*row);
      z+=.093*wave;
      if(row!==2&&row!==3) {
        if((i+row)%5===1)yaw+=Math.PI+.067;
        if((i+row)%4===2)style='retro';
      }
      if(row===2) {
        color=palette[i];
        style=['slim','helmet','lemon','courier','chrome','bag','classic','basket','sport','classic'][i];
        yaw=[.618,.589,.394,.294,.284,.333,.209,.344,.17,3.34][i];
        z=NIGHT.bay+[.363,.245,.241,.225,.224,.137,.239,.014,.185,.039][i];
      }
      if(row===3){
        color=westPaint[i];
        style=westStyle[i];
        if(i>=6) {
          z=NIGHT.bay+[.27,.244,0.126,0.329,0.151,0.334,0.157][i-6];
          yaw=[Math.PI-.038,-.054,0.126,-0.069,0.034,-0.069,-0.037][i-6];
        }
      }
      if(Math.abs(x)>17.88)style='distant';
      let scale=.877+.104*rng()+.017*wave, tilt=.074-.151*rng();
      if(row===2) {
        scale=[.876,.829,.817,.83,.841,.861,.879,.889,.954,.91][i];
        tilt=[-.033,.093,.081,.017,-.024,.01,.033,-.061,.092,-.017][i];
      }
      if(row===3&&i===0)z-=.061;
      if(row===3&&i>=6) {
        scale=[.827,.835,.816,.812,.809,.807,.809][i-6];
        tilt=[.071,.051,-0.049,0.035,0.018,0.041,0.023][i-6];
      }
      if(style==='lit') {
        const lx=x-.651*scale*Math.sin(yaw)-tilt*.931*scale;
        const lz=z-.651*scale*Math.cos(yaw);
        glow.halo(lx,.929*scale,lz,2.49,1.84,0xffceb5,.71);
        glow.halo(lx,.929*scale,lz,.393,.38,0xffead4,1.557);
        glow.ellipse(x-.19,z-1.57,1.01,2.48,.061,.181,.006,0xffdfbd);
      }
      if(row===3&&i===12) {
        for(const s of [-1,1]) {
          const lx=x+(s*.136-.715*yaw-tilt*.641)*scale;
          const lz=z-(.728+s*.134*yaw)*scale;
          glow.halo(lx,.64*scale,lz,.337,.31,0xff8320,.335);
          glow.halo(lx,.64*scale,lz,.116,.214,0xffa028,.233);
          glow.halo(lx,.64*scale,lz,.073,.113,0xffad21,.181);
        }
      }
      park(style,[x,z,yaw,color,scale,tilt]);
    }
  }
  park('slim',[1.604,7.462,.124,0xb6a9a7,.934,.033]);
  // The bike under the arcade catches light from the shop and the
  // dark blue lamp on the other side. Their shadows cross under its stand.
  shade.ellipse(1.529,7.591,.72,1.757,-.286,.846);
  shade.ellipse(1.492,7.771,.841,1.639,-.192,.41);
  shade.ellipse(1.773,7.429,.527,1.262,.091,.592);
  shade.ellipse(1.624,7.242,.428,1.286,.372,.78);
  glow.haze(3.376,.794,10.643,4.149,3.547,0xffbd89,.272);
  glow.haze(2.139,.563,10.438,5.581,3.826,0xffbb83,.081);
  const low=simpleScooter().geometry(), detailed=[], stretches=new Map();
  function modelFor(style,detail) {
    if(style==='distant')return low;
    const key=style+detail;
    if(!geometry.has(key)){
      const b=detail==='outline'?new Batch(true):scooterModel(style,detail);
      if(detail==='outline')outline(b,style);
      const g=b.geometry(), steering=new Float32Array(g.attributes.position.count);
      for(const [a,z] of b.steer)steering.fill(1,a,z);
      g.setAttribute('steering',new T.BufferAttribute(steering,1));
      geometry.set(key,g);
    }
    return geometry.get(key);
  }
  for(const {style,poses,x,z} of groups.values()) {
    const model=modelFor(style,true);
    const mid=modelFor(style,false);
    const m=instances(parent,model,finish,'Night / Parked scooters '+style,poses);
    if(model===low)continue;
    const flat=modelFor(style,'outline');
    const index=Math.floor(x/8.64);
    if(!stretches.has(index))stretches.set(index,{poses:[],sources:[]});
    const row=stretches.get(index);
    row.poses.push(...poses);
    const entry={m,model,mid,flat,x,z,row};
    row.sources.push(entry);
    detailed.push(entry);
  }
  // Distant models share one silhouette and one draw per stretch of
  // kerb. Repack transforms only when a group changes levels of detail.
  for(const row of stretches.values()) {
    const mesh=instances(parent,low,finish,'Night / Distant parked row',row.poses);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    mesh.visible=false;
    mesh.count=0;
    row.mesh=mesh;
  }
  shade.finish(parent,'Night / Contact shadows');
  glow.finish(parent,'Night / Ignition');
  return (q,pose)=>{
    const near=[0,3.9,6.1][q], far=[6.9,10.8,13.8][q];
    const profile=[12.6,14.6,15.6][q];
    for(const {m,model,mid,flat,x,z,row} of detailed) {
      const d=Math.hypot(x-(pose?.x??0),z-(pose?.z??4));
      const visible=d<=profile;
      if(m.visible!==visible)row.changed=true;
      m.visible=visible;
      m.geometry=!visible?low:d>far?flat:d>near?mid:model;
    }
    for(const row of stretches.values()) {
      if(!row.changed)continue;
      const mesh=row.mesh;
      let count=0;
      for(const {m} of row.sources)if(!m.visible) {
        mesh.instanceMatrix.array.set(m.instanceMatrix.array,count*16);
        mesh.instanceColor.array.set(m.instanceColor.array,count*3);
        count+=m.count;
      }
      mesh.count=count;
      mesh.visible=count>0;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
      row.changed=false;
    }
  };
}
