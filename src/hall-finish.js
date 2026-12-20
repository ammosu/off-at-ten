import { D } from './dimensions.js';
import { NIGHT } from './night/plan.js';
import { finish } from './finish.js';
import { roomLight } from './upstairs-light.js';

export const returnLighting=`
  float returnLights(vec3 p, vec3 eye, float blur) {
    float dy=${NIGHT.height}-p.y;
    vec2 v=p.xz+dy*vec2(-eye.x,eye.z)/max(.01,-eye.y);
    vec2 uv=vec2(abs(v.x+.59)-.695,v.y-2.4);
    float mask=boxlight(uv,vec2(.359,2.348),vec2(blur,blur*1.5));
    float falloff=.94-.24*smoothstep(.02,2.4,abs(uv.y));
    float shade=bell(cos(32.724*v.y)*4.16);
    return mask*falloff*smoothstep(.034,.148,-eye.y)*(.89-.25*shade);
  }
`;

const detail=`
  const float halfDoor=${D.doorW/2};
  const float doorHeight=${D.doorH.toFixed(3)};
  const float separation=${D.spacing.toFixed(3)};
  const float jamb=${D.jamb};
  ${returnLighting}
  float distanceToLift(float x) {
    return min(abs(x),abs(x+separation));
  }
  float plateShadow(vec2 p,vec2 size,float thick) {
    vec2 q=p+vec2(.06,.39)*thick;
    float d=rect(q,size*.5);
    return .13*exp(-max(0.,d)*.62/thick)+.29*fade(max(0.,d)*1.44/thick);
  }
  float mottling(vec2 p){
    return .5*noiseAt(p*3.)+.28*noiseAt(p*9.)+.15*noiseAt(p*25.)+.07*noiseAt(p*82.);
  }
  float chip(vec2 p,vec2 scale,float speck) {
    return fade(length(p/scale))*(.22+speck*.68);
  }
  float scrape(vec2 p,vec2 heading,float len,float width) {
    float lateral=dot(p,heading);
    float strength=fade(abs(lateral)/len);
    float dx=abs(dot(p,heading.yx*vec2(-1.,1.)));
    return strength*edgeAA(dx-width*strength);
  }
  float dirt(vec2 p) {
    float fog=mottling(p*vec2(4.,13.));
    float spots=noiseAt(p*62.)*.28+noiseAt(p*109.)*.37+noiseAt(p*228.)*.35;
    float cloud=bell(p.y*(13.+fog*33.));
    float splash=smoothstep(.53,.84,spots*.75+fog*.25)*bell(p.y*8.);
    float seal=fade(p.y/.010);
    return cloud*(.12+.4*fog)+splash*.38+seal*.19;
  }
  vec3 lampReflection(vec3 eye,vec3 p,vec2 rough) {
    float dy=ceiling-p.y;
    vec2 pos=p.xz+vec2(-eye.x,eye.z)*dy/max(.0001,-eye.y);
    float intensity=striplight(pos,rough)*smoothstep(.003,.12,-eye.y);
    return vec3(1.08,1.,.909)*intensity;
  }
`;

export function slab(uniforms) {
  return finish('Honed marble slab',roomLight+detail+`
    uniform float night;
    uniform vec3 tint;
    #ifdef SCAN_SHADOW
    uniform vec4 chest, palm;
    float visitorShadow(vec4 centre,vec2 radius) {
      // Project down from the troffer, widening the penumbra with the
      // distance from the stone. World coordinates work in reflections.
      vec2 delta = world.xy-centre.xy+vec2(.11,.55)*centre.z;
      vec2 offset = delta/(radius+.45*max(0.,centre.z));
      return centre.w*exp(-dot(offset,offset));
    }
    #endif
    // A mineral line displaced at three scales. Lateral banding is
    // correlated along its length, with a branching hairline at the edge.
    float fracture(vec2 p,vec2 direction,float span,float width) {
      float t=dot(p,direction);
      float v=dot(p,vec2(direction.y,-direction.x));
      vec2 u=vec2(33.*t,p.x*6.+p.y);
      v+=.009*(softNoise(u)-.5)+.003*(noiseAt(u*3.77)-.5)+.00089*(noiseAt(4.+p*519.)-.5);
      float strength=fade(abs(t)/span);
      float line=edgeAA(abs(v)-width*strength);
      float branch=edgeAA(abs(v+.002+abs(t)*.32)-width*.62);
      return strength*(.61*line+.33*branch+.086*bell(v*267.));
    }
    // Grey mineral beds. In a bookmatched pair the grey fades into
    // white at different rates either side of the cut. A short fold can
    // split the streak in two, bringing up a brighter edge.
    float bed(vec2 p, vec2 dir, float run, float radius, vec2 warp, float dust) {
      float t=dot(p,dir);
      float shoulder=fade(abs(t)/run);
      float z=dot(p,vec2(dir.y,-dir.x))+warp.x;
      float core=z/(radius*(.48+.46*shoulder));
      float split=(z+warp.y*2.+.019+.124*t)/radius;
      float band=.536*bell(core)+.41*bell(core*1.84-.36);
      float fork=.32*bell(split*2.7)-.149*bell(split-.85);
      return (band+fork)*shoulder*(.675+dust*.69);
    }
    vec3 finishSurface(vec3 eye) {
      vec2 p=at.xy;
      float h=p.y;
      float x=p.x;
      float slab=step(${D.courses[0]},h)+step(${D.courses[1]},h);
      float opening=distanceToLift(x);
      float joints=min(abs(h-${D.courses[0]}),abs(h-${D.courses[1]}));
      if(x>halfDoor+jamb+1.)joints=min(joints,abs(x-1.55));
      if (night>.5) {
        slab=step(${D.groundCourses[0]},h)+step(${D.groundCourses[1]},h);
        joints=min(abs(h-${D.groundCourses[0]}),abs(h-${D.groundCourses[1]}));
        if(x< -2.7)joints=min(joints,min(abs(x+3.63),abs(x+4.81)));
        if(x>1.12)joints=min(joints,abs(x-2.73));
      }
      float grain=noiseAt(p*327.);
      vec2 u=p+vec2(1.722,2.93)*slab;
      // Calcite and grey silt follow long, folded intrusions, with
      // very different orientations on adjacent slabs.
      vec2 strat=mat2(.846,.533,-.533,.846)*u;
      if(slab>1.5)strat=mat2(.948,-.32,.32,.948)*u;
      if(slab<.5)strat=mat2(.73,.684,-.684,.73)*u;
      strat.x+=.22*softNoise(u*1.38)+.023*softNoise(u*8.4)+.005*noiseAt(u*34.);
      strat+=pairAt(u*142.)*.0017;
      float cloud=mottling(strat*vec2(2.9,.74));
      float ore=.6*noiseAt(strat*vec2(10.,2.7))+.4*noiseAt(strat*vec2(17.,8.));
      float sheet=smoothstep(.41,.816,cloud)*(.42+.7*ore);
      float fissure=bell((cloud-.566)*164.);
      float sparse=fissure*smoothstep(.38,.79,ore);
      vec3 stoneTint=vec3(.004,.003,.0008)*bell((cloud-.711)*7.);
      float faint=.011*(grain-.5)+.017*(ore-.5)+.003*fissure-.021*sheet-.016*sparse;
      vec2 wrinkle=pairAt(u*7.29)*.056+pairAt(u*19.4)*.018+pairAt(p*66.)*.006;
      vec2 fold=wrinkle+pairAt(u*2.8)*.117;
      float vein=0.;
      float wash=mottling(p*vec2(6.91,4.73));
      float iron=smoothstep(.51,.71,wash*.72+ore*.28);
      float panel=bell((x+1.04)*1.6)*bell((h-1.17)*1.14)*(1.-night);
      if(slab<1.5) {
        // On the right of the working lift the adjacent cuts retain
        // the dark ribbon across the first bed joint.
        vein+=.052*bed(p-vec2(.885,1.02),vec2(.344,.939),.89,.072,wrinkle,ore);
        vein+=.038*bed(p-vec2(-1.418,.926),vec2(.504,.864),.583,.051,fold,cloud);
        vein+=.021*bed(p-vec2(-1.329,1.255),vec2(.835,.55),.401,.128,wrinkle,cloud);
        vein+=.031*bed(p-vec2(-.859,1.113),vec2(.79,-.613),.276,.069,wrinkle,ore);
      } else {
        vein=.032*bed(p-vec2(-1.359,1.595),vec2(.524,-.852),.463,.054,fold,cloud);
      }
      faint+=.021*(cloud-.5)+.022*(wash-.5)-vein*(1.-night)*(.39+.96*wash);
      faint+=panel*(.047*(wash-.5)+.019*(ore-.5)-.015*iron);
      faint+=.013*panel*(softNoise(11.6*p)-.42);
      float pores=noiseAt(u*86.);
      float pinhole=.132*smoothstep(.906,.984,pores)*smoothstep(.44,.74,noiseAt(p*339.));
      float scuff=chip(p-vec2(-1.294,.775),vec2(.006,.0067),grain)*1.8;
      scuff+=chip(p-vec2(-1.281,.769),vec2(.003,.006),grain)*1.4;
      scuff+=chip(p-vec2(-1.144,1.225),vec2(.0037,.0064),pores)*1.63;
      scuff+=chip(p-vec2(-1.151,1.221),vec2(.0034,.0045),grain)*2.34;
      scuff+=chip(p-vec2(-.951,1.09),vec2(.024,.005),grain)*.83;
      scuff+=chip(p-vec2(-.787,1.234),vec2(.006,.022),grain);
      scuff+=chip(p-vec2(-1.51,1.402),vec2(.039,.008),grain);
      scuff+=chip(p-vec2(-.702,1.669),vec2(.009,.012),pores);
      scuff+=chip(p-vec2(-.937,1.394),vec2(.004,.003),grain);
      scuff+=chip(p-vec2(-1.087,.295),vec2(.004,.014),pores);
      scuff+=.38*chip(p-vec2(-1.302,1.46),vec2(.036,.006),grain);
      // Small spots left by the old fitting and a short drag mark on
      // the stone beside the lower corner of the replacement plate.
      vec2 brass=p-vec2(-1.045,1.309);
      float rust=chip(brass,vec2(.0038,.0083),grain)*.63;
      // Small iron inclusions and a contact mark that tails off
      // to the right along one of the ridges in the cut stone.
      vec2 pit=p-vec2(-1.283,.772);
      vec2 abrasion=vec2(pit.x-.031,pit.y-pit.x*1.25);
      rust+=chip(vec2(pit.x,pit.y+.195*pit.x),vec2(.029,.008),pores)*1.52;
      rust+=chip(abrasion,vec2(.024,.018),grain)*.39;
      rust+=chip(p-vec2(-1.141,1.224),vec2(.011,.008),pores)*1.2;
      rust+=chip(p-vec2(-.966,1.409),vec2(.006,.006),grain)*1.42;
      rust+=chip(p-vec2(-.676,.194),vec2(.015,.023),pores)*1.03;
      rust+=chip(p-vec2(-.657,.209),vec2(.008,.01),grain)*1.02;
      rust+=chip(p-vec2(-.579,.571),vec2(.01,.019),pores)*1.22;
      rust+=chip(p-vec2(-.57,.588),vec2(.006,.012),pores)*1.14;
      rust+=chip(brass-vec2(-.003,.003),vec2(.008,.004),pores)*.4;
      rust+=chip(brass-vec2(-.013,.012),vec2(.004,.0048),pores)*.27;
      rust+=chip(brass-vec2(.036,-.006),vec2(.0057,.011),pores)*.52;
      vec2 stain=p-vec2(-.933,1.065);
      rust+=fade(length(stain/vec2(.012,.0021)))*(.67+.47*grain);
      scuff+=chip(p-vec2(-1.115,1.276),vec2(.0036,.0037),grain)*1.569;
      scuff+=chip(p-vec2(-1.12,1.273),vec2(.0025,.0034),grain)*1.43;
      scuff+=chip(p-vec2(-1.12,1.286),vec2(.0034,.0039),pores)*1.04;
      scuff+=chip(p-vec2(-1.174,1.904),vec2(.01,.0051),pores);
      scuff+=chip(p-vec2(-1.189,1.901),vec2(.0034,.0058),pores);
      scuff+=chip(p-vec2(-1.299,1.307),vec2(.0062,.0031),grain);
      float spall=chip(p-vec2(-1.532,1.439),vec2(.07,.14),pores)*(.4+.6*ore);
      float crack=fracture(p-vec2(-1.502,1.407),vec2(.74,.673),.097,.00068);
      crack+=fracture(p-vec2(-1.519,1.436),vec2(.332,.943),.077,.00065);
      crack+=fracture(p-vec2(-1.151,1.216),vec2(.325,.946),.107,.000482)*.81;
      crack+=fracture(p-vec2(-1.139,1.755),vec2(.008,.999),.068,.00081)*.75;
      crack+=fracture(p-vec2(-.711,1.675),vec2(.51,-.86),.104,.00036)*.49;
      float scratch=scrape(p-vec2(-1.117,1.17),vec2(.54,.84),.042,.00023)*.26;
      scratch+=scrape(p-vec2(-.797,.72),vec2(.77,.64),.041,.00077);
      scratch+=scrape(p-vec2(-1.014,1.052),vec2(.65,.764),.069,.00042);
      // Broad pools of bounced light. The bay left of the controls receives
      // less light than the jamb under the central fluorescent fixture.
      float height=bell((h-1.47)*1.6);
      float v=.721+.124*height*bell((x+.542)*1.87)-.053*bell((x+1.621)*2.56)*height;
      v+=.086*bell((x+2.83)*2.08)*bell((h-1.06)*1.46);
      v+=.031*bell((h-.71)*1.14)-.063*bell((h-.044)*7.1);
      v+=.079*bell((x-.757)*1.417)*bell((h-1.28)*1.12);
      v+=.043*bell((x+1.245)*2.148)*bell((h-.564)*1.937);
      v+=.013*bell((x+1.318)*5.42)*bell((h-1.188)*2.98);
      v-=.029*bell((x+1.441)*1.8)*bell((h-.23)*1.83);
      v-=.036*bell((x+1.583)*2.91)*smoothstep(1.61,2.04,h);
      v+=.031*bell((x+1.106)*1.74)*bell((h-1.223)*2.26);
      v-=.281*exp(-max(0.,ceiling-h)*5.72)+.073*bell((ceiling-h)*27.);
      float edge=abs(opening-halfDoor-jamb);
      v-=.07*exp(-edge*47.);
      vec3 shift=vec3(.004,-.002,-.004)+vec3(.011,.006,-.001)*smoothstep(1.58,2.11,h);
      // Diffuse cyan light by the exit and a warm return at the head.
      float passage=bell((x+2.972)*2.179);
      float lower=1.-smoothstep(1.693,1.982,h);
      shift+=passage*mix(vec3(.031,.008,-.023),vec3(.066,.102,.104),lower);
      shift-=.056*passage*bell(h*9.14);
      shift+=vec3(.009,.005,-.016)*bell((x-.901)*1.3);
      shift+=vec3(-.006,.001,.012)*bell((x+1.11)*2.47)*bell((h-.584)*1.64);
      vec3 stone=(vec3(v)+shift+faint-.008-pinhole-stoneTint)*tint;
      // The entrance has two long light wells. The middle of the lift
      // bank sees both, the ends are shaded by the perpendicular walls.
      float spread=bell((x+.712)*.366);
      float sides=min(x+${-NIGHT.minX},${NIGHT.maxX}-x);
      float corner=1.-.21*exp(-sides*5.5)-.125*exp(-sides*1.04);
      float roof=1.-.137*exp(-max(0.,${NIGHT.height}-h)*9.);
      float illumination=corner*roof*(.938+.108*spread+.096*spread*bell((h-2.3)*1.74));
      float deck=1.-.164*exp(-h*6.1);
      float groundStone=.053*(noiseAt(p*190.)-.5)+.063*(ore-.5)+.038*(cloud-.5);
      vec3 darkStone=vec3(.555,.524,.496)+groundStone+faint*1.46;
      stone=mix(stone,darkStone*illumination*deck,night);
      float seam=edgeAA(joints-.00079);
      float grout=.051*bell(joints*673.)+.163*seam;
      grout+= .026*bell(joints*43.)*(.44+.78*noiseAt(p*18.));
      grout+=.12*bell(joints*216.)*smoothstep(.72,.91,noiseAt(p*46.));
      float soil=dirt(p);
      float salts=noiseAt(p*vec2(19.,67.))+.8*noiseAt(p*56.);
      soil+=.208*bell((h-.027)*20.)*(.56+.6*salts);
      soil+=.308*smoothstep(.97,1.52,salts)*bell(h*12.);
      float water=bell((x+1.231)*3.12)*bell(h*8.6);
      float encrusted=smoothstep(.245,.66,pores*.59+grain*.41);
      soil+=.217*bell(h*34.)*(.34+encrusted)+.186*smoothstep(.67,.78,pores)*bell(h*13.);
      soil+=.07*water*smoothstep(.44,.86,noiseAt(p*51.));
      soil+=.185*bell(h*291.);
      soil+=.36*bell((x+.899)*685.)*bell((h-.051)*15.)*(.51+grain);
      soil+=.127*water+.148*smoothstep(.59,.79,noiseAt(p*vec2(221.,8.2)))*water;
      float runner=.23*bell((x+.864)*793.)*fade(h/.144);
      soil+=runner;
      float fixt=plateShadow(p-vec2(${D.callX.toFixed(2)},${D.callY}),vec2(${D.callW},${D.callH}),.013);
      fixt+=plateShadow(vec2(abs(x+1.)-.39,h-${D.displayY}),vec2(${D.displayW},${D.displayH}),.010);
      fixt+=plateShadow(p-vec2(${D.displayX},${D.plaqueY}),vec2(${D.plaqueW},${D.plaqueH}),.006);
      stone*=1.-fixt*.72-grout-.145*scratch-.229*crack;
      stone-=vec3(.092,.097,.129)*bell((x+1.39)*14.)*bell((h-1.829)*43.);
      stone-=vec3(.031,.048,.065)*bell((x+.916)*26.)*bell((h-1.103)*21.)*(.412+cloud);
      stone-=vec3(.109,.159,.222)*rust*(1.-night);
      stone-=vec3(.334,.379,.4)*(.727*scuff+.217*spall+soil*.667);
      // Hand marks just below the controls and a patch of discolouration
      // at ankle level, concentrated in the pores of the marble.
      float wipe=0.;
      vec2 smear=p-vec2(-.938,1.043);
      smear.y+=.423*smear.x+.002*wash;
      wipe+=bell((smear.y+.008)*210.)*bell((smear.x-.008)*43.);
      wipe+=bell((smear.y-.009)*156.)*bell((smear.x-.009)*33.);
      wipe+=bell((smear.y+.018)*273.)*bell((smear.x-.026)*51.);
      float transfer=bell((x+.906)*19.)*bell((h-1.178)*23.);
      stone+=panel*(vec3(.006,.003,-.004)-vec3(.003,.011,.018)*iron);
      stone-=vec3(.037,.049,.068)*transfer*(.12+1.28*wash);
      stone-=vec3(.023,.021,.018)*wipe*(.14+1.31*pores);
      stone+=vec3(.037,.034,.029)*bell(h*6.82)*(1.-night);
      stone-=vec3(.018,.027,.041)*water*(.49+.71*pores);
      // The phone and its user cut out the reflected floor on a close
      // approach. The slab above the controls still sees the troffer.
      float proxShade=bell((h-1.093)*7.3)*bell((x+1.087)*5.95);
      float proximity=1.-smoothstep(.329,.779,length(world-cameraPosition));
      stone+=panel*proximity*(vec3(.033,.028,.024)*smoothstep(1.161,1.416,h)-proxShade*vec3(.059,.046,.033));
      float grit=grain*.65+pores*.35;
      float tape=fade(length(vec2(x+1.367,h-1.837)*vec2(13.7,76.)));
      stone-=vec3(.034,.044,.062)*tape*(.68+grit);
      vec2 warp=pairAt(p*168.)*.010+pairAt(p*18.)*.009+pairAt(p*569.)*.005;
      vec3 d=eye+vec3(warp.x,warp.y,0.);
      vec3 light=lampReflection(d,at,vec2(.069,.102));
      vec2 delta=reflectedGrille(at,eye+vec3(warp.x,warp.y,0.)*.83);
      float louvers=grilleLight(delta,.0065)*smoothstep(.037,.172,-eye.y);
      // Under the steel lip the plate blocks a strip of the image.
      // The small value of the reflection on that edge makes the
      // individual louvres easier to read against the darker stone.
      float under=smoothstep(1.819,1.842,h)*bell((x+.61)*13.);
      float luster=1.-.54*under-.407*smoothstep(-.591,-.545,x);
      luster+=.113*(pores-.48);
      float specular=bell((h-1.905)*7.9)*luster;
      float projected=(ceiling-h)*d.z/max(.001,-d.y);
      float strips=.22+.78*pow(abs(cos(19.1*projected)),3.);
      float mask=.07*bell((h-1.927)*18.)*bell((x+.697)*9.4);
      mask+=bell((h-1.892)*24.)*(bell((x-.524)*7.3)+bell((x+2.50)*7.3));
      float louvres=bell((d.y+.322)*31.)*(.34+.49*pow(abs(cos(115.*h)),5.));
      float upperLight=louvres*bell((x+.612)*6.34)*bell((h-1.841)*27.);
      vec3 result=linearize(stone);
      float slats=.821+.139*cos(259.*delta.x)+.519*(grain-.38);
      float blur=boxlight(delta,vec2(.214,.069),vec2(.086,.098));
      result+=vec3(.953,.897,.734)*(louvers*.706*slats+.121*blur)*specular*(1.-night);
      result+=vec3(.849,.815,.784)*sideGrille(at,eye+vec3(warp.x,warp.y,0.)*.128,.002)*(1.-night);
      float shine=.033*bell((h-1.55)*1.9);
      result+=(light*(.926*strips*mask+shine)+vec3(.29,.238,.179)*upperLight)*(1.-night);
      if(night>.5) {
        float beams=returnLights(at,d,.231);
        float flood=bell(d.y*6.4)*bell((d.x-.306)*3.77)*bell((h-1.28)*1.99);
        result+=vec3(.088,.092,.112)*beams+vec3(.019,.034,.057)*flood;
      }
      #ifdef SCAN_SHADOW
        if (chest.w+palm.w>0.) {
          result *= 1.-.20*visitorShadow(chest,vec2(.24,.56));
          result *= 1.-.34*visitorShadow(palm,vec2(.069,.052));
        }
      #endif
      return result;
    }
  `,uniforms);
}

export function paintLeaf(uniforms) {
  return finish('Hammer enamel · landing',roomLight+detail+`
    uniform vec3 tint;
    uniform float night;
    float mark(vec2 p,float angle) {
      vec2 q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*p;
      float t=length(q*vec2(1.,.76));
      return bell(t*52.)*(.56+.44*cos(t*2019.+4.*sin(q.x*242.)));
    }
    vec3 finishSurface(vec3 eye) {
      float h=at.y;
      vec2 uv=at.xy;
      float x=distanceToLift(world.x);
      float edge=max(0.,halfDoor-x);
      vec2 noise=pairAt(uv*273.);
      vec2 dents=pairAt(uv*4.3)*.008+pairAt(uv*131.)*.00084;
      dents+=noise*.0056;
      float s=mottling(uv)*.023+.006*noise.x;
      // Recessed reach of the hall lights, including the broad dark line
      // under the door head and the contact shadow in both returns.
      float parked=1.-step(-1.,world.x);
      float base=.481+.009*world.x+.022*bell((h-1.13)*2.6);
      base+=.021*bell((h-.984)*1.293);
      base-=.021*bell((world.x+.285)*4.17)*bell((h-.888)*2.1);
      base+=.033*bell((world.x+.379)*10.26)*bell((h-1.187)*2.337);
      base-=.054*bell((world.x+.207)*3.41)*bell((h-.27)*2.376);
      base-=.026*bell((world.x-.237)*3.41)*bell((h-.483)*2.124);
      base+=.053*bell((world.x-.322)*6.8)*bell((h-1.72)*3.1);
      // The parked car is lit from one side. The light dies away
      // gradually in the right return, but still reaches the bottom
      // of the left leaf via the pale floor.
      float shade=bell((world.x+1.625)*6.4);
      base+=parked*(.043*bell((h-1.03)*1.96)-.019-.105*shade);
      base+=parked*(.062*bell((h-.32)*2.84)-.042*smoothstep(1.05,1.86,h));
      base-=parked*.029*bell((world.x+1.715)*8.7)*bell((h-1.562)*4.3);
      base-=parked*.048*bell((world.x+1.694)*7.4)*bell((h-1.19)*3.03);
      base-=.064*smoothstep(.181,.415,x)*(1.-parked);
      base-=(.277-.154*parked)*exp(-(doorHeight-h)*4.88)+.036*exp(-(doorHeight-h)*56.);
      base-=.068*exp(-abs(h-1.906)*4.1)*parked;
      base-=.026*parked*bell((h-1.96)*5.77);
      base-=.082*parked*exp(-max(.0,doorHeight-h)*183.);
      base-=.151*exp(-h*3.7)+.121*exp(-h*53.);
      base-=.034*exp(-edge*19.)+.127*exp(-edge*139.);
      base-=.014*exp(-abs(at.x)*10.);
      base+=.028*bell((world.x-.208)*6.3)*bell((h-1.21)*2.05);
      base-=.025*exp(-abs(world.x-.313)*12.1);
      base-=.021*smoothstep(.237,.322,world.x);
      float scuff=scrape(uv-vec2(-.037,.45),vec2(.994,.12),.052,.00057);
      scuff+=scrape(uv-vec2(.203,.123),vec2(.88,.5),.046,.00069);
      float fingerprints=mark(uv-vec2(-.055,1.153),.2)+mark(uv-vec2(-.027,1.146),-.7)
        +mark(uv-vec2(.081,1.254),-.9)+mark(uv-vec2(.09,1.225),-.75);
      base+=.004*noise.y-.023*fingerprints-.1*scuff-.077*dirt(uv);
      base-=.231*scrape(uv-vec2(-.018,.404),vec2(1.,0.),.016,.00094);
      base+=.038*scrape(uv-vec2(-.018,.402),vec2(1.,0.),.026,.00061);
      if(norm.z<.5) {
        // The unpainted backs and folded seams are only visible through
        // the crack from inside the car.
        vec3 c=vec3(.19,.184,.197)+s+.045*noise.y+.13*bell((h-1.74)*4.);
        c+=.13*bell((abs(uv.x)-.012)*410.);
        return linearize(c);
      }
      vec3 pigment=mix(vec3(.001,.006,-.026),vec3(.008,.001,-.01),night);
      pigment.b+=.029*smoothstep(1.32,2.075,h);
      pigment+=parked*vec3(.004,.002,-.029)*smoothstep(1.11,1.89,h);
      pigment+=vec3(.008,.003,.009)*bell((h-.176)*7.);
      vec3 color=linearize((base+s+pigment)*tint);
      vec3 d=eye+vec3(dents.x,dents.y,0.);
      vec3 light=lampReflection(d,vec3(world.x,h,world.z),vec2(.38,.45));
      float grain=.056+.011*noise.y-.019*fingerprints;
      float band=bell((d.y+.221)*47.)*.011;
      color+=light*(grain*.21+band);
      // At the right edge the light shining on the door has passed
      // through the return, giving the larger patch a clipped right side.
      vec3 p=vec3(world.x,h,world.z);
      vec3 a=vec3(${D.enamelGlints[0].join(',')});
      vec3 b=vec3(${D.enamelGlints[1].join(',')});
      vec2 spot=p.xy-d.xy*(a.z-p.z)/max(.001,d.z)-a.xy;
      vec2 flare=p.xy-d.xy*(b.z-p.z)/max(.001,d.z)-b.xy;
      float tiny=boxlight(flare,vec2(.007,.006),vec2(.021,.015));
      float reflectionPatch=boxlight(spot,vec2(.009,.013),vec2(.04,.024));
      float cut=1.-smoothstep(.022,.04,spot.x);
      float centre=boxlight(spot-vec2(.018,.011),vec2(.011,.009),vec2(.016,.018));
      float flareEdge=bell((spot.x+.041)*16.)*bell((spot.y-.214*spot.x)*71.);
      float through=smoothstep(.017,.059,spot.x)*bell((spot.y-.019)*23.)*fade(spot.x/.265);
      float beam=bell((d.y+.126)*45.)*bell((d.x+.315)*21.);
      float occlusion=1.-.761*smoothstep(1.544,1.776,cameraPosition.z);
      color+=vec3(.116,.088,.054)*(tiny+.161*beam)*(.92+noise.y*.31);
      color+=vec3(.182,.145,.074)*((.872*reflectionPatch+.456*centre+.37*flareEdge)*cut+through*.427)*(.93+noise.y*.524)*occlusion;
      if(night>.5){
        color*=vec3(.479,.524,.609);
        color+=vec3(.024,.025,.031)*returnLights(at,d,.541);
      }
      return color;
    }
  `,uniforms);
}

export function doorsteel(uniforms) {
  return finish('Hairline reveal',roomLight+detail+`
    uniform float night;
    uniform float aperture;
    vec3 finishSurface(vec3 eye) {
      float h=at.y;
      vec2 uv=vec2(at.x+at.z,h);
      float x=distanceToLift(at.x);
      float depth=clamp(-at.z/.271,0.,1.);
      float grain=noiseAt(uv*vec2(3961.,12.));
      float bands=noiseAt(uv*vec2(180.,6.));
      float streak=mottling(uv*vec2(8.1,.34));
      vec3 jitter=vec3(0.,.012,.005)*(grain-.5)+vec3(.003,.003,.008)*(bands-.5);
      float head=exp(-abs(doorHeight-h)*11.);
      float foot=exp(-max(.0,h)*7.);
      float sky=bell((eye.y+.258)*19.);
      vec3 result;
      if(abs(norm.y)>.75) {
        result=vec3(.091,.087,.093)*(1.-.312*depth);
        // The joint and both resilient edges reflect in the folded header.
        float xImage=at.x-eye.x*(at.z+.268)/max(.037,eye.z);
        float slit=abs(distanceToLift(xImage)-.438*aperture*step(-1.,at.x));
        float blur=.004+.024*abs(.269+at.z);
        result+=vec3(.061)*bell((slit-.008)/blur)*bell((at.z+.269)*5.7);
        result-=vec3(.018)*bell(slit/(blur*.59))*bell((at.z+.269)*7.6);
        result*=.89+.1*bell((h-2.104)*200.);
        result*=mix(vec3(1.),vec3(.733,.747,.636)*(1.-.541*bell((depth-.978)*29.)),step(1.,-world.x));
      } else if(abs(norm.x)>.75) {
        float value=.321-.037*depth+.032*streak;
        value+=.027*bands-.042*bell((h-.95)*4.);
        value-=.26*foot+.236*head+.133*exp(-abs(at.z+.26)*151.);
        value-=.071*bell((h-.243)*4.37);
        value+=.019*bell((h-.678)*6.23)*smoothstep(.2,.684,depth);
        value-=.079*chip(uv-vec2(.247,.88),vec2(.034,.06),grain);
        value+=.094*scrape(uv-vec2(.307,.814),vec2(.849,-.527),.022,.0007);
        // Reflection across the fold. In the virtual image the right
        // steel plane is a second mirror between viewer and source.
        float dx=abs(eye.x);
        vec3 shift=vec3(${D.revealBands.map(([x])=>(D.doorW/2-x).toFixed(3)).join(',')});
        vec3 lightH=vec3(${D.revealBands.map(([,y])=>y.toFixed(3)).join(',')});
        vec3 v=(lightH-h)*dx+eye.y*shift;
        v+=.008*(grain-.5)+.006*(bands-.5);
        float lines=.162*bell(v.x*42.)+.091*bell(v.y*54.)+.133*bell(v.z*93.);
        float roll=bell(v.x*29.)*.035+bell(v.z*43.)*.021;
        value+=(lines+roll)*smoothstep(.239,.452,dx)*(1.-night)*(.984+.236*(grain-.5));
        value+=.018*sky+.017*(grain-.5);
        value+=.092*bell((eye.y+.19)*35.)*smoothstep(.29,.49,eye.x);
        value+=.049*bell((h-.432)*8.1)*bell((depth-.27)*2.9);
        result=linearize(vec3(value+.014,value+.001,value-.01));
        // From inside the car the return faces back into the hall.
        // Two highlights cross the top of the side mirror in f055.
        // Keep their virtual distance fixed in the room so that the
        // stripes roll down the brushed metal as the eye approaches.
        float outside=smoothstep(.04,.42,-eye.z)*(1.-night);
        float first=(ceiling-h)*dx+eye.y*1.247;
        float farEdge=(ceiling-h)*dx+eye.y*3.14;
        float lip=bell(first*15.2)+.201*bell(first*5.3);
        float crossbar=bell(farEdge*21.3);
        float pupil=bell((eye.z+.476)*3.64);
        float ground=smoothstep(.023,.536,eye.y);
        float grey=bell((h-.65)*2.08);
        float kick=bell((h-.423)*12.14)*(.8+.1*grain);
        vec3 cool=vec3(.044,.089,.126)+vec3(.061,.052,.026)*ground;
        cool+=(.062*grey+.049*kick+.026*streak)*ground;
        cool+=pupil*(vec3(.854,.94,1.112)*lip+vec3(.22,.248,.263)*crossbar)*(.82+.336*grain);
        result+=cool*outside;
      } else {
        float glow=.81*bell((eye.y+.27)*12.);
        float v=.193+.058*bands+.049*grain+.111*streak;
        v+=.054*(noiseAt(uv*vec2(88.,24.))-.5);
        v+=.111*bell((h-.594)*6.84);
        v+=.057*bell((h-.116)*5.);
        v-=.071*bell((h-1.092)*5.88);
        v+=.035*bell((h-1.711)*5.);
        v+=.075*bell((h-.575)*5.7);
        v+=.049*smoothstep(.2,.72,eye.x);
        v+=.077*(noiseAt(uv*vec2(17.,14.))-.5);
        v+=.045*bell((h-1.65)*5.)+.147*bell((h-.224)*6.3);
        v-=.186*head+.23*foot;
        result=linearize(vec3(v+.011,v-.003,v-.025)+vec3(-.017,.001,.044)*smoothstep(.624,1.236,h));
        result+=.114*lampReflection(eye+jitter,at,vec2(.09,.121));
        result+=vec3(1.,.958,.84)*sideGrille(at,eye+jitter*.36,.063)*(1.-night);
        vec2 delta=reflectedGrille(at,eye+jitter*.43);
        float gleam=boxlight(delta,vec2(.219,.072),vec2(.151,.109));
        result+=vec3(1.,.954,.91)*(1.04*gleam+.106*grilleLight(delta,.042))*(1.-night)*abs(norm.z);
        if(at.z<-.2) {
          float seamLight=.436+.264*smoothstep(.57,1.732,h)-.278*foot;
          seamLight+=.052*bell((h-.713)*5.26)+.062*bell((h-1.736)*7.97);
          seamLight+=.104*bell((h-.417)*6.56)+.076*bell((h-1.546)*5.26);
          seamLight-=.292*bell((h-2.096)*7.78);
          seamLight-=.207*step(1.,-world.x)*bell((h-1.837)*2.68);
          result=linearize(vec3(seamLight)+vec3(-.002,.007,.006)+.053*grain);
        }
        float stripe=.093*bell((eye.y+.177)*73.);
        stripe+=.271*bell((eye.y+.31)*39.)*bell((h-1.84)*16.);
        result+=vec3(1.,.946,.869)*stripe*smoothstep(-.255,-.21,at.z);
        result+=vec3(.326,.311,.311)*glow*(1.-head)*smoothstep(-.255,-.21,at.z);
        result+=vec3(.148)*exp(-abs(x-halfDoor)*714.);
        result+=vec3(.096,.084,.07)*bell((h-.548)*4.76)*bell((at.x+1.564)*23.);
        result+=vec3(.242,.224,.206)*bell((h-1.845)*48.)*bell((at.x+1.556)*28.);
        result*=1.-.369*bell((at.x+1.555)*28.)*bell((h-1.991)*9.51);
      }
      if(h>doorHeight && abs(norm.z)>.91) {
        float bevel=bell((h-doorHeight)*428.);
        result+=vec3(.115,.111,.112)+grain*.012+bevel*.114;
        result*=mix(vec3(1.),vec3(.81,.809,.715),step(1.,-world.x));
      }
      if(night>.5) {
        result*=vec3(.45,.485,.556);
        result+=vec3(.229,.232,.263)*returnLights(at,eye+jitter,.256)*abs(norm.z);
      }
      return result*(1.-.278*head);
    }
  `,uniforms);
}

export function landingSill(uniforms) {
  return finish('Aluminium threshold',`
    uniform float night;
    uniform float aperture;
    const float halfWidth=${D.travel};
    vec3 finishSurface(vec3 eye) {
      vec2 p=at.xz;
      float gap=aperture*halfWidth-abs(p.x);
      float front=smoothstep(.016,.129,aperture);
      float light=.243+.026*front+.623*smoothstep(-.036,.027,gap)*front;
      light*=.84+.16*smoothstep(.037,.279,aperture);
      // The inner face of the extrusion is in shade over the
      // running gap. Grooves here run along X and collect dark oil.
      // One return keeps the D3D translator from warning on the side face.
      vec3 color=vec3(0.);
      if(norm.y<.49){
        float brush=.49*noiseAt(at.xy*vec2(17.,1874.))+.51*noiseAt(at.xy*vec2(148.,730.));
        float rim=bell((at.y+.00096)*1134.);
        float dirt=smoothstep(.12,.81,noiseAt(at.xy*vec2(82.,326.)));
        float reflected=.67+.33*smoothstep(-.013,.001,at.y);
        float face=.167+.066*brush+.146*rim-.077*dirt;
        face+=.052*bell((at.y+.00678)*1569.);
        color=linearize(vec3(.863,.854,.889)*face)*reflected*light;
      } else {
        float grain=noiseAt(p*vec2(7.,2460.));
        float polish=noiseAt(p*vec2(15.,126.));
        float scuff=noiseAt(mat2(.933,.360,-.360,.933)*p*vec2(73.,1160.));
        float wear=smoothstep(.36,.93,scuff)*(.45+.55*grain);
        float value=.524+.175*grain+.148*polish-.188*wear;
        float grime=.5*noiseAt(p*vec2(53.,242.))+.5*noiseAt(p*452.);
        value-=.36*smoothstep(.583,.85,grime);
        value+=.166*bell((p.x+.13)*7.3)*bell((p.y+.277)*167.);
        value+=.111*bell((eye.x+.31)*7.);
        value-=.234*smoothstep(.37,.425,min(abs(p.x),abs(p.x+2.)));
        vec3 steel=linearize(vec3(1.,.924,.823)*value);
        color=steel*(.24+.76*max(norm.y,0.))*(1.-night*.56)*light*light;
      }
      return color;
    }
  `,uniforms);
}
