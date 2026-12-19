import { BufferAttribute, Sphere } from 'three';
import { V, Surface, fade, PI } from './shape.js';

export const J = {
  coat: 0, head: 1, rightArm: 2, leftArm: 4, phone: 6, leftHand: 7,
  rightLeg: 8, leftLeg: 11, hips: 14, rightElbow: 15, leftElbow: 16,
  sling: 17, count: 18
};
export const cloth = 0, skin = 1, metal = 2, glass = 3;
export const digit = 4, casing = 5, display = 6, palm = 7, eye = 8, looseDigit = 9, optic = 10;
export const flesh = 0xd59276;
const color = n => [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
export function paint(p, hex, light = 1, finish = cloth) {
  const [r, g, b] = color(hex);
  return [p, r * light, g * light, b * light, finish];
}
export const ridge = u => Math.exp(-u * u);

// Tailoring patterns are in each joint's rest space. For continuous pieces
// (sleeve across the elbow, trousers across the knee) ease from one joint to
// the next in a short band of cloth. The two tessellations share one pose.
export class Pattern extends Surface {
  constructor(fine) {
    super();
    this.fine = fine;
    this.bones = [];
  }
  bind(id, draw, bend = 0, blend = .06, hinge = 0) {
    const start = this.position.length / 3;
    draw();
    for (let i = start; i < this.position.length / 3; i++) {
      const distance=-this.position[3*i+1];
      if (hinge) {
        // At a closed elbow the two bones can turn over 130 degrees. A
        // bisecting ring of cloth keeps the inside fold from collapsing.
        const bone = distance<bend ? id : id+1;
        this.bones.push(bone,hinge,fade(blend,0,Math.abs(distance-bend)));
      } else if (bend) this.bones.push(id,id+1,fade(bend-blend,bend+blend,distance));
      else this.bones.push(id,id,0);
    }
  }
  geometry() {
    const geo = super.geometry();
    geo.setAttribute('bones',new BufferAttribute(new Float32Array(this.bones),3));
    geo.boundingSphere = new Sphere(V(0,.82,0),1.08);
    return geo;
  }
  oval(center, radii, hex, finish = cloth, rings = 8, n = 12, light = 1) {
    const [x,y,z] = center, [rx,ry,rz] = radii;
    this.grid(this.fine ? rings : Math.max(3,Math.round(.52 * rings)),
      this.fine ? n : Math.max(5,Math.round(.52 * n)), (s, t) => {
        const a = t * 2 * PI, b = s * PI;
        const w = Math.sin(b);
        return paint(V(x + Math.cos(a)*rx*w, y - ry*Math.cos(b), z + Math.sin(a)*rz*w), hex, light, finish);
      });
  }
  cord(points, radius, hex, finish = cloth, axis = V(1), sides = 6, steps = 1) {
    const rows = points.map(([x,y,z,w = radius, d = w])=>[x,y,z,w,d]);
    this.sweep(rows, this.fine ? sides : Math.min(sides,5), this.fine ? steps : 1,
      p => paint(p,hex,1,finish),axis);
  }
  // Rounded slab with a shallow chamfer, facing -Z. The end rows fill the
  // front and back using triangles which share the edge vertices.
  slab(center, w, h, d, r, hex, finish = cloth) {
    const [x,y,z] = center;
    const n = this.fine ? 5 : 2;
    const bevel = Math.min(.0014,d*.29);
    const rows = [[0,-d/2,0],[1,-d/2,bevel],[1,-d/2+bevel,0],[1,d/2-bevel,0],[1,d/2,bevel],[0,d/2,0]];
    this.grid(rows.length-1,4*n,(s,t)=>{
      const [scale,offset,b] = rows[Math.round(s*(rows.length-1))];
      const k = Math.round(t*4*n), i = Math.floor(k/n);
      const a = (i + (k%n)/(n-1)) * PI*.5;
      return paint(V(
        x + scale*((i === 0 || i === 3 ? 1:-1)*(w/2-r)+Math.cos(a)*(r-b)),
        y + scale*((i < 2 ? 1:-1)*(h/2-r)+Math.sin(a)*(r-b)), z+offset),hex,1,finish);
    },true,true);
  }
}
