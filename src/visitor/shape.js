import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
export const clamp = x => Math.max(0, Math.min(1, x));
export function fade(from, to, x) {
  const u = clamp((x - from) / (to - from));
  return u * u * (3 - 2 * u);
}
export const PI = Math.PI;
export const rad = PI / 180;
// C1 interpolation without overshoot at a minimum or maximum.
function between(a, b, c, d, u) {
  const slope = (x, y) => x * y > 0 ? 2 * x * y / (x + y) : 0;
  return b + u * u * (3 - 2 * u) * (c - b) +
    u * (1 - u) * ((1 - u) * slope(b - a, c - b) - u * slope(c - b, d - c));
}

export function keyframe(keys, time) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] < time) i++;
  const a = keys[i - 1] ?? keys[i], b = keys[i], c = keys[i + 1], d = keys[i + 2] ?? c;
  const u = clamp((time - b[0]) / (c[0] - b[0]));
  return b.slice(1).map((v, k) => between(a[k + 1], v, c[k + 1], d[k + 1], u));
}

export function profile(rows, s) {
  const t = clamp(s) * (rows.length - 1);
  const i = Math.min(Math.floor(t), rows.length - 2);
  const a = rows[i - 1] ?? rows[i], b = rows[i], c = rows[i + 1], d = rows[i + 2] ?? c;
  return b.map((v, j) => between(a[j], v, c[j], d[j], t - i));
}

export const rounded = (n, power) => Math.sign(n) * Math.pow(Math.abs(n), power);

// Indexed grids with smooth radial seams. Shape and appearance are written
// together so even very small accessories use the same draw as their parent.
export class Surface {
  constructor() {
    this.position = [];
    this.field = [];
    this.index = [];
  }
  grid(rows, sides, vertex, wrap = true, flip = false) {
    const offset = this.position.length / 3;
    const stride = sides + (wrap ? 0 : 1);
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j < stride; j++) {
        const [p, a, b, c, d = 0] = vertex(i / rows, j / sides);
        this.position.push(p.x, p.y, p.z);
        this.field.push(a, b, c, d);
        if (i < rows && j < sides) {
          const u = offset + i * stride + j, v = offset + i * stride + (j + 1) % stride;
          if (flip) this.index.push(u, v, u + stride, v, v + stride, u + stride);
          else this.index.push(u, u + stride, v, v, u + stride, v + stride);
        }
      }
    }
  }
  // Sweep ring profiles [x,y,z,half-width,half-depth] along a curve.
  sweep(rows, sides, subdivisions, finish, width = V(1), power = 1) {
    const count = subdivisions * (rows.length - 1);
    const pts = Array.from({ length: count + 1 }, (_, i) => profile(rows, i / count));
    let right, up, centre, dorsal, rx, rz;
    this.grid(count, sides, (s, v) => {
      if (v === 0) {
        const i = Math.round(s * count);
        const [x, y, z, w, d] = pts[i];
        centre = V(x, y, z);
        up = V(...(pts[i + 1] ?? pts[i])).sub(V(...(pts[i - 1] ?? pts[i]))).normalize();
        // When a curled tip turns parallel to its original width axis,
        // carry the last cross-section through the bend without a twist.
        const axis=V().crossVectors(width,up);
        if(axis.lengthSq()<1e-7) {
          if(dorsal && Math.abs(dorsal.dot(up))<.99)
            axis.copy(dorsal).addScaledVector(up,-dorsal.dot(up));
          else axis.crossVectors(Math.abs(up.y)<.8?V(0,1):V(0,0,1),up);
        }
        dorsal = axis.normalize();
        right = V().crossVectors(up, dorsal);
        rx = w;
        rz = d;
      }
      const a = v * 2 * PI;
      const u = rounded(Math.cos(a), power), w = rounded(Math.sin(a), power);
      const position = centre.clone().addScaledVector(right, u * rx).addScaledVector(dorsal, w * rz);
      return finish(position, s, u, w, rx, rz);
    });
  }
  geometry() {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    geo.setAttribute('field', new BufferAttribute(new Float32Array(this.field), 4));
    geo.setIndex(this.index);
    geo.computeVertexNormals();
    return geo;
  }
}
