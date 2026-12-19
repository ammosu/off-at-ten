import * as T from 'three';
import {oncoming,passingLight} from './headlights.js';
import {surfaceUniforms} from './surfaces.js';
import {NIGHT} from './plan.js';

// The whole machine (including its rider) is one instanced draw. Colour
// tags select a finish per surface. On a tyre the spare channels are
// width and azimuth, on a lens they are coordinates on its aperture.
const common=`
  varying vec3 P,N,local;
  varying vec3 base;
  varying vec4 coat;
  varying vec3 detail;
  varying float age;
`;

const vertex=`
  ${common}
  attribute vec2 axle;
  void main(){
    mat4 pose=modelMatrix*instanceMatrix;
    vec3 p=position, n=normal;
    local=p;
    // A rigid wheel rotation in its own axle plane, including brake
    // rotor, tread and valve. The caliper and hose stay on the fork.
    if(axle.y>.0) {
      float angle=-pose[3].x*sign(pose[2].x)/axle.y;
      mat2 turn=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
      p.zy=axle+turn*(p.zy-axle);
      n.zy=turn*n.zy;
    }
    P=(pose*vec4(p,1.)).xyz;
    N=normalize(mat3(pose)*n);
    float seed=dot(instanceColor,vec3(6.38,7.72,3.19));
    if(pose[3].z<11.8)seed+=pose[3].x*.811;
    age=fract(abs(seed));
    base=color;
    // strength of specular lobe, roughness, bare metal, emitted fraction
    coat=vec4(.096,.47,0.,0.);
    detail=vec3(0.);
    if(color.r< -1.5){
      float tag=-color.r;
      detail.x=tag;
      if(tag<2.5){
        base=vec3(.018,.017,.018);coat.xy=vec2(.074,.69);
        detail.yz=color.gb;
      }else if(tag<4.5){
        base=vec3(tag-3.,color.gb);coat.xy=vec2(.71,.155);
      }else if(tag<5.5){
        base=vec3(.031,.03,.033);coat.xy=vec2(.124,.545);
      }else if(tag<6.5){
        base=vec3(.016,.016,.019);coat.xy=vec2(.149,.479);
      }else if(tag<7.5){
        base=vec3(.319,.006,.005);coat.xy=vec2(.53,.213);
      }else if(tag<8.5){
        base=vec3(.053,.068,.098);coat.xy=vec2(.827,.076);
      }else if(tag>12.5&&tag<13.5) {
        base=vec3(.077,.073,.074);coat.xy=vec2(.084,.729);
        detail.yz=color.gb;
      }else{
        base=vec3(.178);coat.xy=vec2(.71,.108);
        detail.yz=color.gb;
      }
    }else if(color.r<0.) {
      if(color.g<0.) {
        base=vec3(4.17,3.59,2.76);coat.w=1.;
      }else if(color.b<0.){
        base=vec3(1.97,.031,.017);coat.w=1.;
      }else{
        base=instanceColor;
        detail.xy=vec2(1.,color.g);
        float oxidized=smoothstep(.847,.99,age);
        base=mix(base,vec3(.311,.273,.246),.155*oxidized);
        // Metallic flake over grey and silver base coats. White enamel
        // remains diffuse below its clear layer.
        float tint=max(max(base.r,base.b),base.g)-min(min(base.r,base.b),base.g);
        float silver=(1.-smoothstep(.051,.106,tint))*smoothstep(.106,.25,base.g)
          *(1.-smoothstep(.617,.784,base.g));
        coat.xy=vec2(.78-age*.137-.235*oxidized,.108+age*.112+.127*oxidized);
        coat.x+=.246*silver;
        detail.z=silver;
      }
    }else if(color.g<0.){
      if(color.b<0.){
        base=vec3(.83,.18,.009);coat.xy=vec2(.59,.219);
      }else if(color.b>.1){
        // The swept steel disc is rougher than a cut rim.
        base=vec3(.408,.412,.418);coat.xyz=vec3(.594,.285,.457);
      }else{
        base=vec3(.682,.657,.608);coat.xyz=vec3(.987,.134,1.);
      }
    }else if(color.b<0.) {
      base=vec3(.007,.008,.011);
      coat.xy=vec2(.542,.168);
    }
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`;

const fragment=`
  ${common}
  ${passingLight}
  uniform sampler2D grain;
  const vec3 sodium=vec3(1.,.711,.439);
  const vec3 shop=vec3(.63,.812,1.);
  float sat(float v){return clamp(v,0.,1.);}
  float sq(float v){return v*v;}
  float band(float d,float w,float k) {return 1.-smoothstep(w,w+k,abs(d));}
  float spec(vec3 r,vec3 l,float w) {
    float a=sq(w);
    return a/(sq(1.-min(1.,dot(r,l))+a)+.0000013);
  }

  // Long strip lights and backlit shopfronts reflected by rounded panels.
  // Follow the reflected ray to the actual shop and vestibule planes.
  vec3 environment(vec3 r,float width) {
    float street=step(0.,r.z);
    float t=abs(mix(4.8,27.8,street)-P.z)/max(abs(r.z),.083);
    vec2 hit=P.xy+r.xy*t;
    float blur=min(2.5,t*width);
    float mullion=band(fract(hit.x*.56)-.5,.045,.026+blur*.31);
    float window=band(hit.y-1.56,1.03,.36+blur);
    float panel=texture2D(grain,vec2(floor(hit.x*.56)*.00781,.75)).r;
    float box=band(hit.y-2.47,.061,.064+blur);
    float fascia=band(hit.y-3.18,.102,.203+blur);
    float signs=band(fract(hit.x*.205)-.5,.071,.028+blur*.19)*band(hit.y-2.26,.88,.22+blur);
    vec3 hue=mix(shop,sodium,street*step(.03,hit.x));
    vec3 result=hue*(window*(.023+.118*panel)*(1.-.78*mullion)+
      (.221*box+.178*fascia+.25*signs)*(.17+.83*panel));
    // Looking along the street the shop windows fall away. Ease out
    // both facades before selecting the other side at grazing angles.
    result*=smoothstep(.063,.292,abs(r.z));
    float head=band(r.y-.172+r.x*.045,.008,.023+width);
    float lamps=pow(.5+.5*cos(r.x*58.+P.x*.7),5.);
    result+=mix(shop,sodium,street)*(.047+.27*lamps)*head;
    vec2 ceiling=P.xz+r.xz*(3.24-P.y)/max(.074,r.y);
    float edge=band(ceiling.y-8.68,.031,.052+width*5.);
    float soffit=band(ceiling.y-7.28,.91,.22+width*4.);
    float strip=band(fract(ceiling.x*.347)-.5,.104,.06+width);
    result+=shop*smoothstep(.04,.28,r.y)*(.259*edge+soffit*(.027+.086*strip));
    // The far edge of the pavement and its bright wet kerb form a
    // softer, lower reflection on the belly of the side cover.
    result+=vec3(.043,.037,.031)*sat(-r.y)*(.65+.48*cos(r.x*5.27));
    float sill=band(r.y+.296-.069*r.x,.036,.131+width*2.);
    result+=shop*.065*sill*(.65+.35*cos(r.x*9.7));
    return result;
  }

  // The filament sits behind the prism surface. Reflections slide from
  // facet to facet as the viewer moves, even with the lamp switched off.
  vec3 rearLens(float kind,vec3 n,vec3 v,vec3 highlight,vec3 light) {
    vec2 uv=vec2(detail.y-2.*kind,detail.z)*2.-1.;
    // Stamped silver cups behind the ruby lens. Keep the large
    // optical patterns visible at a distance. Suppress only the
    // narrow fluting when its pitch falls below a pixel.
    vec2 size=fwidth(uv);
    float pitch=1.-smoothstep(.027,.091,size.x);
    float rib=.5+.5*cos(uv.x*231.+1.21*sin(3.8*uv.y));
    float row=.5+.5*sin(uv.y*23.+.62*cos(uv.x*47.));
    float matrix=mix(.315,rib*row,pitch);
    float flash=band(uv.y-.746,.019,.028+size.y*.56);
    float rim=1.-smoothstep(.81,1.,abs(uv.y));
    float core=0.;
    if(kind<1.5){
      // A deep cup under each side of the swept upper edge.
      vec2 p=vec2((abs(uv.x)-.154)*8.05,uv.y+.055);
      float d=length(p);
      core=.48*band(d,.264,.587)+.33*band(d-.76,.028,.087);
      core+=.542*band(uv.y-.43+.193*cos(5.7*uv.x),.043,.057);
    }else if(kind<2.5){
      float course=abs(uv.y)-.356;
      core=.877*band(course,.128,.132)*(.77+.23*cos(uv.x*79.)*pitch);
    }else if(kind<3.5){
      float d=length(vec2(4.96*uv.x,uv.y));
      core=.74*band(d,.053,.573)+.42*band(d-.694,.033,.052);
      core+=.33*band(d-.883,.02,.061);
    }else{
      float course=fract(uv.y*3.11+.072*cos(12.*uv.x))-.5;
      core=.473*band(uv.x,.14,.243)*band(uv.y,.28,.613);
      core+=.293*band(course,.06,.137)*pitch;
    }
    vec3 ruby=vec3(1.,.016,.008);
    float edge=smoothstep(.9,.998,abs(uv.x));
    float face=abs(dot(v,n));
    float slice=.48+.52*rim;
    float red=(.138+.174*matrix+.199*core)*slice;
    vec3 color=ruby*red*(.585+.92*light)*(.55+.45*face);
    if(detail.x>14.5)color=vec3(1.,.026,.012)*(.192+rim*(.284+1.423*core+.343*matrix));
    color+=vec3(1.,.46,.369)*(.032+flash*.158)*slice;
    color+=highlight*vec3(.773,.454,.371)*(.56+.46*matrix);
    return color*(1.-edge*.61);
  }

  vec3 optic(vec3 n,vec3 v,vec3 r,vec3 highlight,vec3 light) {
    vec2 uv=detail.yz*2.-1.;
    float edge=max(abs(uv.x),abs(uv.y));
    float face=abs(dot(v,n));
    vec2 offset=vec2(.22*dot(r,vec3(.66,0.,.73)),.16*r.y);
    vec2 bulb=uv+offset;
    float foot=max(fwidth(uv.x),fwidth(uv.y));
    float dist=length(bulb*vec2(2.21,1.));
    // Cut a shallow silver bowl in horizontal courses. Each stamped
    // flute sees a different slice of sky or shop, while the clear cover
    // above them reflects an uninterrupted band of light.
    vec2 bowl=uv*vec2(1.-.166*sq(uv.y),1.-.208*sq(uv.x));
    bowl+=offset*(.703-.32*dot(uv,uv));
    float layer=bowl.y*2.96+.139*abs(bowl.x)+.213*bowl.x*bowl.x+.042*sin(6.41*bowl.x);
    float course=floor(layer);
    float slat=(bowl.x+.015*sin(7.*bowl.y))*(8.2+cos(course*2.61))+.18*sin(course);
    vec2 p=fract(vec2(slat,layer))-.5;
    float phase=dot(floor(vec2(slat,layer)),vec2(13.625,8.29));
    float turn=sin(phase)+.74*cos(phase*3.319)+.087*sin(33.2*bowl.x+6.77*bowl.y);
    float ramp=bowl.y*.68+turn*.267+p.x*.426-.22*p.y;
    float image=sin(5.2*ramp+2.97*bowl.x+2.14*r.y);
    float silver=.5+.5*image;
    float joint=band(.5-abs(p.x),.022,.043)+.434*band(.5-abs(p.y),.012,.025);
    float wall=band(ramp-.21,.027,.052+foot);
    float rib=band(fract(slat*2.14)-.5,.018,.072)*(1.-smoothstep(.014,.036,foot));
    float striation=band(fract(bowl.x*41.+.093*sin(23.*bowl.y))-.5,.014,.118);
    float notch=band(fract(bowl.y*12.)-.5,.008,.038);
    float facets=.019+.127*pow(silver,3.)+.133*joint+.062*rib+.46*wall;
    facets+=.051*(striation+notch)*(1.-smoothstep(.007,.023,foot));
    float flutes=mix(.109,facets,1.-smoothstep(.024,.103,foot));
    float slit=band(uv.y-.175*sq(uv.x)-.012,.004,.011+foot*.47);
    float prism=flutes+.115*slit;
    vec3 color=mix(vec3(.59,.743,.882),vec3(1.,.872,.686),silver)*prism;
    color*=.58+.45*band(uv.y,.43,.38);
    // Occlusion behind the socket, a parabolic return around the base
    // and a little silver tab hanging in front of the lamp.
    float hood=1.-smoothstep(.221,.253+foot,dist);
    float filament=band(dist,.026,.041+foot);
    float top=sat(.5-2.61*bulb.y);
    float ferrule=band(dist-.192,.012,.013+foot);
    float returnLip=band(dist-.237,.007,.01+foot);
    float bulbGlass=.014+.286*ferrule*top+.174*returnLip;
    bulbGlass+=band(dist-.128,.008,.021+foot)*(.059+.28*(1.-top));
    bulbGlass+=.109*filament+.211*band(length(bulb-vec2(.031,.059)),.016,.011+foot);
    color=mix(color,vec3(.897,.94,1.)*bulbGlass,hood);
    color+=vec3(.369,.31,.284)*band(bulb.x,.006,.012+foot)*band(bulb.y+.376,.119,.091);
    color+=vec3(.18,.171,.156)*band(edge-.94,.011,.034+foot);
    color*=.37+.63*(1.-smoothstep(.939,1.,edge));
    if(detail.x>13.5){
      // Bright dipped beam with a silver border.
      float hot=1.-smoothstep(.42,.996,edge);
      float direct=smoothstep(.066,.891,face);
      float intensity=.262+hot*(.551+2.94*direct)+slit*.483+filament*1.3;
      return vec3(1.,.877,.714)*intensity+highlight*.26;
    }
    if(detail.x>9.5){
      float orange=band(length(bulb*vec2(1.,.86)),.201,.477);
      color=mix(.77*color,vec3(1.,.27,.027)*(.247+.72*prism),orange);
      if(detail.x>10.5) {
        float matrix=.5+.5*sin(uv.y*38.)*cos(uv.x*57.);
        color=vec3(1.,.017,.008)*(.091+.26*prism+.079*matrix);
      }
      if(detail.x>11.5){
        float core=band(uv.y+.146,.082,.186)+.6*band(uv.y-.428,.036,.081);
        color=mix(color,vec3(1.,.279,.012)*(.59+1.521*prism+1.708*core),.27+.72*orange);
      }
    }
    color*=.487+.714*light;
    color*=.511+.489*face;
    color+=highlight*(.348+.116*slit+.217*edge);
    color+=vec3(.084,.079,.076)*band(uv.y-.789,.002,.011+foot);
    return color;
  }

  void main(){
    vec3 V=normalize(cameraPosition-P);
    bool road=P.z>11.8;
    float y=P.y-(road?${NIGHT.roadY}:0.);
    float tag=floor(detail.x+.5);
    bool enamel=tag==1.;
    bool rubber=tag==2.;
    bool vinyl=tag==6.;
    float age2=age*age;
    vec2 uv=vec2(local.x+.823*local.z,local.y+.34*local.z)+age;
    vec4 grain1=texture2D(grain,uv*1.781)-.5;
    vec4 grain2=texture2D(grain,uv*.107)-.5;
    vec3 n=normalize(N+grain1.xyz*(.003+.119*coat.y*coat.y));
    vec3 R=reflect(-V,n);
    float facing=sat(abs(dot(n,V)));
    float fresnel=pow(1.-facing,4.);
    float white=smoothstep(.51,2.417,P.x)*(1.-smoothstep(5.,10.,P.x));
    float arcade=1.-smoothstep(8.32,9.8,P.z);
    float row=(1.-arcade)*(road?0.:1.);
    float bay=mod(P.x+8.4,8.64)-4.32;
    vec3 soffit=normalize(vec3(.73-bay,3.279-P.y,7.58-P.z));
    vec3 lantern=normalize(vec3(-.51,.68,.39));
    vec3 key=normalize(vec3(.55,.659,-.422));
    vec3 distant=normalize(vec3(1.42,4.22,26.67)-P);
    float pool=.81+.101*sin(.71*P.x+P.z);
    vec3 light=vec3(.09,.083,.084)+sat(n.y)*vec3(.147,.14,.13);
    light+=sodium*sat(dot(n,soffit))*(road?.244:.479);
    light+=sodium*sat(dot(n,lantern))*.284;
    light+=shop*sat(dot(n,key))*(.129+.64*white);
    light+=shop*sat(dot(n,distant))*.17;
    light+=vec3(.093,.089,.082)*row;
    light+=arcade*mix(shop,sodium,sat(n.y))*.165;
    vec3 albedo=base;
    // Dust in the pan and polishing from shoes. Fading, fine stone
    // chips and short scuffs belong to the bike, not the camera.
    float grit=grain1.r+.62*grain2.b;
    float lower=1.-smoothstep(.291,.58,local.y);
    float wear=0.;
    if(enamel||tag==5.){
      float specks=smoothstep(.181,.613,grit);
      float rubbed=texture2D(grain,vec2(uv.x*.137,uv.y*2.51)).b;
      float mark=smoothstep(.781,.96,rubbed+.31*grain2.g);
      float edge=band(abs(local.x)-.188,.014,.052);
      float abrasion=band(local.y-.224-.065*local.z,.007,.022)*edge;
      float scars=lower*(.058*specks+.26*mark+abrasion*(.295+.463*grit))*(.176+age2);
      albedo=mix(albedo,vec3(.222,.202,.183),scars);
      albedo+=vec3(.009,.008,.007)*age2*lower*(.55+grit);
      albedo*=1.+grit*(enamel?.063:.24);
      // Fine irregular grazes from shoes and from the next machine
      // scraping the stand-side panel. Keep their extent in metres.
      float contact=band(abs(local.x)-.188,.017,.027);
      float grainHeight=local.y-.178*local.z+.0015*grain1.b+.0043*grain2.a;
      float markY=grainHeight-.283-.22*age2-.014*local.x;
      float lines=band(markY,.00058,.0015)+.71*band(markY+.006,.0006,.0019)
        +.62*band(markY-.016,.00035,.0016);
      float reach=band(local.z-.367+.08*age,.026,.069);
      wear=sat(contact*lines*reach)*(.21+.745*age2)*sat(.64+grain1.r+grain2.a);
      albedo=mix(albedo,enamel?vec3(.094,.09,.086):vec3(.28,.264,.237),wear);
      float fade=smoothstep(.807,.956,age);
      if(!enamel) {
        albedo+=vec3(.023,.019,.018)*fade*sat(.6+grain2.b);
        // Pale dust held in the footboard channels, rubbed away by
        // heels. The wide toe arc follows the textured moulded mat.
        float mat=band(local.y-.258,.034,.027)*band(local.z+.115,.111,.064)*sat(n.y);
        float sole=band(abs(local.x)-.103,.024,.033)*band(local.z+.122,.072,.059);
        float dirt=sat(.41+.37*grain1.g+.6*grain2.g+.38*rubbed);
        albedo*=1.-.288*mat;
        albedo+=vec3(.045,.038,.032)*mat*dirt*(.29+.71*age2)*(1.-.727*sole);
        float kick=band(local.z+.272,.019,.027)*band(local.y-.281,.02,.036);
        albedo+=vec3(.052,.039,.034)*kick*dirt;
      }
    }
    if(vinyl){
      float rub=band(local.z-.216,.076,.112)*sat(n.y);
      float creases=sin(254.*local.z+4.*cos(37.*local.x)+18.*local.y+3.*grain2.r);
      float worn=band(abs(local.x)-.16,.006,.021)*band(local.z-.169,.071,.117);
      albedo+=vec3(.018,.017,.016)*rub*(.25+1.18*age2);
      albedo+=vec3(.023,.021,.021)*worn*age2*(1.+grain2.r+.36*creases);
      // A patch of stretched, pebbled vinyl at the sides. The edge
      // folds catch light at a dozen different angles under compression.
      float split=band(creases+.43*grain2.g,.025,.219);
      float pebble=sin(local.x*1180.+grain1.b*4.)*sin(local.z*933.+grain1.g*3.);
      float visible=1.-smoothstep(.0019,.0057,length(fwidth(local.xz)));
      albedo+=vec3(.034,.027,.019)*split*worn*age2;
      albedo*=1.+.396*grain1.r+.255*grain2.g+.16*visible*pebble;
      albedo*=1.-.187*worn*sat(creases)*age;
    }
    if(tag==13.){
      vec2 st=detail.yz*vec2(78.,57.);
      st.x+=mod(floor(st.y),2.)*.5;
      vec2 diamond=abs(fract(st)-.5);
      float gap=1.-smoothstep(.29,.461,diamond.x+diamond.y);
      float coverage=1.-smoothstep(.011,.021,length(fwidth(detail.yz)));
      albedo*=1.-.76*mix(.28,gap,coverage);
      albedo*=.9+.098*sin(st.x*.62)*sin(st.y*.63)+.29*grit;
    }
    float spread=coat.y*coat.y;
    vec3 high=environment(R,spread);
    high*=1.-.79*wear;
    float w=.031+.281*spread;
    high+=sodium*.012*spec(R,soffit,w)+shop*(.005+.006*white)*spec(R,key,w);
    high+=sodium*.008*spec(R,lantern,w)+shop*.0078*spec(R,distant,w);
    high+=sodium*.174*pow(sat(dot(R,lantern)),19.);
    high+=shop*.167*pow(sat(dot(R,key)),24.);
    vec3 diffuse=albedo*light*mix(1.,.457,coat.z);
    vec3 color=diffuse+high*(coat.x*(.64+.47*fresnel)+.061*fresnel);
    if(enamel){
      // Smooth undercoat with a wide, softer reflection below the
      // lacquer. Give the thin rim of the panel a cool highlight.
      float broad=sat(.56+.47*R.y);
      float slide=band(R.y-.261+.155*R.x,.139,.274);
      vec3 silver=albedo*(.123*broad+.191*slide+.054*grain1.g);
      color+=detail.z*(silver-diffuse*.35);
      color+=shop*(.048+.123*detail.z)*fresnel*(1.-wear);
    }
    // A narrow band catches the lights on the diamond-cut rim lips,
    // independently of the darker unmachined spoke web behind them.
    if(coat.z>.5&&y<.48){
      color+=vec3(.192,.187,.177)*(.34+.66*sat(n.y+.51));
      color+=mix(shop,sodium,R.z*.5+.5)*.41*band(R.y-.17,.058,.2);
    }
    color+=vec3(.062,.062,.071)*fresnel;
    if(coat.z>.4&&coat.z<.5){
      color+=vec3(.058,.054,.051)+shop*.071*band(R.y-.182,.129,.187);
    }
    if(tag==8.){
      // The mirrored side sees the approaching lamps above the lane,
      // with a low, dark strip of road below the shop windows.
      float sky=smoothstep(-.095,.081,R.y);
      float strip=band(R.y-.033+.031*R.x,.009,.026);
      vec3 horizon=mix(vec3(.019,.018,.024),vec3(.083,.107,.132),sky);
      color=horizon+min(high*2.336,vec3(1.57));
      color+=sodium*strip*(.088+.318*pow(.5+.5*cos(R.x*64.),4.));
      // The lit upper storey opposite, with alternating warm and dark
      // bays. Even a small tilt of the glass moves the reflected edge.
      float ray=(27.8-P.z)/max(.13,R.z);
      vec2 wall=P.xy+ray*R.xy;
      float bay=wall.x*.179;
      float windows=band(fract(bay)-.5,.371,.076);
      float lit=pow(.5+.5*cos(4.7*floor(bay)+.13),2.);
      float storey=band(wall.y-5.1,.915,.481);
      float lintel=band(wall.y-4.46,.201,.283);
      float building=smoothstep(.17,.48,R.z);
      color+=building*windows*mix(shop,sodium,.43*lit)*(.46*storey+.37*lintel)*(.21+.96*lit);
      color+=shop*.097*fresnel;
    }
    if(tag>8.5&&tag!=13.){
      if(detail.y>1.5)color=rearLens(floor(detail.y*.5),n,V,high,light);
      else color=optic(n,V,R,high,light);
    }
    if(rubber){
      float axial=abs(detail.y);
      float phi=detail.z;
      float mark=phi*6.3662+axial*20.;
      float channels=band(axial-.017,.0013,.0017);
      float lozenge=band(fract(mark)-.5,.036,.074)*smoothstep(.008,.016,axial);
      float tread=(1.-smoothstep(.31,.858,fwidth(mark)))*(1.-smoothstep(.029,.047,axial));
      float dust=smoothstep(.01,.037,axial)*(.008+.011*age);
      color+=vec3(1.,.875,.717)*dust*(.76+grit*.61);
      color*=1.-tread*(.647*channels+.721*lozenge);
      color*=.517+.378*smoothstep(.026,.13,y);
    }
    // Recesses below the bucket and above the front wheel. Inter-bike
    // occlusion diminishes at the ends and above the seats.
    float occ=.23+.77*smoothstep(.003,.295,y);
    float middle=1.-smoothstep(.243,.478,abs(local.z-.066));
    float well=band(local.z-.49,.133,.178)*band(local.y-.376,.072,.114);
    float inside=1.-smoothstep(.09,.218,abs(local.x));
    float seat=band(local.z-.289,.208,.14)*band(local.y-.565-.166*local.z,.035,.114);
    float guard=band(local.z+.626,.123,.157)*band(local.y-.375,.108,.156);
    occ*=1.-.49*seat*(.54+.46*inside);
    if(enamel)occ*=1.-detail.y;
    occ*=1.-.69*guard*inside*inside;
    occ*=1.-.42*well*inside;
    occ*=1.-.35*middle*inside*(1.-smoothstep(.27,.5,local.y));
    occ*=1.-.38*row*smoothstep(9.91,10.59,P.z)*abs(n.x)*(1.-smoothstep(.55,.97,y));
    if(P.z<13.12)color+=vehicleLight(P,n,R)*(albedo+.047+.138*coat.x)*(road?.48:.635);
    if(row>.0){
      vec3 fromLight=vec3(4.336,.98,10.213)-P;
      vec3 toward=normalize(fromLight);
      float spill=white/(1.+.944*dot(fromLight,fromLight));
      color+=sodium*spill*(albedo*.662*sat(dot(n,toward))+.132*coat.x*pow(sat(dot(R,toward)),29.));
    }
    color*=pool*occ;
    color+=mix(vec3(.002,.0015,.002),vec3(.008,.007,.009),white+arcade*.312)*smoothstep(.0,.193,y);
    if(road){
      float arms=band(local.z-.047,.144,.283)*band(local.y-1.166,.121,.116);
      float collar=band(local.y-1.314,.032,.085)*band(local.z-.077,.107,.083);
      float shade=band(local.z-.205,.148,.187)*band(local.y-.763,.048,.11);
      float folds=arms*(1.-smoothstep(.132,.224,abs(local.x)));
      color*=1.-.24*folds-.37*collar-.42*shade;
      if(tag==0.&&local.y>.74)color*=1.+.114*grain1.g+.061*grain2.r;
      color+=vec3(.005,.004,.005);
    }
    color=mix(color,base,coat.w);
    color=mix(color,vec3(.036,.033,.047),.81*smoothstep(22.,55.,abs(P.x)));
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }
`;

export function scooterFinish(lights=oncoming()){
  const material=new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,
    uniforms:{...surfaceUniforms(),beamAt:lights.uniform},
    vertexShader:vertex,fragmentShader:fragment
  });
  material.defaultAttributeValues.axle=[0,0];
  return material;
}
