import * as T from 'three';
import { car } from '../night/traffic.js';
import { scooterModel } from '../night/scooters.js';
import { Batch } from '../night/batch.js';
import { finish, reflectionCode } from '../finish.js';
import { builder, group, print, canvasMap } from '../parts.js';
import { layout } from './bays.js';
import { D, floorLabel, garage } from '../dimensions.js';
import { tenant } from '../tenants.js';

const {width,depth,columnPitch:grid,firstColumn:offset,columnZ}=garage;
const half=Math.PI/2, back=D.hallBack+depth;
const lighting=`
  uniform vec3 accent;
  const float grid=${grid};
  const float offset=${offset};
  float block(float d,float span) {return mod(d+.5*span,span)-.5*span;}
  vec2 lamp(vec2 p) {
    return vec2(block(p.x-offset-.5*grid,grid),block(p.y-4.557,5.51));
  }
  float pool(vec3 p){
    vec2 d=lamp(p.xz);
    float a=exp(-dot(d*d,vec2(.32,.45)));
    float b=exp(-dot(d*d,vec2(1.24,2.71)))*smoothstep(1.7,2.5,p.y);
    float far=1.-.56*smoothstep(.0,10.,abs(p.z-6.));
    return (.39+a*.92+1.39*b)*far*(1.-.32*smoothstep(8.,15.,abs(p.x)));
  }
  vec3 sky(vec3 p,vec3 v,float gloss) {
    vec2 q=p.xz+v.xz*(2.319-p.y)/max(.019,v.y);
    vec2 d=lamp(q);
    float edge=smoothstep(.03,.2,v.y);
    float strip=1.-smoothstep(.012,.247*gloss,abs(d.y));
    float reflected=strip*edge*(1.-smoothstep(.5,.59+.34*gloss,abs(d.x)));
    vec2 wall=p.zy+(p.x+3.27)*v.zy*sign(-v.x)/max(.01,abs(v.x));
    float band=smoothstep(.21,.44,wall.y)*(1.-smoothstep(1.1,1.52,wall.y));
    vec3 env=mix(vec3(.073,.081,.077),accent*.29,band);
    env+=vec3(.16,.21,.24)*smoothstep(.05,.48,v.y)*edge;
    return env*(.58+.42*abs(v.y))+vec3(.88,1.,1.024)*reflected*3.3;
  }
`;
// Parked engines and lamps are always off. Decode the same alloy, glazing,
// lamp and painted panels as the traffic, lit by the low ceiling here.
function parkedMaterial(shared) {
  return finish('Parked vehicles · overhead tubes',lighting+`
    varying vec3 paint;
    vec3 finishSurface(vec3 eye) {
      bool red=swatch.r<0.,green=swatch.g<0.,blue=swatch.b<0.;
      vec3 diff=swatch;
      float gloss=.014;
      if(red&&green&&blue) {diff=vec3(.26,.275,.29);gloss=.21;}
      else if(red&&green) {diff=vec3(.48,.49,.52);gloss=.19;}
      else if(red&&blue) {diff=vec3(.42,.005,.003);gloss=.083;}
      else if(green&&blue) {diff=vec3(.54,.116,.009);gloss=.094;}
      else if(red) {diff=paint;gloss=.047;}
      else if(green) {diff=vec3(.211,.236,.245);gloss=.32;}
      else if(blue) {diff=vec3(.009,.017,.018);gloss=.14;}
      vec3 n=normalize(norm);
      vec3 r=reflect(-eye,n);
      float v=1.-clamp(dot(n,eye),.0,1.);
      vec3 rim=sky(at,r,1.)*(gloss+pow(v,4.)*min(.45,gloss*6.1));
      vec3 L=normalize(vec3(-lamp(at.xz).x,2.535-at.y,-lamp(at.xz).y));
      float bright=.215+.42*max(.0,dot(L,n))+.145*n.y+.043*n.z;
      float base=.23+.77*smoothstep(.0,.55,at.y);
      vec3 light=vec3(.726,.859,.811)*pool(at);
      return (diff*light*bright+rim)*base;
    }
  `,shared,{vertexColors:true,side:T.DoubleSide,vertexShader:`
    varying vec3 at,world,norm,swatch,paint;
    varying vec2 st;
    void main(){
      swatch=color; paint=instanceColor;
      at=(instanceMatrix*vec4(position,1.)).xyz;
      world=(modelMatrix*vec4(at,1.)).xyz;
      norm=normalize(mat3(modelMatrix*instanceMatrix)*normal);
      st=vec2(0.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }
  `});
}

function wheelStop(batch,x,z) {
  const {stopHeight:h,stopWidth:w,stopDepth:d}=garage;
  // Sloped face, rubber base and a pair of cast yellow inserts.
  const section=[[-d*.5,.001],[d*.5,.001],[d*.487,.044],[d*.246,h],[-d*.246,h],[-d*.487,.044]];
  const v=(u,i)=>[x+u,section[i][1],z+section[i][0]];
  for(const side of [-1,1]) {
    const u=w*.5*side;
    for(let i=1;i<5;i++)batch.triangle(0x232321,v(u,0),v(u,i),v(u,i+1));
    batch.cylinder(0x888781,x+side*.205,h,z,.011,.005,7);
  }
  for(const [lo,hi,tint] of [[-.275,-.171,0x242324],[-.171,-.047,0xf0a734],[-.047,.047,0x292825],
    [.047,.171,0xf0a734],[.171,.275,0x242324]]) {
    for(let i=1;i<5;i++)batch.quad(tint,v(lo,i),v(hi,i),v(hi,i+1),v(lo,i+1));
  }
}

function vehicleRow(parent,f,shade,material) {
  const cars=f===-2;
  const batch=new Batch(true);
  const assignments=new Map(),paint=[],numbers=[],stops=[];
  const line=0xb7b7a5;
  for(const {id,x,z,width:w,length:d,end,vehicle} of layout(f)) {
    const tail=z+end*garage.stopZ;
    batch.box(line,x-w/2,.001,z,cars?.065:.034,.002,d);
    batch.box(line,x,.001,z-end*(d*.5-.026),w,.002,.052);
    if(cars) {
      for(const s of [-1,1]) {
        const u=x+s*garage.stopX;
        wheelStop(batch,u,tail);
        stops.push([u,tail]);
      }
      numbers.push([id,x,z-end*(d*.5+.162),end<0]);
    }
    if(!vehicle)continue;
    const {x:u,z:v,yaw,colour,style}=vehicle;
    if(!assignments.has(style))assignments.set(style,[]);
    assignments.get(style).push([u,v,yaw,colour]);
    paint.push([u,v,cars?2.134:.748,cars?4.826:1.89,yaw-(cars?half:0)]);
  }
  for(const [key,list] of assignments) {
    if(!list.length)continue;
    const geometry=cars?car(key==='wagon'):scooterModel(key,false).geometry();
    const m=new T.InstancedMesh(geometry,material,list.length);
    for(const [i,[x,z,a,col]] of list.entries()){
      m.setMatrixAt(i,new T.Matrix4().makeRotationY(a).setPosition(x,0,z));
      m.setColorAt(i,new T.Color(col));
    }
    parent.add(m);
  }
  batch.mesh(parent,'Parking bays and wheel stops',shade);
  return canvasMap(2048,1024,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,2048,1024);
    c.scale(2048/width,1024/depth);c.translate(width*.5,-D.hallBack);
    c.fillStyle='#454545';
    for(const [v,x,z,reverse] of numbers){
      c.save();c.translate(x,z);c.scale(.01,.01);
      if(!reverse)c.rotate(Math.PI);
      c.font='bold 37px Arial';c.textAlign='center';c.fillText(String(v).padStart(2,'0'),0,4);
      c.restore();
    }
    c.fillStyle='#252525';
    for(const [x,z,w,d,yaw] of paint){
      c.save();c.translate(x,z);c.rotate(-yaw);c.scale(w,d);
      const shadow=c.createRadialGradient(0,0,.108,0,0,.627);
      shadow.addColorStop(0,'#121212');shadow.addColorStop(.61,'#303030');shadow.addColorStop(1,'#ffffff00');
      c.fillStyle=shadow;c.fillRect(-1,-1,2,2);
      c.fillStyle='#151515ef';c.beginPath();c.roundRect(-.35,-.388,.7,.776,.146);c.fill();
      c.fillStyle='#060606';
      for(const s of [-1,1])for(const t of [-1,1]){
        c.beginPath();
        c.ellipse(cars?s*.775/w:0,t*(cars?1.445/d:.322),.097,.05,0,0,2*Math.PI);
        c.fill();
      }
      c.restore();
    }
    c.fillStyle='#262626';
    for(const [x,z] of stops)c.fillRect(x-.303,z-.114,.606,.228);
    c.fillStyle='#4e4e4e';
    for(let i=-2;i<4;i++)for(const z of columnZ){
      const x=offset+i*grid;
      c.fillRect(x-.394,z-.394,.788,.788);
    }
  });
}

function enclose(b,tubes,masonry) {
  const start=D.hallBack, l=D.officeX, r=D.hallRight, edge=width*.5;
  b.box(masonry,0,1.338,back,width,2.68,.3,0,0,0,0);
  for(const s of [-1,1]){
    b.box(masonry,s*edge,1.338,back-depth/2,.3,2.68,depth,0,0,0,0);
    const wall=s<0?l:r;
    const span=edge-Math.abs(wall);
    b.box(masonry,wall+s*span*.5,1.338,start-.074,span,2.68,.148,0,0,0,0);
    b.box(0x3c413e,wall+s*span*.5,.092,start+.012,span,.184,.025);
  }
  b.box(masonry,(l+r)/2,2.41,start-.074,r-l,.534,.148,0,0,0,0);
  b.box(0x686962,(l+r)/2,2.148,start+.04,r-l+.1,.064,.097);
  // Low-level extraction at the far wall with sheet metal blades.
  const z=back-.2;
  for(const x of [-15,-7,0,7,15]) {
    b.box(0x222527,x,.608,z,2.755,.774,.126);
    for(let j=0;j<9;j++)b.box(0x858e8c,x,.276+j*.083,z-.057,2.716,.022,.124,0,-.314);
    for(const u of [x-1.374,x,x+1.374])b.box(0xb5b7ad,u,.608,z-.069,.041,.771,.127);
    for(const y of [.221,.995])b.box(0xb5b7ad,x,y,z-.069,2.788,.032,.127);
    b.box(0x535955,x,.061,z,2.909,.114,.191);
  }
  // Shutters on the exit and entry tunnels. One-way circulation links
  // the two aisles around the east end of the parking bays.
  const x=-edge+.208;
  for(const c of garage.aisles){
    b.box(0x292f31,x,1.185,c,.134,2.369,3.734);
    b.box(0x777f7c,x+.086,2.321,c,.355,.223,3.834);
    for(const s of [-1,1]){
      const u=c+s*1.824;
      b.box(0x7e8684,x+.083,1.125,u,.197,2.25,.123);
      b.cylinder(0x262929,x+.478,.39,u,.081,.78,8);
      for(const y of [.316,.617])b.cylinder(0xd09734,x+.478,y,u,.082,.152,8);
      b.box(0x252826,x+.126,1.461,u+s*.126,.124,.298,.157);
      tubes.box(c===garage.aisles[0]?0x119b4a:0xc52815,x+.193,1.511,u+s*.126,.015,.055,.092);
    }
    for(let i=0;i<26;i++)b.box(0xabb1a8,x+.077,.113+i*.082,c,.034,.082,3.548,0,0,-.327);
    b.box(0x515452,x+.092,.054,c,.098,.103,3.572);
    b.box(0x393b3f,x+1.091,2.127,c,.101,.246,1.987);
    for(const s of [-1,1])b.cylinder(0x505359,x+1.091,2.46,c+s*.719,.012,.49,6);
  }
  for(const z of garage.aisles)for(const s of [-1,1]){
    const x=s*garage.turn;
    b.box(0xb9c1bc,x,2.458,z,1.328,.081,.18);
    for(const t of [-1,1]){
      tubes.cylinder(0xffffff,x,2.391,z+t*.053,.017,1.21,7,0,half,0);
      b.cylinder(0x45484d,x+t*.589,2.569,z,.01,.232,6);
    }
  }
}

function gateSigns(p) {
  for(const [i,z] of garage.aisles.entries()){
    const sign=print(1024,128,(c,w,h)=>{
      c.fillStyle='#232e2c';c.fillRect(0,0,w,h);
      c.textAlign='center';c.font='bold 80px Microsoft JhengHei';
      c.fillStyle=i?'#ffaa8a':'#9be5b3';
      c.fillText(i?'車 道 入 口    禁 止 逆 向':'出 口    ↑    E X I T    ↑',512,93);
    });
    p.plane(sign,1.949,.24,-width*.5+1.354,2.128,z,0,half);
  }
  const sign=print(1024,128,(c,w,h)=>{
    c.fillStyle='#253333';c.fillRect(0,0,w,h);c.textAlign='center';
    c.fillStyle='#d9d5b9';c.font='bold 78px Microsoft JhengHei';
    c.fillText('電 梯 廳    /    L I F T S',512,91);
  });
  p.plane(sign,1.794,.224,D.parkDoor,2.379,D.hallBack+.006);
}function fittings(parent,shared) {
  const shade=finish('Painted masonry and service ducts',lighting+`
    vec3 finishSurface(vec3 eye) {
      vec3 n=normalize(norm);
      float stripe=step(.609,at.y)*step(at.y,1.86);
      float column=step(.73,swatch.b)*step(.59,swatch.r);
      vec2 xy=vec2(at.x+at.z,at.y);
      float grain=.26*noiseAt(xy*31.)+.52*noiseAt(xy*117.)+.22*noiseAt(xy*3.1);
      float patina=.74+grain*.33-.16*exp(-max(.0,at.y-.14)*14.);
      float dirt=smoothstep(.78,.96,noiseAt(xy*58.)+.04*grain)*.21;
      vec3 color=mix(swatch,accent,column*stripe);
      if(column>.5) {
        float lines=edgeAA(abs(at.y-.521)-.029)+edgeAA(abs(at.y-1.936)-.018);
        color=mix(color,accent,lines);
        color*=patina-dirt;
      }
      vec2 d=lamp(at.xz);
      vec3 l=normalize(vec3(-d.x,2.318-at.y,-d.y));
      float side=.408+.48*max(0.,dot(l,n))+.096*n.y-.059*n.x;
      float zone=pool(at);
      float highlight=.043*pow(max(.0,dot(reflect(-eye,n),l)),17.);
      float edge=.48+.52*smoothstep(.0,.44,at.y);
      if(at.y<.011)edge=.751;
      vec3 c=(color*side+highlight)*vec3(.774,.951,.917)*zone*edge;
      return c+vec3(.004,.006,.006)*smoothstep(8.,17.,at.z);
    }
  `,shared,{vertexColors:true,side:T.DoubleSide});
  const p=builder(parent), b=new Batch(true), tubes=new Batch();
  // Concrete columns line up at every second car stall. The band and the
  // large floor number are repeated on the reverse, for arriving drivers.
  const masonry=0xf2f5f6;
  b.box(0x818581,0,2.729,back-depth/2,width,.1,depth);
  enclose(b,tubes,masonry);
  gateSigns(p);
  for(let i=-2;i<=3;i++){
    const x=grid*i+offset;
    b.box(0xbbc0bd,x,2.491,back-depth*.5,.6,.382,depth);
    for(const z of columnZ){
      b.box(masonry,x,1.186,z,.6,2.37,.6,0,0,0,0);
      b.box(0x414441,x,.08,z,.628,.16,.628);
      for(const s of [-1,1])for(const t of [-1,1]){
        const u=x+s*.27, v=z+t*.276;
        b.box(0x151419,u,.565,v,.104,.993,.086);
        for(let j=0;j<5;j++){
          b.box(0xffcc43,u,.192+j*.181,v,.111,.084,.094);
        }
      }
    }
    if(i===3)continue;
    const col=x+.5*grid;
    for(let k=0;k<4;k++){
      const z=4.557+5.51*k;
      b.box(0xbfc3ba,col,2.386,z,1.293,.064,.188);
      b.box(0x686a69,col,2.351,z,1.26,.015,.153);
      for(const s of [-1,1]){
        b.cylinder(0x6e6b61,col+s*.489,2.525,z,.009,.269,6);
        b.box(0x969086,col+s*.614,2.336,z,.046,.043,.158);
        tubes.cylinder(0xffffff,col,2.328,z+s*.043,.016,1.185,8,0,half,0);
      }
    }
    // Exposed galvanised duct, hanger bars and cable tray.
    const tx=col-1.426;
    b.box(0x757672,tx,2.516,back-depth*.5,.556,.233,depth);
    for(let i=0;i<14;i++){
      const z=3.421+1.42*i;
      b.box(0xb1ae9f,tx,2.515,z,.57,.254,.027);
      b.box(0x353433,tx,2.386,z,.635,.028,.048);
      for(const s of [-1,1])b.cylinder(0x444647,tx+s*.302,2.537,z,.01,.29,6);
    }
  }
  for(const z of columnZ){
    b.box(0xa7b2ad,0,2.491,z,width,.401,.508);
    for(const i of [0,1,2]){
      const y=2.176+i*.038,u=z-1.226+i*.168;
      b.cylinder(i===2?0x626260:0x8d261d,0,y,u,.057-i*.013,width,12,0,half);
      for(let j=-6;j<7;j++)b.cylinder(0x474e51,j*2.368,y,u,.064-i*.013,.045,8,0,half);
    }
    for(let j=-6;j<7;j++){
      const x=j*2.368;
      b.box(0x605852,x,2.102,z-1.08,.053,.032,.645);
      for(const s of [-1,1])b.cylinder(0x878a84,x,2.39,z-1.08+s*.294,.01,.576,6);
    }
  }
  b.mesh(parent,'Parking structure',shade);
  const m=tubes.mesh(parent,'Sealed fluorescent strips',new T.MeshBasicMaterial({vertexColors:true,color:new T.Color(3.4,4.6,4.38)}));
  m.renderOrder=1;
  // The arrow and interrupted line share the deck for both traffic patterns.
  const arrow=print(512,192,(c,w,h)=>{
    c.fillStyle='#d7c596';c.beginPath();c.moveTo(0,96);
    for(const [x,y] of [[173,0],[142,68],[512,68],[512,124],[142,124],[173,192]])c.lineTo(x,y);
    c.closePath();c.fill();
  },{alphaTest:.4});
  for(let i=-2;i<=2;i++){
    p.plane(arrow,2.152,.807,i*grid-.366,.0018,garage.aisles[0],-half);
    p.plane(arrow,2.152,.807,i*grid-.366,.0018,garage.aisles[1],-half,Math.PI);
  }
  for(const z of [7.36,12.17,16.98])p.plane(arrow,2.152,.807,garage.turn,.0018,z,-half,-half);
  for(const x of [-1.12,.144])for(let i=-5;i<=5;i++)p.box(0xa69770,.508,.002,.042,x+2.78*i,.001,3.35);
  p.flush();
  return shade;
}

function wayfinding(parent,f) {
  const p=builder(parent), {name,en,accent}=tenant(f);
  const letter=print(256,512,(c,w,h)=>{
    c.fillStyle='#c9d6c6'; c.textAlign='center';
    c.font='bold 204px Arial';c.fillText(floorLabel(f),w/2,204);
    c.fillRect(14,255,228,7);
    c.font='bold 63px Microsoft JhengHei';c.fillText(f===-1?'機 車':'汽 車',w/2,362);
    c.font='bold 25px Arial';c.fillText(en,w/2,415);
  },{alphaTest:.45});
  for(let i=-2;i<4;i++)for(const z of columnZ){
    const x=offset+i*grid;
    p.plane(letter,.468,.936,x,1.317,z-.301,0,Math.PI);
    p.plane(letter,.468,.936,x,1.317,z+.301,0,0);
    for(const s of [-1,1])p.plane(letter,.468,.936,x+s*.301,1.317,z,0,s*half);
  }
  const sign=print(1280,192,(c,w,h)=>{
    c.fillStyle='#20272a';c.fillRect(0,0,w,h);
    c.fillStyle=accent;c.fillRect(0,0,297,h);
    c.fillStyle='#e4ecda';c.font='bold 130px Arial';c.fillText(floorLabel(f),61,148);
    c.font='bold 84px Microsoft JhengHei';c.fillText(name,340,101);
    c.font='bold 33px Arial';c.fillText(en,343,154);
    c.fillStyle='#d1a24c';c.fillRect(844,10,3,172);
    c.font='bold 82px Microsoft JhengHei';c.fillStyle='#e6d9ae';c.fillText('出口 →',899,108);
    c.font='bold 30px Arial';c.fillText('E X I T',916,153);
  });
  for(const x of [-6,1.71,8.66]){
    for(const s of [-1,1])p.rod(0x444644,.008,.337,x+s*.792,2.525,6.658);
    p.box(0x252a2c,2.31,.347,.089,x,2.208,6.658);
    p.plane(sign,2.283,.3425,x,2.208,6.611,0,Math.PI);
  }
  p.flush();
}

export function parking(parent,ctx,shared) {
  const shade=fittings(parent,shared);
  const parked=parkedMaterial(shared);
  const deck=finish('Epoxy screed · car park',lighting+reflectionCode+`
    uniform sampler2D marks;
    vec3 finishSurface(vec3 eye){
      vec2 p=at.xz;
      vec2 uv=vec2(at.x+${(width*.5).toFixed(3)},at.z-${D.hallBack})/vec2(${width.toFixed(3)},${depth});
      float contact=texture2D(marks,vec2(uv.x,1.-uv.y)).r;
      float middle=textureLod(marks,vec2(uv.x,1.-uv.y),3.).r;
      float ao=.58*contact+.42*middle;
      float grit=noiseAt(p*156.);
      float rough=.26*noiseAt(p*35.)+.31*grit+.34*softNoise(p*1.91)+.09*noiseAt(p*7.);
      float lane=min(abs(p.y-${garage.aisles[0]}),abs(p.y-${garage.aisles[1]}));
      vec2 tire=vec2(p.x,lane+.097*sin(.687*p.x+1.819)+.032*sin(.923*p.x));
      vec2 curve=abs(p-vec2(${garage.turn-3.1},${(garage.aisles[0]+garage.aisles[1])*.5}));
      curve.y-=${(garage.aisles[1]-garage.aisles[0])*.5-3.1};
      float track=abs(length(max(curve,vec2(0.)))+min(0.,max(curve.x,curve.y))-3.1);
      float stripe=bell((tire.y-.812)*4.32);
      float rut=stripe*(.61*noiseAt(tire*vec2(2.4,92.))+.21)+.19*bell((track-.78)*5.2);
      float grime=pow(noiseAt(p*.86),4.)*noiseAt(p*18.);
      float edge=min(min(at.z-${D.hallBack},${back}-.15-at.z),${width*.5}-.15-abs(at.x));
      ao*=.44+.56*smoothstep(-.18,.38,edge);
      vec2 joints=abs(vec2(block(p.x-offset,grid*.5),block(p.y-4.0,2.728)));
      float line=.24*edgeAA(min(joints.x,joints.y)-.0041);
      float shade=pool(at)*(.814+.29*rough-.49*rut-.53*grime-line);
      vec3 base=mix(vec3(.103,.116,.114),accent*.35,.28);
      vec2 ripple=pairAt(p*42.)*.009+pairAt(p*4.)*.014;
      vec3 spec=projected(ripple,2.37+rough*1.49);
      vec3 strip=sky(at,reflect(-eye,vec3(0.,1.,0.)),2.8);
      float fresnel=pow(1.-abs(eye.y),4.);
      return ao*(base*shade+spec*(.073+.165*fresnel)+strip*.036)+.001;
    }
  `,{...shared,...ctx.floor,marks:{value:null}});
  const p=builder(parent);
  p.plane(deck,width,depth,0,0,back-depth/2,-half);
  for(const m of p.flush())m.userData.floor=true;
  const variants=new Map();
  return f=>{
    if(!variants.has(f)){
      const g=group(parent);
      const marks=vehicleRow(g,f,shade,parked);
      wayfinding(g,f);
      variants.set(f,{g,marks});
    }
    for(const [key,v] of variants)v.g.visible=key===f;
    deck.uniforms.marks.value=variants.get(f).marks;
  };
}
