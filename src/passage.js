import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { builder, print } from './parts.js';
import { D } from './dimensions.js';
import { finish } from './finish.js';
import { steelFinish, roomLight } from './upstairs-light.js';

const half=Math.PI/2;
const {hallH:h,officeX:left,stairX:right}=D;
const centre=(left+right)/2;
const width=right-left;
const stairZ=-2.9;

// The narrow return, beyond the right edge of the veneer in f003.
// Light falls rapidly past the open door and rises below the utility fitting.
const sideLight=roomLight+`
  const float passageRight=${right};
  const float passageCentre=${centre};
  const float stairZ=${stairZ};
  float contact(vec2 p,vec2 s,float spread){
    float d=max(.0,rect(p+vec2(.001,.38*spread),s));
    return exp(-d/spread);
  }
  float bounced(vec3 p) {
    float hot=bell((p.z+1.52)*1.884);
    float spill=bell(p.z*1.23);
    float shade=bell((p.z+.121)*24.);
    float end=smoothstep(-3.04,-2.21,p.z);
    float wall=min(p.x-leftWall,passageRight-p.x);
    float base=.204*exp(-max(.0,p.y-.061)*14.);
    float crest=.218*exp(-max(.0,ceiling-p.y)*13.);
    float pool=.19*hot*bell((p.y-1.883)*1.91);
    float edge=.19*exp(-max(.0,wall)*24.);
    return (.717+.211*spill+.032*end+pool-base-crest)
      *(1.-.101*shade)*(1.-.254*exp(-abs(p.z-stairZ)*18.))*(1.-edge*.59);
  }
`;

function wallSurface() {
  return finish('Alkyd paint · return walls',sideLight+`
    vec3 finishSurface(vec3 eye) {
      vec2 q=vec2(at.x+at.z,at.y);
      float height=at.y;
      float left=step(at.x,passageCentre);
      vec2 p=at.zy;
      float roller=noiseAt(q*363.)*.56+noiseAt(q*39.)*.23+noiseAt(q*12.)*.21;
      float scuff=smoothstep(.64,.94,noiseAt(q*159.))*noiseAt(q*vec2(11.,156.));
      float grime=bell((height-.193)*9.)*(.063+.192*scuff);
      float wear=bell((height-.727)*21.)*noiseAt(q*33.)*smoothstep(.58,.92,roller);
      float line=.054*bell((height-.076)*406.)+.105*bell((q.y-.064)*264.);
      float contactShade=left*(.32*contact(p-vec2(-.578,1.008),vec2(.449,1.014),.012)
        +.27*contact(p-vec2(-1.208,1.57),vec2(.105,.043),.012)
        +.23*contact(p-vec2(-1.636,1.482),vec2(.244,.182),.019));
      contactShade+=(1.-left)*(.31*contact(p-vec2(-1.35,1.23),vec2(.135,.087),.028)
        +.23*contact(p-vec2(-1.35,1.63),vec2(.186,.067),.024));
      float wash=bell((height-.87)*1.72)*bell((p.x+.23)*1.87);
      vec3 paint=vec3(.866,.824,.747)+.043*(roller-.5)-grime-.072*wear-line;
      paint*=bounced(at)*(1.-contactShade)+.065*wash;
      if(at.z>-.09 && norm.z>.8)paint+=vec3(.034,.031,.018);
      paint*=1.-.224*bell(at.z*3.97)*smoothstep(1.12,2.16,at.y);
      paint*=1.-.136*bell(at.z*6.17);
      return linearize(paint);
    }
  `);
}

function enamel() {
  return finish('Passage doors · powder coated steel',sideLight+`
    vec3 finishSurface(vec3 eye) {
      bool stair=at.z<-2.7;
      vec2 p=stair?vec2(at.x-passageCentre,at.y):vec2(at.z+.578,at.y);
      float height=at.y;
      vec2 d=vec2(abs(p.x),abs(height-1.012));
      float edge=min((stair?.474:.449)-d.x,1.003-d.y);
      float grain=noiseAt(p*527.);
      float chalk=.4*noiseAt(p*18.)+.6*noiseAt(p*142.);
      float scratch=noiseAt(p*vec2(31.,604.));
      float worn=.62*grain+.38*scratch;
      float cut=smoothstep(.69,.928,worn)*bell((height-.173)*7.14)*.19;
      float scuff=bell((p.y-.423-.125*p.x)*384.)*bell((p.x+.216)*12.)*(.31+.67*chalk);
      float baseShadow=.162*bell((height-.112)*11.)+.063*bell((height-.152)*31.);
      float window=contact(p-vec2(0.,1.529),vec2(.197,.227),.013);
      float closeBox=contact(p-vec2(-.232,1.937),vec2(.126,.032),.024);
      float handle=contact(p-vec2(.267,1.004),vec2(.073,.015),.031);
      float hardware=stair ? .26*window+.35*closeBox+.355*handle :
        .28*contact(p-vec2(-.322,1.018),vec2(.067,.012),.038);
      float source=stair?bell((height-1.556)*1.56):bell((height-1.18)*2.4);
      vec3 paint=stair?vec3(.551,.521,.502):vec3(.839,.801,.716);
      float cloudy=noiseAt(p*3.)*.04;
      paint+=.034*(grain-.5)+.031*chalk+cloudy-cut-.11*scuff;
      float light=bounced(at)+.102*source-.141*exp(-max(edge,0.)*64.);
      if(!stair) {
        light-=.199*smoothstep(1.12,2.,height)+.104*smoothstep(.16,.67,-at.z);
        light-=.128*bell((height-1.57)*1.53)+.165*bell((height-1.116)*3.09);
        light-=.051*bell((height-.647)*2.06);
        paint*=vec3(1.013,1.,.944);
        baseShadow*=.316;
      }
      paint*=light*(1.-hardware-baseShadow);
      vec3 result=linearize(paint);
      float reflection=.042*bell((eye.y+.221)*6.)*bell(p.x*2.85)*source;
      return result+vec3(1.,.897,.798)*reflection;
    }
  `);
}

function plate(p,x,y,z,title,english,tint,angle=0,w=.205,h=.083) {
  const material=print(576,205,(c,W,H)=>{
    const bg=c.createLinearGradient(0,0,W,H);
    bg.addColorStop(0,tint[0]); bg.addColorStop(1,tint[1]);
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    c.strokeStyle=tint[2]; c.lineWidth=3;c.strokeRect(10,10,W-20,H-20);
    c.fillStyle=tint[2];c.textAlign='center';
    c.font='bold 93px Microsoft JhengHei';c.fillText(title,W/2,109);
    c.font='37px Arial';c.fillText(english,W/2,172);
  });
  p.box(0x554944,w+.004,h+.004,.006,x,y,z,0,angle);
  p.plane(material,w,h,x+.0033*Math.sin(angle),y,z+.0033*Math.cos(angle),0,angle);
  return material;
}

function latch(p,m,x,z,rot,dir=1) {
  const y=1.011, c=Math.cos(rot), s=Math.sin(rot);
  const pos=(u,d)=>[x+c*u+s*d,y,z-s*u+c*d];
  for (const [r,d,col] of [[.035,.002,0x3d3830],[.033,.005,m],[.025,.006,0x797777],[.024,.008,m],[.012,.031,m]]){
    const [px,py,pz]=pos(0,d);
    p.rod(col,r,d===.031?.049:.003,px,py,pz,half,rot);
  }
  p.add(new RoundedBoxGeometry(.144,.022,.025,3,.008),m,...pos(dir*.058,.061),0,rot);
  p.rod(m,.024,.009,x+s*.006,y-.081,z+c*.006,half,rot);
  p.box(0x2c2726,.004,.018,.003,x+s*.012,y-.082,z+c*.012,0,rot);
}

function passageGuide(p,satin) {
  // A simple orientation plan for this corridor, with no names or numbers.
  const plan=print(896,648,(c,W,H)=>{
    const bg=c.createLinearGradient(0,0,118,720);
    bg.addColorStop(0,'#e5dfce');bg.addColorStop(1,'#bcb8b1');
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    c.fillStyle='#375860';c.fillRect(10,10,W-20,88);
    c.fillStyle='#edefdf';c.font='bold 51px Microsoft JhengHei';
    c.fillText('樓 層 平 面 圖',42,72);
    c.font='29px Arial';c.fillText('FLOOR  PLAN',635,66);
    c.lineWidth=9;c.strokeStyle='#3e4341';
    c.strokeRect(69,142,756,262); c.strokeRect(69,404,135,151);
    c.strokeRect(264,404,165,151);c.strokeRect(460,404,165,151);
    for(let i=0;i<10;i++){
      c.lineWidth=3;c.beginPath();c.moveTo(76,418+i*14);c.lineTo(199,418+i*14);c.stroke();
    }
    c.textAlign='center';
    c.fillStyle='#292929';c.font='32px Microsoft JhengHei';
    c.fillText('電梯廳',475,283);
    c.fillText('安全梯',135,607);c.fillText('電梯',346,494);c.fillText('電梯',544,494);
    c.fillStyle='#ae3529';c.beginPath();c.arc(189,381,11,0,Math.PI*2);c.fill();
    c.font='bold 27px Microsoft JhengHei';c.fillText('現在位置',281,371);
    c.fillStyle='#7e302b';c.fillRect(813,236,14,29);c.fillRect(702,575,21,21);
    c.font='23px Microsoft JhengHei';c.fillText('消火栓',779,595);
    c.fillStyle='#153938';c.fillRect(88,157,108,33);
    c.fillStyle='white';c.font='22px Arial';c.fillText('EXIT',143,181);
    for(const x of [24,W-24])for(const y of [27,H-27]){
      c.fillStyle='#7b7d7d';c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.fill();
    }
  });
  p.box(satin,.019,.367,.498,left+.011,1.482,-1.636);
  p.plane(plan,.479,.346,left+.021,1.482,-1.636,0,half);
}

function stairs(p,paint,steel,satin) {
  const x=centre, z=stairZ;
  // Frame around a real opening with diamond wired glazing. A landing
  // and a short flight are visible behind it from oblique positions.
  p.box(0x332e2c,.991,.079,.089,x,2.063,z-.043);
  for(const s of [-1,1]){
    p.box(0x302928,.047,2.046,.094,x+s*.499,1.023,z-.045);
    p.box(satin,.026,2.036,.011,x+s*.492,1.018,z+.006);
    p.box(paint,.3,2.022,.051,x+s*.324,1.012,z-.025);
    p.box(satin,.029,.46,.019,x+s*.179,1.529,z+.012);
  }
  p.box(paint,.35,1.317,.051,x,.659,z-.025);
  p.box(paint,.35,.284,.051,x,1.881,z-.025);
  for(const s of [-1,1])p.box(satin,.385,.023,.019,x,1.529+s*.218,z+.012);
  const mesh=finish('Wired safety glass',`
    vec3 finishSurface(vec3 eye) {
      vec2 grid=mat2(.707,-.707,.707,.707)*at.xy/.016;
      vec2 d=abs(fract(grid)-.5);
      float wire=1.-smoothstep(.018,.083,min(d.x,d.y));
      float scratch=noiseAt(at.xy*467.);
      float shade=bell((eye.y+.53)*8.)*.061;
      vec3 c=vec3(.039,.038,.041)+shade+.017*scratch+.062*wire;
      return c;
    }
  `,{},{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
  p.plane(mesh,.348,.434,x,1.529,z+.002);
  p.box(0x32383a,1.96,3.93,.14,x,1.225,z-2.075);
  for(const s of [-1,1])p.box(0x414747,.16,3.57,2.05,x+.61*s,1.11,z-1.028);
  p.box(0x514c44,1.32,.16,2.15,x,-.077,z-1);
  p.box(0x505456,1.32,.16,2.15,x,2.283,z-1);
  p.box(0x839079,1.10,.86,.03,x,.43,z-1.992);
  p.box(0x9c997f,.263,.083,.13,x+.176,1.889,z-1.92);
  for(let i=0;i<7;i++){
    const y=.187*(i+1),offset=z-.864-.185*i;
    p.box(0x444542,.503,y,.199,x-.269,y/2,offset);
    p.box(0x676764,.507,.018,.028,x-.269,y,offset+.098);
    if(i%2===0)p.rod(satin,.014,.741,x-.023,y+.372,offset);
  }
  p.rod(steel,.023,1.72,x-.023,1.472,z-1.414,-.784);
  p.box(steel,.936,.159,.013,x,.094,z+.009);
  latch(p,steel,x+.351,z,0,-1);
  p.add(new RoundedBoxGeometry(.258,.066,.06,2,.006),satin,x-.234,1.939,z+.032);
  p.rod(steel,.011,.064,x-.231,1.993,z+.04);
  p.box(steel,.225,.011,.012,x-.151,2.014,z+.051,0,-.245);
  p.box(satin,.129,.011,.012,x-.09,2.022,z+.047,0,-.554);
  for(const y of [.23,1.08,1.82])p.rod(satin,.011,.1,x-.47,y,z-.003);
  plate(p,x,1.227,z+.005,'安 全 梯','EXIT  STAIRS',['#2f6c5e','#204b4d','#eeeed8'],0,.302,.096);
  plate(p,x,.871,z+.005,'常閉式防火門','KEEP  CLOSED',['#ddd6bf','#c7beaa','#793230'],0,.258,.066);
}

function lightBox(p,steel) {
  const x=right-.034, z=-1.35;
  p.add(new RoundedBoxGeometry(.064,.171,.272,2,.009),0xb6af9b,x,1.23,z);
  p.add(new RoundedBoxGeometry(.008,.148,.25,2,.004),0x454441,x-.036,1.23,z);
  for(let i=0;i<4;i++){
    const a=z-.093+i*.062;
    p.box(0x978c7a,.006,.121,.053,x-.042,1.23,a);
    p.box(0x746b5a,.005,.097,.036,x-.046,1.232,a);
    p.box(0xa59f91,.012,.073,.031,x-.051,1.24,a,.1);
    p.box(0x5c5149,.005,.005,.016,x-.057,1.214,a);
  }
  // Battery backed emergency light, feed and perforated enclosure.
  p.rod(0xb4ac9a,.009,.435,right-.015,h-.212,z);
  p.box(0xb5aa92,.058,.137,.376,x,1.64,z);
  p.box(0xe0d7be,.034,.1,.293,x-.042,1.645,z-.015);
  for(let j=0;j<17;j++)p.box(0xd1c7b0,.005,.097,.003,x-.06,1.645,z-.153+.017*j);
  p.rod(0xab3121,.008,.006,x-.031,1.63,z+.147,0,0,half);
  for(const y of [1.187,1.295,1.677,1.604])p.rod(steel,.004,.004,x-.036,y,z+.113,0,0,half);
}

export function passage(parent) {
  const p=builder(parent);
  const painted=wallSurface(),paint=enamel(),steel=steelFinish(.42),satin=steelFinish(.46,.46);
  p.box(painted,.044,h,3,left-.022,h/2,-1.5);
  p.box(painted,.044,h,2.999,right+.022,h/2,-1.502);
  for(const s of [-1,1]) {
    const edge=centre+s*(width-.046)/2;
    p.box(painted,.045,2.08,.134,edge,1.04,-.049);
    p.box(0xa39a84,.012,2.067,.014,edge-s*.017,1.035,.015);
    p.box(0x57514b,.014,.065,2.91,edge+s*.016,.032,-1.55);
    p.box(0xafa493,.008,.007,2.91,edge+s*.009,.067,-1.55);
  }
  p.box(painted,width,.084,.18,centre,h-.042,-.066);
  p.box(0xc9bea4,width-.063,.007,.036,centre,h-.085,.01);
  p.box(0x605649,.022,2.015,.913,left+.011,1.012,-.578);
  p.box(paint,.027,2.002,.898,left+.026,1.012,-.578);
  for(const y of [.145,1.89])p.rod(steel,.009,.079,left+.047,y,-.148);
  latch(p,steel,left+.04,-.953,half,-1);
  const label=plate(p,left+.006,1.57,-1.208,'茶 水 間','PANTRY',['#655b50','#3e3938','#e8dfc5'],half,.217,.077);
  passageGuide(p,satin);
  lightBox(p,steel);
  stairs(p,paint,steel,satin);
  p.flush();
  const pantry=label.map;
  const utility=print(576,205,(c,w,h)=>{
    c.fillStyle='#384b49';c.fillRect(0,0,w,h);
    c.strokeStyle='#d8d1bc';c.lineWidth=3;c.strokeRect(10,10,w-20,h-20);
    c.fillStyle='#dedcca';c.textAlign='center';
    c.font='bold 93px Microsoft JhengHei';c.fillText('清 潔 間',w/2,109);
    c.font='37px Arial';c.fillText('JANITOR',w/2,172);
  }).map;
  return floor=>{label.map=floor<0?utility:pantry};
}
