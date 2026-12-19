import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const painted = new THREE.MeshBasicMaterial({ vertexColors:true });
export function group(parent) {
  const g = new THREE.Group();
  parent.add(g);
  return g;
}

// Bundle stationary parts by finish, with a single shared vertex-colour batch
// for the smaller fittings. Positions are local to a landing or the car.
export function builder(parent) {
  const batches = new Map();
  function add(g, m, x, y, z, rx=0, ry=0, rz=0) {
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    if (!m.isMaterial) {
      const c = new THREE.Color(m), n = g.getAttribute('normal');
      const a = new Float32Array(n.count*3);
      for(let i=0; i<n.count; ++i) {
        const k = Math.max(.42, .88 + n.getY(i)*.23 + n.getZ(i)*.08 - n.getX(i)*.13);
        a.set([c.r*k, c.g*k, c.b*k], i*3);
      }
      g.setAttribute('color',new THREE.BufferAttribute(a,3));
      m = painted;
    }
    if(!batches.has(m)) batches.set(m,[]);
    batches.get(m).push(g);
    return g;
  }
  function box(m,w,h,d,...at){return add(new THREE.BoxGeometry(w,h,d),m,...at)}
  function plane(m,w,h,...at){return add(new THREE.PlaneGeometry(w,h),m,...at)}
  function rod(m,r,h,...at){return add(new THREE.CylinderGeometry(r,r,h,20),m,...at)}
  function flush() {
    const meshes = [];
    for(const [m,gs] of batches) {
      const indexed=gs.every(g=>g.index);
      const parts=indexed?gs:gs.map(g=>g.index?g.toNonIndexed():g);
      const mesh = new THREE.Mesh(parts.length===1 ? parts[0] : mergeGeometries(parts),m);
      parent.add(mesh);
      meshes.push(mesh);
    }
    batches.clear();
    return meshes;
  }
  return {add,box,plane,rod,flush,parent};
}

export function canvasMap(w,h,fn) {
  const source = document.createElement('canvas');
  source.width=w; source.height=h;
  fn(source.getContext('2d'),w,h);
  const m = new THREE.CanvasTexture(source);
  m.anisotropy=8;
  m.colorSpace=THREE.SRGBColorSpace;
  return m;
}

export function print(w,h,fn,opts={}) {
  return new THREE.MeshBasicMaterial({map:canvasMap(w,h,fn), ...opts});
}
