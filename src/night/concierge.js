import * as T from 'three';
import { shell } from './bodywork.js';
import { NIGHT as n } from './plan.js';

// The angular upholstered chair visible at far left in f089–092.
// Its welded rails and rubber feet are separate from the two pads.
const leather=new T.Color(-1,0,0);

// The far sides of the ground-floor lift wall are out of shot. A shallow
// recessed standpipe cabinet, cleaning outlet and applied floor number
// give those expanses a scale when returning from the street.
export function serviceFittings(b,metal,signs) {
  const x=-4.287;
  b.box(0x453d3a,x,.979,.002,.743,1.757,.004);
  metal.box(0xc4afa0,x,.985,.011,.734,1.735,.022);
  b.box(0x433936,x,.983,.025,.677,1.685,.011);
  metal.box(0xd1c5b8,x,.683,.029,.665,1.074,.014);
  metal.box(0xc6b9ab,x,1.527,.029,.665,.582,.014);
  for(const side of [-1,1]) {
    metal.cylinder(0x9d9086,x-.317,.685+side*.332,.038,.007,.104,8);
    for(const h of [1.247,1.799,.162]) {
      metal.cylinder(0x888981,x+.305*side,h,.037,.005,.005,8,Math.PI/2);
      b.box(0x272328,x+.305*side,h,.041,.0013,.007,.001,0,0,.423);
    }
  }
  metal.cylinder(0x9d9792,x+.243,.654,.041,.035,.016,16,Math.PI/2);
  b.cylinder(0x493932,x+.243,.654,.049,.024,.012,16,Math.PI/2);
  metal.box(0xbcb6ae,x+.241,.665,.062,.016,.084,.022);
  metal.box(0x7e786c,x+.241,.631,.073,.016,.01,.012);
  // The pilot lamp is an irregular red dot at the scale of the whole wall.
  b.cylinder(0x67534e,x-.161,1.652,.042,.072,.019,20,Math.PI/2);
  b.cylinder(0x9a2a1f,x-.161,1.652,.061,.061,.031,20,Math.PI/2);
  b.oval(0xe63416,x-.161,1.652,.076,.116,.116,.088,0,0,0,20);
  b.oval(0xff7756,x-.153,1.67,.109,.054,.049,.034);
  for(let i=-6;i<=6;i++) {
    const xx=x+.158+i*.018;
    b.box(0x3c3431,xx,1.665,.037,.009, .119-.002*i*i,.004);
  }
  b.cylinder(0x721c18,x-.161,1.381,.045,.078,.024,16,Math.PI/2);
  b.cylinder(0xc94237,x-.161,1.381,.062,.059,.026,16,Math.PI/2);
  b.cylinder(0x6a251f,x-.161,1.381,.079,.031,.013,16,Math.PI/2);
  signs.label('火 警 發 信 機',137,39,'#d8c9b5','#8f3227',.537)(x+.156,1.42,.039,.205,.058);
  signs.label('消  防  栓',171,54,'#a73a2a','#efdebb',.638)(x,.877,.042,.371,.117);
  signs.label('F I R E    H O S E',163,25,'#c8bfb1','#8f2c26',.673)(x,.778,.042,.289,.044);
  // Thin pressed brass numeral and its stand-off shadow, high right.
  const tx=1.309;
  for(const shadow of [true,false]) {
    const px=tx+(shadow ? .003 : 0),py=1.851-(shadow ? .009 : 0),pz=shadow ? .003 : .011;
    const col=shadow?0x6c5e50:0x917048;
    const part=shadow?b:metal;
    part.box(col,px-.041,py,pz,.033,.21,.007);
    part.box(col,px-.075,py+.073,pz,.057,.032,.007,0,0,.514);
    part.box(col,px+.029,py-.041,pz,.019,.127,.007);
    part.box(col,px+.066,py+.013,pz,.074,.019,.007);
    part.box(col,px+.06,py-.041,pz,.061,.015,.007);
  }
  b.box(0x736c65,2.664,.313,.002,.121,.083,.004);
  metal.box(0xc3b7ae,2.664,.316,.006,.115,.077,.011);
  for(const dx of [-.024,.024]) {
    b.box(0xc7bfb1,2.664+dx,.316,.013,.039,.047,.011);
    for(const t of [-1,1])b.box(0x3d3530,2.664+dx+t*.006,.322,.019,.003,.012,.004);
    b.cylinder(0x322f2a,2.664+dx,.309,.02,.0032,.003,8,Math.PI/2);
  }
}

export function chair(b,metal) {
  const x=n.chairX, z=n.chairZ;
  const sample=shell(metal,leather,'y',[
    [.401,z,.123,.151,.38,x],
    [.404,z,.203,.179,.27,x],
    [.414,z,.222,.191,.236,x],
    [.427,z,.227,.198,.214,x],
    [.451,z,.226,.197,.219,x],
    [.455,z,.225,.197,.234,x],
    [.459,z,.228,.199,.233,x],
    [.467,z,.224,.196,.261,x],
    [.478,z,.197,.164,.351,x],
    [.488,z,.151,.117,.473,x],
    [.489,z,.093,.082,.582,x],
    [.485,z,.022,.018,.629,x]
  ],32);
  const base=metal.p.length;
  const back=shell(metal,leather,'z',[
    [z+.146,.728,.075,.097,.54,x],
    [z+.147,.728,.157,.158,.461,x],
    [z+.157,.727,.201,.182,.341,x],
    [z+.168,.726,.222,.195,.211,x],
    [z+.172,.726,.224,.196,.192,x],
    [z+.176,.726,.222,.194,.214,x],
    [z+.187,.724,.226,.197,.201,x],
    [z+.214,.724,.224,.195,.198,x],
    [z+.222,.724,.212,.184,.24,x],
    [z+.224,.724,.114,.096,.34,x]
  ],32);
  // The backrest leans slightly. Bias the bottom towards the front lip.
  for(let j=base; j<metal.p.length; j+=3) {
    metal.p[j+2]+= .103*(metal.p[j+1]-.724);
    metal.n[j+1]-= .103*metal.n[j+2];
  }
  for(const side of [-1,1]) {
    const dx=x+side*.19;
    for(const dz of [-.19,.19]) {
      metal.rod(0x353035,[dx,.023,z+dz],[dx-side*.007,.412,z+dz*.892],.0114,10);
      b.cylinder(0x171517,dx,.018,z+dz,.0131,.036,10);
      metal.cylinder(0x877965,dx,.035,z+dz,.0128,.003,10);
    }
    metal.rod(0x2f2c2f,[dx,.402,z-.168],[dx,.402,z+.182],.011);
    metal.rod(0x393338,[dx,.402,z+.164],[dx,.443,z+.181],.0118);
    metal.rod(0x3d373b,[dx,.443,z+.181],[dx,.719,z+.197],.0118);
    for(const dz of [-.178,.178]) {
      metal.rod(0x342e32,[x,.403,z+dz],[dx,.403,z+dz],.0121);
      metal.box(0x272327,dx-side*.007,.404,z+dz*.938,.033,.022,.025);
    }
    // Two countersunk fasteners below the padded back.
    metal.cylinder(0x534d47,dx,.519,z+.183,.0148,.009,10);
    metal.cylinder(0x2b292b,dx,.523,z+.183,.0067,.005,6);
  }
  // Fine folded edge to catch a grazing highlight across the piping.
  for (let j=0;j<32;++j) {
    metal.rod(0x464249,sample(6,j,.0),sample(6,j+1,.0),.0014,4);
    metal.rod(0x454148,back(4,j,.0),back(4,j+1,.0),.0014,4);
  }
}

export const vinyl=`
  vec3 upholstery(vec3 world,vec3 v,vec3 n) {
    vec3 q=world-vec3(${n.chairX},.49,${n.chairZ});
    float back=step(.027,q.y);
    vec2 p=vec2(q.x+.139*q.z, mix(q.z+.067*q.y,q.y-.234+.36*q.z,back));
    vec4 crease=texture2D(grain,p*vec2(.086,.17))-.5;
    vec4 skin=texture2D(grain,p*vec2(.622,1.162)+.003*crease.rg)-.5;
    vec4 fine=texture2D(grain,p*vec2(2.127,2.037)+.004*skin.bg)-.5;
    float mark=smoothstep(.23,.501,.53*skin.b+.32*fine.r+.453*crease.x);
    vec3 relief=normalize(n+.085*crease.brg+.109*skin.rgb+.14*fine.gbr);
    vec3 r=reflect(-v,relief);
    float glint=pow(sat(dot(r,normalize(vec3(-1.19,1.165,-1.64)))),13.);
    float window=pow(sat(dot(r,normalize(vec3(.94,.521,1.44)))),7.);
    float soft=pow(sat(dot(r,normalize(vec3(-1.8,1.202,.67)))),3.);
    float lip=1.-sat(abs(dot(v,n)));
    float lit=.721+.262*n.y-.182*n.x-.076*n.z;
    vec3 color=vec3(.015,.0134,.016)*lit;
    color+=vec3(.129,.119,.131)*glint+vec3(.038,.027,.021)*window;
    color+=vec3(.036,.035,.047)*soft+vec3(.058,.063,.073)*lip*lip;
    color*=.98+.153*crease.y+.19*skin.r+.239*fine.b+.176*mark;
    color*=1.-.52*atten(vec2(q.y-.013,q.z-.17)*22.);
    return color;
  }
`;