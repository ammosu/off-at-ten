import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { D } from './dimensions.js';
import { fittings } from './tenants.js';
import { vinyl } from './vinyl.js';
import { finish,random } from './finish.js';
import { mullion,polishedTube,glazing,stayFinish } from './entry-finish.js';
import { roomLight,steelFinish } from './upstairs-light.js';
import { builder,print,group } from './parts.js';

const pi=Math.PI;
const face=pi/2;
const {officeX:l,officeDoorZ:cz,officeW:w,leafW,officeH:h,hallH, hallBack:b,hallRight:r,pullX:pull}=D;
const z1=cz+leafW, z0=z1-w, zmid=(z1+z0)/2;

function notice() {
  return print(512,1024,(c,width,height)=>{
    const rand=random(314);
    const red=c.createLinearGradient(0,0,width,height);
    red.addColorStop(0,'#df5240');red.addColorStop(.55,'#e1513f');red.addColorStop(1,'#ea5840');
    c.fillStyle=red; c.fillRect(0,0,width,height);
    c.fillStyle='#61251c';
    c.textAlign='center';
    function stack(text,x,y,sz,step){
      for(const ch of text){
        c.save();
        c.translate(x+(rand()-.5)*13,y+6*rand());
        c.rotate((rand()-.5)*.173);
        c.transform(.92+.19*rand(),0,-.13*rand(),.91+.133*rand(),0,0);
        c.font='bold '+sz+'px DFKai-SB, KaiTi, MingLiU, serif';
        c.fillText(ch,0,0);
        c.restore(); y+=step;
      }
    }
    stack('春風入戶滿堂添喜氣',328,138,94,98);
    stack('瑞日臨門四季報平安',173,142,92,98);
    stack('新春納福人間好',59,398,44,65);
    stack('四時如意福常在',441,155,37,48);
    c.strokeStyle='#a42a29';c.lineWidth=4;c.strokeRect(31,896,57,56);
    c.font='bold 32px MingLiU,serif';c.fillStyle='#942728';c.fillText('吉',59,935);
    for(let i=0;i<28000;i++){
      c.fillStyle=i%2?'#fff7e712':'#63381318';
      c.fillRect(rand()*512,rand()*1024,2,2);
    }
    c.fillStyle='#f5e4b823';
    c.fillRect(28,0,104,13); c.fillRect(384,0,111,14);c.fillRect(206,1018,164,6);
  });
}

function exitPlate() {
  return print(768,240,(c,w,h)=>{
    let gradient=c.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#21b797');
    gradient.addColorStop(.52,'#009698');
    gradient.addColorStop(1,'#146781');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    c.fillStyle='#91aae8';c.fillRect(26,20,129,208);
    c.fillStyle='#136585';c.fillRect(42,38,100,190);
    c.lineJoin='round';c.lineCap='round';c.strokeStyle='#a2a2e2';
    c.lineWidth=15;
    c.beginPath();c.moveTo(66,121);c.lineTo(82,82);c.lineTo(115,86);c.lineTo(144,120);
    c.lineTo(171,120);c.moveTo(114,85);c.lineTo(90,149);c.lineTo(53,193);
    c.moveTo(93,141);c.lineTo(135,155);c.lineTo(155,201);c.stroke();
    c.fillStyle='#709bcd';c.beginPath();c.arc(129,56,15,0,2*pi);c.fill();
    c.font='bold 82px Microsoft JhengHei, sans-serif';c.fillText('緊急出口',204,114);
    c.font='bold 55px Arial';c.fillText('E X I T',279,186);
    c.lineWidth=18;c.beginPath();c.moveTo(572,114);c.lineTo(724,114);
    c.lineTo(657,48);c.moveTo(724,114);c.lineTo(657,188);c.stroke();
  });
}

function woodVeneer() {
  return finish('Rosewood veneer',roomLight+`
    vec3 finishSurface(vec3 eye) {
      vec2 p=vec2(at.x+at.z,at.y);
      float plank=floor(p.x/.39);
      float line=edgeAA(abs(fract(p.x/.39)-.5)-.003);
      p.x+=pairAt(p*vec2(2.6,.84)).r*.025+sin(p.y*8.)*.0011;
      float grain=noiseAt(p*vec2(186.,1.6))*.41+noiseAt(p*vec2(482.,2.3))*.25+noiseAt(p*vec2(1102.,5.1))*.34;
      vec3 col=vec3(.152,.125,.119)+vec3(.125,.091,.066)*(grain-.5);
      col*=.95+.09*rnd(vec2(plank,3.))-.2*line;
      col*=.72+.27*smoothstep(.0,.19,at.y);
      float occ=fade(max(.0,rect(p-vec2(leftWall+.795,1.43),vec2(.057,.12)))/.035);
      col*=1.-.44*occ;
      vec3 d=reflect(-eye,norm);
      float sheen=.002+.003*grain+.022*pow(1.-abs(eye.x),3.);
      float shine=bell((d.y-.222)*4.7);
      vec3 halo=vec3(.145,.184,.24)*bell((at.z-1.186)*1.83)*smoothstep(1.576,2.231,at.y);
      halo+=vec3(.126,.151,.19)*bell((at.z-1.572)*3.71)*smoothstep(1.9,2.196,at.y);
      return linearize(col)*hallLight(at)+environment(at,d,.92)*sheen+halo+vec3(.076,.099,.141)*(.06+.583*shine)*smoothstep(1.68,2.37,at.y);
    }
  `);
}

function handle(p,metal,x,y,z,side) {
  const u=x,v=y-D.pullHeight/2;
  const path=new THREE.CurvePath();
  const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  const a=V(u,v,z),a1=V(u,v,z+side*.051),a2=V(u,v+.041,z+side*D.pullDepth);
  const b=V(u,v+D.pullHeight,z),b1=V(u,b.y,z+side*.051),b2=V(u,b.y-.041,z+side*D.pullDepth);
  path.add(new THREE.LineCurve3(a,a1));
  path.add(new THREE.QuadraticBezierCurve3(a1,V(u,v,a2.z),a2));
  path.add(new THREE.LineCurve3(a2,b2));
  path.add(new THREE.QuadraticBezierCurve3(b2,V(u,b.y,b2.z),b1));
  path.add(new THREE.LineCurve3(b1,b));
  p.add(new THREE.TubeGeometry(path,72,.0133,42),metal,0,0,0);
  for(const py of [a.y,b.y]) {
    p.rod(0x28242a,.022,.003,x,py,z+side*.004,face);
    p.rod(metal,.0215,.012,x,py,z+side*.009,face);
  }
}

// The back wall is also visible in the rear car mirror. A wide glazed
// leaf and a short inactive leaf meet between the two tubular handles.
function sideEntry(p,steel,polished,sat,season) {
  const {eastSeam:x,eastY:y,eastPull:dx,eastHinge:lo,eastPost:hi}=D;
  const span=hi-lo, mid=(lo+hi)/2, z=b-D.eastOffset;
  p.box(steel,span,.086,.043,mid,.064,b-.014);
  p.box(polished,span,.007,.004,mid,.106,z-.004);
  p.box(0x363436,span,.006,.02,mid,h-.096,z+.006);
  p.box(0x3a3634,.006,1.811,.059,x,1.003,b-.002);
  for(const side of [-1,1]){
    const u=x+side*dx;
    const edge=side>0?hi:lo;
    p.add(new RoundedBoxGeometry(.112,1.792,.072,2,.0035),steel,x+side*.059,1.004,b-.008);
    p.box(polished,.0036,1.778,.025,x+side*.11,1.004,z-.004);
    p.box(0x494342,.0023,1.767,.006,x+side*.005,1.004,z-.006);
    p.box(sat,.006,1.78,.009,x+side*.009,1.004,z-.007);
    handle(p,polished,u,y,z,-1);
    handle(p,polished,u,y,b+.022,1);
    for(const j of [.259,1.592]){
      p.rod(polished,.011,.112,edge-side*.042,j,z-.011);
      p.rod(0x4d4647,.0115,.003,edge-side*.042,j,z-.011);
    }
  }
  const pull=print(144,168,(c,w,h)=>{
    c.fillStyle='#eee7d9';c.fillRect(0,0,w,h);
    c.fillStyle='#a51d38';c.fillRect(6,6,w-12,h-12);
    c.fillStyle='#f6e2cf';c.textAlign='center';
    c.font='bold 100px Microsoft JhengHei';c.fillText('拉',72,105);
    c.font='bold 29px Arial';c.fillText('P U L L',72,144);
  });
  p.plane(pull,.051,.063,x-dx,1.439,z-.0067,0,pi);
  // A small paper diamond is seen again in the adjacent return.
  const spring=print(256,256,(c,w,h)=>{
    c.fillStyle='#a52c30';c.fillRect(0,0,w,h);
    c.strokeStyle='#daad65';c.lineWidth=4;c.strokeRect(9,9,238,238);
    c.translate(128,128);c.rotate(pi/4);
    c.font='bold 162px DFKai-SB, MingLiU, serif';c.textAlign='center';
    c.fillStyle='#391716';c.fillText('春',0,54);
  });
  const card=builder(season);
  card.plane(spring,.161,.161,-1.684,1.676,b-.004,0,pi,-pi/4);
  card.flush();
}

function umbrellas(parent,metal) {
  const rack=group(parent);
  rack.position.set(D.rackX,0,D.rackZ);
  rack.rotation.y=D.rackAngle;
  const p=builder(rack),w=D.rackW,d=D.rackD;
  // Enamel drip tray with rolled lip. Two hoops and a diagonally
  // stiffened wire cage keep each wet umbrella in its own cell.
  p.add(new RoundedBoxGeometry(w,.028,d,2,.007),0x292728,0,.032,0);
  // There is water in the shallow pan. The bottom and the little
  // raised ribs show through the cool reflection of the frosted glass.
  const pan=finish('Umbrella tray',`
    vec3 finishSurface(vec3 eye) {
      vec2 p=at.xz;
      vec2 ripple=pairAt(p*84.)*.46+pairAt(p*44.)*.54;
      float water=smoothstep(.311,.514,.64*noiseAt(p*11.)+.36*noiseAt(p*21.));
      float side=dot(eye,vec3(.816,.0,.577))+.026*ripple.x;
      float sheen=.11+.47*bell((side-.504)*9.)+.18*bell((side-.734)*14.);
      float rim=smoothstep(.058,.108,abs(p.y));
      float grain=.032*noiseAt(p*273.);
      vec3 dry=vec3(.234,.222,.24)-rim*.051+grain;
      vec3 wet=vec3(.094,.091,.116)+sheen*vec3(.49,.55,.709)+.038*ripple.y;
      return linearize(mix(dry,wet,water));
    }
  `);
  p.box(pan,w-.014,.007,d-.014,0,.047,0);
  for(let i=-3;i<=3;i++)p.rod(0x3b3639,.0027,d-.018,i*.051,.050,0,face);
  for(const end of [-1,1]){
    const x=end*(w-.008)*.5,z=end*(d-.008)*.5;
    p.box(0x1b191e,w,.026,.004,0,.045,z);
    p.box(0x1e1b22,.004,.026,d,x,.045,0);
    for(const y of [.059,.374,.43]){
      p.rod(0x343135,.0025,w,0,y,z,0,0,face);
      p.rod(0x27272c,.0025,d,x,y,0,face);
    }
    for(let i=-3;i<=3;i++){
      p.rod(0x3a373c,.00164,.373,i*(w-.011)/6,.241,z);
      if(i<3)p.rod(0x3f3b43,.00126,.321,(i+.5)*(w-.011)/6,.216,z,0,0,.193);
    }
    for(let i=0;i<6;i++) {
      p.rod(0x4b464c,.00164,d-.003,x,.098+i*.051,0,face);
      p.rod(0x36343b,.00158,w-.006,0,.098+i*.051,z,0,0,face);
    }
    for(let i=-2;i<=2;i++)p.rod(0x46454a,.00164,.372,x,.244,i*(d-.009)/4);
    for(let i=0;i<6;i++)p.rod(0x332e38,.00127,.221,x+.001,.103+i*.054,0,1.274);
    for(const foot of [-1,1])p.rod(0x1d1b1f,.011,.026,x*.954,.013,foot*(d*.5-.012));
  }
  for(let i=0;i<=1;i++)p.rod(0x38353a,.0025,d,i*w*.25,.429,0,face);
  p.rod(0x3c3840,.0025,w,0,.429,0,0,0,face);
  p.flush();

  // A plastic umbrella with the canopy wrapped round its spokes, pointed
  // end first. The hooked handle leans against the vertical return.
  const stick=group(rack);
  stick.position.set(-.102,.052,.034);
  stick.rotation.set(.178,1.186,-.118);
  const q=builder(stick);
  const cloth=finish('Folded clear umbrella',`
    vec3 finishSurface(vec3 eye) {
      float f=smoothstep(-.7,.9,norm.x);
      float fold=cos(st.x*50.265+.86*sin(st.y*11.));
      float creases=bell((fold-.112)*12.);
      float shadow=1.-.331*exp(-at.y*4.6);
      float spec=pow(max(.0,reflect(-eye,norm).y),5.);
      vec3 c=mix(vec3(.504,.543,.578),vec3(.857,.858,.862),f)+fold*.072;
      return linearize(c*shadow)+spec*.252+creases*.042;
    }
  `);
  q.rod(metal,.0035,.603,0,.311,0);
  const folds=new THREE.CylinderGeometry(.051,.012,.487,80,34, true);
  const position=folds.getAttribute('position'),uv=folds.getAttribute('uv');
  for(let i=0;i<position.count;i++){
    const t=uv.getY(i),theta=uv.getX(i)*2*pi;
    const wave=.5+.5*Math.cos(8*theta+1.8*Math.sin(5*t)+t);
    const dr=.71+.49*Math.sqrt(wave)+.091*Math.cos(13*theta+21*t);
    const lip=Math.max(0,t-.921)*Math.cos(8*theta+1.08)*.157;
    position.setXYZ(i,position.getX(i)*dr,position.getY(i)+lip,position.getZ(i)*dr);
  }
  folds.computeVertexNormals();
  cloth.side=THREE.DoubleSide;
  q.add(folds,cloth,0,.299,0);
  q.rod(0xc9c8c6,.032,.025,0,.32,0);
  q.rod(metal,.010,.04,0,.551,0);
  for(let j=0;j<8;j++){
    const theta=j*pi/4+.139;
    q.rod(0xaaa59e,.0028,.021,Math.sin(theta)*.039,.535,Math.cos(theta)*.039);
  }
  const pts=[];
  for(let i=0;i<=24;i++){
    const t=pi*i/24;
    pts.push(new THREE.Vector3(-.032+.032*Math.cos(t),.654+.043*Math.sin(t),0));
  }
  pts.push(new THREE.Vector3(-.064,.639,0));
  q.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),32,.007,10),0x28232a,0,0,0);
  q.rod(0x28272c,.007,.072,0,.622,0);
  q.flush();
}

export function offices(parent,ctx) {
  const p=builder(parent),steel=mullion(),polished=polishedTube();
  const sat=steelFinish(.87,.62),wood=woodVeneer();
  // Double-leaf entrance. The wide leaf carries a handwritten seasonal wish.
  p.box(wood,.054,hallH,z0,l-.027,hallH*.5,z0*.5);
  p.box(wood,.054,hallH-h,w,l-.027,(hallH+h)*.5,zmid);
  p.box(0x77787c,.046,hallH,b-z1,l-.023,hallH/2,(b+z1)/2);
  p.box(sat,.023,.048,z0,l+.004,.024,z0*.5);
  for(const [z,width] of [[z0+.072,.144],[cz,D.officeStile],[z1-.136,.272]]) {
    p.add(new RoundedBoxGeometry(.066,h,width,2,.004),steel,l+.012,h*.5,z);
    p.box(sat,.005,h,.008,l+.045,h*.5,z-width*.48);
    p.box(polished,.004,h,.005,l+.045,h*.5,z+width*.47);
  }
  for(const [y,H] of [[D.glassBottom/2,D.glassBottom],[(h+D.glassTop)/2,h-D.glassTop]]) {
    p.box(steel,.056,H,w,l+.016,y,zmid);
    p.box(polished,.003,.006,w,l+.046,y+H*.5-.003,zmid);
  }
  // The door pivots inside a second frame with a recessed closer.
  p.box(0x49433c,.004,.006,w-.056,l+.05,1.956,zmid);
  p.box(sat,.009,.035,w-.12,l+.044,1.974,zmid);
  p.box(0x2b2826,.003,.013,w-.19,l+.049,.029,zmid);
  p.box(sat,.106,.016,w,l+.036,.009,zmid);
  p.box(polished,.010,.007,w,l+.083,.018,zmid);
  p.box(0x17161a,.078,.004,w+.11,l+.127,.002,zmid);
  p.rod(polished,.03,.046,l+.065,1.018,cz+.061,0,0,face);
  p.add(new RoundedBoxGeometry(.041,.02,.145,3,.008),polished,l+.1,1.018,cz+.091);
  p.add(new RoundedBoxGeometry(.014,.195,.043,2,.006),steel,l+.051,.974,cz+.044);
  p.box(0x443f3c,.0023,.179,.002,l+.0585,.974,cz+.025);
  p.box(polished,.002,.175,.003,l+.0585,.974,cz+.061);
  p.rod(steel,.018,.011,l+.058,.92,cz+.038,0,0,face);
  p.box(0x27222a,.006,.017,.002,l+.065,.92,cz+.038);
  const season=group(parent), wish=builder(season);
  const scroll=new THREE.PlaneGeometry(.352,.691,14,28);
  const points=scroll.attributes.position;
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i);
    // A slightly curled free edge and two old folds. The paper is
    // fastened to the inner surface with tape at the four corners.
    const curl=(x/.176)**6*(.002+.002*Math.sin(26*y));
    const crease=.002*Math.exp(-Math.abs(Math.abs(y)-.117)*285);
    points.setXYZ(i,x+.008*y,y,-curl-crease-.001*Math.cos(y*33+x*16));
  }
  wish.add(scroll,notice(),l-.004,1.251,cz+.489,0,face);
  wish.flush();
  const dress=vinyl(parent);
  // Door switch, proximity reader and bilingual light box.
  p.add(new RoundedBoxGeometry(.018,.141,.136,3,.006),0xd9bf93,l+.009,1.47,.808);
  for(let i=0;i<17;i++) p.box(0xa69776,.0015,.0016,.075,l+.019,1.42+.0065*i,.807);
  p.add(new RoundedBoxGeometry(.023,.119,.11,3,.006),0x44444b,l+.012,1.336,.808);
  for(let i=0;i<5;i++)p.box(0xa6aeac,.002,.005,.072,l+.025,1.30+.016*i,.808);
  for(const dz of [-.049,.049])p.rod(sat,.003,.002,l+.021,1.47,.808+dz,0,0,face);
  p.box(0xff7340,.003,.006,.012,l+.023,1.381,.80);
  p.box(0x566063,.114,.142,.398,l+.056,1.968,.369);
  const sign=exitPlate();
  sign.color.setRGB(1.08,1.926,3.04);
  p.plane(sign,.391,.133,l+.114,1.968,.369,0,face);
  p.box(0x3a3537,.033,.06,.122,l+.018,1.836,.28);
  p.box(0x716d61,.02,.045,.105,l+.031,1.836,.28);
  p.rod(0x201c1c,.007,.004,l+.042,1.836,.28,0,0,face);
  const cameraZ=b-.14;
  for(const [radius,dy] of [[.079,.01],[.071,.028],[.068,.039]]){
    p.rod(0xe3dfd1,radius,.018,l+.12,hallH-dy,cameraZ);
  }
  p.add(new THREE.SphereGeometry(.057,24,16),0xc6c0b4,l+.12,hallH-.048,cameraZ);
  p.add(new THREE.SphereGeometry(.026,16,12),0x635957,l+.159,hallH-.068,cameraZ-.013);
  p.add(new THREE.SphereGeometry(.014,16,12),0x171519,l+.175,hallH-.078,cameraZ-.019);
  p.add(new THREE.SphereGeometry(.004,8,6),0xf8faf5,l+.187,hallH-.075,cameraZ-.018);
  // Adjacent wall of glass, serving the second suite.
  const seam=D.glassSeam;
  const a=seam-.771;
  const returnWall=finish('White lacquered reveal',`
    vec3 finishSurface(vec3 eye) {
      float value=.914-.24*bell(at.y*3.1)-.17*bell((at.y-2.145)*6.1);
      value-=.137*bell((at.x+4.25)*8.5);
      value-=.215*bell((at.x+3.188)*16.)*bell((at.y-1.207)*9.);
      value+=.024*noiseAt(at.xy*113.);
      float stain=noiseAt(at.xy*13.);
      value-=.052*bell((at.x+3.086)*21.)*stain;
      return linearize(vec3(.957,.99,1.)*value);
    }
  `);
  p.box(returnWall,a-l,hallH,.038,(a+l)/2,hallH*.5,b+.019);
  p.box(wood,r-a,.135,.078,(r+a)/2,hallH-.067,b+.025);
  p.box(steel,r-a,.086,.05,(r+a)/2,h-.046,b);
  p.box(steel,r+.119,.082,.044,(r-.119)/2,.041,b);
  p.box(steel,.035,h,.087,a+.046,h/2,b-.023);
  for(const x of [a,seam+.825,D.eastHinge,D.eastPost,1.698,r-.048]) {
    p.box(sat,.081,h,.076,x,h*.5,b);
    p.box(steel,.072,h,.009,x,h*.5,b-.042);
    if(x===D.eastPost)p.box(steel,.09,h-.08,.017,x-.004,(h-.08)*.5,b-.051);
    p.box(polished,.006,h,.006,x-.031,h*.5,b-.048);
    p.box(polished,.006,h,.006,x+.032,h*.5,b-.048);
  }
  sideEntry(p,steel,polished,sat,season);
  // The closer is on the pivot side. No wide metal extrusion behind
  // the pair of stainless pulls, only the green cut edge of the door.
  const hinge=seam+.825;
  for(const x of [seam-.002,seam+.004]) {
    p.box(0x817774,.002,h,.007,x,h*.5,b);
    p.box(polished,.0015,h,.001,x,h*.5,b-.0071);
  }
  for(const y of [.058,h-.056]) {
    p.add(new RoundedBoxGeometry(.162,.103,.024,2,.008),steel,a+.123,y,b);
    p.add(new RoundedBoxGeometry(.162,.103,.024,2,.008),steel,hinge-.123,y,b);
    p.rod(sat,.017,.023,a+.069,y>.2?h-.009:.011,b);
    p.rod(sat,.017,.023,hinge-.069,y>.2?h-.009:.011,b);
  }
  p.box(steel,.15,.074,.024,seam-.078,.044,b);
  p.rod(polished,.017,.024,seam-.039,.04,b-.017,face);
  p.box(0x13161b,.004,.018,.006,seam-.039,.04,b-.032);
  for(const s of [-1,1]){
    handle(p,polished,pull,D.pullY,b,s);
    handle(p,polished,2*seam-pull,D.pullY,b,s);
  }
  // Deep folded return on the sidelight. At this grazing angle the
  // narrow outer reveal and its gasket are as prominent as the glass.
  const post=D.doorPost,pz=D.postFront,stay=stayFinish(ctx);
  p.add(new RoundedBoxGeometry(.133,h,b-pz+.024,3,.007),stay,post,1,(b+.024+pz)/2);
  const lip=post-.066-D.postRail/2;
  p.add(new RoundedBoxGeometry(D.postRail,h,b-pz+.009,2,.004),stay,lip,1,(b+.01+pz)/2);
  p.box(polished,.011,h,.003,post-.068,1,pz);
  p.box(sat,.015,h,.004,lip,1,pz-.002);
  p.add(new RoundedBoxGeometry(.013,h,.137,3,.003),stay,post+.072,1,b-.056);
  p.box(sat,.002,h,.009,post+.079,1,b-.043);
  p.box(polished,.003,h,.002,post+.082,1,b-.048);
  p.box(0x665b5b,.002,h,.005,post+.067,1,b-.115);
  p.box(stay,.012,h,.032,post+.071,1,pz+.02);
  for(const dx of [-.04,.041]){
    p.box(sat,.006,h,.004,post+dx,1,pz-.001);
    p.box(polished,.002,h,.003,post+dx+.003,1,pz-.002);
  }
  // The edge of the 12 mm tempered panel catches two fine reflections.
  p.box(sat,.009,h,.017,pull+.045,1,b-.003);
  p.box(steel,.006,h,.019,pull+.052,1,b-.003);
  p.box(polished,.004,h,.009,pull+.034,1,b-.004);
  p.box(polished,.002,h,.003,pull+.056,1,b-.01);
  p.box(0x696266,.003,h,.016,pull+.058,1,b-.002);
  p.box(stay,r-post,.025,.093,(r+post)/2,.013,b-.022);
  p.box(sat,r-post,.007,.003,(r+post)/2,.022,b-.071);
  p.rod(0x403c39,.017,.038,pull+.079,.02,b-.073);
  p.add(new THREE.SphereGeometry(.014,16,10),polished,pull+.079,.037,b-.073);
  p.box(polished,r-post,.007,.006,(r+post)/2,.025,b-.042);
  p.add(new RoundedBoxGeometry(.071,.149,.055,2,.011),0x36332f,a-.112,1.205,b-.038);
  p.box(0xb79b73,.057,.105,.006,a-.112,1.214,b-.068);
  p.rod(0xc6d290,.006,.002,a-.109,1.275,b-.068,face);
  const small=print(96,192,(c,w,h)=>{
    c.fillStyle='#d19949';c.fillRect(0,0,w,h);
    c.fillStyle='#221a19';c.font='bold 70px Microsoft JhengHei';c.fillText('拉',12,92);
    c.font='bold 24px Arial';c.fillText('PULL',16,144);
  });
  small.color.setRGB(.718,.661,.642);
  p.plane(small,.048,.093,pull,D.pullY+.301,b-.008,0,pi);
  const basket=group(parent);
  umbrellas(basket,polished);
  // The projection plane passes through the rolled edge of the stay.
  // Omit it from its own reflection, as for the glass.
  for(const mesh of p.flush())if(mesh.material===stay)mesh.userData.office=true;
  const glass1=builder(parent);
  glass1.plane(glazing(ctx,'office'),r-a,h,(r+a)/2,h*.5,b,0,pi);
  glass1.flush()[0].userData.office=true;
  const glass2=builder(parent);
  glass2.plane(glazing(ctx,'entrance'),w,h,l,h*.5,zmid,0,face);
  glass2.flush()[0].userData.entrance=true;
  return f=>{
    season.visible=f===10;
    basket.visible=fittings.get(f)?.some(m=>m[0]==='stand')||false;
    dress(f);
  };
}
