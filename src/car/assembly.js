import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Distant copies in the mirror tunnel are sub-pixel for fine features
// such as lock barrels, screw heads and the keycap edge profile.
export function inMirrors(parent, full, simple) {
  const detail = new THREE.LOD();
  detail.add(full);
  if (simple) detail.add(simple);
  detail.update = camera => {
    const far = camera.userData.mirrorDepth >= 3;
    full.visible = !far;
    if (simple) simple.visible = far;
  };
  parent.add(detail);
}

// Small pieces share a draw call per finish. Keep articulated pieces and mirror
// panes independent, so each can move or be culled for a reflected camera.
export function assembly(parent) {
  const batches = new Map();
  const solids = new Map();
  const fine = new WeakSet();
  const proxy = new WeakMap();
  function detail(full, simple) {
    fine.add(full);
    if (simple) proxy.set(full,simple);
    return full;
  }
  function solid(color) {
    if (color.isMaterial) return color;
    if (!solids.has(color)) solids.set(color, new THREE.MeshBasicMaterial({ color }));
    return solids.get(color);
  }
  function part(geometry, finish, x, y, z, rx = 0, ry = 0, rz = 0) {
    const material = solid(finish);
    if (!batches.has(material)) batches.set(material, []);
    geometry.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    batches.get(material).push(geometry);
    return geometry;
  }
  function box(finish, w, h, d, ...at) {
    return part(new THREE.BoxGeometry(w, h, d), finish, ...at);
  }
  function plane(finish, w, h, ...at) {
    return part(new THREE.PlaneGeometry(w, h), finish, ...at);
  }
  function rod(finish, radius, length, ...at) {
    return part(new THREE.CylinderGeometry(radius, radius, length, 32), finish, ...at);
  }
  function flush() {
    for (const [material, parts] of batches) {
      const mesh = arr => new THREE.Mesh(arr.length === 1 ? arr[0] : mergeGeometries(arr), material);
      const full = mesh(parts);
      if (parts.some(geo => fine.has(geo))) {
        const low = parts.map(geo => fine.has(geo) ? proxy.get(geo) : geo).filter(Boolean);
        inMirrors(parent,full,low.length ? mesh(low) : null);
      } else parent.add(full);
    }
    batches.clear();
  }
  return { parent, solid, box, plane, rod, part, flush, detail };
}

export function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
