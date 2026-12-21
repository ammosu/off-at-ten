import * as THREE from 'three';
import { D } from './dimensions.js';
import { targetFormat } from './targets.js';
import { cameraAt } from './path.js';
import { replayLift } from './lift.js';

// Small exposure and colour corrections in stops. An offline meter
// (tools/tones.ps1) gives the average and the distribution of each shot.
// The narrow pulse at 8 s is the phone adjusting to a macro view of a
// black switch. The cool part of that adjustment lingers as we back away.
const meter = [
  [0,.259,.003,-.04],[.52,-.068,-.023,-.043],[1,-.405,-.022,-.043],[1.56,-.004,.018,-.019],[2.6,-.054,0,0],[3.46,-.418,.002,.008],[4,-.039,.029,-.029],[4.56,-.25,.016,-.026],
  [5.5,-.283,-.004,-.049],[6.52,-.843,.024,-.085],[7.11,-.974,.05,-.096],
  [7.45,-.307,.083,-.157],[7.66,.17,.08,-.065],[8,1.363,-.007,.063],
  [8.225,.31,-.031,.049],[8.47,.011,-.384,.119],[9,-.342,-.073,.034],
  [10,-.799,.026,-.084],[10.46,-.688,.017,-.075],[11,-.272,.00,-.044],[11.57,-.079,.00,-.026],[12.055,-.104,.00,-.012],[12.66,-.261,.00,-.026],
  [14.7,-.096,.025,-.046],[17,-.139,.02,-.023],[17.56,-.052,.005,-.078],[18.11,.144,.005,-.044],[18.48,.104,-.002,-.008],[19.13,-.146,.011,.0],[21,-.131,0,-.042],
  [22.5,-.112,.012,-.071],[23.47,-.214,.086,-.06],[24.09,-.09,.052,-.038],
  [24.63,.175,.018,-.042],[25.5,.208,-.023,.053],[26.55,.496,-.007,.003],[27,.025,.041,.078],
  [27.55,-.055,.157,-.13],[28.61,.15,.066,-.117],[29,.176,.002,-.028],[29.53,-.032,-.075,.022],
  [29.997,.049,-.076,.021],[30.55,-.09,-.034,-.026],[31.05,.113,-.046,-.078],[31.49,.059,-.058,-.103],[32,.084,-.003,-.143],
  [32.59,-.072,.01,-.066],[33.43,-.201,-.002,.021],[34.97,-.108,0,-.026],[35.72,.084,-.006,.008],[36.94,-.212,.00,.024],
  [39,-.342,-.012,.019],[39.52,-.486,.008,-.037],[40,-.482,.01,-.024],[40.51,-.227,.00,-.042],[42.20,-.012,.032,-.038],[43.39,-.27,.019,-.027],
  [43.98,-.066,.022,-.027],[44.51,-.132,.014,-.04],[45.15,-.078,.016,-.082],[46,-.074,.029,-.038],
  [46.49,.138,.06,-.031],[47,.041,.018,-.039],
  [48,.13,.037,-.012],[49.7,.59,.039,.078],[50,.47,.023,.032]
];

function ease(a,b,x) {
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return u*u*(3-2*u);
}

function balance(t,exposure) {
  let i=1;
  while(i<meter.length-1 && meter[i][0]<t)i++;
  const a=meter[i-1],b=meter[i];
  const u=ease(a[0],b[0],t);
  const value=k=>a[k]+(b[k]-a[k])*u;
  const gain=value(1);
  exposure.set(2**(gain+value(2)),2**gain,2**(gain+value(3)));
}

const vert=`
  varying vec2 coord;
  void main() {
    coord=.5+.5*position.xy;
    gl_Position=vec4(position,1.);
  }`;

// A small mip chain for large circles of confusion. The first level
// bilinearly integrates a 2x2 cell and the subsequent levels prefilter
// each of the aperture samples. Only needed at very short focus.
const reduce=`
  varying vec2 coord;
  uniform sampler2D plate;
  void main() {gl_FragColor=texture2D(plate,coord);}
`;

const bright=`
  varying vec2 coord;
  uniform vec2 pixel;
  uniform sampler2D plate;
  vec3 extract(vec2 p) {
    vec3 c=texture2D(plate,p).rgb;
    float v=max(max(c.r,c.g),c.b);
    float threshold=smoothstep(.58,1.38,v);
    return clamp(c,vec3(0.),vec3(6.))*threshold;
  }
  void main() {
    vec2 p=pixel*vec2(1.,-1.);
    vec3 h=extract(coord-p)+extract(coord+p)+extract(coord-pixel)+extract(coord+pixel);
    gl_FragColor=vec4(.25*h,1.);
  }
`;

const phone=`
varying vec2 coord;
uniform sampler2D plate, depth, radiance, defocus;
uniform mat4 shutter, worldFromScreen;
uniform vec4 doorDelta;
uniform float opening, lag, veil, closeClip, hallLight;
uniform vec2 pixel;
uniform vec3 exposure;
uniform float frame, reduction, outdoor, focus, night, gate, soft, blur, distortion;
uniform bool fine, poster;
uniform vec4 haunt;
uniform vec3 torch;
const vec3 phoneLuma=vec3(.24,.64,.12);
float dither(vec2 v) {
  // Interleaved gradient noise. Frame index is a pure function of the
  // sample time so seeking never depends on previously drawn frames.
  return fract(52.982*fract(dot(v,vec2(.06711056,.00583715))));
}
vec4 grains(vec2 samplePoint) {
  // Four white noise channels from the pixel address. Keeping film grain
  // independent of the shutter phases prevents a regular diagonal weave.
  uvec2 p=uvec2(samplePoint);
  uint a=p.x+p.y*65536u+uint(frame)*232342771u;
  uvec4 v=a+uvec4(1889u,371993u,19237u,836953u);
  v=(v^(v>>16u))*0x7feb352du;
  v=(v^(v>>15u))*0x846ca68bu;
  return vec4(v^(v>>16u))*(1./4294967296.)-.5;
}
vec3 glow(vec2 uv) {
  float size=log2(max(.22,1./(pixel.y*1100.)));
  vec3 a=textureLod(radiance,uv,max(.0,.4+size)).rgb;
  vec3 b=textureLod(radiance,uv,max(.72,2.15+size)).rgb;
  vec3 c=textureLod(radiance,uv,max(1.5,3.46+size)).rgb;
  vec3 d=textureLod(radiance,uv,max(2.2,4.82+size)).rgb;
  return (a*.083+b*.12+c*.087+d*.096)*(1.+night*.984);
}
// Low quality has no multisample target. Estimate which way a local
// edge runs and integrate along it, keeping more weight on an isolated
// mark such as the strokes of a digit or a single red LED.
vec3 resolved(vec2 uv,vec3 center) {
  vec2 h=vec2(.987*pixel.x,0.),v=vec2(0.,.987*pixel.y);
  vec3 left=texture2D(plate,uv-h).rgb,right=texture2D(plate,uv+h).rgb;
  vec3 down=texture2D(plate,uv-v).rgb,up=texture2D(plate,uv+v).rgb;
  vec2 gradient=abs(vec2(dot(right-left,phoneLuma),dot(up-down,phoneLuma)));
  float strength=gradient.x+gradient.y;
  float side=(gradient.x+.001)/(strength+.002);
  vec3 across=mix(left+right,up+down,side)*.5;
  float f=.421*smoothstep(.012,.067+.264*dot(center,phoneLuma),strength);
  return mix(center,across,f);
}
void main() {
  vec2 p=coord-.5;
  float r2=dot(p,p)*2.;
  vec2 uv=.5+p*(1.+distortion*(.017*r2-.012));
  float z=texture2D(depth,uv).x;
  // zeye = near*far / (far - depth*(far-near)).
  float distance=120.*closeClip/(120.-(120.-closeClip)*z);
  vec2 speed=vec2(.0);
  if(blur>0.){
    vec4 sampleNDC=vec4(uv*2.-1.,z*2.-1.,1.);
    vec4 prev=shutter*sampleNDC;
    // The hall panels and car panels are locked to one drive during a
    // stroke. Apply their world-space velocity before perspective divide.
    if(opening>.0){
      vec4 point=worldFromScreen*sampleNDC;
      vec2 p=point.xz/point.w;
      bool car=abs(p.y-(${D.carDoorZ+.014}))<.033;
      bool hall=abs(p.y-(${D.landingZ}))<.0175;
      if((car||hall)&&abs(p.x)<${D.doorW*.5+.004}&&abs(p.x)>.99*opening)
        prev+=sign(p.x)*doorDelta*point.w;
    }
    vec2 v=(.5+.5*prev.xy/prev.w-uv)*blur;
    speed=v*min(1.,.029/max(.000001,length(v)));
  }
  float shutterNoise=dither(floor(gl_FragCoord.xy)+frame*.44);
  // Thin-lens defocus for subjects inside the phone's minimum focus.
  float radius=lag+focus*clamp(.251/max(.023,distance)-1.,0.,5.);
  float hallway=hallLight*smoothstep(.894,1.55,distance);
  radius+=.00464*hallway;
  float smoothLens=smoothstep(.0011,.00278,radius);
  // Spatial antialiasing and a short shutter integrated along the camera
  // velocity. The aperture widens when the phone cannot focus closely.
  vec3 c=texture2D(plate,uv).rgb;
  if(poster) {
    // Title only. Focus holds on the raised 1, allowing distant headlamps
    // lamps and street lights to trace a circular iris.
    float focalLength=pixel.y>pixel.x?.36:.79;
    float aperture=abs(1.-focalLength/distance);
    aperture=min(1.,aperture);
    vec2 delta=vec2(pixel.x/pixel.y,1.)*(.00066+.015*pow(aperture,1.64));
    vec2 circle=vec2(0.,1.);
    const mat2 advance=mat2(-.73737,.67549,-.67549,-.73737);
    vec4 sum=vec4(0.);
    float lod=log2(max(1.,.117*delta.y/pixel.y));
    for(int i=0;i<35;i++){
      circle=advance*circle;
      vec2 tap=uv+delta*circle*sqrt((float(i)+.3)/35.);
      vec3 a=textureLod(defocus,tap,lod).rgb;
      float w=1.+smoothstep(.19,1.66,dot(a,phoneLuma))*aperture*8.;
      sum+=vec4(a,1.)*w;
    }
    c=sum.rgb/sum.a;
    c=max(vec3(0.),c-.012);
    c=mix(c*vec3(.76,.994,1.15),c*vec3(1.18,1.094,.995),smoothstep(.04,.48,c.g));
  } else if(fine) {
    vec2 px=vec2(pixel.x/pixel.y,1.);
    vec2 delta=px*(radius*.775+soft*min(.0011,max(.0006,pixel.y)));
    float lod=log2(max(1.,.237*radius/pixel.y));
    vec2 circle=vec2(0.,1.);
    const mat2 advance=mat2(-.73737,.67549,-.67549,-.73737);
    vec3 sum=vec3(0.);
    for(int i=0;i<16;i++){
      float t=(float(i)+.5+.435*(shutterNoise-.5))*.0625-.5;
      circle=advance*circle;
      vec2 tap=uv+speed*t+delta*circle*sqrt((float(i)+.5)/16.);
      vec3 sampleColor=texture2D(plate,tap).rgb;
      if(smoothLens>0.)sampleColor=mix(sampleColor,textureLod(defocus,tap,lod).rgb,smoothLens);
      sum+=sampleColor;
    }
    // Row scanning in the red hall indicators shortens the effective
    // exposure of each diode relative to the surrounding steel.
    float strobe=step(1.,distortion)*step(frame,1350.)*smoothstep(.061,.29,c.r-7.3*c.g)*(1.-smoothstep(.014,.039,c.g));
    c=mix(c,.0625*sum,(.963+.037*smoothLens)*(1.-.786*strobe));
    vec2 ca=p*pixel*.55;
    vec3 w=texture2D(plate,uv+ca).rgb;
    vec3 e=texture2D(plate,uv-ca).rgb;
    c.rb+=(1.-smoothLens)*.24*(vec2(w.r,e.b)-texture2D(plate,uv).rb);
  } else {
    c=resolved(uv,c);
    if(smoothLens>.001) {
      float lod=log2(max(1.,.213*radius/pixel.y));
      vec2 scale=vec2(pixel.x/pixel.y,1.)*radius;
      vec2 a=vec2(.195,.381)*scale,b=vec2(.381,-.195)*scale;
      vec3 center=textureLod(defocus,uv,lod).rgb;
      vec3 blurA=textureLod(defocus,uv+a,lod).rgb+textureLod(defocus,uv-a,lod).rgb;
      vec3 blurB=textureLod(defocus,uv+b,lod).rgb+textureLod(defocus,uv-b,lod).rgb;
      c=mix(c,.228*center+.193*(blurA+blurB),smoothLens);
    } else if(dot(speed,speed)>.0000025) {
      vec2 shift=speed*.261;
      c=.556*c+.222*(texture2D(plate,uv+shift).rgb+texture2D(plate,uv-shift).rgb);
    }
  }
  // The stationary door leaves stay exposed to the cabin. The night
  // beyond them is initially below the phone's metering range.
  float through=smoothstep(.67,1.42,distance)*gate;
  float attenuation=mix(1.,reduction,through)*(1.-outdoor*smoothstep(2.,5.2,distance));
  // Underexposure changes the black point and colour temperature too.
  // Retain the very bright pin lights through the first few centimetres
  // of the slot while letting reflected shadow fall into blue-black.
  float metering=through*(1.-smoothstep(.188,.878,reduction));
  float exterior=metering*smoothstep(2.73,6.05,distance);
  float value=dot(c,phoneLuma);
  attenuation*=1.+exterior*(1.69*smoothstep(.67,1.72,value)-.589*(1.-smoothstep(.049,.222,value)));
  vec3 rebound=mix(vec3(1.),vec3(.962,.996,1.125),metering-exterior);
  rebound*=mix(vec3(1.),vec3(.738,.949,1.344),hallway);
  float vignette=1.-.135*r2*r2*distortion;
  c=max(vec3(.0),c*exposure*attenuation*vignette*rebound);
  vec3 light=glow(uv)*exposure*mix(attenuation,1.,.12+.159*exterior);
  if(haunt.w>.5)light*=.25+.75*haunt.y*(1.-.6*haunt.x);
  // The phone keeps a black border around the bright switch even
  // as the red and green light inside the key clips.
  float spill=smoothstep(.002,.012,light.r-1.6*light.g)*(1.-smoothstep(.005,.039,light.b));
  c+=light*(1.-.86*spill*smoothstep(.114,.202,distance)*(1.-smoothstep(.09,.38,c.r)));
  // The lens briefly catches a veil of cool light as the hand drops.
  float mist=smoothstep(.005,.053,c.g)*(.35+.65*(1.-smoothstep(.11,.55,c.g)));
  c=mix(c,vec3(.217,.302,.337),veil*.207*mist*(1.-smoothstep(.32,.759,c.r))*(1.-smoothstep(.009,.083,c.r-c.b)));
  // Stay Late only. haunt = (hall darkness, cabin power, dread, on).
  if(haunt.w>.5) {
    vec4 place=worldFromScreen*vec4(uv*2.-1.,z*2.-1.,1.);
    place/=place.w;
    float beyond=smoothstep(-.36,-.27,place.z);
    float street=smoothstep(4.5,5.4,place.z)*torch.z;
    // Unlit rooms keep only what glows by itself: signs, keys, indicators.
    float high=max(c.r,max(c.g,c.b)),low=min(c.r,min(c.g,c.b));
    float lamp=smoothstep(.34,.72,(high-low)/max(high,.02))*smoothstep(.2,.52,high);
    // A phone screen lights the two or three metres in front of it.
    vec2 q=p*vec2(pixel.y/pixel.x,1.);
    float reach=exp(-dot(q,q)*5.2)/(1.+.34*distance*distance);
    float off=haunt.x*(1.-.8*street);
    float hall=mix(1.,.012+.2*reach*torch.x,smoothstep(0.,1.,off));
    float cabin=mix(.018+.1*reach*torch.x,1.,haunt.y*haunt.y);
    // A ceiling panel that is out is just another grey tile.
    c=mix(c,min(c,vec3(.62)),beyond*off*(1.-lamp));
    float level=mix(cabin,hall,beyond);
    c*=mix(level,max(level,.72),lamp);
    float grey=dot(c,phoneLuma);
    c=mix(c,vec3(grey)*vec3(.9,1.03,1.02),(.16+.3*haunt.z)*(1.-lamp));
    c*=1.-(.35+.75*haunt.z)*smoothstep(.12,.95,r2)*.8;
  }
  // Veiling reflection in dark tones, then a soft knee before sensor clip.
  float luma=dot(c,phoneLuma);
  // In the recording the pure colour of the indicator still holds in
  // the clipped centre of a backlit key. Limit channel crosstalk there.
  float amber=smoothstep(.46,1.12,c.r)*(1.-smoothstep(.009,.117,c.b));
  c=mix(c,vec3(luma),.03*(1.-amber));
  c.b*=1.-.93*amber*smoothstep(.155,.69,c.g);
  c+=vec3(.0023,.0021,.0031)*(1.-smoothstep(.014,.158,luma));
  vec3 d=max(vec3(0.),c-.73);
  c=min(c,.73)+d/(1.+2.83*d);
  c=sRGBTransferOETF(vec4(c,1.)).rgb;
  vec4 g=grains(gl_FragCoord.xy);
  float grain=g.r+g.g;
  float iso=mix(.0039,.0172,night)*(1.-.68*smoothstep(.01,.55,luma));
  c+=grain*iso;
  c.rb+=iso*.27*g.ba;
  gl_FragColor=vec4(c,1.);
}
`;

function screen(geometry,body,uniforms) {
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms,vertexShader:vert,fragmentShader:body,depthTest:false,depthWrite:false
  }));
  mesh.frustumCulled=false;
  return mesh;
}

export function cameraFilm(renderer) {
  const {type,samples}=targetFormat(renderer);
  const source=new THREE.WebGLRenderTarget(1,1,{type,depthTexture:new THREE.DepthTexture(1,1)});
  const halo=new THREE.WebGLRenderTarget(1,1,{
    type,depthBuffer:false,minFilter:THREE.LinearMipMapLinearFilter,generateMipmaps:true
  });
  const defocus=halo.clone();
  const quad=new THREE.BufferGeometry();
  quad.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const flat=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
  const shutter=new THREE.PerspectiveCamera();
  const mu=new THREE.Matrix4();
  const worldFromScreen=new THREE.Matrix4();
  const doorDelta=new THREE.Vector4();
  const size=new THREE.Vector2();
  const uniforms={
    worldFromScreen:{value:worldFromScreen},doorDelta:{value:doorDelta},
    lag:{value:0},hallLight:{value:0},veil:{value:0},opening:{value:0},closeClip:{value:.006},
    plate:{value:source.texture},defocus:{value:defocus.texture},depth:{value:source.depthTexture},radiance:{value:halo.texture},
    pixel:{value:new THREE.Vector2(1,1)},exposure:{value:new THREE.Vector3(1,1,1)},shutter:{value:mu},
    frame:{value:0},night:{value:0},soft:{value:0},gate:{value:0},outdoor:{value:0},focus:{value:0},
    blur:{value:0},distortion:{value:0},reduction:{value:1},haunt:{value:new THREE.Vector4(0,1,0,0)},torch:{value:new THREE.Vector3()},fine:{value:true},poster:{value:false}
  };
  const downsample=screen(quad,reduce,{plate:uniforms.plate});
  const combine=screen(quad,phone,uniforms);
  const scatter=screen(quad,bright,{plate:uniforms.plate,pixel:uniforms.pixel});

  function velocity(t,camera,lift) {
    const time=Math.min(50,t+.018);
    const other=replayLift(time,lift.origin);
    const p=cameraAt(time,other);
    shutter.position.set(p.x,p.y+(t>25?lift.y-other.y:0),p.z);
    const r=Math.PI/180;
    shutter.rotation.set(p.pitch*r,p.yaw*r,p.roll*r,'YXZ');
    shutter.updateMatrixWorld(true);
    mu.multiplyMatrices(camera.projectionMatrix,shutter.matrixWorldInverse);
    uniforms.opening.value=lift.doorSpeed!==0 ? D.travel*lift.door : 0;
    if(uniforms.opening.value) {
      worldFromScreen.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
      doorDelta.set(D.travel*(other.door-lift.door),0,0,0).applyMatrix4(mu);
    }
    mu.multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
  }

  return (scene,camera,{q,t,mode,f,lift,haunted})=>{
    const replay=mode==='replay';
    const u=uniforms;
    renderer.getDrawingBufferSize(size);
    const {x:w,y:h}=size;
    if(source.samples!==(q>1?samples:0)) {
      source.dispose();
      source.samples=q>1?samples:0;
    }
    source.setSize(w,h);
    halo.setSize(Math.ceil(w/4),Math.ceil(h/4));
    renderer.setRenderTarget(source);
    renderer.render(scene,camera);
    u.pixel.value.set(1/w,1/h);
    renderer.setRenderTarget(halo);
    renderer.render(scatter,flat);
    const macro=replay&&((t>6.6&&t<9.3)||(t>26.54&&t<32.55));
    if(macro||mode==='title') {
      defocus.setSize(Math.ceil(w*.5),Math.ceil(h*.5));
      renderer.setRenderTarget(defocus);
      renderer.render(downsample,flat);
    }
    u.defocus.value=macro||mode==='title'?defocus.texture:halo.texture;
    renderer.setRenderTarget(null);

    u.closeClip.value=camera.near;
    u.frame.value=Math.floor(t*60);
    u.fine.value=q>0;
    u.poster.value=mode==='title';
    u.night.value=f===1?ease(43.42,44.9,replay?t:50):0;
    u.distortion.value=replay?1:.24;
    // Servo settling at the two abrupt changes of focus. Keep both
    // curves continuous when the half-resolution target is released.
    const withdraw=ease(8.14,8.47,t)-ease(8.52,8.959,t);
    const turn=ease(26.59,27.06,t)-ease(27.19,27.79,t);
    const near=ease(6.61,7.09,t)-ease(8.86,9.25,t);
    const pane=ease(26.56,26.96,t)-ease(31.22,31.91,t);
    // Focus on the laminate as the slit closes. White balance in
    // the car leaves the fluorescent light outside looking blue.
    u.hallLight.value=replay?ease(31.5,31.91,t)-ease(32.32,32.52,t):0;
    u.veil.value=replay?withdraw:0;
    const bellEntry=1.-ease(7.21,7.49,t);
    const push=ease(7.09,7.49,t)-ease(7.51,7.92,t);
    u.lag.value=macro?.00438*withdraw+.00364*turn+.00311*push+.00173*near*bellEntry+.00076*pane*(1.-ease(30.34,30.964,t)):0;
    u.focus.value=macro?.00298*near+.00183*pane:0;
    // The fine seams spread at both reversals over the lift bank.
    const hunt=3.08*(ease(3.02,3.97,t)-ease(4.03,4.47,t))
      +.99*(ease(17.25,17.53,t)-ease(17.67,17.94,t));
    u.soft.value=replay?.838+hunt+.577*(ease(42.08,43.57,t)-ease(44.61,44.98,t))+1.87*(1-ease(.3,2.6,t))+.65*(ease(46.14,46.46,t)-ease(47.1,47.57,t)):.29;
    u.gate.value=replay?ease(43.21,43.38,t)*(1.-ease(44.8,45.2,t)):0;
    u.reduction.value=.188+.812*ease(44.05,44.917,t);
    u.outdoor.value=replay?.402*ease(43.85,44.44,t)*(1.-ease(44.55,45.09,t)):0;
    // Faster exposures resolve the aggregate underfoot after the doors
    // part. Match the blur along and across the pan at the next step.
    const outside=1-.704*ease(44.08,44.53,t)+.261*ease(44.58,44.98,t)
      +.15*ease(45.32,45.63,t)+.293*ease(45.69,46.15,t)
      +.417*(ease(46.18,46.493,t)-ease(46.514,46.86,t));
    const tilt=1.+1.055*(ease(39.22,39.48,t)-ease(39.59,40.17,t));
    const stepIn=1.-.49*(ease(23.62,24,t)-ease(24.54,25.12,t));
    u.blur.value=replay?(q>1?.83:.62)*outside*tilt*stepIn*(1.+.46*turn-.24*(ease(30.58,30.96,t)-ease(31.2,31.5,t))-.164*(ease(28.6,28.95,t)-ease(29.22,29.45,t))):0;
    if(replay) {
      balance(t,u.exposure.value);
      velocity(t,camera,lift);
    } else u.exposure.value.setScalar(1);
    if(haunted) {
      const {dark,power,dread}=haunted;
      u.haunt.value.set(dark,power,dread,1);
      u.torch.value.set(Math.max(dark,1-power),0,f===1?1:0);
      worldFromScreen.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
    } else u.haunt.value.set(0,1,0,0);
    renderer.render(combine,flat);
  };
}
