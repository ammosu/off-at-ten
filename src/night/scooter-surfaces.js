import * as T from 'three';

// Explicit material tags share the indexed vehicle draw. Reserve negative
// red values below the body paint flag for non-metallic finishes.
export const skin=new T.Color(-5,0,0), vinyl=new T.Color(-6,0,0);
export const redGlass=new T.Color(-7,0,0), mirror=new T.Color(-8,0,0);
export const inset=0x151519, trim=0x28292d, graphite=0x49494c;
export const mix=(a,b,t)=>a+(b-a)*t;
export const power=(x,e)=>Math.sign(x)*Math.pow(Math.abs(x),e);
const tint=new T.Color();

// Tail lens datum measured from the saddle.
export const lampHeight=d=>d.seat+d.step-(d.type==='electric'?.112:d.type==='sport'?.118:d.type==='city'?.107:.117);

// A shape-preserving cubic through the measured stations. A conventional
// Catmull-Rom can overshoot the ground and the shoulder of a short panel.
export function curve(rows) {
  const last=rows.length-1;
  const slopes=rows.map((row,i)=>row.map((x,j)=>{
    const l=i?x-rows[i-1][j]:0, r=i<last?rows[i+1][j]-x:0;
    if(!i || i===last)return l+r;
    return l*r>0?2*l*r/(l+r):0;
  }));
  return t=>{
    const i=Math.max(0,Math.min(last-1,Math.floor(t))), a=rows[i], b=rows[i+1];
    const u=Math.min(1,Math.max(0,t-i)), w=u*(1-u), s=u*u*(3-2*u);
    return a.map((v,j)=>mix(v,b[j],s)+w*((1-u)*slopes[i][j]-u*slopes[i+1][j]));
  };
}

// Uniform cubic B-spline with linearly extended end poles. This
// interpolates the first and last stations and has continuous second
// derivatives between them. Use for reflected shapes, where a slope
// stop at each intermediate control point would kink a strip light.
export function fair(rows) {
  const m=rows.length-1;
  const extend=(a,b)=>a.map((x,k)=>2*x-b[k]);
  const p=[extend(rows[0],rows[1]),...rows,extend(rows[m],rows[m-1])];
  const memo=new Map();
  return u=>{
    if(memo.has(u))return memo.get(u);
    const i=Math.min(m-1,Math.max(0,Math.floor(m*u)));
    const t=m*u-i, s=1-t;
    const a=s*s*s/6, b=2/3-t*t+.5*t*t*t;
    const c=2/3-s*s+.5*s*s*s, d=t*t*t/6;
    const point=p[i].map((x,k)=>x*a+p[i+1][k]*b+p[i+2][k]*c+p[i+3][k]*d);
    memo.set(u,point);
    return point;
  };
}

const a=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),p=new T.Vector3();
// Shared grid, smooth normals on both sides of the closing seam. The
// painter may supply a function of (u,v) to shade sewn edges or recesses.
export function surface(b,col,nu,nv,point,flip=false,loop=false) {
  const base=b.p.length/3, width=loop?nv:nv+1;
  const at=(i,j)=>base+i*width+(j+width)%width;
  const fixed=typeof col!=='function';
  if(fixed)tint.set(col);
  for(let i=0;i<=nu;++i)for(let j=0;j<width;++j){
    const u=i/nu,v=j/nv;
    b.p.push(...point(u,v));
    if(!fixed)tint.set(col(u,v));
    b.c.push(tint.r,tint.g,tint.b);
  }
  for(let i=0;i<=nu;++i)for(let j=0;j<width;++j){
    const k=at(i,j), next=at(i,j+1), prev=at(i,j-1);
    a.fromArray(b.p,i===nu?k*3:(k+width)*3).sub(p.fromArray(b.p,i?(k-width)*3:k*3));
    c.fromArray(b.p,!loop&&j===nv?k*3:next*3).sub(p.fromArray(b.p,!loop&&!j?k*3:prev*3));
    n.crossVectors(a,c).normalize();
    if(flip)n.negate();
    b.n.push(n.x,n.y,n.z);
    if(i&&(loop||j<nv)) {
      if(flip)b.i.push(k-width,next,k,k-width,next-width,next);
      else b.i.push(k-width,k,next,k-width,next,next-width);
    }
  }
  return at;
}

// A span on a distant mesh may cover almost half of a rolled edge.
// Use tangents of the mould itself for the polished surfaces so switching
// levels changes the silhouette tolerance but not the reflected light.
export function smoothSurface(b,col,nu,nv,point,flip=false,loop=false) {
  const at=surface(b,col,nu,nv,point,flip,loop);
  const h=.000125;
  for(let i=0;i<=nu;i++)for(let j=0;j<(loop?nv:nv+1);j++) {
    const u=i/nu,v=j/nv;
    a.fromArray(point(Math.min(u+h,1),v)).sub(p.fromArray(point(Math.max(0,u-h),v)));
    c.fromArray(point(u,loop?v+h:Math.min(1,v+h))).sub(p.fromArray(point(u,loop?v-h:Math.max(0,v-h))));
    n.crossVectors(a,c).normalize();
    if(flip)n.negate();
    n.toArray(b.n,at(i,j)*3);
  }
  return at;
}

// Each section gives distance along the mould, upper and lower extent,
// half width and exponent of the superellipse. For rising moulds (Y) the
// upper extent is the forward Z coordinate. Sampling a second time puts
// a crease, piping or lamp on exactly the same curved control surface.
export function mould(b,col,axis,rows,count,parts=1,polished=false) {
  const last=rows.length-1;
  const stations=polished?fair(rows):curve(rows);
  const path=polished?t=>stations(t/last):stations;
  const sample=(t,angle,depth=0)=>{
    const [station,top,bottom,r,e,x=0]=path(t);
    const sine=power(Math.sin(angle),e), cosine=power(Math.cos(angle),e);
    const side=x+sine*(r+depth);
    const h=mix(bottom,top,.5+.5*cosine)+Math.sign(top-bottom)*depth*cosine;
    return axis==='z'?[side,h,station]:[side,station,h];
  };
  // Fractional density preserves both end stations on distant casts.
  const steps=Math.max(1,Math.round(last*parts));
  const grid=polished?smoothSurface:surface;
  const index=grid(b,col,steps,count,(u,v)=>sample(last*u,Math.PI*2*v),false,true);
  for(let j=1;j<count-1;++j)b.i.push(
    index(0,0),index(0,j),index(0,j+1),
    index(steps,0),index(steps,j+1),index(steps,j));
  return sample;
}

// Elliptical sections perpendicular to the tangent. A single continuous
// sweep avoids the broken elbows of straight pieces of tubing.
export function sweep(b,col,rows,radius,sides=6,parts=1) {
  const path=curve(rows), last=rows.length-1;
  const axis=new T.Vector3(), up=new T.Vector3(), right=new T.Vector3();
  let centre, r, h;
  surface(b,col,last*parts,sides,(u,v)=>{
    if(v===0) {
      const t=u*last;
      centre=path(t); r=centre[3]??radius; h=centre[4]??r;
      axis.fromArray(path(t+.02)).sub(up.fromArray(path(t-.02))).normalize();
      if(!u)right.set(0,Math.abs(axis.y)<.94?1:0,Math.abs(axis.y)<.94?0:1);
      up.crossVectors(right,axis).normalize();
      right.crossVectors(axis,up).normalize();
    }
    const t=v*Math.PI*2;
    return p.fromArray(centre).addScaledVector(up,r*Math.cos(t)).addScaledVector(right,-h*Math.sin(t)).toArray();
  },false,true);
}

// Rigid local pose for a group of features, including their normals.
export function movePart(b,first,[x,y,z],yaw,pitch=0,roll=0) {
  const rot=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
  const translation=new T.Vector3(x,y,z);
  for(let i=first*3;i<b.p.length;i+=3) {
    p.fromArray(b.p,i).applyQuaternion(rot).add(translation).toArray(b.p,i);
    p.fromArray(b.n,i).applyQuaternion(rot).toArray(b.n,i);
  }
}
