import * as T from 'three';
import { NIGHT } from './plan.js';
import { surfaceUniforms } from './surfaces.js';
import { passingLight, oncoming } from './headlights.js';

// Negative colour components are surface flags in the vehicle shader. One
// family of extrusions can then serve every colourway in a row of scooters.
export const paint = new T.Color(-1,0,0);
export const alloy = new T.Color(0,-1,0);
export const smoked = new T.Color(0,0,-1);
export const beam = new T.Color(-1,-1,0);
export const tail = new T.Color(-1,0,-1);
export const spokes = new T.Color(-1,-1,-1);
export const amber = new T.Color(0,-1,-1);

const a = new T.Vector3(), b = new T.Vector3(), normal = new T.Vector3();
const rgb = new T.Color();
function rounded(v,e) {return Math.sign(v)*Math.pow(Math.abs(v),e);}

// Smooth shell from a run of rounded rectangular sections. Each section is
// [station, centre height, half width, half height, roundness, lateral shift].
// For a vertical stack the second coordinate is depth.
export function shell(batch,col,axis,sections,sides=12) {
  const base=batch.p.length/3, rows=sections.length;
  rgb.set(col);
  for(const [station,cy,rx,ry,e=.74,shift=0] of sections) {
    for(let j=0;j<sides;++j) {
      const angle=j*2*Math.PI/sides;
      const dx=rounded(Math.sin(angle),e)*rx;
      const dy=rounded(Math.cos(angle),e)*ry;
      if(axis==='z') batch.p.push(shift+dx,cy+dy,station);
      if(axis==='x') batch.p.push(station,cy+dy,shift-dx);
      if(axis==='y') batch.p.push(shift+dx,station,cy-dy);
      if(axis==='grille') batch.p.push(cy-dy,station,-shift-dx);
      batch.c.push(rgb.r,rgb.g,rgb.b);
    }
  }
  const at=(row,j)=>base+Math.max(0,Math.min(row,rows-1))*sides+((j+sides)%sides);
  for(let i=0;i<rows;++i) for(let j=0;j<sides;++j) {
    a.fromArray(batch.p,at(i+1,j)*3).sub(b.fromArray(batch.p,at(i-1,j)*3));
    b.fromArray(batch.p,at(i,j+1)*3).sub(normal.fromArray(batch.p,at(i,j-1)*3));
    normal.crossVectors(a,b).normalize();
    batch.n.push(normal.x,normal.y,normal.z);
    if(i===0)continue;
    const k0=at(i-1,j), k1=at(i,j), k2=at(i,j+1), k3=at(i-1,j+1);
    batch.i.push(k0,k1,k2,k0,k2,k3);
  }
  for(let j=1;j<sides-1;++j) {
    batch.i.push(at(0,0),at(0,j),at(0,j+1),at(rows-1,0),at(rows-1,j+1),at(rows-1,j));
  }
  // Return a station/facet sampler. This also follows the diagonal used
  // to split each patch, so a trim strip sits flush with the real mesh.
  return (row,angle,offset=.003)=>{
    const i=Math.floor(row), j=Math.floor(angle), u=row-i, v=angle-j;
    const p0=at(i,j)*3, p1=at(i+1,j)*3, p2=at(i+1,j+1)*3, p3=at(i,j+1)*3;
    return [0,1,2].map(k=>{
      const sample=t=>u>=v
        ? t[p0+k]*(1-u)+t[p1+k]*(u-v)+t[p2+k]*v
        : t[p0+k]*(1-v)+t[p3+k]*(v-u)+t[p2+k]*u;
      return sample(batch.p)+offset*sample(batch.n);
    });
  };
}

export function instances(parent,geometry,material,name,placements) {
  const m = new T.InstancedMesh(geometry,material,placements.length);
  const transform = new T.Object3D();
  placements.forEach(([x,z,yaw,color,scale=1,tilt=0],j)=>{
    transform.rotation.set(0,yaw,tilt,'YXZ');
    transform.position.set(x,0,z);
    transform.scale.setScalar(scale);
    transform.updateMatrix();
    m.setMatrixAt(j,transform.matrix);
    m.setColorAt(j,rgb.set(color));
  });
  m.name=name;
  // InstancedMesh caches the bounding sphere of whichever level is drawn
  // first. Include trim and rotated forks of the more detailed model.
  m.computeBoundingSphere();
  m.boundingSphere.radius+=.13;
  parent.add(m);
  return m;
}

// Distant amber and blue light directions make narrow, mobile glints on
// enamel, above the broader reflection of the arcade and the road.
export function vehicleFinish(lights=oncoming()) {
  const finish = new T.ShaderMaterial({
    side:T.DoubleSide, vertexColors:true,
    uniforms:{...surfaceUniforms(),beamAt:lights.uniform},
    vertexShader:`
      varying vec3 P, N;
      varying vec3 base;
      varying vec4 params;
      varying vec3 local;
      varying float coach;
      void main() {
        mat4 transform=modelMatrix;
        vec3 enamel=vec3(.75,.73,.72);
        #ifdef USE_INSTANCING
          transform=transform*instanceMatrix;
        #endif
        #ifdef USE_INSTANCING_COLOR
          enamel=instanceColor;
        #endif
        vec3 p=position;
        local=p;
        // Road wagons have 109 mm less body on each side of the door
        // centre. Preserve that offset for both wheel rotation and AO.
        float axle=length(transform[0].xz)<.90 ? 1.336 : 1.445;
        if(p.y<.706)local.x+=sign(p.x)*(1.445-axle);
        coach=(transform[3].z>11.8 && abs(transform[0].x)>.5)?sign(transform[0].x):0.;
        vec3 n=normal;
        bool wheel=color.r<0. && color.g<0. && color.b<0.;
        if(wheel) {
          vec2 hub=vec2(sign(p.x)*axle,.334);
          float theta=-transform[3].x*coach/(.334*length(transform[0].xz));
          mat2 spin=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
          p.xy=hub+spin*(p.xy-hub);
          n.xy=spin*n.xy;
        }
        P=(transform*vec4(p,1.)).xyz;
        N=normalize(mat3(transform)*n);
        base=color;
        params=vec4(.077,0.,0.,0.); // gloss, metal, glass, emission
        if(color.r<0.) {base=enamel;params.x=.74;}
        if(color.g<0.) {base=vec3(.789,.761,.74);params.xy=vec2(1.49,1.);}
        if(color.b<0.) {base=vec3(.0028,.0044,.007);params.xz=vec2(.92,1.);}
        if(color.r<0. && color.g<0.) {base=vec3(3.73,3.49,2.59);params.w=1.;}
        if(color.r<0. && color.b<0.) {base=vec3(1.84,.035,.038);params.w=1.;}
        if(color.g<0. && color.b<0.) {base=vec3(.95,.237,.013);params=vec4(.766,.18,.18,.0);}
        if(wheel) {base=vec3(.59,.573,.541);params=vec4(.85,.17,0.,0.);}
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      varying vec3 P,N;
      varying vec3 base;
      varying vec4 params;
      varying vec3 local;
      varying float coach;
      uniform sampler2D grain;
      ${passingLight}
      float sat(float v){return clamp(v,0.,1.);}
      float glint(float x){
        float d=1.-sat(x);
        return .00193/(.00076+d) + .064*exp(-47.*d);
      }
      // Broken strips of light in curved enamel and tinted windows.
      // Intersect the reflected ray with both shopfronts and the soffit.
      vec3 arcadeLight(vec3 r,float fresnel){
        float front=step(.0,r.z);
        float t = abs(mix(4.8,27.8,front)-P.z)/max(.05,abs(r.z));
        vec2 hit=P.xy+r.xy*t;
        float sign=step(.0,hit.x);
        vec3 tint=mix(vec3(.71,.913,1.),vec3(1.,.70,.44),sign*front);
        float strip=1.-smoothstep(.032,.108,abs(hit.y-2.41));
        float panel=smoothstep(.08,.3,hit.y)*(1.-smoothstep(2.3,2.83,hit.y));
        float glass=abs(fract(hit.x*.79)-.5);
        float window=smoothstep(.016,.112,glass);
        float changing=texture2D(grain,hit*vec2(.007,.004)).b;
        float band=(.05+.86*pow(changing,3.))*panel*window;
        float curb=1.-smoothstep(.01,.071,abs(r.y+.052));
        float fascia=1.-smoothstep(.02,.21,abs(hit.y-3.12));
        vec3 wall=tint*(.132*band+.12*strip+.135*fascia*window+.03*curb);
        wall*=.91+1.19*fresnel;
        vec2 ceiling=P.xz+r.xz*(3.24-P.y)/max(.062,r.y);
        float span=1.-smoothstep(.86,1.02,abs(ceiling.y-7.21));
        float rib=smoothstep(.21,.47,fract(ceiling.x*4.95));
        float cool=step(.0,ceiling.x);
        vec3 slab=mix(vec3(.068,.057,.03),vec3(.034,.048,.061),cool);
        return wall+span*slab*(.39+.64*rib)*smoothstep(.03,.31,r.y);
      }
      void main() {
        vec3 V=normalize(cameraPosition-P);
        vec4 grit=texture2D(grain,(local.xy+local.z*vec2(.84,.35))*1.86)-.5;
        vec3 n=normalize(N+.009*grit.xyz);
        vec3 r=reflect(-V,n);
        vec3 warm=vec3(1.,.738,.437);
        vec3 cool=vec3(.528,.744,1.);
        float tile=mod(P.x+8.4,8.64)-4.32;
        vec3 L=normalize(vec3(-tile+.73,3.31-P.y,7.5-P.z));
        vec3 M=normalize(vec3(-.51,.68,.39));
        vec3 A=normalize(vec3(.55,.64,-.444));
        vec3 D=normalize(vec3(1.42,4.22,26.67)-P);
        float road=smoothstep(11.82,12.2,P.z);
        float ramp=.56+.44*sin(.71*P.x+P.z);
        float ao=.15+.85*smoothstep(.023,.646,P.y-road*(${NIGHT.roadY}));
        float dark=1.;
        float arch=length(vec2(abs(local.x)-1.445,local.y-.335));
        dark*=.57+.43*smoothstep(.302,.431,arch);
        dark*=.87+.13*smoothstep(.65,.872,abs(local.z));
        float pool=mix(.77,.714,road)+.147*ramp;
        float white=smoothstep(.97,2.141,P.x)*(1.-smoothstep(6.,10.,P.x));
        vec3 irradiance=vec3(.067,.056,.055)+sat(n.y)*vec3(.141,.121,.089);
        irradiance+=sat(dot(n,L)) * (.492-.193*road) * warm;
        irradiance+=sat(dot(n,M)) * .267 * warm;
        irradiance+=sat(dot(n,A)) * (.08+.614*white) * cool;
        irradiance+=sat(dot(n,D)) * .162 * cool;
        float office=1./(1.+pow(abs(P.x+.37)*.318,2.));
        float pools=.5+.5*cos((P.x+7.62)*.238);
        irradiance+=sat(dot(n,normalize(vec3(.33,.538,-.58))))*(.06+.21*office)*cool;
        irradiance+=sat(dot(n,normalize(vec3(-.41,.88,.11))))*.112*pools*warm;
        float flood=1./(1.+pow(abs(P.x+5.177)*.579,2.));
        irradiance+=sat(dot(n,normalize(vec3(-.451,.36,-.783))))*flood*vec3(.078,.129,.231);
        irradiance*=1.+.062*grit.x;
        vec3 color = irradiance*base*mix(1.,.38,params.y)*dark;
        vec3 streak=vec3(.0017);
        streak+=warm*glint(dot(r,L))*.808+cool*glint(dot(r,A))*(.44+.49*white);
        streak+=warm*glint(dot(r,M))*.525+cool*glint(dot(r,D))*.622;
        float fresnel=pow(1.-abs(dot(V,n)),4.);
        vec3 horizon=mix(warm,cool,.53+.45*sin(r.x*6.1));
        float tinted=params.z;
        streak*=1.-.46*tinted;
        streak+=arcadeLight(r,fresnel)*(1.-.21*tinted);
        streak+=horizon*(.041*fresnel+.004*sat(r.y));
        // Long high lights travel along the wet side panels, from the
        // actual soffit edge, the pole lamps and the elevated shop signs.
        vec2 q=P.xy+r.xy*(P.z-8.5)/max(.16,-r.z);
        float canopy=1.-smoothstep(.027,.219,abs(q.y-3.289));
        float lamps=pow(.5+.5*cos(q.x*3.52),9.);
        float lane=mod(P.x+7.62+13.21,26.42)-13.21;
        vec3 pole=normalize(vec3(-lane,6.1-P.y,${NIGHT.median+.06}-P.z));
        streak+=.81*glint(dot(r,pole))*warm;
        streak+=(.077+.416*lamps)*canopy*cool;
        streak*=.791+.194*sat(r.y);
        float fence=1.-smoothstep(.016,.105,abs(fract(q.x*.117)-.5));
        float shops=1.-smoothstep(.0,.4,abs(q.y-2.189));
        streak+=cool*.172*fence*shops;
        float belt=1.-smoothstep(.0,.075,abs(q.y-1.873));
        streak+=mix(cool,warm,lamps)*.066*belt;
        color+=streak*params.x;
        color+=.004*params.z*cool;
        if(tinted>.5){
          // See through to the far window and two rows of headrests.
          // Everything is in the moving car's own coordinate system.
          vec3 look=V*vec3(coach,1.,coach);
          vec3 far=local-look*(.781+abs(local.z))/max(.29,abs(look.z));
          float high=smoothstep(.874,1.03,far.y)*(1.-smoothstep(1.273,1.423,far.y));
          float side=smoothstep(.61,.92,abs(n.z));
          float bay=high*(1.-smoothstep(1.127,1.46,abs(far.x+.272)))*side;
          bay*=smoothstep(.027,.071,abs(far.x+.274));
          vec3 p=local-look*.393;
          vec2 seat=vec2(fract(p.x-.221)-.5,p.y-1.11);
          float cushion=1.-smoothstep(.123,.161,length(seat*vec2(1.,1.22)));
          float back=(1.-smoothstep(.18,.237,abs(seat.x)))*(1.-smoothstep(.967,1.073,p.y));
          float blocked=max(back,cushion)*side;
          float running=texture2D(grain,(P.xy-V.xy*3.)*vec2(.003,.017)).b;
          color+=mix(vec3(.047,.033,.021),vec3(.058,.073,.093),running)*bay*(1.-blocked);
          color+=vec3(.012,.018,.028)*(1.-blocked);
          float dashboard=1.-smoothstep(.916,1.081,local.y);
          color*=1.-dashboard*(1.-side)*.524;
          // Overhead lamps and horizontal signs in the upper half of
          // the rake. The downward view stays darker over the dash.
          vec2 line=P.xz+r.xz*(5.48-P.y)/max(.18,r.y);
          vec2 lum=(line-vec2(.618,18.32))*vec2(.594,.872);
          float span=1.-smoothstep(.008,.26,abs(fract(lum.x*.105)-.5));
          float bounce=1.-smoothstep(.12,.411,abs(lum.y));
          color+=vec3(.209,.153,.089)*bounce*span;
          color*=.551-.126*side;
          vec3 store=vec3(.073,.099,.129)*(.72+.28*running);
          vec2 panel=P.xy+r.xy*(P.z-4.89)/max(.23,-r.z);
          float hinge=1.-smoothstep(.031,.139,abs(fract(panel.x*.42)-.5));
          color+=store*hinge*(.31+.82*side)*(1.-smoothstep(.237,.818,abs(panel.y-1.294)));
          color+=vec3(.046,.086,.109)*smoothstep(.38,.82,running)*pow(sat(r.y),2.);
          float sky=smoothstep(.22,.86,r.y);
          color+=sky*vec3(.016,.013,.019)*fresnel;
        }
        color*=ao*pool;
        color+=vec3(.002,.0018,.0025)+road*vec3(.009,.008,.011)*(1.-.48*tinted);
        if(P.z<13.12) {
          vec3 passing=vehicleLight(P,n,r);
          color+=passing*(base+.102+.152*params.x)*ao;
        }
        color=mix(color,base,max(0.,params.w));
        color=mix(color,vec3(.036,.033,.047),.81*smoothstep(22.,55.,abs(P.x)));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  return finish;
}
