import * as T from 'three';

// Consolidate static pieces as indexed vertex-coloured meshes. Most of the
// street's illumination varies much more slowly than the moving observer.
const cube = new T.BoxGeometry();
const presets = new Map();
function primitive(type, sides, rings) {
  const k = type + sides * 100 + rings;
  if (!presets.has(k)) presets.set(k, type !== 's'
    ? new T.CylinderGeometry(.5, .5, 1, sides, 1, type==='r')
    : new T.SphereGeometry(.5, sides, rings));
  return presets.get(k);
}
export function seedRandom(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
}
const pos = new T.Vector3(), norm = new T.Vector3();
const mt = new T.Matrix4(), nm = new T.Matrix3(), q = new T.Quaternion();
const euler = new T.Euler(), scale = new T.Vector3(), centre = new T.Vector3();
const up = new T.Vector3(0,1,0);
const tint = new T.Color();
const matte = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });

// Three's broad-phase sphere includes the whole avenue for a façade or
// crossing. A box test in the actual pass camera (including reflected
// cameras) can avoid an otherwise completely invisible static draw.
const clip=new T.Matrix4(),frustum=new T.Frustum();
function boundStreetMesh(mesh) {
  const g=mesh.geometry;
  const ranges=g.userData.nightRange, p=g.attributes.position.array, source=g.index.array;
  // Store a contiguous run of indices per quality sorted into 5.12 m
  // strips along X. The extra index memory saves many vertex shader
  // invocations without splitting into separate draw calls. Include all
  // three vertices in a strip's bounds, even across wide signs and cables.
  const slices=new Map();
  for(let i=0;i<source.length;i+=3){
    const x0=p[source[i]*3],x1=p[source[i+1]*3],x2=p[source[i+2]*3];
    const key=Math.floor((x0+x1+x2)/15.36);
    let strip=slices.get(key);
    if(!strip) {
      strip={key,box:new T.Box3(),index:[],count:[0,0,0]};
      slices.set(key,strip);
    }
    strip.index.push(source[i],source[i+1],source[i+2]);
    const level=i<ranges[0]?0:i<ranges[1]?1:2;
    strip.count[level]+=3;
    for(let j=i;j<i+3;j++)strip.box.expandByPoint(pos.fromArray(p,source[j]*3));
  }
  const byX=[...slices.values()].sort((a,b)=>a.key-b.key);
  const starts=[0,ranges[0],ranges[0]+ranges[1]];
  const index=new source.constructor(starts[2]+ranges[2]);
  const spans=[[],[],[]];
  for(let level=0;level<3;level++) {
    let n=starts[level];
    for(const strip of byX) {
      const count=strip.count[level]+(level>0?strip.count[0]:0)+(level>1?strip.count[1]:0);
      if(!count)continue;
      const end=n+count;
      spans[level].push({box:strip.box,start:n,end});
      for(let i=0;i<count;i++)index[n+i]=strip.index[i];
      n=end;
    }
  }
  g.setIndex(new T.BufferAttribute(index,1));
  g.userData.nightStart=starts;
  g.setDrawRange(starts[2],ranges[2]);
  let previousStart,previousCount;
  mesh.onBeforeRender=(_,scene,camera)=>{
    const range=g.drawRange;
    previousStart=range.start;
    previousCount=range.count;
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    frustum.setFromProjectionMatrix(clip);
    const level=starts.findIndex((s,i)=>s===previousStart&&ranges[i]===previousCount);
    if(level<0)return;
    let first=Infinity,last=0;
    for(const span of spans[level])if(frustum.intersectsBox(span.box)) {
      if(first===Infinity)first=span.start;
      last=span.end;
    }
    if(last)g.setDrawRange(first,last-first);
    else range.count=0;
  };
  mesh.onAfterRender=()=>g.setDrawRange(previousStart,previousCount);
}

// Pack the static index lists in coarse-to-fine order. The cheap setting
// drops small fittings far from accessible viewpoints throughout the
// lobby and arcade. Geometry and materials are shared at every setting.
export function structureDetail(parent) {
  const fixed=[];
  parent.traverse(m=>{
    if(m.geometry?.userData.nightRange)fixed.push(m.geometry);
  });
  let current=2;
  return (level=2)=>{
    if(level===current)return;
    current=level;
    for(const g of fixed)g.setDrawRange(g.userData.nightStart?.[level]??0,g.userData.nightRange[level]);
  };
}

function projected(x,y,z,w,h,d) {
  const dx=Math.max(0,Math.abs(x)-14),dy=Math.max(0,y-2.1),dz=Math.max(0,z-10);
  const dist2=dx*dx+dy*dy+dz*dz;
  const size=Math.max(w*h,w*d,h*d);
  if(size<.000064||size<.000037*dist2)return 2;
  // At 70% resolution long wires, gaskets and beads thinner than a
  // centimetre can otherwise turn into dashed lines from a few steps away.
  const breadth=Math.min(Math.max(w,h),Math.max(d,h),Math.max(d,w));
  if(size<.000411||size<.000348*dist2)return 1;
  if(Math.max(w,h,d)>.8&&breadth<.0214)return 1;
  return 0;
}

export class Batch {
  p = [];
  c = [];
  i = [];
  constructor(normal = false, staged = false) {
    this.n = normal ? [] : null;
    this.level=staged?[this.i,[],[]]:null;
  }
  // Geometry centred at x,y,z, with full extents w,h,d. Local Y rotates
  // towards positive XZ in the same sense as a standard three Object3D.
  solid(g, tintHex, x, y, z, w, h, d, yaw = 0, pitch = 0, roll = 0, shade = 1) {
    const first = this.p.length / 3;
    if (yaw?.isQuaternion) q.copy(yaw);
    else q.setFromEuler(euler.set(pitch, yaw, roll, 'YXZ'));
    mt.compose(centre.set(x, y, z), q, scale.set(w, h, d));
    nm.getNormalMatrix(mt);
    tint.set(tintHex);
    const { position, normal } = g.attributes;
    const raised=this.level&&Math.max(tint.r,tint.g,tint.b)<1.068;
    const lod=raised?projected(x,y,z,w,h,d):0;
    const target=lod?this.level[lod]:this.i;
    const box=this.level&&g===cube;
    const ix=g.index.array;
    for (let v = 0; v < position.count; v++) {
      pos.fromBufferAttribute(position, v).applyMatrix4(mt);
      norm.fromBufferAttribute(normal, v).applyNormalMatrix(nm);
      const lit = 1 + shade * (.36 * norm.y - .09 * norm.x - .13 * norm.z - .21);
      this.p.push(pos.x, pos.y, pos.z);
      this.c.push(tint.r * lit, tint.g * lit, tint.b * lit);
      if (this.n) this.n.push(norm.x,norm.y,norm.z);
      if(box&&v%4===0) {
        // For lower settings, also discard faces turned away from all
        // possible viewers, including those in the floor and door mirrors.
        const dx=norm.x*((norm.x>0 ? 16 : -16)-pos.x);
        const dy=norm.y*((norm.y>0 ? 3.5 : -3.5)-pos.y);
        const dz=norm.z*((norm.z>0 ? 12.5 : -12.5)-pos.z);
        const out=dx+dy+dz<-.001 ? this.level[2] : target;
        for(let k=v*1.5;k<v*1.5+6;k++)out.push(ix[k]+first);
      }
    }
    if(!box)for (let k=0;k<ix.length;k++)target.push(ix[k]+first);
  }
  box(...args) { this.solid(cube, ...args); }
  cylinder(col, x, y, z, r, h, sides = 16, pitch = 0, roll = 0, shade = 1) {
    this.solid(primitive('c', sides, 0), col, x, y, z, r * 2, h, r * 2, 0, pitch, roll, shade);
  }
  oval(col, x, y, z, w, h, d, yaw = 0, pitch = 0, roll = 0, sides = 10, rings = 6, shade = 1) {
    this.solid(primitive('s', sides, rings), col, x, y, z, w, h, d, yaw, pitch, roll, shade);
  }
  rod(col, a, b, radius, sides = 8, shade = 1) {
    pos.fromArray(a).sub(centre.fromArray(b));
    const distance = pos.length();
    q.setFromUnitVectors(up,pos.normalize());
    // Sectioned rails meet at their ends. Omit internal end caps.
    this.solid(primitive('r',sides,0),col,
      (a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,
      radius*2,distance,radius*2,q,0,0,shade);
  }
  quad(col, a, b, c, d) {
    const k = this.p.length / 3;
    this.p.push(...a, ...b, ...c, ...d);
    tint.set(col);
    for (let j = 0; j < 4; j++) this.c.push(tint.r, tint.g, tint.b);
    if (this.n) {
      pos.fromArray(b).sub(centre.fromArray(a));
      norm.fromArray(c).sub(centre);
      norm.crossVectors(pos,norm).normalize();
      for (let j=0; j<4; ++j) this.n.push(norm.x,norm.y,norm.z);
    }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  triangle(col,a,b,c) {
    const k=this.p.length/3;
    this.p.push(...a,...b,...c);
    tint.set(col);
    for(let i=0;i<3;i++)this.c.push(tint.r,tint.g,tint.b);
    if(this.n) {
      pos.fromArray(b).sub(centre.fromArray(a));
      norm.fromArray(c).sub(centre);
      norm.crossVectors(pos,norm).normalize();
      for(let i=0;i<3;i++)this.n.push(norm.x,norm.y,norm.z);
    }
    this.i.push(k,k+1,k+2);
  }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    if (this.n) g.setAttribute('normal', new T.Float32BufferAttribute(this.n,3));
    if(this.level) {
      const [lo,mid,hi]=this.level;
      g.setIndex(lo.concat(mid,hi));
      g.userData.nightRange=[lo.length,lo.length+mid.length,g.index.count];
    } else g.setIndex(this.i);
    return g;
  }
  mesh(parent, name, material = matte) {
    const m = new T.Mesh(this.geometry(), material);
    m.name = name;
    if(this.level&&m.geometry.index.count>24000)boundStreetMesh(m);
    parent.add(m);
    return m;
  }
}