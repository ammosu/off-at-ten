// Short-range occlusion in the folds of the scanned surface. At load time
// each vertex stands for a disc with its share of the adjacent triangles.
// Accumulate the solid angle of nearby facing discs, with a cosine at
// each end. Store the total in W, and its first directional moment in
// XYZ so an overhang can screen one lamp while admitting another.
// Distant, moving parts are treated separately in the shader.
// The supplied models have tightly packed positions in units of stature.
export function cavity(positions, normals, triangles, radius = .042) {
  const p = positions, n = normals;
  const count = p.length/3;
  const radiusSq = new Float32Array(count);
  const blocked = new Float32Array(4*count);
  for (let i=0;i<triangles.length;i+=3) {
    const a=triangles[i], b=triangles[i+1], c=triangles[i+2];
    const x=p[3*b]-p[3*a], y=p[3*b+1]-p[3*a+1], z=p[3*b+2]-p[3*a+2];
    const u=p[3*c]-p[3*a], v=p[3*c+1]-p[3*a+1], w=p[3*c+2]-p[3*a+2];
    const area = Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)/(6*Math.PI);
    radiusSq[a]+=area;
    radiusSq[b]+=area;
    radiusSq[c]+=area;
  }

  // Linked cells, padded by one cell on each face. Each pair contributes
  // in both directions and is visited just once, even across UV seams.
  const extent = Math.ceil(1/radius)+2;
  const band = extent*extent;
  const heads = new Int32Array(band*extent).fill(-1);
  const next = new Int32Array(count);
  const around = [];
  for (let z=-1;z<=1;z++) for (let y=-1;y<=1;y++) for (let x=-1;x<=1;x++)
    around.push(x+y*extent+z*band);

  const limit = radius*radius;
  for (let i=0;i<count;i++) {
    const x=p[3*i], y=p[3*i+1], z=p[3*i+2];
    const nx=n[3*i], ny=n[3*i+1], nz=n[3*i+2];
    const cell = 1+Math.floor((x+.5)/radius)
      + extent*(1+Math.floor(y/radius)) + band*(1+Math.floor((z+.5)/radius));
    for (let k=0;k<around.length;k++) {
      for (let j=heads[cell+around[k]];j>=0;j=next[j]) {
        const dx=p[3*j]-x, dy=p[3*j+1]-y, dz=p[3*j+2]-z;
        const d2=dx*dx+dy*dy+dz*dz;
        if (d2>=limit || d2<1e-6) continue;
        const receive = dx*nx+dy*ny+dz*nz;
        if (receive<=0) continue;
        const emit = -(dx*n[3*j]+dy*n[3*j+1]+dz*n[3*j+2]);
        if (emit<=0) continue;
        const w = receive*emit/d2*(1-d2/limit);
        const a = w*radiusSq[j]/(radiusSq[j]+d2);
        const b = w*radiusSq[i]/(radiusSq[i]+d2);
        const inv = 1/Math.sqrt(d2);
        blocked[4*i]   += dx*inv*a;
        blocked[4*i+1] += dy*inv*a;
        blocked[4*i+2] += dz*inv*a;
        blocked[4*i+3] += a;
        blocked[4*j]   -= dx*inv*b;
        blocked[4*j+1] -= dy*inv*b;
        blocked[4*j+2] -= dz*inv*b;
        blocked[4*j+3] += b;
      }
    }
    next[i]=heads[cell];
    heads[cell]=i;
  }
  for (let i=3;i<blocked.length;i+=4) blocked[i]=Math.min(blocked[i],1);
  return blocked;
}
