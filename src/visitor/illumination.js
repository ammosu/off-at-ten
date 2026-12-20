import { D } from '../dimensions.js';
import { lamps } from '../car/layout.js';
import { NIGHT, nightPosts } from '../night/plan.js';
import { fade } from './shape.js';

// Room coordinates in metres, with the lift's moving deck at y = 0.
// The material is evaluated again from each reflected eye. Neither the
// ceiling nor the diffuse field should move when the eye is reflected.
const f = x => x.toFixed(4);
const centre = (D.front + D.rear) / 2;
const opal = [centre - .304, centre + .282];
const strip = [-1.478, .2];
const row = lamps.srgb.map((rgb, i) => {
  const colour = rgb.map(c => f(c * c)).join(',');
  const z = lamps.z + (i - 2) * lamps.pitch;
  return 'vec4(' + colour + ',' + f(z) + ')';
});
const panels = D.troffers.map(([x,z]) => 'vec3(' + [x,D.hallH-.026,z].map(f).join(',') + ')');
const posts = nightPosts.map(p => f(p[0]));

// For the floor, reduce each group of lamps to a mean incoming slope
// and angular spread. Use projected solid angle at hip height to weight
// them. Several lamps above a walker give a much softer edge than one
// close troffer. Compute this once per pose, never per mirror or pixel.
export function floorLight(out,x,z,ground,aperture) {
  const open = fade(0,.75,aperture);
  const car = fade(.99,D.carW/2,Math.abs(x))*fade(-.37+.68*open,-.47-.5*open,z);
  const groundFloor = fade(2,.5,Math.abs(ground));
  const outside = fade(NIGHT.glass-1,NIGHT.glass+1.79,z);
  const office = (1-car)*(1-groundFloor);
  const lobby = (1-car)*groundFloor*(1-outside);
  const street = (1-car)*groundFloor*outside;
  let sum=0, sx=0, sz=0, spread=0;
  function add(lx,lz,ceiling,power) {
    const h=ceiling-.77, dx=x-lx, dz=z-lz;
    const len2=dx*dx+dz*dz+h*h;
    const w=power*h/(len2*Math.sqrt(len2));
    sum+=w;
    sx+=w*dx/h;
    sz+=w*dz/h;
    spread+=w*(dx*dx+dz*dz)/(h*h);
  }
  if (office>0) for (const [x,z] of D.troffers) add(x,z,D.hallH-.026,.88*office);
  if (car>0) {
    for (const z of opal) add(0,z,D.carH-.024,.35*car);
    for (let i=0;i<row.length;i++) {
      const z=lamps.z+(i-2)*lamps.pitch;
      const power=.029*car*lamps.srgb[i][1]**2;
      add(-lamps.x,z,D.carH-.024,power);
      add(lamps.x,z,D.carH-.024,power);
    }
  }
  if (lobby>0) for (const x of strip)
    for (let i=0;i<4;i++) add(x,.64+i*1.174,NIGHT.height,.311*lobby);
  if (street>0) for (const [x,z] of nightPosts) {
    add(x-1.051,z+.143,NIGHT.arcadeH-.141,street);
    add(x+1.051,z+.143,NIGHT.arcadeH-.141,street);
  }
  sx/=sum;
  sz/=sum;
  const divergence=Math.sqrt(Math.max(0,spread/sum-sx*sx-sz*sz));
  const scale=.58/(1+.49*Math.hypot(sx,sz));
  out.set(sx*scale,sz*scale,.355+.157*Math.min(1.4,divergence),
    .245+.076*office+.039*lobby-.025*street);
}

export const roomLights = `
uniform vec3 head;
uniform float opening, groundLobby;
const vec3 panels[${panels.length}] = vec3[${panels.length}](${panels.join(',')});
const vec4 row[5] = vec4[5](${row.join(',')});
const float posts[${posts.length}] = float[${posts.length}](${posts.join(',')});

// A disc emitter of finite radius. Project its area towards the receiver,
// then round the terminator over the angular width of the source. A small
// sphere at the animated cranium occludes part of each emitter separately.
vec3 lamp(vec3 p,vec3 n,vec3 source,float radius,vec3 power,float belowHead) {
  vec3 delta = source-p;
  float d2 = dot(delta,delta);
  float inv = inversesqrt(d2);
  vec3 l = delta*inv;
  float width = radius*inv;
  float cosNL = dot(n,l);
  float lit = .5*(cosNL+sqrt(cosNL*cosNL+width*width*.55));
  vec3 h = head-p;
  float along = max(0.,dot(h,l));
  float distance = length(h-l*along);
  float spread = .019+width*along;
  float block = (1.-smoothstep(.112-spread,.112+spread,distance))
    * smoothstep(.008,.061,along)*belowHead;
  float local = clamp(1.95*dot(l,obstruction),0.,.73);
  return (1.-local)*power*responseToLamp(n,l,lit,width)*(l.y*(1.-.91*block)/(d2+radius*radius));
}

vec3 office(vec3 p,vec3 n,float shadow) {
  // Fluorescent light through the suspended grille, beige stone below.
  vec3 fill = mix(vec3(.286,.254,.218),vec3(.45,.46,.51),.5+.5*n.y);
  fill += vec3(.086,.084,.079)*(1.-smoothstep(0.,.72,p.y))*(.5-.5*n.y);
  vec3 direct = vec3(0.);
  for (int i=0;i<${panels.length};i++)
    direct += lamp(p,n,panels[i],.365,vec3(.82,.88,1.),shadow);
  return fill*material.diffuse+direct;
}

vec3 cabin(vec3 p,vec3 n,float shadow) {
  // Opal panels, followed by the two banks of five downlights. The
  // replacements at the back are whiter than those near the door.
  const float y = ${f(D.carH-.024)};
  // Most of the bright area above the rail is ceiling seen through
  // mirrors. The return falls quickly as a surface turns down towards
  // the darker red carpet, especially under the jaw and the collar.
  float sky = .5+.5*n.y;
  vec3 fill = mix(vec3(.102,.067,.060),vec3(.439,.434,.414),sky*sky);
  // Warm light off the lower laminate, and the red of the pile on
  // downward-facing cloth and shoes. Both fade with distance.
  float side = ${f(D.carW/2)}-abs(p.x);
  float back = p.z-(${f(D.rear)});
  float panel = (1.-smoothstep(.05,.54,side))*max(0.,n.x*sign(p.x))
              + (1.-smoothstep(.05,.54,back))*max(0.,-n.z);
  fill += vec3(.087,.065,.039)*panel*(1.-smoothstep(.78,1.57,p.y));
  float red = (1.-smoothstep(0.,.89,p.y))*(.5-.5*n.y);
  fill += vec3(.128,-.005,-.014)*red;
  vec3 power = vec3(.358,.350,.314);
  vec3 c = lamp(p,n,vec3(0.,y,${f(opal[0])}),.41,power,shadow)
         + lamp(p,n,vec3(0.,y,${f(opal[1])}),.41,power,shadow);
  for (int i=0;i<5;i++) {
    vec4 bulb = row[i];
    vec3 energy = bulb.rgb*.029;
    c += lamp(p,n,vec3(-${lamps.x},y,bulb.w),.091,energy,shadow)
       + lamp(p,n,vec3( ${lamps.x},y,bulb.w),.091,energy,shadow);
  }
  // At a near wall the visible hemisphere shrinks to a narrow slit.
  // Include the narrow control return but keep the open doorway clear.
  float front = ${f(D.front)}-p.z;
  float returnPanel = smoothstep(${f(D.doorW/2-.035)},${f(D.doorW/2+.035)},abs(p.x));
  front += (1.-returnPanel)*smoothstep(0.,.38,opening);
  float gap = min(min(side,back),front);
  float panelShade = 1.-smoothstep(.001,.095,gap);
  return (fill*material.diffuse+c)*(1.-.48*panelShade);
}

vec3 lobby(vec3 p,vec3 n,float shadow) {
  // Four samples along each 4.70 m ribbon in the entrance soffit.
  vec3 c = mix(vec3(.156,.141,.149),vec3(.30,.31,.349),.5+.5*n.y);
  // Broad light returned through the shopfront and the open glass.
  c += vec3(.11,.116,.143)*max(0.,n.z+.18*n.y);
  c *= material.diffuse;
  for (int i=0;i<4;i++) {
    float z = .64+float(i)*1.174;
    vec3 flux = vec3(.281,.311,.355);
    c += lamp(p,n,vec3(${strip[0]},${NIGHT.height},z),.515,flux,shadow)
       + lamp(p,n,vec3(${strip[1]},${NIGHT.height},z),.515,flux,shadow);
  }
  return c;
}

float falloff(vec2 d) { return 1./(1.+dot(d,d)); }

vec3 arcade(vec3 p,vec3 n,float shadow) {
  // Cool light ahead from the street, and the lobby behind the glass.
  float glass = falloff((p.xz-vec2(${f(NIGHT.entry)},${f(NIGHT.glass)}))*vec2(.34,.52));
  vec3 fill = vec3(.095,.092,.108)+vec3(.158,.179,.212)*max(0.,n.z+.24*n.y);
  fill += vec3(.133,.152,.188)*glass*max(0.,-n.z+.23*n.y);

  // The diffuse pools on the granite (night/paving.js), sampled in
  // the direction the surface faces. Don't reflect the wet highlights
  // back onto the figure. The return weakens towards head height.
  vec2 sampleAt = p.xz+n.xz*(.15+.44*p.y);
  float amber = falloff((sampleAt-vec2(-2.74,7.64))*vec2(.5,.64));
  float tungsten = falloff((sampleAt-vec2(-2.347,6.918))*vec2(1.673,.749));
  float cool = falloff((sampleAt-vec2(3.16,7.71))*vec2(.61,.74));
  float blue = falloff((sampleAt-vec2(.35,7.436))*vec2(.429,.672));
  vec3 stone = vec3(.051,.038,.024)+vec3(.135,.077,.016)*amber
    + vec3(.114,.071,.031)*tungsten+vec3(.045,.081,.129)*cool
    + vec3(-.025,.003,.037)*blue;
  float bounce = (.55-.45*n.y)/(1.+.29*p.y*p.y);
  fill += stone*bounce*smoothstep(${f(NIGHT.glass)},${f(NIGHT.padZ+.2)},p.z);
  vec3 c = material.diffuse*fill;
  for (int i=0;i<${posts.length};i++) {
    float x = posts[i];
    float activeBay = 1.-smoothstep(7.,11.,abs(p.x-x));
    if (activeBay<=0.) continue;
    const float y = ${f(NIGHT.arcadeH-.141)}, z = ${f(NIGHT.columnZ+.143)};
    vec3 flux = vec3(1.41,1.113,.678)*activeBay;
    c += lamp(p,n,vec3(x-1.051,y,z),.22,flux,shadow)
       + lamp(p,n,vec3(x+1.051,y,z),.22,flux,shadow);
  }
  return c;
}

vec3 roomRadiance(vec3 p,vec3 n,float shadow) {
  // Overlap the two lighting fields within the reveal. With shut doors
  // there is no change in the car as it travels past different floors.
  float portal = smoothstep(.0,.75,opening);
  float car = (1.-smoothstep(${D.carW/2},.99,abs(p.x)))*
    (1.-smoothstep(mix(-.47,-.97,portal),mix(-.37,.31,portal),p.z));
  float street = smoothstep(${f(NIGHT.glass-1.)},${f(NIGHT.glass+1.79)},p.z);
  vec3 c = vec3(0.);
  if (car>0.) c += car*cabin(p,n,shadow);
  if (car<1.) {
    vec3 exterior = vec3(0.);
    if (groundLobby<1.) exterior += (1.-groundLobby)*office(p,n,shadow);
    if (groundLobby>0.) {
      if (street<1.) exterior += groundLobby*(1.-street)*lobby(p,n,shadow);
      if (street>0.) exterior += groundLobby*street*arcade(p,n,shadow);
    }
    c += (1.-car)*exterior;
  }
  // The top return acts as a broad secondary source. It catches cool
  // light from the landing when the doors have slid out of the way.
  float reveal = portal*(1.-smoothstep(.29,.74,abs(p.x)))*
    (1.-smoothstep(.12,.96,abs(p.z-(${f(D.landingZ)}))));
  if (reveal>0.) {
    vec3 header = vec3(0.,${f(D.doorH)},${f(D.front-.087)});
    vec3 sky = mix(vec3(.485,.602,.798),vec3(.158,.165,.184),groundLobby);
    c += reveal*lamp(p,n,header,.589,sky,shadow);
    // The pale office floor and stone jambs return a softer, more
    // neutral part of the fluorescent light under the header.
    c += material.diffuse*vec3(.126,.143,.163)*reveal*(1.-groundLobby);
  }
  return c;
}
`;
