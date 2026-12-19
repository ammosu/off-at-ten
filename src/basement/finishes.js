import * as T from 'three';
import { finish, reflectionCode } from '../finish.js';
import { D } from '../dimensions.js';
import { builder } from '../parts.js';

const {hallH:h,officeX:l,hallRight:r,hallBack:b,stairX,spacing}=D;
const light=`
  const float ceiling=${h};
  const float screenZ=${b};
  uniform vec3 accent;
  vec2 fitting(vec2 p) {
    return vec2(abs(p.x+.913)-1.638,p.y-1.175);
  }
  float fromCeiling(vec3 p){
    vec2 d=fitting(p.xz);
    float bank=bell(d.x*.764)*bell(d.y*1.12);
    float direct=bell(d.x*1.5)*bell(d.y*2.41)*smoothstep(1.16,2.08,p.y);
    return .584+.427*bank+.281*direct;
  }
  float corner(vec3 p) {
    float x=min(p.x-(${l}),${r}-p.x);
    float z=min(p.z,screenZ-p.z);
    float wall=min(x,z);
    float d=min(p.y,ceiling-p.y);
    return (.53+.47*smoothstep(.0,.23,d))*(.68+.32*smoothstep(.0,.25,wall));
  }
  float strip(vec3 p,vec3 v,float blur) {
    vec2 q=p.xz+v.xz*(ceiling-.074-p.y)/max(.001,v.y);
    vec2 d=fitting(q);
    float line=abs(abs(d.y)-.053);
    return smoothstep(.025,.173,v.y)*(1.-smoothstep(.49,.611+blur,abs(d.x)))*
      (1.-smoothstep(.011,.024+blur,line));
  }
  float roughness(vec2 p){
    return .37*softNoise(p*4.1)+.29*noiseAt(p*29.)+.213*noiseAt(p*125.)+.127*noiseAt(p*451.);
  }
`;
export function floorSurface(parent,ctx,shared){
  const floor=finish('Lift halls · resin coated concrete',light+reflectionCode+`
    vec3 finishSurface(vec3 eye){
      vec2 p=at.xz;
      vec2 q=p+pairAt(p*2.)*.0024;
      vec2 joints=abs(mod(q+vec2(1.017,.64),1.379)-.6895);
      float edge=min(joints.x,joints.y);
      float grain=noiseAt(p*414.)-.5;
      float streak=roughness(mat2(.77,.64,-.64,.77)*p*vec2(.662,12.8));
      float rough=roughness(p);
      float fracture=bell((rough-.491)*347.)*smoothstep(.61,.794,softNoise(p*2.9));
      float worn=bell((streak-.198)*25.)*smoothstep(.47,.868,softNoise(p*4.6));
      float crack=(.053*bell(edge*189.)+.113*edgeAA(edge-.0017)+.101*fracture);
      float damaged=.133*smoothstep(.72,.873,rough)+.166*worn;
      float chip=.124*smoothstep(.814,.98,noiseAt(p*218.))*noiseAt(p*9.);
      vec3 concrete=vec3(.466,.481,.451)+.069*grain+.153*(rough-.5)+.048*(streak-.5)-crack-damaged-chip;
      float door=min(abs(p.x),abs(p.x+${spacing.toFixed(3)}));
      float jamb=max(.0,door-.425);
      float front=max(.0,p.y);
      float wall=min(p.x-(${l}), ${r}-p.x);
      float stair=p.x<${stairX}?1.:0.;
      float bank=stair>.5?min(-p.x+${stairX},p.y+2.9):min(max(.0,front+.261),max(.0,jamb)+front);
      float dir=abs(p.x+${-D.parkDoor});
      // A broken caution strip on the inner side of the steel doors.
      float lock=screenZ-p.y;
      float band=edgeAA(abs(lock-.265)-.048)*edgeAA(dir-.776);
      float yellow=edgeAA(mod(p.x+lock,.214)-.107);
      float paint=clamp(.993-.166*rough-.59*damaged-1.53*chip,.0,1.);
      vec3 safety=mix(vec3(.145,.132,.096),vec3(.871,.67,.174),yellow);
      concrete=mix(concrete,safety,band*paint);
      float side=min(wall,min(bank,lock-.038));
      float dark=.228*exp(-max(.0,side)*15.)+.236*exp(-max(.0,side)*51.);
      float recess=(1.-smoothstep(-.215,.06,p.y))*(1.-stair);
      dark+=.53*recess+.21*exp(-abs(p.y)*23.)*(1.-stair);
      float shade=fromCeiling(at)-.095+.096*stair;
      vec3 color=linearize(concrete*shade*(1.-dark))*vec3(.867,1.,1.);
      vec2 ripple=pairAt(p*7.1)*.006+pairAt(p*112.)*.003;
      float blur=2.242+rough*2.5;
      float grazing=pow(1.-abs(eye.y),4.);
      vec3 spec=projected(ripple,blur)*(.064+.163*grazing);
      float tubes=strip(at,reflect(-eye,vec3(.0,1.,.0)),.355);
      return color+(.6+.46*rough)*(1.-dark)*(spec+vec3(.026,.035,.039)*tubes);
    }
  `,{...ctx.floor,...shared});
  const p=builder(parent);
  p.plane(floor,r-l,b,(l+r)*.5,0,b*.5,-Math.PI/2);
  p.plane(floor,stairX-l,3,(stairX+l)*.5,0,-1.5,-Math.PI/2);
  for(const x of [0,-spacing])p.plane(floor,D.doorW+.04,.27,x,0,-.135,-Math.PI/2);
  for(const mesh of p.flush())mesh.userData.floor=true;
}
export function concrete(shared){
  return finish('Basement · cast concrete and paint',light+`
    vec3 finishSurface(vec3 eye) {
      vec3 n=normalize(norm);
      bool soffit=abs(n.y)>.9;
      vec2 p=soffit?at.xz:vec2(at.z+at.x,at.y);
      float grain=noiseAt(p*371.);
      float uneven=roughness(p);
      float shortRun=roughness(p*vec2(12.9,.63));
      vec2 tile=mod(p+vec2(.331,.527),vec2(.909,1.818))-.5*vec2(.909,1.818);
      vec2 d=.5*vec2(.909,1.818)-abs(tile);
      float seam=.108*edgeAA(min(d.x,d.y)-.0025);
      float bolt=.11*edgeAA(length(abs(tile)-vec2(.276,.589))-.0145);
      float spall=.17*smoothstep(.857,.94,grain)*smoothstep(.56,.83,uneven);
      vec3 gray=vec3(.646,.654,.639)+.063*(grain-.5)+.16*(uneven-.5)+.059*(shortRun-.5)-spall;
      float edge=min(at.z,screenZ-at.z);
      vec3 color;
      if(soffit) {
        vec2 q=fitting(at.xz);
        float glow=.583*bell(q.y*4.6)*bell(q.x*1.649);
        float tube=.314*exp(-33.*abs(rect(q,vec2(.627,.126))));
        float pipe=bell((p.y-1.928)*8.)+.493*bell((p.y-2.121)*13.);
        float side=min(at.x-(${l}),${r}-at.x);
        float shadow=.341*pipe+.27*bell((at.z-.513)*5.)+.293*exp(-max(0.,min(edge,side))*13.);
        float value=.91+.088*fromCeiling(at)+glow-tube-shadow;
        color=linearize((gray-seam-bolt)*value);
      } else {
        float accentBand=edgeAA(abs(at.y-.411)-.324);
        float stripe=edgeAA(abs(at.y-.798)-.017);
        float grime=bell((at.y-.16)*9.1)*(.56*shortRun+.49*grain);
        float wear=.76+.221*grain-.172*grime;
        float band=accentBand+stripe;
        float shadow=.26*exp(-max(.0,edge)*16.)+.21*bell((at.y-.07)*18.)+.148*bell((ceiling-at.y)*8.);
        float box1=rect(at.zy-vec2(${D.serviceDoor},1.),vec2(.498,1.01));
        float box2=rect(at.zy-vec2(2.021,1.403),vec2(.374,.28));
        shadow+=.315*exp(-max(.0,min(box1,box2))*37.)*step(.8,n.x);
        color=mix(linearize(gray+.106-.25*seam-.053*grime),accent*wear,band)*(.856-shadow)*fromCeiling(at);
      }
      return color*vec3(.876,1.,.971);
    }
  `,shared);
}
export function metal(shared){
  return finish('Galvanised door and sprinkler enamel',light+`
    vec3 finishSurface(vec3 eye) {
      vec3 n=normalize(norm);
      vec2 xy=abs(n.y)>.5?at.xz:vec2(at.x+at.z,at.y);
      float scuff=noiseAt(xy*vec2(16.,489.));
      vec3 v=reflect(-eye,n);
      float shine=strip(at,v,.154);
      float edge=1.-abs(dot(n,eye));
      float nearBase=smoothstep(.03,.25,at.y);
      float light=fromCeiling(at);
      float roller=.183*noiseAt(xy*346.)+.099*roughness(xy)+.141*scuff;
      float up=max(.0,n.y);
      float base=(.619+.184*up+roller)*(.79+.21*nearBase);
      float glint=.054*bell((v.y-.48)*9.)+.024*bell((v.y+.36)*4.);
      return swatch*light*base+vec3(.834,.971,.982)*(.23+.77*min(1.,length(swatch)*1.37))*
        (glint+.449*shine+.094*edge*edge);
    }
  `,shared,{vertexColors:true});
}

// Transmission falls at grazing angles. Premultiplied colour keeps the
// reflection and wire independent of how much of the garage is visible.
export function fireGlass(ctx){
  return finish('Embedded wire · laminated glass',reflectionCode+`
    float opacityAtSurface;
    vec3 finishSurface(vec3 eye) {
      float f=clamp(dot(eye,norm),.0,1.);
      vec2 p=at.xy;
      vec2 skew=pairAt(p*vec2(21.63,2.467));
      float grazing=pow(1.-f,4.);
      vec2 flow=pairAt(p*3.24)*.0018+skew*.000461;
      vec3 front=projected(flow,.58);
      vec3 back=projected(-flow+.003*eye.xy,1.35);
      float hot=smoothstep(.43,2.136,max(front.b,front.r));
      vec2 v=mat2(.707,.707,-.707,.707)*(p+skew*.00041)/.024;
      vec2 dist=abs(fract(v)-.5);
      float thin=1.-smoothstep(.21,.864,max(fwidth(v.x),fwidth(v.y)));
      float wire=mix(.048,edgeAA(min(dist.x,dist.y)-.0117),thin);
      float cloud=.218*noiseAt(p*93.)+.303*noiseAt(p*44.)+.479*softNoise(p*13.);
      float streak=bell((p.y-1.119)*4.33)*smoothstep(.62,.86,cloud);
      float drip=noiseAt(p*vec2(218.,3.6))*smoothstep(.66,.845,cloud);
      float haze=.071*streak+.031*drip;
      float r=.114+.79*grazing+.468*hot;
      vec3 color=mix(front,back,.282)*r*vec3(.84,.961,1.);
      color+=vec3(.001,.003,.0045)+vec3(.139,.156,.179)*haze;
      opacityAtSurface=clamp(.111+wire*.78+grazing*.842+haze,.0,1.);
      return mix(color,vec3(.043,.052,.052),wire*.749);
    }
  `,ctx.office,{defines:{VARIABLE_OPACITY:1},transparent:true,premultipliedAlpha:true,depthWrite:false});
}
