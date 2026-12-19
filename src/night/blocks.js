import * as T from 'three';
import { Batch, seedRandom } from './batch.js';
import { Lettering } from './lettering.js';
import { Pools } from './pools.js';
import { districtDetails } from './premises.js';
import { masonry } from './surfaces.js';
import { teaRoom } from './tea.js';
import { floor, rise, entrance, cooler, vending } from './counter.js';

// Elevations at the far kerb. The brighter steel-and-glass frontage is
// set back on a side lane. Windows have recesses, frames, blinds and
// independently switched lights.
const pearl = new T.Color(1.97,2.12,2.26);
function pane(b,c,x,y,z,w,h) {
  const l=x-w/2,r=x+w/2,d=y-h/2,u=y+h/2;
  b.quad(c,[l,d,z],[l,u,z],[r,u,z],[r,d,z]);
}

function windowTrim(b,x,y,z,w,j,on,rng) {
  // Inactive offices still catch a little sky and the reflected awnings.
  // Window guards and drainage pipes collect along the lower storeys.
  const tint=rng()>.518?0x3c3839:0x302e32;
  const sill=0x4a4040;
  pane(b,tint,x,y-.844,z-.042,w+.159,.069);
  if(!on){
    pane(b,tint,x+w*(rng()-.484)*.48,y,z-.055,.047,1.609);
    pane(b,0x272429,x,y+.271,z-.051,w,.067);
    if(rng()<.219) {
      const half=w*(.27+rng()*.361);
      pane(b,rng()>.48?0x393437:0x2d2c33,x+(w-half)*.5,y-.272,z-.037,half,1.035);
    }
    if(rng()<.46){
      const dy=rng()*.46;
      pane(b,0x453935,x-.019,y-.72+dy,z-.047,w-.13,.026);
      pane(b,0x332f32,x-.012,y-.657+dy,z-.038,w-.143,.061);
    }
  }
  if(j>3||Math.abs(x)>36)return;
  if(rng()<.357) {
    b.box(sill,x,y-.847,z-.151,w+.145,.069,.206);
    b.box(0x63554c,x,y-.806,z-.253,w+.131,.032,.046);
    if(rng()<.434) {
      b.box(0x584e49,x,y-.155,z-.251,w+.158,.044,.052);
      for(let k=0;k<8;k++){
        const xx=x+(k-3.5)*(w+.088)/7;
        b.box(tint,xx,y-.479,z-.27,.032,.643,.036);
      }
    }
  }
}

function tower(b,x0,x1,z,floors,style,rand,base=3.68,division=0) {
  const detail=seedRandom(Math.floor(26553+x0*317.55));
  const gap=style===2?1.53:2.14;
  const bays=division||Math.max(1,Math.round((x1-x0)/gap));
  const step=(x1-x0)/bays, mid=(x0+x1)*.5, height=floors*3.02;
  const shade=[0x31292c,0x26252b,0x382d2b,0x272930][style];
  b.box(shade,mid,base+height/2,z+6,x1-x0,height,12);
  b.box(0x242229,mid,base+height+.14,z+6,x1-x0+.34,.32,12.3);
  const light=[0xa6947c,0xd4c8aa,0xa4b2b5,0xd7ceb3,0x687574];
  const dark=[0x24222a,0x1f2328,0x191a1e,0x151a21,0x1c1d23];
  for(let j=0;j<floors;j++) {
    const y=base+j*3.02+1.57;
    if(style!==2)b.box(0x292628,mid,y-1.36,z-.103,x1-x0,.159,.24);
    for(let i=0;i<bays;++i) {
      const x=x0+(i+.5)*step, width=step*(style===2 ? .48 : .768);
      const on=rand()<(style===3 ? .264 : .14) ||
        (style===2&&j===1&&(i===4||i===6)) || (style===0&&j===0&&i===2);
      const palette=on?light:dark, col=palette[Math.floor(rand()*palette.length)];
      pane(b,0x181719,x,y,z-.015,width+.159,1.779);
      pane(b,col,x,y,z-.029,width,1.612);
      windowTrim(b,x,y,z,width,j,on,detail);
      if(on) {
        b.box(0x393234,x,y,z-.071,.05,1.63,.071);
        b.box(0x594c41,x,y+.441,z-.069,width,.041,.067);
        pane(b,rand()<.5?0x7a736c:0x444040,x-width*.255,y-.267,z-.077,width*.395,1.045);
        if(rand()>.36)for(let k=0;k<6;k++)
          pane(b,0x646869,x,y+.674-.124*k,z-.12,width,.024);
      } else if(rand()<.26 && j<4) {
        const dx=style===2?0:(detail()-.5)*.65;
        const shade=detail()<.72?0x514c48:0x5e5751;
        b.box(shade,x+dx,y-.65,z-.18,.659,.39,.319);
        b.cylinder(0x27252a,x+dx-.096,y-.65,z-.343,.148,.044,9,Math.PI*.5);
        pane(b,0x514846,x+dx-.093,y-.652,z-.37,.057,.055);
        for(let k=-2;k<=2;++k)pane(b,0x312d31,x+dx-.093,y-.652+k*.054,z-.37,.291,.009);
        b.rod(0x534b3f,[x+dx+.248,y-.691,z-.25],[x+.378,y-1.012,z-.19],.019,5);
        b.rod(0x51493d,[x+.378,y-1.012,z-.19],[x+width*.5,y-.986,z-.094],.019,5);
        b.box(0x382d2b,x+dx,y-.884,z-.21,.71,.057,.452);
      }
    }
  }
  for(let i=0;i<=bays;i++) {
    const x=x0+i*step;
    b.box(style===2?0x352b28:0x2c292b,x,base+height/2,z-.132,style===2 ? .235 : .104,height,.329);
    if(style===2)b.box(0x1e1b20,x+.218,base+height/2,z-.114,.037,height,.221);
    else if(detail()<.321){
      b.cylinder(0x493c37,x-.163,base+height*.5,z-.173,.048,height,6);
      for(let j=0;j<floors;j++)
        b.cylinder(0x31292a,x-.163,base+j*3.02+.56,z-.173,.068,.119,6);
    }
  }
  for(let j=0;j<3;++j) {
    const x=x0+.91+rand()*(x1-x0-1.82), tankZ=z+2+j*1.49;
    b.cylinder(0x4e4840,x,base+height+.978,tankZ,.574,1.924,12);
    b.cylinder(0x24232a,x,base+height+.33,tankZ,.67,.082,12);
    b.cylinder(0x25242a,x,base+height+1.69,tankZ,.67,.074,12);
  }
  b.cylinder(0x2e2c32,mid,base+height+2.34,z+5,.06,4.68,6);
  b.cylinder(0xff3b31,mid,base+height+4.693,z+5,.089,.14,6);
}

function shopSign(b,glow,x,y,z,width,col,brightness) {
  b.box(col,x,y,z,width,.066,.129,0,0,0,0);
  glow.halo(x,y,z-.13,width*2.55,1.09,col,brightness);
}

function coolShop(b,glow,signs,rand) {
  // White glass storefront on the corner. Tiny strips suspended at
  // different depths keep the image from flattening into a light box.
  b.box(0x684742,-11.22,3.646,27.316,9.605,.769,1.31);
  b.box(0x57443f,-11.22,3.266,26.645,9.605,.083,.071);
  b.box(0x7a6662,-11.22,3.974,26.634,9.605,.045,.061);
  b.box(0x78504b,-6.72,3.66,36.71,.51,.812,20.08);
  b.box(0x80635e,-6.931,1.667,37.827,.352,3.32,14.40);
  b.box(0x777587,-8.583,floor*.5,30.081,4.27,floor,6.597);
  b.box(0x929999,-13.717,1.528,33.049,7,3.10,6.44);
  b.box(0x897a68,-13.217,.099,28.349,5.628,.199,3.279);
  b.box(0x9b9898,-13.217,3.129,28.349,5.628,.197,3.279);
  b.box(0x5e4947,-15.935,1.521,28.384,.18,3.141,3.166);
  b.box(0x8f8985,-9.079,3.24,30.06,5.097,.094,6.96);
  b.box(0xa1bdca,-8.541,1.542,33.15,4.047,3.09,.16);
  b.box(0x837d7c,-10.39,1.69,30.104,.119,3.03,5.95);
  for(let i=0;i<16;i++) {
    const z=27+i*1.27;
    b.box(0xa29995,-6.594,3.148,z,.508,.087,1.244);
    b.box(i%3?0x716667:0x584e53,-6.459,3.594,z,.05,.787,1.218);
    if(i>1) {
      b.box(0x8c8889,-6.401,3.624,z+.088,.065,.673,.033);
      b.box(0x413c3d,-6.388,3.641,z-.167,.072,.713,.042);
    }
    b.box(0x40383a,-6.414,3.591,z+.632,.053,.788,.041);
    b.box(0x90807d,-6.389,3.213,z,.117,.039,1.252);
    b.cylinder(pearl,-6.395,3.117,z,.067,.064,7,0,0,0);
    glow.halo(-6.306,3.087,z,1.008,.772,0xe8faff,.771);
    glow.halo(-6.233,2.911,z,1.394,2.647,0xb6e0ff,.154);
    if(i>=4){
      b.box(0x674f4b,-6.692,1.667,z,.163,3.24,.112);
      b.box(0x5f5050,-6.481,.447,z,.042,.111,1.322);
      b.box(0x665353,-6.602,1.693,z-.614,.011,3.101,.028);
      b.box(0x98736a,-6.724,1.579,z+.609,.113,2.866,1.13);
      b.box(0x847874,-6.644,.343,z+.61,.141,.094,1.134);
    }
  }
  for(let i=0;i<5;i++) {
    const z=27.733+i*1.103;
    b.box(pearl,-8.581,3.103,z,3.44,.079,.096,0,0,0,0);
    b.box(0xcde1e2,-10.211,1.57,z,.046,2.506,.89);
    b.box(0x506272,-10.128,1.56,z+.418,.14,2.729,.075);
    if(i===0)b.box(0xb0c9cb,-8.58,1.682,33.024,3.37,.054,.079);
  }
  const checkout=b.p.length;
  b.box(0xc4cdcf,-8.876,.623,29.211,2.713,.941,.769);
  b.box(0x789097,-8.876,.213,29.19,2.701,.227,.836);
  b.box(0xe2eded,-8.875,1.126,29.21,2.84,.087,.831);
  b.box(0x394657,-9.681,1.334,29.212,.279,.331,.055);
  const plastic=seedRandom(964214);
  for(let k=0;k<9;k++) {
    const x=-7.99-k*.141;
    const tall=plastic()>.57;
    if(tall) {
      b.cylinder(0xa5afae,x,1.288,29.166,.056,.225,6);
      pane(b,0x9a4f3d,x,1.302,29.102,.098,.068);
    } else {
      b.box(plastic()>.36?0x7598af:0xeee1c4,x,1.236,29.17,.12,.149,.147);
      b.box(0x9e7657,x,1.322,29.174,.121,.022,.154);
    }
  }
  for(let j=0;j<4;j++) {
    const h=.62+j*.53;
    b.box(0x44566b,-8.74,h,31.73,2.157,.069,.391);
    pane(b,0x96a7ac,-8.753,h+.007,31.51,2.134,.044);
    pane(b,0xd1decd,-8.742,h+.041,31.493,2.116,.014);
    for(let i=0;i<13;i++) {
      const x=-9.645+i*.153;
      const tone=[0xeee5c9,0x809bad,0xaabdbc,0xc76d56,0x805753,0xd7b672][Math.floor(plastic()*6)];
      const size=.19+plastic()*.218;
      b.box(tone,x,h+.03+size*.5,31.683,.122,size,.241);
      pane(b,i%2?0xe2dacb:0x3b5b6e,x,h+size*.522,31.547,.121,.063);
      if(j>2 || i>7) pane(b,0x9d7551,x,h+size+.012,31.548,.107,.016);
    }
  }
  for(let k=checkout+1;k<b.p.length;k+=3)b.p[k]+=rise;
  for(let j=0;j<5;j++) {
    const x=-6.582-j*.965;
    b.box(0x81766c,x,1.746,27.093,.069,3.07,.133);
    b.box(0xc9d0d4,x-.02,1.744,27.018,.009,3.064,.018);
    b.box(0x7a716d,-6.604,1.746,27.052+j*.833,.12,3.065,.067);
    b.box(0x64514e,-6.643,1.563,27.075+j*.833,.166,.035,.88);
    if(j!==4)shopSign(b,glow,x-.49,3.02,26.986,.519,pearl,.46);
  }
  entrance(b,glow,signs);
  cooler(b,glow,signs);
  b.box(0xd9f8fc,-9.716,1.618,27.798,.376,1.969,.063);
  b.box(0x819ca1,-9.928,1.664,27.789,.053,1.99,.085);
  b.box(0xa0a7a2,-9.715,.695,27.778,.468,.13,.146);
  b.box(pearl,-9.694,2.291,27.744,.301,.277,.038,0,0,0,0);
  b.box(0x7ea0a7,-9.694,2.035,27.747,.199,.028,.019);
  b.box(0x89a7ab,-9.694,1.818,27.747,.229,.042,.019);
  glow.halo(-9.671,1.991,27.61,.806,3.564,0xdcfeff,.653);
  const stock=seedRandom(31187);
  for(let i=0;i<4;i++) {
    const x=-10.69-i*1.299;
    b.box(0x615d59,x,1.737,27.013,.107,3.166,.284);
    b.box(0xa19788,x+.029,1.759,26.854,.017,2.996,.034);
    b.box(0xc5d1d3,x-.639,1.437,29.764,1.246,2.429,.059);
    b.box(pearl,x-.637,2.773,28.251,.943,.066,.164,0,0,0,0);
    b.box(0x8a8b87,x-.603,2.907,26.966,1.262,.123,.071);
    for(let k=0;k<4;k++){
      const y=.431+.459*k;
      b.box(0x586473,x-.661,y,29.044,1.284,.041,.583);
      b.box(0xb6bfbe,x-.656,y-.014,28.724,1.288,.051,.042);
      for(let s=0;s<6;s++){
        const h=.117+stock()*.242;
        const tone=[0x728292,0x804943,0xa89272,0xc1a05a,0x3e5665][Math.floor(stock()*5)];
        const xx=x-1.173+s*.19;
        const front=28.917+plastic()*.156;
        if((s+i)%3===2) {
          b.cylinder(tone,xx,y+h*.5,front,.067,h,6);
          b.cylinder(0x796668,xx,y+h+.017,front,.039,.037,5);
          pane(b,0xf3e8c9,xx,y+h*.51,front-.073,.103,h*.321);
        } else {
          b.box(tone,xx,y+h*.5,front,.149,h,.237);
          pane(b,(s+k)%2?0xe8e4d3:0xf9ae61,xx,y+h*.508,front-.127,.127,.051);
          pane(b,0x835d4b,xx,y+h*.211,front-.141,.093,.024);
        }
        if(plastic()>.448)pane(b,0xeab95d,xx,y-.019,28.68,.081,.039);
      }
    }
    // A fine, partly lowered grille in front of the refrigerated cases.
    for(let j=0;j<26;j++) {
      const tone=rand()>.51 ? 0xa59f91 : 0x726e6b;
      if(i===3||j>10||i===1||j>7&&i===2){
        const width=i===3 ? .073 : i===1 ? .026 : .033;
        b.box(tone,x-.627,.236+.107*j,27.08,1.179,width,.052,0,.18);
      }
    }
    b.box(0x5b514c,x-.638,.183,27.032,1.278,.152,.131);
    if(i!==3)b.box(0xddd3c2,x-.944,1.332,26.968,.192,.368,.034);
    shopSign(b,glow,x-.598,3.145,26.961,.417,pearl,.39);
    glow.halo(x-.598,2.211,26.911,2.418,3.49,0xd2ffff,.19);
  }
  // Advertising frame on two slender legs near the bicycle parking.
  const ad=-13.619;
  const prior=b.p.length;
  for(const s of [-1,1]){
    b.cylinder(0x383238,ad+s*.34,.938,26.396,.031,1.648,6);
    b.box(0x322e34,ad+s*.34,.158,26.37,.204,.069,.473);
  }
  b.box(0x3c3433,ad,1.21,26.391,.746,1.253,.085);
  b.box(0xcba891,ad,1.218,26.341,.634,1.152,.042);
  b.box(0x924638,ad,1.676,26.310,.536,.109,.017);
  b.box(0x7e4745,ad,1.557,26.310,.328,.035,.017);
  for(let i=0;i<4;i++)b.box(0x836358,ad,1.351-i*.096,26.31,.416-.036*i,.017,.012);
  b.box(0x352d32,ad,1.832,26.361,.867,.061,.321);
  for(let j=prior+2;j<b.p.length;j+=3)b.p[j]-=.341;
  // A bicycle and cylindrical steel litter bin in front of the shutters.
  const bike=new T.TorusGeometry(.278,.017,4,20);
  for(const x of [-12.284,-13.347]) {
    b.solid(bike,0x33282a,x,.412,26.437,1,1,1);
    b.cylinder(0x716653,x,.413,26.421,.037,.139,8,Math.PI/2);
    for(let i=0;i<10;i++) {
      const a=i*Math.PI*.2,c=Math.cos(a),s=Math.sin(a);
      b.rod(0x686262,[x,.413,26.404],[x+.261*c,.41+.262*s,26.433],.0029,3);
    }
  }
  b.rod(0x806648,[-12.286,.417,26.438],[-12.537,.872,26.438],.017,5);
  b.rod(0x524937,[-12.286,.411,26.434],[-12.722,.416,26.434],.014,5);
  b.rod(0xa46933,[-12.489,.879,26.423],[-13.144,.846,26.423],.024,5);
  b.rod(0x8d613c,[-12.697,.433,26.434],[-13.147,.817,26.436],.028,5);
  b.rod(0x714c30,[-12.717,.418,26.432],[-12.521,.926,26.432],.022,5);
  b.rod(0x3e3b3b,[-13.347,.412,26.438],[-13.071,1.093,26.438],.018,6);
  b.rod(0x514643,[-12.593,.693,26.427],[-12.468,1.019,26.427],.019,5);
  b.oval(0x362e32,-12.467,1.018,26.42,.266,.063,.162,.019,0,.024,10,4);
  b.cylinder(0x383132,-12.711,.413,26.407,.092,.038,10,Math.PI/2);
  b.rod(0x594939,[-12.711,.414,26.362],[-12.645,.279,26.362],.011,4);
  b.box(0x292528,-12.645,.278,26.303,.088,.033,.138);
  b.box(0xbe7b36,-12.624,.661,26.389,.217,.221,.175);
  b.box(0x383536,-13.069,1.094,26.452,.026,.025,.454);
  for(const s of [-1,1]) {
    b.rod(0x262627,[-13.062,1.092,26.442+s*.226],[-12.94,1.107,26.442+s*.226],.013,5);
    b.rod(0x4b4a4a,[-13.372,.406,26.421+s*.026],[-13.376,.786,26.421+s*.126],.008,4);
  }
  b.box(0x424244,-13.376,.812,26.428,.316,.032,.293);
  for(let j=0;j<6;j++)b.box(0x3c393a,-13.376,.832+j*.042,26.302,.319,.017,.021);
  for(let j=0;j<5;j++)b.box(0x575455,-13.519+j*.074,.931,26.296,.009,.232,.022);
  b.box(0x403d3b,-13.376,1.05,26.423,.336,.023,.292);
  b.cylinder(0x665657,-15.191,.724,26.396,.207,1.027,12);
  b.cylinder(0x27282a,-15.191,1.254,26.396,.183,.061,12);
}

export function blocks(parent,lights) {
  const rand=seedRandom(0x78451), b=new Batch(false,true), glow=new Pools(true), signs=new Lettering();
  const towers=new Batch(false,true);
  tower(towers,-16.55,-6.501,27.106,8,2,rand,10.081);
  tower(towers,3.849,16.553,26.812,7,0,rand,10.061);
  // The narrow service shaft beside the teashop stops just short of
  // the line of lit windows behind the loading court.
  tower(towers,2.113,3.891,30.482,7,3,rand,3.706,2);
  towers.box(0x26262b,3.011,1.855,36.181,1.81,3.71,11.628);
  tower(towers,-9.37,6.611,48.84,12,3,rand,0);
  for(const sign of [-1,1])for(let i=0;i<4;i++) {
    const x=(16.55+i*11.246)*sign;
    tower(towers,x+(sign<0?-11.246:0),x+(sign<0?0:11.246),27.13+rand(),6+Math.floor(rand()*7),i%4,rand);
  }
  const skin=masonry();
  towers.mesh(parent,'Night / Upper floors',skin);
  coolShop(b,glow,signs,rand);
  teaRoom(b,glow,signs);
  districtDetails(parent,b,glow,signs,lights);
  sundries(b,glow,signs);
  const cycle=vending(parent,b,glow);
  b.mesh(parent,'Night / Shops and service lane',skin);
  signs.finish(parent,'Night / Store signs');
  glow.finish(parent,'Night / Shop lighting');
  return cycle;
}

// Small variations in the objects interrupt the fluorescent rectangles
// behind the partially lowered shutters of the convenience counter.
function sundries(b,glow,signs) {
  const rand=seedRandom(738451);
  const label=signs.label('冷  藏',121,46,'#d2e8ee','#437187',.61);
  label(-11.34,2.839,26.872,.542,.169,Math.PI);
  label(-12.63,2.839,26.872,.542,.169,Math.PI);
  const card=signs.print(179,249,(c,w,h)=>{
    c.fillStyle='#ebcfc1';c.fillRect(0,0,w,h);
    c.fillStyle='#9b4938';c.fillRect(0,0,w,63);
    c.font='600 32px "Microsoft JhengHei",sans-serif';
    c.fillStyle='#fff3db';c.fillText('冰品季',32,43);
    c.fillStyle='#dda139';c.beginPath();c.arc(89,132,58,0,Math.PI*2);c.fill();
    c.fillStyle='#ecedd5';c.beginPath();c.moveTo(54,111);c.lineTo(118,111);c.lineTo(107,179);c.lineTo(63,179);c.fill();
    c.fillStyle='#628781';c.fillRect(51,104,73,9);c.fillRect(73,131,26,16);
    c.fillStyle='#77442d';c.font='24px "Microsoft JhengHei",sans-serif';
    c.fillText('冷飲・冰沙',21,223,w-42);
  });
  card(-13.619,1.209,25.943,.597,.954,Math.PI);
  const cold=signs.print(153,227,(c,w,h)=>{
    c.fillStyle='#d7f9ff';c.fillRect(0,0,w,h);
    c.fillStyle='#367995';c.fillRect(12,21,w-24,49);
    c.fillStyle='#fbf1d9';c.font='500 21px "Microsoft JhengHei",sans-serif';c.fillText('自助結帳',30,54);
    c.fillStyle='#49938d';c.fillRect(17,91,w-34,68);
    c.fillStyle='#e5dca6';c.fillRect(51,103,51,42);
    c.fillStyle='#367995';c.font='16px "Microsoft JhengHei",sans-serif';c.fillText('歡迎使用',39,198);
  });
  cold(-9.694,2.216,27.675,.291,.481,Math.PI);
  const checkout=b.p.length;
  // Narrow display plinth, cash terminal, and cup dispenser.
  b.box(0x33454c,-9.703,1.514,29.001,.318,.224,.061);
  b.box(0x788582,-9.708,1.327,29.023,.074,.197,.154);
  b.box(0x39404d,-9.673,1.208,29.017,.523,.068,.279);
  b.box(0xa6a59d,-9.664,1.777,29.172,.411,.06,.116);
  for(let j=0;j<2;j++) {
    const x=-9.268+j*.163;
    b.cylinder(0xd8e5db,x,1.512,29.148,.063,.718,7);
    for(let k=0;k<5;k++)b.cylinder(0x93a7a5,x,1.644+.036*k,29.148,.069,.017,7);
  }
  b.box(0x435861,-8.289,2.337,31.477,1.057,.41,.068);
  for(let j=0;j<4;j++)pane(b,0xc3d5bb,-8.289,2.223+j*.071,31.431,.857-rand()*.187,.021);
  b.box(0x574b41,-6.946,.487,27.985,.329,.644,.274);
  b.box(0x818e91,-6.943,.82,27.985,.352,.044,.306);
  for(let j=0;j<9;j++) {
    const x=-7.104+j*.038,y=.914+.161*rand();
    const tone=[0xa8bcbc,0x446574,0xcaaa69][j%3];
    b.box(tone,x,y,27.987,.027,.391,.177,0,0,(rand()-.5)*.133);
  }
  for(let i=checkout+1;i<b.p.length;i+=3)b.p[i]+=rise;
  for(let j=0;j<4;j++) {
    const x=-11.322-j*1.296;
    b.box(0x292d31,x,.294,26.977,1.207,.063,.118);
    b.box(0x6c726d,x,.325,26.943,1.139,.022,.091);
    pane(b,0x9b7754,x-.057,.308,26.848,.177,.041);
    b.box(0x909a9b,x,2.847,27.141,1.201,.114,.242);
  }
}