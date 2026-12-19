import * as T from 'three';
import { seedRandom } from './batch.js';

// Four independent noise channels, with trilinear filtering to keep subpixel
// stone fragments from shimmering under the moving camera.
let noise;
export function surfaceUniforms(reflect) {
  if (!noise) {
    const rng = seedRandom(0x2ce71), side = 256;
    const bytes = new Uint8Array(side * side * 4);
    for (let i = 0; i < bytes.length; ++i) bytes[i] = rng() * 256;
    noise = new T.DataTexture(bytes, side, side, T.RGBAFormat);
    noise.wrapS = noise.wrapT = T.RepeatWrapping;
    noise.minFilter = T.LinearMipMapLinearFilter;
    noise.magFilter = T.LinearFilter;
    noise.anisotropy = 4;
    noise.generateMipmaps = true;
    noise.needsUpdate = true;
  }
  return {
    grain: {value:noise},
    reflectTex: reflect?.map ?? {value:null},
    reflectMat: reflect?.matrix ?? {value:new T.Matrix4()},
    gain: reflect?.gain ?? {value:0}
  };
}

export const worldVertex = `
  varying vec3 world;
  varying vec3 norm;
  #ifdef USE_COLOR
    varying vec3 layer;
  #endif
  void main() {
    #ifdef USE_COLOR
      layer=color;
    #endif
    world = (modelMatrix * vec4(position,1.)).xyz;
    norm = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
  }`;

export const mist = `
  vec3 moistAir(vec3 color, vec3 p) {
    float depth = length(p-cameraPosition);
    float fade = smoothstep(14.,73.,depth);
    float horizon = 1.-smoothstep(3.,14.,p.y);
    vec3 vapour = mix(vec3(.013,.011,.016),vec3(.027,.021,.024),horizon);
    return mix(color,vapour,.43*fade);
  }
`;

export const surfaceShader = `
  ${mist}
  varying vec3 world;
  varying vec3 norm;
  uniform sampler2D grain;
  uniform sampler2D reflectTex;
  uniform mat4 reflectMat;
  uniform float gain;
  float sat(float v){return clamp(v,0.,1.);}
  float sq(float x){return x*x;}
  float len2(vec2 d){return dot(d,d);}
  float atten(vec2 d){return 1./(1.+dot(d,d));}

  vec3 projectedReflection(vec3 target,vec2 shift,float lod,vec3 fallback) {
    vec3 result = fallback;
    if (gain > .001) {
      vec4 r = reflectMat * vec4(target,1.);
      vec2 uv = r.xy / max(r.w, .0001) + shift;
      vec2 edge = min(uv, 1.-uv);
      float weight = gain * sat(min(edge.x,edge.y)*18.);
      result = mix(fallback, textureLod(reflectTex, uv, lod).rgb, weight);
    }
    return result;
  }
  vec3 reflected(vec2 shift,float lod,vec3 fallback) {
    return projectedReflection(world,shift,lod,fallback);
  }
`;

// Distant materials share a few broad pools of light. A warm shop on
// one side of the lane, and a lit loading court on the other.
export function masonry() {
  return new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,uniforms:surfaceUniforms(),
    vertexShader:worldVertex,
    fragmentShader:`
      ${surfaceShader}
      varying vec3 layer;
      void main(){
        vec3 p=world;
        vec2 uv=p.xy+vec2(.741,.39)*p.z;
        // Choose the grain mip by distance. Through a dense cluster of
        // small branches and light sources the single-sample driver can
        // vary implicit derivatives along the trim by one blue code value.
        float mip=log2(max(1.,length(p-cameraPosition)*.083));
        vec4 pores=textureLod(grain,uv*.271,mip)-.5;
        float streak=texture2D(grain,p.xy*vec2(.046,.006)).r-.5;
        float age=texture2D(grain,uv*.019).b-.5;
        float warm=atten((p.xy-vec2(8.72,2.68))*vec2(.197,.51));
        float blue=atten((p.xy-vec2(1.92,3.18))*vec2(.456,.572));
        float white=atten((p.xy-vec2(-8.41,2.01))*vec2(.298,.441));
        float lane=smoothstep(25.,28.,p.z)*(1.-smoothstep(37.,49.,p.z));
        float court=(1.-smoothstep(2.8,6.,abs(p.x+2.41)))*smoothstep(27.,33.,p.z);
        float arcade=smoothstep(26.5,27.67,p.z)*(1.-smoothstep(3.,3.61,p.y));
        vec3 wash = vec3(.112,.031,.012)*warm + vec3(.018,.039,.056)*blue;
        wash+=vec3(.104,.147,.188)*white+vec3(.051,.077,.104)*court;
        wash*=1.-.77*smoothstep(3.17,4.12,p.y);
        float lit=smoothstep(.214,.779,max(max(layer.x,layer.y),layer.z));
        float ambient=.53+.28*smoothstep(.05,.731,p.y)+.18*arcade;
        ambient+=.181*pores.g+.264*streak+.173*age;
        float bay=mod(p.x+14.,1.84);
        ambient*=.89+.11*smoothstep(.0,.31,bay);
        // The joints of the old ceramic cladding merge into a soft band
        // when the field of view is too wide to resolve each small tile.
        vec2 brick=vec2(p.x+p.z,p.y)*vec2(4.3,8.6);
        brick.x+=mod(floor(brick.y),2.)*.5;
        vec2 scale=fwidth(p.xy)*vec2(4.3,8.6);
        vec2 m=abs(fract(brick+.5)-.5);
        vec2 grout=1.-smoothstep(vec2(0.),vec2(.039,.065)+scale*.45,m);
        float relief=dot(grout,1.-smoothstep(vec2(.06),vec2(.79),scale));
        ambient*=1.-.123*relief*smoothstep(3.29,3.87,p.y)*(1.-lit);
        vec3 color=layer*(ambient+wash*1.39);
        color+=wash*(.097+.229*lane);
        color+=vec3(.004,.0029,.0025)*smoothstep(1.1,4.9,p.y);
        color+=vec3(.017,.008,.003)*atten((p.xy-vec2(-7.1,3.4))*vec2(.47,1.9));
        color=mix(color,layer*1.204,lit);
        float tea=step(3.76,p.x)*(1.-step(16.537,p.x))*step(26.139,p.z)*(1.-step(31.318,p.z));
        if(tea>.5&&p.y<4.331) {
          // Separate light pools beneath shaded pendants, a hot line on
          // the pastry case, and absorption at the ceiling and bookcase.
          vec3 old=color;
          float edge=min(abs(p.x-3.903),abs(p.x-16.453));
          float inside=smoothstep(26.762,27.277,p.z);
          float lamp=atten((p.xz-vec2(8.427,27.619))*vec2(1.317,1.614));
          lamp+=atten((p.xz-vec2(11.74,27.951))*vec2(1.27,1.611));
          lamp+=atten((p.xz-vec2(13.932,27.774))*vec2(1.576,1.781));
          lamp+=atten((p.xz-vec2(15.332,28.384))*vec2(1.291,1.891));
          float tree=atten((p.xy-vec2(5.979,1.751))*vec2(1.83,.942));
          float counter=atten((p.yz-vec2(1.652,29.276))*vec2(1.764,.821));
          float bakery=atten((p.xy-vec2(11.472,1.271))*vec2(1.886,2.577));
          float book=atten((p.yz-vec2(2.283,30.677))*vec2(1.873,.926));
          float deck=1.-smoothstep(.356,.743,p.y);
          float shade=atten((p.xz-vec2(8.36,27.688))*vec2(1.933,2.877));
          shade+=atten((p.xz-vec2(11.772,27.971))*vec2(1.864,2.333));
          shade+=atten((p.xz-vec2(13.876,27.717))*vec2(1.891,2.763));
          shade+=atten((p.xz-vec2(15.382,28.311))*vec2(1.965,2.32));
          shade+=.912*atten((p.xz-vec2(5.968,28.446))*vec2(1.885,2.123));
          shade+=1.15*atten((p.xz-vec2(11.166,26.463))*vec2(3.219,4.782));
          shade+=1.15*atten((p.xz-vec2(14.913,26.491))*vec2(3.219,4.782));
          vec3 oak=vec3(.507,.411,.331)+vec3(1.13,.747,.526)*lamp;
          oak+=vec3(1.04,.869,.586)*counter+vec3(.841,.657,.432)*book;
          float glow=1.-smoothstep(.0,.32,abs(p.y-2.949));
          vec3 canopy=vec3(.251,.226,.241)+vec3(.628,.361,.17)*glow;
          float service=smoothstep(2.453,3.079,p.y);
          vec2 lights=vec2(mod(p.x+.915,1.01)-.505,p.y-2.951);
          float lens=atten(lights*vec2(3.998,4.926));
          float older=1.-smoothstep(12.48,13.63,p.x);
          vec3 fill=mix(vec3(.084,.121,.231),vec3(.267,.077,.014),older);
          canopy+=fill*(1.284*lens+.617*glow);
          color=layer*mix(canopy,oak,inside);
          float textureAmt=.915+.151*streak+.169*age+.157*pores.z;
          color*=textureAmt*(.65+.35*smoothstep(.08,.89,edge));
          color+=vec3(.023,.011,.004)*tree;
          color+=vec3(.176,.071,.022)*bakery*inside;
          color+=fill*(.085*lens+.091*glow)*(1.-inside);
          color*=1.-.631*min(1.,shade)*deck;
          color*=1.-.31*exp(-max(.0,p.y-.236)*2.613);
          color+=vec3(.017,.007,.003)*lamp*inside;
          color*=1.-.243*service*inside;
          // Light falls off at the right end of the coffee counter.
          // At the reading tables it blends with the cool shop next door.
          float low=1.-smoothstep(5.152,8.713,p.x);
          float print=smoothstep(11.52,15.106,p.x);
          float station=atten((p.xy-vec2(15.116,1.784))*vec2(.614,.733));
          color*=1.-inside*low*vec3(.462,.632,.773);
          color+=inside*print*station*vec3(.187,.179,.166);
          color+=inside*print*vec3(.031,.033,.037);
          color+=vec3(.0026,.0019,.0021);
          float hot=smoothstep(.613,1.053,max(max(layer.x,layer.y),layer.z));
          color=mix(color,old,hot);
        }
        if(p.x< -6.374&&p.x> -16.432&&p.y<3.28&&p.z>26.181&&p.z<46.893) {
          // Cool reflected light in front of three different sources,
          // including the vertical strip inside the vending machine.
          vec3 old=color;
          float inside=smoothstep(26.756,27.32,p.z);
          float chiller=smoothstep(10.422,10.73,-p.x);
          float bare=atten((p.xy-vec2(-8.611,2.916))*vec2(.68,.811));
          float door=atten((p.xy-vec2(-7.056,1.321))*vec2(1.83,.718));
          float amber=atten((p.xy-vec2(-9.621,2.782))*vec2(1.93,1.611));
          float bay=mod(-p.x-10.673,1.299);
          float frame=min(bay,1.298-bay);
          float sky=atten((p.yz-vec2(2.616,28.483))*vec2(1.122,.541));
          float rack=1.-smoothstep(.013,.129,abs(mod(p.y-.389,.459)-.161));
          float pool=atten((p.yz-vec2(1.723,29.721))*vec2(.919,1.52));
          float hood=1.-smoothstep(.0,.194,abs(p.y-2.879));
          float rise=smoothstep(.089,.724,p.y);
          vec3 tube=vec3(.612,.687,.793)+vec3(.849,.946,1.073)*sky;
          tube+=vec3(.416,.568,.772)*pool+vec3(.142,.294,.39)*bare;
          tube*=.813+.187*rise;
          vec3 front=vec3(.558,.59,.661)+vec3(.441,.663,.85)*bare;
          front+=vec3(.775,.441,.034)*door+vec3(.912,.623,.194)*amber;
          color=layer*mix(front,tube,inside);
          color*=.89+.17*streak+.105*pores.b+.14*age;
          color*=1.-chiller*.34*exp(-frame*8.);
          color*=1.-inside*.39*rack*chiller;
          color+=vec3(.018,.041,.067)*(bare+pool*.347);
          color+=vec3(.104,.071,.014)*(door+.532*amber)*(1.-inside);
          color+=vec3(.026,.043,.056)*hood;
          color*=.649+.351*rise;
          // Spotlights above the side alley have scalloped overlapping beams.
          float flank=smoothstep(30.667,31.791,p.z)*(1.-smoothstep(-6.775,-6.368,p.x));
          vec2 loc=vec2(mod(p.z-27.+.635,1.27)-.635,3.116-p.y);
          float cone=exp(-abs(loc.x)/(.071+.48*abs(loc.y)))*exp(-.734*abs(loc.y));
          vec3 washBack=layer*vec3(.764,.651,.602)+vec3(.026,.019,.022);
          washBack+=vec3(.155,.122,.103)*cone;
          washBack*=.86+.191*streak+.094*pores.r;
          washBack+=vec3(.139,.068,.054)*atten((p.yz-vec2(2.071,35.317))*vec2(.948,.212));
          color=mix(color,washBack,flank);
          color+=vec3(.042,.061,.066)*chiller*inside*(1.-flank);
          color+=vec3(.087,.157,.186)*(1.-smoothstep(.156,.393,abs(p.x+6.645)))*(1.-flank);
          color+=vec3(.079,.119,.126)*(1.-smoothstep(.268,.578,abs(p.x+7.061)))*(1.-inside);
          color+=vec3(.031,.033,.027)*chiller*(1.-inside);
          float hot=smoothstep(.662,1.366,max(max(layer.x,layer.y),layer.z));
          color=mix(color,old,hot);
        }
        if(p.z>26.073&&p.z<38.012&&p.x> -5.632&&p.x<3.751) {
          // The rear landing lights are filtered by a balustrade. Its
          // plaster catches more light than the cabinets by the road.
          float edge=smoothstep(28.124,33.567,p.z);
          float back=atten((p.xy-vec2(-1.613,3.436))*vec2(.521,1.083));
          float warm=atten((p.xy-vec2(-4.117,3.624))*vec2(3.03,1.21));
          float hot=atten((p.xy-vec2(-2.745,3.173))*vec2(1.38,2.35));
          float blue=atten((p.xy-vec2(1.748,2.434))*vec2(.842,.827));
          float shutter=(1.-smoothstep(-.05,.761,p.x))*(1.-smoothstep(27.,29.32,p.z));
          float rail=smoothstep(.313,.676,p.x)*(1.-smoothstep(27.2,30.145,p.z));
          float fascia=1.-smoothstep(.017,.173,abs(p.y-2.278));
          float run=textureLod(grain,p.xy*vec2(.121,.011),max(.0,mip-2.)).r;
          float frost=atten((p.xy-vec2(.38,4.971))*vec2(.415,.841));
          color*=1.-.176*shutter;
          color+=vec3(.069,.036,.011)*edge*back;
          color+=vec3(.042,.031,.017)*edge*(warm+hot*.641);
          color+=vec3(.004,.006,.01)*edge*frost;
          color+=vec3(.003,.012,.031)*shutter*fascia;
          color*=1.+.201*streak+.189*(run-.5);
          color+=vec3(.084,.169,.191)*rail*blue;
          color+=vec3(.024,.035,.038)*hot*(1.-smoothstep(1.644,3.815,p.y));
        }
        if(p.z>25.84&&p.y>4.19) {
          // Rain runs below the edges of the sill. Facing windows stay
          // dark and take a broken reflection of lights across the street.
          vec2 fine=textureLod(grain,p.xy*vec2(.189,.0064),max(.0,mip-1.7)).rg-.5;
          float stain=smoothstep(.079,.278,fine.x*.46+streak*.62+.43*age);
          float lintel=abs(mod(p.y-3.687,3.02)-.417);
          float rain=exp(-.97*lintel)*stain;
          vec2 spot=vec2(mod(p.x+.807,2.14)-1.07,mod(p.y-3.693,3.02)-1.57);
          float bay=1.-smoothstep(.528,1.061,length(spot*vec2(1.,.92)));
          float dark=1.-smoothstep(.047,.228,max(max(layer.x,layer.y),layer.z));
          float blind=abs(fract(.188*p.y+2.137*age)-.5);
          float glint=atten((p.xy-vec2(7.612,4.188))*vec2(.32,1.018));
          color*=.917+.096*fine.y-.241*rain-.168*dark*bay;
          color+=vec3(.018,.008,.004)*glint*dark;
          float hv=smoothstep(4.14,4.61,p.y);
          color+=vec3(.0012,.0016,.0025)*blind*dark*hv;
          color*=1.-.411*(1.-dark)*exp(-abs(lintel)*4.771);
          color*=1.-.199*lit*age;
        }
        gl_FragColor=vec4(moistAir(color,p),1.);
        #include <colorspace_fragment>
      }`
  });
}