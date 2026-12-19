import * as T from 'three';
import { granite } from './granite.js';
import { NIGHT as n } from './plan.js';
import { surfaceUniforms, surfaceShader, worldVertex } from './surfaces.js';
import { passingLight, wetRoadLight, oncoming } from './headlights.js';

// The checkerboard spans rectangular slabs. Lens fits against f090–093 put
// the pitch down the corridor at .56 m and the width at about .93 m.
// A single continuous surface keeps the joints stable all the way to the road.
const shadeStone = `
  ${surfaceShader}
  ${passingLight}
  ${wetRoadLight}
  uniform sampler2D grainStone;
  const vec2 matCentre = vec2(${n.matX}, ${n.matEnd - n.matLength / 2});
  const vec2 matHalf = vec2(${n.matW / 2}, ${n.matLength / 2});
  const vec2 tilePitch = vec2(${n.tileW}, ${n.tileD});
  const vec2 tileOrigin = vec2(${n.tileX}, ${n.tileZ});
  const vec2 chair = vec2(${n.chairX}, ${n.chairZ});

  // The shafts of light shiver in the direction of polish. The mirror
  // target can't represent the lamps' radiance once they're subpixel.
  float lamp(vec3 r, vec3 bulb, float spread) {
    vec3 L = normalize(bulb-world);
    vec2 axis = vec2(r.x*L.z-r.z*L.x,(r.y-L.y)*.49);
    float d = dot(axis,axis) * spread;
    float lobe = .54*sq(1./(1.+1.35*d)) + .37/(1.+d) + .09/(1.+.099*d);
    return lobe*smoothstep(.72,.94,dot(L,r));
  }

  // The polished dark sill holds a narrower amber core than the
  // granite indoors. In the light-coloured courses the lobe dies away.
  float canopyLamp(vec3 r,vec3 bulb,float spread) {
    vec3 L=normalize(bulb-world);
    vec2 axis=vec2(r.x*L.z-r.z*L.x,(r.y-L.y)*.487);
    float d=dot(axis,axis)*spread;
    float lobe=.712*sq(1./(1.+1.27*d))+.211/(1.+d)+.077/(1.+.328*d);
    return lobe*smoothstep(.784,.929,dot(L,r));
  }

  // Double image from the bright shop fittings seen through the
  // entrance glazing. A narrow central highlight survives downsampling.
  float twin(vec3 r,vec3 light) {
    vec3 L=normalize(light-world);
    vec2 axis=vec2(r.x*L.z-r.z*L.x,r.y-L.y);
    vec2 a=axis*vec2(161.,177.);
    vec2 b=(axis+vec2(.0007,.0194))*vec2(137.,238.);
    return (1.21*sq(atten(a))+.922*sq(atten(b))+.182*(atten(a)+atten(b)))*smoothstep(.83,.97,dot(L,r));
  }

  // All four surfaces use the footprint measured before any divergent
  // branch, including where a pixel quad straddles the outside threshold.
  vec2 footprint;
  float joint(vec2 p, vec2 pitch, float width) {
    vec2 d = abs(fract(p/pitch+.5)-.5)*pitch;
    vec2 px = max(vec2(.0002),.47*footprint);
    vec2 cov = min(width/px,clamp((px+width-d)/(px*2.),0.,1.));
    return max(cov.x,cov.y);
  }

  void main() {
    vec2 p = world.xz;
    vec3 eye = normalize(cameraPosition-world);
    vec4 coarse = texture2D(grain,p*.064)-.5;
    vec4 grit = texture2D(grain,p*.63)-.5;
    vec4 dust = texture2D(grain,p*1.49)-.5;
    vec4 broad = texture2D(grain,p*.011)-.5;
    vec2 ripple = .65*coarse.xw + broad.xy + .45*grit.yz;
    vec2 strand = texture2D(grain,p*vec2(.046,.009)).rg-.5;
    vec2 rippleNormal = .012*ripple+.005*strand;
    vec3 r = reflect(-eye,normalize(vec3(rippleNormal.x,1.,rippleNormal.y)));
    float grazing = 1.-sat(eye.y);
    float fresnel = sq(sq(grazing));
    float gloss = .16 + fresnel*.32;
    vec3 diff;
    float seam = 0.;
    float lod = 1.2;
    float occ = 1.;
    vec3 highlights = vec3(0.);
    float grainAmplitude = .14;
    float scatter = dot(grit,vec4(.9,.75,.5,.32)) + dot(dust,vec4(.96,1.3,.57,.12));
    float field = dot(coarse,vec4(.13,.09,.14,.12)) + dot(broad,vec4(.04,.08,.02,.01));
    vec4 grit2 = texture2D(grain,p*.347)-.5;
    float fleck = smoothstep(.17,.39,.54*grit.r+.80*grit2.z+.51*dust.r);
    // Quartz grains sit in irregular darker clusters rather than a
    // continuous grey noise field. Keep those clusters sharp at the
    // distance of the open car without aliasing the individual grains.
    vec4 quartz=texture2D(grain,p*.619+.0038*grit2.rg)-.5;
    float facet=dot(quartz,vec4(.392,.493,.39,.27))+dot(grit.zy,vec2(.26,.377));
    float mineral=smoothstep(.145,.311,facet)-smoothstep(.115,.287,-facet);
    float stone = scatter + field + dot(grit2,vec4(.57,.429,.51,.26)) + .23*fleck;
    stone += (.574*mineral+.27*facet)*(1.-smoothstep(5.9,8.7,p.y));
    vec2 distortion = ripple*.0042;
    vec3 mica = vec3(0.);
    vec2 cracks = vec2(0.);
    vec2 dx=dFdx(p),dy=dFdy(p);
    footprint=abs(dx)+abs(dy);
    if(p.y<8.815) {
      // Rotate and offset the two crystal fields independently per tile.
      // Explicit gradients keep their mip widths finite at a slab edge.
      mat2 turn=mat2(.668,.744,-.744,.668);
      vec2 index=floor((p-tileOrigin)/tilePitch);
      vec2 jitter=.137*index+.002*coarse.xy;
      vec4 chips=textureGrad(grainStone,1.626*p+jitter,1.626*dx,1.626*dy);
      mat2 tilt=2.582*turn;
      vec4 powder=textureGrad(grainStone,tilt*p-jitter*.73,tilt*dx,tilt*dy);
      vec4 c=chips-.5,d=powder-.5;
      float diffuse=sat((p.y-4.8)*.27);
      float veil=smoothstep(.242,.433,eye.y);
      float contrast=(.736+.264*veil)*(1.-.229*diffuse);
      contrast*=1.-.188*smoothstep(.616,.792,eye.y);
      float row=mod(index.x+index.y,2.);
      float value=1.541*c.r+1.626*d.r-.041;
      // White inclusions in the pale slabs, small dark flakes in the slate.
      float white=smoothstep(.237,.368,c.r+.21*d.r);
      float flecks=smoothstep(.204,.368,-c.r-.21*d.r);
      float cluster=mix(.394*white-.566*flecks,.736*white-.226*flecks,row);
      stone=(.351*stone+value+cluster+.041*(1.-2.*row))*contrast;
      vec2 orientation=c.gb+.292*d.gb;
      vec2 direction=vec2(.227*r.x,.15+.167*r.z);
      float flash=atten((orientation-direction)*vec2(12.26,7.311));
      float glint=sat((chips.a+.39*powder.a-.358)*2.348);
      mica=vec3(.228,.217,.201)*glint*flash;
      mica+=vec3(.119,.107,.084)*white*glint*row;
      float tint=.039*(c.g-.37*d.b);
      mica+=vec3(tint,-.21*tint,-.34*tint);
      cracks=orientation;
    }
    float z = p.y;
    float clearCoat = 1.;

    if (z < ${n.glass}) {
      // Cool indirect illumination in the shadow of the first-floor canopy.
      vec2 tp = p - tileOrigin;
      vec2 slab = floor(tp/tilePitch);
      float light = mod(slab.x+slab.y,2.);
      diff = mix(vec3(.149,.147,.184),vec3(.331,.326,.319),light);
      seam = joint(tp,tilePitch,.00144);
      if(z<tileOrigin.y-5.*tilePitch.y) {
        diff=vec3(.144,.144,.181);
      }
      if (z>tileOrigin.y) {
        // Deep grey border along the glass, interrupted at the sill.
        seam = joint(tp,vec2(tilePitch.x,.576),.00176);
        diff = vec3(.149,.139,.173);
      }
      float spill = atten((p-vec2(-.25,1.2))*vec2(.42,.85));
      diff += spill*vec3(.014,.023,.038);
      diff *= .93 + texture2D(grain,slab*.241).b*.137;
      diff *= .67+.33*atten((p-vec2(-.58,1.77))*vec2(.35,.617));
      float fill = 1.-smoothstep(3.33,3.71,z);
      diff += vec3(.036,.034,.042)*fill;
      float under=atten((p-vec2(-.137,2.231))*vec2(.474,.842));
      diff+=vec3(.013,.019,.018)*under;
      // The open lift bathes the threshold in cooler light.
      float cool=smoothstep(.46,.769,eye.y)*exp(-.617*max(.0,z-.953));
      diff+=vec3(.039,.066,.088)*cool;
      float grazingDark=1.-smoothstep(.217,.462,eye.y);
      diff*=1.-.368*grazingDark;
      diff += vec3(.01,.015,.023)*atten((p-vec2(-.262,3.261))*vec2(1.5,2.3));
      diff += vec3(.033,.037,.025)*atten((p-vec2(.287,.959))*vec2(1.4,2.1));
      float wall = min(z,min(p.x+${-n.minX},${n.maxX}-p.x));
      occ *= (.54+.46*smoothstep(0.,.32,wall))*(1.-.26*exp(-max(.0,wall)*1.5));
      occ *= 1. - .66*atten((p-chair)*vec2(4.,4.));
      vec2 foot = abs(p-chair)-vec2(.19,.19);
      occ *= 1. - .78*atten(foot*34.);
      float slide = smoothstep(.94,.98,abs(p.x+${-n.entry}));
      // Scuffed rubber slippers and mop residue around the leg tips.
      vec2 toe=abs(p-chair+vec2(.018,-.015))-vec2(.171,.193);
      float wear=atten(toe*vec2(16.,18.));
      float chalk=smoothstep(.16,.391,coarse.x+.47*grit2.g);
      diff*=1.+.113*wear*(chalk-.5);
      occ*=1.-.339*wear*chalk;
      float brush=smoothstep(.154,.413,coarse.r-.5*grit.g+.28*broad.w);
      float track=slide*exp(-abs(z-${n.glass})*6.24);
      diff*=1.-.121*track*(.485+brush);
      diff+=.013*track*grit2.w;
      occ *= 1.-.45*slide*exp(-abs(z-${n.glass})*23.);
      float lightPatch=1.-.096*atten((p-vec2(.24,1.31))*vec2(2.3,2.5));
      diff*=lightPatch;
      diff+=vec3(.031,.033,.026)*smoothstep(2.21,3.46,z)*smoothstep(.457,.791,eye.y);
      grainAmplitude = .164+.071*(1.-light);
      grainAmplitude*=.829+.171*smoothstep(.176,.468,eye.y);
      seam*=.671;
      distortion+=cracks*.0057;
      lod = 2.47 + strand.x*.874;
      gloss = .131 + .217*fresnel + strand.x*.087;
      vec2 st = p - matCentre;
      st.x += (matHalf.y-st.y)*${n.matSkew}+.0016*coarse.r;
      st.y += .009*st.x+.002*coarse.b;
      vec2 edge = matHalf - abs(st);
      float lip = min(edge.x,edge.y);
      float join = abs(mod(matHalf.y-st.y+${n.sheetLength*.5},${n.sheetLength})-${n.sheetLength*.5});
      float tail = max(1.-smoothstep(.019,.025,join),1.-smoothstep(.020,.022,edge.y));
      float tab = tail*(.028+.013*coarse.r+.004*grit.b);
      occ *= 1.-.34*exp(-abs(lip+tab)*155.);
      if (lip > -tab) {
        // Three temporary floor protectors. Clear tape on the joins bunches
        // into loose creases. The older pieces pick up shoe marks and dust.
        float crinkle=sin(st.y*2.721+st.x*4.623);
        float offset=.018*crinkle+.007*sin(st.y*11.314+st.x*7.027);
        vec2 wrinkles=vec2(st.x+.162*st.y+offset,st.y-.287*st.x);
        float sweep=mod(st.x+st.y*.0167+.002*coarse.y,.046);
        float peel=1.-smoothstep(.001,.0021,sweep);
        float mend=1.-smoothstep(.016,.042,abs(st.x-.063-st.y*.053));
        float tear=1.-smoothstep(.031,.06,abs(st.y+.027+st.x*.026));
        vec4 tape = texture2D(grain,wrinkles*vec2(.187,.027)+.003*coarse.xy)-.5;
        vec3 torn = texture2D(grain,wrinkles*vec2(.039,.221)+.003*broad.zy).rgb-.5;
        float wrinkled = tape.r*.72 + tape.b*.34 + .31*coarse.r;
        float heel = smoothstep(.22,.39,.58*coarse.g+.45*broad.y+.43*grit2.g);
        float dirt = smoothstep(.13,.4,torn.y*.89+broad.b*.86);
        float crimp = 1.-smoothstep(.002,.022,abs(st.y-.964+coarse.b*.003));
        diff = vec3(.647,.622,.569) + vec3(.139*field-.037*grit.r+.058*broad.y);
        float toe=smoothstep(.108,.354,.77*coarse.y+.93*broad.y+.41*dust.b);
        float tread=texture2D(grain,st*vec2(.101,.418)+.002*coarse.rb).x;
        diff+=.051*crimp-.083*heel-.071*dirt-.035*toe*(.1+tread);
        diff-=.026*mend-.049*tear;
        // Faint marks at the edge of the temporary covering where the
        // trolleys turn. Two circumferential grooves in the rubber tyre.
        vec2 swivel=(st-vec2(-.193,.969))*vec2(1.,.744);
        float arc=length(swivel);
        float run=1.-smoothstep(.0,.089,abs(st.x+.11));
        float skid=(1.-smoothstep(.001,.004,abs(abs(arc-.159)-.0054)))*run;
        diff-=vec3(.139,.122,.113)*skid*(.31+.69*tread);
        diff-=vec3(.083,.077,.072)*toe*tear;
        // Bright diagonal across the crease, a shallow curved scratch
        // and the two little black notches on the top sheet (f093–096).
        float curve=st.x+.138-.457*(st.y-1.264)+.311*sq(st.y-1.26);
        float track=smoothstep(.993,1.211,st.y)*(1.-smoothstep(1.39,1.68,st.y));
        float scuff=1.-smoothstep(.001,.0045,abs(curve-.002*coarse.g));
        diff-=.117*track*scuff*(.724+.516*tread);
        vec2 nick=st-vec2(-.246,.883);
        vec2 notch=st-vec2(.366,.359);
        nick.x-=.218*nick.y+.001*grit.r;
        notch.x-=.097*notch.y+.001*grit.g;
        float cut=sq(atten(nick*vec2(118.,56.)))+sq(atten(notch*vec2(206.,68.)));
        cut+=.533*sq(atten((st-vec2(.251,1.259))*vec2(162.,107.)));
        cut+=.381*sq(atten((st-vec2(-.137,1.271))*vec2(164.,116.)));
        float blue=atten((st-vec2(-.284,1.542))*vec2(6.24,3.741));
        float flap=1.-smoothstep(.002,.023,abs(st.y-1.767+.03*st.x));
        float reflection=flap*atten((st-vec2(.329,1.758))*vec2(11.3,17.2));
        diff+=vec3(.084,.094,.081)*blue;
        diff+=vec3(.158,.262,.424)*reflection;
        float approach=smoothstep(.352,.522,eye.y);
        float returnLight=smoothstep(-.47,.139,eye.z);
        diff*=(vec3(1.,1.019,.985)+vec3(-.145,-.127,-.133)*approach*(1.-.83*returnLight));
        grainAmplitude = .018;
        seam = (1.-smoothstep(.0,.008,join))*.5;
        gloss = .032;
        clearCoat = .04;
        occ *= .967+.033*smoothstep(.0,.012,lip);
        float line = min(lip+.0025*coarse.y,join+.003*coarse.x);
        float film = max(1.-smoothstep(.041,.046,line), 1.-smoothstep(.339,.367,st.y));
        if (film>.01) {
          vec3 backing = lip < .036 + coarse.r*.002 ? vec3(.529,.467,.267) : vec3(.656,.637,.571);
          backing*=.992+.06*field-.016*grit.x+.039*sin(st.x*9.7+st.y*8.2)+.113*broad.r;
          backing*=1.-.119*approach*(1.-.83*returnLight);
          diff = mix(diff,backing + .041*coarse.r,film);
          float crease = smoothstep(.069,.204,wrinkled) * (.61+.44*coarse.r);
          float pleat = smoothstep(.28,.314,abs(torn.x))*.69;
          float shine = sat(.101 + crease*.89 + grit.r*.104 + pleat*.33);
          diff+=vec3(.039,.034,.031)*crease*film;
          diff -= vec3(.064)*dirt*film;
          gloss+=film*(.037+.278*shine);
          float lift=pow(shine,2.);
          float ragged=smoothstep(.36,.418,.107*torn.x+.27*coarse.x+abs(wrinkled));
          float overlap=1.-smoothstep(.006,.024,abs(st.x-.22+.006*st.y+.002*coarse.g));
          float joiner=1.-smoothstep(.002,.004,abs(line-.036));
          diff+=vec3(.079)*joiner*film;
          diff-=vec3(.044,.041,.038)*peel*film;
          float shred=smoothstep(.2,.317,st.y+.11*coarse.r);
          float tornEdge=smoothstep(.127,.368,torn.x-.7*coarse.r);
          diff-=.036*lip*tornEdge;
          float fold=exp(-join*4.317)*(.697+.522*coarse.y);
          float clear=1.-smoothstep(.304,.364,st.y);
          // Clear film glints mainly where the sheets overlap. The
          // angle changes along each fold, and across the viewer's path.
          vec2 creases=vec2(.38*tape.r+.151*torn.y,.198*tape.g+.152*torn.b);
          vec3 ray=reflect(-eye,normalize(vec3(creases.x,1.,creases.y)));
          vec2 ceiling=p+ray.xz*2.682/max(ray.y,.047);
          vec2 strip=abs(ceiling-vec2(-.639,2.4));
          float tube=atten(vec2(max(0.,abs(strip.x-.839)-.248)*2.31,max(0.,strip.y-2.1)*1.37));
          float edgeGlint=atten((ray.xz-vec2(.4,.814))*3.2);
          float sun=smoothstep(.369,.89,dot(ray,vec3(-.548,.423,.719)));
          float direction=.051+(.91*fold+.351*shred)*sun+.511*tube+.419*edgeGlint;
          gloss+=.13*overlap*ragged;
          float glint=.089*shine+.496*lift+.039*overlap+.071*ragged+.051*peel;
          glint*=.704+.581*torn.y+.192*coarse.b+.386*fold;
          highlights+=vec3(film*glint*direction*(.193+.803*clear+.328*fold));
          highlights+=vec3(.091*film*tube);
          float edgeLight=atten((st-vec2(.308,.36))*vec2(12.8,54.));
          float tabLight=atten((st-vec2(.327,1.761))*vec2(15.6,111.));
          highlights+=vec3(.173,.244,.391)*(edgeLight+tabLight);
          highlights+=vec3(.044,.073,.088)*lift*sun;
          float stripe=smoothstep(.043,.173,wrinkled-.24*torn.r+.11*torn.b);
          stripe*=.87+.54*coarse.z+.27*torn.g;
          highlights+=vec3(.159,.196,.211)*(.213+.821*stripe)*clear*(.236+.764*sun);
          gloss+=.229*tube*clear;
          highlights+=vec3(.103,.104,.064)*atten((st-vec2(.335,-.124))*vec2(7.08,4.18))*sun;
          highlights+=vec3(.079,.096,.092)*smoothstep(.083,.253,wrinkled+.47*torn.x)*fold*sun;
          float dustFold=smoothstep(.119,.367,-wrinkled+.317*torn.r+.253*coarse.g);
          diff-=.034*dustFold*(.452+.611*clear);
          // Loose strands of brown backing adhere to the border tape.
          float snag=1.-smoothstep(.001,.0055,abs(lip-.024+.002*coarse.g));
          float rim=smoothstep(.018,.371,coarse.w+.41*dust.g+.129*sin(st.y*61.));
          diff-=vec3(.184,.168,.152)*snag*rim;
          distortion+=.071*creases;
          lod = .85;
        }
        // When looking back from the arcade, the counter-reflection
        // deepens between the shiny ridges of the film.
        float returnPath=smoothstep(.041,.574,-r.z);
        float ridge=1.-smoothstep(.002,.006,abs(join-.027+.002*coarse.b));
        float tapeEdge=(1.-smoothstep(.0,.012,abs(lip-.038)))*smoothstep(.009,.031,lip);
        float crease=smoothstep(.012,.149,wrinkled-.362*torn.x);
        float fold=exp(-join*47.);
        float pinch=exp(-abs(lip-.042)*79.);
        float cold=smoothstep(.549,.878,eye.y);
        float ripple=.621+.328*coarse.z+.253*grit.y;
        float scuffEdge=smoothstep(.142,.428,torn.y*.591+coarse.y*.571+grit.b*.332);
        float gritBand=exp(-abs(st.x-.034-.097*st.y)*5.17);
        diff*=1.-returnPath*(.092+.051*film+.057*scuffEdge*gritBand+.093*ridge);
        gloss*=1.-returnPath*(.239+.136*cold);
        highlights*=1.-returnPath*(.173+.179*cold);
        diff+=returnPath*vec3(.044,.027,.009)*tapeEdge;
        highlights+=returnPath*vec3(.079,.086,.082)*ripple*crease*(.316*pinch+fold);
        occ*=1.-returnPath*(.091*fold+.069*pinch);
        float chip=sq(atten((st-vec2(.443,.063))*vec2(176.,88.)));
        occ*=1.-.733*cut-.621*chip;
      }
    } else if (z<8.815) {
      vec2 q = p-vec2(${n.padX},${n.padZ});
      seam = joint(p-vec2(-1.37,${n.padZ}),vec2(1.12,.545),.0028);
      float stripe = mod(floor(q.y/.545),2.);
      float warm = atten((p-vec2(-2.74,7.64))*vec2(.5,.64));
      float cool = atten((p-vec2(3.16,7.71))*vec2(.61,.74));
      diff = mix(vec3(.226,.177,.135),vec3(.124,.097,.074),stripe);
      if (q.y < 0.) {
        // Two darker courses and a narrow infill below the aluminium
        // plate. Cross joints at z≈5.29 and 5.82 read in f096–098.
        seam=joint(p-vec2(-1.363,5.294),vec2(1.12,.506),.0033);
        float x=abs(fract((p.x+1.363)/1.12+.5)-.5)*1.12;
        float y=abs(fract((z-5.294)/.506+.5)-.5)*.506;
        vec2 edge=vec2(x,y)-vec2(.0044,.0042);
        vec2 aa=max(vec2(.00087),footprint*.573);
        vec2 line=min(.00144/aa,clamp((aa+.00137-abs(edge))/(aa*2.),0.,1.));
        float bright=max(line.x,line.y*.287);
        seam*=mix(.683,1.029,smoothstep(.46,.58,eye.y));
        highlights+=vec3(.184,.161,.117)*bright*(.817+.419*grit.g);
        diff = vec3(.13,.11,.102);
        diff*=.831+.169*smoothstep(.271,.614,eye.y);
      }
      float exterior = smoothstep(-.151,.039,q.y);
      diff += (vec3(.322,.211,.064)*warm + vec3(.156,.238,.33)*cool)*exterior;
      diff *= .603 + .37*atten((p-vec2(-.64,6.83))*vec2(.167,.41));
      diff *= .69 + .31*smoothstep(.0,1.6,9.56-z);
      // At low viewing angles the stone reflects the dark street instead
      // of scattering the light from immediately above the arcade.
      float low = 1.-smoothstep(.047,.548,eye.y);
      diff *= 1.-vec3(.594,.678,.774)*low;
      float lobby=1.-smoothstep(.255-.096*exterior,.365-.12*exterior,eye.y);
      diff*=1.-lobby*vec3(.365,.449,.564);
      diff+=cool*vec3(.004,.032,.136)*smoothstep(.338,.549,eye.y);
      diff*=1.-vec3(.112,.056,.018)*smoothstep(1.1,2.68,p.x)*smoothstep(.273,.51,eye.y);
      diff+=vec3(.045,.038,.028)*atten((p-vec2(5.29,5.42))*vec2(.62,1.13));
      diff += cool*vec3(.001,.006,.051);
      float coldArcade=atten((p-vec2(.35,7.436))*vec2(.429,.672));
      diff+=vec3(-.039,-.005,.017)*coldArcade*exterior;
      diff+=vec3(.014,.007,-.011)*warm*(1.-exterior);
      float grazing=smoothstep(.342,.487,eye.y);
      vec2 pool=p-vec2(-1.628,6.469);
      float mouth=atten(pool*vec2(1.49,1.621));
      diff+=vec3(.176,.127,.039)*mouth*grazing*exterior;
      diff*=1.-vec3(.028,.131,.291)*(1.-grazing)*exterior;
      diff*=1.+.071*grazing*(1.-exterior);
      diff*=1.-.082*stripe*exterior;
      float shield=atten((p-vec2(-1.769,5.343))*vec2(4.014,2.311));
      occ*=1.-shield*(.53-.387*grazing);
      diff*=1.-.103*coldArcade*exterior;
      // The cool downlight washes the arcade on either side of the
      // solitary bike. Its broad oval breaks up in the rougher dark bands.
      vec2 spot=p-vec2(1.131,6.786);
      vec2 skew=.733*vec2(spot.x-.916*spot.y,spot.y+.916*spot.x);
      float localPool=atten(skew*vec2(2.71,1.42));
      float rise=smoothstep(.28,.474,eye.y);
      vec3 wash=vec3(.212,.294,.397)*localPool*localPool;
      float spill=atten((p-vec2(.278,7.784))*vec2(.674,1.261));
      wash+=spill*vec3(.031,.044,.049);
      diff+=wash*(.32+.68*rise)*exterior;
      diff-=vec3(.062,.052,.041)*smoothstep(6.039,6.136,z)*(1.-smoothstep(6.496,6.941,z));
      diff+=vec3(.038,.088,.084)*atten((p-vec2(-1.23,7.576))*vec2(1.56,1.986))*rise;
      diff*=1.+(.021-.048*stripe)*spill;
      // Tungsten light under the ribbed canopy warms the same band at
      // the other end. The lobe stretches away from the glowing post.
      vec2 amber=p-vec2(-2.347,6.918);
      float broadPool=atten(amber*vec2(1.673,.749));
      float edgeLight=.43+.57*smoothstep(.224,.437,eye.y);
      diff+=vec3(.317,.224,.11)*broadPool*edgeLight*exterior;
      float colx = mod(p.x+4.08+4.32,8.64)-4.32;
      float column = length(vec2(colx,z-${n.columnZ.toFixed(2)}))-${n.radius};
      occ *= 1.-.74*exp(-max(column,0.)*9.);
      occ *= 1.-.45*exp(-max(column,0.)*2.2);
      occ *= 1.-.52*exp(-abs(z-${n.glass})*15.)*smoothstep(1.,1.38,abs(p.x+${-n.entry}));
      grainAmplitude = mix(.271,.123,exterior);
      gloss = mix(.244,.168,exterior) + .236*fresnel + strand.y*.045;
      lod = 2.11 + strand.x*.74;
      // The rubber skirt of the automatic door leaves a dusty track
      // and the narrow anti-slip bar sits a little above the paving.
      float threshold=exp(-abs(z-${n.glass})*7.517);
      float brush=smoothstep(.112,.312,coarse.b+.41*grainAmplitude*grit.y+.31*broad.g);
      float toe=1.-smoothstep(.54,1.304,abs(p.x+${-n.entry}));
      diff*=1.-.126*threshold*brush*(1.-.446*toe);
      diff+=.004*threshold*(grit.y+brush*grit2.r);
      vec2 pad=max(vec2(0.),abs(q)-vec2(${n.padW/2},.056));
      occ*=1.-.787*exp(-length(pad)*99.);
      occ*=1.-.139*exp(-length(pad)*18.);
      // The curved cladding is by far the brightest object over the
      // paving. Its blurred image under the drip line reads through the
      // glazing. Keep its actual reflected shape in the rough footprint.
      vec2 toPost=vec2(colx,z-${n.columnZ.toFixed(2)});
      float hop=-dot(toPost,r.xz)/max(.019,dot(r.xz,r.xz));
      float height=hop*r.y;
      vec2 axis=normalize(r.xz+vec2(.00002));
      float side=toPost.x*axis.y-toPost.y*axis.x;
      float mask=(1.-smoothstep(.31,.679,abs(side)))*smoothstep(.013,.301,height);
      mask*=1.-smoothstep(2.669,3.253,height);
      float roll=exp(-abs(side+.229+.073*coarse.g)*6.24);
      float reflection=mask*(.535+.228*(1.-eye.y));
      gloss+=.40*reflection;
      lod+=1.45*reflection;
      grainAmplitude*=1.-.691*reflection;
      diff*=1.-(.527+.108*exterior)*reflection;
      highlights+=reflection*(vec3(.163,.084,.011)*exterior+vec3(.101,.069,.029)*roll);
      occ*=1.-.234*reflection*(1.-exterior);
      occ*=1.-.121*reflection*roll;
      float wet = smoothstep(.103,.481,dot(broad,vec4(.44,.51,.83,.29))+.26*coarse.b);
      diff *= 1.-.119*wet;
      gloss += .141*wet;
      distortion += .004*wet*coarse.bg;
      // Beyond the lobby the same granite band passes the shutters.
      // Distant bays are lit by their own spots. Keep the dark stripe
      // continuous at the low angles along the arcade.
      float ends=smoothstep(4.471,8.793,abs(p.x+.814));
      float row=mod(p.x+8.4,8.64)-4.32;
      float flood=atten((vec2(abs(row),z)-vec2(1.047,7.648))*vec2(1.011,.931));
      float office=atten((p-vec2(5.227,5.161))*vec2(.631,1.629));
      float parcel=atten((p-vec2(-16.387,5.162))*vec2(.832,1.301));
      float archive=atten((p-vec2(13.938,5.413))*vec2(.954,1.217));
      float edge=exp(-abs(z-4.8)*3.38);
      vec3 overcast=vec3(.031,.024,.017)+vec3(.111,.083,.041)*flood;
      overcast+=vec3(.023,.019,.013)*(1.-stripe)*exterior;
      vec3 spillover=vec3(.09,.053,.014)*office+vec3(.023,.062,.066)*parcel;
      spillover+=vec3(.034,.022,.014)*archive;
      diff=mix(diff,max(vec3(0.),.781*diff)+overcast,ends);
      diff+=spillover*smoothstep(2.891,5.442,abs(p.x));
      occ*=1.-.323*edge*ends;
      highlights+=vec3(.167,.114,.078)*lamp(r,vec3(4.739,2.153,3.438),2561.)*ends;
      highlights+=vec3(.053,.111,.137)*lamp(r,vec3(-16.031,2.128,3.499),2113.)*ends;

    } else if (z<${n.kerb}) {
      vec2 q = p - vec2(.13,8.815);
      seam = joint(q,vec2(.32,.483),.0027);
      float earth = mod(floor(q.x/.32)*.317,1.);
      diff = vec3(.131,.092,.052) + (earth-.5)*.025;
      diff *= .518 + .482*smoothstep(.091,.293,eye.y);
      float light=.064*atten((p-vec2(-3.21,9.44))*vec2(.41,1.31));
      diff += vec3(1.,.694,.31)*light;
      grainAmplitude = .147;
      gloss = .044 + .044*fresnel;
      lod = 3.12;
      vec2 bay = vec2(mod(q.x+4.32,8.64)-4.32,z-${n.bay});
      float chip = smoothstep(.197,.274,dot(coarse,vec4(.396,.273,.421,.145))+.37*grit.z);
      float scuff = .012*grit2.y+.016*coarse.x;
      float stripe = 1.-smoothstep(.033,.051,abs(z-9.944+scuff));
      diff = mix(diff,vec3(.142,.064,.047),stripe*(.36-.31*chip));
      float west=smoothstep(-.72,.89,p.x);
      float westLight=atten((p-vec2(2.11,10.27))*vec2(.469,.807));
      float paintZ=mix(10.279,10.477,west);
      float white=1.-smoothstep(.027,.054,abs(z-paintZ+scuff));
      white+=(1.-smoothstep(.027,.05,abs(abs(bay.x+scuff)-mix(.909,.813,west))))*smoothstep(paintZ-.039,paintZ+.003,z);
      float mark = sat(white)*(1.-.882*chip)*smoothstep(.792-.121*west,1.017-.201*west,abs(bay.x));
      diff+=mark*mix(vec3(.638,.571,.469),vec3(2.13,1.881,1.409),west);
      diff+=westLight*vec3(.193,.164,.079)*smoothstep(9.24,10.267,z);
      diff+=westLight*vec3(.297,.221,.124)*atten(vec2(.0,(z-paintZ)*8.632));
      diff+=vec3(.089,.086,.049)*atten((p-vec2(.186,10.532))*vec2(.93,1.366));
      diff *= .926-.223*chip+.157*broad.g;
      occ *= 1.-(.306-.104*west)*smoothstep(9.987,10.453,z);
      occ *= 1.-.23*atten((p-vec2(.13,10.33))*vec2(1.11,2.));
      if (z>9.85) {
        occ *= 1.-.76*atten(bay*vec2(2.,1.4));
        occ *= 1.-.331*smoothstep(paintZ+.007,paintZ+.272,z)*smoothstep(.86,1.1,abs(bay.x));
      }
    } else {
      // Wet road and broken white paint, with ripples stretching the highlights.
      float farWalk = smoothstep(${n.far},${n.far+.05},z);
      float divider=mix(15.819,22.423,step(${n.median},z));
      float wear=.012*grit2.r+.019*coarse.y+.006*grit.b;
      float chip=smoothstep(.127,.318,grit.b+.47*grit2.g+.52*coarse.r);
      float period=abs(fract((p.x+.092)/7.38+.5)-.5)*7.38;
      float phase=1.-smoothstep(1.694,1.711,period+.026*grit2.w);
      float dash=(1.-smoothstep(.047,.062,abs(z-divider+wear)))*phase;
      float edge=1.-smoothstep(.039,.047,abs(z-12.031+wear));
      float paint=max(edge,dash)*(1.-.701*chip);
      diff = vec3(.032,.023,.021) + vec3(.052,.041,.033)*farWalk;
      float warm=atten((p-vec2(8.32,22.19))*vec2(.15,.128));
      float cool=atten((p-vec2(-5.78,24.58))*vec2(.176,.283));
      float yard=atten((p-vec2(-3.56,29.7))*vec2(.237,.102));
      diff += warm*vec3(.096,.06,.041)+cool*vec3(.045,.069,.109);
      diff += yard*vec3(.137,.207,.298)*farWalk;
      if(z>26.77) {
        float boxes=atten((p-vec2(-5.348,27.989))*vec2(1.51,.852));
        boxes+=atten((p-vec2(-5.116,36.207))*vec2(1.811,.968));
        boxes+=atten((p-vec2(-2.149,30.176))*vec2(1.812,2.146));
        occ*=1.-.842*sat(boxes);
        occ*=1.-.441*exp(-abs(p.x+6.457)*2.968);
        diff*=.862+.197*broad.r+.084*grit.b;
        seam=joint(p,vec2(.781,1.432),.0057);
      }
      diff+=vec3(.248,.23,.194)*paint;
      gloss = mix(.172+.191*fresnel,.127,farWalk);
      grainAmplitude = .034;
      lod = 2.24+broad.r;
      distortion *= vec2(2.6,14.);
      if(z<${n.far}) {
        // Broken aggregate, wider seams from resurfacing and smooth
        // wheel paths interrupt what would otherwise be a single mirror.
        vec4 crush=texture2D(grain,p*vec2(.022,.172))-.5;
        vec4 bedrock=texture2D(grain,p*.0046)-.5;
        float stone=facet+.51*grit.r+.23*dust.g;
        float lane=mix(14.806,21.41,step(${n.median},z));
        float a=abs(abs(z-lane+.107*bedrock.g+.022*coarse.w)-.801);
        float track=1.-smoothstep(.056,.38,a+.118*crush.x);
        float flood=smoothstep(.03,.203,.547*bedrock.b+.27*broad.b+.137*crush.w+.044*grit2.y);
        float water=sat(.201+.573*flood+.197*track+.24*coarse.g+.154*crush.x);
        float slick=1.-smoothstep(.11,.38,abs(z-12.024+.218*broad.r));
        float gutter=1.-smoothstep(11.794,11.963,z);
        float dirt=smoothstep(.12,.264,.71*coarse.y+.53*broad.r+.29*grit2.g);
        float edge=abs(z-12.191+.031*coarse.r+.086*broad.y+.011*grit2.g);
        float seam=1.-smoothstep(.004,.027,edge);
        // Delaminated joints on either side of previous asphalt repairs.
        vec2 course=abs(fract((p+vec2(.819,-.391)+.04*broad.rb+.007*grit2.gr)/vec2(6.727,4.73)+.5)-.5);
        float breakage=smoothstep(.141,.328,.67*coarse.r+.329*broad.y+.519*crush.r);
        float crack=(1.-smoothstep(.001,.004,min(course.x,course.y)))*(.261+.727*breakage);
        vec2 groove=abs(p-vec2(-6.13,13.649)+.083*broad.rg+.012*grit2.xz)-vec2(.802,.436);
        float rut=max(groove.x,groove.y);
        float tarmac=1.-smoothstep(.003,.029,abs(rut));
        tarmac+=.378*(1.-smoothstep(-.013,.033,rut));
        diff*=.847-.284*water+.36*bedrock.y+.168*stone-.31*seam+.237*chip-.211*crack-.221*tarmac;
        diff+=vec3(.031,.026,.017)*slick*dirt;
        diff*=1.-.322*gutter;
        gloss=(.158+fresnel*.176)*(.881+.743*water-.291*paint);
        gloss+=.062*seam+.051*slick+.112*tarmac;
        grainAmplitude=.086-.032*water;
        lod=2.607+broad.w-.91*water;
        distortion=ripple*vec2(.012,.059)*(1.12-.53*water)+crush.xy*vec2(.017,.032);
        vec3 ray=normalize(r+vec3(.047*coarse.r,.051*crush.y,.056*grit2.b));
        float sparkle=.453+water*.871+stone*.437+.184*coarse.y;
        highlights+=reflectedTraffic(world,ray,433.+water*464.,sparkle);
      }
    }
    if (world.y>.106) {
      // The opposite sidewalk sits 11 cm above the road. Deep shadows
      // tie the trees and the bicycle down to its wet, patched pavers.
      vec2 q=p-vec2(0.,25.118);
      float lip=1.-smoothstep(.078,.171,q.y);
      seam=joint(q,vec2(.638,.417),.0051);
      float tea=atten((p-vec2(8.924,26.661))*vec2(.209,1.171));
      float cool=atten((p-vec2(-9.656,26.62))*vec2(.186,.776));
      float dim=atten((p-vec2(-2.334,26.734))*vec2(.457,.844));
      diff=vec3(.077,.063,.057);
      diff+=vec3(.117,.072,.036)*tea+vec3(.036,.074,.128)*cool;
      diff+=vec3(.081,.113,.128)*dim;
      diff*=1.-.319*lip;
      float near=atten((p-vec2(-9.269,25.741))*vec2(6.18,6.13));
      near+=atten((p-vec2(-7.376,26.19))*vec2(1.456,6.342));
      near+=atten((p-vec2(3.508,25.741))*vec2(7.01,6.87));
      near+=atten((p-vec2(-13.619,26.048))*vec2(2.39,7.14));
      float bikes=atten((p-vec2(-12.284,26.437))*vec2(5.131,11.926));
      bikes+=atten((p-vec2(-13.347,26.437))*vec2(5.131,11.926));
      bikes+=.591*atten((p-vec2(-12.826,26.404))*vec2(1.761,4.241));
      float roots=atten((p-vec2(-10.337,25.713))*vec2(2.53,3.8));
      roots+=atten((p-vec2(-3.237,25.811))*vec2(2.47,3.61));
      roots+=atten((p-vec2(7.786,25.483))*vec2(2.941,3.96));
      float nextTree=mix(-15.58,12.46,step(.0,p.x));
      roots+=atten((p-vec2(nextTree,25.529))*vec2(2.237,3.888));
      near+=atten((p-vec2(13.46,25.316))*vec2(6.11,6.457));
      occ*=1.-.74*sat(near);
      occ*=1.-.72*sat(bikes);
      occ*=1.-.81*sat(roots);
      float paver=smoothstep(.097,.382,.648*coarse.x+.82*broad.w+.116*grit.x);
      float wet=paver*(.681+.38*coarse.y);
      gloss=.061+.173*wet+.17*fresnel;
      grainAmplitude=.097;
      lod=1.916+.64*broad.z;
      distortion=ripple*vec2(.006,.026);
    }
    if (z<11.8) {
      // Reflected pooled light follows the observer and shivers off the joints.
      float threshold=1.-smoothstep(5.972,6.121,z);
      float worn=smoothstep(4.797,5.784,z);
      float shoulder=1.-smoothstep(5.134,5.679,z);
      float cone=canopyLamp(r,vec3(-4.707-.18*shoulder,5.89+.247*shoulder,14.027),1963.);
      float street=cone*(1.046+1.327*worn+.79*smoothstep(5.211,5.641,z));
      street+=canopyLamp(r,vec3(-3.56,4.016,13.51),2144.)*(.194+1.303*smoothstep(5.092,5.451,z));
      float jamb=canopyLamp(r,vec3(-3.496,2.627,13.51),4774.);
      float doorTint=1.-smoothstep(5.844,6.039,z);
      float plate=smoothstep(4.864,5.242,z);
      float sill=canopyLamp(r,vec3(-3.512,3.11,13.51),2467.);
      highlights+=vec3(.279,.234,.199)*(jamb*.993+sill*.837)*(.184+.816*doorTint)*plate*clearCoat;
      street*=.046+.954*smoothstep(4.263,4.65,z);
      street*=.047+.953*threshold;
      float amberLift=.756*lamp(r,vec3(-4.14,5.68,15.19),3135.)*(1.-smoothstep(3.56,4.37,z));
      float far = (1.998-.839*smoothstep(5.251,5.847,z))*canopyLamp(r,vec3(-8.006,4.091,17.16),3246.);
      far*=.321+.679*threshold;
      far+=.457*canopyLamp(r,vec3(-7.047,3.488,17.16),4544.)*(1.-smoothstep(5.443,6.367,z));
      far += .392*lamp(r,vec3(-9.41,4.18,26.36),3760.);
      float gate=(1.-smoothstep(6.1,7.61,z))*smoothstep(1.164,2.181,z);
      float cove=smoothstep(6.38,7.331,z)*(1.-smoothstep(8.951,9.487,z));
      float oblique=1.-smoothstep(.148,.177,eye.y);
      cove*=.167+2.18*oblique;
      float kiosk = .794*lamp(r,vec3(4.076,3.167,26.58),6057.);
      kiosk+=cove*3.031*twin(r,vec3(4.076,3.167,26.58));
      float cold = .864*lamp(r,vec3(2.12,3.86,27.55),3457.);
      cold += cove*2.969*twin(r,vec3(2.104,3.692,27.52));
      cold += gate*1.226*lamp(r,vec3(.936,3.492,14.836),4999.);
      cold += gate*.349*lamp(r,vec3(.631,2.919,8.352),3913.);
      cold += .639*lamp(r,vec3(.51,2.89,8.19),4543.)*smoothstep(2.13,2.941,z);
      cold += .477*lamp(r,vec3(2.28,3.16,9.05),3818.);
      amberLift*=1.078-.694*smoothstep(.254,.351,diff.r);
      float shade = (1.-smoothstep(9.33,9.54,z))*smoothstep(.027,.164,gloss)*clearCoat;
      shade *= (.751+.21*strand.y+.184*grit.x+.194*cracks.x);
      shade *= 1.-.293*smoothstep(5.94,6.491,z);
      vec3 amber = vec3(1.321,.997,.341);
      highlights += shade*(amber*(street+far)+vec3(1.117,.607,.198)*amberLift + vec3(1.31,.831,.123)*kiosk + vec3(.469,.731,.913)*cold);
    }
    if(z<9.1&&r.z<-.041) {
      // Long reflected fluorescent bands at the threshold, broken up by
      // the tile joints. The polish is worn on the centreline of the lift.
      float inbound=smoothstep(.041,.593,-r.z)*(1.-smoothstep(8.73,9.1,z));
      vec2 beam=p+r.xz*2.69/max(.02,r.y);
      vec2 strip=abs(beam-vec2(-.639,2.4));
      float span=max(0.,abs(strip.x-.839)-.315);
      float fall=max(0.,strip.y-2.1);
      float tubes=atten(vec2(span*4.9,fall*1.37));
      float outer=atten(vec2(span*1.92,fall*.623));
      float ray=smoothstep(.124,.542,r.y);
      float ripple=.69+.127*strand.x+.218*broad.r+.271*grit.w;
      float amber=lamp(r,vec3(4.72,2.22,3.49),4310.);
      float lobby=lamp(r,vec3(-.25,1.126,.01),5260.);
      float mint=lamp(r,vec3(-2.647,2.66,3.126),657.);
      vec3 sign=vec3(.363,.239,.138)*amber+vec3(.287,.338,.361)*lobby;
      sign+=mint*vec3(.096,.213,.19);
      float smear=smoothstep(-.092,.304,grit2.z*.28+strand.y*.69+broad.r*.43);
      float buffed=.641+.42*smear+.108*coarse.w+.046*field;
      float dark=1.-smoothstep(.136,.288,diff.r);
      float coating=clearCoat*inbound;
      vec3 lamps=vec3(.117,.142,.168)*(tubes+.328*outer)*ray*ripple;
      highlights+=(lamps+sign)*coating;
      gloss+=(.163+.071*dark+.231*fresnel)*coating*buffed;
      lod*=1.-.351*coating;
      distortion+=coating*vec2(strand.x,coarse.z)*.0038;
      diff*=1.-(.149+.048*smear)*coating;
      // The floor is kept dry along the edges. Dark skirting and a worn
      // line along the walls meet the cold spill coming from the car.
      float threshold=smoothstep(4.7,4.984,z)*(1.-smoothstep(5.317,5.624,z));
      if(z<4.8) {
        float edge=min(min(p.x+5.4,3.24-p.x),z);
        float rust=smoothstep(.131,.247,coarse.x+.337*cracks.y+.37*grit.y);
        float dirt=exp(-max(edge-.041,0.)*8.38)*rust;
        float tight=exp(-max(.0,edge)*26.21);
        occ*=1.-inbound*(.221*tight+.113*dirt);
        diff+=vec3(.011,.006,.002)*dirt*coating;
        float near=atten((p-vec2(.013,.381))*vec2(1.882,2.343));
        float door=1.-smoothstep(.321,.684,abs(p.x));
        diff+=vec3(.037,.041,.059)*coating*near*(.521+.479*door);
        seam*=1.+.361*coating;
        grainAmplitude*=1.-.109*coating;
      }
      float toe=exp(-abs(z-4.8)*9.13)*smoothstep(.951,1.128,abs(p.x+.8));
      float jamb=atten(vec2((abs(p.x+.8)-2.021)*9.73,(z-4.8)*10.18));
      occ*=1.-inbound*(.191*toe+.297*jamb);
      diff*=1.-.226*inbound*threshold*(1.-tubes);
    }
    if(z>6.4 && z<${n.median}){
      vec3 passing=vehicleLight(world,vec3(0.,1.,0.),r);
      float spill=smoothstep(6.4,8.77,z)*(1.-smoothstep(${n.median-1},${n.median},z));
      float body=1.-smoothstep(10.91,11.86,z);
      diff+=spill*(.081+.267*body+diff*1.42)*passing;
    }
    diff *= max(0.,1.+grainAmplitude*stone*2.5);
    diff+=mica*clearCoat;
    // Preserve the reflected direction for the lower road plane by
    // mirroring the direction sample about Y=0 inside the active probe.
    vec3 mirrorPoint=vec3(world.x,-world.y,world.z);
    vec3 reflection=projectedReflection(mirrorPoint,distortion,lod,vec3(.047,.045,.058));
    vec3 color = occ * (1.-seam*.67) * (diff + reflection*gloss + highlights);
    color=mix(color,vec3(.044,.039,.046),smoothstep(42.,91.,abs(world.x))*.77);
    gl_FragColor = vec4(max(vec3(0.),color),1.);
    #include <colorspace_fragment>
  }
`;

export function paving(parent, ctx, lights=oncoming()) {
  const material = new T.ShaderMaterial({
    uniforms: {...surfaceUniforms(ctx.floor),beamAt:lights.uniform,lamps:lights.road,grainStone:{value:granite()}},
    vertexShader: worldVertex,
    fragmentShader: shadeStone
  });
  const g=new T.BufferGeometry();
  const z0=n.far+.092,z1=n.far+1.66;
  const kerb=n.kerb, far=n.far, y=n.roadY;
  g.setAttribute('position',new T.Float32BufferAttribute([
    -92,0,0, 92,0,0, 92,0,kerb,-92,0,kerb,
    -73,.112,z0, 73,.112,z0, 73,.112,z1,-73,.112,z1,
    -92,y,kerb, 92,y,kerb, 92,y,far,-92,y,far,
    -92,0,far, 92,0,far, 92,0,80,-92,0,80
  ],3));
  g.setIndex([0,2,1,0,3,2, 4,6,5,4,7,6, 8,10,9,8,11,10, 12,14,13,12,15,14]);
  g.computeVertexNormals();
  const mesh = new T.Mesh(g,material);
  mesh.name = '1F / Polished granite and wet street';
  mesh.userData.floor = true;
  parent.add(mesh);
}
