import {alloy} from './bodywork.js';
import {inset,trim,mould,movePart,surface,power} from './scooter-surfaces.js';

// Invented stamped marks. Two wide glyphs and three narrow ones are
// separated by a small pair of diamonds. None is a registration number.
const strokes=[
  ['0414','1451','5101','2555'],
  ['0005','0023','2340','4005','0353'],
  ['0050','5022','2205','2355','0353'],
  ['0501','0120','2041','4144','0424','2343','2455'],
  ['2005','0545','4500','1353'],
  ['0013','1343','4350','2503','2554'],
  ['0050','5025','2500','0252','0323'],
  ['0500','0022','2250','5055','1323'],
  ['0252','5204','0455','1051','1505']
];

export function plate(b,d,lod,options) {
  const first=b.p.length/3;
  const salt=(['commuter','city','sport','electric'].indexOf(d.type)+
    Math.round((options.turn||0)*29)+String(options.kit||'').length)%strokes.length;
  const e=d.type==='electric';
  b.box(inset,0,0,-.014,.164,.131,.033);
  // Small return around the steel perimeter and two raised bosses.
  const outline=(u,v)=>[power(Math.sin(v*Math.PI*2),.148)*(.11-.004*u),
    power(Math.cos(v*Math.PI*2),.148)*(.061-.004*u),.001+.006*u];
  surface(b,0x817f79,1,lod===2?32:12,outline,false,true);
  const n=lod===2?32:12;
  // Share a single set of positions around the border. In the shallow
  // bevel the centre fan needs a flat normal right out to its edge.
  const idx=b.p.length/3;
  const tint=e?[.782,.834,.774]:[.847,.816,.696];
  b.p.push(0,0,.007);
  b.c.push(...tint);
  b.n.push(0,0,1);
  for(let i=0;i<n;i++) {
    b.p.push(...outline(1,i/n));
    b.n.push(0,0,1);
    b.c.push(...tint);
    b.i.push(idx,idx+1+(i+1)%n,idx+1+i);
  }
  stamp(b,salt,e);
  if(lod===2) {
    for(const side of [-1,1]){
      b.cylinder(trim,side*.076,.045,.009,.007,.004,12,Math.PI/2);
      b.cylinder(alloy,side*.076,.045,.012,.0048,.005,6,Math.PI/2);
    }
    b.box(0xb5b1a9,0,-.05,.008,.097,.0015,.001);
  }
  const rise=d.type==='sport'?.026:e?.006:d.type==='commuter'?0:-.009;
  movePart(b,first,[0,.493+rise,d.end-.051],0,-.331);
  if(lod) {
    // The small hood sits below the stop lens even on the low saddle.
    mould(b,trim,'y',[
      [.559+rise,d.end-.107,d.end-.029,.059,.37],
      [.569+rise,d.end-.116,d.end-.033,.061,.41],
      [.584+rise,d.end-.119,d.end-.048,.052,.59],
      [.592+rise,d.end-.124,d.end-.082,.038,.67]
    ],lod===2?16:8);
    b.box(0x8d867b,0,.558+rise,d.end-.05,.086,.006,.026,0,-.192);
    for(const s of [-1,1])b.rod(trim,[s*.074,.544+rise,d.end-.094],[s*.104,.61,d.end-.153],.011,6);
  }
}

export function stamp(b,salt,electric=false) {
  const ink=electric?0x22453c:0x29262a;
  for(let j=0;j<5;j++){
    const left=[-.094,-.06,-.004,.028,.062][j];
    const draw=(x0,y0,x1,y1)=>{
      const w=.0053,h=.0128;
      const a=Math.atan2((y1-y0)*h,(x1-x0)*w);
      const dx=Math.sin(a)*.0028,dy=Math.cos(a)*.0028;
      const p=(x,y,s)=>[left+x*w+dx*s,.028-y*h+dy*s,.0084];
      b.quad(ink,p(x0,y0,1),p(x1,y1,1),p(x1,y1,-1),p(x0,y0,-1));
    };
    for(const line of strokes[Math.abs(salt+j*j+3*j)%strokes.length])draw(...line);
  }
  for(const y of [-.016,.004])
    b.quad(ink,[-.021,y+.008,.0084],[-.028,y,.0084],[-.021,y-.008,.0084],[-.014,y,.0084]);
}
