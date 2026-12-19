import * as T from 'three';
import { Batch, seedRandom } from './batch.js';
import { surfaceUniforms, surfaceShader, worldVertex } from './surfaces.js';
import { shopParade } from './parade.js';
import { oncoming, passingLight } from './headlights.js';

const brass=new T.Color(.962,.754,.473);
const fluorescent=new T.Color(.91,1.145,1.197);

function panel(b,c,x,y,z,w,h) {
  const l=x-w/2,r=x+w/2,d=y-h/2,u=y+h/2;
  b.quad(c,[l,d,z],[l,u,z],[r,u,z],[r,d,z]);
}

// Alternating bronze fins and a recessed, lit line of clerestory windows.
// A few lights are on behind blinds, two bays are completely dark.
function revealOffices(b,glow,rand) {
  const z=27.097, x0=-16.55, end=-6.55;
  b.box(0x392b2a,-11.55,7.04,33.09,10,6.14,11.97);
  for(let j=0;j<3;j++) {
    const lightBand=j===1;
    const h=lightBand?1.1:1.697, y=[5.134,6.91,9.163][j];
    b.box(0x422f2a,-11.547,y-.965,z-.047,10,.165,.164);
    for(let i=0;i<14;i++) {
      const x=x0+(end-x0)*(i+.5)/14;
      const on=(lightBand && ![1,4,8,9,11].includes(i)) || (j===2&&i===13);
      panel(b,0x15151a,x,y,z-.015,.574,h+.077);
      const col=on ? (i%4===0?0xc7bfad:0xe9d9b6) : (rand()>.57?0x262022:0x1b191a);
      panel(b,col,x,y,z-.029,.413,h*.88);
      if(on) {
        panel(b,0x887f71,x,y+.268,z-.045,.465,.045);
        panel(b,0x6e6157,x+.096,y,z-.044,.026,h);
        for(let k=0;k<6;k++) {
          const shade=rand()<.4?0x6f6657:0xa1927e;
          panel(b,shade,x,y+h*.441-k*.074,z-.051,.446,.016);
        }
        if(i%3===0)b.box(0x766451,x-.041,y-.397,z-.065,.319,.254,.032);
        glow.halo(x,y+.173,z-.247,.985,.974,0xffe7a4,.26);
      }
    }
  }
  for(let i=0;i<=14;i++) {
    const x=x0+i*(end-x0)/14;
    b.box(0x4d332c,x,7.016,z-.125,.129,6.143,.309);
    b.box(0x241d21,x+.063,7.016,z-.127,.033,6.123,.329);
    b.box(0x382828,x-.031,7.016,z-.277,.023,6.14,.051);
  }
  // Close the narrow flank seen past the utility lane.
  b.box(0x382c2e,-6.63,6.513,36.42,.226,5.023,18.63);
  for(let j=0;j<18;j++) {
    const z=27.5+j*1.012;
    b.box(0x5f473c,-6.475,3.689,z,.058,.732,.107);
    b.box(0x2e2627,-6.531,6.503,z,.169,5.171,.114);
    b.box(0x1e1b21,-6.509,5.646,z+.433,.037,2.874,.672);
    if(j===1||j===8||j===15) {
      b.box(j===8?0xa97a52:0x766452,-6.497,7.008,z+.343,.035,.554,.281);
      b.box(0x674f46,-6.456,7.024,z+.343,.046,.038,.284);
    }
  }
}

// Narrow window bays over the warm shop. Backlit curtain folds, several
// sliding sections, a low awning and a few patched air conditioners soften
// the grid without lighting up the entire building.
function darkApartments(b,rand) {
  const z=26.791;
  b.box(0x36242a,10.21,7.097,z+6.02,12.729,5.947,12.04);
  for(let j=0;j<3;j++) {
    for(let i=0;i<6;i++) {
      const x=4.875+i*2.086+[0,0,.171,.413,.321,.18][i],y=4.885+j*2.112;
      const bright=i===3&&j===0;
      const on=(i===3&&j<2) || (i===4&&j===1);
      b.box(0x422e29,4.875+i*2.086,y+.938,z-.063,2.083,.085,.197);
      b.box(0x352629,x+.939,y,z-.084,.101,1.995,.206);
      panel(b,0x1a1b21,x,y,z-.034,1.789,.869);
      const col=on?(i===3?0xc29769:0x7d5e49):0x211d20;
      panel(b,col,x,y,z-.058,1.703,.768);
      panel(b,on?0xbc9058:0x302528,x+.247,y,z-.075,.041,.776);
      const alt=seedRandom((j+1)*6740+3177*i);
      if(on) {
        for(let k=0;k<7;k++) {
          const w=.186+rand()*.068;
          const h=.636+.127*alt();
          const tone=rand()>.35?(bright?0xad865f:0x8f6144):(bright?0xbd925f:0xae8258);
          panel(b,tone,x-.739+k*.241,y+.5*(.765-h),z-.089,w,h);
          panel(b,bright?0x996942:0x76513b,x-.701+k*.241,y+.5*(.765-h),z-.103,w*.113,h);
        }
        panel(b,bright?0x93684b:0x44322d,x-.401,y-.261,z-.138,.69,bright?.118:.224);
        panel(b,bright?0x956341:0x473732,x+.528,y-.277,z-.141,.266,bright?.097:.163);
        for(let k=0;k<3;k++)panel(b,bright?0x946747:0x70533f,x,y+.309-.061*k,z-.106,1.711,.023);
      } else if(alt()>.49) {
        panel(b,0x2e292b,x-.446,y,z-.106,.629,.71);
        panel(b,0x30282b,x-.12,y,z-.112,.037,.76);
      }
      b.box(0x392d2b,x,y-.444,z-.146,1.836,.075,.279);
      if(i%3===1&&!on) {
        const xx=x+.33+(alt()-.5)*.34;
        const yy=y-.03+alt()*.113;
        condenser(b,xx,yy,z-.112,.845+.262*alt());
      }
      if((i+j)%3===0||j===2&&i===1) {
        const col=i===3?0x5e4c3f:0x54453b;
        b.box(col,x,y+.613,z-.347,1.862,.069,.654,0,-.174);
        b.box(0x332626,x,y+.526,z-.669,1.861,.132,.043);
        for(const d of [-.768,.768])
          b.rod(0x4f3b37,[x+d,y+.432,z-.627],[x+d,y+.104,z-.057],.014,4);
      }
      if((i+j)%4===1 || j===1&&i===3) {
        b.box(0x4c3e38,x,y-.422,z-.326,1.812,.071,.613);
        b.box(0x483b34,x,y-.077,z-.63,1.804,.034,.047);
        for(let k=-6;k<=6;k++)b.box(0x473933,x+k*.139,y-.247,z-.629,.018,.341,.021);
        railGarden(b,x+.271,y-.389,z-.462,alt,.633);
      }
    }
  }
  for(const x of [5.853,10.377,16.487]) {
    b.cylinder(0x4d4039,x,7.117,z-.193,.044,5.817,6);
    b.cylinder(0x685044,x+.091,7.117,z-.186,.024,5.822,5);
    for(const y of [4.412,6.542,8.654]) b.cylinder(0x342828,x,y,z-.193,.063,.148,6);
  }
}

function condenser(b,x,y,z,s) {
  b.box(0x5d5752,x,y,z-.178*s,.741*s,.451*s,.36*s);
  b.box(0x473f39,x,y-.256*s,z-.211*s,.788*s,.053*s,.423*s);
  b.cylinder(0x25242a,x+.114*s,y,z-.371*s,.158*s,.041*s,10,Math.PI*.5);
  panel(b,0x5e5651,x+.109*s,y,z-.406*s,.067*s,.065*s);
  for(let k=-2;k<=2;k++)panel(b,0x4c4340,x+.111*s,y+.054*k*s,z-.405*s,.326*s,.011*s);
  panel(b,0x393439,x-.118*s,y,z-.369*s,.012*s,.402*s);
  panel(b,0x694336,x-.246*s,y+.113*s,z-.37*s,.117*s,.038*s);
  b.rod(0x716258,[x-.373*s,y+.039*s,z-.153*s],[x-.462*s,y-.359*s,z-.193*s],.021*s,5);
  b.rod(0x635347,[x-.462*s,y-.359*s,z-.193*s],[x-.533*s,y-.408*s,z-.063*s],.018*s,5);
}

function railGarden(b,x,y,z,rng,scale=1) {
  for(let i=-1;i<=1;i++) {
    const xx=x+i*.247*scale;
    const pot=scale*(.166+rng()*.122);
    b.cylinder(i===1?0x665047:0x744734,xx,y+pot*.5,z,.112*scale,pot,6);
    b.cylinder(0x966046,xx,y+pot,z,.118*scale,.046*scale,6);
    const h=scale*(.287+rng()*.341);
    b.rod(0x483c28,[xx,y+pot,z],[xx+.032,y+pot+h,z+.032],.011,4);
    for(let k=0;k<8;k++) {
      const a=k*2.4,c=Math.cos(a),s=Math.sin(a);
      const span=(.104+.108*rng())*scale;
      const yy=y+pot+.842*h*k/8;
      const y2=yy+scale*(.037+.23*rng());
      const col=[0x373d27,0x4b4f32,0x5e613c,0x545832][k%4];
      b.quad(col,[xx,yy,z],[xx+.61*c*span+s*.061,yy+.092,z+.61*s*span-c*.061],
        [xx+c*span,y2,z+s*span],[xx+.437*c*span-s*.073,yy+.061,z+.437*s*span+c*.073]);
    }
  }
}

function washing(b,x,y,z,rand) {
  b.rod(0x514d47,[x-.691,y+.389,z],[x+.681,y+.401,z],.009,4);
  for(let i=-1;i<=1;i++) {
    const xx=x+i*.389+(rand()-.5)*.052;
    const col=[0x574544,0x716961,0x494e51][i+1];
    const dy=.419+.296*rand();
    b.quad(col,[xx-.166,y+.393,z],[xx+.157,y+.393,z],
      [xx+.154,y+.391-dy,z-.047],[xx-.176,y+.418-dy,z-.047]);
    b.box(0x393433,xx+.059,y+.394,z-.008,.026,.037,.029);
    b.box(0x393433,xx-.081,y+.394,z-.008,.019,.036,.029);
    panel(b,0x383339,xx,y+.433-dy,z-.061,.312,.023);
  }
}

// A recessed clerestory at the end of the lane. The twin cool panes
// around x 1.1 carry the eye through the gap behind the gate. On the
// adjacent bays an external cage supports the washing and a condenser.
function loadingClerestory(b,glow,z) {
  const tube=new T.Color(.329,.512,.621);
  const old=new T.Color(.493,.267,.084);
  b.box(0x574e46,-1.264,5.18,z-.101,8.314,2.512,.201);
  b.box(0x78655a,-1.264,5.996,z-.297,8.314,.197,.697);
  b.box(0x685d50,-1.264,5.864,z-.641,8.314,.073,.046);
  b.box(0x343033,-1.264,5.804,z-.317,8.314,.049,.322);
  b.box(0x594d47,-1.264,4.487,z-.273,8.314,.144,.241);
  b.box(0x635a54,-1.264,3.677,z-.379,8.314,.128,.432);
  for(let j=0;j<=17;j++)
    b.box(0x49443e,2.726-j*.461,6.332,z-.473,.047,.556,.058);
  b.box(0x91826e,-1.264,6.587,z-.473,8.314,.041,.056);
  for(let i=0;i<10;i++) {
    const x=1.479-.854*i;
    const on=i<2;
    panel(b,0x191923,x,5.122,z-.207,.786,1.204);
    panel(b,on?tube:0x29282c,x,5.117,z-.221,.582,.882);
    b.box(0x4f4741,x+.363,5.12,z-.234,.053,1.199,.129);
    panel(b,0x635f53,x,5.338,z-.283,.715,.058);
    panel(b,0x62584e,x-.101,5.129,z-.292,.036,1.094);
    b.box(0x93866e,x,4.561,z-.248,.82,.074,.181);
    if(on) {
      panel(b,i===0?0x566565:0x685d4f,x+.211,5.016,z-.319,.159,.861);
      panel(b,i===0?0x526167:0x5e6e67,x,4.753,z-.329,.733,.166);
      for(let k=0;k<4;k++)panel(b,0xa1a6a4,x,5.552-k*.037,z-.292,.693,.019);
      glow.halo(x,5.157,z-.693,1.091,1.794,0x9fd7ff,.327);
    }
    if(i===5||i===8||i===9) {
      panel(b,0x473c35,x,5.122,z-.253,.617,.949);
      for(let k=0;k<12;k++)panel(b,0x706056,x,5.561-.076*k,z-.268,.56,.029);
    }
  }
  const rng=seedRandom(3962);
  for(let j=0;j<3;j++){
    const x=-.566-1.53*j;
    b.box(0x4b4642,x,4.088,z-.526,1.536,.133,.759);
    b.box(0x474640,x,4.663,z-.893,1.539,.039,.037);
    b.box(0x59534b,x,5.609,z-.893,1.554,.038,.041);
    b.box(0x363338,x+.731,4.919,z-.893,.067,1.492,.078);
    b.rod(0x7c7465,[x-.689,4.126,z-.876],[x-.688,5.597,z-.311],.024,6);
    for(let k=-3;k<=3;k++)b.box(0x463f3e,x+k*.18,4.377,z-.886,.029,.531,.036);
    if(j===1) {
      washing(b,x,5.114,z-.811,rng);
      railGarden(b,x+.355,4.171,z-.579,rng,.647);
    }
    else condenser(b,x-.15,4.487,z-.341,.967);
  }
  // Small lamps under the landing are warmer than the windows above.
  for(let j=0;j<8;j++){
    const x=1.87-j*.81;
    const active=j===3||j===5;
    panel(b,0x282426,x,3.236,z-.232,.824,.812);
    panel(b,active?old:0x3d3630,x,3.24,z-.243,.727,.689);
    panel(b,0x46372f,x+.093,3.24,z-.272,.046,.699);
    for(let k=0;k<5;k++)panel(b,0x785643,x,3.541-.063*k,z-.29,.731,.027);
    if(active)glow.halo(x,3.047,z-.632,2.746,2.93,0xffb054,.487);
  }
  glow.halo(-1.377,3.074,z-1.261,4.914,3.27,0xff9b43,.371);
  glow.halo(-1.819,3.178,z-1.256,2.927,2.264,0xffaf61,.313);
  glow.halo(-.181,7.199,z-1.277,2.131,1.467,0xd3e7ff,.386);
  glow.halo(-.877,7.086,z-1.276,1.186,1.528,0xffbd50,.328);
  b.box(0x27272b,-.527,7.126,z-1.091,1.615,.466,.22);
  panel(b,new T.Color(.794,.986,1.142),-.173,7.139,z-1.216,.689,.277);
  panel(b,new T.Color(1.12,.632,.212),-.913,7.097,z-1.216,.498,.237);
  for(let j=0;j<7;j++)panel(b,0x535052,-1.238+j*.201,7.117,z-1.227,.041,.287);
  for(const x of [-.122,-1.084])
    b.rod(0x453f39,[x,7.294,z-.194],[x,7.288,z-1.031],.025,5);
}

function serviceWindows(b,glow,rand) {
  // A stepped rear building with balconies above the loading court.
  const z=37.617;
  const rng=seedRandom(7117);
  b.box(0x262427,-1.263,7.833,z+4.639,8.342,15.67,9.277);
  b.rod(0x5e5f5b,[-2.43,2.43,37.42],[-2.43,2.43,36.263],.036,6);
  b.box(0x514a39,-2.43,2.447,36.229,.314,.118,.381);
  b.oval(brass,-2.43,2.364,36.212,.154,.099,.167,0,0,0,7,4,0);
  glow.halo(-2.43,2.318,36.142,.993,1.229,0xfff1c4,.936);
  glow.halo(-2.43,2.317,36.141,3.619,4.172,0xffcf75,.387);
  glow.halo(-5.316,2.171,33.34,3.237,2.844,0xb2ebff,.237);
  for(let j=0;j<5;j++) {
    const y=1.736+2.974*j;
    if(j===1){loadingClerestory(b,glow,z);continue;}
    b.box(0x514d45,-1.255,y-.976,z-.487,8.292,.217,.984);
    for(let k=0;k<5;k++) {
      const x=-4.486+1.637*k;
      const lit=j===0||j>=3&&rand()>.57;
      const tint=j===0?(k%2?0x936133:0x64432e):rand()>.5?0x879b9c:0x736f5f;
      panel(b,0x151b1e,x,y,z-.021,1.415,1.785);
      panel(b,lit?tint:0x26252b,x,y,z-.047,1.352,1.676);
      b.box(0x514843,x,y,z-.218,.081,1.801,.091);
      b.box(0x423c35,x+.783,y,z-.217,.092,2.58,.442);
      panel(b,0x4a4139,x,y+.508,z-.107,1.37,.071);
      const angle=rand()*.307;
      if(lit) {
        panel(b,j===0?0xa46d44:0x624f40,x-.366,y-.218,z-.126,.621,1.149);
        for(let i=0;i<5;i++)panel(b,0x6e746f,x,y+.598-i*.087,z-.133,1.368,.014);
        glow.halo(x,y-.174,z-.797,1.568,1.921,j===0?0xffb448:0x8abaff,.194);
      }
      const warm=j===0||j===2;
      if(lit) {
        const blind=rng()>.519;
        const col=warm?0x6f4730:0x565c59;
        if(blind) {
          const n=3+Math.floor(rng()*9);
          for(let i=0;i<n;i++) {
            panel(b,col,x,y+.401-i*.103,z-.153,1.348,.071);
            panel(b,warm?0xa37143:0x818682,x,y+.441-i*.103,z-.157,1.342,.019);
          }
        } else {
          const off=(rng()-.5)*.36;
          panel(b,col,x+.293+off,y-.184,z-.159,.391,1.222);
          panel(b,0x483f39,x+.157+off,y-.184,z-.169,.029,1.222);
        }
        panel(b,0x403630,x+.271,y-.584,z-.153,.733,.427);
        panel(b,0x65513f,x-.316,y-.691,z-.151,.573,.234);
      }
      const deck=y-.863;
      if(j<3&&angle<.174)condenser(b,x+.188,deck+.267,z-.252,.889);
      if(j>0&&(j+k)%3===2)washing(b,x,y,z-.733,rng);
      if(j>0&&(k+j)%3===0)railGarden(b,x-.206,deck,z-.79,rng,.94);
      if(j===0&&k===1)railGarden(b,x+.277,deck,z-.78,rng,1.16);
      if(k===1||k===2) {
        b.rod(0x4d4a46,[x-.606,deck,z-.759],[x-.606,y+1.919,z-.639],.019,5);
        b.rod(0x483f37,[x+.741,y-.077,z-.641],[x-.606,y-.077,z-.741],.014,4);
      }
    }
    b.box(0x504641,-1.224,y-.121,z-.969,8.334,.052,.079);
    for(let j=0;j<31;j++)
      b.box(0x3c3935,-5.298+j*.268,y-.54,z-.973,.03,.816,.042);
  }
}

function bins(b,signs) {
  // Two wheeled refuse containers on the side lane and a smaller parcel
  // cart, all visible through gaps in the passing traffic.
  for(const [x,z,w,d,col] of [[-5.348,27.989,.901,1.936,0x293d48],[-5.116,36.207,.792,1.813,0x3d504c],[-2.088,28.449,1.231,.996,0x223332]]) {
    const base=b.p.length;
    for(const dir of [-1,1])for(const side of [-1,1]) {
      const xx=x+dir*w*.396,zz=z+side*d*.436;
      b.cylinder(0x14161c,xx,.127,zz,.11,.062,8,0,Math.PI/2);
      b.box(0x565253,xx,.218,zz,.06,.193,.065);
    }
    b.box(col,x,.789,z,w,.984,d);
    b.box(0x1c2629,x,.277,z,w+.023,.117,d+.028);
    b.box(0x283333,x,1.31,z,w+.12,.087,d+.097);
    b.box(0x61747c,x,1.374,z,w+.105,.047,d+.074);
    for(let i=0;i<5;++i)b.box(0x293437,x+w*.5,.773,z+d*(i-2)*.183,.058,.952,.045);
    b.box(0x181e22,x,.988,z-d*.503,w*.739,.147,.044);
    b.box(0x47504e,x,.969,z-d*.514,w*.457,.076,.063);
    if(z<28) {
      for(let i=base+1;i<b.p.length;i+=3)b.p[i]=b.p[i]*1.083+.131;
      b.box(0x34464f,x,1.668,z-.35,w+.032,.034,.169);
      b.rod(0x706963,[x-.337,1.68,z-.31],[x-.33,1.798,z+.046],.016,6);
      b.rod(0x706963,[x+.337,1.68,z-.31],[x+.33,1.798,z+.046],.016,6);
      b.rod(0x817e75,[x-.33,1.798,z+.046],[x+.33,1.798,z+.046],.016,6);
      b.box(0x758486,x,1.813,z+.049,.268,.047,.114);
      for(const s of [-1,1])b.box(0x161f29,x+s*.394,.753,z-d*.508,.039,.837,.051);
    }
  }
  signs.label('資源回收',192,66,'#425f67','#d2ccae',.59)(-5.116,.652,35.24,.647,.234,Math.PI);
}

// A raised delivery bay and a bank of louvred utility cabinets beside it.
// Two short railings and step nosings catch the blue light above the gate.
function serviceGate(b,glow,signs) {
  b.box(0x4c4641,2.044,.453,29.064,3.534,.632,3.163);
  for(let j=0;j<4;j++){
    const y=.218+j*.151,z=26.351+j*.318;
    b.box(0x797f7e,2.036,y,z,3.457,.154,.333);
    b.box(0xb3c3c7,2.032,y+.068,z-.164,3.46,.035,.052);
  }
  for (const x of [.476,2.413,3.579]) {
    b.cylinder(0x73949b,x,1.295,27.132,.036,1.442,7);
    b.cylinder(0x86979a,x,1.612,28.311,.035,1.665,7);
    b.rod(0x839698,[x,2.021,27.132],[x,2.437,28.311],.036,7);
  }
  b.box(0x68797c,1.432,1.341,27.112,1.948,.118,.121);
  b.box(0x9aacae,1.432,2.031,27.111,1.964,.067,.084);
  b.box(0x344246,1.419,1.711,27.143,1.897,.648,.031);
  b.box(0x535357,1.419,1.439,27.135,1.911,.038,.081);
  for(let j=0;j<10;j++)b.box(0x8da8ae,.616+j*.185,1.69,27.068,.037,.632,.068);
  b.box(0x324342,2.671,1.562,29.636,2.135,1.578,.189);
  b.box(0x4f5d56,2.667,2.343,29.417,2.159,.093,.562);
  b.box(0x283234,1.404,1.489,29.461,.426,1.414,.526);
  b.box(0x22272b,1.329,2.474,29.733,.298,.449,.043);
  panel(b,0x889ea1,1.328,2.554,29.698,.12,.227);
  signs.label('禁止停車',186,64,'#b7a340','#553627',.61)(1.363,1.752,27.009,.905,.265,Math.PI);
  glow.halo(1.431,1.786,26.952,3.967,3.851,0x8de1ff,.252);
  b.box(0x353939,2.301,1.624,29.202,1.935,1.731,.176);
  b.box(0x191d23,2.279,1.135,29.098,1.721,.621,.038);
  b.box(0x514f46,2.274,2.428,29.071,1.883,.094,.433);
  for(let j=0;j<5;j++){
    const x=1.631+.338*j;
    panel(b,0x141b24,x,1.834,29.103,.299,.776);
    panel(b,j===0?0x697776:0x394444,x,1.861,29.086,.28,.663);
    panel(b,0x65635c,x,2.017,29.063,.298,.029);
    panel(b,0x35626c,x+.034,1.694,29.055,.016,.521);
  }
  b.box(0x4c4943,3.447,1.904,29.115,.328,.536,.117);
  b.cylinder(0xb1372e,3.457,2.007,29.037,.087,.051,12,Math.PI/2);
  b.box(0x6f734f,3.391,1.763,29.037,.114,.041,.038);

  b.box(0x393a38,-1.242,.239,26.977,3.42,.262,1.673);
  const cabinets=[
    [-.028,2.718,.913,0x222326],
    [-1.059,2.285,1.071,0x202323],
    [-2.209,2.285,1.152,0x262729]
  ];
  for(const [x,h,w,col] of cabinets) {
    const y=(h+.346)*.5;
    b.box(col,x,y,26.985,w,h-.346,1.344);
    b.box(0x181a1e,x,h-.091,26.978,w+.058,.081,1.526);
    b.box(0x4b5353,x,h-.028,26.978,w+.072,.047,1.537);
    b.box(0x282a2c,x,.412,26.955,w+.029,.069,1.496);
    panel(b,0x11141a,x,y,26.296,w-.074,h-.632);
    panel(b,col,x,y,26.279,w-.105,h-.679);
    for(const s of [-1,1]) {
      for(let i=0;i<5;i++) {
        const edge=s===-1 ? .723 : h-.61;
        panel(b,i%2===0?0x17191a:0x32383a,x,edge+i*.042,26.268,w*.772,.032);
      }
      b.box(0x3c4441,x-w*.421,y+.346*s,26.265,.046,.13,.053);
    }
    panel(b,0x4e4a3c,x-.018,h-.612,26.254,.205,.069);
    b.box(0x151618,x+w*.372,y,26.251,.043,.308,.057);
    b.box(0x4e504c,x+w*.375,y+.021,26.216,.023,.158,.047);
  }
  b.box(0x7186a1,-1.663,2.315,26.269,2.283,.036,.176);
  b.box(0x394452,-1.663,2.379,26.643,2.317,.037,.826);
  for(const x of [-.575,-1.626,-2.695]) {
    b.box(0x212830,x,2.311,26.692,.054,.134,.69);
    b.box(0x32343a,x,2.414,26.704,.039,.034,.59);
  }
  glow.halo(-1.311,2.319,26.11,3.416,.572,0x8b96e5,.494);
  b.box(0x373630,-1.98,2.706,30.173,.096,2.617,.104);
  b.box(0x464746,-2.374,3.106,30.173,.838,.065,.122);
  b.box(0xceb97d,-2.791,3.063,30.164,.144,.083,.213);
  glow.halo(-2.79,3.034,30.056,1.694,2.24,0xfdffe1,.657);
  glow.halo(-2.79,3.056,30.068,.747,.769,0xfffbe2,1.186);

  // The dark return wall hides the end of the loading alley.
  b.box(0x222123,-3.867,5.968,36.108,1.531,6.811,1.646);
  b.box(0x3f3934,-3.864,2.598,36.112,1.704,.126,1.891);
  for (const x of [-4.517,-3.338]) {
    b.box(0x373131,x,1.312,35.728,.116,2.624,.144);
    b.cylinder(0x393533,x,4.691,35.287,.061,8.866,8);
    for(const y of [2.494,5.779,8.617])b.cylinder(0x4e463b,x,y,35.287,.079,.149,8);
  }
}

// Folding roll cage and parcel cart in the side passage.
function rollCage(b,glow) {
  const x=-3.61,z=32.249;
  b.box(0x353633,x,.331,z,1.09,.117,1.332);
  for(const dx of [-.467,.467])for(const dz of [-.566,.566]) {
    b.cylinder(0x242223,x+dx,.236,z+dz,.096,.074,8,0,Math.PI/2);
    b.box(0x716f66,x+dx,.287,z+dz,.097,.163,.048);
    b.box(0x898172,x+dx,1.283,z+dz,.045,1.861,.048);
  }
  for(let i=0;i<12;i++) {
    const y=.446+i*.156;
    for(const s of [-1,1])b.box(0x52534d,x+s*.473,y,z,.031,.028,1.141);
    b.box(0x484e50,x,y,z-.572,.957,.036,.038);
  }
  b.box(0x28232a,x+.053,.668,z,.76,.614,1.041);
  b.box(0x59493b,x-.086,1.24,z,.662,.514,.713);
  panel(b,0x867855,x-.098,1.239,z-.361,.063,.517);
  b.box(0x44443e,x+.073,1.662,z,.745,.328,.911);
  b.box(0x3a4140,x+.073,1.842,z,.817,.083,.984);
  b.box(0x6d6b55,x+.462,1.532,z-.554,.341,.206,.066);
  // Utility pipework and a shielded lamp on the service hatch.
  for(let i=0;i<3;i++) {
    const xx=-4.411+.132*i;
    b.cylinder(0x8c8676,xx,3.572,35.157,.045,1.832,6);
    b.rod(0x73695c,[xx,4.468,35.157],[xx,4.588,35.376],.044,6);
  }
  for(const yy of [2.819,4.156])b.box(0x655f4b,-4.262,yy,35.106,.427,.063,.061);
  b.box(0x443936,-4.078,3.553,34.994,.284,.13,.73);
  b.box(0xf1d491,-4.093,3.441,34.734,.22,.117,.123);
  glow.halo(-4.1,3.402,34.517,1.855,2.29,0xffdd96,.641);
  glow.halo(-4.105,3.416,34.476,.815,.842,0xfff1bb,.907);
}

function utilityCourt(b,glow,signs) {
  // Shadowed service court between the two shops, lit from a small
  // bracket under the entrance canopy.
  b.box(0x262a31,1.756,1.332,33.162,4.38,2.664,5.731);
  b.box(0x343335,1.758,3.218,31.451,4.552,1.004,2.293);
  serviceGate(b,glow,signs);
  rollCage(b,glow);
  b.box(0x424847,2.167,1.63,28.73,.093,3.26,.095);
  b.box(0x474b47,1.911,3.32,28.489,.577,.059,.37);
  b.oval(fluorescent,1.926,3.217,28.198,.212,.213,.291,0,0,0,8,4,0);
  b.box(0x5f605f,1.908,2.015,28.396,.067,2.493,.099);
  for(let j=0;j<6;j++)b.cylinder(0x454544,-.346+j*.729,1.489,30.254,.037,2.978,6);
  b.rod(0x3b3531,[1.933,3.258,28.469],[1.967,3.272,30.23],.027,6);
  b.box(0x463f3b,1.991,3.23,30.071,.123,.371,.141);
  b.box(0x2d2829,1.888,3.351,28.472,.672,.061,.442);
  b.box(0x716d66,-3.527,.001,31.407,2.737,.019,.21);
  for(let k=0;k<22;k++)b.box(0x343637,-4.816+k*.121,.013,31.41,.073,.011,.146);
  glow.halo(1.926,3.219,28.223,2.65,3.242,0xafdeff,1.056);
  glow.halo(1.926,3.219,28.212,10.398,14.13,0x86b2d1,.601);
  glow.halo(1.926,3.219,28.047,1.113,1.173,0xf3fbff,2.134);
  b.box(0x35363a,2.618,3.223,29.251,.289,.129,.336);
  b.oval(fluorescent,2.613,3.157,29.223,.129,.144,.137,0,0,0,9,4,0);
  b.rod(0x393431,[2.582,3.264,29.283],[2.189,3.276,29.415],.035,6);
  glow.halo(2.613,3.123,29.052,1.753,1.555,0xc6efff,1.343);
  glow.halo(2.613,3.117,29.063,4.091,6.022,0x9bc0eb,.416);
  glow.halo(1.958,3.137,28.17,5.729,7.791,0xc3f6ff,.35);
  glow.haze(1.888,3.195,28.45,25.27,24.51,0x8bd2ff,.617);
  glow.haze(1.874,3.237,28.45,9.74,8.25,0x83c5ff,.256);
  glow.haze(1.893,3.217,28.45,.873,.969,0xe1faff,1.338);
  glow.haze(1.891,3.232,28.45,11.51,2.39,0xbfefff,.18);
  glow.haze(2.613,3.133,29.15,3.527,4.841,0xd0f4ff,.473);
  glow.haze(7.674,2.814,26.63,27.38,24.95,0xffc6a1,.382);
  glow.haze(-7.216,2.918,26.6,14.96,18.84,0xffdfac,.143);
  b.rod(0x807572,[2.163,3.254,28.45],[1.881,3.265,28.45],.037,5);
  b.box(0x555755,1.064,2.664,28.937,.737,.931,.424);
  b.box(0x313538,1.063,2.682,28.706,.694,.814,.041);
  b.box(0x303338,.921,1.512,28.872,.125,1.481,.146);
  panel(b,0x5a5c58,1.054,2.537,28.675,.538,.027);
  panel(b,0x656965,1.055,2.414,28.678,.481,.126);
  b.box(0x6a6862,.781,2.737,28.653,.064,.147,.047);
  b.box(0x587a76,1.019,2.955,28.661,.224,.067,.043);
  for(let j=0;j<4;j++)panel(b,0x242529,.952,2.681+j*.041,28.659,.244,.018);
  b.rod(0x48464a,[2.613,3.237,29.354],[2.713,3.27,30.346],.031,6);
  // A white access ramp with a handrail, and secondary cabinets.
  const rise=.46;
  const length=4.73,z0=30.54;
  const run=Math.sqrt(length*length+rise*rise);
  const angle=Math.atan2(rise,length);
  b.box(0x697575,-6.176,.235,z0+length*.5,.987,.204,run,0,angle);
  // Sloped cheeks close the underside of the ramp to ground level.
  for(const x of [-6.661,-5.69]) {
    b.quad(0x56595b,[x,.001,z0],[x,.546,z0],[x,.089,z0+length],[x,.001,z0+length]);
    b.rod(0x7b8585,[x,.567,z0],[x,.107,z0+length],.035,5);
  }
  b.box(0x84898a,-6.178,.322,z0-.664,.983,.498,1.404);
  b.box(0x6f716d,-6.169,.282,29.396,1.016,.399,1.046);
  b.box(0x637573,-6.187,.174,28.501,1.038,.288,.756);
  b.box(0x758184,-5.435,.126,28.172,1.652,.086,2.917);
  b.box(0x797c78,-5.561,.137,26.794,1.783,.084,.149);
  b.box(0xbfc1b1,-5.557,.171,26.712,1.777,.029,.041);
  // Flush side hatch and service sign at the top landing.
  b.box(0x684f46,-6.46,1.615,29.941,.148,2.16,1.137);
  b.box(0x6c7375,-6.381,1.634,29.944,.044,2.043,1.039);
  b.box(0x4e4d4a,-6.342,1.315,30.321,.044,.268,.069);
  b.box(0x9fa7a5,-6.331,2.148,29.954,.051,.409,.713);
  for(const s of [-1,1]) {
    const x=-6.178+s*.449;
    const top=z=>1.394-Math.max(0,z-z0)*rise/length;
    for(const z of [29.601,30.54,31.813,33.061,34.073,35.27])
      b.cylinder(0x98abad,x,top(z)-.433,z,.019,.866,7);
    b.rod(0xcbdcdf,[x,top(z0),z0],[x,top(35.27),35.27],.026,7);
    b.rod(0xbfcdcf,[x,top(z0),29.303],[x,top(z0),z0],.024,7);
  }
  b.box(0x435350,-2.149,.751,30.176,.859,1.493,.446);
  b.box(0x243235,-2.149,.753,29.934,.764,1.347,.039);
  b.box(0x727476,-2.149,1.518,30.176,.923,.062,.531);
  b.box(0x6c6162,-2.451,.871,29.906,.026,.171,.061);
}

function glass(parent,buildings,glow,signs,lights) {
  const b=new Batch(true);
  shopParade(buildings,b,glow,signs);
  b.quad(0xfadcc3,[4.192,.212,26.942],[4.192,2.967,26.942],
    [15.892,2.967,26.942],[15.892,.212,26.942]);
  b.quad(0x98b7d6,[-10.326,.639,27.037],[-10.326,3.126,27.037],
    [-6.612,3.126,27.037],[-6.612,.639,27.037]);
  b.quad(0x98b7d6,[-6.613,.619,27.093],[-6.613,3.121,27.093],
    [-6.613,3.121,31.116],[-6.613,.619,31.116]);
  b.quad(0xa4b6d3,[-14.597,.249,26.998],[-14.597,2.879,26.998],
    [-10.674,2.879,26.998],[-10.674,.249,26.998]);
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false,
    uniforms:{...surfaceUniforms(),beamAt:lights.uniform},vertexShader:worldVertex,
    fragmentShader:`
      ${surfaceShader}
      ${passingLight}
      varying vec3 layer;
      void main(){
        vec3 p=world;
        vec3 v=normalize(cameraPosition-p);
        vec4 smudge=texture2D(grain,p.xy*vec2(.056,.023))-.5;
        vec4 wipe=texture2D(grain,p.xy*vec2(.201,.043))-.5;
        vec3 n=normalize(norm+.008*smudge.rbg+.0034*wipe.rbg);
        vec3 r=reflect(-v,n);
        float dz=max(.031,abs(r.z));
        vec2 hit=p.xy+r.xy*abs((p.z-9.42)/dz);
        float slat=abs(fract(hit.x*.201)-.5);
        float bars=smoothstep(.04,.073,slat);
        float strength=texture2D(grain,hit*vec2(.003,.012)).b;
        float signs=1.-smoothstep(.09,.37,abs(hit.y-2.33));
        float ceiling=1.-smoothstep(.014,.339,abs(hit.y-3.172));
        vec3 haze=vec3(.032,.024,.03)+layer*.153*signs*strength*bars;
        haze+=vec3(.148,.12,.068)*ceiling*strength;
        vec2 post=vec2(mod(hit.x+8.4,8.64)-4.32,hit.y);
        float stripe=1.-smoothstep(.146,.447,abs(post.x));
        haze+=vec3(.071,.053,.032)*stripe;
        float glow=smoothstep(.142,.287,.53*smudge.r+.762*wipe.g);
        haze+=vec3(.011,.016,.019)*glow;
        haze+=vec3(.046,.091,.108)*atten((hit-vec2(-.639,1.813))*vec2(.428,.944));
        float lampA=atten((hit-vec2(-9.399,2.937))*vec2(2.44,3.447));
        float lampB=atten((hit-vec2(3.441,3.112))*vec2(3.167,1.553));
        haze+=vec3(1.,.678,.316)*lampA+vec3(.88,.91,.945)*lampB;
        // Reflected moving pairs and side lights use the same four
        // beam positions as the scooter fairings and the wet road.
        for(int k=0;k<4;k++) {
          vec4 front=beamAt[k];
          vec2 ray=p.xy+r.xy*(p.z-front.y)/dz;
          vec2 delta=ray-vec2(front.x,.621);
          float spot=atten(delta*vec2(4.611,3.817));
          float tail=atten((delta-vec2(4.226,.079))*vec2(5.124,4.617));
          float glint=atten((delta-vec2(1.647,.723))*vec2(.763,7.116));
          vec3 head=mix(vec3(.747,.539,.324),vec3(.341,.538,.833),front.z);
          haze+=front.w*(head*spot+vec3(1.143,.097,.038)*tail+.172*head*glint);
        }
        float angle=pow(1.-abs(dot(n,v)),4.);
        float alpha=.159+angle*.383+.027*glow;
        gl_FragColor=vec4(haze,alpha);
        #include <colorspace_fragment>
      }`
  });
  mat.forceSinglePass=true;
  b.mesh(parent,'Night / Shop windows',mat);
}

export function districtDetails(parent,b,glow,signs,lights=oncoming()) {
  const rand=seedRandom(7647);
  revealOffices(b,glow,rand);
  darkApartments(b,rand);
  serviceWindows(b,glow,rand);
  utilityCourt(b,glow,signs);
  bins(b,signs);
  glass(parent,b,glow,signs,lights);
}