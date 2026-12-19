import {alloy,paint,smoked,tail} from './bodywork.js';
import {mix,curve,surface,sweep,inset} from './scooter-surfaces.js';

// Lower rail X, upper rail X, upper rail Y and roof half-width. Keep
// the door posts on the same stations as the reveals below the glass.
export function glazing(b,wagon,coarse,belt,width) {
  const rail=curve(wagon?[
    [-2.054,-1.827,1.435,.672],[-1.789,-1.668,1.475,.699],
    [-1.499,-1.392,1.493,.719],[-1.367,-1.19,1.498,.722],
    [-.689,-.666,1.501,.724],[-.146,-.178,1.495,.719],
    [.404,.172,1.479,.705],[.865,.324,1.461,.691],[1.135,.418,1.412,.674]
  ]:[
    [-1.761,-1.039,1.344,.647],[-1.584,-.964,1.386,.666],
    [-1.452,-.872,1.416,.689],[-1.367,-.77,1.439,.702],
    [-.689,-.56,1.453,.713],[-.146,-.176,1.447,.711],
    [.404,.138,1.43,.701],[.865,.285,1.409,.679],[1.135,.39,1.367,.656]
  ]);
  const side=(t,v,s,d=0)=>{
    const [a,c,h,r]=rail(t), bow=v*(1-v);
    return [mix(a,c,v),mix(belt(a)-.011,h,v),
      s*(mix(width(a)-.101,r,v)+.078*bow+d)];
  };
  const roof=(t,f)=>{
    const [x,y,r]=side(t,1,1);
    const bend=(t-4)/4;
    const arc=1-f*f;
    return [x+.102*bend*arc,y+arc*(.073+.024*f*f+.065*f**6),r*f];
  };

  const nx=coarse?8:16, nz=coarse?6:16;
  surface(b,paint,nx,nz,(u,v)=>roof(8*u,2*v-1),true);
  for(const s of [-1,1]) {
    const pane=(col,lo,hi,bottom,top,depth,k=nx,n=1)=>
      surface(b,col,k,n,(u,v)=>side(mix(lo,hi,u),mix(bottom,top,v),s,depth),s<0);
    pane(smoked,0,8,0,1,0,nx,coarse?2:5);
    // Fold the rail over the tinted edge of the roof.
    surface(b,paint,nx,1,(u,v)=>side(8*u,1,s,.015*v),s>0);
    pane(inset,0,8,.003,.082,.011);
    pane(alloy,0,8,.053,.079,.016);
    pane(inset,0,8,.899,1,.008);
    pane(paint,0,8,.941,1,.015);
    for(const [a,c,col] of [[0,wagon?.551:1.38,wagon?inset:paint],
      [wagon?2.776:2.827,3.049,inset],[4.91,5.139,inset],[7.414,8,paint]]) {
      const outer=a===0||c===8;
      // Return each pillar into the roof rail, with a rounded upper
      // corner. A slim gasket follows the inside of this aperture.
      const post=(u,v,seal)=> {
        const t=mix(a,c,u);
        const arc=v**5*(a===0?.47*(t/c):c===8?-.428*(1-u):0);
        return side(t+arc,mix(outer?.016:.058,.933,v),s,seal?.017:.014);
      };
      surface(b,col,coarse?1:4,coarse?3:7,(u,v)=>post(u,v,false),s<0);
      if(!coarse&&outer){
        const line=Array.from({length:9},(_,i)=>post(c===8?0:1,i/8,true));
        sweep(b,inset,line,.009,5);
      }
    }
    if(coarse)continue;
    for(const t of [4.874,5.159]){
      pane(0x18191c,t-.046,t+.039,.077,.93,.016,1,6);
    }
    // The triangular mirror mount lies on the glass, ahead of the door.
    surface(b,inset,4,1,(u,v)=>side(mix(6.14,7.49,u),.076+v*(.019+.322*u),s,.023),s<0);
    if(wagon) {
      const bars=Array.from({length:11},(_,i)=>roof(.659+i*.571,s*.788));
      for(const p of bars)p[1]+=.022;
      sweep(b,0x3b393c,bars,.017,6);
      for(const i of [0,10])b.oval(inset,...bars[i],.158,.054,.052,0,0,0,8,4);
    }
  }

  for(const dir of [-1,1]) {
    const t=dir>0?8:0;
    const glass=(f,v,d=0)=>{
      const [x,y,r]=side(t,v,1),[,h]=roof(t,f);
      const arc=1-f*f;
      const bow=.091*v*(1-v);
      return [x+dir*(arc*(.099+.003*v+bow)+d),y+mix(.022*arc,h-side(t,1,1)[1],v)+bow*arc+d,r*f];
    };
    const strip=(col,lo,hi,d=0,n=1)=>
      surface(b,col,nz,n,(u,v)=>glass(2*u-1,mix(lo,hi,v),d),dir>0);
    strip(smoked,0,1,0,coarse?2:6);
    strip(inset,0,.097,.008);
    strip(inset,.93,1,.006);
    strip(paint,.966,1,.009);
    for(const s of [-1,1]){
      const col=dir>0||!wagon?paint:inset;
      surface(b,col,1,coarse?2:7,(u,v)=>glass(s*(.95+.05*u),v,.01),s*dir>0);
      if(!coarse){
        const seam=Array.from({length:7},(_,i)=>glass(s,.022+.928*i/6,.004));
        sweep(b,col,seam,.023,6);
      }
    }
    if(dir<0) {
      if(wagon) {
        // A shallow overhang at the rear of the long roof.
        surface(b,paint,nz,3,(u,v)=>{
          const f=u*2-1;
          const [x,y,r]=roof(0,f);
          return [x-.125*v*(1.02-.94*f*f),y+.014*Math.sin(v*Math.PI),r];
        });
      }
      const stop=f=>glass(f,.89,.017);
      b.rod(tail,stop(-.207),stop(.207),.012,5,0);
    }
    if(coarse||dir<0&&!wagon)continue;
    for(const origin of dir>0?[-.821,.013]:[-.499]) {
      const blade=Array.from({length:7},(_,j)=>glass(origin+j*.132,.077+j*.007,.021));
      sweep(b,0x1f1f23,blade,.009,4);
      b.rod(inset,glass(origin+.053,.033,.011),blade[3],.01,5);
    }
  }
  if(!coarse) {
    const antenna=roof(wagon?2.5:3.067,0);
    b.oval(0x343335,...antenna,.14,.049,.058,0,0,0,9,4);
    b.rod(0x1d1c20,antenna,[antenna[0]-.086,antenna[1]+.093,0],.007,5);
  }
}
