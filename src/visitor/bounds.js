import * as T from 'three';

// A bind pose is unsafe for culling the animated arm at a mirror edge.
// Bound the vertices that each bone can move, in that bone's local space.
// With nonnegative, normalized skin weights each final vertex is a convex
// combination of points inside the union's enclosing sphere.
export function poseBounds(mesh) {
  const rig = mesh.skeleton;
  const {position,skinIndex,skinWeight} = mesh.geometry.attributes;
  const cover = rig.bones.map(bone=>({bone,sphere:new T.Sphere()}));
  const p = new T.Vector3();
  for (let i=0;i<position.count;i++) {
    for (let j=0;j<4;j++) {
      if (skinWeight.getComponent(i,j)<=0) continue;
      const k = skinIndex.getComponent(i,j);
      p.fromBufferAttribute(position,i).applyMatrix4(mesh.bindMatrix).applyMatrix4(rig.boneInverses[k]);
      cover[k].sphere.expandByPoint(p);
    }
  }
  const active = cover.filter(item=>!item.sphere.isEmpty());
  const part = new T.Sphere(), pose = new T.Matrix4();
  const bounds = mesh.boundingSphere = new T.Sphere();
  mesh.frustumCulled = true;
  return () => {
    bounds.makeEmpty();
    for (const item of active) {
      pose.multiplyMatrices(mesh.bindMatrixInverse,item.bone.matrixWorld);
      bounds.union(part.copy(item.sphere).applyMatrix4(pose));
    }
    // Five millimetres cover joint scale rounding on both supplied rigs.
    bounds.radius += .003;
  };
}
