import * as T from 'three';
import { Batch, seedRandom } from './batch.js';
import { NIGHT, streetTrees } from './plan.js';
import { surfaceUniforms, surfaceShader, worldVertex } from './surfaces.js';

const TAU=Math.PI*2;
const {sin,cos}=Math;
const sat=x=>Math.max(0,Math.min(x,1));

// Eight little sprays of leaves, redrawn from a seed at start-up. A spray
// lives in a fixed 3D plane along a branch. The plants have no camera-facing
// component, so walking past a tree reveals successive layers of twigs.
function sprayAtlas() {
  const canvas=document.createElement('canvas'),dim=256;
  canvas.width=dim*4;canvas.height=dim*2;
  const c=canvas.getContext('2d'),rand=seedRandom(72001);
  function leaf(x,y,a,h) {
    c.save();c.translate(x,y);c.rotate(a);
    const v=65+Math.floor(rand()*189),w=h*(.216+.123*rand());
    c.fillStyle='rgb('+v+','+Math.round(v*(.78+rand()*.23))+','+Math.round(v*(.48+rand()*.27))+')';
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-w,-h*.293,-w*.81,-h*.566,0,-h);
    c.bezierCurveTo(w*.94,-h*.64,w,-h*.265,0,0);
    c.fill();
    c.strokeStyle='rgba(245,227,158,.46)';c.lineWidth=1;
    c.beginPath();c.moveTo(0,1);c.lineTo(.86,-h*.801);c.stroke();
    c.restore();
  }
  for(let cell=0;cell<8;++cell){
    c.save();
    c.translate((cell%4)*dim+128,Math.floor(cell/4)*dim);
    c.beginPath();c.rect(-126,2,252,252);c.clip();
    const rows=6+Math.floor(rand()*4),bend=-.42+rand()*.84;
    let x=0,y=248;
    for(let j=0;j<rows;j++) {
      const a=bend*j/rows;
      const nx=x+sin(a)*183/rows, ny=y-cos(a)*183/rows;
      c.strokeStyle='#806644';c.lineWidth=3.8-j/rows*2.8;
      c.beginPath();c.moveTo(x,y);c.lineTo(nx,ny);c.stroke();
      x=nx;y=ny;
      for(let s of [-1,1]) {
        const count=2+Math.floor(rand()*2);
        let xx=x,yy=y;
        for(let k=0;k<count;++k) {
          const angle=s*(.723+rand()*.581)+a;
          const length=12+rand()*18;
          const x1=xx+sin(angle)*length,y1=yy-cos(angle)*length;
          c.strokeStyle='#807044';c.lineWidth=1.8;
          c.beginPath();c.moveTo(xx,yy);c.lineTo(x1,y1);c.stroke();
          leaf(x1,y1,angle+(k%2===0?1:-1)*(.42+rand()*.86),22+rand()*35);
          if(k===count-1)leaf(x1,y1,angle,19+rand()*31);
          xx=x1;yy=y1;
        }
      }
    }
    leaf(x,y,bend,32+rand()*23);
    c.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=2;
  return map;
}

function leafMaterial(time) {
  return new T.ShaderMaterial({
    side:T.DoubleSide,vertexColors:true,
    uniforms:{leafMap:{value:sprayAtlas()},time},
    vertexShader:`
      varying vec2 st;
      varying vec3 light;
      uniform float time;
      void main(){
        st=uv;
        vec3 p=position;
        float nearVerge=(1.-smoothstep(12.2,15.6,p.z))*smoothstep(2.7,3.3,p.y);
        float distanceFade=smoothstep(7.74,12.84,length(p-cameraPosition));
        float falloff=1.-nearVerge*.758*distanceFade;
        light=color*falloff;
        float wind=.0105*sin(p.x*3.73+time*1.602+p.y)*sin(p.z*1.39+p.y*3.1+time*2.36);
        p.x+=wind;
        p.z+=wind*.64;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D leafMap;
      varying vec2 st;
      varying vec3 light;
      void main(){
        vec4 mask=texture2D(leafMap,st);
        if(mask.a<.338)discard;
        vec3 color=light*mask.rgb+vec3(.0034,.0029,.0022);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
}

function barkMaterial() {
  return new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:surfaceUniforms(),
    vertexShader:worldVertex,
    fragmentShader:`
      ${surfaceShader}
      void main(){
        vec3 n=normalize(norm);
        // Blend two grain projections around each stem to avoid rings
        // where its tangent is parallel to one texture axis.
        float seam=smoothstep(.26,.94,abs(n.x));
        vec2 p=vec2(world.x,.19*world.y);
        vec2 alt=vec2(world.z,.21*world.y);
        float scale=texture2D(grain,world.xy*.028).r;
        p.x+=.019*scale;
        alt.x+=.023*scale;
        vec4 flake=mix(texture2D(grain,p*.347),texture2D(grain,alt*.347),seam);
        vec4 ridge=mix(texture2D(grain,p*.098),texture2D(grain,alt*.098),seam);
        float textureValue=.837+dot(flake-.5,vec4(.43,.31,.32,.28))+dot(ridge-.5,vec4(.58,.43,.37,.32));
        vec4 knots=texture2D(grain,vec2(p.x-.64*world.z,p.y*.71)*.062);
        vec4 broad=texture2D(grain,world.zy*.037);
        float scars=smoothstep(.523,.764,.487*ridge.g+.368*knots.b+.167*flake.b);
        textureValue*=1.-.307*scars;
        textureValue+=.193*(broad.b-.5);
        vec2 band=vec2(.207,.081);
        float fissure=mix(texture2D(grain,p*band+.012*ridge.xy).b,
          texture2D(grain,alt*band+.012*ridge.xy).b,seam);
        textureValue*=.71+.38*smoothstep(.10,.43,fissure);
        float trunk=1.-smoothstep(12.,18.,world.z);
        vec3 lamps=vec3(.015,.011,.008);
        lamps+=max(0.,dot(n,normalize(vec3(-.829,.41,.028))))*vec3(.033,.019,.008);
        lamps+=max(0.,dot(n,normalize(vec3(.611,.23,-.311))))*vec3(.012,.01,.007);
        vec3 glare=normalize(vec3(-1.609,5.19,10.94)-world);
        float wet=max(dot(n,glare),.0);
        lamps+=vec3(.102,.061,.027)*pow(wet,3.)*trunk*smoothstep(1.96,3.18,world.y);
        float rim=pow(sat(dot(n,normalize(vec3(1.4,3.17,28.4)-world))),2.);
        lamps+=vec3(.041,.069,.119)*trunk*rim*(1.-smoothstep(3.5,5.4,world.y));
        float island=1.-smoothstep(.67,1.39,abs(world.z-${NIGHT.median}));
        vec3 cross=vec3(5.387,5.418,16.21)-world;
        float trunkGlint=pow(sat(dot(n,normalize(cross))),1.8);
        float on=smoothstep(3.271,4.513,world.y)*sat(1.491-length(cross)*.22);
        lamps+=vec3(.864,.416,.153)*island*on*trunkGlint*(.476+.639*knots.r);
        float edgeLight=sat(1.-abs(world.x-3.245)*3.85)*sat(1.307-abs(world.y-4.393)*2.7);
        lamps+=vec3(.729,.389,.117)*edgeLight*island*(.192+.926*trunkGlint);
        vec3 crown=vec3(-8.537,6.077,18.63)-world;
        float verge=pow(sat(dot(n,normalize(crown))),1.6);
        lamps+=vec3(.223,.127,.036)*island*verge*sat(1.142-length(crown)*.426);
        vec3 lamp=vec3(-7.04,5.389,17.77)-world;
        float falloff=sat(1.224-length(lamp)*.637);
        float bounce=.351+.614*sat(dot(n,normalize(lamp)));
        lamps+=vec3(.146,.127,.086)*island*falloff*bounce;
        float ao=(.27+.73*smoothstep(0.,.61,world.y))*(1.-.333*smoothstep(4.3,7.1,world.y));
        vec3 color=lamps*textureValue*ao*(.685+.33*trunk);
        color+=vec3(.003,.0028,.0027);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
}

// Parallel-transport a ribbed ring along a tapered trunk or exposed root.
const axis = new T.Vector3(), radial = new T.Vector3(), tmp = new T.Vector3();
const across = new T.Vector3(),up = new T.Vector3();
function limb(b,stations,sides,phase) {
  // A short Catmull–Rom half step rounds the bends in the low, thick
  // branches. The fine forked twigs above keep their angular profile.
  if(sides>=7&&stations.length>=4&&stations.at(-1)[1]-stations[0][1]>.63) {
    const rings=[stations[0]];
    for(let i=1;i<stations.length;i++) {
      const a=stations[Math.max(i-2,0)],d=stations[Math.min(i+1,stations.length-1)];
      const mid=stations[i-1].map((v,j)=>(9*(v+stations[i][j])-a[j]-d[j])/16);
      mid[3]=Math.max(mid[3],.004);
      rings.push(mid,stations[i]);
    }
    stations=rings;
  }
  const [x,y,z,radius]=stations[0];
  const far=z>13||Math.abs(x)>12;
  const twig=radius<.018;
  const branch=radius<.053&&far;
  const detail=twig&&far ? 2 : branch||twig ? 1 : 0;
  const indices=b.level?.[detail]||b.i;
  const first=b.p.length/3;
  for(let i=0;i<stations.length;i++) {
    const [x,y,z,r]=stations[i];
    const a=stations[Math.max(0,i-1)], d=stations[Math.min(stations.length-1,i+1)];
    axis.fromArray(d).sub(tmp.fromArray(a)).normalize();
    if(i===0){
      if(Math.abs(axis.z)<.92)across.set(0,0,1);
      else across.set(1,0,0);
    }
    up.crossVectors(axis,across).normalize();
    across.crossVectors(up,axis).normalize();
    for(let j=0;j<sides;j++) {
      const angle=TAU*j/sides;
      const radius=r*(1+.074*sin(angle*3+phase)+.058*sin(5*angle+i*.64+phase)+.064*cos(i*3.71+phase));
      radial.copy(across).multiplyScalar(cos(angle)).addScaledVector(up,sin(angle));
      b.p.push(x+radius*radial.x,y+radius*radial.y,z+radius*radial.z);
      b.n.push(radial.x,radial.y,radial.z);
      b.c.push(1,1,1);
      if(i===0)continue;
      const k=first+i*sides+j, m=first+i*sides+(j+1)%sides;
      indices.push(k-sides,m-sides,m,k-sides,m,k);
    }
  }
}

function spray(batch,x,y,z,w,h,tilt,yaw,col,cell,bank=0) {
  const start=batch.p.length/3;
  const u=(cell%4)*.25,v=Math.floor(cell/4)*.5;
  for(const [s,t] of [[0,0],[1,0],[1,1],[0,1]]) {
    const dx=cos(tilt)*w*(s-.5)+sin(tilt)*h*t;
    const rise=cos(tilt)*h*t-sin(tilt)*w*(s-.5);
    const out=sin(bank)*rise;
    batch.p.push(x+cos(yaw)*dx-sin(yaw)*out,y+cos(bank)*rise,z+sin(yaw)*dx+cos(yaw)*out);
    const shade=.691+.474*t+.28*bank*(s-.5);
    batch.c.push(col[0]*shade,col[1]*shade,col[2]*shade);
    batch.uv.push(u+.249*s+.0004,v+.498*t+.001);
  }
  const far=z>14.4||Math.abs(x)>15.7;
  const pick=(start>>2)%7;
  const detail=pick<2&&far ? pick+1 : 0;
  const indices=batch.level?.[detail]||batch.i;
  indices.push(start,start+1,start+2,start,start+2,start+3);
}

function grove(parent,group,material,bark) {
  const wood=new Batch(true,true), leaves=new Batch(false,true);
  leaves.uv=[];
  for(const [seed,x,z,lean,size,far] of group) {
    const rand=seedRandom(seed),ph=rand()*TAU;
    const centre=!far&&Math.abs(x)<.5;
    const median=far==='median';
    const through=median&&x<0;
    // At the kerb the trunk curves across the blue lamp. The two
    // thicker trees beyond lean towards the opposite carriageway.
    const trunk=f=>through ? x-.103*f-1.58*sat((f-.176)*2.38)**1.41-1.02*f**2 :
      x+.039*sin(f*8)-.728*sat((f-.293)*2.334)-.092*f*f;
    const xPos=f=>centre
      ? x-.614*sat((f-.321)*2.264)+.026*sin(14*f)+.042*Math.exp(-((f-.294)**2)/.0098)
      : median ? trunk(f)
      : x+lean*f**1.32+sin(f*8+ph)*(far ? .178 : .061);
    const zPos=f=>z+.106*cos(f*9+ph)+(centre ? .266*f*f:0);
    const h=median?7.24:far?8.1:5.58;
    const rootScale=size*(median?1.21:far?1.32:.91);
    const points=[
      [x,0,z,.28*rootScale],[x,.13,z,.191*rootScale],
      [x-.018,.29,z,.145*rootScale],[x+(centre ? .016 : .017),.67,z,.124*rootScale]
    ];
    const step=median?2:1;
    for(let j=2*step;j<=10*step;j++) {
      const u=j*.1/step;
      const dx=median ? .041*sin(ph+u*21) : 0;
      points.push([xPos(u)+dx,u*h,zPos(u),(.151-.121*u)*rootScale]);
    }
    limb(wood,points,far&&!median?8:14,ph);
    if(!far)for(let j=0;j<11;j++) {
      const angle=j*TAU/11+ph;
      const dx=sin(angle)*(.77+.157*sin(j*7)),dz=cos(angle),width=.032+rand()*.044;
      limb(wood,[
        [x+dx*.054,.251,z+dz*.067,width*1.45],
        [x+dx*.216,.107,z+dz*.198,width],
        [x+dx*.319+.074*sin(j),.068,z+dz*.359,width*.633],
        [x+dx*.53,.031,z+dz*.476,width*.147]
      ],6,angle);
    }
    function cluster(cx,cy,cz,radius,count) {
      const golden=Math.max(centre ? .292 : 0,sin(cx*.78+cz*.36));
      let hot=far?0:sat((6.74-cy)*.454)*(.22+.842*golden);
      if(median) {
        hot=through
          ? .316*sat(1.-Math.abs(cx+7.62)*.483)*sat((8.371-cy)*.72)
          : .541*sat(1.66-Math.abs(cx-2.177)*.791)*sat((8.032-cy)*.74);
      }
      if(centre)hot*=.711*sat((-cx+.136)*1.96)*sat((5.347-cy)*1.03);
      const groupLight=.13+rand()*1.04;
      let end;
      for(let k=0;k<count;++k) {
        const a=rand()*TAU,f=rand()**.48;
        const dx=radius*cos(a)*f,dy=radius*(rand()-.52),dz=radius*sin(a)*f;
        if(k%4===0) {
          end=[dx,dy,dz];
          if(!far&&k%8===0)limb(wood,[[cx,cy,cz,.012],[cx+dx,cy+dy,cz+dz,.004]],3,a);
        }
        const u=.58+.14*(k%4);
        const xx=cx+end[0]*u,yy=cy+end[1]*u,zz=cz+end[2]*u;
        const width=centre ? cy<4.38 ? .576 : 1.496 : 1.;
        const height=(.338+rand()*.395)*(far?1.31:width);
        const tilt=(rand()-.5)*5.6;
        const direction=rand()*Math.PI;
        const light=(.106+rand()**1.45*1.25)*groupLight;
        const base=far ? .024 : centre ? .013 : .039;
        const transmission=centre ? .927+.448*sat((-yy+3.924)*2.714) : 1.;
        const glint=centre && cy<4.41 ? 1.042+1.844*sat((sin(xx*17.31+yy*5.22+zz*14.662)-.146)*1.315)**3 : 1.;
        const exposure=base+hot*light*transmission*glint*1.134;
        const rgb=[exposure*(.91+rand()*.21),exposure*(.747+rand()*.26),exposure*(.112+rand()*.13)];
        if(far&&!median){
          rgb[0]*=.578+light*.757;
          rgb[1]*=.761+light*.758;
          rgb[2]*=1.53+light;
        }
        const turn=sin(k*1.712+xx+yy*1.267)*1.032;
        spray(leaves,xx,yy,zz,height*(.79+rand()*.31),height,tilt,direction,rgb,Math.floor(rand()*8),turn);
      }
    }
    for(let j=0;j<13;j++){
      const from=centre ? .62+.312*j/12:median ? .695+.246*j/12:.438+.486*j/12;
      const a=ph+j*2.399;
      const length=(.97+1.74*rand())*(far?1.27:centre ? .837 : 1);
      const dx=cos(a)*length,dz=sin(a)*length;
      const bx=xPos(from),by=h*from,bz=zPos(from);
      const ex=bx+dx,ey=by+(1.28+rand()*1.379)*(far?1.29:1),ez=bz+dz;
      const r=.073*size*(1.-from*.68)*(median ? .953 : 1.);
      const sway=.121*sin(a*17.32);
      const branch=[
        [bx,by,bz,r*1.41],[bx+dx*.21-sway,by+.46+sway,bz+dz*.247+sway,r],
        [bx+dx*.55+sway,by+(ey-by)*.57-sway,bz+dz*.48-sway*.5,r*.612],
        [ex,ey,ez,r*.215]
      ];
      limb(wood,branch,far?5:7,a);
      cluster(ex,ey,ez,1.34,far?22:38);
      for(let k=0;k<3;k++){
        const t=.29+.315*k;
        const [x0,y0,z0]=branch[2].map((v,i)=>v+t*(branch[3][i]-v));
        const dir=a+.57*(rand()+.585)*(k===1?-1:1);
        const len=(.63+rand()*.83)*(far?1.38:1);
        const px=x0+cos(dir)*len, py=Math.max(far?4.94:3.72,y0-.27+rand()*1.372), pz=z0+sin(dir)*len;
        limb(wood,[[x0,y0,z0,r*.496],[(x0+px)*.5,(y0+py)*.5+.169,(z0+pz)*.5,r*.317],
          [px,py,pz,.009]],5,dir);
        cluster(px,py,pz,.861,far?11:17);
      }
    }
    if(!far&&!centre)for(let j=0;j<4;j++) {
      const tip=[x-2.12+j*1.33,4.196+.178*rand(),z-.54+rand()*.734];
      limb(wood,[points[7],[(x+tip[0])*.5,3.85,(z+tip[2])*.5,.024],[...tip,.013]],5,ph+j);
      cluster(...tip,.796,32);
    }
    if(centre) {
      // The three hanging tips of this front branch are visible from the
      // lift car to the kerb. Each carries a different-sized spray.
      // One narrow, upright secondary branch rises behind the trunk.
      // From the car it looks almost like a continuation of the stem.
      limb(wood,[points[6],[-.081,2.602,11.293,.059],[.04,2.792,11.387,.052],
        [.067,3.161,11.542,.046],[.03,3.398,11.546,.041],[.122,3.897,11.77,.028],
        [.281,4.083,11.842,.019],[.355,4.664,11.925,.009]],7,ph*.73);
      const fork=[-.326,3.388,11.469,.066];
      limb(wood,[points[7],fork,[-.681,3.607,11.392,.049],[-1.157,3.712,11.467,.039],
        [-1.677,3.852,11.387,.023],[-1.921,4.131,11.338,.013]],8,ph+.314);
      const tips=[
        [-.501,3.627,11.659,.287,14],[-.662,3.917,11.348,.378,28],
        [-.944,3.745,11.351,.247,11],[-1.309,3.541,11.409,.218,13],
        [-1.412,3.866,11.397,.231,21],[-1.756,3.773,11.27,.411,19],
        [-1.956,4.09,11.128,.253,21],[-1.436,4.099,11.029,.477,24],
        [-.484,4.638,11.396,.672,19],[-.196,4.273,11.429,.437,21],
        [-1.321,3.393,11.498,.149,7],[-1.906,3.656,11.327,.163,12],[-.634,3.513,11.69,.147,9]
      ];
      for(const [xx,yy,zz,rr,ct] of tips) {
        const x0=Math.min(-.465,xx*.84-.042);
        const y0=3.443+Math.abs(x0)*.257;
        limb(wood,[[x0,y0,11.445,.015],[xx,yy,zz,.006]],4,xx);
        cluster(xx,yy,zz,rr,ct);
      }
      limb(wood,[points[8],[-.26,3.912,11.116,.049],[.061,4.173,10.919,.029],[.625,4.124,10.796,.011]],6,ph+.676);
      cluster(.537,4.116,10.755,.572,26);
      cluster(.318,4.75,11.89,.739,36);
    }
    if(median) {
      // Survey coordinates for these twigs used a centreline of 18.2 m.
      const dz=NIGHT.median-18.2;
      const offset=branch=>branch.map(([u,v,w,r])=>[u,v,w+dz,r]);
      const forks=through ? [
        [[-6.097,3.738,18.194,.17],[-6.619,4.643,18.253,.11],[-7.36,5.075,18.604,.074],[-7.879,5.719,18.729,.027]],
        [[-6.59,4.284,18.114,.114],[-6.071,5.217,18.373,.083],[-6.415,6.414,18.614,.043]]
      ] : [
        [[3.019,3.482,18.184,.154],[3.183,3.858,18.182,.122],[3.292,4.019,18.186,.098],[3.283,4.297,18.209,.093],[3.14,4.622,18.047,.081],[2.942,4.864,18.026,.076],[2.94,5.279,18.098,.065],[2.917,5.594,18.127,.059],[3.103,5.779,18.161,.047],[3.166,6.026,18.201,.044],[3.485,6.383,18.25,.026]],
        [[2.914,3.785,18.245,.158],[2.747,4.115,18.198,.141],[2.602,4.317,18.194,.13],[2.31,4.639,18.241,.097],[2.223,4.954,18.362,.086],[2.087,5.263,18.332,.077],[1.821,5.558,18.467,.067],[1.469,5.641,18.523,.051],[1.267,6.041,18.775,.029]]
      ];
      // Thin, irregular secondary twigs break up the silhouette.
      if(!through) {
        limb(wood,offset([[3.253,4.276,18.179,.049],[3.338,4.741,18.264,.042],[3.371,5.113,18.375,.019],
          [3.617,5.536,18.297,.008]]),5,ph+.28);
        cluster(3.617,5.623,18.297+dz,.451,12);
        limb(wood,offset([[3.203,4.416,18.121,.053],[3.079,4.879,18.126,.047],[3.175,5.21,18.13,.024],
          [3.551,5.768,18.129,.011]]),6,ph+.42);
        cluster(3.316,5.764,18.225+dz,.63,19);
        limb(wood,offset([[3.194,4.468,18.157,.047],[3.31,4.562,18.081,.037],[3.309,4.764,18.045,.027],
          [3.231,4.923,18.161,.018],[3.123,5.114,18.176,.009]]),5,ph+.63);
      }
      for(let i=0;i<forks.length;i++){
        const stub=offset(forks[i]);
        // Bury each branch collar in the actual taper of the stem.
        const j=points.findIndex(p=>p[1]>=stub[0][1]);
        const a=points[j-1], b=points[j], t=(stub[0][1]-a[1])/(b[1]-a[1]);
        const collar=a.map((v,k)=>v+t*(b[k]-v));
        collar[3]*=.718;
        stub[0]=collar;
        limb(wood,stub,9,ph+i);
        const [xx,yy,zz]=stub.at(-1);
        cluster(xx,yy,zz,1.036,28);
        for(const side of [-1,1]) {
          const tx=xx+side*rand(),ty=yy+.647+rand(),tz=zz+rand()-.419;
          limb(wood,[[xx,yy,zz,.026],[tx,ty,tz,.006]],5,ph+side*1.25);
          cluster(tx,ty,tz,.912,21);
        }
      }
    }
  }
  wood.mesh(parent,'Night / Trunks and roots',bark);
  plant(parent,'Night / Street-tree canopies',leaves,material);
}

function plant(parent,name,leaves,material) {
  const g=leaves.geometry();
  g.setAttribute('uv',new T.Float32BufferAttribute(leaves.uv,2));
  const m=new T.Mesh(g,material);
  m.name=name;
  // Draw upper alpha cutouts before opaque façades. Occlusion of partial
  // pixel quads by distant window frames can change single-sample edge
  // colours even on a stationary camera.
  if(name==='Night / Street-tree canopies')m.renderOrder=-2;
  parent.add(m);
}

// The clipped shrubs over the median share the tree leaf atlas. Clumps
// grow at different rates between gaps left for the maintenance crew.
function hedge(parent,material) {
  const rand=seedRandom(88887),soil=new Batch(),leaves=new Batch(false,true);
  leaves.uv=[];
  const z=NIGHT.median;
  let last=-42;
  while(last<42){
    const end=last+3.22+rand()*5.3;
    const n=Math.floor((end-last)/.107);
    const tint=.31+rand()*.687;
    let prev;
    for(let j=0;j<=n;j++) {
      const x=last+(end-last)*j/n;
      if(Math.abs(x)>30.14 && Math.abs(x)<34.97) {
        prev=null;
        continue;
      }
      const edge=Math.min(1,(n-j)*.33,j*.33);
      const h=.337+edge*(.071+.052*sin(x*2.12)+.04*sin(x*3.82));
      const top=[x,h-.049+rand()*.027,z-.251];
      const base=[x,.248,z-.298];
      const back=[x,h-.046,z+.279];
      if(prev) {
        soil.quad(0x27241a,prev[0],prev[1],top,base);
        soil.quad(0x373526,prev[1],prev[2],back,top);
      }
      prev=[base,top,back];
      for(let k=0;k<3;++k) {
        const light=(.031+.146*rand()*tint)*(k===0 ? .692 : 1.);
        const colour=[light*(.97+rand()*.16),light*(.948+rand()*.47),light*.26];
        const yaw=(rand()-.5)*2.33;
        spray(leaves,x,.239,z-.333+k*.32+(rand()-.5)*.168,
          .32+rand()*.381,h-.131+rand()*.11,(rand()-.5)*1.19,yaw,colour,Math.floor(rand()*8));
      }
    }
    last=end+.074+rand()*.14;
  }
  soil.mesh(parent,'Night / Median planters');
  plant(parent,'Night / Clipped hedge',leaves,material);
}

export function trees(parent) {
  const time={value:0},material=leafMaterial(time),bark=barkMaterial();
  hedge(parent,material);
  for(const [i,x] of streetTrees.entries()) {
    grove(parent,[[371+57*i,x-(i===2?.067:0),NIGHT.treeZ,i===2?-.18:.416,1,false]],material,bark);
  }
  grove(parent,[
    [236,-10.337,25.713,-.72,.94,true],[423,-3.237,25.811,.548,1.345,true],
    [681,7.786,25.483,.64,.99,true],
    [453,-4.911,NIGHT.median,-.63,1.919,'median'],[803,3.272,NIGHT.median-.129,-.71,1.598,'median']
  ],material,bark);
  for(const s of [-1,1])grove(parent,[
    [562,s>0?12.46:-15.58,25.529,.961,1.147,true],[394,22.88*s,25.194,-1.62,1.37,true]
  ],material,bark);
  return t=>{time.value=t;};
}
