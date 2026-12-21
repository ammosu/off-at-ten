import * as T from 'three';
import { D } from '../dimensions.js';
import { V, PI, rad, fade } from './shape.js';
import { J, Pattern } from './pattern.js';
import { wardrobe } from './wardrobe.js';
import { portrait, phoneShade, cameraLens, wristSocket } from './portrait.js';
import { foot, gait, stance } from './stride.js';
import { footContact } from './contact.js';
import { shoulderLag, glance, hangingArm } from './ease.js';

const vertexShader = `
  uniform mat4 pose[${J.count}];
  uniform float crouch;
  attribute vec3 bones;
  attribute vec4 field;
  varying vec4 surface;
  varying float shell, cuff, sleeveSide;
  varying vec3 normalW, ray, point, rest;
  // The hem rides up over a leading thigh in a long stride. Smoothly
  // push the shell and its trim clear of the two trouser legs.
  vec2 drape(vec3 p, mat4 thigh) {
    vec3 hip=thigh[3].xyz;
    float down=hip.y-p.y;
    vec2 axis=hip.xz-thigh[1].xz*clamp(down/thigh[1].y,0.,.22);
    vec2 d=p.xz-axis;
    float r=length(d/vec2(.104,.124));
    float overlap=1.-r;
    float push=.44*(overlap+sqrt(overlap*overlap+.021));
    return d*(push/max(.1,r))*smoothstep(-.068,.009,down);
  }
  // Analytic occlusion from the moving sleeves onto the rain shell.
  float blocking(vec3 p, mat4 upper, mat4 lower) {
    vec3 a = upper[3].xyz;
    vec3 b = a - .287*upper[1].xyz;
    vec3 c = b - .247*lower[1].xyz;
    vec3 ab = a+(b-a)*clamp(dot(p-a,b-a)*12.14,0.,1.);
    vec3 bc = b+(c-b)*clamp(dot(p-b,c-b)*16.39,0.,1.);
    float d = min(dot(p-ab,p-ab),dot(p-bc,p-bc));
    return 1. - smoothstep(.004,.04,d);
  }
  void main(){
    mat4 joint = pose[int(bones.x)]*(1.-bones.z)+pose[int(bones.y)]*bones.z;
    vec4 p = joint*vec4(position,1.);
    if((bones.x==${J.coat}. || bones.x==${J.sling}.) && p.y<1.) {
      float leading=crouch*(1.-smoothstep(-.127,.019,position.z));
      float rise=leading*(1.-smoothstep(.768,1.,position.y));
      p.y+=.103*rise;
      p.z-=.057*rise;
      p.xz+=drape(p.xyz,pose[${J.rightLeg}])+drape(p.xyz,pose[${J.leftLeg}]);
    }
    vec4 world = modelMatrix*p;
    rest=position;
    point=p.xyz;
    surface=field;
    cuff=.12;
    bool sleeve=bones.x>=2.&&bones.x<6.;
    shell=(sleeve||bones.x<.5)?1.:0.;
    sleeveSide=sleeve?(bones.x<4.?1.:-1.):0.;
    if(bones.x<.5){
      vec3 c = point - pose[${J.head}][3].xyz + vec3(0.,.024,.041);
      float neck = 1. - smoothstep(.004,.044,dot(c,c));
      float arm = blocking(point,pose[${J.rightArm}],pose[${J.rightArm+1}])
                + blocking(point,pose[${J.leftArm}],pose[${J.leftArm+1}]);
      surface.rgb *= 1.-.39*neck-.33*arm;
    }
    if(sleeve){
      float clearance=length(point.xz*vec2(.85,1.));
      surface.rgb*=.703+.297*smoothstep(.134,.243,clearance);
    }
    vec3 n = normal;
    if((field.w>3.5 && field.w<4.5) || field.w==7.) {
      // The palm and each finger have separate contours but a continuous
      // skin normal where they meet. Follow the arc of the metacarpals.
      vec3 base=position-vec3(.054,-.021,.003);
      vec3 axis=vec3(.396,-1.,.385);
      base-=axis*clamp(dot(base,axis)*.766,0.,.096);
      vec3 palm=normalize(base*vec3(.87,.96,1.11));
      float join=smoothstep(.025,.046,position.x)*(1.-.56*smoothstep(.084,.124,-position.y));
      n=normalize(mix(n,palm,.972*join));
      mat4 forearm=pose[${J.rightArm+1}];
      vec3 rim=forearm[3].xyz-.534*forearm[1].xyz;
      cuff=dot(rim-point,normalize(forearm[1].xyz));
    }
    if(field.w==9.){
      vec3 hand=normalize((position-vec3(0.,-.048,-.008))*vec3(1.68,.61,.86));
      n=normalize(mix(n,hand,.964*smoothstep(-.086,-.049,position.y)));
    }
    normalW = mat3(modelMatrix)*mat3(joint)*n;
    ray = cameraPosition-world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;

const fragmentShader = `
  varying vec4 surface;
  varying float shell, cuff, sleeveSide;
  varying vec3 normalW, ray, point, rest;
  uniform float inside, night, blink;
  uniform vec3 screen, lightAxis;

  float random(vec3 p) {
    p=fract(p*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
  }
  float bell(float x){return exp(-x*x);}
  float segment(vec2 p, vec2 a, vec2 b) {
    vec2 v=b-a;
    return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
  }
  vec4 pads(vec2 p) {
    return vec4(${phoneShade});
  }
  float shadow(vec2 p) {
    vec4 d=pads(p);
    float side=segment(p,vec2(39.,5.),vec2(39.,-69.));
    float gap=max(0.,min(side-3.,min(min(d.x,d.y),min(d.z,d.w))));
    return 1.-.322*exp(-gap*.64)-.263*exp(-gap*.101);
  }
  // Each tendon is a shallow ridge. Its shadow is offset towards the
  // wrist and widens with the changing section of the back of the hand.
  float tendon(vec2 p, vec2 knuckle, vec2 wrist) {
    vec2 v=wrist-knuckle;
    float t=clamp(dot(p-knuckle,v)/dot(v,v),0.,1.);
    vec2 d=(p-knuckle-t*v)/(7.6-3.1*t);
    vec2 shade=d+vec2(.64,.75);
    return (exp(-dot(d,d))-.85*exp(-dot(shade,shade)))*(1.-t*t);
  }
  vec3 finger(vec3 uv, float glint){
    float along=uv.x, lateral=uv.y;
    float dorsal=smoothstep(.32,.86,uv.z);
    float d=along-.032*lateral*lateral+.23*sin(.91*lateral+.076*along);
    float crease=bell((d-15.8)*1.91)+.7*bell((d-17.8)*1.6);
    crease+=.65*bell((d-38.)*.95)+.79*bell((d-40.8)*1.13)+.34*bell((d-42.3)*1.44);
    float fold=bell((d-16.56)*1.71)+.71*bell((d-39.3)*1.51);
    float bases=smoothstep(47.,66.,along);
    vec3 skin=vec3(.762,.537,.455)*(.989+.007*lateral-.115*(1.-dorsal));
    skin+=vec3(.028,-.024,-.022)*(bell((d-16.)*.23)+bell((d-40.)*.153));
    skin+=dorsal*(.049*fold-vec3(.074,.092,.078)*crease);
    skin+=.036*bell((d-26.)*.21)+.048*bell((d-11.9)*1.19)*dorsal;
    skin=mix(skin,vec3(.745,.519,.437),bases);
    // A smoothly arched cuticle and a shorter, paler free edge. Light
    // runs along the convex nail rather than the whole finger.
    float y=lateral+.09+.021*(along-6.7);
    float arc=along-.064*y*y;
    float x=along-6.76;
    vec2 q=abs(vec2(x+.032*y*y,y*(1.-.012*x)))-vec2(2.24,1.39);
    float edge=min(max(q.x,q.y),0.)+length(max(q,0.))-3.12;
    float aa=clamp(fwidth(edge),.19,1.25);
    skin-=vec3(.171,.185,.154)*bell((edge-.22)/(aa+.265))*dorsal;
    skin+=vec3(.068,.043,.037)*bell((edge-1.)/(aa+.48))*dorsal;
    vec3 nail=vec3(.816,.605,.56)+.035*bell((arc-7.3)*.34);
    nail+=vec3(.099,.132,.123)*(1.-smoothstep(2.26-aa,2.88+aa,arc));
    nail-=vec3(.029,.044,.041)*bell((arc-3.25)*1.39);
    nail-=.059*bell((edge+.13)/(aa+.466));
    nail+=vec3(.047,.059,.05)*smoothstep(9.26,10.58,along-.15*y*y);
    nail+=(.115+.17*pow(glint,6.))*bell((y-1.91+.094*x)*1.14)*bell(x*.226);
    nail+=.078*bell((y+3.11)*1.08)*bell((x+.95)*.40);
    return mix(skin,nail,dorsal*(1.-smoothstep(-aa,aa,edge)));
  }
  void main(){
    vec3 N = normalize(normalW);
    vec3 V = normalize(ray);
    if (!gl_FrontFacing) N=-N;
    float front = clamp(dot(N,V),0.,1.);
    float edge=pow(1.-front,3.);
    vec3 world=cameraPosition-ray;
    vec3 panel=vec3(-world.x,1.01+.45*(1.5-point.y),-1.157-world.z);
    vec3 lamp=normalize(mix(vec3(.14,.95,-.24),panel,inside));
    vec3 H = normalize(lamp + V);
    float glint = max(0.,dot(N,H));
    vec3 warm=mix(vec3(.95,.985,1.035),vec3(1.03,.983,.917),inside);
    float sky = dot(lamp,N)*.5+.5;
    float overhead=.416+.736*sky+.064*front;
    float grain = random(floor(rest*1580.))-.5;
    vec3 c = surface.rgb*overhead*warm;
    if(surface.w>9.5){
      // A cool rectangular ceiling glint on each convex element. Keep
      // the polished rim visible when it is narrower than a single pixel.
      vec2 xy=surface.xy;
      float r=length(xy);
      float aa=clamp(.64*fwidth(r),.22,1.72);
      float polish=.263+.124*sky+.128*bell((xy.x+.62*xy.y)*.21);
      float rim=smoothstep(9.1-aa,9.1+aa,r);
      vec2 dotAt=xy-vec2(-2.1+.67*surface.z,3.14)+1.51*V.xy;
      float lit=bell(dotAt.y/(.89+.36*aa))*bell(dotAt.x*.42);
      float annulus=bell((r-5.7)/(aa+.77));
      c=vec3(.042,.057,.074)+vec3(.107,.108,.162)*annulus;
      c+=lit*vec3(.604,.763,.81);
      c+=vec3(.152,.094,.149)*bell((xy.y+4.)*.94)*bell((xy.x-1.)*.46);
      c=mix(c,vec3(.899,.946,1.)*polish,rim);
    } else if(surface.w>8.5){
      vec3 pigment=finger(surface.xyz,glint);
      float thumb=smoothstep(-.067,-.031,rest.y);
      float web=bell((rest.y+.073)*52.);
      float fold=cos(318.*rest.z+37.*rest.y);
      pigment*=.867+.052*smoothstep(.063,.119,-rest.y)-.083*web+.041*fold*web;
      pigment*=1.-.087*thumb*smoothstep(-.008,.017,rest.x);
      pigment*=1.-.286*smoothstep(-.044,.004,rest.y);
      c=pigment*overhead*warm+.043*pow(glint,17.)+.021*edge+.022*grain;
    } else if(surface.w>7.5){
      vec2 uv=surface.xy+vec2(.72*surface.z,1.17);
      float iris=length(uv);
      float light=bell(length((uv-vec2(1.48,1.46))*vec2(1.17,2.)));
      c=mix(vec3(.121,.085,.063),vec3(.37,.297,.247),smoothstep(4.46,5.14,iris));
      c*=.51+.49*smoothstep(1.8,3.4,iris);
      c+=vec3(.19,.246,.25)*light;
      float lid=smoothstep(2.1-6.2*blink,4.1-6.2*blink,surface.y);
      c=mix(c,vec3(.213,.147,.124),lid);
    } else if(surface.w>6.5 || (surface.w>3.5 && surface.w<4.5)) {
      float roots=smoothstep(.034,.052,rest.x);
      vec3 pigment=surface.w>6.5 ? surface.rgb : finger(surface.xyz,glint);
      // Joint folds join the back of the palm without separate coloured
      // rings at the roots. The inside of the grip is shaded by the case.
      float contact=1.-smoothstep(.005,.024,abs(rest.z));
      vec2 hand=rest.xy*1000.;
      vec4 padsAt=pads(hand);
      float gap=max(0.,min(max(padsAt.x,padsAt.y),min(max(padsAt.y,padsAt.z),max(padsAt.z,padsAt.w))));
      float inter=exp(-gap*.36)*(1.-smoothstep(-.009,.006,rest.z));
      float ridge=tendon(hand,vec2(50.,-5.),vec2(101.,-94.))
        +tendon(hand,vec2(49.,-25.),vec2(89.,-107.))
        +tendon(hand,vec2(52.,-44.),vec2(78.,-104.))
        +tendon(hand,vec2(54.,-66.),vec2(71.,-101.));
      float knuckle=cos((hand.y+5.+.21*(hand.x-47.))*.31)*bell((hand.x-51.)*.079);
      vec3 base=vec3(.747,.521,.437)*(.966+.058*knuckle);
      base+=vec3(.023,-.018,-.016)*bell((hand.x-51.)*.061);
      base+=vec3(.157,.134,.117)*ridge*(1.-smoothstep(.022,.046,rest.z));
      pigment=mix(pigment,base,roots*smoothstep(-.121,-.093,rest.y));
      pigment*=1.-.195*contact*(1.-smoothstep(.03,.064,rest.x));
      pigment*=1.-vec3(.231,.31,.331)*inter;
      pigment*=1.-vec3(.067,.121,.143)*(1.-smoothstep(-.62,.14,N.y));
      float rolled=1.-smoothstep(.0,.027,cuff);
      // The wrist catches bounced red from the carpet. A faint pair of
      // creases curl around the raised tendons as the hand bends back.
      float wrist=hand.y-.26*(hand.x-86.)+.39*sin(hand.x*.213);
      float line=bell((wrist+91.)*.88)+.6*bell((wrist+95.)*.96);
      float side=smoothstep(.051,.068,rest.x)*(1.-smoothstep(.015,.044,rest.z));
      pigment+=.014*bell((wrist+89.6)*.66)*side;
      pigment-=vec3(.034,.046,.042)*line*side;
      pigment*=1.-.079*smoothstep(.075,.127,-rest.y)-vec3(.226,.266,.275)*rolled;
      float sheen=.068*pow(glint,11.)+.036*pow(glint,37.)+.046*edge;
      c=pigment*overhead*warm+sheen*(1.-.74*inter-.24*rolled)+.026*grain;
      c+=vec3(.011,.018,.021)*smoothstep(-.024,-.005,rest.z);
    } else if(surface.w>5.5){
      vec2 p=rest.xy*1000.;
      float ring=bell((length(p-vec2(0.,-59.))-7.)*1.66);
      float ui=smoothstep(47.,51.,abs(p.y));
      float thumb=max(0.,segment(p,vec2(-15.,-16.),vec2(33.,-46.))-8.);
      float panels=.081*sky+.071*sin(.097*p.x+.023*p.y)-.17*bell((p.x-17.)*.69);
      panels+=.213*bell((p.y-42.)*.19)*bell((p.x+8.)*.063);
      c=mix(vec3(.313,.354,.377)+panels,vec3(.066,.074,.096),ui);
      c+=ring*vec3(.74,.71,.69);
      c+=vec3(.63,.143,.101)*(1.-smoothstep(4.2,5.,length(p-vec2(0.,-59.))));
      c*=1.-.63*exp(-thumb*.18);
      c+=.13*edge;
    } else if(surface.w>4.5) {
      vec3 R=reflect(-V,N);
      vec2 p=rest.xy*1000.;
      float beam=smoothstep(.62,.94,R.y);
      float chip=segment(p,vec2(-3.,37.),vec2(-3.,60.));
      vec2 corner=max(abs(p)-vec2(26.,65.5),vec2(0.));
      float inset=10.11-length(corner);
      float blur=clamp(fwidth(inset),.13,2.);
      float lip=bell(inset/(.71+.39*blur));
      float stain=sin(p.x*.138+p.y*.093+1.7*cos(.11*p.y));
      float wipe=dot(p,vec2(.039,.024))+R.x*1.17;
      float satin=.074*bell(wipe-.21)+.047*bell((wipe+2.)*2.6);
      float sweep=bell((p.x+.34*p.y+11.+.92*stain)*.112);
      c+=.14*beam+.076*edge+.084*pow(glint,36.)+.022*grain;
      c+=vec3(.019,.031,.039)*sweep;
      c+=(satin*(1.+.12*stain)+(.221+.131*sweep)*lip*sky)*vec3(.86,.954,1.04);
      c*=shadow(p+vec2(.95,2.53))*(1.-.49*exp(-max(0.,chip-14.)*.54));
    } else if(surface.w< -2.5){
      // Twin rows of opposing teeth and taped reinforcement at the edge.
      // Fade to a continuous metal glint at the smaller tunnel sizes.
      vec2 mm=rest.xy*1000.;
      float r=abs(mm.x);
      float aa=clamp(fwidth(r),.31,2.4);
      float visible=1.-smoothstep(.55,2.,fwidth(mm.y));
      float pitch=mm.y*2.235;
      float teeth=cos(pitch+1.36*sign(mm.x))*visible;
      float thread=.137+.048*cos(pitch)*visible;
      float line=bell((r-12.36)/(.66+.41*aa));
      float chain=1.-smoothstep(2.49-aa,2.49+aa,r-.46*teeth);
      c+=line*thread*sky+.019*grain;
      c+=vec3(.178,.197,.21)*chain*(1.+.494*teeth+.72*pow(glint,13.))*overhead;
      c*=1.-.35*bell((r-3.84)*.95);
    } else if(surface.w< -1.5){
      vec2 uv=surface.xy;
      float rim=min(uv.x,min(uv.y,27.-uv.y));
      float pitch=clamp(fwidth(rim),.22,1.27);
      float stitch=bell((rim-2.48)/(.36+pitch*.54));
      float thread=.67+.33*cos((uv.x+uv.y)*1.69);
      float flap=1.-smoothstep(27.,28.5,uv.x);
      float shadow=bell((uv.x-306.)/3.46);
      c=mix(vec3(.129,.18,.217),vec3(.219,.281,.339),flap)*surface.z;
      c+=.142*stitch*thread+.071*bell(rim*1.19)-.039*shadow+.033*grain;
      c*=overhead*warm;
      c+=.04*edge*sky+.043*pow(glint,14.);
    } else if(surface.w<-.5){
      float ribs=rest.x*221.+rest.z*36.;
      if(shell>.5)ribs=atan(rest.z,rest.x)*8.594+rest.y*4.;
      float raised=cos(6.28318*ribs)*(1.-smoothstep(.11,.46,fwidth(ribs)));
      c*=1.+.187*raised+.085*grain;
      c+=.035*edge*sky;
    } else if(surface.w<.5){
      // A rain shell has broad directional highlights and a faint grid
      // woven into it. Integrate out the threads at small mirror sizes.
      vec2 yarn=vec2(rest.x+.73*rest.z,rest.y-.22*rest.z)/.00425;
      vec2 pitch=fwidth(yarn);
      vec2 weave=1.-smoothstep(vec2(.11),vec2(.49),pitch);
      vec2 thread=cos(6.28318*yarn);
      float rib=dot(weave,thread)*.022;
      float fluff=random(floor(rest*345.))-.5;
      c *= 1.+.071*grain+.047*fluff+shell*rib;
      vec3 bounce=reflect(-V,N);
      float strip=bell((abs(bounce.x)-.82)*5.)*smoothstep(.02,.54,bounce.y);
      float gloss=.032*pow(glint,13.)+shell*(.083*pow(glint,29.)+.091*strip);
      c += (gloss+.094*edge)*sky*vec3(.91,.957,1.035);
      c += vec3(.041,.062,.085)*(1.-smoothstep(.082,.248,length(point-screen)));
      if(abs(sleeveSide)>.5){
        // The taped seam belongs to the bent cloth. Keeping it in the
        // pattern space lets it traverse a deep fold without bridging it.
        float path=rest.z-(.411+.166*sin(12.*rest.y))*rest.x;
        float aa=clamp(fwidth(path),.0004,.0041);
        float mask=smoothstep(.024,.04,rest.x*sleeveSide)
          *smoothstep(.038,.051,-rest.y)*(1.-smoothstep(.448,.468,-rest.y));
        float stitch=bell(path/(.00115+.42*aa));
        c+=mask*(.068*stitch-.037*bell((path+.0021)/(.0018+.42*aa)));
      }
    } else if (surface.w<1.5){
      c *= 1.+.05*grain;
      c += (.049*pow(glint,14.)+.031*edge)*warm;
      c += vec3(.019,.032,.043)*exp(-length(point-screen)*7.);
    } else {
      float smoothness = surface.w>2.5 ? 70. : 23.;
      c += (.34*pow(glint,smoothness)+.114*edge)*warm;
      c += .08*pow(max(0.,reflect(-V,N).y),6.);
    }
    // Cool fill on the hand round the screen, especially under the car
    // diffuser. The cloth cuff absorbs most of this local bounce.
    if((surface.w>.5 && surface.w<1.5) || (surface.w>3.5&&surface.w<4.5) || surface.w>6.5&&surface.w<9.5){
      float fill=(1.-smoothstep(.081,.314,length(point-screen)))*
        smoothstep(-.006,.024,dot(point-screen,lightAxis));
      c+=vec3(.038,.081,.110)*fill*(.55+.45*inside);
    }
    c *= 1.-.46*night;
    c += vec3(.024,.005,.002)*inside*max(-N.y,0.)*(1.-smoothstep(.18,1.16,point.y));
    c *= .78+.22*smoothstep(.0,.19,point.y);
    gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2)),1.);
    #include <colorspace_fragment>
  }`;

const limit = T.MathUtils.clamp;
function bodyMesh(fine,material,emptyHanded) {
  const shape=new Pattern(fine);
  wardrobe(shape);
  portrait(shape,emptyHanded);
  return new T.Mesh(shape.geometry(),material);
}

// Two links of known length, with a bend direction projected onto the plane
// of the joint. The endpoint always stays fixed on the phone, floor or hand.
function bend(start,end,pole,a,b) {
  const line=V().subVectors(end,start);
  const d=Math.max(.0001,line.length());
  line.multiplyScalar(1/d);
  const along=(a*a-b*b+d*d)/(2*d);
  const extent=Math.sqrt(Math.max(0,a*a-along*along));
  pole.addScaledVector(line,-pole.dot(line)).normalize();
  return start.clone().addScaledVector(line,along).addScaledVector(pole,extent);
}

function segment(matrix, start, end, length, origin = 0) {
  const y = V().subVectors(start,end).multiplyScalar(1/length);
  const z = V().crossVectors(V(1),y).normalize();
  const x = V().crossVectors(y,z).normalize();
  matrix.makeBasis(x,y,z).setPosition(start.clone().addScaledVector(y,origin));
}

// The elbow can still rotate around the shoulder-to-wrist axis. Use that
// freedom to tuck the sleeve inside the rail when aiming into a corner.
function tuck(root,shoulder,elbow,wrist) {
  const {facing:c,lateral:s}=root;
  for(let pass=0;pass<2;pass++){
    const x=root.x+elbow.x*c+elbow.z*s, z=root.z+elbow.z*c-elbow.x*s;
    const rail=1-fade(.035,.147,Math.abs(elbow.y-D.rail));
    const panel=fade(-1.06,-.869,z)*(1-fade(.106,.216,Math.abs(elbow.y-.87)));
    const dx=limit(x,-D.carW/2+.078,D.carW/2-.078-.03*panel)-x;
    // The camera can cross the sill before either elbow. Keep the
    // aperture free as the doors open rather than snapping both arms
    // into the car as soon as the camera is through.
    const clearance=Math.min(root.gap,D.doorW*.5)-Math.abs(x);
    const dz=Math.max(0,D.rear+.081+.091*rail-z)
      +Math.min(0,D.front-.079-z)*fade(.094,.073,clearance);
    if(!dx&&!dz)return;
    const axis=wrist.clone().sub(shoulder).normalize();
    const arm=elbow.sub(shoulder);
    const tangent=V().crossVectors(axis,arm);
    const sx=dx?tangent.x*c+tangent.z*s:0, sz=dz?tangent.z*c-tangent.x*s:0;
    const twist=(dx*sx+dz*sz)/(.0004+sx*sx+sz*sz);
    elbow.applyAxisAngle(axis,limit(twist,-.19,.19)).add(shoulder);
  }
}

function shoulderOf(bones,side) {
  return V(.165*side,1.281,.004).applyMatrix4(bones[J.coat]);
}

function arm(bones,side,wrist,root,pole) {
  const id=side>0?J.rightArm:J.leftArm;
  const shoulder=shoulderOf(bones,side);
  // The shoulder slides forward at the end of a reach. This preserves
  // the lengths of the arm even as the hand withdraws from the switches.
  const span=shoulder.distanceTo(wrist);
  if(span>.559)shoulder.lerp(wrist,(span-.559)/span);
  const elbow=bend(shoulder,wrist,pole,.301,.261);
  if(root.inCar)tuck(root,shoulder,elbow,wrist);
  segment(bones[id],shoulder,elbow,.287);
  segment(bones[id+1],elbow,wrist,.247,.287);
  const hinge=bones[side>0?J.rightElbow:J.leftElbow];
  const qa=new T.Quaternion().setFromRotationMatrix(hinge.extractRotation(bones[id]));
  const qb=new T.Quaternion().setFromRotationMatrix(hinge.extractRotation(bones[id+1]));
  hinge.makeRotationFromQuaternion(qa.slerp(qb,.5));
  hinge.setPosition(V(0,.287).applyMatrix4(hinge).add(elbow));
}

function leg(bones,side,{ankle,pitch,yaw}) {
  const id=side>0?J.rightLeg:J.leftLeg;
  const hip=V(.087*side,.833,0).applyMatrix4(bones[J.hips]);
  const knee=bend(hip,ankle,V(.078*side,0,-1),.414,.408);
  segment(bones[id],hip,knee,.386);
  segment(bones[id+1],knee,ankle,.382,.386);
  bones[id+2].makeRotationFromEuler(new T.Euler(pitch,yaw,0,'YXZ')).setPosition(ankle);
}

// Without the phone both arms hang and the figure simply stands there.
export function createFigure(parent, {emptyHanded=false}={}) {
  const bones=Array.from({length:J.count},()=>new T.Matrix4());
  const uniforms = {
    pose:{value:bones},inside:{value:0},night:{value:0},screen:{value:V()},
    lightAxis:{value:V()},crouch:{value:0},blink:{value:0}
  };
  const material = new T.ShaderMaterial({
    uniforms,vertexShader,fragmentShader,side:T.DoubleSide
  });
  const body = new T.LOD();
  body.name = 'Visitor · reflections only';
  const detailed=bodyMesh(true,material,emptyHanded), distant=bodyMesh(false,material,emptyHanded);
  body.addLevel(detailed,0);
  body.addLevel(distant,5);
  const contact=footContact(body,bones);
  let quality=2;
  // Mirrors have an off-axis frustum, so distance alone overestimates how
  // much detail survives the smaller render targets in the tunnel.
  body.update=camera=>{
    const close = quality>0 && camera.userData.mirrorDepth===1;
    detailed.visible=close;
    distant.visible=!close;
  };
  body.visible=false;
  parent.add(body);
  const walk=gait(), lagging=shoulderLag();

  function update(frame,reach) {
    const {pose,t,q}=frame;
    quality=q;
    const root=stance(frame);
    contact(root,frame.lift);
    const {yaw,ground,facing,lateral,x,z,extending,carrying,crouch,pan}=root;
    const motion=walk(frame,root);
    const {phase,speed,forward}=motion;
    body.position.set(x,ground,z);
    body.rotation.y=yaw;
    const local = p => {
      const dx=p.x-x,dz=p.z-z;
      return V(dx*facing-dz*lateral,p.y-ground,dz*facing+dx*lateral);
    };
    const phone=local(pose);
    const entering=frame.mode==='replay'?fade(21.75,23.43,t)*fade(27.58,26.73,t):0;
    phone.x=limit(phone.x-.012+.057*extending,-.072+.033*entering,.061+.056*extending+.078*carrying);
    // Keep the cuff beyond the strap. Angling down brings the palm
    // towards the chest, so the elbow opens to compensate.
    const room=.338+.041*crouch+.071*fade(-13,-61,pose.pitch)-.082*fade(0,65,pose.pitch);
    phone.z=limit(phone.z+.009+.067*extending,-.456,-room);
    // In the side-mirror close-up, bring the rear lens precisely to the
    // optical centre. At arm's length keep the screen up by the face.
    const raised=limit(1.456+.44*(phone.y-1.30),1.373,1.521)-.032*extending;
    const chest=limit(1.249+.36*(phone.y-1.1),1.233,1.303);
    const look=Math.sin(rad*pose.pitch);
    phone.y=frame.mode==='replay'?raised+entering*(chest-raised):
      1.472+.175*look-.34*crouch+.004*Math.sin(3.4*t);
    const handset=bones[J.phone].makeRotationFromEuler(new T.Euler(
      pose.pitch*rad*(.78+.22*pan),(.023+.22*phone.x)*(1-pan),
      .018*(1-pan)+pose.roll*rad,'YXZ'));
    if(pan)phone.lerp(local(pose).sub(V(...cameraLens).applyMatrix4(handset)),pan);
    if(root.inCar && (frame.mode==='explore'||(extending>0&&!pan))) {
      // At a rear corner with the phone tilted up, it is the wrist
      // rather than the camera that is closest to the side glass.
      const grip=V(...wristSocket).applyMatrix4(handset).add(phone);
      const side=x+grip.x*facing+grip.z*lateral;
      const clearance=frame.mode==='explore'?.067:.061*extending;
      const dx=limit(side,-D.carW*.5+clearance,D.carW*.5-clearance)-side;
      phone.x+=dx*facing;
      phone.z+=dx*lateral;
    }
    handset.setPosition(phone);
    uniforms.screen.value.copy(phone);
    uniforms.crouch.value=crouch;
    uniforms.blink.value=fade(.103,.019,Math.abs((t+.637)%4.123-2.452));
    uniforms.inside.value=fade(.34,-.72,pose.z)*fade(1.16,.75,Math.abs(pose.x));
    uniforms.night.value=emptyHanded?frame.gloom??.8:fade(2,.5,Math.abs(ground))*fade(-1.3,2,pose.z);

    const step = Math.sin(phase*PI*2)*speed;
    const swing = Math.cos(phase*PI*2)*speed*forward;
    const bob = -speed*.016*Math.cos(phase*PI*4-.25)+.002*Math.sin(t*2.61);
    const drop=fade(1.57,1.30,phone.y+.34*crouch);
    const shift = V(.016*step,.059+bob-.324*crouch-.049*pan,0);
    // At full stride bring the pelvis down over the load-bearing foot
    // before solving either knee, avoiding a stretched or hovering foot.
    const hips=bones[J.hips].makeRotationY(-step*.068);
    const a=foot(-1,motion,root), b=foot(1,motion,root);
    function support(side,{ankle}) {
      const p=V(.087*side,.833,0).applyMatrix4(hips).sub(ankle);
      const height=Math.sqrt(Math.max(0,.819**2-(p.x+shift.x)**2-p.z*p.z));
      shift.y=Math.min(shift.y,height-p.y);
    }
    support(-1,a);
    support(1,b);
    hips.setPosition(shift);
    // The shoulders come round after the head, and the chest breathes.
    const lag=lagging(frame,root), still=1-Math.min(1,speed);
    const breath=(.004+.004*still)*Math.sin(1.65*t);
    const spine=bones[J.coat].makeRotationFromEuler(new T.Euler(
      breath-.036-.076*drop-.089*extending-.104*crouch+.046*look-.042*pan,
      .073+.057*step-.169*extending+lag,-.023*step+.014));
    spine.scale(V(1.026,1.091,1.041));
    spine.setPosition(V(0,.84,0).sub(V(0,.84,0).applyMatrix4(spine)).add(shift));
    // The bag trails the hip by a fraction of a step. Pivot the strap on
    // the right shoulder, limiting the angle so the pouch skims the shell.
    const bag=bones[J.sling].makeRotationFromEuler(new T.Euler(
      .017*Math.abs(step),0,-.038*speed*Math.sin(phase*PI*2-.46)));
    const pin=V(.127,1.331,-.025);
    bag.setPosition(pin.clone().sub(pin.applyMatrix4(bag))).premultiply(spine);
    const chin=V(0,1.383,-.012).applyMatrix4(spine);
    const gaze=glance(frame,reach&&{at:local(reach.wrist),amount:reach.amount},chin);
    bones[J.head].makeRotationFromEuler(new T.Euler(
      emptyHanded?.02+pose.pitch*rad:-.094-.221*drop+.189*look-.085*pan+gaze.pitch, emptyHanded?0:-.82*phone.x+.011*step+gaze.yaw, emptyHanded?.13:-.027-.009*step,'YXZ')).setPosition(chin);
    uniforms.lightAxis.value.set(0,0,1).transformDirection(handset);
    const right=V(...wristSocket).applyMatrix4(handset);
    const hang=hangingArm(shoulderOf(bones,-1),V(-.087,.833,0).applyMatrix4(hips),motion);
    const left=hang.wrist, amount=reach?reach.amount:0;
    if(reach) {
      left.lerp(local(reach.wrist),reach.amount);
      // A straight interpolation drives the hand through the bag on
      // the way up. Swing outside it, then roll the wrist onto the key.
      const arc=4*reach.amount*(1-reach.amount);
      left.x-=(root.inCar?.101:.057)*arc;
      left.z-=.046*arc;
      // Keep a little bend on the way: an arm pulled out straight snaps
      // its elbow across in a single frame.
      const from=shoulderOf(bones,-1), span=from.distanceTo(left);
      if(span>.46) {
        const eased=.46+.085*Math.tanh((span-.46)/.085);
        left.lerp(from,(1-eased/span)*fade(0,.3,amount)*fade(1,.86,amount));
      }
    }
    const turn=new T.Euler(.149+.14*swing,-.197+.051*swing,.031,'YXZ');
    const wristTurn=hang.turn.slerp(new T.Quaternion().setFromEuler(turn),amount);
    bones[J.leftHand].makeRotationFromQuaternion(wristTurn).setPosition(left);
    if (reach?.visible) bones[J.leftHand].scale(V(.001,.001,.001));
    // The filming elbow stays in by the ribs. The free one bends behind
    // the line of the arm. Back and down is square to every reach from
    // the thigh to a button, so the elbow never flips over on the way.
    if(emptyHanded) {
      // Solve the same hanging arm on the other side of a mirrored torso.
      const flip=V(-1,1,1), shoulder=shoulderOf(bones,1).multiply(flip);
      const other=hangingArm(shoulder,V(.087,.833,0).applyMatrix4(hips).multiply(flip),{phase:0,speed:0,forward:1});
      const {x:qx,y:qy,z:qz,w:qw}=other.turn;
      bones[J.phone].makeRotationFromQuaternion(new T.Quaternion(qx,-qy,-qz,qw)).setPosition(other.wrist.multiply(flip));
      uniforms.screen.value.set(0,-9,0);
      arm(bones,1,other.wrist,root,other.pole.multiply(flip));
    } else arm(bones,1,right,root,V(.25,-1,.1));
    arm(bones,-1,left,root,hang.pole.lerp(V(-.21,-.71,.67),fade(0,.35,amount)));
    leg(bones,-1,a);
    leg(bones,1,b);
  }
  return {body,update};
}
