import { shell, alloy, paint, smoked, tail } from './bodywork.js';

const mix=(a,b,t)=>a+(b-a)*t;

// The side windows, rear screen and windscreen meet on shared rails.
// Use the same mildly bowed surface for the wipers and the window seal.
export function glazing(b,wagon) {
  const front=1.169, rear=wagon?-2.182:-1.764;
  const aft=wagon?-1.963:-1.119, nose=.025;
  const top=wagon?1.431:1.34;
  const centre=wagon?-1.142:-.881;
  const rail=[
    [rear,1.034,aft,top-.061],
    [wagon?-1.748:-1.61,1.023,aft+.139,top-.034],
    [wagon?-1.078:-1.046,1.003,centre,top-.002],
    [-.661,.993,-.671,top+.011],
    [-.158,.987,-.211,top+.004],
    [.671,.965,-.089,top-.006],
    [front,.94,nose,top-.026]
  ];
  const width=.827, crown=.704, count=rail.length;
  const spread=(i,v)=>{
    const end=i===0||i===count-1;
    const arc=.011*Math.sin(Math.PI*v);
    return mix(width+(end?0:.017),crown+(end?0:.016),v)+arc;
  };
  const point=(i,v,s=1)=>{
    const [x,y,u,h]=rail[i];
    return [mix(x,u,v),mix(y,h,v),s*spread(i,v)];
  };
  shell(b,0x222129,'x',[
    [rear,.975,.792,.064,.36],[rear+.168,.993,.829,.051,.37],
    [.17,.988,.843,.041,.38],[front,.928,.797,.023,.38]
  ],12);
  // The compressed outer corners of the section describe the roof hem.
  const roof=rail.map(([, ,x,h],i)=>[x,h+.019,spread(i,1)+.011,.053,.421]);
  roof.unshift([aft-.083,top-.051,.649,.029,.423]);
  roof.push([nose+.083,top-.036,.648,.026,.407]);
  shell(b,paint,'x',roof,16);
  for(const s of [-1,1]){
    for(let i=0;i<count-1;i++) {
      const a=t=>point(i,t,s),c=t=>point(i+1,t,s);
      for(const v of [0,.5])b.quad(smoked,a(v),c(v),c(v+.5),a(v+.5));
      b.rod(alloy,a(0),c(0),.008,5);
      b.rod(0x17161f,a(.98),c(.98),.017,5);
      b.rod(paint,a(1),c(1),.019,5);
    }
    for(const [i,r] of [[0,.036],[2,.033],[4,.044],[6,.029]]){
      const end=i===0||i===6;
      const col=end&&(!wagon||i===6)?paint:0x17161c;
      for(const v of [0,.5])b.rod(col,point(i,v,s),point(i,v+.5,s),r,7);
    }
    if(wagon) {
      const ridge=i=>[rail[i][2],rail[i][3]+.071,s*.541];
      for(let i=1;i<count-1;i++)b.rod(0x46464d,ridge(i),ridge(i+1),.012,5);
      b.rod(0x652022,[-2.189,.978,.799*s],[-2.221,.821,.813*s],.014,6);
    }
  }
  for(const dir of [-1,1]) {
    const i=dir===1?count-1:0;
    const screen=(u,v,offset=0)=>{
      const [x,y,z]=point(i,v);
      const arch=(1.-u*u)*(.063-.011*v);
      return [x+dir*(arch+offset),y+offset,z*u];
    };
    for(let j=0;j<8;j++){
      const u=.25*j-1;
      for(const v of [.0,.5]) {
        b.quad(smoked,screen(u,v),screen(u+.25,v),screen(u+.25,v+.5),screen(u,v+.5));
      }
      // A broad black gasket tucks below the folded edge of the boot
      // and bonnet. Keep the central wiper just above it.
      const foot=v=>{
        const [x,y,z]=screen(v,0);
        return [x-dir*.012,y-.091,z*.957];
      };
      b.quad(0x1c1b1f,foot(u),foot(u+.25),screen(u+.25,0),screen(u,0));
      b.rod(0x26242b,screen(u,0),screen(u+.25,0),.013,5);
      b.rod(0x28262c,screen(u,1),screen(u+.25,1),.012,5);
    }
    if(dir===-1&&!wagon)continue;
    for(const j of dir===1?[0,1]:[0]) {
      const base=dir===1?-.771+.893*j:-.391;
      const blade=(t,offset)=>screen(base+t*.814,.079+t*.063,offset);
      for(let k=0;k<4;k++)b.rod(0x1a1a1e,blade(k*.25,.006),blade((k+1)*.25,.006),.008,4);
      b.rod(0x19191e,screen(base+.041,.007,.012),blade(.46,.017),.009,5);
      b.rod(0x222128,blade(.33,.011),blade(.547,.012),.013,5);
    }
  }
  b.box(tail,aft-.062,top-.084,0,.026,.011,.237);
  const antenna=wagon?-.997:-.854;
  b.oval(0x373439,antenna,top+.077,0,.111,.031,.046,0,0,0,7,3);
  b.rod(0x39343a,[antenna,top+.072,0],[antenna-.061,top+.146,0],.007,5);
}