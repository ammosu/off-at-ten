import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COP, floors } from '../dimensions.js';
import { buttonDepth, buttonTravel } from './layout.js';
import { paint, inMirrors } from './assembly.js';
import { microstructure, randomStream, finishCommon } from './finishes.js';

const labels = [...floors, 'open', 'close', 'phone'];

function stencil(c, action) {
  // A narrow printed legend, its light spill, and the damage to the clear
  // plastic occupy three independent channels in the same small atlas.
  c.fillStyle = '#f00';
  c.strokeStyle = '#f00';
  c.shadowColor = '#0f0';
  c.shadowBlur = 24;
  if (action==='open' || action==='close') {
    const sign = action==='open' ? 1 : -1;
    c.fillRect(-3.5,-59,7,118);
    for (const side of [-1,1]) {
      const a = side*(44+31*sign), b = side*(44-31*sign);
      c.beginPath();
      c.moveTo(a,0);
      c.lineTo(b,55);
      c.lineTo(b,-55);
      c.closePath();
      c.fill();
    }
  } else if (action==='phone') {
    c.beginPath();
    c.moveTo(4,-64);
    c.bezierCurveTo(-37,-64,-37,64,4,64);
    c.lineTo(23,61);
    c.lineTo(18,27);
    c.lineTo(0,30);
    c.bezierCurveTo(-13,30,-13,-30,0,-30);
    c.lineTo(18,-27);
    c.lineTo(23,-61);
    c.closePath();
    c.fill();
  } else if (action===2) {
    // The sign painter's two has a rounded turn and a fine hook above
    // the baseline. Its lower end stops short of the right edge.
    c.beginPath();
    c.moveTo(-32,-15);
    c.bezierCurveTo(-31,-37,-18,-49,1,-49);
    c.bezierCurveTo(20,-49,32,-38,32,-20);
    c.bezierCurveTo(32,8,0,11,-14,42);
    c.quadraticCurveTo(-16,46,-16,48);
    c.lineTo(30,48);
    c.lineTo(30,60);
    c.lineTo(-32,60);
    c.bezierCurveTo(-31,27,-13,18,6,2);
    c.bezierCurveTo(14,-5,19,-10,19,-20);
    c.bezierCurveTo(19,-31,12,-37,1,-37);
    c.bezierCurveTo(-11,-37,-18,-29,-19,-15);
    c.fill();
  } else if (action===5) {
    // The open bowl and the short angled stem remain separate even
    // when the button is seen across the car and occupies a few pixels.
    c.beginPath();
    c.moveTo(-23,-51);
    c.lineTo(28,-51); c.lineTo(28,-39); c.lineTo(-13,-39);
    c.lineTo(-17,-11);
    c.bezierCurveTo(7,-29,33,-11,33,16);
    c.bezierCurveTo(33,42,19,56,-2,56);
    c.bezierCurveTo(-19,56,-28,48,-31,36);
    c.lineTo(-20,32);
    c.bezierCurveTo(-18,40,-13,45,-2,45);
    c.bezierCurveTo(11,45,20,34,20,17);
    c.bezierCurveTo(20,-7,-4,-14,-20,4);
    c.lineTo(-31,2); c.closePath(); c.fill();
  } else if (action===7) {
    c.beginPath();
    c.moveTo(-32,-52); c.lineTo(33,-52); c.lineTo(33,-41);
    c.bezierCurveTo(12,-15,-2,14,-4,55);
    c.lineTo(-18,55);
    c.bezierCurveTo(-16,20,-2,-14,17,-39);
    c.lineTo(-32,-39); c.fill();
  } else if (action===1) {
    c.beginPath();
    c.moveTo(-18,-31);
    c.quadraticCurveTo(-2,-36,1,-49);
    c.quadraticCurveTo(2,-51,5,-51);
    c.lineTo(9,-51);
    c.quadraticCurveTo(12,-51,12,-48);
    c.lineTo(12,56);
    c.quadraticCurveTo(12,60,8,60);
    c.lineTo(4,60);
    c.quadraticCurveTo(0,60,0,56);
    c.lineTo(0,-23);
    c.quadraticCurveTo(-7,-17,-18,-18);
    c.fill();
  } else {
    c.save();
    c.scale(action>1 && action<10 ? .887 : action>9 ? .756:.809,.986);
    c.textAlign = 'center';
    c.font = '151px Arial, sans-serif';
    if (action<0) {
      c.fillText('B',-12,53);
      c.font = '88px Arial, sans-serif';
      c.fillText(String(-action),59,57);
    } else {
      const shift=action===2?8:action===8?4:0;
      c.fillText(String(action),0,53+shift,165);
    }
    c.restore();
  }
  c.shadowColor = 'transparent';
}

function abrasion(c, action, next) {
  if (action==='phone') return;
  const doors = action==='open' || action==='close';
  const weight = doors || action===9 ? 1 : action===1 ? 1.18 : .49;
  const originX = (next()-.5)*(doors?23:47);
  const originY = doors ? 6 : action===2 ? -56 : (next()-.5)*38;
  const rad = Math.PI*2;
  c.lineCap = 'round';
  for (let j=0; j<70*weight; j++) {
    const long = next()<.066;
    const x = originX + (next()+next()-1)*82;
    const y = originY + (next()+next()-1)*74;
    const angle = next()*rad;
    const len = (long ? 12 : 3) + next()*(long ? 52 : 16);
    const dx = len*Math.cos(angle), dy = len*Math.sin(angle);
    c.strokeStyle = 'rgba(0,0,255,'+(.14+.56*next()**3)+')';
    c.lineWidth = .67+2.78*next()**3;
    c.beginPath();
    c.moveTo(x,y);
    c.quadraticCurveTo(x+dx*.5-.13*dy,y+dy*.5+.13*dx,x+dx,y+dy);
    c.stroke();
    if (next()<.35) {
      c.beginPath();
      c.moveTo(x,y);
      c.lineTo(x+dy*.25+dx*.15,y-dx*.2+dy*.12);
      c.stroke();
    }
  }
  // Cavities where the film catches and cracks from repetitive presses.
  for (let j=0;j<14*weight;j++) {
    const radius = next()*3.8+.42;
    c.fillStyle = 'rgba(0,0,255,'+((.24+.6*next())*(action===1?.27:1))+')';
    c.beginPath();
    c.ellipse(originX+(next()-.5)*126,originY+(next()-.5)*125,
      radius,radius*(.25+next()*.67),next()*rad,0,rad);
    c.fill();
  }
  // Repeated pressure has left a ragged stress ring on the busiest keys.
  // Most of the film remains clear between the cloudy, crazed patches.
  const radius = doors ? 60 : action===2 ? 24 : 43;
  const crush = doors ? 1 : action===9 ? .89 : action===2 ? .39 : .24;
  const cloud=action===9?.68:action===2?.402:1;
  c.save();
  c.globalAlpha=cloud;
  const dent = c.createRadialGradient(originX,originY,0,originX,originY,radius*1.33);
  dent.addColorStop(0,'rgba(0,0,255,0)');
  dent.addColorStop(.56,'rgba(0,0,255,'+crush*.06+')');
  dent.addColorStop(.76,'rgba(0,0,255,'+crush*.29+')');
  dent.addColorStop(.9,'rgba(0,0,255,'+crush*.087+')');
  dent.addColorStop(1,'rgba(0,0,255,0)');
  c.fillStyle=dent; c.fillRect(-110,-110,220,220);
  for (let j=0;j<124*crush;j++) {
    const a=next()*rad;
    const dx=Math.cos(a), dy=Math.sin(a);
    const r=radius+8*Math.cos(5*a)+15*(next()+next()-1);
    const x=originX+dx*r, y=originY+dy*r;
    const len=2+19*next()**1.7;
    c.strokeStyle='rgba(0,0,255,'+(.068+.24*next())+')';
    c.lineWidth=1.45+8.6*next()**3;
    c.beginPath();
    c.moveTo(x+dx*len*.45,y+dy*len*.45);
    c.quadraticCurveTo(x,y,x+dy*len,y-dx*len);
    c.stroke();
    if (next()<.26) {
      c.lineWidth=.74+next();
      c.strokeStyle='rgba(0,0,255,'+(.34+.54*next())+')';
      c.beginPath();
      c.moveTo(x+dx*len*.42,y+dy*len*.42);
      c.lineTo(x-dy*len*.28,y+dx*len*.28);
      c.lineTo(x-dx*len*.3,y-dy*len*.3);
      c.stroke();
    }
  }
  c.restore();
  // Deeper isolated cuts show up at the same point during the press.
  const scars={
    1:[[-17,14,21,49,34,36],[-5,42,15,15,56,8],[19,12,16,5,26,-8],
      [8,29,19,24,32,22],[19,20,25,28,33,19],[-48,-31,-29,-51,1,-56],
      [-56,-45,-37,-65,-5,-58],[13,-47,36,-69,47,-68],[21,-22,31,-43,61,-68]],
    2:[[-23,17,-11,4,-5,1],[60,-34,67,-30,69,-24],[72,-56,76,-53,77,-46],
      [61,-30,59,-27,64,-23],[74,-55,76,-53,77,-49]],
    7:[[-70,-41,-57,-60,-27,-75],[-43,-9,-38,0,-36,9],
      [-51,-35,-49,-24,-44,-18],[-43,-16,-36,-21,-34,-13],
      [27,1,36,9,42,20],[61,-52,66,-44,75,-33]],
    8:[[-41,-32,-25,-35,2,-57],[-28,70,-15,58,-4,55],
      [-63,36,-62,44,-58,49],[14,-7,34,1,38,14]],
    9:[[23,43,34,62,47,69],[-40,69,-33,44,-19,39]],
    11:[[-52,-9,-31,-28,-14,-38],[-14,62,-6,50,1,12]],
    6:[[37,-71,40,-49,36,53]],
    12:[[-44,3,-18,-12,11,-41],[-5,-28,2,-51,17,-58]],
    close:[[-13,-43,0,-37,17,-51],[-12,-21,15,37,38,42],[21,-47,9,-3,2,3],[-23,45,5,68,32,57]]
  };
  for(const [x0,y0,x1,y1,x2,y2] of scars[action]??[]) {
    c.beginPath();
    c.moveTo(x0,y0);
    c.quadraticCurveTo(x1,y1,x2,y2);
    c.strokeStyle=action===1&&y0<0?'rgba(0,0,255,.39)':'rgba(0,0,255,.8)';
    c.lineWidth=action===2?2.6:1.38;
    c.stroke();
  }
  // Fine tangential hairlines extend past the centre of the stress ring.
  // They reflect only over a narrow angle. Keep each key's random stream
  // independent so altering one pressure point leaves its neighbours alone.
  if(typeof action==='number' && action>0) {
    const pick=randomStream(0x2c80d5e7^(action*4187));
    const count=action===1||action===7||action===8||action===9?56:21;
    for(let j=0;j<count;j++) {
      const a=pick()*rad, d=23+54*pick(), len=4+31*pick()**3;
      const x=d*Math.cos(a), y=d*Math.sin(a);
      const angle=a+(.5-pick())*2.41;
      const dx=len*Math.cos(angle),dy=len*Math.sin(angle);
      const bend=.13*(pick()-.5);
      c.lineWidth=.27+pick()*.76;
      c.strokeStyle='rgba(0,0,255,'+(.12+.37*pick())+')';
      c.beginPath();
      c.moveTo(x,y);
      c.quadraticCurveTo(x+.37*dx+dy*bend,y+.37*dy-dx*bend,x+dx,y+dy);
      c.stroke();
      if(pick()<.34) {
        c.fillStyle='rgba(0,0,255,'+(.153+.447*pick())+')';
        c.beginPath();
        c.ellipse(x,y,.51+pick(),.28+pick(),a,0,rad);
        c.fill();
      }
    }
  }
  if(action==='close') {
    // Folded crescent where the sheet has repeatedly been pushed just
    // below centre. No two overlapping crazes have the same thickness.
    for(const [x,y,r,alpha] of [[18,63,17,.69],[-9,-46,12,.38],[3,50,26,.43],[29,28,8,.24]]) {
      const spot=c.createRadialGradient(x,y,0,x,y,r*1.3);
      spot.addColorStop(0,'rgba(0,0,255,'+alpha+')');
      spot.addColorStop(1,'rgba(0,0,255,0)');
      c.fillStyle=spot;
      c.fillRect(x-r*1.4,y-r*1.4,r*2.8,r*2.8);
    }
    for(let k=-2;k<3;k++) {
      c.beginPath();
      c.moveTo(-39-4*k,28+k);
      c.quadraticCurveTo(-17+7*k,63+3*k,27+3*k,48+7*k);
      c.strokeStyle='rgba(0,0,255,.29)';
      c.lineWidth=3.6-Math.abs(k);
      c.stroke();
    }
  }
}

let map;
function legendAtlas() {
  if (map) return map;
  const next = randomStream(0x53024);
  map = paint(256*6,256*3,(c,w,h) => {
    c.fillStyle = '#000';
    c.fillRect(0,0,w,h);
    c.globalCompositeOperation = 'lighter';
    labels.forEach((action,i) => {
      c.save();
      c.translate((i%6+.5)*256,(Math.floor(i/6)+.5)*256);
      c.beginPath();
      c.roundRect(-110,-110,220,220,10);
      c.clip();
      stencil(c,action);
      if(action===5) c.translate(16,-18);
      abrasion(c,action,next);
      c.restore();
    });
  });
  map.colorSpace = THREE.NoColorSpace;
  return map;
}

// Pressed aluminium bezel with radiused corners and a double return.
function buttonBlank(width,height) {
  const positions = [0,0,0], uvs = [.5,.5], indices = [];
  const corners = 6, ring = 4*corners;
  const profile = [[.003,0],[.0011,-.00048],[.00028,-.00137],[0,-.0026],[0,-.0058]];
  profile.forEach(([inset,z],j) => {
    const r = .0043;
    for (let i=0;i<ring;i++) {
      const k = Math.floor(i/corners);
      const theta = (k + (i%corners)/(corners-1))*Math.PI*.5;
      const x = (width/2-r)*(k===0 || k===3 ? 1:-1) + (r-inset)*Math.cos(theta);
      const y = (height/2-r)*(k<2 ? 1:-1) + (r-inset)*Math.sin(theta);
      positions.push(x,y,z);
      uvs.push(x/width+.5,y/height+.5);
      const a=1+j*ring+i, b=1+j*ring+(i+1)%ring;
      if (!j) indices.push(0,a,b);
      else indices.push(a-ring,a,b, a-ring,b,b-ring);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const vertexShader = `
varying vec3 p, eye, N;
varying vec2 st, labelUV;
varying float activeLamp, pressure;
attribute vec2 stamp, state;
attribute vec3 axis;
void main() {
  p=position;
  st=uv;
  N=normal;
  activeLamp=state.x;
  pressure=state.y;
  labelUV=(uv+stamp)/vec2(6.,3.);
  vec4 world=modelMatrix*vec4(position-axis*${buttonTravel}*pressure,1.);
  eye=cameraPosition-world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
const fragmentShader = finishCommon+`
varying vec2 labelUV;
varying float activeLamp, pressure;
uniform sampler2D legend;
float inside(float s,float w,float aa) { return smoothstep(w-aa,w+aa,s); }
void main(){
  vec3 v=normalize(eye);
  vec2 xy=st-.5;
  vec2 q=abs(xy)-.369;
  float edge=.131-length(max(vec2(0.),q))-min(max(q.x,q.y),0.);
  float aa=max(fwidth(edge)*.54,.0031);
  edge+=noiseAt(p.xy*2.52)*.0032;
  float rim=inside(edge,.079,aa)-inside(edge,.12,aa);
  float face=inside(edge,.121,aa);
  vec3 marks=texture2D(legend,labelUV).rgb;
  float mainPanel=1.-step(.0,p.x);
  float closeup=1.-smoothstep(.12,.6,length(eye));
  vec3 n=normalize(N);
  vec3 ray=reflect(-v,n);
  float mixLight=.2+smoothstep(.84,1.4,p.y)*.7;
  vec3 color=vec3(.151,.137,.143)+.04*mixLight;
  float edgeLight=band((edge-.04)*28.);
  color += edgeLight * vec3(.177,.16,.139) * (.29+xy.y);
  color += vec3(.17,.184,.175)*band((ray.y-.57)*7.);
  color += .102*band((edge-.037)/.014)*(.6+xy.y);
  color *= 1.-.35*band((edge-.063)/.014);
  color=mix(color,vec3(.126,.118,.118)+.031*mixLight,face);
  float ringRidge=.12*band((edge-.087)/.008)+.046*band((edge-.115)/.009);
  color=mix(color,vec3(.421,.409,.396)+.026*mixLight+ringRidge*abs(xy.y),rim);
  color+=.121*band((edge-.132)/.0054)*(.52-xy.y);
  color=mix(color,vec3(.502,.441,.279),marks.r);
  color+=vec3(.06,.085,.1)*band((v.y+.32)/.205);
  float latch=band((p.y-${COP.openY})/.022)*mainPanel;
  color+=vec3(.098,.064,.008)*marks.r*latch;
  float phone=step(1.584,p.y)*mainPanel;
  color+=phone*marks.r*vec3(.231,.112,-.057);
  color-=phone*rim*vec3(.126,.116,.112);
  color+=.021*noiseAt(p.xy*vec2(1.43,2.2));
  float light=activeLamp;
  float innerHalo=band((edge-.1)/.052);
  // The momentary switches are not destination lamps. The depressed cap
  // picks up a soft amber reflection with a darker lip around the edge.
  color+=pressure*(1.-light)*vec3(.192,.103,.021)*band(length(xy)/.36);
  color*=1.-pressure*.412*(1.-smoothstep(.008,.073,edge));
  color+=light*vec3(.287,.127,.007)*(innerHalo+marks.g*2.36+.444);
  // The lamp is brightest face-on through its translucent insert. The
  // clear skin over the insert carries a fine lip and a few tiny nicks.
  float headOn=closeup*band((v.x-.044)/.205)*band((xy.x+.057)/.371);
  headOn*=smoothstep(-.351,.137,xy.y);
  float small=band((edge-.099)/.008)*band((xy.x-.046)/.016)*step(.0,xy.y);
  float ridge=band((edge-.112)/.0039)*(.21+.79*abs(xy.x)*2.);
  float sheen=band((edge-.087)/.0039)*(.26+.79*band((xy.y-.088)/.213));
  float speck=noiseAt(p.xy*2.06+st*.034);
  vec3 amber=vec3(1.328,.779+.298*headOn,.001)+.018*color.g+ringRidge*.093;
  amber.g-=closeup*(.045*smoothstep(.169,.411,abs(xy.x))+.091*smoothstep(-.12,.37,-xy.y));
  amber+=vec3(.081,.103,.001)*(sheen-ridge-.018+.327*speck);
  amber*=1.-.38*small;
  color=mix(color,amber,light*rim);
  color*=1.-.34*(1.-smoothstep(.028,.067,edge))*light;
  color=mix(color,vec3(1.541,1.147,.003),light*marks.r);
  color+=closeup*vec3(.015,.011,.008);
  float scar=clamp(marks.b*(1.+.21*latch),0.,1.);
  float stain=field(xy*.033+p.xy*.71).x*field(xy*.013+p.xy*.24).y+.09;
  color+=mainPanel*(.095*stain+.047*abs(stain)*mixLight);
  // The separate raised black rim takes a fine curved highlight where
  // the stamped sidewall meets the clear rectangular insert.
  float groove=band((edge-.053)/.0084);
  float stroke=.47+.53*band((xy.x-.146+sin(p.y*44.)*.23)/.119);
  color+=groove*mainPanel*(.14*stroke-.163*band((xy.y-.31)/.126));
  color-=.091*band((edge-.028)/.0086)*(.61-xy.y);
  float glint=.431+.521*smoothstep(-.6,.66,ray.x+ray.y+.4);
  // A length of scratched plastic can look black, then flash white only
  // on one bank of the cut as the reflected lamp sweeps past it.
  vec2 brightSide=vec2(texture2D(legend,labelUV+vec2(1./1536.,0.)).b,
                       texture2D(legend,labelUV+vec2(0.,1./768.)).b)-marks.b;
  vec2 cut=brightSide*inversesqrt(dot(brightSide,brightSide)+.0027);
  vec2 shine=vec2(.057,.342)-v.xy;
  float gleam=band((dot(cut,shine)+.013)/.139);
  float folded=band((dot(cut,shine)+.331)/.096);
  float envelope=mainPanel*(1.-smoothstep(.16,.514,length(eye)));
  glint*=mix(1.,.736+.371*gleam+.651*folded,envelope);
  float scratchView=band((v.y-.04)/.17)*band(v.x/.278);
  float wear=band((p.y-1.13)/.019)*mainPanel*step(${COP.x},p.x);
  glint*=1.-.286*wear*scratchView;
  color-=envelope*vec3(.041,.032,.023)*face*(1.-light)*band((v.y-.109)/.438);
  color*=1.-.052*marks.r*envelope*(1.-light);
  color+=vec3(.027,.031,.029)*wear*face*(1.-light)*band((v.y-.026)/.071);
  float sideTint=band((v.x-.588)/.132)*band((v.y+.043)/.48);
  float steep=smoothstep(.276,.49,v.x)*smoothstep(.02,.479,v.y);
  color+=(vec3(.033,.011,.021)*sideTint-.041*steep)*envelope*face*(1.-light);
  float crest=band((edge-.084)/.0096)+.27*band((edge-.108)/.014);
  float trace=.493+.307*sin(58.61*p.y+2.71*xy.x)-.41*v.y;
  float capLight=.681*band((xy.x-trace+.14)/.076);
  capLight+=.818*band((xy.y+.372)/.038)*band((xy.x+.073+.306*v.x)/.279);
  color+=envelope*crest*(1.-light)*capLight*vec3(.293,.316,.364);
  color-=envelope*rim*(1.-light)*.069*band((v.y-.071)/.211);
  // At arm's length the side facing the ceiling carries a broad,
  // pale reflection, broken at the lip of the transparent insert.
  float lip=1.-smoothstep(.048,.074,edge);
  float top=smoothstep(.334,.431,xy.y);
  float bottom=smoothstep(.398,.449,-xy.y);
  float shoulder=band((v.y-.192)/.334);
  float strip=band((edge-.049)/.0068)*(.5+.5*shoulder);
  float sidewall=band((ray.y-.012)/.276);
  vec3 wall=vec3(.214,.202,.198)+.033*mixLight;
  wall+=vec3(.212,.222,.216)*top*(.766+.432*shoulder);
  wall+=.067*band((edge-.022)/.024)*top;
  wall+=.163*strip*top-.087*band((edge-.067)/.009);
  wall+=.086*band((edge-.022)/.018)*(.27+.73*sidewall)*(1.-top);
  wall+=.026*noiseAt(p.xy*3.46);
  float depth=smoothstep(.0015,.0051,p.z-(${COP.capZ}));
  wall*=1.-.316*depth;
  wall+=.115*band((edge-.022)/.009)*shoulder*top;
  wall+=.043*band((edge-.028)/.006)*(.63+.51*top);
  color=mix(color,wall,envelope*lip*.906*(1.-.328*light));
  color+=vec3(.124,.113,.098)*band((edge-.069)/.004)*bottom*envelope*(1.-light);
  color+=vec3(.15,.136,.133)*band((edge-.083)/.0043)*top*envelope*(1.-light);
  color+=vec3(.036,.049,.037)*top*rim*envelope*(1.-light);
  float door=mainPanel*smoothstep(1.377,1.386,p.y)*(1.-smoothstep(1.435,1.461,p.y));
  float worn=door*envelope*smoothstep(.105,.335,v.y);
  color-=vec3(.122,.153,.183)*rim*worn;
  color+=vec3(.056,.033,-.022)*marks.r*door;
  color+=vec3(.133,.129,.143)*worn*top*lip;
  color+=vec3(.027,.007,-.007)*door*face*(1.-marks.r);
  color=mix(color,vec3(.985,.952,.91),min(1.,scar*glint*(.28+.442*mainPanel)*(1.-light*.264)));
  float farView=smoothstep(.45,.92,length(eye))*mainPanel;
  color*=1.-.208*farView*(1.-light)*marks.r;
  color-=vec3(.024,.011,-.035)*farView*(1.-light)*marks.r*(1.-phone);
  color*=1.-.098*light*farView;
  float bevel=band((edge-.042)/.034);
  color-=farView*vec3(.053,.046,.039)*bevel*(1.-light)*(1.-phone);
  color+=farView*vec3(.081,.074,.016)*bevel*light;
  color-=farView*door*(1.-light)*rim*vec3(.047,.041,.029);
  color*=1.-.117*door*farView*step(${COP.x},p.x)*face*(1.-light);
  color+=vec3(.005,.016,.031)*smoothstep(.452,.916,length(eye))*mainPanel*(1.-light);
  outputSRGB(color);
}`;

// One draw for both keyboards. Independent invisible planes provide generous
// ray targets while preserving the rounded silhouette of the rendered caps.
export function buttonCollection(A) {
  const material = new THREE.ShaderMaterial({
    uniforms:{legend:{value:legendAtlas()},grain:{value:microstructure()}},
    vertexShader,fragmentShader
  });
  const buttons = [], parts = [], proxies = [];
  const hitMaterial = new THREE.MeshBasicMaterial();
  function add(action,x,y,z,rotation) {
    const {keyW:width,keyH:height}=COP;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width*1.15,height*1.16),hitMaterial);
    mesh.position.set(x,y,z);
    mesh.rotation.y = rotation;
    mesh.visible = false;
    A.parent.add(mesh);
    function face(geometry) {
      geometry.rotateY(rotation).translate(x,y,z);
      const count = geometry.getAttribute('uv').count;
      const i = labels.indexOf(action);
      const stamp = new THREE.BufferAttribute(new Float32Array(count*2),2);
      const axis = new THREE.BufferAttribute(new Float32Array(count*3),3);
      for (let j=0;j<count;j++) {
        stamp.setXY(j,i%6,2-Math.floor(i/6));
        axis.setXYZ(j,Math.sin(rotation),0,Math.cos(rotation));
      }
      geometry.setAttribute('stamp',stamp);
      geometry.setAttribute('axis',axis);
      geometry.setAttribute('state',new THREE.BufferAttribute(new Float32Array(count*2),2));
      return geometry;
    }
    parts.push(face(buttonBlank(width,height)));
    proxies.push(face(new THREE.PlaneGeometry(width,height)));
    buttons.push({mesh,action,lit:false,pressure:0});
  }
  function finish() {
    const batches = [parts,proxies].map(group => {
      const geometry = mergeGeometries(group);
      const count = group[0].getAttribute('uv').count;
      const state = geometry.getAttribute('state');
      state.setUsage(THREE.DynamicDrawUsage);
      return {mesh:new THREE.Mesh(geometry,material),count,state};
    });
    inMirrors(A.parent,batches[0].mesh,batches[1].mesh);
    return {
      buttons,
      update(lift,activeButton) {
        // Both panels acknowledge a floor call, but only the key under
        // the fingertip moves. The replay presses the main panel.
        const depth=buttonDepth(lift.pressTime ?? .1);
        let contact=null;
        buttons.forEach((button, i) => {
          const held=lift.pressed===button.action;
          const selected=activeButton ? button.mesh===activeButton.mesh : button.mesh.position.x<0;
          const pressure=held&&selected ? depth : 0;
          const lit=typeof button.action==='number' && (held || lift.lit.includes(button.action));
          if(pressure>0)contact=button;
          if (lit===button.lit && pressure===button.pressure) return;
          button.lit=lit;
          button.pressure=pressure;
          for (const {count,state} of batches) {
            for(let j=i*count;j<(i+1)*count;j++) state.setXY(j,Number(lit),pressure);
            state.needsUpdate=true;
          }
        });
        return contact;
      }
    };
  }
  return {add,finish};
}
