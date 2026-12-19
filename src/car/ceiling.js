import * as THREE from 'three';
import { D } from '../dimensions.js';
import { lamps } from './layout.js';
import { microstructure, finishCommon, surfaceVertex } from './finishes.js';

const { carH: h, carW: w, carD:d, front, rear }=D;
const z = (front+rear)/2;
const bridge = .112;
const diffuser = .552-bridge*.5;
const setback=.044;
// Disk and lens extents in f_076–077 constrain both the eccentric
// mounting position and the tilt of the swivel below the ceiling.
const housing = new THREE.Vector3(w/2-.088,h-.05,front-.114);
const aim = new THREE.Vector3(-.42,-1,-.67).normalize();

// The lamps contribute actual radiance to the mirror and phone passes.
// Trim, hot spot and falloff are integrated over a pixel to keep distant
// copies of the fixtures from breaking up in the glass.
const lights=finishCommon+`
uniform vec3 housing;
float disk(float distance,float radius,float aa){
  return 1.-smoothstep(radius-aa,radius+aa,distance);
}
void main(){
  vec2 xy=p.xz-vec2(0.,${z});
  vec2 pos=abs(xy);
  vec2 edge=vec2(.451-pos.x,min(.552-${setback}*step(0.,xy.y)-pos.y,pos.y-${bridge/2}));
  float panelDist=min(edge.x,edge.y);
  float offset=p.z-(${lamps.z});
  float row=clamp(floor(offset/${lamps.pitch}+.5),-2.,2.);
  vec2 bulb=vec2(pos.x-${lamps.x},offset-row*${lamps.pitch});
  float r=length(bulb);
  float aa=clamp(length(fwidth(xy))*.51,.0004,.016);
  vec3 v=normalize(eye);
  // Older warm lamps by the doors and the cooler replacements at
  // the back read as a sequence in the opposing mirrors.
  const vec3 colors[5]=vec3[5](${lamps.srgb.map(rgb=>'vec3('+rgb+')').join(',')});
  vec3 lamp=colors[int(row)+2];
  vec3 c;
  if (p.y>${h-.002}) {
    c=vec3(.235,.225,.211) + .043*noiseAt(xy*vec2(.09,3.82));
    c+=.061*band((v.x-.13)/.42)+.035*band((v.z+.29)/.26);
    c+=vec3(.139,.134,.133)*exp(-abs(panelDist)*9.);
    c+=lamp*.295*band(r/.079);
    c-=.09*band((r-.069)/.003);
    c*=1.-.32*band(length(p.xz-housing.xz)/.11);
    c*=1.-.27*exp(-abs(${w/2}-pos.x)*23.);
    c*=1.-.27*exp(-abs(${d/2}-pos.y)*21.);
    c*=1.-.19*band((pos.x-.479)/(.001+aa));
    // Punched return grille behind the rear opal panel.
    float vent=smoothstep(.579,.584,pos.y)*(1.-smoothstep(.619,.624,pos.y));
    vent*=(1.-smoothstep(.425,.434,pos.x))*step(xy.y,0.);
    float x=abs(fract(xy.x*95.)-.5);
    float ventHole=1.-smoothstep(.16,.28,x);
    c*=1.-vent*(.112+.397*mix(ventHole,.42,smoothstep(.0019,.0056,aa)));
    c*=1.-.159*band((pos.y-.668)/.03);
  } else if (abs(p.x)<.46) {
    float lip=smoothstep(.003,.014,panelDist);
    c=mix(vec3(.29,.288,.263),vec3(.57,.562,.531),lip);
    c+=.26*band((panelDist-.008)/.0034);
    c-=.28*band((panelDist-.018)/.0016);
    vec3 opal=vec3(1.093,1.081,1.027);
    opal*=.85+.136*smoothstep(.01,.21,panelDist);
    opal+=.032*band((pos.x-.213)/.064)+.029*noiseAt(xy*2.1);
    opal+=.012*noiseAt(xy*.081);
    // Plastic prismatic sheet over the tubes. The clear ribs still
    // transmit almost the same light when viewed at a shallow angle.
    vec2 grid=sin(1928.*xy);
    float detail=1.-smoothstep(.00064,.00153,aa);
    opal+=.022*grid.x*grid.y*detail;
    float grazes=1.-smoothstep(.225,.896,-v.y);
    opal*=.994-.164*grazes;
    vec2 tube=pos-vec2(.21,.241);
    vec2 outer=pos-vec2(.258,.422);
    opal+=grazes*vec3(.251,.306,.326)*vignette(tube,vec2(.159,.105));
    opal+=grazes*vec3(.204,.227,.168)*vignette(outer,vec2(.113,.112));
    opal-=grazes*.095*band((pos.y-.337)/.021);
    // At grazing incidence the edge of the recessed tube housing
    // becomes visible through the opal panel.
    float nearRim=abs(xy.x-.039*v.x/max(.09,-v.y));
    opal*=1.-.434*smoothstep(.364,.482,nearRim);
    c=mix(c,opal,smoothstep(.023-aa,.023+aa,panelDist));
  } else {
    c=mix(vec3(.229,.21,.192),vec3(.656,.609,.54),disk(r,.061,aa));
    c+=.237*band((r-.056)/.003);
    c-=.174*band((r-.05)/.002);
    float radial=band(r/.036);
    c=mix(c,lamp*(.9+.18*radial),disk(r,${lamps.radius},aa));
  }
  outputSRGB(c);
}`;

const cameraShell=finishCommon+`
uniform vec3 housing;
void main() {
  vec3 q=p-housing;
  vec3 v=normalize(eye);
  vec3 n=normalize(N);
  vec3 r=reflect(-v,n);
  float s=dot(n,normalize(vec3(-.6,-.17,-.9)));
  vec3 c=vec3(.693,.665,.613) * (.562+.276*s);
  c*=.64+.36*smoothstep(.0,.019,${h}-p.y);
  c*=1.-.27*band((q.y-.014)/.0011)-.25*band((q.y-.038)/.0011);
  c+=.068*band((r.x+.3)*4.)*band((r.z+.51)*4.);
  if(q.y>.037) {
    c*=vec3(.867,.748,.717);
    c+=.081*band((length(q.xz)-.053)/.002);
  }
  // The crescent around the gimbal goes into deep shadow under the
  // mounting plate. A thinner joint runs round the swivel itself.
  c*=1.-.271*band((q.y+.002)/.0081);
  c*=1.-.254*band((q.y-.51*q.z+.004)/.0009);
  c-=.297*vignette(q.xz-vec2(-.017,-.044),vec2(.003,.0027))*band(q.y/.006);
  c+=.023*noiseAt(p.xy*1.85);
  if(st.x>1.9) {
    vec2 xy=(st-vec2(2.5,.5))*2.;
    float d=length(xy);
    float a=atan(xy.y,xy.x);
    float aa=max(.008,fwidth(d));
    c=vec3(.153,.129,.113);
    c+=.19*band((d-.951)/.033);
    c+=.054*band((d-.499)/.062);
    c+=.033*band((d-.437)/.018);
    float ir=length(vec2(d-.706,.706*sin(3.*a+.24)/3.));
    c+=vec3(.109,.101,.083)*(1.-smoothstep(.074,.178+aa,ir));
    c+=.047*band((ir-.137)/(.022+aa));
    c+=.038*band(sin(d*288.)/.336)*(1.-smoothstep(.006,.018,aa));
    c+=vec3(.044,.055,.103)*band(d/.42)*band((d-.301)/.103);
    c+=vec3(.154,.149,.142)*vignette(xy-vec2(-.13,.184),vec2(.06,.057)+aa*.22);
    c+=vec3(.073,.063,.057)*band((d-.897)*20.);
    c+=.16*band((xy.y-.68-v.y*.25)/.12)*band((xy.x+v.x)/.43);
  }
  outputSRGB(c);
}`;

export function ceiling(A) {
  const uniforms={housing:{value:housing},grain:{value:microstructure()}};
  const panel=new THREE.ShaderMaterial({uniforms,vertexShader:surfaceVertex,fragmentShader:lights});
  const camera=new THREE.ShaderMaterial({uniforms,vertexShader:surfaceVertex,fragmentShader:cameraShell});
  A.box(panel,w+.016,.041,d+.016,0,h+.0205,z);
  for(const side of [-1,1]) {
    const depth=diffuser-(side>0?setback:0);
    A.box(panel,.902,.014,depth,0,h-.007,z+side*(bridge+depth)*.5);
  }
  for (const side of [-1,1]) for (const index of [-2,-1,0,1,2]) {
    const x=side*lamps.x, cz=lamps.z+index*lamps.pitch;
    A.detail(A.rod(panel,.063,.008,x,h-.004,cz),
      new THREE.CircleGeometry(.063,10).rotateX(Math.PI/2).translate(x,h-.008,cz));
  }

  const {x,y,z:cz}=housing;
  A.detail(A.rod(camera,.059,.011,x,h-.0055,cz));
  A.detail(A.part(new THREE.CylinderGeometry(.051,.047,.038,36),camera,x,h-.03,cz),
    new THREE.CylinderGeometry(.056,.047,.046,9).translate(x,h-.023,cz));
  A.detail(A.rod(camera,.048,.005,x,h-.047,cz));
  A.detail(A.part(new THREE.SphereGeometry(.045,32,22),camera,x,y,cz),
    new THREE.SphereGeometry(.045,10,7).translate(x,y,cz));
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),aim);
  function lensPart(geo,material,depth,low) {
    geo.applyQuaternion(q);
    const xyz = [x+aim.x*depth,y+aim.y*depth,cz+aim.z*depth];
    A.detail(A.part(geo,material,...xyz),low?.applyQuaternion(q).translate(...xyz));
  }
  // Tag only the lens face. The nearly coplanar silver rings and the dome
  // cannot be distinguished from the lens by surface normal alone.
  function lens(segments) {
    const disk=new THREE.CircleGeometry(.0286,segments);
    const uv=disk.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setX(i,2+uv.getX(i));
    return disk;
  }
  lensPart(new THREE.CylinderGeometry(.0296,.033,.0136,40).rotateX(Math.PI/2),camera,.039);
  lensPart(lens(40),camera,.0465,lens(9));
  lensPart(new THREE.TorusGeometry(.0296,.00189,8,40),camera,.0459);
}
