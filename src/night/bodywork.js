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
export const lens = new T.Color(0,-1,1);

// Share the steering angle with the wheel contact patches. A polynomial
// phase avoids GPU-specific range reduction in a large trigonometric hash.
const curve=.01153, pitch=.7391, phase=.76, travel=.885;
// The parked machines nearest the doorway have known steering
// angles. Both the contact shadows and the vertex shader use this table.
const turns=[[-1.379,-.329],[-1.979,-.226],[-2.485,-.192],[-4.104,-.334],[-3.558,-.402],[1.142,-.741],[1.576,.262],[1.977,.093],[2.452,-.065],[2.935,-.183]];
export function steer(x) {
  for(const [u,angle] of turns)if(Math.abs(u-x)<.001)return angle;
  const t=x*(pitch+x*curve)+phase;
  return (t-Math.floor(t)-.5)*travel;
}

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
      attribute float steering;
      varying vec3 P, N;
      varying vec3 base;
      varying vec4 params;
      varying vec3 local;
      varying float seed;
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
        float station=transform[3].x;
        seed=fract(station*(${pitch}+station*${curve})+${phase});
        coach=(transform[3].z>11.8 && abs(transform[0].x)>.5)?sign(transform[0].x):0.;
        vec3 n=normal;
        // Parked riders leave the wheel turned at different angles. Pivot
        // the fork, mudguard, tyre and mirrors together about the head tube.
        if(steering>.5) {
          float angle=(seed-.5)*${travel};
          ${turns.map(([u,a])=>'if(abs(station+('+(-u)+'))<.001)angle='+a+';').join('\n          ')}
          mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
          vec2 pivot=vec2(.0,-.412);
          p.xz=pivot+rot*(p.xz-pivot);
          n.xz=rot*n.xz;
          float wing=smoothstep(.973,1.11,p.y)*step(.174,abs(position.x));
          p.y+=wing*.142*(fract(seed*19.2+sign(p.x)*.397)-.57);
        }
        bool wheel=color.r<0. && color.g<0. && color.b<0.;
        if(wheel) {
          bool car=abs(coach)>.5;
          vec2 hub=car?vec2(sign(p.x)*1.445,.334):vec2(p.z<0.?-.612:.61,.213);
          float radius=car ? .334 : .213;
          float dir=car?coach:sign(transform[2].x);
          float theta=-transform[3].x*dir/(radius*length(transform[0].xz));
          mat2 spin=mat2(cos(theta),sin(theta),-sin(theta),cos(theta));
          if(car) {
            p.xy=hub+spin*(p.xy-hub);
            n.xy=spin*n.xy;
          } else {
            p.zy=hub+spin*(p.zy-hub);
            n.zy=spin*n.zy;
          }
        }
        P=(transform*vec4(p,1.)).xyz;
        N=normalize(mat3(transform)*n);
        base=color;
        params=vec4(.077,0.,0.,0.); // gloss, metal, glass, emission
        if(color.r<0.) {base=enamel;params.x=.74;}
        if(color.g<0.) {base=vec3(.789,.761,.74);params.xy=vec2(1.49,1.);}
        if(color.b<0.) {base=vec3(.0028,.0034,.005);params.xz=vec2(.73,1.);}
        if(color.r<0. && color.g<0.) {base=vec3(3.73,3.49,2.59);params.w=1.;}
        if(color.r<0. && color.b<0.) {base=vec3(1.84,.035,.038);params.w=1.;}
        if(color.g<0. && color.b<0.) {base=vec3(.95,.237,.013);params=vec4(.766,.18,.18,.0);}
        if(color.g<0. && color.b>0.) {base=vec3(.84,.89,.98);params=vec4(1.54,.02,.0,-1.);}
        if(wheel) {base=vec3(.59,.573,.541);params=vec4(.85,.17,0.,0.);}
        if(color.r>1.5)params.w=.611; // amber parking lamp behind a prismatic cover
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:`
      varying vec3 P,N;
      varying vec3 base;
      varying vec4 params;
      varying vec3 local;
      varying float seed;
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
        bool car=abs(coach)>.5;
        bool biker=!car && road>.5;
        float ramp=.56+.44*sin(.71*P.x+P.z);
        float ao=.21+.79*smoothstep(.023,.53,P.y-road*(${NIGHT.roadY}));
        float parked=(1.-road)*smoothstep(9.6,10.18,P.z);
        float ankle=parked*(1.-smoothstep(.24,.447,P.y));
        ao+=.168*ankle;
        float occluded=smoothstep(9.89,10.54,P.z)*(1.-road);
        float dark=1.-.58*occluded*abs(n.x);
        float underSeat=(1.-road)*smoothstep(.031,.29,local.z);
        dark*=1.-.34*underSeat*(1.-smoothstep(.435,.619,local.y));
        if(car) {
          float arch=length(vec2(abs(local.x)-1.445,local.y-.335));
          dark*=.54+.46*smoothstep(.282,.541,arch);
          dark*=.87+.13*smoothstep(.65,.872,abs(local.z));
        }
        if(biker&&params.x<.2){
          // Matte fabric at the cuffs, collar and turned-up trouser seams.
          float collar=smoothstep(1.121,1.276,local.y)*(1.-smoothstep(1.305,1.336,local.y));
          float cuff=smoothstep(-.363,-.285,local.z)*(1.-smoothstep(-.254,-.156,local.z));
          float crease=sin(local.y*218.+local.x*47.+grit.x*1.4);
          dark*=.982-.29*collar-.176*cuff+grit.x*.097+crease*.041;
        }
        float pool=mix(.77,.714,road)+.147*ramp;
        float white=smoothstep(.97,2.141,P.x)*(1.-smoothstep(6.,10.,P.x));
        vec3 irradiance=vec3(.067,.056,.055)+sat(n.y)*vec3(.141,.121,.089);
        irradiance+=sat(dot(n,L)) * (.492-.193*road) * warm;
        irradiance+=sat(dot(n,M)) * .267 * warm;
        irradiance+=sat(dot(n,A)) * (.08+.614*white) * cool;
        irradiance+=sat(dot(n,D)) * .162 * cool;
        if(car) {
          float office=1./(1.+pow(abs(P.x+.37)*.318,2.));
          float pools=.5+.5*cos((P.x+7.62)*.238);
          irradiance+=sat(dot(n,normalize(vec3(.33,.538,-.58))))*(.06+.21*office)*cool;
          irradiance+=sat(dot(n,normalize(vec3(-.41,.88,.11))))*.112*pools*warm;
          float flood=1./(1.+pow(abs(P.x+5.177)*.579,2.));
          irradiance+=sat(dot(n,normalize(vec3(-.451,.36,-.783))))*flood*vec3(.078,.129,.231);
        }
        irradiance*=1.+.062*grit.x;
        vec3 color = irradiance*base*mix(1.,.38,params.y)*dark;
        vec3 streak=vec3(.0017);
        streak+=warm*glint(dot(r,L))*.808+cool*glint(dot(r,A))*(.44+.49*white);
        streak+=warm*glint(dot(r,M))*.525+cool*glint(dot(r,D))*.622;
        float fresnel=pow(1.-abs(dot(V,n)),4.);
        vec3 horizon=mix(warm,cool,.53+.45*sin(r.x*6.1));
        float tinted=car?params.z:.0;
        streak*=1.-.78*tinted;
        streak+=arcadeLight(r,fresnel)*(1.-.538*tinted);
        streak+=horizon*(.041*fresnel+.004*sat(r.y));
        if(car) {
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
        }
        if(biker && local.y>1.28 && params.z<.5) streak*=8.93;
        color+=streak*params.x*(1.-occluded*.33);
        color+=.004*params.z*cool;
        if(parked>.0) {
          // Light scatters just above the rim of the kerb. It reaches
          // under both rows of machines, and glances off the cast rims.
          vec3 lower=mix(vec3(.011,.009,.007),vec3(.022,.017,.016),white);
          color+=ankle*lower*(.84+.184*sat(n.y));
          // Only a few exposed rims are polished. The others have
          // matte powder coat or blackened brake dust on the inner edge.
          float rimChrome=smoothstep(3.49,3.791,-P.x)*(1.-smoothstep(4.04,4.386,-P.x));
          float fleck=pow(sat(dot(n,normalize(vec3(.777,.371,-.482)))),3.);
          color+=params.y*ankle*vec3(.57,.529,.491)*(.023+.493*rimChrome+.207*fleck);
          float edge=pow(sat(dot(r,normalize(vec3(.126,.76,-.638)))),46.);
          float lampSpot=pow(sat(dot(r,normalize(vec3(-.254,.34,-.871)))),72.);
          color+=ankle*(.741*edge+.818*lampSpot)*(.053+params.x)*cool;
          float stripe=1.-smoothstep(.01,.089,abs(r.y-.14));
          float pin=pow(sat(dot(r,normalize(vec3(-.17,.271,-.846)))),29.);
          float band=.61+sin(r.x*49.+.29)*.36;
          color+=params.x*parked*(vec3(.108,.119,.135)*stripe*band+.171*pin*warm);
          color+=params.x*ankle*vec3(.008,.009,.011);
          float moulded=1.-smoothstep(.058,.299,dot(base,vec3(.234,.621,.145)));
          // The low concrete edge shades the footwell. Exposed bright
          // side panels catch some of the amber light from the kiosk.
          color*=1.-.173*moulded;
          float diffuse=1.-smoothstep(-.082,.106,local.z);
          float peen=pow(sat(dot(r,normalize(vec3(.253,.267,-.91)))),38.);
          float flash=pow(sat(dot(r,normalize(vec3(-.673,.071,-.51)))),8.);
          color+=ankle*(.571*flash+.638*peen)*params.x*vec3(.611,.693,.912);
          color+=ankle*vec3(.162,.134,.093)*params.y*pow(abs(n.x),8.);
          vec3 candle=vec3(.166,.122,.064)*base*sat(.734+.282*n.x);
          color+=candle*(1.-.643*diffuse)*(.61+.39*abs(n.x))*(1.-white);
          float apron=1.-smoothstep(.08,.176,abs(local.z+.369));
          float guard=1.-smoothstep(.054,.124,abs(local.y-.393));
          color+=(.412*apron+.337*guard)*candle;
          // The blade of white light under the arcade and the string of
          // shop lamps behind each bike show up as separate reflections on
          // the convex leg shields, mirrors and polished outer wheel rims.
          float hood=smoothstep(.311,.577,local.y);
          float raincoat=pow(sat(dot(r,normalize(vec3(.43,.298,-.679)))),32.);
          float lineLight=pow(sat(dot(r,normalize(vec3(-.353,.419,-.961)))),43.);
          float cornice=pow(sat(dot(r,D)),31.);
          float crossbar=1.-smoothstep(.01,.061,abs(r.y-.291+.056*r.x));
          float broken=.412+.573*pow(.5+.5*cos(r.x*74.+P.x),3.);
          float spec=params.x*(.718+.851*moulded);
          color+=spec*(.382*lineLight+.139*raincoat)*vec3(.812,.948,1.);
          color+=spec*(.66*cornice+.248*crossbar*broken)*warm;
          color+=hood*spec*streak*.54;
          color+=ankle*(.11+.73*fleck)*params.y*vec3(.149,.177,.22);
          color+=base*hood*(1.-white*.91)*(.057+.113*sat(n.x))*vec3(.814,.878,1.);
          float black=1.-smoothstep(.013,.105,dot(color,vec3(.282,.555,.163)));
          color*=1.-black*mix(.34,.2,white);
          float trimLight=smoothstep(.802,.957,local.y);
          color+=trimLight*(1.-hood*.114)*vec3(.78,.816,.875)*(.34*params.y+.031)*sat(n.y);
        }
        if(P.z<8.6) {
          // A translucent awning lights the saddle. A blue edge from
          // the side window reflects in the moulded inner footwell.
          float leather=smoothstep(.575,.653,local.y)*smoothstep(.0,.087,local.z);
          float board=(1.-smoothstep(.31,.444,local.y))*(1.-smoothstep(-.07,.191,local.z));
          float gloss=1.-smoothstep(.168,.213,params.x);
          vec3 ceiling=normalize(vec3(3.113,1.737,10.328)-P);
          vec3 cold=normalize(vec3(3.172,2.822,9.321)-P);
          float nap=pow(sat(dot(r,ceiling)),11.);
          float rim=pow(sat(dot(r,cold)),8.);
          float nose=1.-smoothstep(.01,.176,abs(local.z-.084));
          float blue=sat(dot(n,normalize(vec3(-.58,.937,-.931))));
          color+=gloss*(.211*nap*leather*warm+.32*rim*board*cool);
          color+=gloss*(.27*board+.101*nose)*pow(blue,4.)*cool;
          color+=mix(.073*cool,.046*warm,sat(n.z+.34))*(.34+.66*sat(n.y));
          float toe=1.-smoothstep(.089,.314,abs(local.z-.013));
          float gleam=pow(sat(dot(r,normalize(vec3(-.415,.429,.562)))),6.);
          float crown=pow(sat(n.y),3.);
          color+=gloss*leather*crown*(.091+.163*gleam)*vec3(1.,.643,.277);
          float instep=1.-smoothstep(.347,.557,local.y);
          color+=gloss*instep*toe*(.056+.317*crown)*cool;
          float slash=pow(sat(dot(r,normalize(vec3(-.482,.436,-.777)))),21.);
          color+=.121*toe*slash*cool;
          float blade=pow(sat(dot(r,normalize(vec3(.349,.261,-.843)))),16.);
          color+=toe*1.235*instep*blade*cool;
          color+=gloss*.04*instep*warm;
          color+=gloss*.013*smoothstep(.17,.331,local.y)*mix(cool,warm,sat(n.z));
        }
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
          color*=.489-.193*side;
          vec3 store=vec3(.073,.099,.129)*(.72+.28*running);
          vec2 panel=P.xy+r.xy*(P.z-4.89)/max(.23,-r.z);
          float hinge=1.-smoothstep(.031,.139,abs(fract(panel.x*.42)-.5));
          color+=store*hinge*side*(1.-smoothstep(.237,.818,abs(panel.y-1.294)));
          color+=vec3(.061,.108,.124)*smoothstep(.38,.82,running)*pow(sat(r.y),2.);
          float sky=smoothstep(.22,.86,r.y);
          color+=sky*vec3(.016,.013,.019)*fresnel;
        } else if(biker && local.y>1.28 && params.z>.5) {
          color*=.451;
          color+=cool*.197*glint(dot(r,L))+.019*smoothstep(1.416,1.51,local.y);
        }
        if(biker)color*=mix(.736,1.,1.-smoothstep(.57,.978,local.y));
        color*=mix(.85+seed*.238,1.,road);
        color*=ao*pool;
        float bright=white*parked*smoothstep(.016,.42,P.y);
        color+=vec3(.021,.019,.016)*bright;
        if(parked>.0) {
          float shoulder=smoothstep(.54,.773,local.y);
          float bulb=pow(sat(dot(r,normalize(vec3(.049,.331,-.935)))),31.);
          float low=pow(sat(dot(r,normalize(vec3(.609,.165,-.607)))),22.);
          color+=.321*low*white*params.y*parked*warm;
          color+=shoulder*bulb*params.x*.249*warm;
          // The running lamp on the grey scooter grazes the parked row.
          // A headlight coming from the road adds a cool moving edge.
          vec3 fromLight=vec3(3.3,.871,9.763)-P;
          vec3 toward=normalize(fromLight);
          float spill=white/(1.+.617*dot(fromLight,fromLight));
          float tint=sat(dot(n,toward));
          float rim=pow(tint,3.)*.268+glint(dot(r,toward));
          float kick=pow(sat(dot(r,normalize(vec3(.673,.012,-.739)))),41.);
          color+=spill*warm*(rim*(.361+params.x)+tint*base*.617);
          color+=params.y*kick*2.21*white*cool;
          float apron=smoothstep(-.741,-.584,local.z)*(1.-smoothstep(-.555,-.386,local.z));
          float lowRim=.64+sat(abs(n.z))*.322;
          color*=1.-(1.-lowRim)*white*apron;
          float high=smoothstep(.716,.859,local.y)*params.z;
          color+=.15*pow(sat(dot(n,toward)),3.)*high*parked;
        }
        color+=vec3(.002,.0018,.0025)+road*vec3(.009,.008,.011)*(1.-.48*tinted);
        if(P.z<13.12) {
          vec3 passing=vehicleLight(P,n,r);
          if(biker&&params.x<.2)passing*=.181;
          if(parked>.0)passing*=.671;
          color+=passing*(base+.102+.152*params.x)*ao;
        }
        if(parked>.0||P.z<8.6) {
          // Twin circumferential rain channels and oblique shoulder cuts.
          float radial=length(vec2(local.y-.213,abs(local.z)-.611));
          float tread=sat((radial-.171)*38.)*(1.-smoothstep(.211,.217,radial))*(1.-smoothstep(.04,.059,abs(local.x)));
          float angle=atan(local.y-.213,local.z-(local.z<0.?-.612:.61));
          float groove=1.-smoothstep(.002,.004,abs(abs(local.x)-.019));
          float line=smoothstep(.36,.494,abs(fract(angle*6.366+abs(local.x)*24.)-.5));
          color*=1.-tread*(.334*groove+.257*line);
        }
        float frequency=local.x*66.+local.y*52.334;
        float bandwidth=fwidth(frequency);
        if(params.w<0.) {
          // Prismatic reflector behind the clear cover of an unlit lamp.
          float prism=sin(frequency*6.283)*max(0.,1.-bandwidth);
          float crest=max(0.,dot(n,V));
          float bulb=pow(crest,24.);
          color*=.369+.121*prism+.101*sin(local.y*167.);
          color+=(.043+.039*prism+.219*bulb)*vec3(.96,.98,1.);
          color+=.146*vec3(1.,.74,.331)*pow(sat(dot(r,L)),4.);
        }
        color=mix(color,base,max(0.,params.w));
        color=mix(color,vec3(.036,.033,.047),.81*smoothstep(22.,55.,abs(P.x)));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  finish.defaultAttributeValues.steering=[0];
  return finish;
}
