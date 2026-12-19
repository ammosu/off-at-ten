import {paint,smoked,alloy} from './bodywork.js';
import {mould,surface,sweep,skin,trim,inset,graphite,mix} from './scooter-surfaces.js';
import {headlamp,face,stoplamp} from './scooter-lamps.js';
import {plate} from './scooter-plate.js';
import {mirrors,lever,dashboard,innerPanel} from './scooter-controls.js';

function handlebar(b,d,lod,options) {
  const start=b.p.length/3;
  const h=d.barY, z=d.barZ, g=d.grip;
  const size=[8,12,20][lod],parts=lod===2?2:1;
  const ev=d.type==='electric', city=d.type==='city', sport=d.type==='sport';
  const retro=options.kit==='pair', utility=ev&&options.kit==='box';
  const w=retro?.127:ev?.106:sport?.173:city?.159:.19;
  // A compact shroud between exposed bars. Its sloping brow butts up
  // to the instrument surround, with a separate lower access panel.
  const housing=mould(b,sport||ev?skin:paint,'y',ev?[
    [h-.071,-.454,-.363,.047,.85],
    [h-.058,-.473,-.337,.061,.799],
    [h-.044,-.498,-.314,w*.565,.744],
    [h-.023,-.501,-.304,w*.883,.71],
    [h+.012,-.501,-.297,w,.735],
    [h+.026,-.494,-.298,w*.998,.635],
    [h+.042,-.465,-.309,w*.954,.679],
    [h+.064,-.429,-.329,w*.79,.711],
    [h+.077,-.389,-.342,w*.514,.786]
  ]:[
    [h-.095,-.469,-.364,.054,.91],
    [h-.091,-.517,-.34,.07,.69],
    [h-.073,-.56,-.314,w*.488,.73],
    [h-.047,-.562,-.302,w*.718,.933],
    [h-.024,-.558,-.296,w*.914,.93],
    [h+.022,-.537,-.308,w,.948],
    [h+.051,-.523,-.32,w*.943,.828],
    [h+.068,-.501,-.347,w*.609,.72],
    [h+.082,-.461,-.401,w*.255,.71]
  ],[12,20,32][lod],[.875,1.5,2.5][lod],true);
  headlamp(b,d,lod,housing,options);
  if(ev) {
    const peak=(u,v)=>{
      const q=v*2-1;
      const [x,y,z]=housing(3.631+2.933*u+.429*q*q,(retro?1.364:1.097)*q,.004);
      return [x,y+.003*u,z-.002*u];
    };
    surface(b,retro?0x49464a:utility?graphite:smoked,lod?8:3,lod?18:8,peak);
    if(lod){
      const lip=u=>Array.from({length:21},(_,i)=>peak(u,i/20));
      sweep(b,retro?alloy:inset,lip(0),retro?.0045:.0023,6);
      sweep(b,inset,lip(1),.0025,5);
      for(const v of [0,1]){
        sweep(b,inset,Array.from({length:7},(_,i)=>peak(i/6,v)),.002,5);
        const pin=peak(.473,v?.959:.041);
        b.oval(alloy,...pin,.008,.008,.008,0,0,0,7,4);
      }
    }
  }
  if(sport) {
    // Small smoked wind deflector. Its edges roll into the seam along
    // both flanks and its lower point projects beyond the steering tube.
    const lip=(u,v)=>{
      const q=2*v-1;
      const [x,y,z]=housing(2.41+u*5.18+.84*q*q*(1-u),(.259+.478*u)*q,.009);
      return [x,y+u**4*.022*(1-.39*q*q),z-.011*(1-q*q)];
    };
    surface(b,smoked,lod?10:4,lod?12:6,lip);
    if(lod) {
      sweep(b,inset,Array.from({length:13},(_,i)=>lip(1,i/12)),.003,5);
      for(const v of [0,1]){
        sweep(b,inset,Array.from({length:11},(_,i)=>lip(i/10,v)),.0033,6);
        b.cylinder(0x575557,...lip(.642,v?.934:.066),.005,.007,7,Math.PI/2);
      }
    }
  }
  for(const s of [-1,1]){
    if(sport){
      // Painted flank wraps around the leading edge of the binnacle.
      const point=(u,v)=>housing(2.84+1.42*u+v*(1.86-1.54*u),
        s*(.28+1.343*u+.212*v),.005);
      surface(b,paint,lod?9:4,lod?4:2,point,s>0);
      if(lod)for(const v of [0,1]){
        sweep(b,inset,Array.from({length:10},(_,i)=>point(i/9,v)),.0026,5);
      }
    }
    const p=(x,y,zz)=>[s*x,h+y,z+zz];
    b.rod(retro?alloy:trim,p(.078,0,-.069),p(g+.058,0,.015),.016,7);
    b.rod(inset,p(g-.057,0,-.015),p(g+.068,0,.017),.018,lod===2?12:6);
    if(lod===1)b.cylinder(trim,...p(g+.064,0,.017),.018,.011,8,0,Math.PI/2);
    if(lod===1)b.oval(trim,...p(g-.072,.008,-.023),.066,.078,.086,0,0,0,8,5);
    if(lod)lever(b,d,s,lod);
  }
  mirrors(b,d,lod);
  if(lod)dashboard(b,d,lod,options.running);
  b.steer.push([start,b.p.length/3]);
}

function rear(b,d,lod,options) {
  const k=d.seat+d.step, z=d.end, ev=d.type==='electric', sport=d.type==='sport';
  const size=[8,12,16][lod], parts=lod===2?2:1;
  const city=d.type==='city';
  // Tapered rear fender, plate bracket and catch light.
  mould(b,skin,'y',[
    [.293,z-.023,z,.058,.52],
    [.313,z-.03,z-.002,sport?.066:.079,.42],
    [.396,z-.061,z-.029,sport?.074:.097,.42],
    [.516,z-.114,z-.069,sport?.084:.107,.42],
    [.572,z-.186,z-.092,.118,.55],
    [.641,z-.258,z-.094,.121,.65],
    [k-.13,z-.265,z-.123,.096,.69]
  ],size,lod?parts:.51);
  plate(b,d,lod,options);
  mould(b,trim,'z',ev?[
    [z-.216,k-.102,.584,.126,.69],
    [z-.155,k-.092,.578,.123,.652],
    [z-.111,k-.081,.591,.099,.61],
    [z-.074,k-.096,.607,.077,.67],
    [z-.053,k-.114,.638,.048,.71]
  ]:[
    [z-.207,k-.061,.588,.147,.65],
    [z-.142,k-(sport?.081:.06),.614,.148,.55],
    [z-.103,k-(sport?.079:.059),k-.196,.122,.59],
    [z-.084,k-(sport?.082:.063),k-.18,.086,.59],
    [z-.063,k-.076,k-.137,.049,.77]
  ],size,lod?parts:.51);
  stoplamp(b,d,lod,options);
  if(!ev) {
    // Rear wheel splash liner with a rolled lower edge. The trailing
    // end tucks into the plate carrier, the forward end into the tub.
    const liner=(u,v)=>{
      const a=mix(-.724,sport?.883:1.16,u);
      const t=v*2-1;
      const r=d.rr+.024-.031*t**4;
      return [(d.rearWidth*.5+.022)*t,d.rr+r*Math.cos(a),d.rear+r*Math.sin(a)];
    };
    surface(b,skin,[5,10,18][lod],lod?8:4,liner);
    if(lod)for(const side of [0,1]){
      sweep(b,inset,Array.from({length:13},(_,i)=>liner(i/12,side)),.005,5);
      // Bent support into the swing arm on the far side of the tyre.
      const p=liner(.197,side),s=side?1:-1;
      const anchor=[s*.109,d.rr+.033,d.rear-.113];
      b.rod(trim,anchor,p,.012,6);
      if(lod===2)b.cylinder(0x626264,...p,.008,.012,7,0,Math.PI/2);
    }
  }

  if(sport) {
    // Two cast blades, each secured at two points on the shoulder.
    for(const side of [-1,1]){
      mould(b,trim,'z',[
        [z-.414,k-.041,k-.103,.012,.61,side*.196],
        [z-.371,k-.005,k-.074,.018,.79,side*.206],
        [z-.288,k+.017,k-.023,.019,.674,side*.203],
        [z-.185,k+.032,k+.003,.021,.634,side*.186],
        [z-.079,k+.043,k+.014,.025,.674,side*.159],
        [z-.037,k+.046,k+.023,.019,.724,side*.139],
        [z-.02,k+.04,k+.032,.009,.824,side*.13]
      ],size,parts,true);
      const support=[
        [z-.201,k-.044,k-.079,.013,.675,side*.182],
        [z-.191,k-.024,k-.081,.017,.56,side*.184],
        [z-.172,k+.012,k-.076,.014,.64,side*.183],
        [z-.151,k+.019,k-.056,.014,.75,side*.179],
        [z-.129,k+.021,k+.011,.01,.74,side*.171]
      ];
      mould(b,trim,'z',support,size,parts,true);
      if(lod)b.oval(inset,side*.183,k-.055,z-.183,.037,.023,.06,0,0,-side*.26,10,5);
    }
  } else {
    const rail=ev?.197:city?.199:.204;
    const chrome=city||ev||options.kit==='rack'||options.kit==='spare';
    const tube=chrome?alloy:0x35353a;
    const up=options.kit==='rack'||options.kit==='box'?.052:ev?.028:.035;
    const handhold=s=>[[s*.183,k-.118,z-.411],[s*.198,k-.067,z-.39],
      [s*rail,k-.031,z-.362],[s*(rail+.003),k-.001,z-.292],
      [s*.197,k+up*.713,z-.185],[s*.183,k+up*.91,z-.115],
      [s*.157,k+up,z-.069],[s*.108,k+up,z-.043]];
    const path=[...handhold(-1),[0,k+up,z-.033],...handhold(1).reverse()];
    sweep(b,tube,path,chrome?.0102:.0135,[5,7,10][lod],parts);
    for(const s of [-1,1]){
      // A flanged boot presses into the curved shoulder. Its flange
      // must also sink into the steeper return on the electric body.
      const foot=[s*.169,k-(ev?.098:.085),z-.171],pin=[s*.187,k+up*.879,z-.13];
      b.rod(tube,foot,pin,chrome?.0085:.011,7);
      if(lod) {
        const boot=(x,y,u,r,h,roll)=>{
          b.cylinder(inset,s*x,k-y,z-u,r,h,10,0,-s*roll);
          b.cylinder(trim,s*(x+.0028),k-y+h*.458,z-u,r*.717,.009,10,0,-s*roll);
        };
        boot(.194,ev?.098:city?.094:.087,.395,.017,.032,.36);
        boot(ev?.175:.173,ev?.078:.055,.161,.016,ev?.035:.026,.283);
      }
    }
  }
}

export function fittings(b,d,lod,apron,options) {
  handlebar(b,d,lod,options);
  face(b,d,lod,apron,options);
  rear(b,d,lod,options);
  if(lod)innerPanel(b,d,lod);
}
