import {Color} from 'three';
import {alloy,spokes} from './bodywork.js';

const tau=2*Math.PI, height=.334;
const {sin,cos}=Math;

// Local +X is forward. Axial stations are unsigned distances from the
// car centreline. Mirror the winding as well as Z on the far side.
function wheel(b,x,side,coarse) {
  const point=(r,a,z)=>[x+r*cos(a),height+r*sin(a),side*z];
  const quad=(col,a,c,d,e)=>side>0?b.quad(col,a,c,d,e):b.quad(col,e,d,c,a);
  const n=coarse?20:36;

  // [axial station, radius, optional tint]. Traverse the tyre from the
  // inboard bead across the tread, returning through the barrel. The
  // normal bisects the profile turns even at a short milled chamfer.
  function turn(col,profile,sides=n) {
    const start=b.p.length/3;
    const slopes=profile.slice(1).map(([z,r],i)=>{
      const dz=z-profile[i][0],dr=r-profile[i][1],len=Math.hypot(dz,dr);
      return [dz/len,-dr/len];
    });
    for(let i=0;i<profile.length;i++) {
      const [z,r,tint=col]=profile[i],color=new Color(tint);
      const lo=slopes[i-1]??slopes[0],hi=slopes[i]??lo;
      const nr=lo[0]+hi[0],nz=lo[1]+hi[1],len=Math.hypot(nr,nz);
      for(let j=0;j<sides;j++) {
        const a=tau*j/sides;
        b.p.push(...point(r,a,z));
        b.n.push(nr*cos(a)/len,nr*sin(a)/len,side*nz/len);
        b.c.push(color.r,color.g,color.b);
        if(!i)continue;
        const u=start+(i-1)*sides+j,v=start+(i-1)*sides+(j+1)%sides;
        if(side>0)b.i.push(u,v,v+sides,u,v+sides,u+sides);
        else b.i.push(u,v+sides,v,u,u+sides,v+sides);
      }
    }
  }
  function face(col,r,z,sides) {
    const centre=point(0,0,z);
    for(let j=0;j<sides;j++)
      b.triangle(col,centre,point(r,side*tau*j/sides,z),point(r,side*tau*(j+1)/sides,z));
  }

  // 208 mm section on a 17 inch bead seat. Two water channels break
  // the crown, with a dirtier grey on the lands touching the road.
  const tread=0x353337,groove=0x131217;
  turn(0x211f24,coarse?[
    [.686,.218],[.671,.279],[.701,height,tread],
    [.849,height,tread],[.879,.279],[.864,.218]
  ]:[
    [.686,.218],[.671,.276],[.682,.317],[.699,.332,tread],
    [.735,height,tread],[.741,.329,groove],[.747,height,tread],
    [.803,height,tread],[.809,.329,groove],[.815,height,tread],
    [.851,.332,tread],[.868,.317],[.879,.276],[.876,.246],
    [.877,.241,0x323037],[.874,.237],[.864,.218]
  ]);
  turn(alloy,coarse?[[.864,.218],[.855,.198]]:[
    [.864,.218],[.868,.213],[.865,.205],[.855,.198]
  ]);
  turn(0x38363a,[[.855,.198],[.686,.198],[.686,.218]]);

  // The rotor is larger up front. Keep the caliper fixed to the upright
  // as the cast spokes and the five lug heads pass in front of it.
  const rotor=x>0?.153:.139;
  if(coarse) {
    face(0x68666a,rotor,.781,16);
    face(0x343036,.091,.805,12);
  } else {
    face(0x28272b,rotor+.012,.747,24);
    turn(0x939093,[[.755,rotor,0x4d4b4d],[.781,rotor],
      [.781,.094],[.804,.088,0x434146],[.804,.058,0x434146]],24);
    const arc=x>0?Math.PI-.19:.32;
    let prev;
    for(let i=-2;i<=2;i++){
      const a=arc+.215*i,span=Math.abs(i)===2?.019:.032;
      const outer=rotor+span-.006,inner=rotor-span-.006;
      const ring=[[outer,.75],[outer,.795],[outer-.008,.809],
        [inner+.007,.805],[inner,.795],[inner,.75]].map(([r,z])=>point(r,a,z));
      if(prev)for(let k=0;k<6;k++) {
        const next=(k+1)%6;
        quad(k===2?0x797575:0x585354,prev[k],ring[k],ring[next],prev[next]);
      }
      if(Math.abs(i)===2)for(let k=1;k<5;k++){
        const j=side*i<0?k:6-k;
        b.triangle(0x4c494a,ring[0],ring[j],ring[j+(side*i<0?1:-1)]);
      }
      prev=ring;
    }
    // Spring across the face of the sliding jaw, seated on two pins.
    const clip=angle=>point(rotor+.001,arc+angle,.81);
    for(const sign of [-1,1]){
      b.cylinder(0x353437,...clip(sign*.235),.006,.008,5,Math.PI/2);
      b.rod(0xb7b2ae,clip(sign*.235),point(rotor-.014,arc,.812),.002,4);
    }
  }

  // The hub sits back from a shallow crown. Each pair shares a root,
  // then divides into two chamfered fingers just clear of the rotor.
  const phase=x>0?.19:.73;
  for(let i=0;i<5;i++){
    const a=phase+tau*i/5;
    for(const fork of [-1,1]){
      const p=(r,angle,z)=>point(r,a+fork*angle,z);
      const panel=(u,v,w,t)=>fork>0?quad(spokes,u,v,w,t):quad(spokes,t,w,v,u);
      if(coarse) {
        panel(p(.052,0,.84),p(.203,.131,.854),p(.203,.293,.854),p(.052,.46,.84));
        continue;
      }
      let prev;
      const sections=[[.051,0,.435,.839],[.093,0,.269,.858],
        [.148,.111,.265,.87],[.206,.157,.296,.854]];
      for(const [r,lo,hi,z] of sections) {
        const bevel=.0035/r;
        const row=[p(r,lo,.821),p(r,lo,z-.005),p(r,lo+bevel,z),
          p(r,hi-bevel,z+.002),p(r,hi,z-.004),p(r,hi,.821)];
        if(prev)for(let j=lo===0?1:0;j<6;j++){
          const next=(j+1)%6;
          panel(prev[j],row[j],row[next],prev[next]);
        }
        prev=row;
      }
    }
    if(!coarse){
      const lug=point(.051,a+Math.PI/5,.846);
      b.cylinder(spokes,...lug,.009,.014,6,Math.PI/2,0,0);
    }
  }
  face(0x444248,.067,.841,coarse?12:20);
  if(!coarse) {
    turn(0x5d5b5d,[[.804,.058],[.817,.067],[.841,.067]],20);
    turn(alloy,[[.841,.035],[.848,.03]],20);
    face(0x79787b,.03,.848,20);
  }
}

export function wheels(batch,coarse=false) {
  for(const axle of [-1.445,1.445])for(const side of [-1,1])wheel(batch,axle,side,coarse);
}
