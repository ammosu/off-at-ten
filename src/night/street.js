import * as T from 'three';
import { Batch } from './batch.js';
import { Pools } from './pools.js';
import { NIGHT } from './plan.js';
import { groundTrim } from './groundtrim.js';

const warm=new T.Color(3.34,2.57,1.054), cool=new T.Color(1.48,2.17,2.76);
function pole(b,glow,x,z,bulb) {
  // Twin-arm poles rising from the median. Two thin pennants are carried
  // back-to-back across the support. A cool and a warm bulb share the arch.
  const cold=bulb===cool;
  b.cylinder(0x484040,x,.597,z,.128,.81,12);
  b.cylinder(0x8c7f73,x,2.936,z,.078,5.468,12);
  b.cylinder(0xd6b184,x+.057,3.218,z-.054,.012,4.893,5);
  b.cylinder(0x4a4342,x-.074,3.18,z-.026,.011,4.721,5);
  b.box(0x423f41,x,.465,z,.342,.538,.25);
  b.box(0x706d64,x,.461,z-.133,.293,.482,.031);
  for(const y of [.826,.879,.982,1.984,3.231,4.142,5.211]) {
    b.cylinder(0xaa9988,x,y,z,.094,.032,10);
    b.cylinder(0x484241,x,y-.026,z,.089,.012,10);
  }
  for(const s of [-1,1]) {
    const arm=s<0 ? .898 : .573;
    const rise=s<0 ? 1.31 : .532;
    const drop=1.31-rise;
    const z2=z-.43*s;
    let p=[x,4.91,z];
    for(let j=1;j<=7;++j) {
      const t=j/7;
      const q=[x+s*arm*.657*t*t,4.91+rise*Math.sin(t*1.36),z-.43*s*t];
      b.rod(s<0?0xb59c7d:0x524742,p,q,s<0 ? .031 : .023,7);
      p=q;
    }
    const end=x+s*arm;
    b.rod(0x665746,p,[end,6.163-drop,z2],.031,8);
    b.oval(0x56483e,end,6.165-drop,z2,.462,.137,.226,0,0,0,8,4);
    b.oval(s<0?bulb:cool,end,6.093-drop,z2,.212,.081,.126,0,0,0,8,4,0);
    const hue=cold?0xa2caff:(s<0?0xffc16b:0xffeed1);
    glow.halo(end,6.051-drop,z2-.036,2.314,2.223,hue,s<0?1.395:.207);
    glow.halo(end,6.064-drop,z2-.031,5.94,6.14,hue,s<0 ? .479 : .119);
    glow.halo(end,6.068-drop,z2-.042,1.055,.831,0xfffbf2,s<0 ? 1.621 : .764);
    if (s<0)glow.haze(end,6.055,z2,3.775,4.931,0xffdd8c,.591);
    if (s<0)glow.haze(end,6.064,z2,1.126,1.183,0xffedd1,1.094);
    const px=x+.176*s;
    b.box(0xc1b9b1,px,2.634,z-.093,.317,.749,.023);
    for(const y of [2.251,3.018])b.box(0xcfb89e,px,y,z-.091,.362,.031,.054);
    b.box(0x756757,px-.107*s,2.636,z-.109,.016,.749,.009);
    b.box(0xefe1bf,px+.147*s,2.636,z-.109,.013,.749,.009);
    b.box(0xb89f95,px,2.416,z-.112,.165,.157,.009);
    b.box(0xbfaea1,px,2.758,z-.112,.16,.371,.009);
    b.box(0x917663,px,2.351,z-.119,.22,.026,.011);
    for(let i=0;i<4;i++)b.box(0xe5c19d,px,2.71+i*.065,z-.119,.112,.025,.01);
  }
}

function utility(b,x,z) {
  // Unlit steel utility standard behind the passing vehicles.
  b.cylinder(0x645e5b,x,3.885,z,.094,7.77,12);
  for(const side of [-1,1]) {
    b.cylinder(0x938782,x+side*.122,3.792,z-.015,.021,7.57,6);
    b.cylinder(0x403d40,x+side*.078,3.48,z-.113,.015,6.962,6);
  }
  for(let i=0;i<6;i++)
    b.cylinder(0x8d8781,x,.402+1.104*i,z,.157,.051,10);
  b.box(0x454755,x,1.13,z,.33,.761,.33);
  b.box(0x393639,x-.194,2.303,z-.034,.276,.366,.178);
  b.box(0x5e5650,x-.193,2.312,z-.136,.237,.327,.045);
  b.box(0x393533,x-.193,2.368,z-.166,.161,.123,.034);
  for(const y of [2.17,2.473])
    b.box(0x706758,x-.039,y,z-.046,.366,.026,.193);
  b.cylinder(0x3f3939,x-.173,1.872,z,.014,.698,7);
  b.rod(0x544848,[x-.172,1.535,z],[x-.128,1.476,z-.042],.015,6);
  b.box(0x625d59,x-.182,1.529,z-.047,.064,.084,.066);
  b.box(0x393947,x,1.13,z-.17,.311,.694,.021);
  for(let i=0;i<7;i++)b.box(0x434149,x,.878+i*.051,z-.183,.223,.015,.021);
}

function lowLamp(b,glow,x,z) {
  const y=x>13&&x<14?3.386:x>0?3.339:x< -9&&x> -10?3.337:3.118;
  b.cylinder(0x72685d,x,y*.52,z,.054,y,10);
  b.cylinder(0x383535,x,.471,z,.117,.933,10);
  b.cylinder(0x83755f,x,y-.167,z,.114,.065,10);
  b.oval(warm,x,y,z,.237,.331,.227,0,0,0,9,5,0);
  b.cylinder(0xa28c58,x,y+.145,z,.141,.039,10);
  glow.halo(x,y,z-.127,2.058,2.814,0xffdf74,x<0?.793:.974);
  glow.halo(x,y,z-.127,5.896,5.319,0xffce65,x<0?.317:.468);
  glow.halo(x,y,z-.127,.87,.916,0xffefbc,1.219);
}

// Underground service to a single cool street light. Its slender shaft
// appears at the extreme left only when turning past the solitary scooter.
function localLight(b,glow) {
  const {standardX:x,standardZ:z,standardR:r}=NIGHT;
  b.cylinder(0x908785,x,2.522,z,.091,5.044,24);
  b.cylinder(0x6d675e,x,.092,z,r,.184,24);
  for(const y of [.181,.244,3.678,4.807])
    b.cylinder(0xa29d93,x,y,z,r,.032,24);
  b.cylinder(0x4a4644,x,4.976,z,r,.148,24);
  b.cylinder(0x776957,x,5.116,z,.055,.194,16);
  b.cylinder(0x92887e,x,5.21,z,.073,.042,16);
  b.box(0x635e58,x,3.811,z-.074,.11,.213,.034);
  b.box(0x939288,x,3.813,z-.095,.093,.166,.013);
  for(const y of [3.756,3.868])
    b.cylinder(0x403c38,x,y,z-.109,.009,.011,6,Math.PI/2);
  b.rod(0xb8ada4,[x-.066,.294,z-.064],[x-.066,3.668,z-.064],.004,4);
  b.rod(0x6d625d,[x+.045,.251,z-.083],[x+.045,3.679,z-.083],.004,4);
  let end=[x,4.764,z];
  for(let j=1;j<=8;j++){
    const t=j/8;
    const next=[x,4.764+.502*Math.sin(1.417*t),z+.772*t*t];
    b.rod(0x928d82,end,next,.057-.022*t,10);
    end=next;
  }
  b.rod(0x615d5b,end,[x,5.281,z+1.04],.032,9);
  b.oval(0x736e67,x,5.257,z+1.135,.315,.122,.762,0,0,0,12,6);
  b.box(0x565453,x,5.214,z+1.159,.248,.079,.546);
  b.box(cool,x,5.167,z+1.15,.201,.023,.468);
  for(let i=-2;i<=2;i++)b.box(0xedefee,x,5.154,z+1.144+i*.091,.211,.016,.014);
  glow.halo(x,5.106,z+1.153,2.82,3.321,0xb6d8ff,.916);
  glow.halo(x,5.085,z+1.175,7.116,8.293,0xbdd9ff,.204);
  glow.halo(x,5.103,z+1.17,1.44,1.42,0xefefff,1.423);
}

function kerbs(b) {
  // Dashed lane markings are part of the road finish. The raised islands
  // and trim have actual thickness at the wheel contact points.
  for(const [x,w] of [[0,60.44],[-48.96,28.32],[48.96,28.32]]) {
    b.box(0x625344,x,.107+NIGHT.roadY*.5,NIGHT.median,w,.214-NIGHT.roadY,1.17);
    b.box(0x4f422f,x,.216,NIGHT.median,w,.063,1.12);
    for(const s of [-1,1]) {
      b.box(0x928067,x,.196,NIGHT.median+.564*s,w,.122,.092);
      b.box(0x675b48,x,.068+NIGHT.roadY*.5,NIGHT.median+.584*s,w,.127-NIGHT.roadY,.079);
    }
  }
  for(let i=-31;i<=31;i++){
    const x=.897*i, shade=i%3===0?0x887761:0x95856d;
    b.box(shade,x,.196,NIGHT.median-.565,.89,.123,.094);
    b.box(0x5e5243,x-.443,.16,NIGHT.median-.566,.011,.197,.094);
  }
  b.box(0x7c6f60,0,.065+NIGHT.roadY*.5,NIGHT.far,184,.132-NIGHT.roadY,.261);
  b.box(0x675e58,0,.048,NIGHT.far+.847,146,.096,1.625);
  // Individual coping stones either side of each drain are in groundTrim.
}

export function street(parent) {
  const b = new Batch(false,true), glow = new Pools(true);
  kerbs(b);
  localLight(b,glow);
  groundTrim(parent);
  for(let j=-2;j<=2;++j) {
    pole(b,glow,-7.62+26.42*j,NIGHT.median,j%2===0?warm:cool);
    utility(b,-5.548+23.28*j,NIGHT.median-.397);
    lowLamp(b,glow,j===1?13.46:j===-1?-9.269:3.508+13.113*j,j===1?25.316:25.741);
  }
  b.mesh(parent,'Night / Kerbs and lamp standards');
  glow.finish(parent,'Night / Streetlamp halos');
}