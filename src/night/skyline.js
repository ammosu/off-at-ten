import * as T from 'three';
import { pitch } from '../dimensions.js';
import { Batch, seedRandom } from './batch.js';
import { masonry, surfaceShader, surfaceUniforms, worldVertex } from './surfaces.js';
import { NIGHT } from './plan.js';
import { Pools } from './pools.js';
import { Lettering } from './lettering.js';

function sky(parent) {
  const dome=new T.Mesh(new T.SphereGeometry(101,24,12),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:surfaceUniforms(),
    vertexShader:worldVertex,
    fragmentShader:`
      ${surfaceShader}
      void main(){
        vec3 r=normalize(world-cameraPosition);
        vec2 st=r.xz/max(.14,r.y);
        float cloud=texture2D(grain,st*.023).b*.64+texture2D(grain,st*.079).r*.36;
        vec3 col=mix(vec3(.038,.033,.042),vec3(.006,.007,.017),smoothstep(.008,.89,r.y));
        col*=.874+.249*cloud;
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  }));
  dome.position.set(0,0,13);
  dome.name='Night / Low cloud';
  dome.renderOrder=20;
  parent.add(dome);
}

function frontElevation(parent,rand,wall) {
  const b=new Batch(false,true);
  const height=pitch*11;
  const z=NIGHT.glass;
  b.box(0x312e33,0,pitch+height/2,z-3.13,86,height,6.26);
  b.box(0x29262a,0,12*pitch+.23,z-.34,86,.46,1.11);
  for(let i=-18;i<18;++i) {
    const x=2.36*i+.24;
    b.box(0x4c4242,x,height/2+pitch,z+.166,.21,height,.367);
    for(let j=0;j<11;++j) {
      const y=pitch*(j+1.54);
      const col=rand()<.085?(rand()>.43?0xb7a783:0x99a3a7):0x171b23;
      b.box(0x282528,x+1.18,y,z+.016,2.121,2.237,.108);
      b.quad(col,[x+.17,y-1,z+.084],[x+2.19,y-1,z+.084],[x+2.19,y+1,z+.084],[x+.17,y+1,z+.084]);
      b.box(0x504541,x+1.18,y,z+.121,.058,2.083,.066);
      if(rand()<.21) {
        b.box(0x514a43,x+1.43,y-.679,z+.225,.866,.595,.384);
        b.cylinder(0x22222a,x+1.265,y-.69,z+.435,.207,.061,10,Math.PI/2);
      }
    }
  }
  for(let j=0;j<11;++j)b.box(0x4c403b,0,pitch*(j+1),z+.168,86,.198,.395);
  b.mesh(parent,'Night / Street elevation',wall);
}

// Low lights and small silhouettes down both ends of the road. The
// buildings step forwards as the wide avenue narrows towards a bend.
function continuation(b,halo,s,rand) {
  const pearl=new T.Color(1.86,1.69,1.23);
  const brake=new T.Color(1.66,.037,.004);
  const window=(x,y,z,w,d,h,on,trim)=>{
    b.box(0x232128,x,y,z,w,h,d);
    b.box(on,x-s*.019,y+.048,z+.015*s,w-.031,h-.164,d-.036);
    if(on!==0x24222b) {
      b.box(trim,x-s*.036,y+.297,z+.033*s,w+.008,.049,d+.007);
      b.box(trim,x-s*.041,y,z+.034*s,Math.min(.074,w+.02),h,Math.min(.083,d+.018));
    }
  };
  for(const side of [-1,1]) {
    for(let i=0;i<5;i++) {
      if(side===1&&i<2)continue;
      const width=7.47;
      const x=(46.411+width*i)*s;
      const top=14+rand()*16;
      const z=side<0?4.932+Math.max(0,i-1)*1.22:26.45-(i-2)*.747;
      b.box(i%2?0x393033:0x24242b,x,top*.5,z+side*5.313,width+.062,top,10.649);
      b.box(0x31282a,x,3.546,z,7.587,.819,1.538);
      b.box(0x37302e,x,top+.14,z+side*5.304,width+.156,.271,11.022);
      const tint=rand()>.41?0xffcd7c:0x7cbbdf;
      for(let k=-1;k<2;k++) {
        const xx=x+k*2.329;
        b.box(0x574b46,xx,1.662,z-side*.547,.188,3.291,.373);
        b.box(k===0?0x846650:0x504541,xx,1.432,z-side*.119,2.022,2.604,.139);
        if(rand()>.34) {
          b.box(pearl,xx,3.075,z-side*.602,.623,.104,.117,0,0,0,0);
          halo.halo(xx,2.952,z-side*.72,2.931,2.281,tint,.613);
        }
        for(let y=5.116;y<top-.543;y+=3.026){
          const lit=rand()>.824?0xb3b299:0x24222b;
          window(xx,y,z-side*.137,1.29,.106,1.373,lit,0x615749);
        }
      }
      b.box(0x4c4040,x-s*3.793,3.096,z, .17,.417,1.632);
      b.box(tint,x-s*3.865,2.974,z-.931*side,.153,1.835,.676);
      halo.halo(x-s*4.029,3.167,z-side*.902,2.592,4.52,tint,.31);
    }
    // Two small groups of parked vehicles recede on the far shoulder.
    for(let i=0;i<4;i++) {
      const x=s*(60.921+i*5.393);
      const z=18.512+side*(4.981-i*.196);
      const col=[0x37323a,0x403537,0x454750,0x383d43][Math.floor(rand()*4)];
      b.box(col,x,.612,z,3.78,.657,1.627);
      b.box(0x21212a,x,.983,z,2.336,.549,1.44);
      b.box(col,x,1.261,z,2.395,.12,1.497);
      for(const dx of [-1.191,1.163])b.cylinder(0x29262a,x+dx,.299,z,.297,1.705,9,Math.PI*.5);
      const ahead=side===s;
      for(const dz of [-.639,.639]) {
        b.box(ahead?brake:pearl,x-1.894*s,.634,z+dz,.093,.119,.227,0,0,0,0);
        halo.halo(x-2.005*s,.631,z+dz,2.539,1.937,ahead?0xff2b22:0xffd49d,.996);
      }
    }
  }
  for(let j=0;j<6;j++) {
    const px=s*(45.749+j*5.698);
    b.cylinder(0x554d4b,px,2.716,10.99,.102,5.432,7);
    b.rod(0x4f4547,[px,5.412,10.997],[px,5.753,13.108],.066,5);
    b.box(pearl,px,5.756,13.097,.311,.142,.976,0,0,0,0);
    halo.halo(px-.128*s,5.616,13.106,6.31,6.54,j%3?0xffc584:0x7fceff,.697);
  }
  const wire=60.73*s;
  for(let k=0;k<3;k++) {
    let a=[wire,6.617+k*.306,9.672];
    for(let i=1;i<=9;i++) {
      const p=[wire,6.617+k*.306-.68*Math.sin(Math.PI*i/9),9.672+i*1.935];
      b.rod(0x292127,a,p,.018,4);a=p;
    }
  }
  b.cylinder(0x514846,wire,3.722,9.674,.129,7.444,8);
  b.cylinder(0x514846,wire,3.722,27.085,.129,7.444,8);
}

function junction(parent,sign,rand,wall) {
  const b = new Batch(false,true), halo = new Pools(true), signs = new Lettering(512,256);
  const s=sign;
  // A traffic signal and a crossing at the other end of the block.
  const x=s*32.445;
  for(let k=0;k<15;k++)
    b.box(0xb2a48f,x,.002,12.416+k*.84,3.5,.004,.394);
  b.cylinder(0x645b55,x,2.671,11.314,.108,5.342,10);
  b.rod(0x625652,[x,5.312,11.307],[x,5.295,17.911],.079,7);
  b.rod(0x51453c,[x,4.435,11.32],[x,5.302,14.91],.052,6);
  for(const z of [14.121,17.138]) {
    b.box(0x282528,x,4.989,z,.362,.473,1.313);
    for(let j=0;j<3;j++) {
      const zz=z+(.398*(j-1));
      b.cylinder(j===2?0x37d5a4:0x131313,x-.184*s,4.998,zz,.161,.121,10,0,Math.PI/2);
    }
    halo.halo(x-.261*s,4.998,z+.398,2.76,2.49,0x35ffab,.68);
  }
  b.box(0x222323,x,2.479,11.528,.286,.823,.372);
  b.box(0xf33e35,x-.161*s,2.701,11.521,.072,.262,.254);
  halo.halo(x-.213*s,2.7,11.517,2.71,1.714,0xff2426,.68);
  b.box(0x32594c,x,5.899,15.678,.098,1.029,2.273);
  signs.label(s<0?'← 公園':'停車場 →',467,171,'#356750','#e0e9d5',.51)
    (x-.056*s,5.89,15.677,2.219,1.021,-Math.PI*.5*s);
  signs.finish(parent,'Night / Junction guide');
  continuation(b,halo,s,rand);
  // Staggered blocks and receding windows occlude the finite end of the street.
  for(let i=0;i<7;i++) {
    const z=-3.5+7.57*i;
    const px=(84.661+rand()*3.34)*s;
    const h=11+rand()*19;
    b.box(0x29282c,px,h/2,z,6.45,h,7.59);
    b.box(0x474245,px-3.378*s,3.294,z,.657,.372,7.599);
    for(let j=0;j<4;j++) {
      const zz=z+(j-1.5)*1.74;
      const lit=rand()>.43;
      b.box(lit?0xab956b:0x282a34,px-3.273*s,1.459,zz,.124,2.82,1.31);
      if(lit)halo.halo(px-3.52*s,2.684,zz,4.327,3.452,0xffcf82,.7);
      for(let k=4.6;k<h-1;k+=2.913)
        b.box(rand()>.846?0xcbc5a9:0x1d2024,px-3.249*s,k,zz,.103,1.454,1.224);
    }
  }
  for(let j=0;j<7;j++) {
    const xx=(23+j*3.42)*s;
    b.cylinder(0x817062,xx,1.663,8,.44,3.34,9);
    b.cylinder(0x675d52,xx,2.46,11.58,.096,4.92,9);
    b.box(0xb6afa6,xx,4.853,11.762,.166,.204,.657);
    halo.halo(xx,4.847,11.971,4.129,4.181,j%2===0?0xf5c079:0xafdafb,.665);
  }
  b.mesh(parent,'Night / Distant crossing',wall);
  halo.finish(parent,'Night / Crossing lights');
}

export function skyline(parent) {
  const rand=seedRandom(9564), wall=masonry();
  sky(parent);
  frontElevation(parent,rand,wall);
  junction(parent,-1,rand,wall);
  junction(parent,1,rand,wall);
}