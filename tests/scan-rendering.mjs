import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';
import { people } from '../src/visitor/scan.js';
import { outsole } from '../src/visitor/grounding.js';
import { poseBounds } from '../src/visitor/bounds.js';
import { reflectanceGuide } from '../src/visitor/reflectance.js';
import { cavity } from '../src/visitor/cavity.js';
import { floorLight } from '../src/visitor/illumination.js';
import { floorY } from '../src/dimensions.js';
import { NIGHT } from '../src/night/plan.js';

// Two adjacent UV islands. Keep the colour edge while smoothing
// a small light spot on the neutral cloth, preserving the source map.
const w = 48, h = 16;
const rgba = new Uint8Array(w*h*4);
for (let i=0;i<w*h;i++)
  rgba.set(i%w<w/2 ? [180,136,119,255] : [193,193,193,255],4*i);
const spot = 8*w+36;
rgba.set([211,211,211,255],4*spot);
const copy = rgba.slice();
const guide = reflectanceGuide(rgba,w,h);
assert.deepEqual(rgba,copy);
for (let y=0;y<h;y++) {
  const right = 2*(y*w+w/2);
  assert.ok(Math.abs(guide[right-2]-144)<=1 && guide[right-1]===255);
  assert.ok(Math.abs(guide[right]-193)<=1 && guide[right+1]===0);
}
assert.ok(Math.abs(guide[2*spot]-193)<=1);

// A fold blocks both sides of the seam, only on inward-facing surfaces.
const positions = [0,.5,0, .012,.5,0, 0,.512,0, 0,.5,.009, .012,.5,.009, 0,.512,.009];
const normals = [0,0,1, 0,0,1, 0,0,1, 0,0,-1, 0,0,-1, 0,0,-1];
const triangles = [0,1,2,3,5,4];
const fold = cavity(positions,normals,triangles);
for (let i=0;i<6;i++) {
  assert.ok(fold[4*i+3]>0 && fold[4*i+3]<1);
  // The two surfaces see an obstruction in opposite directions.
  assert.ok(fold[4*i+2]*normals[3*i+2]>0);
}
assert.ok(cavity(positions,normals.map(n=>-n),triangles).every(v=>v===0));

// The floor shadow follows a continuous field through both thresholds.
// The same closed car should receive identical light on every storey.
function light(z,ground,door=1) {
  const v = new T.Vector4();
  floorLight(v,-.23,z,ground,door);
  assert.ok(v.toArray().every(Number.isFinite) && v.z>0 && v.w>0 && v.w<1);
  return v;
}
const deck = floorY(10);
assert.ok(light(-1,deck,0).equals(light(-1,0,0)));
for (const base of [0,deck]) {
  let prev = light(-1.5,base);
  for (let z=-1.499;z<NIGHT.glass+3;z+=.001) {
    const next = light(z,base);
    assert.ok(next.clone().sub(prev).length()<.003);
    prev = next;
  }
}

// The local scans are optional. If present, exercise their real weights,
// skeletons and animated bounds in Node without a DOM or an image decoder.
const loader = new GLTFLoader();
loader.register(()=>({name:'headless',loadMaterial:async()=>new T.MeshBasicMaterial()}));
for (const [id,{url,height}] of Object.entries(people)) {
  const path = new URL('../'+url,import.meta.url);
  if (!existsSync(path)) continue;
  const b = readFileSync(path);
  const {scene,animations} = await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');
  let mesh;
  scene.traverse(node=>{if (node.isSkinnedMesh) mesh=node});
  const bounds = poseBounds(mesh);
  const pads = outsole(mesh,id,height);
  scene.scale.setScalar(height);
  scene.rotation.y = Math.PI/2;
  scene.position.set(-1,deck+.05,1.1);
  scene.updateMatrixWorld(true);
  bounds();
  pads.update(deck);
  const v = new T.Vector3();
  const count = mesh.geometry.attributes.position.count;
  const bottom = [Infinity,Infinity];
  for (let i=0;i<count;i++) {
    mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
    const side = v.x<scene.position.x ? 0 : 1;
    bottom[side] = Math.min(bottom[side],v.y-deck);
  }
  const rest = pads.sole.map(p=>p.clone());
  for (let side=0;side<2;side++) {
    const strip = rest.slice(4*side,4*side+4);
    assert.ok(strip.every(p=>p.w>.01 && p.w<.08));
    assert.ok(Math.abs(Math.min(...strip.map(p=>p.z))-bottom[side])<.002);
  }
  scene.position.add(new T.Vector3(.15,.075,-.2));
  scene.updateMatrixWorld(true);
  pads.update(deck);
  pads.sole.forEach((s,i)=>{
    const delta = s.clone().sub(rest[i]);
    assert.ok(delta.sub(new T.Vector4(.15,-.2,.075,0)).length()<1e-5);
  });

  const mixer = new T.AnimationMixer(scene);
  for (const clip of animations) {
    const action = mixer.clipAction(clip).play();
    for (let k=0;k<8;k++) {
      mixer.setTime(clip.duration*k/8);
      scene.updateMatrixWorld(true);
      bounds();
      for (let i=0;i<count;i++) {
        mesh.getVertexPosition(i,v);
        assert.ok(mesh.boundingSphere.containsPoint(v),'posed vertex culled');
      }
    }
    action.stop();
  }
  console.log('Scan '+id+' sole projection and animated bounds passed.');
}
console.log('Reflectance filtering, local occlusion and moving floor light passed.');
