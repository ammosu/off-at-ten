import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { basement } from './basement/index.js';
import { thresholds } from './thresholds.js';
import { landingProps } from './landing-props.js';
import { passage } from './passage.js';
import { suites } from './suites.js';
import { offices } from './offices.js';
import { floorUse } from './tenants.js';
import { D, floorY, floorLabel } from './dimensions.js';
import { builder, group, print } from './parts.js';
import { paving } from './paving.js';
import { overhead, steelFinish,roomLight } from './upstairs-light.js';
import { finish } from './finish.js';

const half=Math.PI/2;
const {hallH:h,hallBack:b,hallRight:r}=D;

function corridor(parent) {
  const p=builder(parent);
  const rename=passage(parent);
  const inset=1-D.reelZ;
  const painted=finish('Enamelled returns',roomLight+`
    uniform vec3 wallTint;
    vec3 finishSurface(vec3 eye) {
      float ceilingAO=.735+.26*smoothstep(0.,.35,ceiling-at.y);
      float baseAO=.77+.23*smoothstep(0.,.19,at.y);
      float light=.768+.21*bell((at.z-1.67)*.92);
      vec2 uv=vec2(at.x+at.z,at.y);
      float grime=noiseAt(uv*213.)*.06+.044*noiseAt(uv*14.)+.04*noiseAt(uv*2.8);
      float mark=.047*noiseAt(uv*7.)+.13*smoothstep(.73,.81,grime*6.)*bell(at.y*8.);
      float jamb=1.-.18*bell((at.z+.11)*23.);
      float end=1.-.36*bell((at.z+3.)*6.);
      vec2 p=at.zy;
      float cabinet=rect(p-vec2(${1-inset},.897),vec2(.417,.689));
      float floorSign=rect(p-vec2(2.032,1.413),vec2(.216,.278));
      float falloff=min(cabinet,floorSign);
      float shadow=.147*bell(max(0.,falloff)*21.)+.149*bell(max(0.,falloff)*95.);
      float red=.107*bell(length(p-vec2(${1.284-inset},1.46))*5.);
      float sideDark=.18*exp(-9.*min(at.z,rearWall-at.z));
      return linearize((wallTint+grime*.28-mark)*baseAO*ceilingAO*jamb*end*light*(1.-shadow-sideDark)+red*vec3(1.,.015,.0));
    }
  `,{wallTint:{value:new THREE.Vector3(.88,.835,.746)}});
  const steel=steelFinish(.6), satin=steelFinish(.68,.44);
  p.box(painted,.1,h,b,r+.05,h/2,b/2);
  p.box(0x2b2827,.013,.069,b,r-.007,.035,b/2);
  p.flush();
  // Recessed hose cabinet and red pilot lamp beside the blind return.
  const enamel=finish('Fired enamel · hose reel',roomLight+`
    vec3 finishSurface(vec3 eye) {
      vec2 p=at.zy;
      vec3 n=normalize(norm);
      vec2 orangePeel=pairAt(p*680.)*.039+pairAt(p*6.2)*.022;
      vec3 d=reflect(-eye,normalize(n+vec3(0.,orangePeel)));
      float v=1.-max(0.,dot(n,eye));
      float knob=length(p-vec2(.685,.784));
      float edge=max(0.,-rect(p-vec2(.998,.797),vec2(.389,.543)));
      float scuff=noiseAt(p*vec2(8.,128.))-.5;
      float value=.721+.076*at.y-.047*bell(max(0.,edge)*157.);
      value+=.017*scuff+.021*noiseAt(p*37.)-.076*bell(knob*8.);
      value-=.21*bell(knob*29.)+.026*bell((p.x-.69)*40.)*bell((p.y-.56)*4.);
      float holes=length(fract(p*158.)-.5)-.28;
      float grille=edgeAA(rect(p-vec2(.841,1.466),vec2(.19,.054)));
      float diffuser=1.-smoothstep(.25,1.,fwidth(at.y)*158.);
      value-=grille*mix(.145,.569*edgeAA(holes),diffuser);
      vec3 tint=linearize(vec3(.995,.961,.883)*value)*(.82+.18*n.y);
      tint+=vec3(.27,.009,.003)*bell(length(p-vec2(1.284,1.479))*10.);
      return tint+environment(at,d,.216)*(.12+.315*sq(v));
    }
  `);
  const beacon=finish('Ribbed acrylic warning light',`
    vec3 finishSurface(vec3 eye) {
      vec3 n=normalize(norm);
      float ribs=cos(48.*atan(n.z,n.y));
      float centre=pow(max(.001,dot(n,eye)),2.);
      float spec=pow(max(.001,dot(reflect(-eye,n),normalize(vec3(-1.,1.,.4)))),65.);
      return vec3(.761,.014,.004)*(.55+.17*ribs+3.2*centre)+vec3(1.8,.713,.31)*spec;
    }
  `);
  p.add(new RoundedBoxGeometry(.032,1.386,.834,2,.005),satin,r-.017,.902,1);
  p.box(0x2a2424,.007,1.344,.803,r-.035,.902,1);
  p.add(new RoundedBoxGeometry(.013,1.098,.783,2,.003),enamel,r-.039,.79,1);
  p.add(new RoundedBoxGeometry(.013,.217,.782,2,.003),enamel,r-.039,1.456,1);
  for(const y of [.378,1.18]){
    p.rod(satin,.007,.082,r-.047,y,1.394);
    p.rod(steel,.0074,.006,r-.047,y,1.394);
  }
  for(const z of [.644,1.356]){
    p.rod(steel,.006,.004,r-.047,1.539,z,0,0,half);
    p.box(0x62564d,.002,.001,.008,r-.049,1.539,z,.4);
  }
  const ring=(m,radius,x,y,z,d=.006)=>p.rod(m,radius,d,r-x,y,z,0,0,half);
  ring(satin,.031,.048,.8,.685);
  ring(steel,.026,.053,.8,.685);
  ring(steel,.012,.062,.8,.685,.022);
  ring(satin,.024,.071,.8,.685,.013);
  ring(steel,.022,.078,.8,.685);
  p.box(0x242120,.0012,.004,.015,r-.081,.8,.685);
  ring(0x501517,.069,.049,1.46,1.112);
  ring(0x9d261f,.065,.054,1.46,1.112,.008);
  ring(steel,.041,.059,1.46,1.112);
  ring(0x3a1914,.036,.062,1.46,1.112);
  ring(0xb5392d,.028,.066,1.46,1.112);
  ring(0x771814,.063,.048,1.46,1.284);
  ring(satin,.059,.054,1.46,1.284,.01);
  p.add(new THREE.SphereGeometry(.051,32,24),beacon,r-.058,1.46,1.284);
  const fire=print(680,232,(c,w,h)=>{
    c.textAlign='center';c.font='bold 156px Microsoft JhengHei';
    c.fillStyle='#e2dbcc';c.fillText('消 火 栓',w/2,161);
    c.fillStyle='#8e241e';c.fillText('消 火 栓',w/2,158);
    c.font='bold 32px Arial';c.fillText('F I R E   H Y D R A N T',w/2,215);
  },{alphaTest:.39});
  p.plane(fire,.414,.141,r-.046,1.057,1,0,-half);
  for(const mesh of p.flush())mesh.position.z-=inset;
  const label=print(384,512,(c,w,h)=>{
    c.fillStyle='#383534';c.fillRect(0,0,w,h);
    c.font='bold 84px Microsoft JhengHei';c.fillStyle='#c7baa3';
    c.fillText('樓層',38,443);
  });
  p.add(new RoundedBoxGeometry(.034,.54,.42,2,.009),steel,r-.022,1.434,2.032);
  p.plane(label,.393,.514,r-.04,1.434,2.032,0,-half);
  p.flush();
  const marks=new Map();
  let active=0;
  return f=>{
    if(f===active||f===1)return;
    active=f;
    rename(f);
    if(!marks.has(f)){
      const graphic=print(384,512,(c,w,h)=>{
        const bg=c.createLinearGradient(0,0,w,h);
        bg.addColorStop(0,'#393636');bg.addColorStop(.7,'#605651');bg.addColorStop(1,'#47413d');
        c.fillStyle=bg;c.fillRect(0,0,w,h);
        c.fillStyle='#ece3d0';c.textAlign='center';
        c.font='bold 219px Arial';c.fillText(floorLabel(f),w/2,256);
        c.fillRect(40,315,304,3);
        c.font='bold 54px Microsoft JhengHei';c.fillText(floorUse(f),w/2,407);
        c.font='27px Arial';c.fillStyle='#beb6a8';c.fillText('F L O O R',w/2,470);
      });
      marks.set(f,graphic.map);
    }
    label.map=marks.get(f);
    painted.uniforms.wallTint.value.set(.88,.835,.746);
    if(f!==10) painted.uniforms.wallTint.value.add(new THREE.Vector3(.033*Math.cos(f),.04*Math.sin(f*1.5),.071*Math.sin(f)));
  };
}

export function createUpper(scene,ctx) {
  const parent=group(scene);
  const suitesHall=group(parent);
  const down=group(parent);
  const updatePaving=paving(suitesHall,ctx);
  overhead(suitesHall);
  const doors=offices(suitesHall,ctx);
  const furniture=landingProps(suitesHall);
  const fit=thresholds(suitesHall);
  const updateRooms=suites(suitesHall);
  const updateWalls=corridor(parent);
  const updateBasement=basement(down,ctx);
  return {update(f,aperture,style=f) {
    parent.visible=f!==1;
    if(!parent.visible)return;
    parent.position.y=floorY(f);
    updateWalls(f);
    down.visible=f<0;
    suitesHall.visible=f>1;
    if(down.visible) {
      updateBasement(f);
      return;
    }
    updatePaving(style,aperture);
    updateRooms(style);
    doors(style);
    furniture(style);
    fit(style);
  }};
}
