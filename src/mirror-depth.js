import { D } from './dimensions.js';
import { lamps } from './car/layout.js';

// The analytical ceiling uses the same five sources as the actual
// fixtures. Convert to linear intensity once, outside the fragment loop.
const lampRGB=lamps.srgb.map(rgb=>
  'vec3('+rgb.map(v=>(((v+.055)/1.055)**2.4).toFixed(4)).join(',')+')'
).join(',');

// Unfold the last ray through the rectangular car. The first few layers are
// live scene renders. At the vanishing point lamps, the edge of the silver,
// the doors and the falloff of the mirror glass remain visible for much
// longer than legible signs or small fittings.
export const distantMirrors = `
varying vec3 point, normalWorld;
uniform vec3 centre;
uniform float aperture;
const float side=${D.carW/2};
const float back=${D.rear};
const float face=${D.front};
const float top=${D.carH};
const float silver=${D.mirror+.012};
const float rail=${D.rail};

vec3 soffit(vec2 p,float aa) {
  vec2 c=abs(p-vec2(0.,(back+face)*.5));
  float z=p.y-(${lamps.z});
  float row=clamp(floor(z/${lamps.pitch}+.5),-2.,2.);
  float r=length(vec2(c.x-${lamps.x},z-row*${lamps.pitch}));
  float hot=1.-smoothstep(${lamps.radius}-aa,${lamps.radius}+aa,r);
  float panel=max(max(c.x-.428,c.y-(p.y>(back+face)*.5?.485:.529)),.056-c.y);
  float edge=1.-smoothstep(-aa,aa,panel);
  const vec3 colors[5]=vec3[5](${lampRGB});
  return mix(vec3(.128,.117,.105)+edge*vec3(.71,.692,.662),colors[int(row)+2],hot);
}

vec3 copAndDoor(vec2 p,float aa) {
  float x=abs(p.x);
  float opening=step(x,${D.doorW*.5})*step(p.y,${D.doorH.toFixed(3)});
  float display=step(x,${D.ledW*.5})*step(abs(p.y-${D.ledY}),${D.ledH*.5});
  float key=step(abs(p.x-(${D.copX})),.098)*step(p.y,1.78);
  float dot=step(abs(p.x-${D.badgeX}),.117)*step(abs(p.y-1.53),.355);
  vec3 c=vec3(.215,.216,.209)+vec3(.42,.29,.158)*exp(-pow(abs(p.y-2.04)*8.,2.));
  c=mix(c,vec3(.051,.049,.048),key+display);
  c=mix(c,vec3(.584,.563,.513),dot);
  c=mix(c,vec3(.486,.471,.427)*smoothstep(-aa,.007+aa,x),opening);
  // Even the unresolved last image has an open or closed door.
  float gap=aperture>0.?1.-smoothstep(-aa,aa,x-aperture):0.;
  return mix(c,vec3(.056,.052,.048)+vec3(.086)*smoothstep(1.63,1.97,p.y),gap*opening);
}

vec3 lastBounce() {
  vec3 origin=vec3(point.x,point.y-centre.y+(top+silver)*.5,point.z);
  vec3 d=reflect(normalize(point-cameraPosition),normalWorld);
  d=normalize(d+vec3(.000003));
  vec3 shade=vec3(.02,.037,.031);
  vec3 weight=vec3(1.);
  float dist=distance(point,cameraPosition);
  for(int i=0;i<16;i++){
    vec3 edge=vec3(d.x>0.?side:-side,d.y>0.?top:.0,d.z>0.?face:back);
    vec3 section=(edge-origin)/d;
    float t=min(min(section.x,section.y),section.z);
    origin+=t*d;
    dist+=t;
    float aa=clamp(dist*.004,.004,.052);
    if(t==section.y) {
      shade=d.y>.0?soffit(origin.xz,aa):vec3(.146,.021,.015);
      break;
    }
    if(t==section.z&&d.z>.0) {
      shade=copAndDoor(origin.xy,aa);
      break;
    }
    if(origin.y<silver) {
      float trim=1.-smoothstep(.014,.06,abs(origin.y-silver+.024));
      float tube=step(t,section.x)*step(section.z,t)*(1.-smoothstep(.012,.05,abs(origin.y-rail)));
      shade=vec3(.47,.426,.381)*(.95-trim*.82-tube*.53);
      break;
    }
    if(t==section.x)d.x=-d.x;
    else d.z=-d.z;
    weight*=vec3(.817,.872,.847);
  }
  return mix(vec3(.009,.017,.014),shade,weight);
}
`;
