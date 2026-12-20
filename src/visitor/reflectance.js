import * as T from 'three';
import { fade } from './shape.js';

// Estimate the broad tonal field on a quarter-size copy, keeping the
// original map for fine detail. At roughly 1,150 texels per metre, three
// dilated filter steps cover about 25 mm on either side. Brightness and
// colour edges stop hair leaking into a cheek or a nearby UV island.
export function reflectanceGuide(rgba, width, height) {
  const count = width*height;
  const light = new Float32Array(count), warmth = new Float32Array(count);
  const temp = new Float32Array(count), result = new Uint8Array(count*2);
  for (let i=0;i<count;i++) {
    const r = rgba[4*i], g = rgba[4*i+1], b = rgba[4*i+2];
    light[i] = .213*r+.715*g+.072*b;
    warmth[i] = r-b;
    // Skin in these two maps is considerably warmer than cream cloth.
    result[2*i+1] = Math.round(255*fade(20,42,r-b)*fade(7,22,r-g));
  }
  function pass(src,dst,dx,dy) {
    const offset = dx+dy*width;
    for (let y=0,i=0;y<height;y++) {
      for (let x=0;x<width;x++,i++) {
        const a = x>=dx && y>=dy ? i-offset : i;
        const b = x+dx<width && y+dy<height ? i+offset : i;
        const left = weight(src[a]-src[i], warmth[a]-warmth[i]);
        const right = weight(src[b]-src[i], warmth[b]-warmth[i]);
        dst[i] = (src[i]+src[a]*left+src[b]*right)/(1+left+right);
      }
    }
  }
  for (const step of [1,2,4]) {
    pass(light,temp,step,0);
    pass(temp,light,0,step);
  }
  for (let i=0;i<count;i++) result[2*i] = Math.round(light[i]);
  return result;
}

function weight(l,c) {
  const x = 1+l*l/1764+c*c/361;
  return .84/(x*x);
}

export function makeGuide(map) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = map.image.width/4;
  const h = canvas.height = map.image.height/4;
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(map.image,0,0,w,h);
  const pixels = reflectanceGuide(ctx.getImageData(0,0,w,h).data,w,h);
  const texture = new T.DataTexture(pixels,w,h,T.RGFormat);
  texture.name = 'Visitor · broad shading and skin';
  texture.wrapS = map.wrapS;
  texture.wrapT = map.wrapT;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// Use bind coordinates only for material identification. Illumination
// belongs to the posed surface. Work in linear light after sRGB decode.
export const reflectance = `
  uniform sampler2D guide, fibres;
  uniform float blouse;
  struct Surface {
    vec3 albedo;
    float skin, hair, shoe, trousers, rim, strand;
  };

  // The atlas runs the cheek colour right over A's glasses. The actual
  // frame sits proud of the face on a shallow tilted plane. Isolate that
  // thin slice in bind space, leaving the nose and recessed eyes alone.
  float spectacles(vec3 p) {
    float depth = p.x-.12*(p.y-.898);
    float shell = smoothstep(.075,.0775,depth)*(1.-smoothstep(.0786,.080,depth));
    float height = smoothstep(.8965,.8985,p.y)*(1.-smoothstep(.920,.922,p.y));
    float bridge = smoothstep(.9115,.913,p.y)*(1.-smoothstep(.9145,.916,p.y));
    float side = abs(p.z+.0015)+min(0.,p.y-.905)*1.1;
    return shell*height*max(smoothstep(.005,.007,side),bridge);
  }

  Surface fabric(vec3 source, vec3 bindPos, vec2 field) {
    float y = bindPos.y;
    float tone = field.x*255.;
    float skin = field.y;
    // The grey hoodie has unusually deep painted shadows. Its shaded
    // folds overlap the bright end of the hair's luminance distribution.
    float hoodie = (1.-blouse)*smoothstep(.40,.55,y)*(1.-smoothstep(.81,.855,y));
    float dark = 1.-mix(smoothstep(63.,114.,tone),smoothstep(48.,82.,tone),hoodie);
    float hair = (1.-skin)*smoothstep(.842-.062*blouse,.869-.04*blouse,y)*dark;
    float shoe = (1.-skin)*(1.-smoothstep(.036,.072,y));
    float trousers = (1.-smoothstep(.46,.64,y))*dark*(1.-shoe);
    // Measured midtones of the two outfits in the colour map's
    // original encoding. Bring back only part of each deviation.
    float white = mix(smoothstep(169.,206.,tone),1.,blouse);
    float target = mix(134.,mix(218.,207.,blouse),white);
    float amount = mix(.53,.39,white);
    target = mix(target,mix(30.,36.,blouse),dark);
    amount = mix(amount,.22,dark);
    target = mix(target,mix(147.,155.,blouse),skin);
    amount = mix(amount,.46,skin);
    target = mix(target,29.,hair);
    amount = mix(amount,.52,hair);
    float offset = clamp((target-tone)*amount,-29.,17.);
    float ratio = clamp(1.+offset/(tone+14.),.67,1.26);
    vec3 c = source*pow(ratio,2.4);

    // Suppress the fixed warm studio cast on neutral fabric and the
    // pink cast on the palms. Leave the hue of the dark cloth alone.
    float neutral = (1.-skin)*(1.-dark);
    float grey = dot(c,vec3(.213,.715,.072));
    c *= 1.-.31*hair*smoothstep(.046,.206,grey);
    c = mix(c,vec3(grey),.61*neutral+.088*skin);
    c.b *= 1.-.18*skin*(1.-smoothstep(.55,.71,y))*(1.-blouse);
    float rim = (1.-blouse)*spectacles(bindPos);
    c = mix(c,vec3(.008+.17*grey)+.043*c,rim);

    // The blouse is particularly smooth in the atlas. Reuse the room's
    // filtered noise table at millimetre scale. It stays fixed to the
    // material through a turn and averages away in a distant reflection.
    vec2 thread = bindPos.zy+bindPos.x*vec2(.71,-.49);
    vec2 weave = texture2D(fibres,thread*1.68).rg-.5;
    float nap = mix(.026,.158,blouse);
    nap = mix(nap,.19,trousers);
    nap = mix(nap,.067,skin);
    nap *= (1.-rim)*(1.-shoe)*(1.-hair);
    c *= 1.+nap*(weave.x+.41*weave.y);
    // A long, narrow variation along a lock of hair breaks up the
    // reflection of the large overhead panels.
    vec2 flow = vec2(thread.x+.0023*sin(126.*y),.12*y);
    float strand = (texture2D(fibres,flow*2.69).b-.5)*hair;
    c *= 1.+.35*strand;
    return Surface(c,skin*(1.-rim),hair*(1.-rim),shoe,trousers,rim,strand);
  }
`;
