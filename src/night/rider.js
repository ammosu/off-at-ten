import * as T from 'three';
import { alloy, smoked, shell } from './bodywork.js';

const zipper=0x514d4c,sole=0x242329;
const axis=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
const radial=new T.Vector3();

// Tapered sleeves and trousers with continuous normals through the elbows,
// bent knees, narrow cuffs and the small folds either side of the joints.
// Each section gives the centre and the two radii of an elliptical loop.
function clothTube(batch,col,sections,count=10) {
  const tint=new T.Color(col);
  const at=batch.p.length/3;
  let previous;
  for(let k=0;k<sections.length;k++){
    const start=sections[Math.max(0,k-1)], end=sections[Math.min(k+1,sections.length-1)];
    const [x,y,z,rx,ry=rx,light=1]=sections[k];
    axis.fromArray(end).sub(a.fromArray(start)).normalize();
    if(!previous)b.set(1,0,0);
    else b.copy(previous);
    a.crossVectors(axis,b).normalize();
    b.crossVectors(a,axis).normalize();
    previous=b;
    for(let j=0;j<count;j++){
      const t=Math.PI*2*j/count;
      const co=Math.cos(t),si=Math.sin(t);
      radial.copy(a).multiplyScalar(si).addScaledVector(b,co);
      const wrinkle=1+.034*Math.sin(t*3+k*.822);
      batch.p.push(x+wrinkle*(a.x*si*ry+b.x*co*rx),
        y+wrinkle*(a.y*si*ry+b.y*co*rx),z+wrinkle*(a.z*si*ry+b.z*co*rx));
      batch.n.push(radial.x,radial.y,radial.z);
      batch.c.push(tint.r*light,tint.g*light,tint.b*light);
      if(k>0) {
        const u=at+k*count+j,v=at+k*count+(j+1)%count;
        batch.i.push(u-count,v-count,v,u-count,v,u);
      }
    }
  }
}

function jacket(b,cloth,accent,bag) {
  const shade=new T.Color(cloth).multiplyScalar(.663);
  shell(b,cloth,'y',[
    [.752,.28,.154,.106],[.788,.283,.187,.134],[.833,.278,.192,.143],
    [.851,.264,.182,.138],[.865,.271,.199,.155],[.898,.256,.179,.132],
    [.926,.253,.189,.139],[.947,.245,.176,.136],[1.012,.222,.173,.136],
    [1.133,.183,.202,.151],[1.179,.166,.215,.139],[1.219,.176,.214,.122],
    [1.246,.159,.182,.117],[1.276,.158,.123,.122],[1.29,.162,.082,.087]
  ],16);
  shell(b,shade,'y',[
    [.775,.279,.181,.124],[.82,.281,.193,.14],[.838,.279,.194,.141]
  ],12);
  // Collar with a rolled hood at the nape and a narrow front zip.
  b.oval(shade,0,1.256,.246,.303,.122,.169,0,.244,0,12,5);
  b.oval(cloth,0,1.264,.241,.277,.123,.168,0,.156,0,12,5);
  b.cylinder(shade,0,1.286,.157,.103,.091,11);
  b.cylinder(0x3c3030,0,1.296,.139,.074,.08,10);
  const seam=[[0,.818,.128],[0,.923,.103],[0,1.057,.066],[0,1.14,.018],[0,1.243,.032],[0,1.304,.052]];
  for(let i=1;i<seam.length;i++)b.rod(zipper,seam[i-1],seam[i],.004,4);
  b.box(alloy,.002,1.215,.026,.01,.031,.008);
  for(const s of [-1,1]){
    b.rod(shade,[s*.074,.936,.111],[s*.144,.846,.182],.005,4);
    b.rod(accent,[s*.038,1.227,.039],[s*.058,1.121,.027],.003,4);
    b.cylinder(0x2b2729,s*.058,1.121,.027,.004,.017,4);
    b.rod(shade,[s*.067,1.279,.116],[s*.169,1.228,.101],.005,5);
  }
  if(bag){
    shell(b,0x323032,'y',[
      [.876,.411,.138,.064,.492],[.915,.41,.166,.105,.381],
      [1.155,.351,.159,.097,.398],[1.208,.313,.114,.079,.553]
    ],12);
    b.oval(0x222129,0,1.008,.472,.262,.21,.102,0,-.136,0,9,5);
    b.box(0xaba495,0,1.018,.528,.198,.014,.009,0,-.134);
    b.box(0x29262b,0,1.181,.399,.159,.035,.052,0,-.154);
    for(const s of [-1,1]){
      const loop=[[s*.127,.942,.396],[s*.163,.994,.217],[s*.143,1.042,.107],
        [s*.114,1.154,.041],[s*.136,1.24,.076],[s*.14,1.263,.142],[s*.115,1.222,.313]];
      for(let k=0;k<loop.length-1;k++)b.rod(0x373036,loop[k],loop[k+1],.017,6);
      b.rod(0x706966,loop[2],loop[3],.006,5);
      b.box(0x17151c,s*.13,1.088,.064,.044,.06,.021,0,.31);
    }
  }
}

function helmet(b,col) {
  const tint=new T.Color(col),dark=tint.clone().multiplyScalar(.565);
  // Glossy full-face shell over a dark swept visor, with visor pivots and
  // a lower chin guard. No facial features or identifying markings.
  const surface=shell(b,col,'y',[
    [1.303,.114,.099,.102],[1.325,.114,.128,.137,.667],
    [1.413,.111,.143,.165],[1.491,.106,.145,.164],
    [1.546,.113,.126,.139],[1.583,.118,.084,.096],[1.596,.119,.041,.044]
  ],18);
  shell(b,0x201e24,'y',[[1.298,.112,.092,.091],[1.314,.114,.116,.127]],14);
  const visor=(i,j,d=.005)=>surface(i,j,d);
  for(let j=-4;j<4;j++) {
    const top=(j)=>3.403-Math.pow(j/4,2)*.173;
    const low=(j)=>1.767+Math.pow(j/4,2)*.312;
    const cuts=a=>[low(a),2.237,2.746,3,top(a)];
    const start=cuts(j),end=cuts(j+1);
    for(let i=0;i<start.length-1;i++)
      b.quad(smoked,visor(start[i],j,.009),visor(start[i+1],j,.009),
        visor(end[i+1],j+1,.009),visor(end[i],j+1,.009));
    b.rod(0x242126,visor(top(j),j,.009),visor(top(j+1),j+1,.009),.006,5);
    b.rod(0x2d282d,visor(low(j),j,.008),visor(low(j+1),j+1,.008),.004,5);
  }
  for(const s of [-1,1]) {
    b.cylinder(0x302a2a,s*.145,1.433,.082,.028,.015,11,0,Math.PI*.5);
    b.cylinder(0x655e56,s*.154,1.433,.082,.014,.008,10,0,Math.PI*.5);
    b.cylinder(0x2a2326,s*.159,1.433,.082,.006,.004,8,0,Math.PI*.5);
    for(let j=4;j<9;j++) {
      b.rod(0x7d7870,visor(2.02,j*s),visor(2.02,(j+1)*s),.005,4);
      b.rod(dark,visor(2.223,j*s),visor(2.223,(j+1)*s),.008,4);
    }
    b.rod(0x403d42,[s*.022,1.565,.038],[s*.043,1.583,.083],.008,5);
    b.rod(dark,[s*.042,1.344,-.017],[s*.086,1.379,-.014],.012,6);
  }
  b.box(0x232126,0,1.353,-.041,.064,.018,.018,0,-.293);
  b.box(0x45343a,0,1.555,.248,.143,.026,.046,0,.164);
  b.oval(col,0,1.566,.243,.184,.027,.066,0,.218,0,9,4);
  b.oval(col,0,1.529,-.028,.237,.036,.079,0,-.243,0,11,4);
}

function arms(b,s,cloth,accent) {
  clothTube(b,cloth,[
    [s*.112,1.202,.174,.061],[s*.163,1.203,.159,.077,.079],
    [s*.201,1.176,.138,.079,.084],[s*.225,1.124,.085,.074,.081],
    [s*.251,1.057,.014,.071,.068],[s*.259,1.039,-.011,.064,.065,.81],
    [s*.268,1.027,-.034,.073,.075],[s*.272,1.003,-.058,.071,.065],
    [s*.273,.991,-.089,.067,.067],[s*.278,.982,-.118,.061,.061,.892],
    [s*.278,.986,-.141,.066,.069],[s*.278,.978,-.171,.059,.061],
    [s*.276,.967,-.207,.055,.056],[s*.28,.968,-.232,.052,.063],
    [s*.28,.964,-.247,.062,.059],[s*.284,.961,-.264,.05,.049],
    [s*.284,.953,-.28,.045,.046]
  ]);
  b.rod(0x403b3f,[s*.284,.961,-.256],[s*.284,.948,-.286],.052,9);
  b.rod(accent,[s*.282,.961,-.253],[s*.282,.958,-.267],.055,9);
  b.oval(0x25232b,s*.281,.943,-.311,.113,.096,.121,0,.426,0,9,5);
  b.oval(0x3c373b,s*.249,.936,-.289,.04,.041,.089,0,.512,-.234,7,4);
  for(let i=0;i<4;i++)b.oval(0x2e2931,s*(.249+i*.02),.937,-.351,.021,.059,.049,0,.288,0,7,4);
  b.rod(accent,[s*.268,1.18,.114],[s*.304,1.078,.021],.006,5);
  b.rod(accent,[s*.304,1.078,.021],[s*.337,1.031,-.077],.006,5);
  b.rod(accent,[s*.337,1.031,-.077],[s*.332,.988,-.211],.006,5);
}

function legs(b,s,pants) {
  const stitching=new T.Color(pants).multiplyScalar(.615);
  clothTube(b,pants,[
    [s*.085,.782,.335,.09,.077],[s*.109,.769,.282,.101,.102],
    [s*.123,.739,.174,.102,.107],[s*.135,.703,.043,.093,.091],
    [s*.141,.674,-.034,.083,.079],[s*.147,.659,-.061,.086,.084],
    [s*.147,.631,-.074,.086,.085],[s*.146,.602,-.071,.081,.077],
    [s*.141,.579,-.05,.075,.077,.866],[s*.139,.566,-.039,.082,.081],
    [s*.131,.512,.003,.073,.083],[s*.128,.446,.051,.061,.068],
    [s*.123,.402,.073,.06,.062],[s*.125,.387,.075,.067,.063,.72],
    [s*.124,.368,.078,.062,.061],[s*.123,.342,.076,.059,.059]
  ]);
  const seam=[[s*.215,.746,.166],[s*.222,.68,.047],[s*.229,.653,-.074],
    [s*.212,.554,-.013],[s*.194,.502,.041],[s*.179,.376,.076]];
  for(let i=1;i<seam.length;i++)b.rod(stitching,seam[i-1],seam[i],.003,4);
  b.oval(sole,s*.129,.296,.03,.121,.034,.268,0,0,0,10,4);
  b.oval(0x4a4245,s*.129,.328,.043,.127,.093,.224,0,-.203,0,10,5);
  b.oval(0x3b3841,s*.129,.314,-.039,.116,.057,.122,0,-.099,0,8,4);
  b.rod(0x998776,[s*.187,.304,.107],[s*.187,.303,-.038],.005,4);
  for(let i=0;i<3;++i)
    b.rod(0x7c6e64,[s*.105,.349+.004*i,-.015+.013*i],[s*.15,.349+.004*i,-.018+.013*i],.0025,4);
}

export function dressRider(b,cloth) {
  const pants=cloth===0xe3c6a8?0x987c62:0x35313a;
  const colour=cloth===0xe3c6a8?0xad3536:cloth===0xe2d9d5?0xf6ece1:0x342c30;
  const accent=cloth===0xe3c6a8?0xc49668:0x9d917e;
  b.oval(pants,0,.786,.297,.362,.216,.349,0,.096,0,12,7);
  jacket(b,cloth,accent,cloth===0xeb5931||cloth===0xc05b6f);
  for(const s of [-1,1]) {
    arms(b,s,cloth,accent);
    legs(b,s,pants);
  }
  helmet(b,colour);
}
