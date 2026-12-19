import { PI, V, profile, fade } from './shape.js';
import { J, paint, flesh, metal, glass, cloth, skin, ridge, digit, casing, display, palm, eye, looseDigit, optic } from './pattern.js';

const hair = 0x251d1c;
const twill = 0x42443a;
const mask = 0x9eb5bd;

const sections = [
  [.004,.019,.030,-.033],[.015,.038,.058,-.024],[.037,.057,.071,-.015],
  [.060,.067,.077,-.009],[.082,.074,.084,-.005],[.105,.078,.088,.003],
  [.121,.077,.087,.006],[.135,.078,.095,.007],[.148,.078,.096,.008],
  [.171,.075,.094,.010],[.19,.066,.075,.013],[.205,.044,.051,.011],[.212,0,0,.009]
];

// Only a narrow shaded slit is visible under the low brim. Follow the
// orbital recess on each side, with a slight fall towards the inner canthus.
function eyelids(m,side) {
  function point(v,u) {
    const a=2*u-1,b=2*v-1,x=side*(.031+.0129*a);
    const relief=Math.max(.018,1-a*a);
    const y=.115+.00124*a+(.00041+.00312*b)*relief;
    const z=.0048-.0876*Math.sqrt(1-(x/.078)**2)+.005*ridge((x-side*.031)*52);
    return V(x,y,z-.0035-.002*relief*(1-b*b));
  }
  m.grid(m.fine?4:2,m.fine?12:7,(v,u)=>{
    const p=point(v,u);
    return [p,(p.x-.031*side)*1000,(p.y-.115)*1000,side,eye];
  },false,side<0);
  if(!m.fine)return;
  const upper=[],lower=[];
  for(let i=0;i<=12;i++){
    const a=point(1,i/12),b=point(0,i/12);
    upper.push([a.x,a.y,a.z,.00063+.00061*Math.sin(i*PI/12)]);
    lower.push([b.x,b.y-.0011,b.z+.00056,.00136]);
  }
  m.cord(upper,.001,0x302321,cloth,V(0,1,0),5);
  m.cord(lower,.001,0x5d4137,skin,V(0,1,0),5);
  m.cord([[side*.014,.126,-.083,.00082],[side*.024,.13,-.081,.0026],
    [side*.035,.131,-.076,.0027],[side*.047,.129,-.067,.0021],
    [side*.057,.125,-.057,.00042]],.003,hair,cloth,V(0,1,0),6,2);
}

// A brim worn low, a pleated mask and the raised handset share the job of
// hiding the face. The silhouette is built in a coordinate system at the chin.
function head(m) {
  m.grid(m.fine?26:12,m.fine?32:16,(s,t)=>{
    const [y,rx,rz,offset] = profile(sections,s);
    const a = t*2*PI, x = rx*Math.cos(a);
    const front = Math.max(0,-Math.sin(a));
    const socket = ridge((Math.abs(x)-.031)*52)*ridge((y-.115)*116)*front;
    const bridge = ridge(x*112)*ridge((y-.099)*43)*front;
    const p = V(x,y,offset+rz*Math.sin(a)+.006*socket-.012*bridge);
    const hairline = y>.055+.12*fade(.012,-.052,p.z)+.004*Math.cos(20*a);
    const shade = .68 - .28*fade(.069,.145,y) - .112*socket - .12*ridge((y-.043)*38);
    return paint(p,hairline?hair:flesh,hairline?.97:shade,hairline?cloth:skin);
  });
  for(const side of [-1,1]) {
    m.oval([side*.076,.086,.013],[.012,.028,.016],flesh,skin,7,9,.55);
    eyelids(m,side);
    if (m.fine) {
      m.oval([side*.085,.086,.009],[.004,.016,.009],0x9b584b,skin,5,7,.55);
      // Short dark tufts at the nape and temple.
      for(let i=0;i<10;i++) {
        const a=i*.18;
        const x=side*.072*Math.cos(a), z=.022+.076*Math.sin(a);
        m.oval([x,.090+.005*Math.sin(4*i),z],[.011,.037+.007*Math.cos(i),.015],hair,cloth,4,6,.79+.10*Math.cos(i));
      }
      m.oval([side*.072,.106,-.006],[.006,.023,.013],hair,cloth,5,7,.85);
    }
  }
}

function faceCover(m) {
  // The three pleats lie on the head's section curves. A dart over the
  // bridge tapers to nothing where the elastic joins the folded cloth.
  const point = (v,u) => {
    const s = u*2-1, b=Math.abs(s);
    const section = (.022+.18*b*b)*(1-v) + (.436-.074*b)*v;
    const [y,rx,rz,offset] = profile(sections,section);
    const a = s*(1.255+.134*v);
    const dart = (.021*ridge((v-.74)*4.2)+.009)*ridge(s*2.6);
    const tuck = .007+.0033*Math.tanh(1.55*Math.sin(v*PI*7))*fade(1,.69,b);
    return V((rx+tuck)*Math.sin(a),y,offset-(rz+tuck)*Math.cos(a)-dart);
  };
  m.grid(m.fine?25:7,m.fine?17:7,(v,u)=>{
    const p = point(v,u);
    const hem = v<.02 || v>.98 || u<.04 || u>.96;
    const light=.83+.139*Math.cos(v*PI*7)+.059*v-.12*Math.abs(u-.5)-.15*ridge((v-.894)*6);
    return paint(p,hem?0xc7d2d3:mask,light);
  },false);
  if (m.fine) {
    for (const edge of [.047,.95]) {
      const rim=Array.from({length:20},(_,i)=>point(edge,i/19).add(V(0,0,-.0016)).toArray());
      m.cord(rim,.00061,0x808e8f,cloth,V(0,1,0),4);
    }
    for (const sign of [-1,1]) m.cord([
      point(1,(sign+1)*.5).toArray(),[sign*.082,.1,-.004],[sign*.079,.113,.018],
      [sign*.076,.080,.030],[sign*.077,.056,-.001],point(0,(sign+1)*.5).toArray()
    ],.0014,0xb9c4c7,cloth,V(1),5,2);
  }
}

function cap(m) {
  const dome = (s, t) => {
    const a = t*2*PI;
    const radius = Math.cos(s*PI*.5)**.72;
    const lower = -.012*Math.sin(a)+.004*Math.cos(a*2);
    const y = .131 + lower*(1-s) + .109*Math.sin(s*PI*.5);
    const puckering = .0017*Math.cos(a*6) + .0018*Math.sin(a*11+4*s)
      -.0039*ridge((s-.118-.037*Math.sin(a*9))*12);
    return V((.087+puckering)*radius*Math.cos(a),y,.008+(.109+puckering)*radius*Math.sin(a));
  };
  m.grid(m.fine?14:6,m.fine?36:15,(s,t)=>{
    const p=dome(s,t);
    return paint(p,s<.04 ? 0x1d221e : twill,.81+.15*s+.07*Math.sin(12*PI*t));
  });
  const brim = (s,t) => {
    const u=t*2-1;
    return V(u*(.078+.002*s-.012*s**4), .149-.018*u*u-.009*s,
      -.046+.017*u*u-s*(.125-.044*u*u-.024*u**6));
  };
  m.grid(6,m.fine?26:10,(s,t)=>paint(brim(s,t),twill,.79+.13*s),false,true);
  m.cord(Array.from({length:15},(_,i)=>brim(1,i/14).toArray()),.0027,0x33372f,cloth,V(0,1,0));
  if (m.fine) {
    for(let i=0;i<6;i++) m.cord(Array.from({length:11},(_,j)=>dome(j/10,(i+.5)/6).toArray()),
      .0012,0x393c35,cloth,V(1));
    m.oval([0,.242,.008],[.007,.0035,.007],twill,cloth,4,7);
    m.slab([0,.127,.116],.069,.014,.005,.003,0x2a2c28);
    m.slab([.018,.127,.119],.010,.014,.003,.001,0x676962,metal);
    for (let i=0;i<6;i++) {
      const p=dome(.49,i/6);
      m.oval(p.toArray(),[.0025,.0025,.0025],0x171814,cloth,3,5);
    }
    for (let i=1;i<=3;i++) {
      const points=Array.from({length:16},(_,j)=>brim(1-i*.061,j/15).add(V(0,.0007)).toArray());
      m.cord(points,.00045,0x626356,cloth,V(0,1,0),4);
    }
  }
}

// Rear entrance pupil and the base of the palm are shared with the rig.
export const cameraLens=[-.003,.037,-.0137];
export const wristSocket=[.092,-.117,.04];
export const phoneCase={
  width:.077,height:.157,depth:.011,radius:.013,back:.0061,screen:.006,lensRadius:.0108
};

// Compress the soft tissue against the nearest face or rounded corner of
// the rigid case. The pads, thumb and little finger all take some weight.
function supportPhone(p) {
  const {width,height,radius,back,screen}=phoneCase;
  const x=Math.max(0,Math.abs(p.x)-width*.5+radius);
  const y=Math.max(0,Math.abs(p.y)-height*.5+radius);
  const r=Math.hypot(x,y);
  const side=r-radius;
  const face=Math.abs(p.z)-(p.z<0?back:screen);
  if(Math.max(side,face)<0) {
    if(face>=side)p.z-=Math.sign(p.z)*face;
    else {
      p.x-=Math.sign(p.x)*side*x/r;
      p.y-=Math.sign(p.y)*side*y/r;
    }
  }
  return p;
}

function handset(m) {
  const [x,lower]=cameraLens;
  const {width,height,depth,radius,lensRadius}=phoneCase;
  m.slab([0,0,0],width,height,depth,radius,0x42494b,metal);
  m.slab([0,0,-.0044],.074,.153,.0034,.011,0x212930,casing);
  m.slab([x,lower+.0115,-.00685],.029,.052,.004,.012,0x666d74,metal);
  m.slab([x,lower+.0115,-.0082],.027,.050,.003,.012,0x101317,glass);
  // Turn a thin stepped bezel and the shallow crown of the glass in a
  // single surface. Both mesh resolutions carry the same lens coordinates.
  const rim=lensRadius*1000;
  const lens=m.fine?[[rim,-8.9],[rim,-10.8],[rim-.32,-11.4],[rim-.98,-11.82],
    [rim-1.41,-11.76],[rim-1.96,-11.28],[7.7,-11.63],[5.3,-12.85],[2.2,-13.54],[0,-13.7]]:
    [[rim,-8.9],[rim,-11.15],[9.47,-11.75],[8,-11.35],[5.3,-12.85],[0,-13.7]];
  for(const y of [lower,lower+.023])m.grid(lens.length-1,m.fine?36:14,(s,t)=>{
    const [r,z]=lens[Math.round(s*(lens.length-1))];
    const u=r*Math.cos(2*PI*t),v=r*Math.sin(2*PI*t);
    return [V(x+u*.001,y+v*.001,z*.001),u,v,y===lower?-1:1,optic];
  });
  m.oval([.019,.056,-.006],[.0039,.0039,.0014],0x98988b,metal,5,12);
  if (m.fine) {
    // Volume rocker and lock button on the edge opposite the grip.
    for(const [center,length] of [[.037,.0138],[.009,.0069]]) {
      const stroke=[[-1,0],[-.966,.81],[-.84,1],[.84,1],[.966,.81],[1,0]];
      m.sweep(stroke.map(([s,r])=>[-width*.5,center+s*length,.00023,.00112*r,.00194*r]),
        8,1,p=>paint(p,0x555955,1,metal),V(1));
    }
    m.oval([.019,.056,-.0072],[.0029,.0029,.0005],0xe0d7b9,glass,4,10);
    m.oval([.019,.045,-.006],[.0018,.0018,.0006],0x090e10,glass,3,8);
    m.slab([0,0,.005],.071,.150,.002,.011,0x343f44,display);
    m.slab([-.038,.025,0],.002,.024,.003,.0007,0x696d70,metal);
    m.slab([-.038,.047,0],.002,.009,.003,.0007,0x696d70,metal);
    m.slab([.015,-.078,.001],.013,.0008,.003,.001,0x05080a);
    for(let i=0;i<5;i++) m.oval([-.028+.004*i,-.0786,0],[.0013,.0005,.0013],
      0x05090a,cloth,3,5);
  }
}

// Millimetres in the plane of the case. From the tip to the second
// joint, then finger radius, rise at the first joint and roll of the
// nail. The three distal segments fan apart as the index finger lifts.
const gripPoints = [
  [-28, 11, 15,  5, 9.43, 3.95, .16],
  [-35, -9,  9,-15, 9.96, 1.08, .02],
  [-23,-29, 16,-35, 9.02,-.83,-.14]
];
export const phoneShade=gripPoints.map(([x,y,u,v,r,rise])=>
  'segment(p,vec2('+(x+6)+'.,'+(y+.68*rise).toFixed(2)+'),vec2('+u+'.,'+v+'.))-'+(.92*r).toFixed(2)
).join(',\n');

function grip(m) {
  m.sweep([
    [.101,-.133,.05,0,0],[.097,-.130,.047,.018,.014],
    [...wristSocket,.029,.023],[.086,-.104,.034,.027,.023],
    [.080,-.09,.026,.032,.024],[.074,-.076,.019,.035,.025],
    [.068,-.064,.015,.034,.025],[.064,-.052,.012,.030,.024],
    [.060,-.036,.01,.027,.023],[.057,-.022,.006,.023,.021],
    [.053,-.013,.002,.018,.019],[.050,-.008,-.003,.012,.014],
    [.047,-.004,-.006,.007,.009],[.046,-.003,-.008,0,0]
  ],m.fine?21:9,m.fine?3:1,(p,s,u,w)=>{
    // The soft palm rests against the edge of the case. Narrow ridges
    // extend back from the three visible knuckles towards the wrist.
    p.x+=Math.max(0,.039-p.x)*fade(.019,.003,p.z)*fade(-.091,-.07,p.y);
    const t=fade(.043,.106,p.x);
    const fan=(p.y+.011+t*.091)/(1.-.44*t);
    const tendons=.0014*ridge((p.x-.071)*54)*Math.cos(fan*308);
    p.x+=tendons*(.4+.6*t);
    p.z-=tendons*fade(.15,-.72,w);
    const joint=.12*ridge((p.y+.047)*17)*Math.max(0,-w);
    return paint(p,0xc18973,1-.145*ridge((s-.16)*6)+.014*u+.016*w-joint+24*tendons,palm);
  },V(1),.88);
  // The thumb reaches across the display. Its nail faces the holder.
  const thumb=[
    [.076,-.090,.027,.015],[.066,-.076,.031,.018],[.053,-.064,.032,.018],
    [.041,-.057,.031,.0165],[.031,-.049,.029,.013],[.023,-.039,.028,.0121],
    [.014,-.028,.025,.0109],[.005,-.021,.020,.0113],[-.003,-.016,.0152,.0105],
    [-.009,-.015,.014,.0095],[-.014,-.015,.0147,.0087],[-.018,-.016,.015,.0062],
    [-.021,-.017,.016,0]
  ];
  m.sweep(thumb.map(([x,y,z,r])=>[x,y,z,r,.92*r]),m.fine?13:7,m.fine?2:1,
    (p,s,u,w,r)=>[supportPhone(p),(p.x+.021)*895,u*r*850,w,digit],V(0,1,0),.9);

  for (const [tip,y,knuckle,h,r,rise,roll] of gripPoints) {
    const bend=y+rise, mid=(h+bend)*.5;
    const high=1.9*roll;
    const rows=[
      [65,h-27,13,1.01],[62,h-18,5,1.16],[57,h-13,-5,1.17],
      [49,h-9,-12,1.12],[40,h-6.6,-15.1,1.01],[30,h-4.4,-17.7,.954],
      [knuckle+5,h-1.65,-19.4-high,1.013],[knuckle,h,-20.25-high,1.061],
      [knuckle-4,h+.245*(bend-h),-19.8-high,1.025],
      [tip+25,mid+.163*(bend-h),-18.06,.903],
      [tip+20,bend-.77,-16.8,.873],[tip+16.7,bend,-16.26,.934],
      [tip+14,y+.926*rise,-15.86,.896],[tip+10,y+.674*rise,-14.65,.835],
      [tip+6,y+.405*rise,-12.91,.845],[tip+4,y+.28*rise,-12.51,.794],
      [tip+2,y+.137*rise,-12.44,.621],[tip+.6,y+.04*rise,-12.4,.368],[tip,y,-12.38,0]
    ];
    m.sweep(rows.map(([x,y,z,w])=>[x*.001,y*.001,z*.001,r*w*.001,r*w*.000943]),
      m.fine?16:7,m.fine?2:1, (p,s,u,w,rx)=>{
        const d=p.x*1000-tip, lateral=u*rx*1000;
        const nail=fade(0,4,d)*fade(13.5,10,d)*fade(-.15,-.79,w);
        p.z-=.00048*nail;
        p.z+=.00072*ridge((d-31)*.17)*fade(-.15,-.79,w);
        // Normalise each pad separately. The proximal joint creases
        // belong on the bend, and nail widths follow each fingertip.
        const length=knuckle-tip;
        const along=d+(42-length)*fade(18,length,d)+roll*fade(15,10,d)*lateral*.67;
        return [supportPhone(p),along,lateral*9.42/r+roll*w*9.42,-w-roll*u,digit];
      },V(0,1,0),.93);
  }
  // The little finger props up the bottom edge, with the last joint
  // curling under the handset toward the glass.
  const little=[[.074,-.08,.021,.013],[.066,-.074,.009,.012],[.057,-.068,-.001,.0108],
    [.047,-.068,-.008,.009],[.037,-.072,-.012,.0083],[.029,-.079,-.013,.0078],
    [.023,-.083,-.009,.0076],[.019,-.084,-.006,.0073],[.014,-.0845,-.002,.007],
    [.009,-.084,.002,.0066],[.006,-.084,.004,.0044],[.004,-.083,.005,0]];
  m.sweep(little.map(([x,y,z,r])=>[x,y,z,r,r]),m.fine?12:6,m.fine?2:1,
    (p,s,u,w,r)=>[supportPhone(p),1180*(p.x-.004),u*r*1000,-w,digit],V(0,.47,-.88),.91);
}

function relaxed(m) {
  // The free hand drops from the left cuff with the palm towards the
  // trouser seam. Its fingers curl progressively from index to little.
  const mm=rows=>rows.map(row=>row.map(x=>x*.001));
  m.sweep(mm([
    [0,14,1,25,19],[0,0,0,27,19],[1,-11,-2,30,19],[1,-23,-5,34,20],
    [1,-38,-7,37,21],[0,-53,-8,39,20],[-1,-67,-9,39,17],
    [-2,-78,-10,37,14],[-2,-85,-12,30,11],[0,-91,-14,22,7],[1,-95,-15,0,0]
  ]),m.fine?18:9,m.fine?2:1,(p,s,u,w)=>{
    const web=fade(.048,.091,-p.y);
    const tendon=.001*ridge((p.y+.065)*24)*Math.cos(308*p.z+.31*p.y);
    p.x+=tendon*fade(.2,-.7,w)-.0037*web*(1-u*u);
    p.y+=.01*Math.max(u,0)*web;
    // The web and roots share a normal field, skin pigment and shadows
    // with the fingers. A long axial distance omits the nail and folds.
    return [p,100,0,0,looseDigit];
  },V(0,0,1),.84);
  function finger(rows,width) {
    const lengths=[0];
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i];
      lengths.push(lengths[i-1]+Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]));
    }
    m.sweep(mm(rows.map(([x,y,z,r])=>[x,y,z,r,r*.938])),m.fine?10:6,1,
      (p,s,u,w,r)=>[p,lengths.at(-1)-lengths[Math.round(s*(rows.length-1))],
        u*r*1000,-w,looseDigit],width,.875);
  }
  finger([
    [0,-17,-20,12],[3,-28,-32,15],[6,-43,-40,14],[9,-56,-44,12],
    [13,-69,-47,10.5],[15,-75,-48,10.8],[18,-81,-48,10],[22,-87,-47,9],
    [25,-91,-46,7.4],[27,-93,-45,5],[28,-94,-44,0]
  ],V(-.88,.08,.48));
  for (const [z,h,r,curl] of [[-37,76,9.45,.68],[-17,82,9.6,.84],[2,77,9.2,1],[19,69,8.22,1.26]]) {
    const scale=(h-20)/60;
    const rows=[
      [-4,-13,.91],[-5,-4,1.19],[-5,4,1.08],[-4,17,.955],[-2,29,.96],
      [1,35,1.01],[4,40,.94],[10,48,.85],[14,52,.87],[18,55,.84],
      [24,58,.78],[28,59,.67],[31,60,.41],[32,60,0]
    ];
    finger(rows.map(([x,y,w])=>[
      Math.min(x,0)+Math.max(0,x)*curl,-h-y*scale*(1-.104*(curl-1)),
      z+Math.max(0,y)*(.022*curl-.033),w*r
    ]),V(0,0,1));
  }
}

export function portrait(m) {
  m.bind(J.head,()=>{
    head(m);
    faceCover(m);
    cap(m);
  });
  m.bind(J.phone,()=>{
    handset(m);
    grip(m);
  });
  m.bind(J.leftHand,()=>relaxed(m));
}
