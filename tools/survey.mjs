// Offline bundle adjustment for stills measured on a 360 x 640 grid.
// No images are read by this code or included in the client. Each sighting
// has a standard deviation in pixels. The priors hold scale and resolve
// ambiguous poses such as a wall that nearly fills the picture.
const { sin, cos, tan }=Math;
const rad=Math.PI/180;

export function project([x,y,z,a,b,c],fov=68) {
  const cy=cos(a*rad), sy=sin(a*rad), cp=cos(b*rad), sp=sin(b*rad), cr=cos(c*rad), sr=sin(c*rad);
  const f=320/tan(fov*rad/2);
  return ([X,Y,Z])=>{
    const xx=X-x, yy=Y-y, zz=Z-z;
    const dx=cy*xx-sy*zz, dz=sy*xx+cy*zz;
    const dy=cp*yy+sp*dz, depth=sp*yy-cp*dz;
    return [180+f*(cr*dx+sr*dy)/depth,320-f*(cr*dy-sr*dx)/depth];
  };
}

// Damped Gauss-Newton in normalized coordinates. Cache nonzero derivatives
// by row so each image contributes to only its own camera block and the
// small set of object dimensions shared across all cameras.
export function fit(fn,prior,iterations=24) {
  const keys=Object.keys(prior), n=keys.length;
  const d=new Float64Array(n);
  const unscale=v=>Object.fromEntries(keys.map((name,i)=>{
    const [centre,dev]=prior[name];
    return [name,centre+v[i]*dev];
  }));
  const residual=v=>fn(unscale(v)).concat(...v);
  let mu=.1;
  const rss=r=>r.reduce((s,v)=>s+v*v,0);
  let res=residual(d),score=rss(res);
  for(let it=0;it<iterations;it++) {
    const J=Array.from(res,()=>[]);
    for(let i=0;i<n;i++) {
      d[i]+=1e-6;
      const tmp=residual(d);
      d[i]-=1e-6;
      for(let k=0;k<res.length;k++) {
        if(tmp[k]!==res[k]) J[k].push(i,(tmp[k]-res[k])*1e6);
      }
    }
    const R=Array.from(d,()=>new Float64Array(n+1));
    for(let k=0;k<res.length;k++) {
      const row=J[k];
      for(let j=0;j<row.length;j+=2) {
        const r=R[row[j]],dz=row[j+1];
        r[n]-=dz*res[k];
        for(let l=0;l<row.length;l+=2) r[row[l]]+=dz*row[l+1];
      }
    }
    for(let i=0;i<n;i++) {
      const ri=R[i];
      ri[i]+=mu;
      const a=ri[i];
      for(let k=i;k<=n;k++) ri[k]/=a;
      for(let j=i+1;j<n;j++) {
        const rj=R[j],b=rj[i];
        if(b===0) continue;
        for(let k=i;k<=n;k++) rj[k]-=b*ri[k];
      }
    }
    const step=new Float64Array(n);
    for(let i=n-1;i>=0;i--) {
      let sum=R[i][n];
      for(let j=i+1;j<n;j++) sum-=R[i][j]*step[j];
      step[i]=sum;
    }
    const candidate=d.map((v,i)=>v+step[i]);
    const test=residual(candidate), next=rss(test);
    if(next<score) {
      mu=Math.max(.0001,mu*.3);
      res=test; d.set(candidate);
      if(score-next<1e-6) break;
      score=next;
    } else mu*=10;
  }
  return {values:unscale(d),score,res};
}

// A location is a measured point, a point on a line (only signed normal
// distance counts), or the centre, width and height of a fixture.
export function losses(measures,geometry,cam,fov=68,weight=2.3) {
  const screen=project(cam,fov);
  const out=[];
  for(const [name,xy] of Object.entries(measures)) {
    const shape=geometry[name];
    if(!shape) throw Error('No landmark '+name);
    const [u,v]=screen(shape);
    if(!Number.isFinite(u+v)) throw Error('Non-finite '+name);
    if(shape.length===6) {
      const [a,b]=screen(shape.slice(3));
      const dx=a-u,dy=b-v;
      for(let k=0;k<xy.length;k+=2) out.push(((xy[k]-u)*dy-(xy[k+1]-v)*dx)/Math.hypot(dx,dy)/weight);
    } else {
      out.push((u-xy[0])/weight,(v-xy[1])/weight);
      if(xy.length>=4) {
        const [x,y,z,w,h]=shape;
        const left=screen([x-w/2,y,z]),right=screen([x+w/2,y,z]);
        const top=screen([x,y+h/2,z]),bottom=screen([x,y-h/2,z]);
        out.push((Math.hypot(left[0]-right[0],left[1]-right[1])-xy[2])/weight);
        out.push((Math.hypot(top[0]-bottom[0],top[1]-bottom[1])-xy[3])/weight);
      }
    }
  }
  return out;
}

// Intersect the ray through a measurement with one axis-aligned plane.
// The same 360 x 640 convention is used by project and all fit scripts.
// Example: pointOn(keys[0], 64)(u, v, 1, 0) measures the floor.
export function pointOn([x,y,z,a,b,c], fov=68) {
  const cy=cos(a*rad), sy=sin(a*rad), cp=cos(b*rad), sp=sin(b*rad), cr=cos(c*rad), sr=sin(c*rad);
  const centre=[x,y,z];
  const focal=320/tan(fov*rad/2);
  return (u,v,axis=1,offset=0)=>{
    const X=(u-180)/focal, Y=(320-v)/focal;
    const dx=cr*X-sr*Y, yy=sr*X+cr*Y;
    const dy=cp*yy+sp, dz=sp*yy-cp;
    const ray=[cy*dx+sy*dz,dy,-sy*dx+cy*dz];
    const t=(offset-centre[axis])/ray[axis];
    if(!Number.isFinite(t)||t<0)return null;
    return centre.map((pos,i)=>pos+ray[i]*t);
  };
}

