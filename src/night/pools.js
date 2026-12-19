import * as T from 'three';

// Soft contact and glare fields are small quads, drawn in one batch per
// moving group. Street light pools use surface coordinates and the small
// camera haloes stay in the image plane, still depth-tested.
export class Pools {
  constructor(glow=false) {
    this.glow=glow;
    this.positions=[];this.uv=[];this.indices=[];this.sizes=[];this.colors=[];
  }
  ellipse(x,z,w,d,yaw,opacity,y=.003,col=0x000000) {
    this.quad(x,y,z,w,d,yaw,opacity,col,false);
  }
  halo(x,y,z,width,height,col,strength=1) {
    this.quad(x,y,z,width,height,0,strength,col,true);
  }
  // Light scattered by moisture above the curb lies in front of the
  // trees even when the lamp itself is behind the trunk.
  haze(x,y,z,width,height,col,strength,curb=9.86) {
    this.quad(x,y,z,width,height,0,strength,col,true,curb);
  }
  quad(x,y,z,w,d,yaw,strength,col,faceCamera,curb=0) {
    const base=this.positions.length/3;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const tint=new T.Color(col);
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      const dx=w*a*.5,dz=d*b*.5;
      if(faceCamera)this.positions.push(x,y,z);
      else this.positions.push(x+c*dx+s*dz,y,z-s*dx+c*dz);
      this.uv.push(a,b);
      this.colors.push(tint.r,tint.g,tint.b,strength);
      this.sizes.push(faceCamera?dx:0,faceCamera?dz:0,curb);
    }
    this.indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  finish(parent,name) {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setAttribute('tint',new T.Float32BufferAttribute(this.colors,4));
    g.setAttribute('span',new T.Float32BufferAttribute(this.sizes,3));
    g.setIndex(this.indices);
    const mat = new T.ShaderMaterial({
      side:T.DoubleSide, transparent:true, depthWrite:false,
      blending:this.glow?T.AdditiveBlending:T.NormalBlending,
      vertexShader:`
        varying vec2 coord;
        varying vec4 strength;
        attribute vec4 tint;
        attribute vec3 span;
        void main(){
          coord=uv;
          strength=tint;
          vec4 p=modelViewMatrix*vec4(position,1.);
          p.xy+=span.xy;
          if(span.z>0.) {
            float outside=smoothstep(1.94,5.35,cameraPosition.z);
            float proximity=1.-smoothstep(8.5,9.91,cameraPosition.z);
            float t=clamp((span.z-cameraPosition.z)/max(.016,position.z-cameraPosition.z),.004,1.);
            p.xyz*=t;
            strength.a*=proximity*(.05+.95*outside);
            if(position.z>28. && position.x>1. && position.x<2.8) {
              // The central tree occults this particular cool-white lamp
              // for a few steps of the walk along the kerb.
              float a=(11.24-cameraPosition.z)/max(.01,position.z-cameraPosition.z);
              vec2 crossSection=mix(cameraPosition.xy,position.xy,a);
              float h=crossSection.y/5.58;
              float centre=.135-.614*clamp((h-.321)*2.264,0.,1.)+.026*sin(14.*h)+.042*exp(-(h-.294)*(h-.294)/.0098);
              strength.a*=.234+.766*smoothstep(.026,.154,abs(crossSection.x-centre));
            }
          }
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader:`
        varying vec2 coord;
        varying vec4 strength;
        void main(){
          float d=dot(coord,coord);
          float a=max(0.,1.-d);
          ${this.glow?
            'float power = a*a*(.0049/(.0049+d)+.076*exp(-d*7.));':
            'float power = a*a;'}
          gl_FragColor=vec4(strength.rgb,min(1.,strength.a*power));
          #include <colorspace_fragment>
        }`
    });
    mat.forceSinglePass=true;
    const m=new T.Mesh(g,mat);
    m.name=name;
    m.renderOrder=this.glow?5:-3;
    if(!this.glow)m.userData.floor=true;
    parent.add(m);
    return m;
  }
}