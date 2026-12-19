import * as T from 'three';
import { NIGHT, traffic } from './plan.js';

// Four near-side vehicles cast low beams toward decreasing X. The same
// uniform drives the light reaching the road and the parking bays. The
// farther lanes only need a small additive light pool under each vehicle.
const slots=4, roadSlots=traffic(0).length;
export function oncoming() {
  const centres=Array.from({length:slots},()=>new T.Vector4(0,0,0,0));
  const mobile=Array.from({length:roadSlots},()=>new T.Vector4(0,0,0,0));
  return {
    uniform:{value:centres},road:{value:mobile},
    read(fleet,quality,fixtures=[]) {
      let i=0, k=0;
      for(const {x,z,col,scooter,velocity,type} of fleet) {
        // Centres and signed half-lengths drive wet-road reflections.
        const optics=fixtures[k];
        const length=optics?(optics.stop[2]-optics.head[2])*.5:
          scooter?.714:type==='wagon'?1.854:2.051;
        const direction=Math.sign(velocity);
        const centre=optics?x-direction*(optics.stop[2]+optics.head[2])*.5:x;
        // For a single-track vehicle W records the mounting height,
        // whether the headlamp is low in the apron or up at the bars.
        const height=optics?.head[1]??(scooter?.673:1);
        mobile[k++].set(centre,z,direction*length,quality?height:0);
        if(scooter||z>NIGHT.median||i===slots)continue;
        // One car has cooler replacement lamps, the others old halogens.
        const blue=col===0x2b2e39;
        const strength=quality===0?0:blue?1.24:.225;
        centres[i++].set(x-length,z,blue?1:0,strength);
      }
    }
  };
}

export const passingLight=`
  uniform vec4 beamAt[${slots}];
  vec3 vehicleLight(vec3 p,vec3 n,vec3 reflected) {
    vec3 color=vec3(0.);
    for(int i=0;i<${slots};i++) {
      vec4 beam=beamAt[i];
      float dx=beam.x-p.x;
      if(dx <= .0 || dx >= 19. || beam.w==0.) continue;
      float toward=abs(beam.y-p.z)-.673;
      float width=.817+.397*dx;
      float lateral=toward/width;
      float falloff=1./(1.+.024*dx*dx);
      float band=1./(1.+lateral*lateral*lateral*lateral);
      band*=1.-smoothstep(3.26,7.17,toward);
      float h=(1.-smoothstep(.97,1.74+.036*dx,p.y));
      float reach=smoothstep(.0,1.32,dx)*(1.-smoothstep(12.,19.,dx));
      float power=reach*band*falloff*h*beam.w;
      vec3 L=normalize(vec3(dx,${.56+NIGHT.roadY}-p.y,toward));
      float incidence=max(dot(n,L),0.);
      float specular=max(0.,dot(reflected,L));
      float glint=.022/(.022+1.-specular);
      vec3 hue=mix(vec3(1.,.731,.433),vec3(.716,.804,1.),beam.z);
      color+=hue*power*(.36+.48*incidence+glint);
    }
    return color;
  }`


// The headlamp reflection is narrow across the direction of view and
// stretched towards the observer by the rough wet asphalt. The two
// lenses of a car light up separately under oblique viewing angles.
export const wetRoadLight=`
  uniform vec4 lamps[${roadSlots}];
  float roadGlow(vec3 point,vec3 ray,float spread) {
    vec3 L=normalize(point);
    vec2 axis=vec2(L.x*ray.z-L.z*ray.x,(L.y-ray.y)*.308);
    float r=dot(axis,axis)*spread;
    float cone=abs(L.x)*.77+.21;
    float facing=smoothstep(.734,.972,dot(ray,L));
    float facet=.747/((1.+r)*(1.+r))+.253/(1.+r);
    float distance=1./(1.+.016*dot(point,point));
    return facet*cone*facing*distance;
  }
  vec3 reflectedTraffic(vec3 p,vec3 ray,float spread,float ripple) {
    vec3 light=vec3(0.);
    for(int i=0;i<${roadSlots};i++) {
      vec4 car=lamps[i];
      vec2 d=car.xy-p.xz;
      if(car.w<.01 || abs(d.x)>13. || abs(d.y)>8.7) continue;
      bool scooter=abs(car.z)<1.;
      float side=scooter?.0:.683;
      bool front=d.x*car.z<.0;
      float width=abs(car.z)*(front||scooter?1.:1.045);
      float face=abs(d.x)-width;
      if(face<-.014) continue;
      float height=scooter?(front?car.w:.693):(front?.562:.727);
      float power=scooter?.673:car.w;
      float fwd=front?1.:.0;
      vec3 point=vec3(sign(d.x)*face,height,d.y-side);
      float spec=roadGlow(point,ray,spread);
      if(!scooter)spec+=roadGlow(point+vec3(.0,.0,side*2.),ray,spread);
      float reach=smoothstep(.0,.662,face)*(1.-smoothstep(7.,11.,face));
      float d2=dot(point,point);
      vec3 color=front?vec3(1.0,.843,.691):vec3(1.,.039,.023);
      light+=color*power*reach*(.699+1.478*fwd)*spec*ripple;
      // Warm splash where the cut-off of the dipped beam meets the lane.
      float falloff=1./(1.+d2*.083);
      float beam=1./(1.+pow(abs(d.y)/(.808+face*.21),4.));
      float fan=reach*falloff*beam*(scooter?.671:1.);
      light+=color*power*fan*(front?.061:.014);
    }
    return light;
  }`;
