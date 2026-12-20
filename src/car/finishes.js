import * as THREE from 'three';
import { COP, D } from '../dimensions.js';
import { access, hatch, lamps, lockTurn, lockY, wallet } from './layout.js';

// A single repeating field gives four independent channels of band-limited
// noise. Every finish uses the same millimetre scale, even as the car travels.
export function randomStream(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
}

let grain;
export function microstructure() {
  if (grain) return grain;
  const next = randomStream(98324);
  const data = new Uint8Array(512 * 512 * 4);
  for (let i=0; i<data.length; i++) data[i] = next()*256;
  grain = new THREE.DataTexture(data,512,512);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.needsUpdate = true;
  return grain;
}

// Fine groups of curved parallel grooves on the textured laminate. Draw
// pressure into a tileable height field, then store the two derivatives
// separately so the highlight can move across individual strokes.
function emboss() {
  const next=randomStream(499133);
  const size=512, mask=size-1;
  const height=new Float32Array(size*size);
  const data=new Uint8Array(size*size*4);
  const index=(x,y)=>(y&mask)*size+(x&mask);
  for (let i=0;i<973;i++) {
    const x=next()*size,y=next()*size;
    const a=next()*Math.PI, c=Math.cos(a), s=Math.sin(a);
    const length=11+next()*14, curl=(next()-.5)*12;
    const pitch=2.75+next()*1.33;
    const width=3+Math.floor(next()*5);
    for (let j=0;j<width;j++) {
      const power=.18+next()*.71;
      const offset=next()*5;
      const d=j*pitch+next()*.91;
      const k=length*(.73+next()*.38);
      const roll=(next()-.5)*.079;
      for (let t=-k;t<k;t++) {
        const edge=t*t/(k*k);
        const q=d+curl*edge+roll*t+.24*Math.sin(t*.41+offset);
        const xx=x+c*t-s*q, yy=y+s*t+c*q;
        const u=Math.floor(xx), v=Math.floor(yy), dx=xx-u, dy=yy-v;
        const h=(1.-edge*edge)*power*(.74+next()*.53);
        height[index(u,v)]+=h*(1-dx)*(1-dy);
        height[index(u+1,v)]+=h*dx*(1-dy);
        height[index(u,v+1)]+=h*(1-dx)*dy;
        height[index(u+1,v+1)]+=h*dx*dy;
      }
    }
  }
  // The unused channel holds four invented partial fingertip marks.
  // Sweep broken rings into a flattened oval with a different curl and
  // pressure centre for each mark. Mips integrate the ridges at distance.
  function fingertip(x,y) {
    const id=(x>>8)+2*(y>>8);
    const u=(x&255)/128-1, v=(y&255)/128-1;
    const a=u*1.48+.081*Math.sin(v*4.1+id*.89);
    const d=a*a+v*v;
    if (d>.84) return 0;
    const b=a+.09*Math.cos(4.21*v+id);
    const c=v-.23*Math.sin(id);
    const r=Math.sqrt(b*b+c*c*.68);
    const swirl=Math.atan2(b,c)*(id===1?-1:1);
    const crest=Math.sin(r*(143-id*6)+.82*Math.cos(c*6.2+id)+.59*Math.sin(13*b-21*c)+swirl);
    const dab=.39+.32*Math.cos(u*8+v*5+id)+.26*Math.cos(v*14+u*7+id*.31);
    const fade=Math.min(1,4.7*(.84-d));
    const damp=Math.max(.01,Math.min(1,(.39+dab*.72)*(.24+next()*1.12)-.24*d));
    return fade*damp*(.31+.69*THREE.MathUtils.smoothstep(crest,-.67,.54));
  }
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const i=index(x,y);
    const dx=height[index(x+1,y)]-height[index(x-1,y)];
    const dy=height[index(x,y+1)]-height[index(x,y-1)];
    data[4*i]=THREE.MathUtils.clamp(127+dx*121,0,255);
    data[4*i+1]=THREE.MathUtils.clamp(127+dy*121,0,255);
    data[4*i+2]=Math.min(255,height[i]*138);
    data[4*i+3]=255*fingertip(x,y);
  }
  const map=new THREE.DataTexture(data,size,size);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

export const surfaceVertex = `
varying vec3 p, eye, N;
varying vec2 st;
void main() {
  p = position;
  st = uv;
  N = normal;
  vec4 world = modelMatrix * vec4(position,1.);
  eye = cameraPosition - world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
export const finishCommon = `
varying vec3 p, eye, N;
varying vec2 st;
uniform sampler2D grain;
uniform sampler2D ridges;
float band(float s) { return exp(-s*s); }
float noiseAt(vec2 p) { return texture2D(grain,p).r-.5; }
vec2 field(vec2 p) { return texture2D(grain,p).gb-.5; }
float vignette(vec2 p,vec2 size) { vec2 d=p/size; return exp(-dot(d,d)); }
float traceLevel(vec2 xy) {
  return clamp(log2(max(.00012,length(fwidth(xy)))*7168.),0.,5.);
}
float dab(vec2 xy,vec2 axis,vec2 cell,float level) {
  vec2 uv=mat2(axis.x,axis.y,-axis.y,axis.x)*xy*18.;
  if(max(abs(uv.x),abs(uv.y))>.243)return 0.;
  return textureLod(ridges,cell+uv,level).a;
}
void outputSRGB(vec3 color) {
  gl_FragColor=sRGBTransferEOTF(vec4(max(vec3(0.),color),1.));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Satin laminate catches the edge of the diffuser. An embossed texture on
// top of the printed clouds is visible only where it catches that highlight.
const laminate = `
uniform float opening;
uniform float lobbyLight;
uniform vec3 visitor;
uniform vec3 occupant;
uniform vec3 torso;
uniform float gap;
uniform float compression;
void main() {
  vec3 v = normalize(eye);
  vec2 xy = vec2(p.x + p.z,p.y);
  bool leaf = p.z > ${(D.front + .015).toFixed(4)};
  if (leaf && p.x>0.) xy.y+=.493;
  vec2 large = field(xy*.036);
  vec2 cloud = field(xy*.143 + large*.0011);
  vec2 fleck = field(xy*.64 + cloud*.0017);
  vec2 micro = field(xy*2.3);
  vec3 bump=texture2D(ridges,xy*2.129+.0048*large,-.3).rgb-vec3(.5,.5,.104);
  float grainy = .014*large.x+.021*cloud.x+.021*fleck.x+.028*micro.x;
  grainy+=.018*bump.z+.011*dot(bump.xy,vec2(.78,.59));
  vec3 base;
  if (leaf) {
    // Low-contrast flecks trapped in the textured top coat.
    // Give the long fibres a little more room as the eye comes down
    // from the bright reflection immediately under the header.
    float visible=1.-smoothstep(1.21,1.96,p.y);
    vec2 grit=field(mat2(.148,-.037,.026,.173)*xy+.0037*large+.0013*cloud);
    grainy*=.745+.158*visible;
    grainy+=(.009+.022*visible)*grit.x;
    float x = max(0.,abs(p.x) - .001);
    float jamb = max(0.,${D.doorW/2}-x-opening);
    float top = ${D.doorH.toFixed(4)}-p.y;
    float amber = smoothstep(-.04,.04,p.x);
    base = mix(vec3(.758,.753,.739), vec3(.759,.748,.707), amber);
    float brightness = .55+.46*smoothstep(.04,1.995,p.y);
    brightness += .046*band((p.y-1.42)/.45);
    brightness -= (.10-.076*compression)*band(x/.010) + .07*band(jamb/.06);
    brightness -= .16*band(jamb/.012) + .536*exp(-max(0.,top)/.031);
    brightness -= .11*band(p.y/.04);
    brightness += .025*(x-.22);
    vec2 light=vec2(v.x-.012,v.y+.517)+.022*micro;
    float shine = vignette(light,vec2(.42,.169));
    float spec = vignette(light+vec2(.019,-.012)+.038*bump.xy,vec2(.137,.117));
    base *= brightness;
    base += vec3(.055,.071,.093)*shine;
    // Reflect the view up to the opal panels. Their central bridge
    // interrupts the bright ridges in the pattern as the eye moves.
    float ceilingZ=p.z+v.z*(${D.carH}-p.y)/max(.149,-v.y);
    float incident=1.-.703*band((ceilingZ-(${(D.front+D.rear)*.5}))/.102);
    // On the upper leaf the varnish reflects the long edge of the
    // diffuser. Past that angle only the broad satin return survives.
    float falloff=smoothstep(.482,.534,-v.y+.61*(top-.098));
    spec*=1.-.688*falloff;
    incident*=1.-.473*falloff;
    // The yellowed leaf has a duller varnish. The leading lip of
    // the header blocks the specular path under its own shadow.
    float cut=(p.z-(${D.front}))*(-v.y)/max(.25,-v.z);
    incident*=(1.-.45*amber)*smoothstep(cut,cut+.028,top);
    float glint=clamp(4.24*bump.x+2.41*bump.y+.61*bump.z,-2.75,2.21);
    base += vec3(.074,.081,.083)*spec;
    base += vec3(.137,.149,.155)*spec*glint*incident;
    base += vec3(.017,.015,.011)*vignette(light,vec2(.223,.176));
    // The operator riser shields the top of the adjacent leaf.
    base -= vec3(.092,.091,.089)*vignette(vec2(p.x+.306,p.y-2.044),vec2(.151,.16));
    base += vec3(.054,.031,-.006)*vignette(vec2(v.x+.322,v.y+.458),vec2(.119,.135));
    // The satin return beside the operating panel throws a broad patch
    // of light back at knee height. As the two mechanisms split, warm
    // light from the upper lobby replaces the narrower reflected strip.
    float fill=vignette(vec2(p.x+.218,p.y-.843),vec2(.372,.486));
    fill+=.38*vignette(vec2(p.x+.116,p.y-.721),vec2(.631,.467));
    fill*=smoothstep(-.065,.271,v.y)*(1.-smoothstep(.004,.137,gap)*.91);
    float edgeLight=vignette(vec2(p.x+.245,p.y-1.611),vec2(.198,.429));
    edgeLight*=1.-smoothstep(.026,.108,gap);
    base+=vec3(.056,.063,.071)*fill+vec3(.021,.025,.037)*edgeLight;
    float upperHall=smoothstep(.146,.378,lobbyLight)*band((p.y-1.202)/.677);
    base+=vec3(.062,.047,.014)*upperHall;
    base *= .48+.52*smoothstep(.002,.04,top);
    // At the transom, the metal underside cuts off the white diffuser
    // before it occludes the warmer light coming in from the corners.
    // Carry that penumbra across both skins in car space as they move.
    if(top<.62) {
      float across=p.x+sign(p.x)*opening;
      float d=top+.00121*cloud.y+.00065*fleck.x;
      float edge=smoothstep(.12,.36,abs(across));
      float center=band((d-.157)/.181)*smoothstep(.022,.064,d);
      base-=vec3(.019,.041,.049)*band((d-.021)/.013);
      base+=vec3(.036,.027,.021)*band((d-.043)/.021);
      base+=vec3(.031,.034,.037)*center*(1.-.652*smoothstep(.47,.58,-v.y));
      base-=vec3(.01,.031,.044)*band((d-.103)/.128)*smoothstep(.010,.050,d)*edge;
      base+=vec3(.038,.024,-.006)*smoothstep(.15,.32,-across)
            *smoothstep(.005,.024,d)*band((d-.044)/.095);
    }
    // Small dark chips in the paint at the closing edges and one score
    // across the left leaf. Both stay in the local coordinates of each leaf.
    float chips = smoothstep(.367,.56,cloud.y + .51*fleck.y);
    base *= 1.-.396*chips*band(x/.0016);
    vec2 mark=vec2(p.x,p.y-${D.scoreY});
    float scratch = abs(mark.y-.002*mark.x+.00027*cloud.x);
    float aa = max(.00031,fwidth(p.y)*.516);
    if(scratch<.061 && x<.194) {
      float broken=1.-.671*band((x-.027)/.009);
      float score=band(scratch/aa)*band(x/.089)*broken;
      // The chip at the end of the score narrows into a pencil line
      // with a few isolated dings just above the impact.
      float nick=.00078+.0026*exp(-x/.0058)+.00062*fleck.y;
      float tear=.672*band(scratch/nick)*band(x/.012);
      tear+=.474*vignette(vec2(x-.004,scratch),vec2(.0022,.0047));
      base*=1.-min(.841,tear+.252*score)*step(0.,p.x);
      base*=1.-.27*vignette(mark-vec2(.045,.010),vec2(.0021,.0009));
      base*=1.-.19*vignette(mark-vec2(.069,.039),vec2(.0016,.0011));
      base*=1.-.123*vignette(mark-vec2(.018,.037),vec2(.0021,.0016));
      base*=1.-.167*vignette(mark-vec2(-.009,.044),vec2(.0009,.0022));
    }
    float notch=p.x>0. ? (p.y-.884)/.011 : (p.y-.835)/.023;
    float chip=band(notch*notch)+.37*band((p.y-1.269)/.007);
    chip+=.53*band((p.y-.801)/.006)+.48*band((p.y-.765)/.017);
    chip+=.63*band((p.y-1.316)/.004);
    base *= 1.-.78*chip*(1.-smoothstep(.00136,.00301+fleck.y*.0018,x));
    base -= .064*band((x-.0031)/.0014)*band((p.y-.832)/.057)*(.5+cloud.y);
    // Integrate the very narrow seal on the same surface as the painted
    // skin. A separate millimetre-wide face flashes on and off at low
    // resolutions or when the closed joint recedes into the mirrors.
    // As the latch takes up the slack, the rubber pulls into its narrow
    // running profile. It relaxes over the last few centimetres of
    // levelling before the steel shoe takes up travel. Keep the contrast
    // integrated over the pixel throughout.
    float px=length(vec2(dFdx(p.x),dFdy(p.x)));
    float relax=(1.-smoothstep(.001,.007,opening))*(1.-smoothstep(.0007,.037,compression));
    // The top of the extrusion is less tightly pinched than the
    // span between the two guides. It retains a narrow amber fringe.
    float taper=smoothstep(1.13,2.115,p.y);
    float pressure=compression*(1.-.909*taper);
    float seal=.00159-.00079*pressure+.00124*relax+.00011*cloud.y;
    float radius=sqrt(seal*seal+px*px*.183);
    float seam=min(1.,(.00191-.00098*pressure+.00138*relax)/radius*band(p.x/radius));
    base=mix(base,min(base,vec3(.132,.122,.127)),seam);
    base-=vec3(.006,.032,.076)*band((x-.001)/.00143)*compression*(1.-.68*seam);
    base -= vec3(.002,.016,.042)*exp(-x/.019);
    base -= vec3(.006,.014,.029)*band((x-.062+.002*large.x)/.017);
    base += .011*band((x-.036+.003*cloud.x)/.013);
    base -= .069*band((p.y-.168+.008*large.x+.012*p.x)/.006)*(cloud.y+.5)*band((x-.21)/.13);
    // The varnish is rubbed smooth at hand height beside the seal.
    float level=traceLevel(p.xy);
    if(abs(p.y-1.163)<.164 && x<.186) {
      float oil=dab(p.xy-vec2(-.078,1.195),vec2(.91,.43),vec2(.25),level);
      oil+=.73*dab(p.xy-vec2(-.101,1.189),vec2(1.,.18),vec2(.75,.25),level);
      oil+=.54*dab(p.xy-vec2(.132,1.066),vec2(-.63,.87),vec2(.25,.75),level);
      oil+=.34*dab(p.xy-vec2(.044,1.041),vec2(-.81,.58),vec2(.75),level);
      base+=oil*(.124*band((v.y+.071)/.173)-.062);
      base-=.021*vignette(p.xy-vec2(-.123,1.153),vec2(.019,.042))*band(v.y/.435);
    }
    if (abs(N.z)<.8) base *= .42;
  } else {
    float rear = abs(p.z-(${D.rear}));
    float side = abs(abs(p.x)-${D.carW/2});
    float edge = abs(N.x)>.8 ? min(rear,abs(p.z-(${D.front}))) : side;
    float trim = max(0., ${D.mirror}-.012-p.y);
    base = vec3(.599,.579,.534)+.077*smoothstep(.13,.966,p.y);
    base += vec3(.009,.019,.013)*lobbyLight;
    // The lit hall is the largest source until the camera crosses the
    // threshold. The exposed recess then looks warmer and deeper.
    float outside=smoothstep(.66,1.28,visitor.z);
    float lamp=smoothstep(0.,.15,lobbyLight);
    float hall=lamp*smoothstep(.26,1.29,visitor.z);
    base *= 1.-hall*vec3(.146,.242,.259);
    base += vec3(.018,-.071,-.083)*band(p.y/.227);
    base *= 1.-.14*exp(-edge/.048)-.18*exp(-trim/.014)-.16*exp(-p.y/.06);
      base *= 1.-.081*exp(-trim/.009)-.136*exp(-trim/.054-edge/.038);
    base += lamp*outside*vec3(.056,.052,.04)*(.574+.426*smoothstep(.09,.372,p.y));
    // The panels receive a mixture of cool light from the doorway
    // and the warmer light near the return. The visitor removes a broad
    // patch of this light as they enter. Use the actual position even
    // when rendering a virtual camera several reflections away.
    float shoulder=smoothstep(.291,.961,p.y);
    float leg=1.-smoothstep(.083,.283,p.y);
    float height=clamp(occupant.y-1.25,-.36,.46);
    float standing=.907+.093*smoothstep(-.32,.08,height);
    vec2 wash=field(xy*.0197+.003*large);
    vec2 marbling=field(xy*.081+.0032*wash);
    grainy*=.694;
    grainy+=.017*wash.y+.009*marbling.x;
    grainy+=(.012*fleck.y+.012*marbling.y)*leg;
    float foot=band((p.y-.133+.013*wash.y)/.107);
    base-=vec3(.024,.019,.021)*foot*max(.0,.44+wash.y+.33*large.x);
    base-=.034*band((p.y-.059+.003*cloud.y)/.015);
    if (N.z > .9) {
      float reach=1.-smoothstep(.643,1.719,occupant.z-(${D.rear}));
      float under=band((p.x-occupant.x)/.597);
      float shade=reach*(.789+.211*under)*standing;
      base*=1.-shade*vec3(.208,.24,.256)*(1.-.23*shoulder);
      float occupied=1.-smoothstep(.946,1.763,occupant.z-(${D.rear}));
      base-=occupied*vec3(.006,.022,.034);
      base+=vec3(.016,.017,.023)*band((visitor.z-.408)/.272)*band((p.y-.228)/.24);
      base-=vec3(.003,.015,.022)*leg*occupied;
      base-=vec3(.019,.011,.004);
      base+=vec3(-.019,-.003,.02)*leg;
      // The narrow face over the rail sees ceiling light reflected by
      // the bright upper portion of the tube and the mirror foot.
      float lip=smoothstep(.873,.947,p.y);
      base+=vec3(.052,.053,.039)*lip;
      base-=vec3(.034,.033,.025)*lip*shade;
      base+=lamp*vec3(.043,.042,.024)*outside*lip;
      float rail=1.-smoothstep(.021,.059,abs(p.y-${D.rail}+.057));
      base *= 1.-.174*rail*smoothstep(.034,.109,edge);
      base *= 1.-.098*vignette(vec2(side-.14,p.y-${D.rail}+.019),vec2(.027,.043));
      // Paired dull arcs beneath the handrail, interrupted by two
      // polished seams and a tiny vertical chip in the upper varnish.
      vec2 mark=p.xy-vec2(.41,.173);
      float streak=mark.y+.327*mark.x*mark.x+.004*marbling.x+.002*cloud.y;
      float scuff=band(streak/.011)+.746*band((streak+.017+.008*large.y)/.006);
      scuff+=.978*band((streak-.048+.006*wash.y)/.016);
      scuff*=.34+.61*smoothstep(-.079,.24,large.y+cloud.x*.47);
      base-=.083*scuff*(.751+.24*cloud.x+.10*fleck.y)*band((p.x-.423)/.169);
      vec2 chip=p.xy-vec2(.356,.326);
      chip.x+=.152*chip.y+.0012*fleck.y;
      base-=.173*vignette(chip,vec2(.0022,.011));
      base-=.119*vignette(chip-vec2(.0117,-.021),vec2(.0018,.0054));
      base-=.116*vignette(chip-vec2(.143,-.055),vec2(.003,.0029));
      base-=.036*band((p.y-.164+large.y*.026)/.014)*band((p.x+.164)/.19);
      base-=.033*band((p.x+.411+.017*wash.y)/.033)*band((p.y-.316)/.14);
      base-=.071*vignette(p.xy-vec2(-.177,.178),vec2(.0034,.032));
      base-=.052*vignette(p.xy-vec2(-.146,.144),vec2(.018,.006));
    } else {
      float reach=1.-smoothstep(.308,1.144,abs(p.x-occupant.x));
      float under=band((p.z-occupant.z)/.594);
      float shade=reach*standing*(.228-.157*shoulder+.172*under);
      base*=1.-shade;
      base+=vec3(.013,.018,.034)+vec3(.023,.037,.017)*shoulder;
      base+=vec3(.025,.022,.018)*band((p.y-.925)/.151);
      base+=vec3(-.042,-.02,.021)*reach*under;
      base-=vec3(.013,.021,.046)*reach*(1.-shoulder);
      // Varnish on the sides is brightest looking in through the
      // doorway at a grazing angle. Across the cabin the long view
      // sees through this sheen into the darker printed backing.
      float across=smoothstep(.91,1.499,abs(eye.x));
      across*=smoothstep(.702,.93,abs(v.x)/max(.01,length(v.xz)));
      base*=1.-across*mix(vec3(.252,.248,.227),vec3(.209,.211,.198),shoulder);
      float sideLamp=lamp*smoothstep(.146,.488,visitor.z+1.)*(1.-.679*outside);
      sideLamp*=1.-.486*band((visitor.z-.826)/.213);
      base+=sideLamp*vec3(.036,.043,.036)*(1.-.829*shoulder)*(1.-across);
      float lower=band((p.y-.14+.021*marbling.y)/.081);
      base-=.052*lower*(.363+.837*large.x)*band((rear-.767)/.261);
      base-=.103*vignette(p.zy-vec2(-1.584,.341),vec2(.0031,.0021));
      base-=vec3(.009,.006,.002)*leg;
      base+=.013*field(xy*.046+cloud*.0016).x;
    }
    if (torso.y>0.) {
      // The nearer the body gets to the lower panel, the more of its
      // view of the room is blocked. This also follows a free-camera shot.
      float contact=1.-smoothstep(.19,.66,distance(p.xz,torso.xz));
      base *= 1.-contact*(.079+.053*shoulder);
    }
    if (N.x<-.9) {
      vec2 u=p.zy-vec2(${access.z},${access.y});
      vec2 box=vec2(${access.width},${access.height})*.5+.006;
      vec2 d=max(abs(u+vec2(0.,.012))-box,0.);
      base *= 1.-.217*band(length(d)/.019);
      d=max(abs(u+vec2(0.,.003))-box,0.);
      base *= 1.-.219*band(length(d)/.004);
    }
    float seam=N.z>.9 ? abs(p.x)-.386 : rear-.401;
    float aa=max(fwidth(seam)*.52,.00044);
    base*=1.-(N.z>.9?.579:.498)*min(1.,.0009/aa)*band(seam/aa);
    base+=.074*min(1.,.0009/aa)*band((seam-.0014)/aa);
    base -= .037*(.5+large.y)*band((p.y-.23)/.093)*smoothstep(.03,.22,edge);
    base += .022*band((p.y-.92)/.13);
  }
  outputSRGB(base + grainy + vec3(.005,.002,-.016)*large.y);
}`;

const pile = `
uniform float lobbyLight;
uniform vec3 visitor;
void main(){
  vec2 uv = p.xz;
  vec2 textureA = field(uv*.036);
  vec2 textureB = field(uv*.57+textureA*.0007);
  vec2 tips = field(uv*1.35+textureB*.0011);
  vec2 dust = field(uv*1.08);
  float fiber = .036*textureA.x+.136*textureB.x+.161*tips.x;
  vec2 loops=field(uv*.223+textureA*.0013);
  fiber+=.078*loops.x;
  // Tufts are only resolved close to the floor. Integrate them to their
  // mean before the walker backs away to keep the field from crawling.
  float footprint=length(fwidth(uv));
  float detail=1.-smoothstep(.0009,.0025,footprint);
  vec2 phase=uv*vec2(235.,307.)+.21*loops+.04*textureB;
  float ends=sin(6.283185*phase.x)*sin(6.283185*phase.y);
  fiber+=detail*(.033*ends+.028*tips.y);
  float fleck = max(0.,textureB.y+tips.y-.42);
  float side = ${D.carW/2}-abs(uv.x);
  float rear = uv.y-(${D.rear});
  float front = ${D.front}-uv.y;
  float edge = max(min(side,min(rear,front)),0.);
  float current=smoothstep(0.,.15,lobbyLight);
  float hall=current*smoothstep(.24,1.25,visitor.z);
  vec3 red = vec3(.534,.18,.18) + vec3(.024,.018,.023)*lobbyLight;
  red *= vec3(1.)-hall*vec3(.303,.263,.239);
  red *= 1.-.232*exp(-edge/.026) - .102*band((side-.287)/.258)*band((rear-.49)/.51);
  red += vec3(.034,.002,.009)*band((side-.082)/.126);
  red += vec3(.059,.012,.023)*band((rear-.065)/.091);
  red += vec3(.049,.005,.003)*uv.x;
  red-=vec3(.039,.024,.029)*band((rear-.217)/.206);
  red-=vec3(.034,.004,.011)*band((front-.211)/.218)*band(uv.x/.237);
  // The carpet sees two patches of bright spill to the right of the
  // entrance, and a soft falloff beyond the line of the rear handrail.
  float dark=current*band((visitor.z-.826)/.258);
  red-=vec3(.034,.016,.018)*dark*band((rear-.306)/.279);
  red+=vec3(.014,.009,.011)*band((uv.x-.339)/.318)*band((rear-.612)/.244);
  red+=vec3(.021,.007,.008)*band((uv.x-.374)/.211)*band((front-.416)/.281);
  red-=vec3(.021,.021,.022)*band((uv.x+.184)/.253)*band((rear-.603)/.581);
  red-=vec3(.037,.019,.042)*band((rear-.165)/.219)*(1.-smoothstep(-.593,-.023,visitor.z));
  red+=vec3(.038,.009,.017)*hall*band(front/.194);
  red+=vec3(.051,.014,.019)*hall*band((rear-.144)/.108)*smoothstep(.688,1.273,visitor.z);
  red+=vec3(.034,.006,.009)*band((rear-.481)/.273)*smoothstep(.314,.651,uv.x);
  red-=vec3(.019,.018,.021)*smoothstep(.465,.681,uv.x)*band((rear-.297)/.291);
  red-=vec3(.001,.013,.014)*hall;
  float central=band((visitor.z-.343)/.64);
  red-=vec3(.033,.013,.021)*central*band((rear-.913)/.269)*band((uv.x-.095)/.459);
  red-=vec3(.032,.009,.021)*band((uv.x-.178)/.196)*band((front-.219)/.164);
  red-=vec3(.011,.016,.031)*band((visitor.z+.119)/.29)*band((rear-.356)/.575);
  // The weave resolves to a smoother patch at the far side of the cab,
  // where one screen pixel covers many tufts viewed at a grazing angle.
  float crush=smoothstep(.164,.851,rear);
  float contrast=mix(.964,.459,smoothstep(.00054,.00759,footprint))*(.416+.526*crush);
  contrast*=1.-.24*smoothstep(.301,.946,-visitor.z)*band(rear/.362);
  red += vec3(.94,.72,.63)*(fiber+fleck*.24)*contrast;
  float traffic=band((p.x+.068)/.396)*band((front-.34)/.252);
  vec2 fray=field(uv*.316+loops*.0012);
  float pits=smoothstep(.21,.441,fray.y+.52*textureB.y);
  red-=vec3(.101,.063,.065)*traffic*pits;
  red-=.017*traffic*fray.x;
  red+=.019*band((uv.x-.105)/.241)*band((front-.443)/.264)*traffic;
  // Individual broken loops and the clumps of compressed pile they
  // leave behind are denser in the track between the doors and panel.
  float knots=smoothstep(.265,.437,loops.y+.39*fray.y);
  red-=vec3(.074,.058,.041)*knots*(.46+.54*traffic)*crush;
  red+=vec3(.023,.017,.012)*smoothstep(.174,.396,fray.y)*crush;
  red-=.021*traffic*band((uv.x+.092-.33*front+.025*textureA.x)/.057);
  float broken=smoothstep(.229,.447,textureB.y+.719*fray.y+.36*tips.x);
  red-=vec3(.074,.059,.043)*broken*band((rear-.796+.055*textureA.y)/.573);
  red+=vec3(.018,.012,.008)*broken*traffic;
  red += vec3(.246,.179,.145)*smoothstep(.69,.794,dust.x+textureB.x);
  vec2 crumb=(uv-vec2(-.035,-1.057))/.0063;
  crumb.x+=.23*crumb.y;
  float aa=clamp(length(fwidth(crumb))*.34,.1,1.);
  red += vec3(.47,.714,.712)*(1.-smoothstep(1.-aa,1.+aa,length(crumb)+.22*dust.x));
  red += vec3(.37,.39,.361)*vignette(uv-vec2(-.022,-.63),vec2(.0028,.0031));
  red += vec3(.481,.503,.437)*vignette(uv-vec2(.126,-.835),vec2(.0036,.0024));
  red += vec3(.432,.394,.372)*vignette(uv-vec2(-.218,-.879),vec2(.0022,.0031));
  red += vec3(.213,.196,.193)*vignette(uv-vec2(.37,-1.048),vec2(.0018,.0032));
  if (p.y>.0001) {
    red=vec3(.617,.309,.328)-.093*hall+.053*textureB.x;
    red*=1.-.58*band((front+.0175)/.004)-.317*band((front-.020)/.003);
    red+=.034*band((front-.014)/.0028);
    red+=vec3(.014,.018,.027)*band((p.x+.114)/.186);
    red-=.043*band((front-.008)/.007)*band((p.x+.196)/.128);
    red*=1.-.067*smoothstep(.206,.399,p.x);
    red+=.043*fray.x*band((front+.005)/.014);
    float seam=front-.017+.0011*textureA.y+.0008*loops.y;
    red*=1.-(.289+.091*fray.x)*band(seam/.0039);
    red+=.061*band((seam+.0048)/.0013);
    red+=.031*band((front+.013)/.0028);
    red-=vec3(.033,.023,.018)*smoothstep(.16,.47,loops.y+.5*textureB.x);
    red*=.65+.35*abs(N.y);
  } else if (abs(p.x)<${D.doorW/2}) {
    float lip=front-.026+tips.y*.003+fray.y*.007+.004*textureA.y;
    red*=1.-(.27+.51*fray.x)*band(lip/.0086);
    red*=1.-(.16+.22*loops.x)*band((lip-.011)/.011)*band((uv.x-.254)/.132);
  }
  outputSRGB(red);
}`;

// Approximate the blurred, anisotropic environment on the metal returns.
// The weak amber and strong white lobes correspond to the edge lamps and
// ceiling diffuser, with smaller bands from repeated mirror reflections.
const satin = `
uniform float lobbyLight;
float contact(vec2 xy, vec2 halfSize, float falloff) {
  vec2 d=max(abs(xy)-halfSize,0.);
  return band(length(d)/falloff);
}
// On the narrow wing against the side mirror the entire reflected image
// is squeezed into a few centimetres. Use height at the rear of the car
// so the bars on both sides of the corner travel together through the
// sharp turn. Small changes of slope break up the lamp images.
vec3 consoleEdge(float x,vec3 v,float bend,float brush) {
  float turned=1.-smoothstep(.103,.118,x);
  float near=1.-smoothstep(.15,.246,-eye.z);
  float distant=smoothstep(.262,.416,-eye.z);
  float taped=1.-smoothstep(1.389,1.434,p.y);
  float slope=v.y/min(-.344,v.z)+.81*bend+.0013*brush;
  float h=p.y+${(D.front-D.rear-.068).toFixed(4)}*slope;
  h-=.012*turned-.009*smoothstep(.011,.059,-v.x);
  // Shadow on the lower wall, the rail and the warm object near it.
  vec3 c=vec3(.153,.126,.117)+.051*band((h-.356)/.344);
  c+=vec3(.13,.109,.081)*band((h-.029)/.022);
  c-=.067*band((h-.411)/.211);
  c+=vec3(.114,.117,.126)*band((h-.593)/.027);
  c+=vec3(.053,.047,.047)*band((h-.708)/.058);
  c+=vec3(.263,.197,.143)*band((h-.901)/.152);
  c+=vec3(.195,.139,.113)*band((h-1.024)/.023);
  c+=vec3(.239,.261,.182)*band((h-${D.rail-.065})/.0091);
  // Narrow dark gaps interrupt the diffuse gray and silver bands.
  c+=.115*band((h-1.223)/.041);
  c+=.163*band((h-1.386)/.027);
  c+=vec3(.393,.401,.372)*smoothstep(1.237,1.603,h);
  c+=vec3(.149,.187,.201)*smoothstep(1.52,1.864,h);
  c+=vec3(.193,.241,.213)*band((h-1.663)/.017);
  c+=vec3(.253,.267,.194)*band((h-1.774)/.024);
  c+=vec3(.248,.141,.039)*band((h-1.816)/.019);
  c+=vec3(.311,.247,.087)*band((h-2.108)/.036);
  c+=vec3(.183,.219,.235)*band((h-2.215)/.041);
  // The turned face catches successive copies of the ceiling lights in
  // the facing mirrors. Their blue-white reflections overlap amber spots.
  float wall=smoothstep(.14,.28,-eye.z);
  float lamp=turned*(.626+.374*wall);
  float phase=h*70.+.388*sin(38.*h)+.416*sin(327.*x+13.*h)+.58*brush;
  float bars=pow(.5+.5*cos(phase),4.);
  c+=lamp*vec3(.264,.306,.294)*(.351+bars)*smoothstep(1.406,1.718,h);
  c+=lamp*vec3(.149,.126,.049)*band((h-1.64)/.014);
  c+=.055*turned+.027*brush;
  // At grazing angles a cold image from the tape stays above the much
  // warmer one in the metal. Above the top edge the second image vanishes.
  vec3 closeLight=vec3(.389,.33,.267)+.047*band((h-.529)/.27);
  c=mix(c,closeLight,near*smoothstep(-.159,.286,h)*(1.-smoothstep(.633,1.036,h)));
  c+=near*vec3(.127,.152,.133)*band((h-1.183)/.32);
  c+=near*vec3(.331,.386,.379)*band((h-1.144)/.033);
  c+=near*vec3(.093,.114,.124)*band((h-1.031)/.031);
  c-=near*.122*band((h-1.093)/.023);
  c-=near*.108*band((h-1.227)/.032);
  c+=near*vec3(.107,.136,.142)*band((h-1.302)/.047);
  c+=near*taped*vec3(.18,.267,.239)*smoothstep(1.212,1.417,h);
  c+=near*taped*vec3(.17,.179,.163)*band((h-1.531)/.021);
  c+=near*taped*vec3(.124,.091,.051)*band((h-1.614)/.017);
  c*=1.-near*(1.-taped)*.558*band((h-1.602)/.218);
  c+=near*vec3(.103,.122,.105)*smoothstep(1.722,1.982,h);
  float gold=band((h-2.104-.004*sin(572.*x))/.022);
  gold+=.647*(1.-.71*near)*band((h-1.803-.004*sin(493.*x))/.017);
  gold+=.38*taped*band((h-1.607)/.013);
  c=mix(c,vec3(1.123,.864,.553),gold*(.787-.387*distant));
  c+=distant*(.127*band((h-.481)/.34)+.137*band((h-1.233)/.316));
  c*=1.-.293*distant*smoothstep(1.52,1.816,h);
  c+=vec3(.064,.043,.016)*distant*(.34+.64*band((h-1.51)/.83));
  c*=1.-.096*band((x-.109)/.0032);
  return c;
}
// The other side of the cabinet faces the doorway. The striations
// flatten the five lamps into narrow overlapping bars. Their heights
// were measured after projecting the steel back onto the return in
// frames 68 to 74 and 81 to 84. A slight bow at the edge of the sheet
// moves the highlights together as the eye crosses the cabin.
vec3 riserLights(float x,vec3 v,float bend,float fold) {
  float across=eye.x+x-.144;
  float rise=eye.y+p.y-1.42;
  float distance=-eye.z-1.;
  float bow=band((across-.215)/.087);
  float centre=1.72+.763*rise+.04*distance+.053*(across-.196)-.032*bow;
  float span=clamp(1.+.112*distance-.052*(across-.196),.858,1.16);
  float h=(p.y-centre+.044*(x-.144)+.19*bend)/span;
  h+=.010*fold;
  // The warm end of the diffuser and the low white edge meet in the
  // brightest bar, just below a thinner, cooler reflection.
  vec3 c=vec3(.302,.294,.287);
  c+=vec3(.126,.138,.127)*smoothstep(-.34,-.171,h);
  c+=vec3(.086,.083,.061)*band((h+.144)/.026);
  c+=vec3(.161,.159,.163)*smoothstep(-.113,-.053,h);
  c+=vec3(.076,.042,.019)*band((h+.042)/.008);
  c-=.067*band((h+.032)/.006);
  c+=vec3(.192,.227,.246)*smoothstep(-.033,.014,h);
  float hot=band((h+.0063)/.0138);
  c+=vec3(.218,.176,.081)*hot;
  c+=vec3(.112,.069,.037)*band((h+.012)/.007);
  c-=.083*band((h-.035)/.009);
  float cold=band((h-.049)/.0071);
  c+=vec3(.139,.152,.132)*cold;
  c-=vec3(.219,.221,.195)*band((h-.105)/.033);
  c+=vec3(.173,.162,.159)*band((h-.177)/.038);
  c+=vec3(.079,.067,.052)*band((h-.188)/.012);
  c-=vec3(.009,.09,.137)*smoothstep(.185,.237,h);
  c+=vec3(.051,.039,.011)*band((h-.241)/.012);
  c+=.095*(hot+cold)*smoothstep(.232,.396,v.x);
  c+=fold*vec3(.137,.084,.027)*band((h+.018)/.016);
  c-=fold*(.078*hot+.053*cold);
  return c;
}
void main() {
  vec3 n = normalize(N), v = normalize(eye);
  vec3 r = reflect(-v,n);
  float occ = smoothstep(.05,.42,p.y);
  vec2 xy = vec2(p.x+p.z,p.y);
  vec2 broad = field(xy*vec2(.016,.009));
  vec2 brush = field(xy*vec2(.026,.508));
  vec2 fine = field(xy*vec2(.18,3.21));
  float bend = .009*broad.x+.0017*brush.x+.0004*fine.x;
  bend += .005*sin(13.*p.x+2.6*p.y)+.002*sin(23.*p.x-1.9*p.y);
  float s = r.y*.633 + .367*(p.y-1.34) + bend + .016*(abs(r.x)-.392);
  s += .107+.032*smoothstep(.351,.542,s);
  // Small changes in the angle of the folds separate the reflections on
  // the front face from the narrower, more specular images in the returns.
  float fold = smoothstep(.21,.47,abs(n.x));
  s += .037*n.x + .004*band((p.x+.6)/.076);
  vec3 c = mix(vec3(.226,.207,.195),vec3(.414,.407,.385),smoothstep(-.093,.158,s));
  c += vec3(.158,.172,.196)*smoothstep(.199,.33,s);
  c *= 1.-.071*band((s-.157)/.027)-.087*band((s+.123)/.031);
  c += vec3(.112,.106,.081)*band((s-.23)/.029);
  c += vec3(.079,.063,.047)*band((s-.301)/.024);
  c += vec3(.273,.205,.126)*band((s-.361)/.025);
  c += vec3(.189,.224,.227)*band((s-.396)/.026);
  c += vec3(.251,.289,.307)*band((s-.442)/.024);
  c += vec3(.345,.379,.388)*band((s-.548)/.041);
  c += vec3(.12,.072,.046)*band((s-.602)/.02);
  float taper=clamp((r.x-.401)*.247,-.023,.039)*step(0.,p.x);
  float warm = band((s-.652+.01*r.x)/.026) + .92*band((s-.718+taper)/.021);
  c += vec3(.472,.317,.105)*warm;
  c += vec3(.074,.107,.129)*band((s-.476-.011*r.x)/.011)*band((r.x+.114)/.312);
  c += vec3(.084,.063,.031)*band((s-.342+.032*r.x)/.009)*band((p.x+.534)/.119);
  c -= vec3(.109,.085,.093)*smoothstep(.714,.795,s);
  c += (.017+.052*smoothstep(.03,.26,s))*band((r.x-.08)*6.);
  c -= .047*band((s+.211)/.163)*band((r.x+.543)/.114);
  c += vec3(.009,.021,.033)*lobbyLight;
  c += vec3(.03,.025,.019)*broad.y + .018*brush.y + .023*fine.y;
  c += .023*noiseAt(xy*.039) + .041*noiseAt(xy*vec2(.14,7.2));
  if (p.z < ${D.front+.001} && p.y < ${D.doorH} && n.z < -.78) {
    vec2 cop=vec2(p.x-(${COP.x}),p.y);
    if (p.x<0.) {
      vec2 key=vec2(abs(cop.x)-.031,cop.y-${lockY});
      float ring=1.-.34*exp(-max(0.,length(key)-.018)/.0017);
      c *= ring;
      c *= 1.-.19*contact(cop-vec2(0.,1.673),vec2(.058,.086),.004);
      c *= 1.-.17*contact(cop-vec2(0.,1.915),vec2(.1125,.061),.006);
      c *= 1.-.286*contact(cop-vec2(0.,${hatch.pull-.014}),vec2(.051,.012),.0072);
      float onPlate=1.-smoothstep(1.8,1.808,cop.y);
      // Light fragments from the moving hand, the mirror trim and the
      // ceiling appear much sharper along these folded stainless edges.
      float side=onPlate*smoothstep(.086,.09,abs(cop.x));
      float close=1.-smoothstep(.16,.55,length(eye));
      float angle=r.y+bend+.132*(abs(cop.x)-.087);
      float outside=side*max(step(.0,-cop.x),fold);
      float nearStrip=band((angle+.31)/.028)+.45*band((angle+.384)/.022);
      float warmStrip=band((angle+.323)/.087)+band((angle+.056)/.111);
      float highStrip=band((angle-.264)/.024)+band((angle-.359)/.057);
      vec3 nearby=vec3(.111,.109,.101)+.466*smoothstep(.11,.293,angle);
      nearby+=vec3(.367,.332,.309)*nearStrip;
      nearby+=vec3(.417,.263,.16)*warmStrip;
      nearby+=vec3(.193,.254,.278)*highStrip;
      nearby+=.044*fine.x+.011*brush.y;
      nearby*=1.-.236*band((abs(cop.x)-.105)/.006);
      nearby+=vec3(.091,.113,.113)*band((angle-.112)/.145);
      nearby+=vec3(.306,.334,.224)*band((angle-.202)/.102);
      nearby+=vec3(.46,.364,.116)*band((angle-.321)/.014);
      nearby+=vec3(.183,.269,.169)*band((angle-.274)/.037);
      nearby+=vec3(.702,.735,.651)*band((angle-.412)/.037);
      nearby+=vec3(.334,.209,.144)*band((angle+.119)/.044);
      nearby+=vec3(.287,.191,.152)*band((angle+.215)/.059);
      c=mix(c,nearby,outside*(.33+.5*close));
      if(cop.x<-.085 && cop.y<1.826) {
        float visible=smoothstep(.29,.512,abs(v.x))*(1.-smoothstep(.39,.753,-eye.z));
        float mask=smoothstep(.085,.093,-cop.x)*(1.-smoothstep(1.678,1.823,p.y));
        c=mix(c,consoleEdge(-cop.x,v,bend,brush.x),visible*mask);
        float beyond=smoothstep(.523,.877,-eye.z)*smoothstep(.085,.101,-cop.x);
        float low=1.-smoothstep(1.187,1.432,p.y);
        vec3 darkSide=vec3(.199,.194,.196)+.036*brush.x+.019*fine.x;
        darkSide+=vec3(.121,.135,.132)*band((p.y-1.382)/.177);
        darkSide+=.103*band((p.y-1.308)/.011)+.072*band((p.y-1.222)/.019);
        darkSide-=.074*band((p.y-1.155)/.061);
        c=mix(c,darkSide,beyond*(.614+.316*low)*(1.-smoothstep(1.454,1.635,p.y)));
      }
      c*=1.-close*.21*band((angle-.012)/.166);
      // A bright source spans less of the brushed reflection up close.
      // The dark band right underneath it belongs to the nearby phone.
      float inner=(1.-smoothstep(.085,.089,abs(cop.x)))*close;
      vec3 closeLight=vec3(.184,.157,.106)*band((s-.397)/.015);
      closeLight-=vec3(.244,.217,.185)*band((s-.359)/.017);
      closeLight-=vec3(.101,.143,.187)*band((s-.436)/.031);
      closeLight+=vec3(.086,.075,.039)*band((s-.274)/.013);
      closeLight-=vec3(.127,.142,.142)*band((s-.091)/.055);
      closeLight+=vec3(.042,.016,.008)*band((s-.008)/.035);
      c+=inner*closeLight;
      // The exposed sheet below the barrels has a rougher, vertical
      // grain. Its image of the opal lamp blends with the cool metal
      // above the door and a much narrower band from the end lamp.
      if(cop.y>1.42 && cop.y<1.579 && abs(cop.x)<.091) {
        vec2 coarse=field(vec2(.201*cop.x-.039*cop.y,.089*cop.y+.143*cop.x));
        vec2 streaks=field(cop*vec2(2.461,.131)+.00092*coarse);
        float a=r.y+.32*bend+.0034*coarse.y+.0022*streaks.x;
        float fall=smoothstep(1.421,1.445,cop.y)*(1.-smoothstep(1.524,1.573,cop.y));
        fall*=smoothstep(-.33,-.184,a)*(1.-smoothstep(.412,.583,a));
        vec3 recess=vec3(.214,.222,.218)+vec3(.393,.389,.369)*smoothstep(-.109,.262,a);
        recess-=.017*band((a+.1)/.063);
        recess+=.034*band((a+.161)/.032);
        recess+=.018*band((a-.027)/.031);
        recess-=vec3(.039,.044,.049)*band((a-.106)/.078);
        recess+=vec3(.071,.058,.042)*band((a-.181)/.018);
        recess-=vec3(.031,.046,.053)*band((a-.217)/.021);
        recess+=vec3(.052,.042,.031)*band((a-.271)/.039);
        recess+=vec3(-.052,-.019,.014)*band((a-.322)/.024);
        // The shallow dish below the locks distorts the long lamp. The
        // eye sees the high part of the reflection first. Stepping back
        // flattens it into the wider, low band on the brushed sheet.
        float height=eye.y+p.y;
        float shoulder=band((height-1.441)/.021)*band((eye.z+.091)/.055);
        float low=band((eye.z+.183)/.051);
        float pitch=.048*shoulder-.061*low+.012*shoulder*clamp(v.x*5.-1.,-1.,1.);
        float lamp=a-pitch;
        recess+=vec3(.289,.229,.151)*band((lamp-.361)/.018);
        recess+=vec3(.143,.197,.189)*band((lamp-.379)/.043);
        recess+=vec3(.014,.045,.062)*smoothstep(.383,.419,lamp);
        recess+=vec3(.083,.044,.012)*band((lamp-.369)/.022)*band((r.x-.136)/.138);
        recess-=vec3(.072,.091,.099)*shoulder*band((a-.116)/.163);
        recess-=vec3(.121,.094,.069)*band((eye.z+.389)/.111)*band((a-.216)/.136);
        recess+=.024*coarse.x+(.017+.018*band((a-.357)/.051))*streaks.x;
        recess+=.013*noiseAt(cop*vec2(4.793,.192)+.0016*coarse);
        float worn=cop.y-1.477+.005*sin(84.*cop.x);
        recess-=.029*band(worn/.021)*band((cop.x+.047)/.017)*streaks.y;
        recess+=.062*band((worn-.004)/.00051)*band((cop.x+.052)/.004);
        recess+=.048*band((worn+.008)/.00071)*band((cop.x+.041)/.007);
        c=mix(c,recess*ring,inner*fall*.887);
        float ambient=band((eye.z+.387)/.113)*band((a-.116)/.14);
        c+=vec3(.092,.084,.061)*ambient*fall*ring;
      }
      float flash=band((angle-.014)/.012)*band((cop.x-.137)/.027);
      c+=vec3(.091,.087,.079)*flash;
      float upright=smoothstep(.109,.141,cop.x);
      c-=upright*.129*band((angle-.014)/.117);
      c+=vec3(.023,.019,.017)*upright*band((angle+.142)/.019);
      c+=vec3(.032,.034,.039)*upright*band((angle+.182)/.094);
      c+=vec3(.126,.122,.115)*upright*band((angle-.252)/.013);
      c+=vec3(.178,.136,.103)*upright*band((cop.x-.187)/.006)*(1.-smoothstep(.503,.783,-eye.z));
      c*=1.-.187*upright*band((cop.x-.162)/.037);
      float nearWall=band((eye.z+.397)/.117);
      c+=vec3(.094,.072,.053)*upright*nearWall*band((angle+.234)/.358);
      c+=vec3(.066,.068,.073)*upright*(1.-nearWall)*band((angle-.009)/.117);
      if(cop.x>.106 && cop.x<.198 && p.z>${D.front-.0031}) {
        float lip=smoothstep(.106,.114,cop.x);
        // Soft bands between the return and the operating panel. The
        // horizontal grain blurs their ends as the viewing angle changes.
        vec3 bands=vec3(.047,.05,.041)*band((angle+.361)/.109);
        bands+=vec3(.069,.066,.062)*band((angle-.046)/.082);
        bands-=vec3(.037,.035,.026)*band((angle+.146)/.037);
        bands-=vec3(.114,.081,.056)*band((angle-.195)/.057);
        bands+=vec3(.169,.157,.152)*band((angle-.252)/.034)*(1.-.84*nearWall);
        bands-=vec3(.112,.116,.097)*band((p.y-.458)/.263);
        vec3 macro=vec3(.19,.158,.092)*band((angle-.335)/.021);
        macro+=vec3(.155,.121,.077)*band((angle-.166)/.093);
        macro-=vec3(.138,.119,.067)*band((angle-.271)/.024);
        macro-=vec3(.132,.126,.119)*band((angle+.039)/.082);
        macro-=vec3(.054,.049,.041)*band((angle+.147)/.029);
        macro+=vec3(.126,.089,.057)*band((angle+.247)/.067);
        macro+=vec3(.097,.06,.041)*band((angle+.113)/.016);
        macro+=vec3(.086,.082,.072)*band((angle+.496)/.064);
        macro-=vec3(.092,.078,.064)*band((angle+.373)/.086);
        macro-=vec3(.052,.055,.042)*band((angle+.524)/.049);
        macro-=vec3(.053,.041,.036)*band((angle-.11)/.029);
        macro-=vec3(.144,.124,.098)*band((angle-.307)/.022);
        macro-=vec3(.041,.032,.064)*band((angle-.262)/.023);
        macro+=vec3(.036,.042,.026)*band((angle-.174)/.027);
        macro+=vec3(.021,.012,.005)*band((angle-.198)/.017);
        macro+=vec3(.058,.067,.049)*band((angle-.058)/.026);
        c+=lip*(bands+nearWall*macro);
        // The bright moving line is a glint from the rear handrail. Find
        // the reflected height on the tube. Its curved end turns down
        // slightly as the reflection approaches the wall.
        float depth=${(D.front-D.rear-.068).toFixed(4)}/max(.104,-eye.z);
        float centreX=${(COP.x+.144).toFixed(4)}+(.144-cop.x-eye.x)*depth;
        float spread=abs(centreX);
        float end=smoothstep(.48,.763,spread)*(1.-smoothstep(.791,1.033,spread));
        float dy=p.y-eye.y*depth-(${D.rail}-.011-.069*end)+.002*brush.x;
        dy-=.005*band((centreX+.611)/.064);
        float radius=.0031+.006*nearWall+.37*fwidth(dy);
        float glint=band(dy/radius)*(.44+.56*smoothstep(.109,.15,cop.x));
        // Horizontal brushing spreads the dimmer glint even past the
        // ends of the rail. A fainter line from the mirror trim lies
        // just above it with the dark band of hardware between them.
        float visible=(1.-.543*smoothstep(.621,.776,spread))*(1.-smoothstep(1.107,1.488,spread));
        float trim=.73*band((dy-.163)/(.0037+radius))+.36*band((dy-.115)/(.0046+radius));
        float shade=band((dy-.136)/.084);
        c+=vec3(.322,.283,.264)*lip*glint*visible*(1.-.61*nearWall);
        c+=vec3(.063,.062,.064)*lip*(trim-.42*shade)*visible*(1.-nearWall);
      }
      float level=traceLevel(cop);
      if(p.y>1.325 && p.y<2.02 && cop.x<.198 && -eye.z>.592) {
        float plate=1.-smoothstep(.084,.089,abs(cop.x));
        float folded=(1.-plate)*(1.-smoothstep(.107,.111,abs(cop.x)));
        vec3 lamps=riserLights(cop.x,v,bend,folded);
        // The intercom darkens the adjacent strip of steel. It breaks
        // up the image gradually above the two round service locks.
        float shade=smoothstep(1.565,1.632,p.y)*(1.-smoothstep(1.724,1.8,p.y));
        lamps*=1.-.301*shade*plate;
        lamps*=mix(1.,ring,plate);
        lamps*=1.-.13*contact(cop-vec2(0.,1.673),vec2(.058,.086),.004);
        vec2 grainY=textureLod(grain,cop*vec2(.636,.088),max(0.,level-2.)).gb-.5;
        vec2 wear=textureLod(grain,cop*vec2(.207,.042),0.).gb-.5;
        lamps+=.029*fine.y+.022*broad.y+.018*brush.x+.027*wear.y+.038*grainY.x;
        float visible=smoothstep(.592,.864,-eye.z)*(1.-smoothstep(.514,.782,abs(v.x)));
        visible*=smoothstep(1.325,1.486,p.y)*(1.-smoothstep(1.924,2.02,p.y));
        visible*=1.-.159*plate;
        c=mix(c,lamps,visible);
      }
      c *= 1.-.14*band((abs(cop.x)-.109)/.003)*onPlate;
      c += .063*band((abs(cop.x)-.086)/.0032)*onPlate;
      c += vec3(.076,.056,.038)*band((s+.438)/.215)*band(cop.x/.091);
      if(p.y<.97 && abs(cop.x)<.1) {
        // The small hatch is reglazed with a darker, slightly mottled
        // sheet. Finger oil collects just below the folded pull.
        if(p.y>${hatch.base} && p.y<${hatch.pull} && abs(cop.x)<.054 && p.z<${D.front-.014}) {
          float dy=p.y-${hatch.base};
          vec2 rub=textureLod(grain,cop*.106+.002*broad.xy,0.).gb-.5;
          vec3 low=vec3(.231,.213,.196)+.319*dy;
          low+=.023*rub.x+.017*fine.x+.012*broad.y;
          low+=.022*band((v.y-.452)/.045);
          low+=.038*band((p.y-${hatch.pull-.028})/.01)*band((cop.x-.012)/.027);
          low-=.017*band((dy-.083)/.036)*band((cop.x+.014)/.013);
          low+=vec3(.106,.081,.053)*band((dy-.0017)/.0015);
          low*=1.-.44*exp(-max(0.,${hatch.pull}-p.y)/.007);
          c=low;
        } else {
          c+=vec3(.008,.017,.021)*smoothstep(.36,.722,p.y);
        }
        float oblique=smoothstep(.48,.686,abs(v.x))*(1.-smoothstep(.392,.727,-eye.z));
        float shade=oblique*(1.-smoothstep(.912,.956,p.y));
        vec3 low=vec3(.098,.084,.079)+.084*band((p.y-.828)/.09);
        low+=vec3(.082,.038,.016)*band((cop.x+.041)/.029)*band((cop.y-.899)/.041);
        c=mix(c,low,shade*(1.-smoothstep(.081,.097,abs(cop.x))));
      }
      if (p.z<${hatch.lip+.002} && abs(cop.y-${hatch.pull})<.008) {
        float t=(cop.y-${hatch.pull})/.0032;
        c=vec3(.397,.384,.349)+.119*t+.48*band((t-.431)/.517)+.068*fine.x;
        c+=.087*band((r.x-.198)/.093);
      }
      // A patch of adhesive from an earlier cover sheet.
      if (abs(cop.y-1.464)<.048) {
        vec2 u=cop-vec2(-.0844,1.454);
        vec2 g=field(u*.639);
        float speck=noiseAt(u*2.4+g*.0014);
        float tape=band((u.y-.0161+.061*u.x+.00035*g.y)/.00032)*band((u.x-.012)/.041);
        float residue=vignette(u,vec2(.0039,.0126));
        residue+=.31*vignette(u-vec2(.006,-.003),vec2(.009,.005));
        residue+=.362*vignette(u-vec2(.001,.005),vec2(.0013,.007));
        float glue=smoothstep(.616,1.253,residue+.98*g.x+1.62*speck);
        c+=vec3(.263,.228,.196)*glue*(.84+1.14*g.y)*(.16+.79*residue);
        c-=.149*band((u.x-.003+.0008*g.y)/.00069)*band((u.y-.002)/.004);
        c+=.238*vignette(u-vec2(.013,.0082),vec2(.00067,.0012));
        c+=.182*vignette(u-vec2(.0106,.0047),vec2(.00049,.00068));
        c+=.213*vignette(u-vec2(.0059,.0049),vec2(.00063,.00067));
        c+=.147*band((u.x+.0064+.00061*g.y)/.00072)*band((u.y+.011)/.0087);
        c+=tape*(.102+.113*speck);
        c+=vec3(.231,.193,.133)*vignette(u-vec2(-.0034,.016),vec2(.0014,.0011));
        c-=.037*band((u.y-.0166+.061*u.x)/.00023)*band((u.x-.012)/.032);
      }
      if (abs(cop.y-1.495)<.084) {
        float oil=dab(cop-vec2(-.049,1.477),vec2(.722,.683),vec2(.75),level);
        oil+=.48*dab(cop-vec2(.039,1.544),vec2(.912,-.531),vec2(.25,.75),level);
        c+=oil*(.091-.183*c.g+.037*band((r.y-.131)/.067));
      }
      if(abs(cop.y-1.184)<.052 && cop.x>.112) {
        float oil=dab(cop-vec2(.132,1.196),vec2(.935,-.392),vec2(.25),level);
        oil+=.77*dab(cop-vec2(.151,1.188),vec2(.885,-.314),vec2(.75,.25),level);
        c+=oil*(.134-.217*c.g);
      }
    } else {
      vec2 offset=vec2(p.x-${wallet.x},min(abs(p.y-${wallet.notice}),abs(p.y-${wallet.record})));
      c *= 1.-.27*contact(offset,vec2(${wallet.width/2},${wallet.height/2}),.0064);
      c *= 1.-.19*contact(p.xy-vec2(${wallet.cardX},${wallet.cardY}),vec2(.077,.078),.006);
    }
  }
  // Two bands cross on the wing with the inspection certificate. The
  // higher reflection almost grazes the folded side, where the repeated
  // image in the side mirror travels in the other direction.
  bool cap=p.y>${D.carH-.005} && n.y<-.8;
  float folded=max(0.,${D.front}-p.z);
  vec3 q=p;
  if(cap) q+=v*(folded/min(-.367,v.z));
  float seam=${D.doorW/2+.016};
  if(abs(q.x)>seam && p.y>1.936 && (n.z<-.76||cap)) {
    float side=clamp((abs(q.x)-seam)/(${D.carW/2}-seam),0.,1.);
    float h=p.y+.32*bend;
    float corner=step(0.,p.x);
    float face=h+.049*(v.y+.5)-.025*side;
    float low=h+.34*(v.y+.434)-.084*side;
    face+=.004*(1.-side);
    float taper=.009+.013*(1.-side);
    float bright=1.-smoothstep(taper-.007,taper+.007,abs(face-2.152));
    float warm=1.-smoothstep(.006,.021,abs(low-2.055));
    if(p.x<0.) {
      float grazing=1.-smoothstep(-.18,.03,v.x);
      float turn=.021*smoothstep(.109,.227,v.x+(p.x+.47)*.739);
      face=h-.094*(v.y+.498)-.001*side-.006*grazing-turn;
      low=h-.07*(v.y+.45)-.004*side-.013*grazing-.62*turn;
      bright=.932*(1.-smoothstep(.017-.006*side,.031-.007*side,abs(face-2.130)));
      warm=.467*(1.-smoothstep(.016,.032,abs(low-2.049)));
    }
    float hot=smoothstep(.55,.92,side);
    float shade=smoothstep(.0,.241,${D.carH}-h);
    vec3 wing=vec3(.169,.163,.167)+vec3(.541,.487,.458)*shade;
    wing*=1.-.342*side*band((h-2.186)/.12);
    wing+=vec3(.197,.118,.041)*band((face-2.227)/.023)*(1.-side);
    wing+=vec3(.491,.334,.106)*bright*(1.-.568*hot);
    wing+=vec3(.351,.226,.056)*warm*(.77+.99*hot)*(1.-.479*bright);
    wing+=vec3(.164,.129,.077)*band((low-2.026)/.013)*corner;
    wing-=vec3(.082,.069,.06)*band((side-.54)/.174)*bright*corner;
    wing+=vec3(.113,.092,.059)*band((side-.214)/.137)*band((face-2.172)/.015)*corner;
    if(p.x<0.) {
      float crossImage=h-.065*(v.y+.44)-.109*side;
      float echo=1.-smoothstep(.008,.021,abs(crossImage-2.007));
      float crossing=.29+.54*smoothstep(.021,.767,side);
      wing=mix(wing,vec3(.997,.853,.596),crossing*echo);
      wing+=vec3(.074,.046,.016)*band((low-2.043)/.059);
      wing-=vec3(.044,.043,.072)*band((low-2.027)/.069);
      wing+=vec3(.119,.085,.032)*band((face-2.211)/.021)*(1.-side);
      wing+=vec3(.094,.063,.026)*band((face-2.126)/.032);
      wing+=vec3(.127,.114,.097)*band((h-2.196)/.076);
      wing+=.037*noiseAt(p.xy*vec2(1.814,.076));
    }
    wing+=vec3(.054,.092,.142)*band((h-2.009)/.026);
    wing+=vec3(.063,.067,.081)*band((h-1.989)/.026);
    wing+=.027*noiseAt(p.xy*vec2(.067,2.497));
    wing*=1.-.173*vignette(p.xy-vec2(.652,${D.carH}),vec2(.114,.139));
    wing+=mix(.113,.266,corner)*band((side-.007)/.006)*band((h-2.126)/.097);
    wing-=.218*vignette(p.xy-vec2(.514,2.151),vec2(.0016,.0026));
    if(cap) {
      float d=${D.front}-p.z;
      wing+=.135+.079*smoothstep(.026,.162,d);
      wing*=1.-.116*band((d-.006)/.0041);
    }
    float incidence=smoothstep(.112,.302,-v.y);
    float returnHeight=mix(1.988,2.046,corner);
    c=mix(c,wing,smoothstep(1.938,returnHeight,h)*incidence);
  }
  // Trace the reflected edge light and the wide opal diffuser upward to
  // the soffit. Over the folded edge they stretch out and lose contrast.
  if (p.y >= ${D.doorH.toFixed(4)}-.006 && abs(q.x) <= seam && (N.z<-.8||cap)) {
    float ceiling=clamp(${D.carH}-q.y,-.081,.27);
    float u=q.x+(.013+.632*ceiling)*r.x;
    // A slight curl shifts the brightest part of the opal reflection.
    // Its upper edge spreads onto the folded cap above the indicator.
    float upper=smoothstep(2.132,2.259,q.y);
    float turn=smoothstep(2.285,2.386,q.y);
    float strip=q.x+.054-.016*upper+(.081-.033*upper-.132*turn)*r.x;
    float scale=mix(.181,.247,upper);
    float dx=strip/scale;
    float penumbra=.0071+.031*smoothstep(2.252,2.331,q.y);
    float soft=exp(-dx*dx*(1.+.265*(1.-upper)*dx*dx));
    c=mix(vec3(.423,.412,.408),vec3(.141,.151,.175),upper);
    c+=mix(vec3(.491,.53,.564),vec3(.842,.852,.857),upper)*soft;
    c-=vec3(.083,.084,.067)*band((q.x+.329-.068*r.x)/.047);
    c-=vec3(.064,.053,.034)*band((strip-.209)/.039)*(1.-upper);
    c+=vec3(-.008,.008,.022)*band((strip-.201)/.074);
    float amber=1.-smoothstep(.038-penumbra,.039+penumbra,abs(u-.391));
    float rim=q.y-2.293;
    float lid=1.-.333*smoothstep(-.0018,.0034,rim)-.492*smoothstep(.008,.091,rim);
    vec3 bulbs=mix(vec3(.544,.358,.118),vec3(.779,.562,.276),upper);
    c+=bulbs*(.642*amber+.358*band((u-.391)/.059))*lid;
    c+=vec3(.284,.169,.082)*band((u+.484)/.079);
    c+=vec3(.097,.086,.061)*band((q.x-.311)/.045)*band((q.y-2.184)/.077);
    c+=vec3(.08,.092,.1)*band((q.x+.392)/.08)*band((q.y-2.21)/.042);
    c+=.037*band((q.y-2.118)/.019);
    c+=vec3(.054,.046,.026)*band((rim-.012)/.039)*(1.-.664*soft);
    c-=.056*band((u-.413)/.036)*smoothstep(-.037,.032,rim);
    c+=.082*band(rim/.0019)*(.82-.68*amber);
    c+=.018*noiseAt(xy*vec2(6.2,.062))+.013*noiseAt(xy*vec2(.64,.013));
    c+=.024*noiseAt(p.xy*vec2(.147,2.278))+.016*noiseAt(p.xy*.631);
    if(cap) {
      c=mix(c*1.511,vec3(.393,.406,.434),smoothstep(.016,.163,folded));
    }
    c *= 1.-.19*exp(-max(0.,p.y-${D.doorH.toFixed(4)})/.014);
    // Rounded lower hem on the transom turns away from the lights.
    float hem=1.-smoothstep(.0047,.0087,p.y-${D.doorH.toFixed(4)});
    c=mix(c,vec3(.351,.338,.342)+.022*broad.x,hem*.92);
    c -= .099*contact(vec2(p.x,p.y-${D.ledY-.002}),vec2(${D.ledW/2},${D.ledH/2}),.0021);
    c *= 1.-.34*vignette(vec2(p.x+.008,p.y-${D.doorH+.022}),vec2(.0016,.004));
    c *= 1.-.163*band((p.y-${D.doorH}-.0011)/.0017);
    c+=.214*band((abs(q.x)-seam+.0028)/.0018);
  }
  // Include the footprint of an edge pixel. A multisample centre can
  // fall outside this 3 mm return even when one sample is inside it.
  if(p.y>${D.carH-.012} && p.z<${D.front-.005} && n.y>-.8)c=vec3(.209,.201,.204);
  float jamb=abs(p.x)-${D.doorW/2};
  if(p.x>0. && p.y<2.02 && jamb>.015 && n.z<-.81) {
    float under=band((v.y+.051)/.216);
    c-=vec3(.229,.193,.143)*under*band((p.y-1.578)/.386);
    c-=.128*band((v.y+.339)/.017);
    c+=vec3(.071,.083,.108)*band((v.y+.238)/.033);
    c+=.028*noiseAt(p.xy*vec2(.053,.684));
  }
  if (abs(p.y-${D.doorH.toFixed(4)})<.001 && abs(p.x)<${D.doorW/2} && N.y<-.8) {
    float z=p.z-(${D.front});
    c=vec3(.433,.404,.414)+.011*fine.y;
    c+=.095*band((z-.0045)/.0042);
    c*=1.-.423*smoothstep(.008,.031,z);
    c-=.101*band((z-.0014)/.0019);
  }
  if (p.y>${D.doorH} && p.z>${D.carDoorZ-.009}) {
    float z=p.z-(${D.carDoorZ});
    c=vec3(.287,.269,.255)+.064*brush.y;
    c+=.122*band((z-.006)/.0048)+.082*band((z-.047)/.0018);
  }
  float edge = max(0., ${D.carW/2}-abs(p.x));
  c *= (.73+.27*occ) * (1.-.29*exp(-edge/.019));
  c *= .66+.34*abs(n.z);
  if(p.z<${D.front-.0032} && p.z>${D.front-.011} && p.x>.45 && p.y>1.14 && p.y<1.846) {
    float dy=p.y-(p.y>1.49?${wallet.record}:${wallet.notice});
    float dx=abs(p.x-${wallet.x});
    vec2 inset=vec2(${wallet.width/2}-dx,${wallet.height/2}-abs(dy));
    float rim=min(inset.x,inset.y);
    float light=smoothstep(.02,.41,1.74-p.y);
    vec3 dull=vec3(.546,.557,.583)-vec3(.15,.16,.162)*light;
    dull+=.16*smoothstep(.041,.201,-v.y)+.037*broad.x+.033*brush.y;
    dull+=.12*band((v.y+.263)/.052);
    dull+=.09*band((rim-.0012)/.00058);
    dull-=.133*band((dx-${wallet.paperWidth/2}-.0017)/.0011);
    dull*=1.-.58*smoothstep(.005,.007,p.z-(${D.front-.01}));
    c=mix(dull,c,.121)*(.54+.46*abs(n.z)+.32*max(0.,n.y));
  }
  if (p.y<.05) {
    c = c*vec3(1.18,.76,.72)+.041*band((p.y-.036)/.004);
    if (p.z<${D.front}) c+=vec3(.192,.071,.053)*(.877+.123*abs(n.z));
    if(n.z>.87&&p.z<${D.rear+.011}) {
      float shade=1.-smoothstep(.687,1.217,p.z+eye.z);
      c*=vec3(1.)-shade*vec3(.157,.088,.02);
      c*=1.-.108*band((p.y-.032)/.006)*shade;
      c+=.015*band((p.y-.017)/.0011)*broad.y;
      c+=.024*brush.y+.014*fine.x;
      c-=vec3(.016,.038,.044)*shade*smoothstep(.19,.634,-eye.z-p.z);
      c+=.028*band((p.z+eye.z-.472)/.237);
    } else if(abs(n.x)>.93) {
      c+=vec3(.069,.032,.033)*(.402+.598*smoothstep(-.872,.633,eye.z))*(1.-.831*smoothstep(.39,1.208,p.z+eye.z));
      c+=.037*band((p.y-.036)/.0038);
    }
    c*=1.-.536*smoothstep(.283,1.262,p.z+eye.z)*smoothstep(.19,.686,lobbyLight);
  }
  c += .128*fold*abs(n.z)*band((s-.39)/.146)*band(sin(s*107.)/.44);
  if (abs(n.x)>.9 && abs(p.x)<.46) {
    float z=p.z-(${D.front});
    c+=.14*band((z-.0035)/.0026);
    c*=1.-.31*smoothstep(.009,.028,z);
  }
  if (abs(jamb-.008)<.0081 && p.y<${D.doorH} && n.y<.8 && abs(p.z-(${D.front}))<.03) {
    float t=clamp(jamb/.016,0.,1.);
    float high=smoothstep(1.309,1.967,p.y);
    float grazing=smoothstep(.062,.397,abs(v.x));
    vec3 lip=mix(vec3(.38,.351,.342),vec3(.569,.543,.526),high);
    lip+=.018*brush.x+.016*fine.x+.019*broad.x;
    lip+=.263*band((t-.89)/.079)*(.39+.61*high);
    lip+=.086*band((v.y+.227)/.218);
    lip-=.093*band((t-.218)/.281);
    lip-=.097*band((p.y-${D.doorH})/.032);
    float turn=smoothstep(.001,.025,p.z-(${D.front}));
    if (abs(n.x)>.92)lip*=.934-.193*turn;
    if(p.x<0.) {
      // The brushed face continues to a narrow, polished turn into
      // the return. The far edge sees a softer image of the laminate.
      float far=smoothstep(.467,.747,-eye.z);
      float polished=1.-smoothstep(.0006,.0026,jamb);
      vec3 returnLight=mix(vec3(.283,.277,.28),vec3(.497,.492,.499),smoothstep(.522,1.619,p.y));
      returnLight+=.021*brush.y+.019*broad.y+.014*fine.x;
      returnLight+=.098*band((v.y+.219)/.119);
      returnLight+=.104*band((p.z-(${D.front+.002}))/.0048);
      returnLight*=1.-.047*turn;
      float weight=mix(.149+.631*grazing,polished,far);
      c=mix(c,mix(lip,returnLight,far),weight);
    } else c=mix(c,lip,.962);
    // The diagonal joint meets the turned hem on the header.
    float cut=p.y-${D.doorH}+.018*(1.-t);
    c=mix(c,vec3(.296,.274,.26),.76*smoothstep(-.001,.001,cut));
    c+=.182*band((t-.945)/.067)*high*(p.x>0.?1.:.126);
  }
  outputSRGB(c);
}`;

// Narrower lobes on round and bevelled brightwork. Their lower halves
// pick up a conspicuous strip of red pile and deep shadow beneath the rail.
const steel = `
uniform float lobbyLight;
uniform float opening;
uniform float gap;
float filteredBand(float x,float dev,float variance) {
  float w=dev*dev+variance;
  return dev*inversesqrt(w)*exp(-x*x/w);
}
vec3 railChrome(vec3 n,vec3 v) {
  // Project onto the cross section of the tube. This coordinate changes
  // almost linearly across a pixel even at a grazing angle. Integrate
  // narrow light strokes against that footprint before shading the rail.
  float t=dot(n.yz,normalize(vec2(v.z,-v.y)));
  float width=fwidth(t);
  float variance=width*width*.167;
  float slope=v.x*inversesqrt(max(.081,1.-v.x*v.x));
  float u=p.x-1.49*slope;
  float steep=smoothstep(.164,.412,v.y);
  float high=filteredBand(t-.491+.327*v.y,.249-.036*steep,variance);
  float lamp=filteredBand(t-.069+.267*v.y,.062,variance);
  float lip=filteredBand(t-.81+.228*v.y,.072,variance);
  float carpet=1.-smoothstep(-.841-.31*width,-.23+.31*width,t+.17*v.y);
  float glaze=band((u+.09)/.398)+.54*band((u+.923)/.192);
  float warm=band((abs(u)-.544)/.084)+.88*band((u+.821)/.053);
  vec3 c=mix(vec3(.498,.493,.472),vec3(.241,.112,.129),carpet);
  c+=vec3(.181,.167,.153)*high;
  c+=vec3(.087,.215,.308)*glaze*high;
  c+=vec3(.073,.021,-.033)*warm*high;
  c+=vec3(.142,.137,.133)*lip;
  c+=vec3(.199,.203,.235)*lamp;
  c+=vec3(.157,.112,.037)*lamp*warm;
  c+=vec3(.121,.153,.206)*lamp*glaze;
  c+=.417*band((u+.029)/.129)*high;
  // Project three staggered spots from the two overhead rows onto the
  // curved top of the tube. The nearer wall mirror repeats the last one.
  float crown=t-.526+.421*v.y;
  float key=band((abs(p.x-1.458*slope)-${lamps.x})/.068);
  float tip=band((abs(p.x-1.742*slope)-${lamps.x})/.054);
  float ghost=band((abs(p.x-1.672*slope)-${D.carW-lamps.x})/.111);
  c+=vec3(.723,.542,.096)*key*filteredBand(crown-.096,.092,variance);
  c+=vec3(.714,.475,.062)*tip*filteredBand(crown+.082,.102,variance);
  c+=vec3(.587,.407,.022)*ghost*filteredBand(crown,.088,variance);
  c+=vec3(.216,.238,.288)*filteredBand(t-.431+.248*v.y,.046,variance);
  c+=vec3(.101,.108,.137)*filteredBand(t-.252+.116*v.y,.027,variance);
  c+=vec3(.193,.192,.163)*band((abs(p.x)-.616)/.075)*(1.-high);
  c-=.108*filteredBand(t-.644+.236*v.y,.073,variance)*glaze;
  c-=.134*filteredBand(t+.341+.218*v.y,.163,variance)*(.234+.766*glaze);
  c+=vec3(.04,.02,.031)*filteredBand(t+.93,.11,variance);
  // Seen steeply from above, the top curve images the dark bridge
  // between the two lamps and the black band at the mirror foot.
  c-=steep*.137*filteredBand(t-.131,.227,variance);
  c-=steep*.119*filteredBand(t+.106,.176,variance);
  c-=steep*.139*filteredBand(t-.712,.104,variance);
  c+=steep*.264*filteredBand(t-.626,.056,variance);
  c+=filteredBand(t-.877,.027,variance)*vec3(.166,.209,.284);
  c+=.174*filteredBand(t-.394,.031,variance)*band((u-1.149)/.473);
  // Pale paint, and then the red floor, disappear in the rounded end.
  // The bright pin just under it is the side wall support seen in the tube.
  float end=smoothstep(.463,.587,abs(p.x));
  float tail=band((abs(p.x)-.628)/.081);
  c+=vec3(-.028,.038,.108)*end*high;
  c-=.091*filteredBand(t-.692,.114,variance)*end;
  c+=.213*filteredBand(t-.393,.062,variance)*tail;
  c-=vec3(.039,.067,.089)*smoothstep(1.56,2.56,eye.z);
  c-=steep*.061;
  c+=vec3(.034,.051,.078)*filteredBand(t+.267,.227,variance);
  c*=1.-.082*filteredBand(t+.974,.081,variance);
  float polish=band((abs(p.x)-.672)/.00093)+.618*band((abs(p.x)-.664)/.0014);
  c*=1.-.159*polish;
  c+=.028*noiseAt(vec2(p.x*.128,t*.041));
  c+=.012*noiseAt(vec2(p.x*.44,t*.012));
  float far=smoothstep(1.682,2.578,eye.z);
  c+=vec3(.123,.092,.062)*filteredBand(t-.171,.178,variance)*(.68+.34*far+.528*steep);
  c+=vec3(.107,.091,.087)*filteredBand(t-.741,.154,variance)*(1.-.76*far);
  c+=vec3(.05,.033,.034)*filteredBand(t+.729,.129,variance)*(1.-far);
  c+=vec3(.032,.071,.102)*band((eye.z-2.166)/.317);
  c+=vec3(.082,.036,-.017)*band((abs(u)-.932)/.183)*high;
  c-=.086*filteredBand(t-.411,.088,variance)*band((abs(u)-.766)/.114);
  c+=vec3(.157,.126,.054)*filteredBand(t-.55,.061,variance)*band((abs(u)-.766)/.126);
  c-=.093*tail*filteredBand(t-.108,.236,variance);
  c+=vec3(.137,.244,.202)*band((abs(p.x)-.568)/.073)*filteredBand(t+.663,.316,variance)*(1.-far);
  c-=.061*filteredBand(t+.36,.229,variance)*(1.-end);
  c+=vec3(.096,.068,.056)*filteredBand(t+.092,.067,variance);
  // Cool light from the landing cuts across the warm spots of the two
  // cab lamps. The bright area narrows at each end as the leaves meet.
  float lobby=smoothstep(.0,.4,lobbyLight)*far;
  float run=band((u-.342)/.127)+band((u-.672)/.104);
  run+=band((u-1.049)/.103)+.73*band((u-1.314)/.154);
  c+=vec3(.421,.391,.387)*filteredBand(t-.39,.146,variance)*lobby*run;
  c-=vec3(.213,.139,-.061)*lobby*high*(key+tip+ghost);
  c-=vec3(.046,.055,.078)*lobby*filteredBand(t-.608,.332,variance);
  c+=vec3(.044,.026,.019)*filteredBand(t+.202,.18,variance)*(1.-steep);
  return c;
}
void main() {
  vec3 n = normalize(N), v = normalize(eye);
  vec3 r = reflect(-v,n);
  vec2 xy = vec2(p.x+p.z,p.y);
  float e = r.y;
  vec3 c = mix(vec3(.314,.119,.101),vec3(.618,.591,.566),smoothstep(-.89,-.22,e));
  c -= vec3(.268,.228,.194)*band((e-.091)/.14);
  c -= vec3(.161,.127,.099)*band((e-.624)/.132);
  c += vec3(.243,.266,.276)*band((e-.41)/.23);
  c += vec3(.43,.441,.411)*band((e-.885)/.19);
  c += vec3(.381,.321,.293)*band((e-.243)/.068);
  float strip = abs(.25*r.x+p.x*.84+r.z*.17);
  c += .119*band((strip-.49)/.121)-.147*band((strip-.162)/.146);
  if (st.x<1.9 && abs(p.x)>${D.carW/2-.006} && p.z>${D.front-.006} && p.y>${D.mirror-.017}) {
    float rim=${D.carW/2}-abs(p.x);
    float t=p.z-(${D.front});
    c=vec3(.332,.286,.231)+.153*band((v.y+.294)/.216);
    c-=.158*smoothstep(.15,.502,v.y);
    c+=.109*band((t+.0032)/.00061)+.213*band((rim-.0028)/.00044);
    c-=.084*band((t+.0021)/.00041);
    float close=1.-smoothstep(.148,.236,-eye.z);
    c=mix(c,vec3(.148,.137,.131)+.536*smoothstep(-.116,.166,-v.y),close);
    c+=close*vec3(.229,.167,.114)*band((v.y-.35)/.142);
    c+=close*.208*band((v.y-.127)/.032);
    if(p.x<0.) {
      float far=smoothstep(.46,.861,-eye.z);
      float shadow=1.-smoothstep(1.243,1.647,p.y);
      c=mix(c,c*vec3(.612,.679,.788),far*(.71+.29*shadow));
      c-=far*.064*shadow*band((v.y-.228)/.094);
      c+=far*.056*band((v.y-.117)/.018);
    }
  } else if(st.x<1.9 && abs(p.x)>${D.carW/2-.009} && p.z<${D.rear+.009} && p.y>${D.mirror-.013}) {
    // The small rear angle faces itself in the seam. Above eye level
    // it reflects the darker part of the ceiling between the fixtures.
    float seam=min(${D.carW/2}-abs(p.x),p.z-(${D.rear}));
    c=vec3(.279,.274,.256)+.096*band((v.y-.061)/.127);
    c+=vec3(.312,.237,.161)*band((v.y+.327)/.055);
    c+=vec3(.13,.162,.176)*band((v.y-.276)/.183);
    c+=.173*band((seam-.0069)/.0011);
    c*=.47+.53*smoothstep(.0002,.0023,seam);
  } else if (st.x>1.9) {
    float up = max(0.,n.y);
    bool back=p.z-(${D.rear})<${D.carW/2}-abs(p.x);
    float u=back?p.x-1.73*v.x:p.z+${-(D.front+D.rear)*.5}-1.73*v.z;
    float light=band((v.y-.165)/.203);
    float screen=band((u+.286)/.124)+.23*band((u+.113)/.188);
    float pale=band((abs(u)-.621)/.107);
    c=mix(vec3(.227,.202,.194),vec3(.533,.498,.461),light);
    c+=vec3(.123,.206,.289)*light*screen;
    c+=vec3(.021,.011,-.009)*light*pale;
    c+=vec3(-.059,-.016,.027)*light*band((u-.147)/.248);
    c+=vec3(-.042,-.021,.013)*band((u-.512)/.713)*(1.-light);
    c+=vec3(.172,.117,.137)*band((u+.463)/.389)*(1.-light);
    c-=vec3(.056,.019,.007)*band((u-.002)/.289)*(1.-light);
    c+=vec3(.089,.118,.151)*band((u-1.136)/.26)*(1.-light);
    float dy=p.y-${D.mirror};
    float variance=fwidth(dy)*fwidth(dy)*.167;
    float corner=min(p.z-(${D.rear}),${D.carW/2}-abs(p.x));
    float span=back?${D.carW/2}-abs(p.x):p.z-(${D.rear});
    // Window reflections in this folded skirt slide at a slightly
    // different rate to their counterparts in the mirror just above.
    if(back) {
      float pane=band((u-1.262)/.224)*smoothstep(-.017,.062,v.y);
      c+=vec3(.216,.281,.329)*pane*light;
      c+=vec3(.071,.058,.046)*light*band((u+.841)/.262)*band((v.y-.064)/.087);
      c+=.092*light*band((v.y-.058)/.019)*band((u-.271)/1.072);
      c+=.109*light*band((u-.039)/.229)*band((v.y-.061)/.014);
      c-=.109*light*band((v.y-.23)/.081)*band((u+.783)/.238);
      c-=.108*smoothstep(2.174,2.864,eye.z);
    } else {
      c+=vec3(.118,.132,.154)*light*band((u+1.943)/.598);
      c+=vec3(.418,.403,.391)*light*band((u+1.381)/.34)*band((v.y-.277)/.109);
      c-=.233*light*band((u+1.939)/.181)*band((v.y-.237)/.111);
      c-=.103*smoothstep(2.039,2.543,eye.z);
      float spark=smoothstep(1.671,2.534,eye.z);
      c+=vec3(.081,.252,.369)*spark*band((u+2.094)/.028);
      c+=vec3(.241,.204,.058)*spark*band((u+2.156)/.027);
      c+=vec3(.106,.147,.431)*spark*band((u+1.989)/.022);
    }
    c+=.041*light*band((dy-.003)/.009);
    c+=.031*noiseAt(vec2((p.x+p.z)*.019,p.y*3.84));
    c+=(.464-.236*light+.112*band((v.y-.073)/.044))*filteredBand(dy-.0102,.00124,variance);
    c-=(.094+.11*light)*filteredBand(dy+.0106,.00162,variance);
    vec3 edge=vec3(.639,.641,.592)+.105*band(v.z/.54);
    edge-=.157*band((corner-.0014)/.0014);
    edge+=vec3(.177,.19,.221)*band((corner-.0052)/.0017)*band((u+.51)/.732);
    c=mix(c,edge,up);
    c+=(.15-.068*light)*filteredBand(dy-.0109,.00081,variance);
    c*=1.-.472*exp(-max(0.,span-.004)/.021);
    c *= 1.-.47*max(0.,-n.y);
  } else if (abs(p.y-${hatch.barrel})<.007 && abs(p.x-(${COP.x}))<.007 && p.z>${D.front-.024}) {
    vec2 q=p.xy-vec2(${COP.x},${hatch.barrel});
    float d=length(q), a=atan(q.x,q.y);
    c=vec3(.491,.461,.427)+.131*sin(a*2.-.72+v.y)-.197*band((d-.0056)/.00053);
    c+=.23*band((d-.0063)/.00032);
    c+=.029*sin(d*7231.);
    c*=.37+.63*abs(n.z);
  } else if (abs(p.y-${lockY})<.02 && abs(abs(p.x-(${COP.x}))-.031)<.02 && p.z>${D.front-.024}) {
    // Spun chrome key barrels pick up concentric machining marks,
    // fingerprints and the dark outline of the keyway.
    vec2 q=vec2(abs(p.x-(${COP.x}))-.031,p.y-${lockY});
    float d=length(q);
    float ang=atan(q.x,q.y);
    float rings=sin(d*9481.+1.72*sin(ang));
    float cr=field(q*2.12).x;
    c = mix(c*.75,vec3(.43,.423,.417),.21);
    if (d<.00768 && n.z<-.5) {
      c = vec3(.67,.669,.662) + .014*rings+.063*cr;
      c += vec3(.262,.263,.272)*band((ang-v.y*1.8-.68)/.603);
      c -= .286*band((ang+v.x*1.6+1.22)/.482);
      c += .164*band((e+.13)/.22);
      c -= .273*band((d-.007)/.00051);
      // Follow the turned slot on each cylinder. The rim beside it
      // is worn bright where the shoulders of a key have rubbed it.
      float angle=p.x>${COP.x}?${lockTurn[0]}:${lockTurn[1]};
      vec2 slot=vec2(q.x*sign(p.x-(${COP.x})),q.y);
      slot=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*slot;
      float bulb=length(slot-vec2(0.,.0016))-.00225;
      float stem=max(abs(slot.x)-.000785,abs(slot.y)-.0047);
      float edge=min(bulb,stem);
      c*=1.-.61*band(edge/.00072);
      c+=.157*band((edge-.0012)/.00044)*(.69+.31*sign(slot.x));
      c+=.065*band((slot.x+.0032+.053*slot.y)/.00046)*band((slot.y+.003)/.0027);
      c-=.052*band((slot.x-.0029+.36*slot.y)/.00027);
      c-=.118*band((d-.0061)/.00074);
    }
    c += .029*rings+.061*cr;
    c+=vec3(.233,.287,.314)*band((v.y+.337)/.118)*(.64+.36*band((d-.008)/.003));
    c*=.773+.227*(1.-smoothstep(.38,1.081,length(eye)));
  } else if (p.x>${access.x} && p.y<1.01) {
    c=vec3(.476,.451,.411)+.216*n.y+.271*band((e-.539)/.265);
    c+=vec3(.223,.216,.218)*band((n.y-.14)/.107)*band(n.z/.137);
  } else if (p.z>${D.front-.041} && p.x<-.521) {
    c = c*.659+.017;
    c += .179*band((e+.53)/.143);
    if (abs(p.y-${hatch.pull+.002})<.0026 && p.z<${hatch.lip+.003}) {
      float aa=.00092+.42*fwidth(p.y);
      c=vec3(.489,.448,.412)+.376*band((p.y-${hatch.pull+.0028})/aa);
    }
  } else if (p.z<${D.rear+.096} && abs(p.y-${D.rail})<.04) {
    vec3 tube=railChrome(n,v);
    if (p.z>${D.rear+.051} && abs(n.x)<.01) c=tube;
    else c=mix(c,vec3(.448,.431,.407),.482);
    c*=1.-.069*band((abs(p.x)-${D.carW/2-.14})/.023);
    c*=1.-.16*band((abs(p.x)-${D.carW/2-.067})/.0026);
    c+=.027*noiseAt(xy*vec2(.12,5.03));
    float outside=smoothstep(.02,.17,lobbyLight)*smoothstep(-.18,1.26,p.z+eye.z);
    c=mix(c,vec3(.614,.502,.436),outside*.091);
  } else if (p.z>${D.front-.012} && p.y<.004) {
    float z=p.z-(${D.carDoorZ});
    c=vec3(.752,.698,.664)+.053*noiseAt(p.xz*vec2(.14,2.7));
    c+=.092*band((abs(z)-.016)/.017);
    c+=.047*band((z-.054)/.021);
    float near=band((v.y-.745)/.161);
    c+=vec3(.109,.089,.052)*near*band((p.x-.67*v.x)/.29);
    c+=.081*band((z-.048)/.0035);
    c-=.064*band((z+.017)/.013);
    // Three anti-slip flutes in the forward tread. Widen the profile
    // in proportion to the projected pixel size and preserve its energy.
    float width=.00142+.39*fwidth(z);
    float gain=.00205/width;
    float d=z-.0283;
    d-=.0118*clamp(floor(d/.0118+.5),-1.,1.);
    c-=.537*gain*band(d/width);
    c+=.173*gain*band((d-.0024)/width);
    c-=vec3(.062,.051,.048)*smoothstep(.007,.019,z)*band((v.y-.732)/.153);
    // The carpet binding and the tread take the brunt of foot traffic.
    // The curved crease just below the binding darkens the inner edge.
    c-=vec3(.291,.359,.336)*band((z+.0271)/.0063);
    c+=vec3(.072,.081,.083)*band((z+.0122)/.0021);
    c-=.373*band((abs(z)-.006)/.0032);
    c+=.107*band((abs(z)-.009)/.0016);
    c-=.086*band((p.z-(${D.carSill}))/.0019);
    vec2 scuff=field(p.xz*vec2(.098,.42));
    float dirt=smoothstep(.092,.692,scuff.x+scuff.y);
    c-=vec3(.114,.13,.139)*dirt*band((abs(z)-.008)/.011);
    c+=.044*scuff.x+.028*noiseAt(p.xz*vec2(.077,.85));
    float patina=field(mat2(.519,.324,-.327,.721)*p.xz).y;
    float grime=smoothstep(.217,.414,patina+.63*scuff.y);
    c-=.217*grime*band((d-.001)/.0032);
    float buff=band((abs(p.x)-.187)/.165);
    c+=vec3(.017,.014,.021)*buff;
    c-=vec3(.173,.147,.122)*grime*band((z+.021)/.0086);
    // Small transversals left on the milled ridges, worn bright at
    // their edges. Sharpen only when the width of a pixel permits it.
    float path=p.x-.207-.431*z+.0006*scuff.y;
    float variance=fwidth(path)*fwidth(path)*.167;
    float scratch=filteredBand(path,.00033,variance)
                  +.69*filteredBand(path+.0061,.00047,variance);
    float raised=filteredBand(path+.00093,.0005,variance);
    c+=(-.354*scratch+.195*raised)*band((z-.004)/.023);
    float nick=band((p.x+.138+.37*z)/.0041)*band((z-.041)/.0096);
    c-=.22*nick*(.68+.32*patina);
    // Worn extrusion runs out to a lower, blackened steel return.
    float lip=z-${D.carSill-D.carDoorZ-.012};
    float turn=.0032*band((v.y-.727)/.099);
    c*=1.-(.823+.104*scuff.y)*smoothstep(-.0032,.0001,lip+turn);
    c+=.052*band((lip-.006)/.0013);
    c-=.28*exp(-max(0.,${D.doorW/2}-abs(p.x))/.023);
    // The opaque leaves shadow their guide channel and the exposed
    // step. This follows the edge of each panel as it clears the jamb.
    vec2 clearance=max(vec2(opening-abs(p.x),abs(z)-.017),0.);
    float penumbra=length(clearance);
    c*=1.-.46*band(penumbra/.009)-.23*band(penumbra/.031);
    // Between the car and landing doors both sets of leaves obstruct
    // the light. The forward lip stays dark until the slots overlap.
    float visible=smoothstep(-.014,.055,gap*${D.travel}-abs(p.x));
    float slot=.124+.876*smoothstep(.013,.164,gap)*(.24+.76*visible);
    c*=mix(1.,slot,smoothstep(.002,.039,z));
    c*=.113+.887*abs(n.y);
    if(p.y<-.0089) {
      c=vec3(.131,.083,.061);
      if(p.z>${D.carSill-.0002} && n.z>.9) {
        // The folded return has a short polished face below the tread.
        // Seen across the running clearance, it catches landing light.
        float h=-p.y-.019;
        float bevel=1.-smoothstep(.0049,.0073,abs(h));
        c+=vec3(.576,.563,.557)*bevel;
        c+=.136*band((h-.005)/.0016);
        c+=.091*noiseAt(vec2(p.x*.021,p.y*1.971))+.054*scuff.y;
        c*=1.-.094*grime-.28*exp(-max(0.,${D.doorW/2}-abs(p.x))/.045);
        c*=.233+.767*slot;
      }
    }
  }
  c += .044*noiseAt(xy*vec2(.038,2.1))+.024*noiseAt(xy*.769);
  c *= 1.-.14*exp(-max(.0,${D.carW/2}-abs(p.x))/.02);
  outputSRGB(c);
}`;

const shoe = `
uniform float gap;
uniform float lobbyLight;
// Explicit gradients keep the rubber grain stable on subpixel triangles
// as the two seals part. Implicit mip selection flickers on ANGLE/D3D11.
float sealNoise(vec2 uv) {
  return textureGrad(grain,uv,dFdx(uv),dFdy(uv)).r-.5;
}
void main() {
  float edgeView=abs(N.x);
  float exposed=smoothstep(0.,.006,gap);
  float parting=smoothstep(.003,.097,gap);
  float crown=smoothstep(1.197,1.531,p.y);
  if(st.x>1.9) {
    vec3 rubber=vec3(.151,.134,.141);
    rubber+=.023*sealNoise(p.xy*vec2(4.31,.119));
    rubber+=.017*sealNoise(p.zy*vec2(1.733,1.325));
    // Only the thin blade facing the passenger is black rubber. Directly
    // behind it the shoe slides on a narrow, polished steel return.
    if(edgeView>.9 && abs(p.x)<.004 && p.y>.006 && p.y<${D.doorH-.006}) {
      float z=p.z-(${D.carDoorZ});
      float reflectance=.037+.184*smoothstep(.26,1.46,p.y)+.216*crown;
      reflectance+=.127*band((z-.003)/.008)+.069*band((z-.035)/.002);
      reflectance-=.092*band((z+.014)/.002);
      rubber+=vec3(.946,.956,1.)*parting*reflectance;
    }
    outputSRGB(rubber);
    return;
  }
  vec3 v=normalize(eye);
  float d = abs(N.x)>.9 ? p.z-(${D.carDoorZ}) : abs(p.x);
  float stripe = .081*band((d-.005)/.0029)+.094*band((d-.016)/.0016);
  stripe+=.044*band((d-.0031)/.00054)-.108*band((d-.0107)/.0012);
  stripe-=.132*band((d-.0014)/.0008);
  float aa=clamp(fwidth(d),.0001,.003);
  float cut=band((d-.0132)/(.0003+aa*.42));
  stripe+=.067*cut-.093*band((d-.0126)/(.00032+aa*.31));
  vec3 c=mix(vec3(.193,.169,.158),vec3(.554,.526,.494),smoothstep(.634,1.601,p.y));
  c+=.074*noiseAt(vec2(d*6.1,p.y*.043))+.049*noiseAt(vec2(d*6.94,p.y*1.83));
  c+=vec3(.041,.056,.083)*band((v.y+.093)/.33);
  vec2 h=field(vec2(d*.641,p.y*.448+(.36*step(.0,p.x))));
  c-=.262*smoothstep(.392,.535,h.x+.47*h.y)*band((d-.009)/.004);
  c-=.16*vignette(vec2(d-.0128,p.y-1.087),vec2(.0014,.0093));
  c+=.512*stripe;
  if (edgeView>.9) c*=.86;
  // The folded edges face one another. When they touch, the only light
  // between the seals comes from the cabin side of the laminate recess.
  c*=vec3(.841,.832,.813)*(.719+.281*exposed);
  // As the two edges separate, the reveal picks up a long tapered
  // reflection of the overhead diffuser. The return on the side of the
  // operating panel stays lit longer as the two faces slide apart.
  float side=step(0.,p.x);
  float lamp=exposed*crown*(1.-side*(.286+.648*parting));
  float hall=smoothstep(.0,.083,lobbyLight);
  c+=vec3(.192,.188,.187)*lamp*(1.-.349*hall);
  c+=vec3(.083,.078,.061)*hall*(1.-side);
  c+=vec3(.042,.041,.048)*band((p.y-.867)/.274)*(1.-.63*parting);
  c+=vec3(.071,.096,.142)*parting*edgeView;
  c-=(1.-exposed)*.073*(1.-side)*smoothstep(1.163,1.417,p.y);
  c+=(1.-exposed)*vec3(.195,.197,.229)*band((d-.003)/.004)*smoothstep(1.,1.57,p.y);
  c-=(1.-exposed)*vec3(.119,.098,.066)*band((d-.014)/.0028)*(1.-side);
  c-=vec3(.11,.107,.119)*exposed*band((d-.002)/.0034)*(1.-parting);
  c+=.025*band((d-.019)/.0007);
  outputSRGB(c);
}`;

function factory(code, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms, vertexShader:surfaceVertex, fragmentShader:finishCommon+code
  });
}

export function carMaterials() {
  const uniforms = {
    grain:{value:microstructure()}, ridges:{value:emboss()}, opening:{value:0},
    lobbyLight:{value:0},gap:{value:0},compression:{value:0},visitor:{value:new THREE.Vector3()}
  };
  const finish = {
    steel:factory(steel,uniforms), satin:factory(satin,uniforms), dark:0x272225,
    return:factory(shoe,uniforms),
    laminate:factory(laminate,{...uniforms,
      occupant:{value:new THREE.Vector3()},torso:{value:new THREE.Vector3()}}),
    carpet:factory(pile,uniforms)
  };
  finish.update = (lift, skinX, pose, occluder) => {
    uniforms.visitor.value.set(pose?.x??0,(pose?.y??0)-(lift.y??0),pose?.z??1.5);
    // Only obstruction of the light follows the figure. Retain the
    // photographed position for the colour, varnish and exposure terms.
    const {occupant,torso} = finish.laminate.uniforms;
    const {eye,centre} = occluder ?? {};
    if (eye) occupant.value.set(eye.x,eye.y-lift.y,eye.z);
    else occupant.value.copy(uniforms.visitor.value);
    torso.value.set(centre?.x??0,centre?1:0,centre?.z??0);
    uniforms.opening.value = skinX;
    uniforms.gap.value = lift.door;
    uniforms.compression.value = THREE.MathUtils.smoothstep(Math.abs(lift.velocity||0),.08,.722);
    uniforms.lobbyLight.value = lift.door * (lift.display === 1 ? -.2 : 1.);
  };
  return finish;
}
