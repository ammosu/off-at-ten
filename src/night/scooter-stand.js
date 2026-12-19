import {trim,graphite,sweep} from './scooter-surfaces.js';

// Bend in local coordinates once per parked variant, before instancing.
// Fork and bars turn together. Their pivots lie at different heights on
// the same raked steering tube. The centre stand unloads the rear tyre.
function rotate(b,first,last,u,v,angle,cu=0,cv=0) {
  const c=Math.cos(angle),s=Math.sin(angle);
  for(const a of [b.p,b.n]) {
    const x=a===b.p?cu:0,y=a===b.p?cv:0;
    for(let i=first*3;i<last*3;i+=3){
      const p=a[i+u]-x, q=a[i+v]-y;
      a[i+u]=x+c*p-s*q;
      a[i+v]=y+s*p+c*q;
    }
  }
}

function contact(b,front) {
  let touch=[0,Infinity,0];
  for(let i=0;i<b.p.length;i+=3){
    if(b.c[i]!==-2 || (b.p[i+2]<0)!==front || b.p[i+1]>=touch[1])continue;
    touch=[b.p[i],b.p[i+1],b.p[i+2]];
  }
  return touch;
}

export function parkOnStand(b,d,lod,options) {
  const side=options.stand==='side';
  const yaw=options.turn??(side?.5:0);
  for(const [first,last] of b.steer) {
    const pivot=first===0?d.front+.043:-.415;
    rotate(b,first,last,0,2,-yaw,0,pivot);
  }
  const count=b.p.length/3;
  if(side)rotate(b,0,count,0,1,.115);
  const front=contact(b,true), rear=contact(b,false);
  const lift=side?0:.024;
  const pitch=Math.atan2(rear[1]-front[1]-lift,rear[2]-front[2]);
  rotate(b,0,count,1,2,pitch);
  const base=contact(b,true)[1];
  for(let k=1;k<b.p.length;k+=3)b.p[k]-=base;
  const feet=[];
  if(side) {
    const heel=[-.232,.014,.147];
    sweep(b,graphite,[[-.164,.175,.105],[-.17,.141,.119],heel],.013,6);
    b.box(trim,-.234,.006,.149,.055,.012,.06,.27);
    if(lod) {
      b.rod(trim,[-.222,.043,.146],[-.265,.032,.22],.006,5);
      b.rod(graphite,[-.16,.172,.165],[-.209,.066,.145],.006,5);
    }
    feet.push(heel);
  } else {
    for(const s of [-1,1]){
      const heel=[s*.125,.012,.296];
      feet.push(heel);
      sweep(b,trim,[[s*.098,.214,.346],[s*.101,.172,.333],heel],.014,lod?7:5);
      b.box(graphite,s*.125,.006,.295,.039,.012,.068);
    }
    b.rod(trim,[-.118,.078,.312],[.118,.078,.312],.011,6);
    if(lod) {
      sweep(b,trim,[[-.106,.076,.308],[-.165,.031,.342],[-.202,.019,.393],[-.215,.023,.413]],.011,6);
      b.rod(graphite,[-.191,.029,.412],[-.239,.029,.412],.011,6);
    }
  }
  b.contacts={front:contact(b,true),rear:contact(b,false),feet};
}
