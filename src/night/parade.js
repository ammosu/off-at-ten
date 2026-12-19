import * as T from 'three';
import { seedRandom } from './batch.js';

// The side streets only enter the edges of the phone shot. In a wide
// view the depth behind each window matters, particularly through the
// glass doors and between passing vehicles.
const warm = new T.Color(2.67,1.344,.621);
const linen = new T.Color(1.31,1.74,1.96);
const scarlet = new T.Color(1.49,.225,.092);
const lemon = new T.Color(2.33,1.733,.697);
const inks = {
  rice: ['飯麵', '#992819', '#fff1b4', 0x79301f],
  wash: ['自助洗衣', '#16627d', '#ecf6ff', 0x285370],
  fruit: ['當季蔬果', '#2c6148', '#edf6b1', 0x435b44],
  books: ['書刊雜誌', '#754123', '#ffeece', 0x663c28],
  cold: ['冰品', '#4b5064', '#f0ebf3', 0x494d61],
  parcel: ['包裹取件', '#923c24', '#fff1bf', 0x7a3721],
  tea: ['茗茶', '#794128', '#ffe9a8', 0x6f3e31]
};

function barrier(b,x,z,w,seed) {
  const c=seed>.582 ? [0x524945,0x373132,0x443c3c] : [0x403e44,0x2a2c33,0x343337];
  const d=w*(seed>.657 ? .29 : .11);
  b.box(c[1],x,1.49,z+.129,w,2.812,.241);
  for(let i=0;i<21;++i) {
    const y=.21+.128*i;
    b.box(i%2?c[2]:c[0],x-d/2,y,z,w-d-.127,.112,.062,0,.189);
  }
  b.box(c[2],x+w*.5-d,1.551,z,.181,2.76,.227);
  const window=x+w*.5-d*.5;
  if(d>.81){
    b.box(0x1b1d1e,window,1.534,z,d-.191,2.713,.074);
    b.box(0x736661,window+.216,1.241,z-.069,.043,.379,.053);
    b.box(c[0],window,2.332,z-.072,d,.051,.065);
    for(let i=-1;i<=1;i++)
      b.box(0x736645,window+.141*i,2.559,z-.084,.067,.286,.027);
  }
  b.box(0x685c4a,x-d*.5,.213,z-.041,w-d,.108,.087);
  b.box(0x372c29,x-.35,1.359,z-.075,.329,.536,.031);
  b.box(0x7a6641,x-.35,1.37,z-.103,.283,.459,.027);
}

function awning(b,x,z,w,palette) {
  const n=Math.floor(w/.396);
  for(let i=0;i<n;i++) {
    const tone=palette[i%palette.length], dx=w/n, xx=x-w*.5+dx*(i+.5);
    b.box(tone,xx,2.696,z,dx+.001,.058,1.314,0,-.293);
    b.box(tone,xx,2.407,z-.616,dx+.001,.164,.047);
  }
  for(const s of [-1,1]){
    const xx=x+s*(w*.5-.081);
    b.rod(0x624535,[xx,2.489,z-.627],[xx,2.873,z+.594],.017,6);
    b.rod(0x514037,[xx,2.47,z-.624],[xx,2.416,z+.594],.012,6);
  }
}

function signsAndLight(b,glow,labels,x,z,w,kind,rand,close) {
  const [name,bg,fg,tint]=inks[kind];
  const cool=kind==='wash'||kind==='cold';
  const dir=Math.sign(x);
  const col=cool?linen:warm;
  const glass=cool?0x9ed3ff:0xffb04d;
  const marquee=kind==='rice'||kind==='fruit';
  const boxZ=z-(marquee ? .839 : .318);
  b.box(tint,x,3.198,z-.346,w,.693,.966);
  b.box(0x241f24,x,3.321,z-.885,w,.044,.136);
  b.box(cool?0xbcd0d2:0xd5b991,x,3.462,z-.842,w,.029,.058);
  if(close) {
    const length=name.length*.347+.279, stagger=(rand()-.5)*(w-length)*.815;
    const xx=x+(kind==='fruit'?.463:stagger);
    b.box(tint,xx,3.177,z-.921,length+.198,.588,.157);
    labels.label(name,158,46,bg,fg,.698)(xx,3.183,z-1.006,length,.518,Math.PI);
    glow.halo(xx,3.139,z-1.081,2.647,1.469,glass,.173);
    if(marquee||kind==='wash'||kind==='books') {
      // Vertical lightbox perpendicular to the wall, readable from the
      // other end of the arcade. Each character sits in a separate cell.
      const height=.473*name.length+.721, blade=x+(w*.5-.235)*(kind==='fruit'?dir:-dir);
      const y=3.756+height*.082;
      b.box(tint,blade,y,z-1.309,.257,height,.794);
      for(const dy of [-.367,.321])b.box(0x473637,blade,y+dy*height,z-.593,.079,.076,1.271);
      labels.print(52,156,(c,W,H)=>{
        c.fillStyle=fg;c.fillRect(0,0,W,H);
        c.fillStyle=bg;c.fillRect(2,2,W-4,H-4);
        c.font='bold 30px "Microsoft JhengHei", sans-serif';
        c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;
        const dy=Math.min(47,(H-11)/name.length);
        for(let i=0;i<name.length;++i) c.fillText(name[i],W*.5,H*.5+dy*(i+.5-name.length*.5));
      })(blade-.132*dir,y,z-1.309,.717,height-.131,-Math.PI*.5*dir);
      glow.halo(blade-.181*dir,y,z-1.312,1.725,3.79,cool?0x58dfea:0xff5c2d,.327);
    }
  }
  if(marquee)awning(b,x,z-.809,w-.103,
    kind==='fruit'?[0x465939,0x465939,0xe8c981]:[0x9a3a23,0x9a3a23,0x9a3a23,0xd49b58]);
  const count=2+Math.floor(rand()*3);
  for(let k=0;k<count;++k) {
    const xx=x+w*((k+.5)/count-.5);
    const y=marquee?2.377:2.731;
    b.box(0x694738,xx,y+.081,boxZ,.258,.133,.261);
    b.box(col,xx,y,boxZ-.123,kind==='wash' ? .619 : .261,.079,.166,0,0,0,0);
    glow.halo(xx,y-.069,boxZ-.229,1.91,1.531,glass,.412);
    glow.halo(xx,y-.069,boxZ-.229,.827,.477,cool?0xe1feff:0xffdfb7,.696);
  }
}

function laundry(b,glow,x,z,w) {
  const colour=0xcbdee4, step=.86;
  const n=Math.floor((w-.593)/step);
  for(let i=0;i<n;i++) {
    const xx=x+(i-(n-1)*.5)*step;
    b.box(colour,xx,1.227,z+2.43,.821,2.089,.796);
    b.box(0x829499,xx,1.235,z+1.999,.809,.251,.133);
    b.box(0x2d5259,xx+.093,1.244,z+1.925,.232,.137,.034);
    b.box(i%3===1?0xa45143:0x9ee266,xx+.132,1.248,z+1.902,.093,.041,.016);
    for(const y of [.735,1.761]) {
      b.cylinder(0x769399,xx,y,z+1.976,.344,.17,12,Math.PI*.5);
      b.cylinder(0x294559,xx,y,z+1.872,.283,.061,12,Math.PI*.5);
      b.oval(i%2?0x576c77:0x516372,xx,y-.145,z+1.833,.376,.132,.044,0,0,.237,7,4);
    }
  }
  b.box(linen,x,2.467,z+2.124,w-.574,.137,.157,0,0,0,0);
  b.box(0x93a7b4,x+.193,.928,z+1.027,1.327,.077,.695);
  for(const s of [-1,1])b.box(0x668192,x+.193+s*.542,.471,z+1.031,.065,.912,.588);
  glow.halo(x,2.463,z+1.857,5.777,2.837,0x9ee5ff,.322);
}

function produce(b,x,z,w,rand) {
  const palette=[0xe48c22,0xab3932,0x8b923a,0x829035,0xd7b75b];
  // Fruit crates step up from the pavement to the narrow open kitchen.
  for(let j=0;j<3;j++) {
    const y=.698+j*.332,zz=z-.557+j*.431;
    const span=w-.686, pitch=span/5;
    b.box(0x613820,x,y-.134,zz,span,.239,.491);
    b.box(0x966632,x,y,zz-.238,span+.099,.12,.061);
    for(let k=0;k<5;k++) {
      const xx=x+pitch*(k-2);
      b.box(0xa78252,xx-pitch*.5,y+.05,zz,.043,.157,.417);
      b.box(0xede0ab,xx,y,zz-.281,.239,.109,.009);
      const tone=palette[(j*3+k)%5];
      for(let i=-2;i<=2;i++){
        const h=.176+rand()*.059;
        b.oval(tone,xx+pitch*i*.184,y+.109+rand()*.096,zz-.085,
          pitch*.238,h,.254,0,0,rand()*.6,6,3);
      }
      b.oval(tone,xx+.119,y+.173,zz+.103,pitch*.49,.239,.31,0,0,.036,6,3);
    }
  }
  for(const s of [-1,1]){
    b.box(0x68462c,x+s*(w*.5-.392),.322,z-.116,.123,.644,.657);
    b.box(0x745032,x+s*(w*.5-.431),1.072,z+.664,.077,1.892,.109);
  }
}

function diner(b,glow,x,z,w,rand) {
  // Service counter, stainless hood, stacked bowls, stools and lampions.
  b.box(0x795335,x,.592,z+1.649,w-.848,.973,.744);
  b.box(0xcb9562,x,1.087,z+1.681,w-.712,.116,.953);
  b.box(0x86684e,x,2.529,z+2.317,w-.593,.372,.837);
  b.box(0xd5c6a2,x,2.324,z+1.882,w-.593,.053,.096);
  const n=Math.floor(w/.937);
  for(let i=0;i<n;i++) {
    const xx=x+(i-(n-1)*.5)*.897;
    b.cylinder(0x765438,xx,.627,z+.83,.224,.083,9);
    b.cylinder(0x382f2c,xx,.359,z+.83,.051,.548,6);
    b.cylinder(0x493832,xx,.106,z+.83,.166,.039,8);
    b.cylinder(0xcebb8f,xx,1.239,z+1.391,.107,.19,7);
    b.cylinder(0x87563c,xx-.197,1.22,z+1.362,.04,.161,7);
    b.box(0xffe6b8,xx,2.569,z-.021,.229,.402,.024);
    if(i%2===1)continue;
    const drop=.353+rand()*.228;
    b.rod(0x503931,[xx,2.46,z-.936],[xx,2.46-drop,z-.936],.012,5);
    b.oval(scarlet,xx,2.46-drop,z-.936,.289,.412,.289,0,0,0,8,4,0);
    b.cylinder(0x5e3630,xx,2.249-drop,z-.936,.076,.061,7);
    glow.halo(xx,2.418-drop,z-1.103,1.729,1.773,0xff4f18,.637);
  }
}

function fixtures(b,x,z,w,rand,warm,rich) {
  const palette=warm?[0xb57342,0xb99065,0xdfc2a2,0x62402d,0x6a4334]:
    [0x9aa093,0x965b49,0x917e56,0xc8cfbd,0x3a5864];
  const levels=rich?4:2, count=rich?13:6;
  for(let j=0;j<levels;j++) {
    const y=.376+j*(rich ? .482 : .724);
    b.box(0x544338,x,y,z+2.986,w-.63,.091,.396);
    for(let k=0;k<count;k++){
      const xx=x+(w-.796)*((k+.5)/count-.5);
      const col=palette[Math.floor(rand()*palette.length)];
      const h=.192+rand()*.239;
      b.box(col,xx,y+h*.5,z+2.903,(w-.986)/count,h,.21);
    }
  }
  const s=rand()>.44?1:-1;
  b.box(0x6a4632,x+s*.821,.682,z+.846,w*.416,1.247,.547);
  b.box(0xa17b4e,x+s*.821,1.311,z+.847,w*.434,.053,.638);
  b.box(0x322d30,x+s*.637,1.511,z+.863,.362,.351,.147);
  b.box(0x867465,x-s*.816,.62,z-.254,.732,1.137,.208);
  b.box(0xdddacb,x-s*.816,.688,z-.367,.633,.875,.028);
  for(let i=0;i<4;i++)b.box(0x9d5739,x-s*.816,.894-i*.107,z-.394,.483,.039,.023);
}

function premise(b,glass,glow,labels,x,z,w,kind,rand,close) {
  const on=!!kind;
  const cool=kind==='wash'||kind==='cold';
  const old=Math.abs(x)%5>.7;
  const plaster=old?0x564942:0x524643;
  const h=3.789;
  b.box(on?(cool?0x93a4aa:0x935b40):0x312e33,x,1.836,z+3.211,w,3.672,.31);
  b.box(on?(cool?0xa5b4bb:0x856043):0x352e2b,x,.092,z+1.208,w,.184,4.048);
  b.box(plaster,x,3.401,z+1.336,w,h-3.011,4.499);
  for(const s of [-1,1]) {
    const xx=x+s*(w*.5-.058);
    b.box(plaster,xx,1.572,z+1.466,.112,3.144,3.754);
    b.box(0x524943,xx,1.527,z-.336,.166,3.054,.55);
    b.box(0x755e50,xx-.031,1.524,z-.641,.031,3.041,.041);
    b.box(0x3b3433,xx,.341,z-.382,.263,.68,.574);
  }
  if(!on) {
    barrier(b,x,z,w,rand());
    b.box(0x453b37,x,3.128,z-.349,w,.649,1.197);
    b.box(0x786358,x,2.791,z-.593,.393,.153,.371);
    if(close)glow.halo(x,2.633,z-.934,2.006,2.337,0xffe4a3,.192);
    return;
  }
  const tube=cool?linen:lemon;
  const frames=kind==='fruit'?2:Math.round(w/1.07);
  for(let i=1;i<frames;i++) {
    const xx=x+w*(i/frames-.5);
    b.box(cool?0x647483:0x51372a,xx,1.541,z-.056,.058,2.883,.109);
    if(i===1&&kind!=='fruit'){
      b.box(cool?0xa0aaaf:0x9b6c54,xx-.133,1.131,z-.139,.038,.711,.046);
      b.box(cool?0xa0aaaf:0x9b6c54,xx+.132,1.131,z-.139,.038,.711,.046);
    }
  }
  b.box(0x654f44,x,2.287,z-.063,w,.067,.109);
  b.box(0x998171,x,.219,z-.063,w,.086,.169);
  if(kind!=='fruit') {
    const l=x-w/2+.12,r=x+w/2-.12;
    glass.quad(cool?0x85c0d1:0xf5a075,[l,.25,z],[l,2.961,z],[r,2.961,z],[r,.25,z]);
  }
  b.box(tube,x,2.867,z+1.183,w-.792,.066,.107,0,0,0,0);
  b.box(tube,x,2.821,z+2.642,w-.497,.081,.116,0,0,0,0);
  signsAndLight(b,glow,labels,x,z,w,kind,rand,close);
  if(kind==='wash')laundry(b,glow,x,z,w);
  else if(kind==='fruit')produce(b,x,z,w,rand);
  else if(kind==='rice')diner(b,glow,x,z,w,rand);
  else fixtures(b,x,z,w,rand,!cool,close);
}

export function shopParade(b,glass,glow,labels) {
  const rand=seedRandom(16908);
  for(const sign of [-1,1]){
    let start=16.554;
    const sequence=sign<0?['wash','rice',null,'parcel','tea',null,'cold',null]:
      ['fruit',null,'books','cold',null,'tea','parcel',null];
    for(const kind of sequence) {
      const w=4.46+rand()*2.511, x=sign*(start+w*.5);
      const z=26.921+rand()*.647;
      premise(b,glass,glow,labels,x,z,w,kind,rand,start<33);
      start+=w;
    }
  }
}