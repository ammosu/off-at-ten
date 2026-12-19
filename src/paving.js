import { Vector4 } from 'three';
import { fittings } from './tenants.js';
import { lamps } from './car/layout.js';
import { D } from './dimensions.js';
import { finish,reflectionCode } from './finish.js';
import { builder } from './parts.js';

const stone=`
// Brecciated white marble. A wide cloudy intrusion breaks up into blue
// graphite flakes, with finer pale fractures crossing the dark field.
vec3 marble(vec2 uv,float seed) {
  vec2 p=uv+vec2(seed*13.8,seed*21.2);
  p=mat2(.88,-.48,.48,.88)*p;
  p.y*=1.66;
  vec2 m=p+pairAt(p*5.7)*.127+pairAt(p*19.2)*.041+pairAt(p*78.)*.017;
  float cloud=.65*softNoise(m*4.)+.35*softNoise(m*9.6);
  float breccia=.48*noiseAt(m*17.6)+.28*noiseAt(m*40.)+.16*noiseAt(m*119.)+.08*noiseAt(m*344.);
  // The tiny sharp fragments often sit a little apart from the parent seam.
  vec2 shard=mat2(.723,-.69,.69,.723)*p*vec2(1.,1.38);
  float spar=.47*noiseAt(shard*26.)+.31*noiseAt(shard*61.)+.22*noiseAt(shard*131.);
  float body=cloud*.43+breccia*.32+spar*.25;
  float flakes=smoothstep(.532,.759,body);
  float dark=smoothstep(.592,.725,body)*(.46+.54*noiseAt(m*215.));
  float mica=smoothstep(.573,.805,noiseAt(m*49.)*.35+noiseAt(m*73.)*.65);
  float needles=smoothstep(.407,.877,cloud)*smoothstep(.49,.731,noiseAt(m*46.)*.68+breccia*.32);
  float brittle=bell((body-.614)*118.)*.032;
  vec3 tint=vec3(.849,.846,.827);
  tint+=(cloud-.5)*vec3(.091,.084,.068)+(breccia-.5)*.054;
  tint-=vec3(.198,.183,.151)*flakes+vec3(.204,.194,.171)*dark;
  tint+=brittle+.082*flakes*mica-.19*needles;
  tint-=.015*mica;
  float broken=smoothstep(.582,.69,spar);
  tint-=vec3(.195,.184,.159)*broken*smoothstep(.416,.634,cloud);
  tint+=.052*(spar-.5)*(1.-broken);
  tint+=.014*noiseAt(uv*73.);
  float along=length(vec2(uv.x-.03,uv.y-.03));
  // Fine chips in the polished lane get a little lost in the reflection.
  tint=mix(tint,vec3(.874,.869,.845),.174*fade(along*1.31));
  tint+=vec3(.025,.021,.015)*(seed-.5);
  return tint;
}

vec3 nero(vec2 p) {
  float chalk=noiseAt(p*196.)-.5;
  vec2 uv=p+pairAt(p*18.)*.014+pairAt(p*51.)*.006;
  float crack=abs(uv.x+.262*uv.y-.052+.007*sin(uv.y*43.));
  float edge=bell(crack*101.);
  float mineral=noiseAt(uv*73.);
  float jags=noiseAt(uv*328.);
  float clusters=.55*mineral+.29*jags+.16*chalk+.08;
  float vein=edge*(.018+smoothstep(.461,.593,clusters)*.608)*fade(max(.0,-.155-p.y)*8.);
  float flake=smoothstep(.748,.824,clusters)*.392*fade(crack/.234);
  float splinter=abs(uv.x+.151*uv.y+.051+.015*sin(uv.y*24.));
  flake+=bell(splinter*111.)*smoothstep(.607,.79,jags)*.41;
  flake+=bell((crack-.066)*137.)*smoothstep(.65,.77,clusters)*.307;
  float cloud=.033*softNoise(uv*13.)+.023*noiseAt(uv*43.);
  float wear=bell((p.y+.261)*81.)*(.04+cloud*2.7)*smoothstep(.25,.69,mineral);
  wear+=.057*noiseAt(uv*vec2(26.,6.))*fade(max(0.,abs(p.x)-.335)*6.)*fade(abs(p.y+.14)*3.);
  float gap=abs(p.x+.386*p.y+.323+.03*sin(4.81*p.y));
  float nick=bell((gap-.073)*507.)*smoothstep(.26,.71,clusters);
  float quartz=bell((sin(2.894*uv.x)+uv.y*.62)*448.)*.027;
  return vec3(.075,.081,.111)+1.49*cloud+.061*chalk+wear+vein*.761+flake*.713+.078*nick+quartz;
}
`;

export function paving(parent,ctx) {
  const {hallRight:r,hallBack:b,officeX:l,stairX,spacing}=D;
  const material=finish('Pale marble and black granite',reflectionCode+stone+`
    const float left=${l};
    const float back=${b};
    const float right=${r};
    const float stairs=${stairX};
    const float moduleSize=${D.marble.toFixed(3)};
    const vec2 origin=vec2(${D.marbleStart.join(',')});
    const float border=${D.floorBand};
    const float corner=${D.inlaySmall/2};
    const float centre=${D.inlay/2};
    const float westernJoint=${D.cutTile};
    uniform float warmth;
    uniform float aperture;
    uniform vec4 furniture[2];
    uniform float stand;
    uniform float cart;
    // A diffuse secondary bounce in the back mirror. The ceiling lamps
    // image in the black sill has to survive the rough floor's mip filter.
    vec3 lamps(vec2 p,vec3 eye) {
      if(aperture<=.01 || abs(p.x)>.52 || p.y>.19 || eye.y<=.1 || eye.z<=.01)return vec3(0.);
      vec2 slope=-eye.xz/eye.y;
      float through=abs(p.x+slope.x*(-.29-p.y)/slope.y);
      float gate=(1.-smoothstep(.405*aperture,.449*aperture,through))*smoothstep(.042,.259,aperture);
      vec2 ceil=p+slope*${D.carH};
      if(ceil.y>${D.rear})return vec3(0.);
      ceil.y=${2*D.rear-lamps.z}-ceil.y;
      // The reflection is vertically smeared where shoes have scoured the stone.
      vec2 rough=pairAt(p*vec2(24.,8.))*.115+pairAt(p*vec2(114.,41.))*.061+pairAt(p*426.)*.048;
      ceil+=rough*vec2(.513,1.396);
      float gouge=abs(p.x+.124-(p.y+.115)*.93);
      float dimple=bell(gouge*506.)*bell((p.x+.124)*57.);
      ceil.x+=.139*dimple;
      // Rays also fold against either side panel. The grazing rays in
      // the centre of the diffuser panel cut across the handrail.
      float x=abs(abs(ceil.x)+.019-${D.carW/2});
      float along=ceil.y;
      float row=clamp(floor(.5+along/${lamps.pitch}),-1.,1.);
      vec2 d=vec2((x-${(D.carW/2-lamps.x).toFixed(3)})*1.327,(along-row*${lamps.pitch})*.919);
      float bright=step(.5,abs(row))*(1.-.579*step(.5,-row));
      vec3 c=mix(vec3(1.,.513,.146),vec3(1.,.932,.782),step(.1,-row));
      float lamp=mix(.019,.361,bright)*exp(-dot(d,d)*139.)+.027*exp(-dot(d,d)*47.);
      vec3 light=c*lamp;
      float diffuser=bell((x-.548)*9.91)*bell((ceil.y-.163)*6.93);
      light+=vec3(.252,.251,.201)*diffuser;
      light+=vec3(.016,.014,.018)*fade(abs(ceil.y)*1.5);
      return light*gate*fade(max(.0,p.y)/.123)*fade(max(0.,1.56*abs(ceil.x)-2.14));
    }
    vec3 finishSurface(vec3 eye) {
      vec2 p=at.xz;
      // The two lifts sit on alternate squares. The simpler field near
      // the offices has narrower cuts, with an extra joint running east.
      vec2 index=floor((p-origin)/moduleSize);
      vec2 tile=mod(p-origin,moduleSize);
      vec2 c=tile-.5*moduleSize;
      vec2 borders=.5*moduleSize-abs(c);
      if(p.x<origin.x) {
        float across=origin.x-p.x;
        borders.x=min(across,abs(across-westernJoint));
        index.x=across<westernJoint?-1.:-2.;
      }
      if(index.y==1.) {
        index.y+=.5*step(0.,c.y);
        borders.y=min(borders.y,abs(c.y));
      }
      float seed=textureLod(randomTable,(index+23.5)/512.,0.).r;
      // Short cuts run across the office threshold.
      if(index.x==-1. && index.y>1.)seed=.739;
      if(index.x==-1. && index.y==1.)seed=.337;
      if(index.x==-2. && index.y>1.)seed=.8377;
      if(index.x==-2. && index.y==1.)seed=.261;
      if(index.x==0. && index.y==1.5)seed=.5545;
      float join=min(borders.x,borders.y);
      float sides=min(p.x-left,right-p.x);
      float wall=min(sides,back-p.y);
      if(p.x>stairs) wall=min(wall,p.y);
      else if(p.y<0.) wall=min(wall,stairs-p.x);
      float officeBand=mix(.013,.16,smoothstep(.94,.96,p.y));
      float edge=min(sides,min(back-p.y-.154,p.x>stairs?p.y:(p.y<0.?stairs-p.x:2.)));
      edge=min(edge,p.x-left-officeBand);
      float threshold=rect(vec2(p.x+3.71,p.y-.038),vec2(.545,.167));
      float doorway=min(abs(p.x),abs(p.x+${spacing.toFixed(1)}));
      float doorstrip=rect(vec2(doorway,p.y+.1),vec2(.463,.1+border));
      // The black border of the white field continues into the steel reveals.
      float black=min(edge-border,min(doorstrip,threshold));
      // Four clipped corners surrounding a larger centre inset.
      // Use distance to the nearest motif. Taking derivatives of the
      // modulo across tile edges would punch pinholes along the inlays.
      float n=clamp(floor(((p.x-origin.x)/moduleSize+.5)*.5),0.,2.);
      vec2 block=abs(p-origin-moduleSize*vec2(.5+2.*n,.5));
      float inlay=min(rect(block,vec2(centre)),rect(block-(.5*moduleSize-corner),vec2(corner)));
      float cut=abs(block.x-block.y)*.707;
      if(block.x<centre||block.x>.5*moduleSize-2.*corner||inlay<.0001)cut=2.;
      float ink=edgeAA(min(inlay,black));
      float pixel=length(fwidth(p));
      float gap=clamp((.00184+pixel*.52-min(abs(inlay),min(cut,join)))/max(.0002,pixel),0.,1.);
      vec3 stone=marble(p,seed);
      float shortCuts=smoothstep(2.13,2.61,-p.x);
      stone=mix(stone,vec3(.815,.816,.797),shortCuts*.239);
      vec3 albedo=mix(stone,nero(p)+shortCuts*.044,ink);
      albedo*=1.-.361*gap*smoothstep(-.002,.002,black);
      float dist=length(vec2(doorway,p.y-.22));
      float ambient=.96+.063*bell(dist*.85)+.029*bell((p.x+3.1)*1.7);
      if(p.y<0. && p.x<stairs) ambient=.81;
      float ao=.56+.24*smoothstep(0.,.075,wall)+.2*smoothstep(.005,.39,wall);
      float recess=fade(max(0.,p.y)*5.9)*fade(max(.0,doorway-.419)*32.);
      ao=mix(ao,.921,recess);
      float trim=exp(-abs(p.y)*57.);
      float worn=noiseAt(p*29.)*.43+noiseAt(p*127.)*.57;
      albedo+=ink*trim*worn*.161*step(.414,doorway);
      albedo+=ink*exp(-abs(doorway-.42)*138.)*.123*recess;
      albedo+=ink*(.034+.059*worn)*fade(abs(p.y-.032)*19.54)*step(.446,doorway);
      albedo+=vec3(.023,.027,.023)*smoothstep(1.68,3.32,-p.x);
      albedo*=ambient*ao;
      albedo+=vec3(.078,.079,.099)*fade(abs(inlay)*.84)*ink*step(.371,p.y);
      albedo+=vec3(.035,.03,.025)*ink*bell((p.x-left-.121)*21.);
      vec2 rack=p-vec2(${D.rackX},${D.rackZ});
      float sr=sin(${D.rackAngle}),cr=cos(${D.rackAngle});
      float feet=rect(mat2(cr,sr,-sr,cr)*rack,vec2(${D.rackW/2},${D.rackD/2}));
      float drip=bell((feet-.013)*18.)*.17+fade(max(0.,feet)/.037)*.39;
      albedo*=1.-stand*(drip+.23*fade(length(rack*vec2(2.1,2.8))));
      float shade=0.;
      for(int i=0;i<2;i++){
        vec4 box=furniture[i];
        if(box.z<=.0)continue;
        vec2 local=p-box.xy;
        float occ=rect(local,box.zw);
        shade+=.15*fade(max(.0,occ)/.269)+.53*fade(max(.0,occ+.082)/.187);
        shade+=.19*fade(length(local/(box.zw*1.04)));
      }
      if(cart>.5) {
        vec2 wheels=abs(p-furniture[0].xy)-vec2(.353,.214);
        shade+=.51*fade(length(wheels*vec2(12.,21.)));
      }
      albedo*=max(.08,1.-shade);
      albedo*=vec3(1.)-vec3(.023,.011,.014)*smoothstep(2.14,3.1,-p.x);
      float adhesive=ink*bell((back-p.y-.128)*18.);
      float moisture=.61*noiseAt(p*43.)+.39*noiseAt(p*225.);
      float wear=.48*noiseAt(p*9.)+.24*noiseAt(p*32.)+.28*moisture;
      float patchy=bell((p.x+2.481)*8.116)*smoothstep(.414,.576,wear);
      albedo+=vec3(.201,.187,.151)*patchy*adhesive;
      albedo+=vec3(.181,.176,.167)*smoothstep(.32,.71,moisture)*adhesive;
      albedo+=vec3(.114,.131,.167)*adhesive*bell((p.x+2.62)*2.);
      albedo+=vec3(.28,.265,.237)*ink*bell((p.x-left-.19)*25.);
      albedo+=vec3(.081,.072,.053)*bell((p.x-left-.121)*13.2)*ink*moisture;
      albedo*=vec3(1.+warmth,1.,1.-warmth);
      // Break up the filmed reflections most strongly near the tile bevel.
      vec2 rough=pairAt(p*72.)*.0018+pairAt(p*7.)*.003+pairAt(p*382.)*.00093;
      rough+=pairAt(p*146.)*.004*fade(join/.01);
      float grazing=pow(1.-abs(eye.y),3.);
      float blur=mix(2.30,1.68,ink)+.49*noiseAt(p*46.);
      float lod=log2(max(1.,float(textureSize(map,0).y)/720.));
      vec3 specular=projected(rough,blur+lod);
      float weight=mix(.092,.056,ink)+grazing*.33;
      float strip=(1.-smoothstep(-.04,.14,p.y))*fade(max(0.,abs(p.x)-.421)*14.);
      weight*=1.-recess*(.52-.23*aperture*strip);
      weight*=1.-.63*edgeAA(threshold);
      weight+=.031*bell((p.x+2.72)*2.07)*bell((p.y-1.72)*2.01);
      weight*=1.-.326*shortCuts*(1.-smoothstep(.068,.42,max(specular.b,specular.g)));
      weight*=1.-min(.916,.741*shade);
      float openPass=smoothstep(.18,.99,aperture)*strip;
      float spill=smoothstep(.042,.586,aperture)*bell(p.x*1.75)*exp(-abs(p.y-.063)*4.27);
      float dust=ink*(.47+.53*noiseAt(p*vec2(18.,7.)));
      vec3 scatter=vec3(.098,.078,.061)*openPass*dust*.393+vec3(.072,.064,.054)*spill*(1.-ink);
      return linearize(albedo)*(1.-weight*.57)+specular*weight+lamps(p,eye)+scatter;
    }
  `,{...ctx.floor,warmth:{value:0},aperture:{value:0},stand:{value:1},cart:{value:0},
    furniture:{value:[new Vector4(),new Vector4()]}});
  const p=builder(parent);
  p.plane(material,r-l,b,(r+l)/2,0,b/2,-Math.PI/2);
  p.plane(material,stairX-l,3,(stairX+l)/2,0,-1.50,-Math.PI/2);
  for(const x of [0,-spacing])p.plane(material,D.doorW+.04,.27,x,0,-.135,-Math.PI/2);
  for(const mesh of p.flush()) mesh.userData.floor=true;
  let last;
  return (f,door)=>{
    if(last!==f){
      const u=material.uniforms;
      const boxes=u.furniture.value;
      for(const box of boxes)box.set(0,0,0,0);
      u.stand.value=0;
      u.cart.value=f===2?1:0;
      let index=0;
      for(const [id,x,z,w,d] of fittings.get(f)??[]) {
        if(id==='stand')u.stand.value=1;
        else boxes[index++].set(x,z,.437*w,.44*d);
      }
      last=f;
    }
    material.uniforms.warmth.value=f===10?0:Math.sin(f*2.1)*.034;
    material.uniforms.aperture.value=door;
  };
}
