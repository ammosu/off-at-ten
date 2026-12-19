import * as T from 'three';
import { Batch, seedRandom } from './batch.js';
import { NIGHT, streetTrees } from './plan.js';
import { surfaceUniforms, surfaceShader, worldVertex } from './surfaces.js';

function aggregate() {
  return new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,
    uniforms:surfaceUniforms(),vertexShader:worldVertex,
    fragmentShader:`
      ${surfaceShader}
      varying vec3 layer;
      void main(){
        vec2 p=world.xz+vec2(.391,.59)*world.y;
        vec4 fine=texture2D(grain,p*1.427)-.5;
        vec4 mid=texture2D(grain,p*.381)-.5;
        vec4 bulk=texture2D(grain,p*.047)-.5;
        float stone=dot(fine,vec4(.42,.34,.22,.43))+dot(mid,vec4(.47,.51,.16,.32));
        float broken=smoothstep(.26,.43,bulk.y+mid.z*.54+fine.y*.28);
        float wear=1.+.44*stone+.33*bulk.r-.49*broken;
        vec2 delta=vec2(mod(p.x+4.179,8.68)-4.34,p.y-11.21);
        float root=.63+.37*smoothstep(.16,.77,length(delta));
        float warm=.621+.379*sin(1.84+.629*p.x);
        vec3 color=layer*(.83+.21*warm)*wear*root;
        color+=vec3(.023,.017,.014)*smoothstep(.44,.71,stone);
        gl_FragColor=vec4(max(color,vec3(.002)),1.);
        #include <colorspace_fragment>
      }`
  });
}

// Folded papers, bits of bark, tiny stones, and curved dry leaves in the
// joint between the scooter bays and the pavement.
function leaf(b,x,y,z,a,size,dry) {
  const l=size,w=.25*l;
  const c=Math.cos(a),s=Math.sin(a);
  const p=(f,g,h)=>[x+l*f*c-w*g*s,y+.16*l*h,z+l*f*s+w*g*c];
  const palette=dry?[0xb28d4b,0x926c38,0x574933,0x958058]:[0x726b37,0x524c2b,0x575321,0x897437];
  const tip=p(1,0,.93),stem=p(0,0,.1),mid=p(.54,0,.34);
  b.quad(palette[0],stem,p(.41,1,.96),p(.82,.546,.811),tip);
  b.quad(palette[1],stem,p(.417,-.786,.52),p(.83,-.42,.76),tip);
  b.quad(palette[2],stem,p(.292,-.227,.43),mid,p(.362,.131,.56));
}

function sprout(b,x,y,z,rand) {
  for(let i=0;i<5;i++) {
    const a=rand()*Math.PI*2;
    const l=.035+.103*rand(),h=.026+rand()*.081;
    const ex=x+l*Math.cos(a),ez=z+l*Math.sin(a);
    const u=.008*Math.sin(a),v=-.008*Math.cos(a);
    b.quad(i%2?0x555b32:0x726e35,[x,y,z],[(x+ex)*.5-u,y+h*.61,(z+ez)*.5-v],
      [ex,y+h,ez],[(x+ex)*.5+u,y+h*.59,(z+ez)*.5+v]);
  }
}

function treeWell(b,x,rand) {
  const z=10.899;
  b.box(0x372f25,x,.019,z,1.264,.037,1.326);
  const nx=9,nz=9;
  const spot=Array.from({length:nx+1},()=>Array.from({length:nz+1},()=>.037+rand()*.019));
  const point=(i,j)=>[x-.634+i*1.268/nx,spot[i][j],z-.662+j*1.324/nz];
  for(let i=1;i<=nx;i++)for(let j=1;j<=nz;j++){
    const col=0x453422;
    b.quad(col,point(i-1,j-1),point(i-1,j),point(i,j),point(i,j-1));
  }
  for(const d of [-1,1]) {
    for(let j=-1;j<=1;j++) {
      const col=rand()>.5?0x7c6955:0x746653;
      b.box(col,x+d*.666,.034,z+j*.48,.096,.066+rand()*.012,.471,0,rand()*.013);
      b.box(col,x+j*.411,.038,z+d*.69,.402,.07,.088,0,0,rand()*.029);
    }
  }
  for(let k=0;k<34;k++) {
    const dx=rand()*1.136-.568,dz=rand()*1.138-.57;
    const w=.026+rand()*.059, h=.013+rand()*.027;
    const q=[x+dx,.045,z+dz],u=[x+dx+w,.044,z+dz-w*.15],v=[x+dx+w*.529,.042,z+dz+w*.71];
    const c=[x+dx+w*.516,.045+h,z+dz+w*.294];
    b.triangle(k%3===0?0x86715c:0x594432,q,c,u);
    b.triangle(0x392e21,q,v,c);
    b.triangle(0x423627,c,v,u);
  }
  for(let i=0;i<5;i++) {
    const dx=(i%2 ? .507 : -.477)+.04*rand();
    sprout(b,x+dx,.036,z-.544+1.1*rand(),rand);
  }
  for(let k=0;k<51;k++) {
    const u=rand()-.5,t=rand()-.5;
    const inBed=k<26;
    const xx=x+u*(inBed?1.18:2.17), zz=inBed?z+t*1.21:9.956+t*.45;
    leaf(b,xx,inBed ? .058 : .003,zz,rand()*Math.PI*2,.043+rand()*.092,rand()>.513);
  }
  // Service grilles at the outer doors. The main entrance has a clear footway.
  if (Math.abs(x) < 1) return;
  const xx=x-.858;
  b.box(0x453932,xx,.012,9.723,.506,.028,.278);
  b.box(0x161518,xx,.026,9.723,.479,.006,.242);
  for(let k=0;k<9;k++) b.box(0x6b645a,xx-.217+k*.055,.033,9.723,.021,.007,.251);
  for(const dx of [-.179,.18]) {
    b.box(0x61574b,xx+dx,.033,9.723,.009,.005,.246);
    b.cylinder(0x9f9486,xx+dx,.039,9.726,.011,.006,7);
  }
}

// Precast stones and a grated storm gutter. The grate sits flush with
// the short bevel above the road. Its open end faces the traffic lane.
function gutter(b) {
  const rand=seedRandom(33021);
  const y=NIGHT.roadY,k=NIGHT.kerb, half=NIGHT.drainW*.5;
  function coping(left,right) {
    const parts=Math.abs(left)>30||Math.abs(right)>30 ? 4 : Math.ceil((right-left)/.93);
    const pitch=(right-left)/parts;
    for(let j=0;j<parts;j++) {
      const x0=left+j*pitch,x1=x0+pitch;
      const p=(d,z)=>[x0,d,k+z],q=(d,z)=>[x1,d,k+z];
      const h=.015+rand()*.006;
      const tint=rand();
      b.quad(0x514538,p(y-.004,.058),q(y-.004,.058),q(h-.016,.052),p(h-.016,.052));
      b.quad(0x917856,p(h-.016,.052),q(h-.016,.052),q(h,.039),p(h,.039));
      b.quad(tint>.3?0x68594b:0x625443,p(h,.039),q(h,.039),q(h,-.032),p(h,-.032));
      b.quad(0x463b31,p(h,-.032),q(h,-.032),q(-.002,-.06),p(-.002,-.06));
      b.quad(0x332b22,p(y,.058),p(h,.039),p(h,-.032),p(y,-.044));
      b.quad(0x392f27,q(y,.058),q(h,.039),q(h,-.032),q(y,-.044));
      b.box(0x37302b,x0,.5*(h+y),k+.003,.006,h-y+.005,.114);
      b.box(0x332c26,(x0+x1)*.5,y+.004,k+.057,pitch,.007,.019);
    }
  }
  let x0=-92;
  for(const tree of streetTrees) {
    const x=tree-NIGHT.drainOffset;
    coping(x0,x-half);
    x0=x+half;
    b.box(0x1b1918,x,.5*(y+.009),k-.057,.445,.009-y,.174);
    b.box(0x221e1b,x,.005,k-.5*NIGHT.drainInset,.438,.011,NIGHT.drainInset);
    for(const u of [-.254,.038])
      b.box(0x584f45,x,.016,k+u,.426,.016,.021);
    for(const side of [-1,1]) {
      b.box(0x51483d,x+side*.213,.5*(y+.021),k-.105,.022,.021-y,.331);
      b.cylinder(0x908578,x+side*.194,.024,k+.039,.009,.006,6);
    }
    b.box(0x100f0e,x,.5*(y+.003),k+.04,.419,.003-y,.017);
    for(let i=-4;i<=4;i++) {
      const c=x+i*.047;
      b.box(0x70665b,c,.016,k-.105,.019,.013,.29);
      b.box(0x3f372e,c,.5*(y+.006),k+.052,.016,.01-y,.016);
      if(i%3!==0)b.box(0x81725f,c+.007,.022,k-.104,.004,.004,.286);
    }
    for(let j=0;j<15;j++) {
      const a=rand()*Math.PI*.94+.031;
      leaf(b,x+rand()*1.41-.647,y+.003,k+.068+rand()*.084,a,.038+rand()*.069,rand()>.54);
    }
  }
  coping(x0,92);
}

function scattered(b,rand) {
  for(let i=0;i<117;i++) {
    const x=rand()*27-14, t=rand();
    const z=t>.63?8.38+1.284*rand():9.686+2.131*rand();
    if(z>10.15&&Math.abs(x)<.78)continue;
    leaf(b,x,.002,z,rand()*Math.PI*2,.037+rand()*.084,rand()>.24);
  }
  for(let i=0;i<8;i++) {
    const x=rand()*26-13,z=8.697+rand()*1.991;
    b.quad(i%2?0x978579:0x70604c,[x,.003,z],[x+.046,.004,z+.051],
      [x+.069,.014,z+.021],[x+.031,.009,z-.013]);
  }
  b.quad(0xb7a494,[-2.076,.005,9.434],[-2.034,.007,9.488],
    [-1.999,.019,9.422],[-2.036,.013,9.409]);
}

export function groundTrim(parent) {
  const b=new Batch(true,true);
  const rand=seedRandom(35087);
  for(const x of streetTrees)treeWell(b,x,rand);
  scattered(b,rand);
  gutter(b);
  b.mesh(parent,'Night / Tree pits and fallen leaves',aggregate());
}
