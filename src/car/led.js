import * as THREE from 'three';

// Bitmaps of the individual diodes. 5×9 figures and a pair of 7×9 arrows.
const rows = [
  [14,17,17,19,21,25,17,17,14],
  [4,12,20,4,4,4,4,4,14],
  [14,17,1,1,2,4,8,16,31],
  [31,1,2,4,6,1,1,17,14],
  [2,6,10,18,18,31,2,2,2],
  [31,16,16,30,1,1,1,17,14],
  [6,8,16,16,30,17,17,17,14],
  [31,17,1,2,2,4,4,8,8],
  [14,17,17,17,14,17,17,17,14],
  [14,17,17,17,15,1,1,2,12],
  [30,17,17,17,30,17,17,17,30],
  [8,28,62,107,73,8,8,8,8],
  [8,8,8,8,73,107,62,28,8]
];

export const phoneScan = {value:0};
// The hall matrix is denser than the travelling display. Two adjacent
// columns form each stem of the static 10 in f023, f036 and f037.
const hallRows=[
  [62,99,99,103,107,115,99,99,62],
  [12,28,60,108,12,12,12,12,63],
  [62,99,3,6,12,24,48,96,127],
  [126,3,6,12,30,3,3,99,62],
  [6,14,30,54,102,102,127,6,6],
  [127,96,96,126,3,3,3,99,62],
  [30,48,96,96,126,99,99,99,62],
  [127,3,6,12,24,24,48,48,48],
  [62,99,99,99,62,99,99,99,62],
  [62,99,99,99,63,3,3,6,60],
  [126,99,99,99,126,99,99,99,126],
  [8,28,62,107,73,8,8,8,8],
  [8,8,8,8,73,107,62,28,8]
];
const cache=new Map();
function litDiodes(horizontal) {
  if(cache.has(horizontal))return cache.get(horizontal);
  // R stores the die, G the reflected light in the surrounding acrylic.
  // Integrating these with mipmaps keeps distant reflections legible.
  const cell = 144, pitch = cell / 12, w = cell * rows.length;
  const pixels = new Uint8Array(w * cell * 4);
  (horizontal?rows:hallRows).forEach((glyph, index) => {
    for (let j=0;j<9;j++) for (let i=-3;i<=3;i++) {
      if (!(glyph[j] & (1 << ((index < 11 && horizontal ? 2 : 3) - i)))) continue;
      const x0 = (index + .5) * cell + i * pitch;
      const y0 = cell * .5 + (4-j) * pitch;
      for (let y = y0-21; y < y0+21; y++) for (let x = x0-21; x < x0+21; x++) {
        const r2 = ((x+.5-x0)**2 + (y+.5-y0)**2) / (pitch*pitch);
        const k = 4*(x + w*y);
        pixels[k] = Math.min(255,pixels[k] + 255*Math.min(1, 3.6*Math.exp(-16*r2)));
        pixels[k+1] = Math.min(255,pixels[k+1] + 98*Math.exp(-1.6*r2));
      }
    }
  });
  const atlas = new THREE.DataTexture(pixels,w,cell);
  atlas.generateMipmaps = true;
  atlas.magFilter = THREE.LinearFilter;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.needsUpdate = true;
  cache.set(horizontal,atlas);
  return atlas;
}

const vertexShader = `
varying vec2 screen;
varying vec3 eye;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  eye = cameraPosition - world.xyz;
  screen = uv - .5;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const fragmentShader = `
varying vec2 screen;
varying vec3 eye;
uniform vec2 size;
uniform vec3 symbols;
uniform sampler2D diodes;
uniform bool horizontal;
uniform float phase, scroll;
uniform float phoneScan;
float lobe(float x) { return exp(-x*x); }
vec2 glyph(float code, vec2 d) {
  vec2 coord = clamp(d/12.+.5,.003,.997);
  vec2 a = texture2D(diodes,vec2((coord.x + max(code,0.))/13.,coord.y)).rg;
  return a * step(0.,code) * (1.-smoothstep(5.6,6.,max(abs(d.x),abs(d.y))));
}
void main() {
  vec2 p = screen * size;
  float radius = horizontal ? .009 : .004;
  vec2 edge = abs(p)-.5*size+radius;
  float inset = radius - length(max(edge,0.)) - min(max(edge.x,edge.y),0.);
  if (inset<0.) discard;
  vec3 v = normalize(eye);
  vec2 pitch = horizontal ? vec2(.0062,.0065) : vec2(.00477,.00494);
  vec2 arrowPitch = horizontal ? vec2(.0061,size.y/16.) : vec2(.00617,.00447);
  vec2 arrow = horizontal ? vec2(-.0537,scroll) : vec2(.001,.0271);
  vec2 number = horizontal ? vec2(.023,0.) : vec2(.004,-.0228);
  float spread = (symbols.y >= 0.) ? (horizontal?3.25:4.22) : 0.;
  vec2 d = (p-number)/pitch;
  vec2 trace = (p-arrow)/arrowPitch;
  vec2 head = glyph(symbols.z,trace);
  // A sixteen-row scan. A second tap lets the shaft run off the lower
  // edge and reappear at the top without a discontinuity in the mip LOD.
  if(horizontal) head += glyph(symbols.z,trace+vec2(0.,(scroll<0.?-16.:16.)));
  vec2 numberLamps = glyph(symbols.x,d+vec2(spread,0.))
                   + glyph(symbols.y,d-vec2(spread,0.));
  vec2 lamps = head + numberLamps * (1.-(horizontal?.476:.0)*phoneScan);
  // Cool reflection off the transom cover, or a wash from a hall troffer.
  vec3 glass;
  if (horizontal) {
    float s = screen.y-.19+1.5*(v.y+.62)+.6*pow(abs(screen.x-.23),2.);
    float lit = lobe(3.5*(screen.x-.23));
    float streaks = lobe((s-.2)*65.) + lobe((s+.43)*41.) + .8*lobe((s+.54)*70.);
    streaks += lobe((s+.524+1.07*pow(abs(screen.x-.288),2.))*91.);
    streaks += .7*lobe((s+.403+1.49*pow(abs(screen.x-.315),2.))*63.);
    float glint = lobe((screen.x+.492)*25.)*lobe((screen.y+.22-screen.x*.081)*18.);
    glass = vec3(.128,.144,.192) + vec3(.577,.608,.696)*lit*(lobe(8.6*(s-.021))+.553*streaks);
    float flare = lobe((screen.x+.477)*27.)*lobe((screen.y+.257-.938*(screen.x+.5))*19.);
    glass += vec3(.458,.488,.542)*(glint+.72*flare);
    glass += .17*lobe((screen.x+.489)*37.)*lobe((screen.y+.46)*54.);
    glass += .38*lobe(23.*(screen.x+.305))*lobe(57.*(screen.y+.418-.199*(screen.x+.35)));
    glass *= .61+.39*smoothstep(.0004,.0037,inset);
  } else {
    float s = v.y+.304;
    glass = vec3(.033,.023,.038) + vec3(.132,.131,.143)*lobe(s*14.)*smoothstep(-.448,-.392,v.x);
    glass += vec3(.19,.21,.24)*lobe((v.y+.219)*25.)*smoothstep(-.26,.1,v.x);
    glass *= mix(1.,.522,smoothstep(.02,.135,v.x));
    glass += .018*(.5-screen.y);
  }
  glass += vec3(.058,.065,.072)*lobe((inset-.001)*1200.);
  // Diode multiplexing sampled by the phone shutter. Vary one row at
  // a time. The floor remains readable and Explore uses steady lighting.
  float row = floor((p.y-number.y)/pitch.y+.5);
  float wave = sin(phase+.574*row+.115*floor(p.x/pitch.x+.5));
  float hot = lobe(1.27*(wave-.652));
  float scan = mix(1.,horizontal?.282+.684*hot:.419+.653*hot,phoneScan);
  if(!horizontal){
    scan *= 1.+.137*phoneScan*lobe((screen.y+.146)*9.);
    scan*=1.-.39*phoneScan*smoothstep(.15,.276,screen.y);
    float bank=symbols.x==1. && symbols.y>=0. ? .698+.462*smoothstep(-.026,.026,p.x) : 1.;
    scan*=mix(1.,bank,phoneScan);
  }
  scan *= 1.+.091*phoneScan*cos(row*2.49+phase);
  scan *= horizontal ? .93 : mix(1.296,1.072,phoneScan);
  vec3 rgb = sRGBTransferEOTF(vec4(glass,1.)).rgb;
  rgb += vec3(1.,.001,.092)*scan*(1.39*lamps.r + .297*lamps.g);
  gl_FragColor = vec4(rgb,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createLED(width=.10, height=.179, horizontal=false) {
  const uniforms = {
    phoneScan,diodes:{value:litDiodes(horizontal)}, size:{value:new THREE.Vector2(width,height)},
    horizontal:{value:horizontal}, scroll:{value:0}, symbols:{value:new THREE.Vector3(1,-1,-1)}, phase:{value:0}
  };
  const material = new THREE.ShaderMaterial({uniforms, vertexShader, fragmentShader});
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,height),material);
  function update(floor, dir, t=0) {
    const a = floor<0 ? 10 : floor>=10 ? 1 : floor;
    const b = floor<0 ? -floor : floor>=10 ? floor%10 : -1;
    uniforms.symbols.value.set(a,b,dir > 0 ? 11 : dir < 0 ? 12 : -1);
    // f074 to f079 show just over nine diode rows of travel a second.
    const row = (Math.round((t-38)*9.16+15.034)+8) % 16;
    if (horizontal) uniforms.scroll.value = Math.sign(dir)*height*((row+16)%16-8)/16;
    uniforms.phase.value = (t*1.63 % 1) * Math.PI*2;
  }
  return {mesh,update};
}
