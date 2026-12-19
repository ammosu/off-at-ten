import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { builder, group } from './parts.js';
import { D } from './dimensions.js';
import { finish, random } from './finish.js';

const {hallBack:b,hallH:h,officeX:l,hallRight:r}=D;
const half=Math.PI/2;
const west=-11.74, north=b+5.6;

// The rooms either side of the entrance are dark enough to see the entire
// reflected corridor. The work light, pillars of light from the windows and
// pools of spill through the doors all use the same room coordinates.
const room=`
  uniform float late;
  vec3 availableLight(vec3 p) {
    float y=p.y;
    float side=smoothstep(${b}-.02,${b}+.03,p.z);
    float glass=mix(${l}-p.x,p.z-${b},side);
    float depth=mix(p.x-(${west}),${north}-p.z,side);
    float entrance=1.-smoothstep(.55,2.8,glass);
    float glow=bell((p.z-1.77)*.94)*bell((p.x+5.45)*.535);
    float warmth=bell((p.z-2.33)*1.78)*bell((p.x+6.226)*1.97);
    float ambient=.018+.066*entrance+.016*bell(depth*.56);
    vec3 light=vec3(.794,.841,1.)*ambient;
    light+=vec3(.174,.162,.14)*glow+vec3(.105,.107,.103)*warmth;
    light+=vec3(.041,.065,.104)*bell(depth*.43);
    float cold=bell((p.x-.815)*1.83)*bell((p.z-5.13)*2.1)*bell((y-.912)*3.31);
    light+=vec3(.031,.119,.259)*cold;
    float beam=bell((p.x+1.719)*2.24)*bell((p.z-5.188)*2.96);
    float beamHeight=bell((y-.795)*2.713);
    light+=vec3(.75,.434,.206)*beam*beamHeight;
    light+=vec3(.091,.068,.029)*bell((p.x+1.83)*.82)*bell((p.z-5.22)*1.03);
    return light*mix(1.,late,side);
  }
`;

// Keep the furniture in one vertex-coloured draw per room. The floor has
// its own directional carpet weave and shadows generated from the layout.
function furnishing(uniforms) {
  return finish('Offices · after hours',room+`
    vec3 finishSurface(vec3 eye) {
      vec3 p=at;
      vec3 light=availableLight(p);
      // Subpixel cords and cable edges can extrapolate a normal from
      // the centre outside an MSAA sample. Re-normalize before Fresnel.
      vec3 n=norm*inversesqrt(max(.0001,dot(norm,norm)));
      light*=.73+.25*n.y+.165*n.x-.084*n.z;
      float trim=mix(1.,.56,smoothstep(2.0,2.15,p.y));
      trim*=.69+.31*smoothstep(.0,.171,p.y);
      float fleck=.943+.111*noiseAt(vec2(p.x+p.z,p.y)*159.);
      float edge=pow(max(0.,1.-abs(dot(eye,n))),3.);
      vec3 d=reflect(-eye,n);
      vec3 value=swatch*light*trim*fleck;
      value+=light*(.014+.057*edge)*smoothstep(-.3,.5,d.y);
      return value;
    }
  `,uniforms,{vertexColors:true});
}

function flooring(p,[x0,x1,z0,z1],uniforms,shadows) {
  const occlusion=shadows.map(([x,z,w,d,amount,spread])=>
    'shade*=(1.-'+amount+'*bell(max(.0,rect(p-vec2('+x+','+z+'),vec2('+w/2+','+d/2+')))/'+spread+'));'
  ).join('\n');
  const carpet=finish('Charcoal carpet tile',room+`
    vec3 finishSurface(vec3 eye) {
      vec2 p=at.xz;
      float shade=1.;
      ${occlusion}
      vec2 tile=fract(p*2.);
      float seam=rect(tile-.5,vec2(.498));
      float yarn=noiseAt(p*511.);
      float weave=sin(2670.*p.x)*cos(1762.*p.y);
      float thread=smoothstep(.81,.999,yarn);
      float m=.31+.06*rnd(floor(p*2.))+.17*(yarn-.5);
      m+=.37*thread+.021*weave-.078*bell(seam*229.);
      float wall=min(abs(p.y-${b}),abs(p.x-(${l})));
      vec3 bounce=availableLight(at)*shade*(.72+.28*smoothstep(.0,.3,wall));
      vec3 floorCol=linearize(vec3(.888,.898,1.)*m)*bounce;
      // A small patch of glossy clear vinyl at reception.
      vec2 mat=p-vec2(-5.44,1.71);
      float protector=edgeAA(rect(mat,vec2(.704,.716)));
      vec2 location=p-eye.xz*(${h}/max(.01,eye.y));
      location+=.036*pairAt(p*61.)+.067*pairAt(p*11.);
      float fixture=bell((location.x+11.91)*1.47)*bell((location.y-1.72)*5.92);
      fixture*=.82+.793*cos(location.y*29.14);
      float seamLine=bell((rect(mat,vec2(.694,.705)))*365.);
      floorCol+=vec3(.121,.139,.159)*shade*protector*(.121+fixture);
      floorCol+=vec3(.005)*seamLine;
      return floorCol;
    }
  `,uniforms);
  p.plane(carpet,x1-x0,z1-z0,(x0+x1)/2,-.003,(z0+z1)/2,-half);
}

function cable(p,m,coords,radius=.003) {
  const curve=new THREE.CatmullRomCurve3(coords.map(v=>new THREE.Vector3(...v)));
  p.add(new THREE.TubeGeometry(curve,12,radius,5),m,0,0,0);
}

function counter(p) {
  // The visible corner under the paper is a cream divider with an
  // angled face. Its feet can be triangulated through the glass in f1–2.
  const x=D.counterX,z=D.counterZ,w=D.counterFront;
  const a=D.counterAngle;
  const x1=x+w*Math.sin(a),z1=z-w*Math.cos(a);
  const cx=(x+x1)/2,cz=(z+z1)/2;
  for(const [y,height,offset,c] of [[.031,.062,-.021,0x343339],[.479,.846,0,0xccc9c1],[.907,.031,.017,0x635144]]){
    p.box(c,.019,height,w,cx+offset,y,cz,0,-a);
    p.box(c,.019,height,b-z-.022,x+offset,y,(b+z-.022)*.5);
    p.box(c,.852,height,.02,x1-.424,y,z1-offset);
  }
  p.box(0x9c7961,.697,.025,.582,x-.651,.72,2.36);
  p.box(0x58483d,.89,.037,.121,x1-.422,.922,z1+.019);
  p.box(0x8f7161,.14,.037,w+.068,cx-.029,.922,cz+.022,0,-a);
  p.box(0x634f44,.134,.037,b-z+.051,x-.02,.922,(b+z)*.5-.029);
  for(let i=0;i<3;i++) {
    p.box(0x9b9790,.436,.023,.286,x1-.37,.956+.024*i,z1+.143,0,i*.018);
  }
  p.box(0xc9c1ad,.29,.008,.207,x1-.349,1.024,z1+.152,0,-.117);
}

function drawers(p,x,z,w,d,rows) {
  p.box(0x524e4b,w,.084,d-.052,x,.042,z);
  const height=(.684-.084)/rows;
  p.box(0x696564,w,.6,d,x,.384,z);
  for(let i=0;i<rows;i++){
    const y=.084+height*(i+.5);
    p.box(0xbaaea0,w-.015,height-.008,.02,x,y,z-d*.5);
    p.box(0x453f38,.093,.02,.011,x,y+height*.23,z-d*.5-.012);
    p.box(0x9c9488,.111,.013,.016,x,y+height*.23+.008,z-d*.5-.019);
  }
}

function files(p,rand,x,y,z,count) {
  const colours=[0x4c706a,0x8c5f3e,0x666260,0x3d4753,0x72454a,0x3f607c];
  const sets=rand()>.52;
  for(let j=0;j<count;j++) {
    const w=.039+rand()*.029,height=.267+rand()*.061;
    p.box(colours[sets?2:Math.floor(rand()*6)],w-.003,height,.237,x+w/2,y+height/2,z);
    p.box(0xccc8b7,w-.011,.073,.002,x+w/2,y+height*.68,z-.119);
    p.box(0x403937,w*.38,.006,.002,x+w/2,y+height*.71,z-.121);
    p.add(new THREE.CylinderGeometry(.009,.009,.003,8),0x373336,x+w/2,y+.041,z-.12,half);
    x+=w;
  }
}

function shelving(p,rand,x,z,n) {
  for(let i=0;i<n;i++){
    const u=x+i*.905;
    drawers(p,u,z,.894,.426,2);
    p.box(0x938674,.888,.994,.018,u,1.175,z+.189);
    for(const s of [-1,1])p.box(0xb5aa98,.021,1.226,.393,u+s*.429,1.291,z);
    for(let j=0;j<4;j++) {
      const y=.697+j*.396;
      p.box(0xab9f8f,.898,.021,.422,u,y,z);
      if(j<3) {
        files(p,rand,u-.391,y+.011,z-.044,Math.floor(rand()*7)+4);
        if(rand()>.42) {
          const cartons=Math.floor(rand()*2)+1;
          for(let k=0;k<cartons;k++){
            p.box(k?0x896f54:0xab8971,.214,.15,.269,u+.284,y+.086+k*.15,z);
            p.box(0x473626,.045,.023,.003,u+.284,y+.113+k*.15,z-.135);
            p.box(0xc9b591,.228,.027,.282,u+.284,y+.148+k*.15,z);
          }
        }
      }
    }
  }
}

function chair(p,x,z,a,tone) {
  const add=(g,c,dx,y,dz,rx=0)=>p.add(g,c,x+dx*Math.cos(a)+dz*Math.sin(a),y,z+dz*Math.cos(a)-dx*Math.sin(a),rx,a);
  const pad=(w,h,d)=>new RoundedBoxGeometry(w,h,d,1,.031);
  for(let i=0;i<5;i++) {
    const t=a+i*Math.PI*.4;
    p.box(0x171b1f,.046,.044,.314,x+.137*Math.sin(t),.088,z+.137*Math.cos(t),.113,t);
    p.add(new THREE.CylinderGeometry(.032,.032,.042,8),0x15161a,x+.277*Math.sin(t),.029,z+.277*Math.cos(t),0,0,half);
  }
  p.rod(0x343133,.042,.257,x,.207,z);
  p.rod(0x9d9692,.025,.16,x,.357,z);
  add(pad(.418,.077,.412),0x15171a,0,.403,0);
  add(pad(.469,.097,.467),tone,0,.467,0);
  add(pad(.471,.44,.076),tone,0,.76,-.232,-.135);
  add(pad(.449,.422,.059),0x202327,0,.755,-.253,-.135);
  add(new THREE.BoxGeometry(.095,.254,.042),0x353537,0,.504,-.242);
  for(const sign of [-1,1]){
    add(new THREE.BoxGeometry(.028,.215,.061),0x1b191b,sign*.243,.528,-.053);
    add(pad(.047,.047,.282),0x2b2d30,sign*.243,.649,-.031);
  }
}

function desktop(p,lights,x,z,screen) {
  p.box(0x2c2c31,.243,.015,.151,x,.748,z);
  p.box(0x272831,.056,.285,.041,x,.89,z+.006);
  p.box(0x222125,.536,.325,.057,x,1.053,z);
  p.box(0x13141a,.522,.307,.008,x,1.055,z-.029);
  if(screen)p.box(screen,.513,.294,.004,x,1.055,z-.036);
  lights.box(screen?0x92bbbb:0xd36c28,.005,.003,.004,x+.235,.899,z-.032);
  p.box(0x27272a,.395,.023,.134,x+.022,.757,z-.272,.078,-.037);
  for(let j=0;j<6;j++)p.box(0x535354,.372,.008,.015,x+.023,.773-j*.001,z-.221-.017*j,0,-.037);
  p.add(new THREE.SphereGeometry(1,10,6).scale(.033,.029,.051),0x484648,x+.338,.746,z-.286);
  cable(p,0x222229,[[x+.338,.75,z-.275],[x+.289,.75,z-.094],[x+.085,.752,z+.103],[x,.746,z+.122],[x-.06,.147,z+.129]]);
}

function leaf(p,stem,length,width,angle,drop,start,c) {
  // Elliptical dracaena leaves bend about the midrib on their way down.
  const g=new THREE.PlaneGeometry(1,1,2,6),v=g.attributes.position;
  for(let i=0;i<v.count;i++){
    const t=g.attributes.uv.getY(i),s=(g.attributes.uv.getX(i)-.5)*2;
    v.setXYZ(i,width*s*(.03+Math.sin(Math.PI*t)**.62),
      length*t*(start-t*drop)-width*.31*Math.abs(s),length*t);
  }
  g.computeVertexNormals();
  p.add(g,c,...stem,0,angle);
}
function plant(p,rand,x,z) {
  p.add(new THREE.CylinderGeometry(.165,.111,.297,16),0x886b55,x,.155,z);
  p.add(new THREE.CylinderGeometry(.186,.177,.036,16),0xa68366,x,.293,z);
  p.rod(0x312b27,.152,.009,x,.312,z);
  for(let i=0;i<3;i++) {
    const u=x+.085*Math.cos(i*2.1),v=z+.082*Math.sin(i*2.1),height=.46+i*.257;
    p.add(new THREE.CylinderGeometry(.012,.017,height,9),0x78634b,u,.312+.5*height,v);
    for(let j=0;j<24;j++) {
      const t=j/24;
      leaf(p,[u,.312+height-t*.23,v],.156+rand()*.156,.028+rand()*.028,j*2.4+i,
         .6+.57*rand(),2.14-2.15*t,[0x4e682e,0x758042,0x336540,0x79884a][j%4]);
    }
  }
}


function cityWindow(p,x,y,z,w,H,angle,rand) {
  const glass=finish('Dark windows beyond blinds',`
    vec3 finishSurface(vec3 eye) {
      vec2 pos=st+eye.xy*.17;
      vec2 rooms=pos*vec2(12.,6.);
      float group=rnd(floor(rooms));
      vec2 uv=fract(rooms)-.5;
      float lit=fade(length(uv*vec2(1.82,3.)));
      float light=lit*smoothstep(.704,.987,group);
      vec3 night=vec3(.006,.009,.016)+vec3(.018,.025,.046)*st.y;
      night+=vec3(.029,.064,.096)*bell((st.y-.48)*3.8);
      return mix(.178,1.,step(-4.,at.x))*(night+light*mix(vec3(.94,.47,.18),vec3(.27,.48,.67),rnd(floor(rooms)*3.5)));
    }
  `);
  function at(u,v=0,d=.08){return [x+u*Math.cos(angle)+d*Math.sin(angle),y+v,z-u*Math.sin(angle)+d*Math.cos(angle)]}
  p.plane(glass,w,H,...at(0,0,.025),0,angle);
  const count=Math.round(w/1.14);
  for(let j=0;j<count;j++) {
    const u=w*((j+.5)/count-.5),width=w/count;
    p.box(0x444348,.046,H,.086,...at(u-width*.5),0,angle);
    const rows=rand()>.27?31:14;
    for(let k=0;k<rows;k++){
      p.box(0x9d9da1,width-.028,.006,.046,...at(u,H*.5-.045-k*.037,.123),.456+Math.sin(k*2.5)*.02,angle);
    }
    for(const side of [-1,1])p.rod(0xaba493,.002,1.184,...at(u+.391*side,-.039,.133));
  }
  for(const py of [-H/2,H/2])p.box(0x7f807b,w,.062,.157,...at(0,py),0,angle);
}

function taskLight(p,lights,x,z) {
  p.rod(0x493c37,.104,.012,x,.747,z);
  p.rod(0xb49c77,.009,.293,x,.897,z);
  p.rod(0x48332b,.018,.038,x,1.035,z,half);
  p.rod(0xada289,.009,.37,x+.132,1.161,z,0,0,-.818);
  p.add(new THREE.CylinderGeometry(.055,.145,.134,18),0x816358,x+.278,1.238,z,0,0,.174);
  lights.add(new THREE.CylinderGeometry(.129,.129,.012,18),0xffdda4,x+.291,1.175,z,0,0,.174);
  p.add(new THREE.CylinderGeometry(.039,.032,.091,14),0xaf9074,x+.43,.79,z-.263);
  p.rod(0x37271c,.037,.004,x+.43,.836,z-.263);
  p.add(new THREE.TorusGeometry(.028,.005,5,12),0xa88971,x+.472,.786,z-.263);
}

function workroom(p,lights,rand,shadows) {
  const width=r-l;
  p.box(0xb0a79a,width,h,.045,(r+l)*.5,h/2,north);
  p.box(0x9d998b,width,.05,north-b,(r+l)*.5,h+.026,(north+b)*.5);
  for(const edge of [l,r]){
    p.box(0x90857a,.055,h,north-b,edge,h/2,(north+b)*.5);
    p.box(0x433b37,.089,.071,north-b,edge,.036,(north+b)*.5);
  }
  cityWindow(p,.312,1.399,north-.097,4.36,1.212,Math.PI,rand);
  const idle=finish('Standby display',`
    vec3 finishSurface(vec3 eye) {
      float arc=bell((length(st-vec2(.44,-.71))-1.274)*8.32);
      vec3 panel=vec3(.023,.072,.143)*(.48+.53*st.y);
      panel+=vec3(.039,.096,.146)*arc;
      panel+=.16*edgeAA(length(st-.5)-.012);
      return panel*(.4+.6*abs(eye.z));
    }
  `);
  // Low divider, two desks at each side of the lamp. A second bank sits
  // directly under the blinds and is visible from the corridor.
  const row=(x,z,n,w,d,near)=>{
    const length=n*w;
    p.box(0xc3b7a8,length,.036,d,x+length/2,.721,z);
    p.box(0x4f5663,length,.543,.059,x+length/2,.972,z+d/2);
    p.box(0xa19481,length,.029,.065,x+length/2,1.245,z+d/2);
    p.box(0x7a736b,length,.415,.035,x+length/2,.49,z+d/2-.017);
    shadows.push([x+length/2,z,length,d,.74,.352]);
    for(let j=0;j<=n;j++){
      p.box(0x89837b,.044,.712,d*.92,x+j*w,.355,z);
      p.box(0xa6a194,.068,.043,d*.984,x+j*w,.023,z);
      if(j===n)break;
      const cx=x+(j+.5)*w;
      const az=z+.074;
      const xx=cx+(rand()-.5)*.13;
      const off=near&&j===0?-.203:0;
      desktop(p,lights,cx+off,az,j===2&&near?idle:null);
      chair(p,xx+off,z-.596-rand()*.237,rand()*.54-.195,j%2?0x324047:0x3e3744);
      shadows.push([xx+off,z-.73,.486,.361,.81,.115]);
      if(j%2===1)drawers(p,cx+w*.5-.258,z,.392,.488,3);
      if(j>1||!near)files(p,rand,cx-w*.5+.046,.739,z+.11,3);
      if(j===0&&!near)continue;
      for(let i=0;i<5;i++){
        const u=cx+w*.29,y=.745+i*.008;
        p.box(i===0||i===3?0x8d684c:0xc1b6a1,.228,.008,.192,u,y,z+.055,0,.05-rand()*.088);
      }
      for(let i=0;i<3;i++){
        p.box([0xba9046,0xc3ad81,0x8c9e68][i],.072,.072,.001,cx+w*.35-i*.095,1.134-rand()*.15,z+d/2-.034,0,0,rand()*.18-.09);
      }
    }
  };
  row(-3.931,7.172,4,1.419,.684,false);
  row(-3.419,5.113,4,1.343,.684,true);
  taskLight(p,lights,-2.028,5.241);
  plant(p,rand,2.142,3.707);
  shadows.push([2.142,3.707,.322,.317,.8,.244]);
  shelving(p,rand,-3.708,north-.259,2);
  p.box(0x948576,1.959,.055,.469,-.453,.902,3.262);
  p.box(0x4e4741,1.87,.884,.388,-.453,.442,3.292);
  for(let j=0;j<3;j++){
    const x=-1.07+j*.608;
    p.box(0xab9178,.601,.767,.024,x,.473,3.096);
    p.box(0x373329,.079,.018,.017,x,.762,3.083);
  }
  files(p,rand,-1.268,.932,3.273,5);
  p.add(new THREE.CylinderGeometry(.085,.093,.168,16),0xa9896d,.238,1.015,3.216);
  p.rod(0x51382c,.083,.011,.238,1.101,3.216);
  for(let i=0;i<11;i++)leaf(p,[.238,1.103,3.216],.088+rand()*.092,.037,i*1.73,1.13,rand()*2.1+.88,i%2?0x577142:0x679051);
  shadows.push([-.453,3.262,1.922,.416,.749,.176]);
}

function reception(p,lights,rand,shadows) {
  const w=l-west,cx=(west+l)*.5;
  p.box(0x8c8378,.075,h,b,west,h/2,b*.5);
  for(const z of [0,b]) {
    p.box(0x8c847a,w,h,.052,cx,h/2,z);
    p.box(0x4d433e,w,.054,.095,cx,.027,z);
  }
  cityWindow(p,west+.06,1.419,b*.5,2.368,1.228,half,rand);
  p.box(0xb4afa4,w,.072,b,cx,h+.035,b/2);
  p.box(0x302b2c,.58,.013,.58,west+.446,h-.007,1.711);
  lights.box(0x928a76,.53,.017,.53,west+.446,h-.017,1.711);
  for(let i=0;i<7;i++)p.box(0x433b3a,.017,.019,.522,west+.233+i*.071,h-.019,1.711);
  counter(p);
  shadows.push([-6.77,2.36,.823,.714,.85,.167]);
  chair(p,-7.397,2.378,1.596,0x32323c);
  shadows.push([-7.397,2.378,.471,.428,.75,.124]);
  p.box(0x393636,.023,.335,.507,-6.862,.983,2.317);
  p.box(0x93928f,.051,.191,.068,-6.808,.835,2.313);
  p.box(0x333333,.156,.02,.227,-6.808,.737,2.313);
  lights.box(0xc2561c,.002,.004,.004,-6.849,.835,2.133);
  cable(p,0x262125,[[-6.849,.839,2.298],[-6.732,.708,2.369],[-6.971,.266,2.471],[-7.039,.119,2.676]]);
  shelving(p,rand,-10.701,2.419,3);
  p.box(0xc4baaa,2.711,.044,.536,-8.717,.713,.33);
  for(const x of [-9.763,-8.48,-7.644]) {
    drawers(p,x,.323,.477,.486,3);
    files(p,rand,x-.215,.743,.326,6);
  }
  plant(p,rand,-5.848,.392);
  shadows.push([-5.848,.392,.311,.321,.867,.158]);
}

export function suites(parent) {
  const rand=random(6471),uniforms={late:{value:1}};
  const finish=furnishing(uniforms);
  finish.side=THREE.DoubleSide;
  const westRoom=group(parent),office=group(parent);
  for(const [space,dress,edges] of [
    [westRoom,reception,[west,l,0,b]],
    [office,workroom,[l,r,b,north]]
  ]) {
    const p=builder(space),lights=builder(space),shadows=[];
    dress(p,lights,rand,shadows);
    flooring(p,edges,uniforms,shadows);
    for(const mesh of p.flush())if(mesh.material.vertexColors)mesh.material=finish;
    lights.flush();
  }
  return f=>{
    westRoom.visible=office.visible=f>0;
    uniforms.late.value=f===10?1:.88+.67*Math.cos(f*1.76);
  };
}
