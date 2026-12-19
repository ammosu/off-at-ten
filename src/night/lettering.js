import * as T from 'three';

// A small run-time sign atlas. All messages refer to the modeled rooms or
// ordinary categories of goods and services. No addresses or real tenants.
export class Lettering {
  constructor(width=1024,height=1024) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = true;
    this.width=width;
    this.height=height;
    this.u=1;this.v=1;this.row=0;
    this.p=[];this.uv=[];this.i=[];
  }
  print(w,h,draw) {
    if(this.u+w+1>this.width) {this.v+=this.row+2;this.u=1;this.row=0;}
    const {u,v,ctx:c}=this;
    if(this.v+h+1>this.height) throw new RangeError('Street sign atlas full');
    c.save();
    c.translate(u,v);
    c.beginPath();c.rect(0,0,w,h);c.clip();
    draw(c,w,h);
    c.restore();
    this.u+=w+2; this.row=Math.max(this.row,h);
    const s=(u+.5)/this.width,t=1-(v+.5)/this.height;
    const a=(u+w-.5)/this.width,b=1-(v+h-.5)/this.height;
    return (x,y,z,width,height,yaw=0) => {
      const dx=Math.cos(yaw)*width/2, dz=-Math.sin(yaw)*width/2;
      const first=this.p.length/3, low=y-height/2, high=y+height/2;
      this.p.push(x-dx,low,z-dz,x+dx,low,z+dz,x+dx,high,z+dz,x-dx,high,z-dz);
      this.i.push(first,first+1,first+2,first,first+2,first+3);
      this.uv.push(s,b,a,b,a,t,s,t);
    };
  }
  label(message,w,h,bg,fg,scale=.7) {
    return this.print(w,h,(c,W,H)=>{
      c.fillStyle=bg;c.fillRect(0,0,W,H);
      c.font='600 '+Math.round(H*scale)+'px "Microsoft JhengHei", Arial, sans-serif';
      c.textBaseline='middle';c.textAlign='center';
      c.fillStyle=fg;c.fillText(message,W*.5,H*.53,W*.93);
    });
  }
  finish(parent,name) {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.i);
    const texture = new T.CanvasTexture(this.canvas);
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=4;
    const m = new T.Mesh(g,new T.MeshBasicMaterial({map:texture,alphaTest:.42}));
    m.name=name;
    parent.add(m);
  }
}
