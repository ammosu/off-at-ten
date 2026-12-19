import * as T from 'three';
import { D, COP, floorY } from '../dimensions.js';
import { replayPresses } from '../lift.js';
import { buttonTravel, buttonDepth } from '../car/layout.js';
import { V, PI, rad, fade, keyframe, Surface } from './shape.js';

// Coordinates are relative to the index fingertip, +Y along the finger and
// +Z towards the nail. The thumb is to the right when seen from the back.
function skinGeometry() {
  const s = new Surface();
  const plain = p => [p, 0, 0, 0, 0];
  s.sweep([
    [-.026, -.203, -.006, .001, .001],
    [-.026, -.200, -.006, .028, .018],
    [-.025, -.171, -.005, .031, .019],
    [-.023, -.145, -.002, .036, .022],
    [-.023, -.120, -.001, .042, .021],
    [-.024, -.103,  .000, .043, .017],
    [-.024, -.090,  .000, .039, .014],
    [-.024, -.083, -.001, .030, .010],
    [-.024, -.080, -.001, .010, .002]
  ], 22, 2, plain, V(1), .8);
  s.sweep([
    [ .014, -.146, -.005, .009, .009],
    [ .022, -.136, -.012, .014, .012],
    [ .028, -.118, -.019, .014, .012],
    [ .032, -.104, -.026, .012, .011],
    [ .031, -.093, -.032, .011, .010],
    [ .027, -.084, -.037, .009, .009],
    [ .023, -.081, -.041, .006, .005],
    [ .021, -.080, -.042, .001, .001]
  ], 15, 3, plain);
  for (const [x, y, length, radius] of [
    [-.020, -.086, .074, .0100],
    [-.039, -.089, .070, .0095],
    [-.057, -.096, .060, .0085]
  ]) {
    // Curl the other fingers into the heel of the hand.
    const rows = [
      [0, .0, .03, 1.13], [0, .19, -.02, 1.01], [.01, .36, -.13, .99],
      [.02, .43, -.23, 1.02], [.04, .405, -.34, .95], [.07, .27, -.46, .90],
      [.08, .19, -.50, .87], [.10, .066, -.48, .83], [.11, -.03, -.44, .71],
      [.10, -.08, -.41, .17]
    ].map(([a, b, c, d]) => [x + a * length, y + b * length, c * length, d * radius, d * radius]);
    s.sweep(rows, 14, 2, plain);
  }
  // More sections over the pad and cuticle, which fill the lower third of
  // the phone picture. The last two numbers on each row are radii.
  s.sweep([
    [0, -.097, -.002, .010, .011],
    [0, -.084, 0, .0111, .0118],
    [.0003, -.069, -.0009, .0099, .0097],
    [.0004, -.054, -.0006, .0094, .0099],
    [.0003, -.048, -.0005, .0099, .0107],
    [.0002, -.042, -.0003, .0095, .0099],
    [.0002, -.030, -.0004, .0087, .0085],
    [.0002, -.023, -.0003, .0086, .0087],
    [.0002, -.020, -.0001, .0089, .0089],
    [.0001, -.017, 0, .0084, .0085],
    [0, -.013, -.0002, .0082, .0084],
    [0, -.009, -.0004, .0081, .0080],
    [0, -.006, -.0004, .0076, .0073],
    [0, -.004, -.0003, .0069, .0062],
    [0, -.0024, -.0002, .0058, .0047],
    [0, -.001, 0, .0040, .0030],
    [0, -.0003, 0, .0023, .0017],
    [0, 0, 0, 0, 0]
  ], 48, 3, (p, s, u, w, rx) => {
    // Shape the plate as a smooth, shallow arch inset into the cuticle.
    // The soft tissue on the sides rolls up just proud of the nail bed.
    const x=1000*p.x+.23, d=-1000*p.y;
    const qx=Math.abs(x)-2.24+.031*(d-8), qy=Math.abs(d-8.06)-3.05;
    const edge=Math.hypot(Math.max(0,qx),Math.max(0,qy))+Math.min(0,Math.max(qx,qy))-2.96;
    const dorsal=fade(.31,.72,w);
    const plate=8.24-.061*x*x-.07*Math.max(0,8-d)**2;
    const rim=.29*Math.exp(-((edge-.65)**2)*2.1)-.24*Math.exp(-(edge**2)*4.2);
    p.z+=.00042*Math.tanh((plate*.001-p.z)/.00042)*fade(.22,-.67,edge)*dorsal+.00062*rim*dorsal;
    return [p,u*rx,-p.y,w,1];
  }, V(1), .92);
  return s.geometry();
}

const vertexShader = `
  uniform float flex, motion;
  uniform vec3 contact;
  attribute vec4 field;
  varying vec4 detail;
  varying vec3 pos, n, view;
  varying float spread;
  void hinge(inout vec3 p, inout vec3 normal, float h, float angle) {
    float a = angle * smoothstep(h-.001,h+.001,-position.y);
    mat2 r = mat2(cos(a),sin(a),-sin(a),cos(a));
    p.y += h;
    p.yz = r * p.yz;
    p.y -= h;
    normal.yz = r * normal.yz;
  }
  void main() {
    pos = position;
    detail = field;
    vec3 p = position, normalLocal = normal;
    hinge(p,normalLocal,.046,-.47*flex);
    hinge(p,normalLocal,.020,-.24*flex);
    n = mat3(modelMatrix) * normalLocal;
    vec4 world = modelMatrix * vec4(p,1.);
    // A small flat patch grows out from the unloaded point of contact.
    float d=(world.z-contact.x)*contact.y;
    float strain=contact.z*(1.-smoothstep(.00024,.0029,d));
    world.z=mix(world.z,contact.x,strain*.79);
    view = cameraPosition - world.xyz;
    // The fingertip can be several centimetres nearer than the focus
    // plane. Feather the moving contour across its local blur circle,
    // retaining the true depth for the camera's full-frame lens pass.
    spread=(.29+.71*motion)*(1.-smoothstep(.099,.235,length(view)));
    vec4 eyePos=viewMatrix*world;
    eyePos.xy+=(mat3(viewMatrix)*n).xy*(.00092*spread);
    gl_Position=projectionMatrix*eyePos;
  }`;

const fragmentShader = `
  uniform float glow;
  uniform vec3 contact;
  varying float spread;
  varying vec3 pos, n, view;
  varying vec4 detail;
  float hash(vec2 p) {
    vec3 x = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
    x += dot(x,x.yzx + 33.33);
    return fract((x.x+x.y)*x.z);
  }
  float noise(vec2 p) {
    vec2 f = fract(p);
    vec2 q = floor(p);
    f *= f*(3.-2.*f);
    return mix(mix(hash(q),hash(q+vec2(1.,0.)),f.x),
      mix(hash(q+vec2(0.,1.)),hash(q+1.),f.x),f.y)-.5;
  }
  float bell(float d) { return exp(-d*d); }
  void main() {
    vec3 N = normalize(n), V = normalize(view);
    float hall=step(0.,contact.y);
    vec3 lamp=normalize(mix(vec3(.56,1.,-.56),vec3(.28,1.,.13),hall));
    float shine = max(0.,dot(N,normalize(V+lamp)));
    float facing=max(0.,dot(N,V));
    float sky=smoothstep(-.41,.93,dot(N,lamp));
    float wrap=.514+.314*sky+.144*facing;
    float grazing=(1.-facing)*(1.-facing);
    float distance=max(0.,(cameraPosition.z-view.z-contact.x)*contact.y);
    float nearPlate=exp(-distance*103.);
    vec3 balance=mix(vec3(1.,1.012,1.017),vec3(.954,.989,1.025),hall);
    float x = detail.x, d = detail.y, dorsal = smoothstep(.15,.84,detail.z);
    vec2 uv = 1000.*(pos.xy + vec2(.28,-.42)*pos.z);
    float pores = noise(uv*2.91);
    float grain = (.021*pores + .028*noise(uv*.63) + .034*noise(uv*.17))*(1.-.73*spread);
    float pad = detail.w * (1.-smoothstep(.013,.050,d));
    vec3 skin = mix(vec3(.826,.542,.463),vec3(.888,.559,.492),pad);
    skin += vec3(.017,-.032,-.025)*bell((d-.020)*190.)*detail.w;
    skin += vec3(.044,-.017,-.009)*noise(uv*.074);
    skin += contact.z*pad*vec3(.006,.018,.032)*bell((d-.006)*134.);
    skin = skin*wrap*balance + grain + .05*pow(shine,16.);
    skin += vec3(.044,.013,.009)*grazing*(.58+.42*sky);
    // Cool fill from the steel reveals and from the camera screen,
    // strongest as the knuckle passes very close beneath the lens.
    vec3 reflected=vec3(.094,.121,.107)*(1.-sky)+vec3(.046,.084,.071)*spread;
    reflected+=vec3(.019,.073,.067)*smoothstep(.006,.019,d);
    float flank=smoothstep(.0002,.0058,pos.z)*detail.w;
    reflected+=vec3(.074,.103,.093)*flank;
    reflected-=vec3(.011,.044,.019)*sky*bell((d-.006)*105.)*detail.w;
    skin+=reflected*(1.-hall);

    if(detail.w>.5){
      float y = d - x*.05 + .00023*noise(uv*.76) - x*x*28.;
      float fold = bell((y-.0188)*4100.) + .72*bell((y-.0201)*3000.)
                 + .56*bell((y-.0218)*4200.) + bell((y-.045)*2600.);
      skin -= vec3(.047,.063,.056)*fold*(1.-.69*spread)*(1.-.39*contact.z);
      skin += .026*bell((y-.0195)*3500.);
      float padLine = length(vec2((d-.008)*.69,x));
      float lines = sin(padLine*13400.+1.5*noise(uv*.65));
      skin += .008*lines*pad*(1.-dorsal)*(1.-smoothstep(.00012,.0003,fwidth(padLine)));
      vec2 q = abs(vec2(x+.00023,d-.00806)) - vec2(.00224,.00305);
      q.x += .031*(d-.008);
      float nailDist = length(max(q,0.)) + min(0.,max(q.x,q.y)) - .00296;
      float nail = (1.-smoothstep(-.00022,.00017,nailDist))*dorsal;
      float edge = bell((nailDist-.00015)*2740.);
      float shadow = bell(nailDist*985.);
      skin -= (vec3(.053,.072,.063)*edge + vec3(.032,.04,.031)*shadow)*dorsal*(1.-.51*glow);
      skin += .038*bell((nailDist-.00082)*1710.)*dorsal;
      vec3 enamel = vec3(.916,.679,.608)*(.36+.64*wrap)*balance - .039*shadow;
      enamel += vec3(.065,.11,.106)*(1.-smoothstep(.0028,.0035,d-23.*x*x));
      enamel += vec3(.029,.049,.046)*smoothstep(.0107,.014,d-49.*x*x);
      float panel=bell((abs(x)-.00398)*1470.)*bell((d-.0073)*232.);
      enamel += .008*noise(vec2(x*4800.,d*77.));
      enamel += .135*pow(shine,53.)+.092*panel+.026*bell((x-.0022)*1230.)+.31*grain;
      enamel += .74*reflected*(1.-hall);
      skin = mix(skin,enamel,nail*(.941-.36*spread));
    }
    // The bezel darkens the near side of the finger. The lit key sends
    // a warmer band back through the thin tissue at the edge of the pad.
    skin*=1.-(.237-.16*glow)*nearPlate;
    float transmitted=(.29+.64*grazing+.31*max(0.,-N.z*contact.y))*nearPlate;
    skin+=glow*pad*(vec3(.248,.112,.022)*transmitted+vec3(.03,.012,.001));
    float rim=smoothstep(.026,.269+.491*spread,facing);
    float alpha=mix(1.,rim,min(1.,spread*3.6));
    gl_FragColor = vec4(pow(max(skin,vec3(.0)), vec3(2.2)),alpha);
    #include <colorspace_fragment>
  }`;

// The shadow stays on the control, beneath the finger and above the film.
function shadow() {
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { alpha: { value: 0 } },
    vertexShader: `
      varying vec2 xy;
      void main() {
        xy=position.xy;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 xy;
      uniform float alpha;
      void main() {
        vec2 a=(xy+vec2(.001,.005))*vec2(95.,77.);
        vec2 b=(xy+vec2(.008,.031))*vec2(48.,24.);
        gl_FragColor=vec4(.018,.007,.005,alpha*(.68*exp(-dot(a,a))+.23*exp(-dot(b,b))));
        #include <colorspace_fragment>
      }`
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(.112, .153), material);
  mesh.renderOrder = 4;
  return mesh;
}

// [seconds, approach distance, camera-follow mix, camera-right, camera-up,
// lateral offset, height offset, curl]. The free travel of the fingertip
// follows the phone, the final reach is constrained to the button face.
const hallKeys = [
  [7.23,.156,1,-.61,-1.2,-.074,-.1,1],
  [7.55,.024,1,-.53,-.91,-.034,-.025,.73],
  [7.83,.004,0,-.32,-.8,-.007,.013,.2],
  [replayPresses.down,0,0,0,0,-.003,.016,0],
  [8.15,0,0,0,0,-.003,.016,0],
  [8.231,.001,0,-.17,-.31,-.003,.0189,.061],
  [8.29,.003,0,-.23,-.49,-.003,.017,.15],
  [8.368,.006,0,-.24,-.52,-.007,.013,.22],
  [8.474,.035,.84,-.34,-.82,-.048,-.055,.58],
  [8.66,.19,1,-.62,-1.4,-.09,-.2,1]
];
const carKeys = [
  [27.03,.18,1,-.74,-1.16,-.15,-.18,1],
  [27.34,.184,1,-.398,-.722,-.10,-.06,.85],
  [27.5,.127,1,-.398,-.382,-.066,-.038,.59],
  [28,.023,1,-.399,-.396,-.024,-.011,.36],
  [28.22,.007,.47,-.29,-.414,-.013,-.005,.16],
  [replayPresses.one,0,0,0,0,-.00697,.00815,.03],
  [28.53,0,0,0,0,-.00695,.00811,0],
  [28.74,.022,1,-.297,-.395,-.029,.116,.25],
  [29,.039,1,-.401,-.283,-.002,.229,.51],
  [29.25,.021,1,-.35,-.365,-.006,-.026,.31],
  [29.55,.013,.68,-.481,-.369,-.0052,-.004,.27],
  [29.87,.002,0,0,0,-.0091,-.003,.08],
  [replayPresses.close,0,0,0,0,-.009,-.002,0],
  [30.16,0,0,0,0,-.0078,-.003,.02],
  [30.32,.022,.96,-.37,-.52,-.023,-.05,.34],
  [30.59,.092,1,-.5,-1.28,-.07,-.19,.85],
  [30.89,.188,1,-.65,-1.49,-.17,-.26,1]
];
// Roll the pointing hand back toward the wrist while lifting it from
// the low destination key to the higher row of door controls.
const pointingKeys=[
  [27.03,.421],[27.5,-.285],[27.98,-.125],[28.34,.253],[28.53,.25],
  [28.94,-.279],[29.47,-.265],[29.73,-.31],[30,-.418],[30.23,-.24],[30.81,.421]
];

export function createReach(parent) {
  const group = new T.Group();
  group.name = 'Visitor · left hand';
  const material = new T.ShaderMaterial({
    vertexShader, fragmentShader, transparent:true,depthWrite:true,
    uniforms: { flex:{value:0}, glow:{value:0}, contact:{value:V()}, motion:{value:0} }
  });
  const hand = new T.Mesh(skinGeometry(), material);
  hand.renderOrder=6;
  const shade = shadow();
  group.add(hand, shade);
  parent.add(group);
  group.visible = false;
  const wrist = V(), axis = V(1);
  const fingertip = V(), knuckle = V();
  // Only the last phalanx is rigidly attached to the fingertip frame.
  // Its support point changes with pronation as the hand moves up the COP.
  const {position:vertices,field}=hand.geometry.attributes;
  const pads=[];
  for(let i=0;i<vertices.count;i++){
    if(field.getW(i)===1&&vertices.getY(i)>-.0189)pads.push(V().fromBufferAttribute(vertices,i));
  }
  function update({ t, pose, lift, mode }) {
    const hall = t < 10;
    fingertip.set(0,0,0); knuckle.set(0,0,0);
    const keys = hall ? hallKeys : carKeys;
    const first=keys[0][0],last=keys.at(-1)[0];
    group.visible = mode === 'replay' && t > first && t < last;
    const amount=mode==='replay' ? fade(first-.34,first,t)*fade(last+.36,last,t) : 0;
    if (!amount) return null;
    const closing = t > 29;
    const [gap, follow, cx, cy, dx, dy, curl] = keyframe(keys, t);
    const pressed=lift.pressed===(hall?'down':closing?'close':1);
    const travel=pressed?(hall?1:buttonDepth(lift.pressTime)):0;
    const z=hall ? .026-.00131*travel : COP.capZ-.0006+travel*buttonTravel;
    const x = hall ? D.callX : COP.x + (closing ? -COP.dx : COP.dx);
    const y = hall ? floorY(lift.origin ?? 10) + D.callY - D.callStep / 2 : lift.y + (closing ? COP.openY : COP.firstY);
    group.rotation.y = hall ? 0 : PI;
    group.position.set(x,y,z);

    const side = hall ? 1 : -1;
    const position = hand.position.set(dx,dy,gap);
    if (follow > 0) {
      const camera = V(pose.x - x,pose.y - y,(pose.z - z) * side);
      camera.x *= side;
      const ray = V(cx,cy,-1).applyEuler(new T.Euler(
        pose.pitch*rad,pose.yaw*rad-(hall ? 0 : PI),pose.roll*rad,'YXZ'
      ));
      const distance = Math.min(.252,Math.max(.026,(camera.z-gap)/Math.max(.18,-ray.z)));
      position.lerp(camera.addScaledVector(ray,distance),follow);
      position.z = gap;
    }
    const incline=hall ? .421 : keyframe(pointingKeys,t)[0];
    const pointing = V(incline + .13*curl, .732, -.59 + .08*curl).normalize();
    // The nail rolls away a little as the pad meets the film.
    const roll=hall?-.119+.23*curl:-.339+.28*curl;
    const width = V().crossVectors(pointing,V(.96,.028,roll)).normalize();
    const back = V().crossVectors(width,pointing);
    hand.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(width,pointing,back));
    shade.position.set(position.x,position.y,.00046+travel*(hall ? .00131 : buttonTravel));
    const dir=V(width.z,pointing.z,back.z);
    let top=0;
    for(const pad of pads)top=Math.min(top,dir.dot(pad));
    hand.position.z -= top;
    if(hall && group.visible) {
      // Centre line of the approaching index, in the hall's world
      // coordinates. The steel faceplate shows a broad reflection of it.
      for(const v of [fingertip,knuckle]) {
        v.set(0,v===fingertip?-.008:-.052,0).applyQuaternion(hand.quaternion);
        v.add(hand.position).add(group.position);
      }
    }
    material.uniforms.contact.value.set(z,side,travel);
    material.uniforms.flex.value = curl;
    material.uniforms.motion.value = Math.min(1,.87*follow+.41*curl);
    const lit = hall ? lift.calls.some(c => c.floor === (lift.origin ?? 10) && c.dir < 0) :
      closing ? lift.pressed === 'close' : lift.lit.includes(1);
    shade.material.uniforms.alpha.value = (lit ? .53 : 1) * (1 - fade(0,.04,gap));
    material.uniforms.glow.value = lit ? 1 - fade(.003,.024,gap) : 0;
    wrist.set(-.025,-.187,-.005);
    for (const [h,a] of [[.046,-.47],[.020,-.24]]) {
      wrist.y += h;
      wrist.applyAxisAngle(axis,a*curl);
      wrist.y -= h;
    }
    wrist.applyQuaternion(hand.quaternion);
    if(!hall){
      // The side mirror catches the hand before it enters a wide frame.
      // Turn from a hanging wrist to the pointing pose about the cuff.
      const turn=fade(27.36,27.03,t)+fade(30.49,30.89,t);
      const rotation=new T.Quaternion().setFromAxisAngle(axis,-1.86*turn);
      hand.quaternion.premultiply(rotation);
      position.add(wrist).sub(wrist.applyQuaternion(rotation));
    }
    wrist.add(position);
    wrist.x *= side;
    wrist.z *= side;
    wrist.add(group.position);
    return {wrist,amount,visible:group.visible};
  }
  return {group, update, fingertip, knuckle};
}
