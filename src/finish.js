import * as THREE from 'three';

// Repeatable random sequence for work done at construction time.
export function random(seed=1) {
  return () => {
    seed=(seed+0x6d2b79f5)|0;
    let v=Math.imul(seed ^ seed>>>15,1|seed);
    v^=v+Math.imul(v^v>>>7,61|v);
    return ((v^(v>>>14))>>>0)/4294967296;
  };
}

let grain;
export function noiseSource() {
  if(grain)return grain;
  const rnd=random(2042);
  const data=new Uint8Array(512*512*4);
  for(let i=0;i<data.length;i++) data[i]=Math.floor(rnd()*256);
  grain=new THREE.DataTexture(data,512,512);
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
  grain.magFilter=THREE.LinearFilter;
  grain.minFilter=THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps=true;
  grain.needsUpdate=true;
  return grain;
}

// Finishes are authored as functions of the actual position in the room.
// The RGB triplets used as material swatches are sRGB. Surfaces convert
// them to linear radiance before adding light sources and reflections.
const basis=`
varying vec3 world;
varying vec3 at;
varying vec3 norm;
varying vec2 st;
#ifdef USE_COLOR
varying vec3 swatch;
#endif
uniform sampler2D randomTable;
vec3 linearize(vec3 rgb) {return sRGBTransferEOTF(vec4(max(vec3(0.),rgb),1.)).rgb;}
float sq(float x){return x*x;}
float bell(float x){return exp(-x*x);}
float fade(float r){return 1.-smoothstep(0.,1.,r);}
float rnd(vec2 p){return texture2D(randomTable,(floor(p)+.5)/512.).r;}
float noiseAt(vec2 p){return texture2D(randomTable,(p+.5)/512.).r;}
vec2 pairAt(vec2 p){return texture2D(randomTable,(p+.5)/512.).gb-.5;}
float softNoise(vec2 p){
  vec2 u=fract(p);
  return noiseAt(floor(p)+u*u*(3.-2.*u));
}
float edgeAA(float d) {
  float r=max(.00005,fwidth(d)*.58);
  return 1.-smoothstep(-r,r,d);
}
float rect(vec2 p, vec2 size) {
  vec2 d=abs(p)-size;
  return length(max(d,0.))+min(max(d.x,d.y),0.);
}
`;
export function finish(name,body,uniforms={},config={}) {
  return new THREE.ShaderMaterial({
    name, uniforms:{randomTable:{value:noiseSource()},...uniforms},
    vertexShader:`
      varying vec3 at;
      varying vec3 world;
      varying vec3 norm;
      varying vec2 st;
      #ifdef USE_COLOR
      varying vec3 swatch;
      #endif
      void main(){
        #ifdef USE_COLOR
        swatch=color.rgb;
        #endif
        at=position;
        st=uv;
        world=(modelMatrix*vec4(position,1.)).xyz;
        norm=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:basis+body+`
      void main(){
        gl_FragColor=vec4(finishSurface(normalize(cameraPosition-world)),1.);
        #ifdef VARIABLE_OPACITY
        gl_FragColor.a=opacityAtSurface;
        #endif
        #include <colorspace_fragment>
      }`,
    ...config
  });
}

export const reflectionCode=`
uniform sampler2D map;
uniform mat4 matrix;
uniform float gain;
vec3 projected(vec2 ripple,float blur){
  vec4 p=matrix*vec4(world,1.);
  vec2 coord=p.xy/max(.0001,p.w);
  coord+=ripple;
  float inside=step(.0,min(min(coord.x,coord.y),min(1.-coord.x,1.-coord.y)));
  return textureLod(map,clamp(coord,.0001,.9999),blur).rgb*gain*inside;
}
`;
