import { finish,random } from './finish.js';
import { builder,canvasMap } from './parts.js';
import { D } from './dimensions.js';
import * as THREE from 'three';

// These are the actual diffuser positions, also used to calculate their
// broad specular footprints on the return walls and woven metal grain.
export const tubes=D.troffers;

export const roomLight=`
  const float ceiling=${D.hallH},rearWall=${D.hallBack},leftWall=${D.officeX},rightWall=${D.hallRight};
  float boxlight(vec2 p,vec2 w,vec2 blur){
    vec2 v=max((abs(p)-w)/blur,0.);
    return exp(-dot(v,v));
  }
  float panel(vec2 p,vec2 blur){
    float light=0.;
    ${tubes.map(([x,z])=>'light+=boxlight(p-vec2('+x.toFixed(3)+','+z.toFixed(3)+'),vec2(.229,.209),blur);').join('\n')}
    return light;
  }
  float striplight(vec2 p,vec2 blur) {
    float fluorescent=panel(p,blur);
    return fluorescent*(.87+.13*cos(6.283185*p.x*10.));
  }
  // At grazing angles the louvres hide most of each tube. Reproject
  // the three exposed front rows of the centre troffer into the plate,
  // polished slab and jamb using a shared ceiling plane. Return offsets
  // in the reflected ceiling, where the slats have constant pitch.
  vec2 reflectedGrille(vec3 p,vec3 eye) {
    float reach=(ceiling-p.y)/max(.0001,-eye.y);
    vec2 hit=p.xz+vec2(-eye.x,eye.z)*reach;
    return hit-vec2(${tubes[1][0]},${tubes[1][1]-D.lampOffset});
  }
  // At the other edge of the door the three strips turn into a
  // short taper as the reveal occludes the rest of the grille.
  float sideGrille(vec3 p,vec3 eye,float rough) {
    if(eye.y>-.01||p.x<.373)return .0;
    float reach=(ceiling-p.y)/-eye.y;
    vec2 hit=p.xz+vec2(-eye.x,eye.z)*reach;
    vec2 delta=hit-vec2(${tubes[2][0]},${tubes[2][1]-D.lampOffset});
    float band=.021+rough;
    float first=bell(delta.y/band)*fade(max(0.,delta.x-.057)/.102);
    float next=bell((delta.y-.089)/band)*fade(max(.0,delta.x+.003)/.099);
    float last=bell((delta.y-.178)/band)*fade(max(.0,delta.x+.048)/.091);
    float end=smoothstep(-.377,-.243,delta.x);
    return end*(first+.894*next+.641*last);
  }
  float grilleLight(vec2 delta, float rough) {
    float across=bell(max(0.,abs(delta.x)-.241)/(.031+rough));
    float depth=delta.y;
    float r=.0196+rough;
    float trough=bell((depth+.069)/r)*.89+bell(depth/r)+bell((depth-.069)/r)*.74;
    return across*trough;
  }
  float hallLight(vec3 p) {
    float bright=.955+.032*bell(p.z-1.);
    float wall=min(min(rightWall-p.x,p.x-leftWall),min(rearWall-p.z,p.z));
    float y=min(p.y,ceiling-p.y);
    float occlusion=1.-.305*exp(-y*7.)-.12*exp(-35.*y);
    float spill=panel(p.xz,vec2(1.54,1.12));
    return bright*max(.46,occlusion)*(.90+.119*spill);
  }
  vec3 environment(vec3 p,vec3 d,float rough) {
    // Finite parallax in the returns is important on both the rails
    // and the very narrow strips beside the lift doors.
    vec3 room=vec3(.41,.396,.386);
    float front=1.-smoothstep(-.4,.1,d.z);
    float end=1.-smoothstep(-.8,-.4,d.x);
    float landingZone=fade(abs(p.x+1.)/2.4);
    vec2 q=p.xy-d.xy*p.z/min(d.z,-.001);
    float leaf=boxlight(vec2(min(abs(q.x),abs(q.x+2.)),q.y-1.04),vec2(.35,.86),vec2(.24,.27));
    room=mix(room,vec3(.176,.161,.17),front*.77*leaf);
    room=mix(room,vec3(.072,.052,.060),max(end*.73,smoothstep(.32,.95,d.z)*.83));
    float skyline=smoothstep(.18,.34,d.y);
    room=mix(room,vec3(.27,.28,.293),skyline);
    room=mix(room,vec3(.61,.57,.521),smoothstep(.2,.67,-d.y));
    vec2 reflected=p.xz+d.xz*max(.01,ceiling-p.y)/max(d.y,.001);
    vec2 spread=vec2(.06+rough*.8,.049+rough*1.3);
    float lamp=striplight(reflected,spread)*smoothstep(.006,.12,d.y);
    float returnLight=bell((d.y-.383)*8.)*landingZone*max(d.z,0.);
    room+=vec3(1.,.966,.867)*(lamp*1.76+returnLight*.72);
    room+=.07*bell((d.y-.11)*18.);
    room*=.72+.24*hallLight(p);
    return room;
  }
`;

export function steelFinish(brush=.56,albedo=1) {
  return finish('Hairline stainless',roomLight+`
    vec3 finishSurface(vec3 eye) {
      vec3 n=normalize(norm);
      float finishRough=${brush.toFixed(3)};
      vec2 uv=vec2(at.z+at.x,at.y);
      vec2 hair=pairAt(uv*vec2(16.,4290.));
      vec2 dings=pairAt(uv*4.2)*.032+pairAt(uv*26.)*.013;
      vec3 normal=normalize(n+vec3(dings.x,dings.y+.045*hair.x*finishRough,dings.y));
      vec3 d=reflect(-eye,normal);
      vec3 color=environment(at,d,finishRough);
      float fresnel=pow(1.-max(0.,dot(n,eye)),3.);
      vec3 base=vec3(.20,.185,.176)*(.64+hallLight(at)*.66);
      color=mix(color,base,finishRough*.68);
      color*=.93+.18*hair.y*finishRough+.07*noiseAt(uv*vec2(9.,58.));
      color+=vec3(.115)*fresnel;
      color*=.61+.39*smoothstep(0.,.25,at.y);
      return color*${albedo.toFixed(3)};
    }
  `);
}

function tileTexture() {
  const rng=random(458);
  const map=canvasMap(1024,1024,(c,w,h)=>{
    c.fillStyle='#c2c2c2';c.fillRect(0,0,w,h);
    // Irregular fissures pressed into the fibre board.
    for(let i=0;i<1607;i++) {
      const x=rng()*w,y=rng()*h, length=3+Math.pow(rng(),1.76)*32;
      c.lineWidth=.84+rng()*2.26;
      const phase=rng()*.25-.125;
      function crack(dy) {
        c.beginPath();c.moveTo(x,y+dy);
        for(let j=0;j<=length;j+=2)c.lineTo(x+j,y+dy+(rng()-.5)*2.6+j*phase);
        c.stroke();
      }
      c.strokeStyle='#efefef';crack(2.3);
      c.strokeStyle='rgba(26,23,28,'+(.618+.372*rng())+')';crack(0);
    }
    for(let i=0;i<13000;i++){
      c.fillStyle=rng()<.6?'#9e9e9e':'#ececec';
      c.fillRect(rng()*w,rng()*h,2,2);
    }
  });
  map.colorSpace=THREE.NoColorSpace;
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  return map;
}

export function overhead(parent) {
  const {hallH:h,officeX:l,hallRight:r,hallBack:b,stairX}=D;
  const p=builder(parent);
  const tile=finish('Pressed mineral fibre',roomLight+`
    uniform sampler2D board;
    vec3 finishSurface(vec3 eye) {
      const float pitch=${D.tile};
      vec2 scaled=(at.xz-vec2(${D.gridX},${D.gridZ}))/pitch;
      vec2 cell=floor(scaled);
      vec2 d=abs(fract(scaled)-.5);
      vec2 inset=(.5-d)*pitch;
      // Avoid blurring the first two rows of fissures across the
      // independent random offsets of adjacent boards.
      vec2 uv=scaled+pairAt(cell);
      float pores=textureGrad(board,uv,dFdx(scaled)*.81,dFdy(scaled)*.81).r;
      float noise=noiseAt(at.xz*936.);
      float value=.566+(pores-.746)*(.626+.156*bell((at.x+1.527)*2.79))+.016*(noise-.5);
      value+=.017*(rnd(cell)-.5)+.027*sin(1.122*(at.x+.971));
      // The metal T bars connect the support runs along z. End joints
      // are butt joints on the cross tees and are much narrower.
      float seam=edgeAA(inset.y-.0016);
      float band=edgeAA(inset.x-.0115);
      float direction=step(.5,fract(scaled.x));
      float bounce=.489+.061*(noiseAt(at.xz*8.1)-.5);
      bounce+=.029*bell(eye.x*1.72);
      value=mix(value,bounce,band);
      value-=.261*seam+.122*bell((inset.y-.001)*543.);
      value+=.052*direction*bell((inset.x-.009)*1157.);
      value-=(.084+.036*direction)*bell((inset.x-.012)*675.);
      float wallDist=min(min(at.x-leftWall,rightWall-at.x),min(rearWall-at.z,at.z));
      value*=.824+.176*smoothstep(-.01,.082,wallDist);
      float lit=panel(at.xz,vec2(.48,.39));
      vec3 color=linearize(vec3(1.,.985,.975)*value);
      color+=vec3(.025,.059,.133)*smoothstep(.39,.916,at.z);
      color+=vec3(.04,.056,.067)*bell((at.x+.487)*2.39)*bell(at.z*3.61);
      color-=vec3(.006,.002,.014)*bell((at.x+1.581)*2.02);
      color-=vec3(.014,.012,.024)*bell((at.x+1.034)*3.7)*bell((at.z-.477)*2.38);
      return color+lit*vec3(.161,.179,.226);
    }
  `,{board:{value:tileTexture()}});
  p.plane(tile,r-l,b,(l+r)/2,h,b/2,Math.PI/2);
  // L-profile wall angle. Concrete behind it throws a narrow shadow
  // right across the top edge of the marble and door frames.
  const runner=finish('Aluminium tee grid',roomLight+`
    vec3 finishSurface(vec3 eye) {
      float u=at.x+at.z;
      float crown=step(at.z,.033);
      float dirt=noiseAt(at.xz*162.);
      float wear=.016*noiseAt(at.xz*63.)+.026*noiseAt(at.xz*21.);
      float bouncedLight=.071*bell((at.x+.516)*1.521)*bell(at.z*3.327);
      float value=.478+wear+.018*dirt+bouncedLight+.029*(rnd(floor(at.xz/${D.tile}))-.5);
      vec3 color=vec3(1.,.981,.948);
      float cap=1.-smoothstep(.005,.012,abs(ceiling-at.y));
      if(crown>.5) {
        float stain=(.68+.592*dirt)*bell((u+1.768)*7.32);
        float clip=bell((u+1.776)*45.);
        value=.384+.143*cap+wear-.085*stain+.184*clip;
        value-=.143*bell((at.z-.023)*772.);
      } else {
        float d=abs(fract((at.x-(${D.gridX}))/${D.tile}+.5)-.5)*${D.tile};
        value-=.062*bell((d-.0113)*1159.);
        value+=.072*bell((d-.0097)*1159.);
      }
      return linearize(color*value)*(.734+.266*abs(norm.y))+vec3(.086,.111,.163)*smoothstep(.36,.77,at.z);
    }
  `);
  p.box(runner,r-stairX,.015,.009,(stairX+r)/2,h-.008,.0046);
  p.box(runner,r-stairX,.0026,.024,(stairX+r)/2,h-.0034,.012);
  p.box(0x39353a,r-stairX,.0016,.002,(stairX+r)/2,h-.003,.0241);
  // Metal caps span board joints and stop at the recessed lights.
  for(let k=-5;k<=5;k++) {
    const x=D.gridX+k*D.tile;
    if(x-.012<l || x+.012>r)continue;
    p.box(runner,.0238,.0028,b-.036,x,h-.00164,(b+.024)*.5);
  }
  for(let k=0;k<4;k++) {
    const z=D.gridZ+k*D.tile;
    p.box(0x615b57,r-l,.0018,.0041,(l+r)/2,h-.001,z);
  }
  const reflector=finish('Troffer reflector',`
    vec3 finishSurface(vec3 eye) {
      float v=fract((at.x+.30)/.1325-.036);
      float lamp=bell((v-.5)*4.);
      float baffle=.554+.43*abs(dot(norm,eye));
      float power=mix(.637+.977*lamp,baffle,1.-abs(norm.y));
      return vec3(.925,.976,1.095)*power;
    }
  `);
  const diffuser=finish('Fluorescent tubes',`
    vec3 finishSurface(vec3 eye) {
      return vec3(.965,.987,1.095)*(3.6+1.76*abs(dot(norm,eye)));
    }
  `);
  for(const [x,z] of tubes) {
    p.box(0x797979,D.tile-.017,.007,D.tile-.017,x,h-.004,z);
    p.box(0xccc9be,.583,.009,.583,x,h-.009,z);
    p.plane(reflector,.545,.542,x,h-.014,z,Math.PI/2);
    for(let i=-2;i<2;i++) {
      const cx=x+(i+.5)*.1325;
      p.rod(diffuser,.012,.514,cx,h-.026,z,Math.PI/2);
      for(const a of [-1,1])p.rod(0xaaa69d,.014,.012,cx,h-.026,z+a*.257,Math.PI/2);
      if(i!==-2)p.box(reflector,.005,.027,.53,cx-.06625,h-.0277,z);
    }
    for(let i=-4;i<=4;i++)p.box(reflector,.53,.008,.003,x,h-.041,z+i*.0588);
    for(const a of [-1,1]){
      p.box(0xbdbab2,.552,.031,.014,x,h-.027,z+a*D.lampOffset);
      p.box(0xaaa7a1,.014,.031,.54,x+a*.27,h-.027,z);
    }
  }
  p.flush();
  passageCeiling(parent);
}

export function passageCeiling(parent) {
  const {hallH:h,officeX:l,stairX}=D;
  const p=builder(parent);
  const sideCeiling=finish('Ceiling · utility passage',`
    vec3 finishSurface(vec3 eye) {
      vec2 p=at.xz-vec2(${(stairX+l)*.5},-1.52);
      float ridges=bell((mod(p.y+.382,.762)-.381)*260.);
      float lateral=bell((abs(p.x)-.528)*67.);
      float rim=bell((abs(p.y)-1.44)*6.);
      float warm=bell(p.y*2.32)*bell(p.x*2.6);
      float value=.569-.069*ridges-.15*lateral-.11*rim+.019*noiseAt(p*316.);
      return linearize(vec3(1.,.973,.919)*(value+.124*warm-.113*bell(p.x*3.6)*bell(p.y*4.1)));
    }
  `);
  const wallX=(stairX+l)*.5;
  p.box(sideCeiling,stairX-l,.04,3,wallX,h+.02,-1.5);
  const lamp=finish('Prismatic bulkhead diffuser',`
    vec3 finishSurface(vec3 eye) {
      float grid=.17*cos(742.*at.x)+.12*cos(768.*at.z);
      float value=.83+.35*bell((at.z+1.52)*8.)+grid;
      return vec3(1.44,1.37,1.169)*value;
    }
  `);
  p.box(0x696252,.279,.016,.535,wallX,h-.008,-1.52);
  p.box(0xc7bea9,.26,.045,.516,wallX,h-.031,-1.52);
  p.add(new THREE.BoxGeometry(.224,.024,.472,1,1,1),lamp,wallX,h-.063,-1.52);
  p.flush();
}
