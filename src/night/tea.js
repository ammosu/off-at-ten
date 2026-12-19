import * as T from 'three';
import { seedRandom } from './batch.js';

const neon = new T.Color(3.06,1.248,.279);
const hot = new T.Color(3.871,2.177,.929);
const cold = new T.Color(1.733,2.17,3.278);

function plaque(b,col,x,y,z,w,h) {
  const l=x-w/2,r=x+w/2,base=y-h/2,top=y+h/2;
  b.quad(col,[l,base,z],[l,top,z],[r,top,z],[r,base,z]);
}

// Folded leaves catch a second tone on their return. At the far kerb
// one or two pixels make the difference between a branch and a blob.
function spray(b,x,y,z,size,rand,strands=14) {
  const light=[0x817237,0x758044,0x869054,0x697b40];
  const dark=[0x444025,0x51572b,0x3a422e,0x58512a];
  for(let i=0;i<strands;i++) {
    const a=i*2.4, c=Math.cos(a),s=Math.sin(a);
    const h=size*(.39+rand()*.642), r=size*(.146+rand()*.662);
    const w=size*(.034+rand()*.096);
    const base=[x,y,z], tip=[x+c*r,y+h,z+s*r];
    const centre=[x+c*r*.53,y+h*.782,z+s*r*.53];
    const left=[centre[0]+s*w,y+h*.58,centre[2]-c*w];
    const right=[centre[0]-s*w,y+h*.639,centre[2]+c*w];
    b.quad(light[i%4],base,left,tip,centre);
    b.quad(dark[i%4],base,right,tip,centre);
  }
}

function planter(b,x,z,rand) {
  b.cylinder(0x382821,x,.222,z,.249,.057,12);
  b.cylinder(0x795239,x,.492,z,.272,.498,12);
  for(let j=0;j<3;j++)b.cylinder(0x633d28,x,.641+j*.019,z,.274,.014,12);
  b.cylinder(0x906544,x,.752,z,.294,.084,12);
  b.cylinder(0x38261f,x,.792,z,.258,.022,10);
  spray(b,x,.79,z,.613,rand,29);
  spray(b,x+.071,.904,z,.517,rand,17);
}

// The little illuminated tree behind the window is only a dozen pixels
// wide from the lift. Tiny points follow a loose spiral, partly obscured by
// staggered irregular branches. Their small haloes survive sub-pixel motion.
function festivalTree(b,glow,rand) {
  const x=5.974,z=28.45;
  glow.halo(x,1.537,z-.501,1.914,2.941,0xffc470,.118);
  b.cylinder(0x503829,x,.537,z,.037,.651,8);
  b.cylinder(0x754831,x,.397,z,.204,.391,10);
  b.cylinder(0x996045,x,.576,z,.237,.081,10);
  b.cylinder(0x30271e,x,.616,z,.202,.017,10);
  const tones=[0x4d502f,0x454628,0x636439,0x544e2e,0x3f4125,0x757344];
  for(let j=0;j<15;j++) {
    const y=.748+j*.121;
    const n=22-Math.floor(j*.821);
    const scale=.856*(1-j/17);
    b.cylinder(0x474024,x,y+.101,z,.348*scale,.234,9);
    for(let i=0;i<n;i++) {
      const a=i*Math.PI*2/n+.39*j, c=Math.cos(a),s=Math.sin(a);
      const d=scale*(.384+rand()*.179), w=.065+scale*.071;
      const rel=.072+rand()*.046;
      const p=[x+c*.152*scale,y+.247,z+s*.152*scale];
      const l=[x+c*d*.761+s*w,y+rel,z+s*d*.761-c*w];
      const r=[x+c*d*.763-s*w,y+rel,z+s*d*.763+c*w];
      const a1=[x+c*d,y+.07*rand(),z+s*d];
      const a2=[x+c*d*.72,y+.151,z+s*d*.72];
      b.quad(tones[i%6],p,l,a1,a2);
      b.quad(tones[(i+1)%6],p,a2,a1,r);
      for(const sign of [-1,1]) {
        const e=[a1[0]+s*w*sign*.481,y+.041+rand()*.04,a1[2]-c*w*sign*.481];
        b.triangle(tones[(i+sign+2)%6],sign<0?r:l,e,a2);
      }
    }
  }
  for(let i=0;i<118;i++) {
    const a=i*.355+rand()*.23,r=.479-i*.00363+rand()*.018;
    const xx=x+r*Math.cos(a), zz=z+r*Math.sin(a), y=.769+i*.01571+.039*rand();
    const diameter=.021+rand()*.021;
    const tint=rand()>.312?hot:0xf3bc53;
    const pt=a=>[xx+diameter*.55*Math.cos(a),y+diameter*.55*Math.sin(a),zz];
    const turn=Math.PI/3;
    b.quad(tint,pt(0),pt(turn),pt(2*turn),pt(3*turn));
    b.quad(tint,pt(0),pt(3*turn),pt(4*turn),pt(5*turn));
    glow.halo(xx,y,zz-.019,.146+.163*rand(),.211,0xffb34f,.327+.29*rand());
    if(i%5===0) {
      b.oval(i%3===0?0xb13b29:0xbd873f,xx,y-.036,zz,.063,.072,.063,0,0,0,5,3);
      plaque(b,0xf2bf6a,xx-.012,y-.024,zz-.033,.014,.013);
    }
  }
  const top=[x,2.722,z];
  for(let k=0;k<5;k++) {
    const a=k*2*Math.PI/5,c=Math.cos(a),s=Math.sin(a);
    b.triangle(k%2?hot:0xd98a32,
      [x+.051*s,2.722-.051*c,z],[x-.051*s,2.722+.051*c,z],[x+.129*c,2.722+.129*s,z]);
  }
  glow.halo(...top,.623,.712,0xff9a39,.67);
  for(const [dx,dz,size,col] of [[-.181,-.321,.251,0xa44d35],[.23,-.252,.226,0x906936],[.019,-.271,.184,0x73402e]]) {
    b.box(col,x+dx,.2+size*.5,z+dz,size,size,size);
    b.box(0xd89d59,x+dx,.2+size*.5,z+dz,.028,size+.003,size+.006);
    b.box(0xd3a049,x+dx,.2+size*.723,z+dz,size+.007,.026,size+.008);
  }
}

function bookshelf(b,rand) {
  // A jumble of old paperbacks and horizontal stacks. The spines hold
  // thin lines of foil. Depth is supplied by the shelves and end caps.
  const tones=[0xa78e66,0x674b3d,0x944730,0xbb884b,0x8d915f,0x67483e,0x725731,0x623b34,0x987b6c,0xd2b68a];
  b.box(0x402826,14.287,1.426,30.792,3.664,2.481,.312);
  for(let j=0;j<4;j++) {
    const x=12.48+j*1.201;
    b.box(0x96674b,x,1.453,30.592,.054,2.534,.533);
    if(j===3)continue;
    for(let k=0;k<6;k++) {
      const y=.298+k*.388;
      b.box(0x855338,x+.605,y,30.605,1.191,.044,.515);
      plaque(b,0xb67949,x+.605,y+.015,30.338,1.183,.012);
      if(k===0) {
        b.box(0x73412d,x+.622,y+.219,30.45,1.103,.319,.159);
        b.box(0x362726,x+.623,y+.239,30.351,.192,.031,.047);
        continue;
      }
      const cash=k===3&&j===0;
      if(cash)continue;
      let p=x+.053;
      while(p<x+1.087) {
        if(rand()<.176) {
          const count=2+Math.floor(rand()*4);
          for(let m=0;m<count;m++) {
            const face=tones[Math.floor(rand()*tones.length)], yy=y+.043+.047*m;
            plaque(b,face,p+.139,yy,30.371, .248,.043);
            plaque(b,0xd1b085,p+.143,yy+.012,30.368,.219,.009);
          }
          p+=.26+rand()*.053;
        } else {
          const h=.169+rand()*.164, w=.027+rand()*.074;
          const face=tones[Math.floor(rand()*tones.length)];
          p+=w*.5;
          const z=30.366+.116*rand();
          plaque(b,face,p,y+.022+h*.5,z,w,h);
          if(rand()>.42)plaque(b,0xe0b578,p,y+h-.026,z-.004,w*.68,.014);
          if(rand()>.74)plaque(b,0x614036,p,y+.072,z-.005,w*.92,.019);
          p+=w*.5+.004;
        }
      }
    }
  }
  b.box(0x704830,14.277,2.657,30.467,3.721,.094,.596);
  b.box(0xc28549,14.281,2.609,30.161,3.649,.039,.079);
  b.box(0x7c4634,13.076,1.634,30.453,.684,.326,.081);
  plaque(b,0xe5c18f,13.076,1.639,30.406,.593,.267);
  for(let k=0;k<6;k++)plaque(b,0x77432c,13.079,1.562+k*.032,30.403,.47-.061*(k%3),.011);
}

function coffeeBar(b,glow,signs,rand) {
  b.box(0x51322c,8.454,.755,29.161,4.272,1.106,.764);
  b.box(0xac7747,8.454,1.288,29.161,4.379,.071,.902);
  b.box(0x37231b,8.454,.342,28.761,4.236,.207,.011);
  for(let j=0;j<35;j++) {
    const x=6.397+j*.12;
    b.box(j%4?0x71442e:0x92513a,x,.784,28.758,.107,.839,.041);
  }
  b.box(0xcd8d42,8.456,1.207,28.726,4.269,.027,.036);
  b.box(0xb37848,8.968,.975,30.792,6.623,1.553,.386);
  for(let k=0;k<3;k++) {
    const x=6.874+k*1.85;
    b.box(0x67422d,x,2.326,30.796,1.824,.835,.082);
    b.box(0x312224,x,2.324,30.74,1.721,.757,.034);
    plaque(b,0xc8925e,x,2.523,30.718,1.379,.026);
    for(let m=0;m<5;m++) {
      const p=x+.007+(rand()-.57)*.017,y=2.036+m*.092;
      plaque(b,0xa08769,p-.311,y,30.713,.301+.439*rand(),.019);
      plaque(b,0xae8b65,p+.334,y,30.714,.27+.312*rand(),.021);
      plaque(b,0xdcaf72,p+.683,y,30.714,.069,.025);
    }
  }
  for(let x=6.33;x<11.793;x+=.143+rand()*.103) {
    const h=.142+rand()*.216;
    const col=[0x904033,0x724832,0xdd9a44,0x4c3329][Math.floor(rand()*4)];
    b.cylinder(col,x,1.759+h*.5,30.636,.056,h,5);
    b.cylinder(0xc59561,x,1.779+h,30.636,.034,.037,5);
    plaque(b,0xe0ba8b,x,1.776+h*.419,30.576,.076,.066);
  }
  // Boiler, portafilter handles and stacked cups.
  b.box(0x5f4d42,7.573,1.548,29.145,.832,.421,.469);
  b.box(0x887566,7.576,1.764,29.125,.878,.131,.546);
  b.box(0xbfa789,7.575,1.765,28.836,.856,.051,.058);
  b.box(0x332527,7.579,1.493,28.872,.752,.21,.091);
  b.box(0xc6a679,7.576,1.368,28.802,.789,.068,.133);
  for(let i=0;i<4;i++) {
    const x=7.262+i*.211;
    b.cylinder(0x5b4d3c,x,1.661,28.856,.042,.156,6);
    b.rod(0x30231f,[x,1.607,28.82],[x+.062,1.589,28.681],.019,5);
    b.cylinder(0xe9cfab,x,1.884,29.019,.059,.115,7);
    b.cylinder(0xd1ad87,x,1.948,29.019,.046,.021,7);
    b.cylinder(0xe3ca9b,x,1.474,28.79,.041,.134,7);
  }
  b.box(0x332729,9.847,1.538,29.098,.44,.312,.062,0,.094);
  b.box(0x72614b,9.847,1.365,29.098,.052,.131,.163);
  b.box(0x614939,9.847,1.352,29.098,.338,.042,.218);
  for(const x of [8.278,8.456,8.65]) {
    b.cylinder(0xe0be94,x,1.474,29.117,.063,.306,7);
    b.cylinder(0x704333,x,1.631,29.117,.072,.031,7);
    for(const j of [0,1,2])plaque(b,0xbb8156,x,1.387+j*.069,29.047,.101,.012);
  }
  b.box(0x724530,11.44,.571,29.207,1.526,.732,.989);
  b.box(0x372a22,11.44,1.243,29.637,1.503,.729,.101);
  b.box(0xcc9a65,11.44,1.635,29.237,1.526,.129,.878);
  for(const s of [-1,1])b.box(0x583622,11.44+s*.712,1.28,28.779,.057,.796,.076);
  for(let j=0;j<3;j++) {
    const y=.867+j*.234;
    b.box(0x91795a,11.44,y,29.189,1.488,.042,.802);
    plaque(b,0xffe5b6,11.44,y+.018,28.782,1.44,.017);
    for(let k=0;k<7;k++) {
      const x=10.875+k*.184;
      b.oval(k%3?0xcf8549:0x9d522c,x,y+.094,28.973,.151,.129,.163,0,0,0,6,4);
      if(k%2===0)plaque(b,0xffda8d,x,y+.111,28.89,.064,.033);
    }
  }
  glow.halo(11.443,1.571,28.69,1.921,1.46,0xffb455,.259);
  signs.label('茶　飲',132,66,'#ead5b2','#612721',.682)(8.354,1.311,26.842,.386,.194,Math.PI);
}

function furniture(b,rand) {
  for(const [x,z,width] of [[8.36,27.688,.348],[11.772,27.971,.415],[13.876,27.717,.381],[15.382,28.311,.404]]) {
    b.cylinder(0xa66942,x,.892,z,width,.062,12);
    b.cylinder(0x774433,x,.85,z,width-.014,.032,12);
    b.cylinder(0x402d29,x,.535,z,.041,.688,7);
    b.cylinder(0x564034,x,.225,z,.214,.051,10);
    b.oval(0xd59e67,x,.956,z,.117,.133,.128,0,0,0,7,4);
    spray(b,x,1.001,z,.176,rand,8);
    if(x<13) {
      b.cylinder(0xefe3c4,x+.168,.987,z-.121,.063,.136,8);
      b.cylinder(0xac7a45,x+.168,1.056,z-.121,.049,.007,8);
    } else {
      b.box(0x9f5037,x-.131,.939,z,.211,.027,.229,.34);
      b.box(0xd9b986,x-.126,.952,z,.184,.014,.23,.41);
    }
    for(const s of [-1,1]) {
      const dx=s*(width+.163), cx=x+dx,cz=z+.224*(rand()-.5);
      const yaw=(rand()-.5)*.782, c=Math.cos(yaw),sn=Math.sin(yaw);
      b.box(0x835139,cx,.62,cz,.341,.058,.382,yaw);
      const rail=[cx+s*.179*c,.926,cz-s*.179*sn];
      b.box(0x9c563c,...rail,.032,.116,.356,yaw);
      for(const i of [-1,1])for(const k of [-1,1]) {
        const ox=.141*i*c+.15*k*sn, oz=-.141*i*sn+.15*k*c;
        b.rod(0x4c3129,[cx+ox*1.16,.198,cz+oz*1.16],[cx+ox,.614,cz+oz],.017,4);
        if(i===s)b.rod(0x673c29,[cx+ox,.618,cz+oz],[rail[0]+.158*k*sn,.959,rail[2]+.158*k*c],.014,4);
      }
    }
  }
}

// Framed prints, a reading lamp and a wall rack occupy the cool end
// of the room. The pane catches a pale reflection from the bakery.
function readingCorner(b,glow) {
  for(const [z,w,h,col] of [[27.773,.748,.966,0xdeb583],[28.823,.652,.864,0xe2c699],[29.705,.781,1.001,0xf2d08d]]) {
    const x=16.261,y=1.842;
    b.box(0x593327,x,y,z,.071,h,w);
    b.box(0xc19463,x-.044,y,z,.016,h-.076,w-.067);
    b.box(col,x-.056,y,z,.017,h-.094,w-.091);
    for(let k=0;k<5;k++)b.box(0x955439,x-.071,y-.307+.038*k,z+.035*k-.031,.014,.011,.397-.066*k);
    b.box(0xbb7043,x-.071,y+.204,z,.018,.291,w*.588);
    b.box(0x744233,x-.083,y+.242,z-.094,.016,.146,.032);
    b.box(0xf9e4b8,x-.083,y+.217,z+.066,.016,.063,.142);
  }
  for(let i=0;i<3;i++) {
    const z=27.859+i*.766;
    b.box(0x765542,15.998,2.812,z,.134,.137,.19);
    b.box(0xffdfb6,15.974,2.723,z,.129,.047,.139);
    glow.halo(15.977,2.609,z,1.404,1.079,0xffd4ad,.28);
  }
  b.box(0x694637,16.161,.486,28.454,.223,.617,2.413);
  b.box(0xb58053,16.119,.816,28.454,.296,.067,2.451);
  glow.halo(15.527,1.918,26.837,3.438,3.391,0xffd8bc,.259);
  glow.halo(13.569,2.383,26.76,2.216,2.17,0xf5dbce,.238);
}

function menu(b,glow,signs) {
  const x=9.281,y=2.067,z=26.747;
  b.box(0x5b4533,x,y+.479,z+.099,.657,.039,.215);
  for(const dx of [-.237,.237])b.box(0x786359,x+dx,2.742,z,.023,.19,.033);
  b.box(0x4b3029,x,y,z,.693,1.242,.099);
  b.box(0x292025,x,y,z-.044,.648,1.191,.063);
  b.box(0x7a5f44,x,y-.601,z-.044,.656,.039,.079);
  const card=signs.print(171,287,(c,w,h)=>{
    c.fillStyle='#fdf1d8';c.fillRect(0,0,w,h);
    c.fillStyle='#ac5e32';c.fillRect(0,0,w,67);
    c.fillStyle='#ffedc9';c.font='600 37px "Microsoft JhengHei",sans-serif';
    c.fillText('夜 讀 茶 點',16,47,w-32);
    c.fillStyle='#5a2e25';c.font='21px "Microsoft JhengHei",sans-serif';
    ['烏龍茶','桂圓紅茶','牛奶咖啡','檸檬塔','紅豆麵包'].forEach((s,i)=>{
      c.fillText(s,13,102+i*34,w-41);
      c.fillRect(17,113+i*34,w-33,1);
      c.fillStyle='#945332';c.fillRect(127,89+i*34,21,9);
    });
    c.fillStyle='#d1ae68';c.fillRect(0,h-16,w,16);
  });
  card(x,y,z-.095,.59,1.107,Math.PI);
  glow.halo(x,y+.054,z-.121,2.121,2.299,0xffe5df,.339);
  glow.halo(x,2.46,z-.109,1.133,.697,0xffecc7,.309);
}

function facade(b,signs,glow) {
  // Jointed bronze lintel, thick piers on a three-metre rhythm, and
  // frameless leaves with a pair of pull handles. A shallow awning breaks
  // the row of small warm lights along its lower edge.
  const bays=[4.197,5.753,6.779,7.709,9.006,10.348,11.966,13.585,14.934,16.142];
  bays.forEach((x,i)=>{
    const p=[0,3,5,7,9].includes(i), frame=p ? .211 : .053;
    b.box(p?0x3e2624:0x563327,x,1.584,26.956,frame,3.123,p ? .375 : .121);
    b.box(0x9b6842,x-frame*.341,1.603,p?26.758:26.889,.019,3.084,.033);
    if(p) {
      b.box(0x4c3228,x,3.113,26.798,.38,.216,.652);
      b.box(0x493433,x,.452,26.901,.268,.669,.459);
    }
    if(i===0)return;
    const l=bays[i-1],c=(x+l)/2,w=x-l-.049;
    b.box(0x5f3926,c,2.567,26.952,w,.041,.095);
    b.box(0xa86b3e,c,2.595,26.912,w,.008,.023);
    b.box(0x593835,c,.196,26.918,w,.132,.151);
    if(i>3) {
      b.box(0x563629,c,.817,26.959,w,.043,.091);
      b.box(0x835539,c,.829,26.905,w,.009,.016);
    }
    if(i>4) {
      b.box(0x976945,c,2.866,27.031,w-.029,.421,.138);
      b.box(0xc08b4e,c,2.654,26.961,w-.036,.023,.037);
    }
  });
  for(const x of [6.641,6.902]) {
    b.cylinder(0xc79f6e,x,1.296,26.786,.021,.782,7);
    for(const y of [.971,1.619])
      b.rod(0xaf8e69,[x,y,26.914],[x,y,26.771],.016,6);
  }
  b.box(0x9c5034,9.114,2.856,26.69,3.637,.101,.714);
  b.box(0xd37643,9.114,2.817,26.326,3.672,.056,.051);
  for(let i=0;i<7;i++) {
    const x=4.782+i*1.818;
    b.box(i%2?0x372629:0x3a2520,x,3.72,26.403,1.806,1.07,.107);
    b.box(0x4a322c,x,3.197,26.342,1.813,.043,.121);
    b.box(0x251b1b,x+.882,3.719,26.336,.024,1.074,.029);
  }
  b.box(0x74422a,10.249,3.139,26.431,12.672,.091,.157);
  b.box(0x382526,10.21,4.25,26.373,12.631,.067,.189);
  // A geometric "yèdú" (夜讀, evening reading) picked out in a row
  // of white tubes. Draw the letters directly so the weight survives
  // oblique viewing through the brushed entrance glass.
  const letters=signs.print(221,78,(c,w,h)=>{
    c.fillStyle='#302421';c.fillRect(0,0,w,h);
    c.strokeStyle='#faffff';
    c.lineCap='round';c.lineJoin='round';c.lineWidth=8.6;
    c.beginPath();
    c.moveTo(13,22);c.lineTo(28,54);c.moveTo(46,22);c.lineTo(26,62);
    c.quadraticCurveTo(23,69,14,69);
    c.moveTo(57,37);c.lineTo(94,37);
    c.bezierCurveTo(94,13,57,13,57,38);
    c.bezierCurveTo(57,55,77,61,90,49);
    c.moveTo(70,5);c.lineTo(79,10);
    c.moveTo(144,38);c.arc(126,38,18,0,Math.PI*2);
    c.moveTo(144,54);c.lineTo(144,7);
    c.moveTo(161,22);c.lineTo(161,39);
    c.bezierCurveTo(161,60,195,62,195,38);c.lineTo(195,22);
    c.moveTo(195,22);c.lineTo(195,55);
    c.moveTo(183,6);c.lineTo(174,11);
    c.stroke();
  });
  letters(6.186,3.763,26.307,2.452,.779,Math.PI);
  glow.halo(6.093,3.743,26.233,4.257,1.372,0xe9f2ff,.708);
  glow.halo(5.973,3.759,26.226,2.947,.876,0xf0f5ff,.383);
  glow.halo(5.559,3.763,26.217,.961,.673,0xe1f5ff,.247);
  glow.halo(5.298,3.822,26.149,1.432,1.573,0xc1e5ff,.178);
  const lights=[
    [4.528,.743],[5.129,.638],[5.763,.54],[6.358,.839],[6.946,.497],[7.437,.931],
    [8.913,.972],[9.757,1.209],[10.858,.811],[12.048,.799],
    [12.387,.629],[12.72,-.671]
  ];
  for(const [x,g] of lights) {
    const warm=g>0, bright=Math.abs(g),h=warm?2.993:2.999;
    const tint=warm?0xff751d:0xc3d1ff;
    b.cylinder(0x5a3627,x,h+.087,26.369,.086,.151,7);
    b.cylinder(0x854933,x,h+.021,26.361,.104,.034,8);
    b.oval(warm?neon:cold,x,h-.046,26.331,.185,.122,.187,0,0,0,8,4,0);
    glow.halo(x,h-.041,26.219,3.953,3.161,tint,.573*bright);
    glow.halo(x,h-.047,26.193,1.412,1.104,tint,1.537*bright);
    if(warm)glow.halo(x,h-.099,26.063,2.118,.493,0xffad2c,.299*bright);
  }
  glow.halo(8.731,2.872,26.187,10.159,2.985,0xff8837,.348);
  glow.halo(11.277,2.809,26.193,5.493,2.733,0xffb648,.259);
}

function pendant(b,glow,x,z,h,size) {
  b.cylinder(0x43382f,x,(3.037+h)*.5,z,.009,3.037-h,5);
  b.cylinder(0x47352e,x,h,z,size*.408,.133,7);
  b.cylinder(0x98603a,x,h-.058,z,size*.781,.076,8);
  b.cylinder(0xbc7b3b,x,h-.121,z,size,.043,10);
  b.oval(hot,x,h-.161,z,.139,.185,.144,0,0,0,7,4,0);
  glow.halo(x,h-.213,z-.074,1.934,1.461,0xffba71,.5);
}

export function teaRoom(b,glow,signs) {
  const rand=seedRandom(13689);
  b.box(0x47332f,10.245,3.713,26.925,12.69,1.136,1.069);
  b.box(0x57322c,10.232,1.61,31.162,12.617,3.221,.171);
  b.box(0x775143,10.2,.095,28.668,12.6,.19,4.98);
  b.box(0x9c6e52,10.2,3.044,28.648,12.635,.14,4.962);
  for(const x of [3.92,16.46])b.box(0x513836,x,1.604,28.67,.34,3.21,4.96);
  facade(b,signs,glow);
  planter(b,11.166,26.463,rand);
  planter(b,14.913,26.491,rand);
  planter(b,4.821,29.143,rand);
  bookshelf(b,rand);
  menu(b,glow,signs);
  readingCorner(b,glow);
  coffeeBar(b,glow,signs,rand);
  furniture(b,rand);
  festivalTree(b,glow,rand);
  for(const [x,z,h,s] of [[6.31,29.813,2.637,.182],[8.427,27.619,2.382,.18],[9.733,29.417,2.569,.212],
    [10.633,29.418,2.574,.216],[11.74,27.951,2.368,.225],[13.932,27.774,2.531,.192],[15.332,28.384,2.507,.166]]) {
    pendant(b,glow,x,z,h,s);
  }
  for(const x of [7.524,10.591,14.084]) {
    b.box(0x5d4735,x,2.943,30.016,2.427,.077,.097);
    b.box(0xeed49a,x,2.88,30.001,2.382,.054,.043);
    glow.halo(x,2.827,29.951,4.488,1.248,0xffbf66,.378);
  }
}