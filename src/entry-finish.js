import * as THREE from 'three';
import { D } from './dimensions.js';
import { finish,reflectionCode } from './finish.js';
import { roomLight } from './upstairs-light.js';

// The two perpendicular glass entrances have very different backgrounds.
// Pale marble returns a broad, bright band to the lower part of the metal,
// while above the latch the dark room across the glass occupies most of it.
export function mullion() {
  return finish('Stainless door stiles',roomLight+`
    vec3 finishSurface(vec3 eye) {
      vec3 n=normalize(norm);
      float h=at.y;
      float office=step(at.x,leftWall+.21);
      float u=mix(at.x,at.z,office);
      float crown=smoothstep(1.829,1.86,h);
      float apron=1.-smoothstep(.08,.156,h);
      vec2 p=vec2(u,h);
      vec2 b=mix(p,p.yx,max(crown,apron))*vec2(3429.,24.);
      float scratch=noiseAt(b);
      float brush=.43*noiseAt(b*vec2(.03,.35))+.31*noiseAt(b*.21)+.26*scratch;
      float joint=bell((h-.013)*126.);
      vec2 spots=(.39*pairAt(p*17.)+.23*pairAt(p*83.)+.38*pairAt(p*257.));
      float oil=.035*smoothstep(.16,.36,spots.x)*bell((h-1.05)*4.38);
      float roll=.031*(brush-.5)+.006*spots.y;
      vec3 t=mix(vec3(1.,0.,0.),vec3(0.,0.,1.),office);
      vec3 d=reflect(-eye,normalize(n+t*roll+vec3(0.,roll*.54,0.)));
      float v=dot(d,t), vy=d.y;
      float side=abs(dot(n,t));
      float front=1.-smoothstep(.21,.91,side);
      float returnLight=bell((v+.23)*1.6)*bell((vy+.41)*3.2);
      // Drawn stainless is fairly diffuse except at low grazing angles.
      float m=.548+.06*office+.146*returnLight-.066*bell((h-1.17)*2.13);
      m-=.075*bell((h-.185)*5.36)*office+.063*apron;
      m-=.147*bell(h*12.)+.17*joint;
      m+=.042*(brush-.5)+.035*spots.x-oil;
      m+=.042*sin(7.4*u+1.9*h)+.024*bell((v-.021)*46.);
      m+=.038*bell((vy-.13)*24.)+.027*bell((vy-.058)*20.);
      m+=.073*bell((vy-.157)*13.)*bell((v+.214)*8.);
      m+=.058*bell((vy+.355)*13.)*bell((v+.186)*11.);
      m-=.06*exp(-abs(h-1.835)*61.);
      m-=.178*crown+.032*bell((h-1.64)*8.);
      m+=.127*bell((h-1.913)*38.)*(.53-.41*smoothstep(1.26,1.75,u));
      m+=.082*bell((h-1.811)*9.71)*(.56+.44*sin(119.*h+44.*v));
      m+=.019*cos(h*42.)*smoothstep(1.16,1.77,h);
      m-=.099*bell((h-.096)*113.);
      m+=.057*bell((h-.083)*38.)*bell((u-2.01)*4.);
      vec3 band=vec3(.91,.90,.78)*bell((u-1.62)*8.3)*(.072+.334*crown)*smoothstep(1.39,1.94,h);
      band+=vec3(.11,.13,.17)*bell((u-1.024)*9.2)*crown;
      band+=vec3(.387,.37,.26)*bell((u-1.701)*8.)*crown*bell((h-1.956)*34.);
      band+=vec3(.174,.178,.181)*bell((u-1.476)*11.)*crown;
      band+=vec3(.193,.213,.293)*bell((u-1.17)*4.8)*bell((h-1.977)*11.);
      band+=vec3(.241,.247,.22)*bell((h-1.843)*116.)*bell((u-1.737)*7.6);
      vec3 c=linearize(vec3(1.,.972,.921)*m);
      c+=(.16+.84*office)*band;
      vec3 reflected=environment(at,d,.31);
      vec3 broad=mix(c,mix(reflected,c,.37),1.-front);
      broad+=reflected*.022*bell((h-1.81)*6.5);
      vec2 point=at.xz+(ceiling-h)*d.xz/max(.01,d.y);
      float glare=bell(length((point-vec2(-3.4,1.24))*vec2(5.6,4.9)));
      broad+=vec3(2.76,2.62,2.34)*glare*smoothstep(.49,.62,d.y)*front*office;
      broad*=1.-.19*bell((u-1.587)*13.)*bell((h-.089)*24.);
      broad*=1.-.57*bell((u-1.621)*16.)*bell((h-1.010)*37.)*office;
      broad*=1.-.67*joint;
      // A narrow fluorescent reflection crosses both top corners
      // of the meeting stile. The letterbox above it is less reflective.
      float spine=bell((u-1.555)*10.7);
      float edge=bell((u-1.634)*33.)+bell((u-1.451)*35.);
      float upper=smoothstep(1.61,1.873,h);
      float heat=spine*upper*(.21+.23*bell((h-1.944)*39.))+.163*edge*upper;
      broad+=vec3(1.,.924,.754)*heat*office;
      broad*=1.-office*(.321*spine+.155*bell((u-1.047)*15.))*bell((h-1.025)*1.523);
      broad*=1.-office*.24*bell((h-.947)*1.694);
      broad+=vec3(.084,.09,.098)*office*bell((h-1.715)*46.)*spine;
      // A cold reflection on the upright opposite the lift. Above
      // head height the tube in front of the doors breaks into two
      // narrow bars, bisected by the extrusion at the top of the glass.
      if(office<.5){
        float pair=bell((u-${D.eastSeam})*6.4);
        broad+=vec3(.115,.141,.162)*pair*bell((h-1.86)*12.);
        float near=bell((u-${D.eastPost})*11.7);
        float lit=smoothstep(.79,1.3,-eye.z*1.52)*smoothstep(.094,.24,-eye.x);
        float rim=bell((u-${D.eastPost}+.036)*369.);
        broad*=1.-.517*near;
        broad+=vec3(.01,.022,.036)*near*lit*(1.-apron);
        broad+=rim*vec3(.079,.081,.092);
        float bright=bell((d.y-.091)*139.)*bell((h-1.873)*13.91);
        broad+=near*vec3(1.27,1.51,1.71)*bright*lit;
      }
      return broad*(.913+.056*brush);
    }
  `);
}

// The curved parts are close enough to span an entire reflected room. Trace
// the dominant walls at their finite distance, then add narrow bright lines
// for the troffer blades and glass-door jambs seen in the cylindrical pull.
export function polishedTube() {
  return finish('Mirror polished tubular pulls',roomLight+`
    vec3 finishSurface(vec3 eye) {
      vec3 n=normalize(norm);
      float hair=noiseAt(vec2(at.x+at.z,at.y)*vec2(2600.,63.));
      vec3 d=reflect(-eye,normalize(n+vec3(.006,.004,.004)*(hair-.5)));
      float floorLight=smoothstep(-.15,.51,-d.y);
      float band=1.-smoothstep(-.02,.56,d.z);
      float glass=smoothstep(.51,.98,-d.x);
      float low=step(at.y,.84);
      float tilt=smoothstep(.24,.94,abs(n.y));
      vec3 c=mix(vec3(.048,.037,.051),vec3(.18,.169,.159),band);
      c=mix(c,vec3(.432,.412,.367),floorLight);
      c=mix(c,vec3(.037,.033,.036),.65*glass);
      c+=vec3(.273,.257,.24)*smoothstep(.24,.91,d.y);
      c+=vec3(.448,.407,.366)*tilt;
      c*=.547+.35*bell((d.x+.202)*1.38)+.23*tilt;
      float a=atan(d.z,d.x);
      float dark=bell((a-1.96)*4.6)+.78*bell((a+.556)*6.)+.7*bell((a+2.61)*7.);
      float crest=bell((a-.92)*8.7)+bell((a+1.90)*7.4)+bell((a+2.716)*16.);
      c*=1.-.8*dark;
      c+=vec3(.54,.493,.416)*crest*(.34+.66*tilt);
      c+=vec3(.553,.534,.490)*bell((d.y-.326)*11.)*(.26+.71*tilt);
      c+=vec3(.38,.338,.291)*bell((d.z+.887)*22.)*low;
      float polish=bell((at.y-.787)*18.)*smoothstep(.44,.87,noiseAt(at.xy*613.));
      float banding=bell((d.z-.462)*15.)+bell((d.z+.12)*17.);
      float rib=bell((d.x+.931)*20.)+.9*bell((d.x+.73)*26.);
      c*=.291+.125*hair-.081*polish;
      c+=.183*banding+.27*rib;
      c*=.691+.309*tilt;
      c+=.492*bell((d.y-.221)*23.);
      float facet=pow(max(0.,dot(d,normalize(vec3(.392,.81,.201)))),11.);
      float latch=step(at.x,-4.);
      c+=(.121+.893*facet)*latch;
      c*=.67+.33*smoothstep(.103,.492,-d.y)+.4*tilt;
      c+=vec3(.691,.664,.614)*bell((d.x-.133)*21.)*tilt;
      c+=vec3(.44)*bell((d.y-.292)*44.)*tilt;
      return c;
    }
  `);
}

export function stayFinish(ctx) {
  return finish('Folded door stay',reflectionCode+`
    vec3 finishSurface(vec3 eye) {
      vec2 p=abs(norm.y)>.5 ? at.zx : vec2(at.x+at.z,at.y);
      float brush=noiseAt(p*vec2(684.,7.));
      float variation=noiseAt(p*vec2(67.,2.3));
      float mixLight=.91*bell((at.y-1.732)*64.)+.64*bell((at.y-1.643)*86.);
      float wear=.59+.28*brush+.13*variation;
      float side=abs(norm.x);
      float j=clamp(1.-abs(dot(eye,norm)),0.,1.);
      float groove=cos(432.*p.x);
      float shadow=.75+.25*smoothstep(.03,.32,at.y);
      vec3 stain=vec3(.438,.434,.442)+vec3(.213,.201,.182)*mixLight;
      stain+=.09*variation+.016*groove+.053*side;
      vec3 sheen=linearize(stain*shadow*wear)+abs(norm.y)*vec3(.092,.074,.058);
      float lip=smoothstep(.4,.985,abs(norm.y));
      float depth=max(0.,${D.hallBack}-at.z);
      float rear=1.-smoothstep(.01,.048,depth);
      vec3 parallax=world;
      parallax.z+=2.*depth*max(.0,1.-length(world-cameraPosition)/3.29);
      vec4 address=matrix*vec4(parallax,1.);
      vec2 uv=address.xy/max(.0001,address.w);
      vec3 ghost=textureLod(map,clamp(uv,.0001,.9999),1.94).rgb*gain;
      ghost=mix(ghost,textureLod(map,clamp(uv,.0001,.9999),3.41).rgb*gain,.19+.61*(1.-rear));
      ghost*=step(0.,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
      sheen*=.68+.15*variation+.23*side;
      float light=bell((at.y-1.677)*22.);
      sheen+=vec3(.076,.068,.047)*light*sq(variation)*side;
      sheen+=vec3(.047,.028,.019)*lip*brush;
      sheen*=1.-.45*bell(at.y*6.);
      sheen+=vec3(.024,.023,.022)*rear;
      sheen+=vec3(.269,.223,.167)*side*bell((at.y-.522)*3.8);
      sheen+=vec3(.058,.047,.042)*side*bell((at.y-.928)*5.3);
      ghost*=1.-.774*bell((at.y-.774)*5.14);
      return sheen+ghost*(.031+.12*sq(j)+.284*side*rear+.029*lip)+.026*sq(j);
    }
  `,ctx.office);
}

export function glazing(ctx,key) {
  // The second reflection in uncoated glass is slightly displaced.
  // Keep the light added in linear space, with brighter whites from the
  // mirror image of the fluorescent tubes and a weak blue edge tint.
  return finish('Office glass · '+key,reflectionCode+`
    vec3 finishSurface(vec3 eye) {
      float cosTheta=clamp(dot(eye,norm),.0,1.);
      float grazing=pow(1.-cosTheta,4.);
      vec2 skew=pairAt(st*vec2(17.,2.7));
      vec2 pitch=pairAt(at.xy*11.);
      vec2 drift=(skew*.00068+pitch*.00048);
      vec3 image=projected(drift,.26);
      vec3 ghost=projected(drift+vec2(.0022,-.0007)*(1.-cosTheta),.61);
      image=mix(image,ghost,.245);
      image=mix(image,min(image,vec3(.151))+.39*image, .68*(1.-smoothstep(.144,.36,cosTheta))*smoothstep(.255,.804,eye.y));
      float energy=max(image.g,image.b);
      float hot=smoothstep(.92,2.29,energy);
      float frost=.28*noiseAt(st*209.)+.33*noiseAt(st*51.)+.39*noiseAt(st*12.);
      float smudge=smoothstep(.54,.89,frost)*bell((at.y-1.125)*4.8);
      float r=${key==='entrance'?'.060':'.127'}+grazing*.927+.572*hot;
      float floorReturn=smoothstep(.03,.486,eye.y);
      float rear=${key==='office'?'1.':'0.'};
      r*=1.+floorReturn*(.34+1.28*rear)*(1.-.919*smoothstep(.486,.901,energy));
      float track=bell((at.x+2.48)*6.)*rear;
      // Light catches the uncoated cut edges at grazing incidence.
      float mask=smoothstep(.35,.79,cosTheta);
      float chip=bell((at.x+2.26)*4.73)*rear;
      vec3 haze=vec3(.138,.128,.118)*chip*(1.-mask);
      haze*=.016+1.486*bell((at.y-1.679)*8.4)+.55*bell((at.y-1.437)*7.8)+.192*floorReturn;
      r+=.218*chip*(1.-mask)*smoothstep(1.21,1.38,at.y);
      // The pair of curved handgrips block the grazing reflection in
      // the space between them. Glare survives only from the troffers.
      vec2 d=vec2(at.x-(${D.glassSeam}),at.y-${D.pullY});
      float grip=bell(d.x*6.31)*bell(d.y*3.213);
      r*=1.-.801*grip*rear;
      r*=1.-.38*mask*floorReturn*(1.-rear);
      r+=.066*track*floorReturn;
      vec3 glare=vec3(.002,.003,.006)*(1.+.73*smudge);
      glare+=vec3(.012,.023,.038)*bell((at.y-1.84)*4.6)*(.2+softNoise(st*vec2(7.,.24)));
      float tint=mix(1.,.582,chip*mask);
      return haze+glare+image*vec3(.954,.986,1.03)*r*tint;
    }
  `,ctx[key],{transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
}
