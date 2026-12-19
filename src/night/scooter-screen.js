import {ShaderMaterial,DoubleSide} from 'three';
import {alloy} from './bodywork.js';
import {curve,surface,sweep,trim} from './scooter-surfaces.js';

// Bolt-on windscreen. The bottom edge clears the headlamp and the
// curved sides fall inside the stalks. It steers with the handlebar.
export function screen(b,d,lod) {
  const start=b.p.length/3;
  const n=[8,16,32][lod], steps=[5,9,16][lod];
  const rim=curve([[.171,.024],[.191,.07],[.192,.137],[.188,.22],
    [.18,.286],[.169,.338],[.15,.371],[.119,.395],[.068,.406],[.006,.411]]);
  const point=(u,v)=>{
    const [w,height]=rim(9*u),t=v*2-1;
    const x=w*t;
    const y=height+(.074-.087*t**4)*(1-u)**3;
    return [x,d.barY+y,-.652+.523*y+1.466*x*x];
  };
  for(const s of [-1,1]){
    const pin=(h)=>point(h,.5+s*.321);
    const stem=[s*.175,d.barY+.063,d.barZ-.077];
    const bracket=h=>{
      const [x,y,z]=pin(h);
      return [x,y,z+.012];
    };
    sweep(b,alloy,[stem,[s*.148,d.barY+.082,-.505],bracket(.167),bracket(.373)],.006,6,lod?2:1);
    for(const h of [.167,.373]){
      const [x,y,z]=pin(h);
      b.rod(trim,[x,y-.006,z+.014],[x,y+.005,z-.008],.013,lod?10:6);
      if(lod)b.rod(alloy,[x,y,z],[x,y+.006,z-.011],.006,6);
    }
    const edge=Array.from({length:steps+1},(_,i)=>point(i/steps,s>0?1:0));
    sweep(b,0x999fa0,edge,.0028,lod?5:3);
  }
  b.rod(0x999fa0,point(1,0),point(1,1),.0028,6);
  sweep(b,trim,Array.from({length:n+1},(_,i)=>point(0,i/n)),.004,5);
  const begin=b.i.length;
  surface(b,0x76909c,steps,n,point);
  b.acrylic=[begin,b.i.length];
  b.steer.push([start,b.p.length/3]);
}

// One extra translucent draw for a group of bikes carrying a windscreen.
// Keep the panel in the same batch through the parking transforms so
// stand height, lean, steering and clearance checks all agree.
export function parkedGeometry(b) {
  const g=b.geometry();
  if(b.acrylic) {
    const [first,end]=b.acrylic;
    // Move the stand into the opaque group ahead of the plastic.
    const index=g.index.array,offset=index.length-(end-first);
    const pane=index.slice(first,end);
    index.copyWithin(first,end);
    index.set(pane,offset);
    g.addGroup(0,offset,0);
    g.addGroup(offset,pane.length,1);
  }
  return g;
}

const acrylic=new ShaderMaterial({
  transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
  vertexShader:`
    varying vec3 P,N;
    void main() {
      mat4 pose=modelMatrix*instanceMatrix;
      P=(pose*vec4(position,1.)).xyz;
      N=mat3(pose)*normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }
  `,
  fragmentShader:`
    varying vec3 P,N;
    void main(){
      vec3 V=normalize(cameraPosition-P),n=normalize(N);
      vec3 r=reflect(-V,n);
      float grazing=pow(1.-min(abs(dot(V,n)),1.),4.);
      float sky=smoothstep(-.029,.237,r.y);
      float shop=smoothstep(.06,.62,r.z);
      float strip=1.-smoothstep(.004,.026,abs(r.y-.161-.026*r.x));
      float tubes=pow(.5+.5*cos(r.x*37.+P.x*.71),13.);
      float streetlight=pow(max(0.,dot(r,normalize(vec3(-.37,.66,.45)))),98.);
      float line=strip*(.38+.62*tubes);
      vec3 color=mix(vec3(.013,.015,.021),vec3(.069,.111,.143),sky);
      color+=vec3(.62,.881,1.)*(line*.57+sky*shop*tubes*.066);
      color+=vec3(1.,.794,.473)*streetlight;
      float opacity=.261+.463*grazing+.197*line+.318*streetlight;
      gl_FragColor=vec4(color,min(.94,opacity));
      #include <colorspace_fragment>
    }
  `
});

export function parkedMaterial(finish,geometry) {
  return geometry.groups.length?[finish,acrylic]:finish;
}
