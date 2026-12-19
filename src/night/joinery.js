import * as T from 'three';
import { NIGHT as n } from './plan.js';
import { vinyl } from './concierge.js';
import { surfaceUniforms, surfaceShader, worldVertex } from './surfaces.js';

// Room finish shared by the lit cell ceiling and its distorted reflection
// in the automatic door's head box.
const louvres = `
  vec3 diffuser(vec2 p,vec3 ray,float blade) {
    vec2 q=p-vec2(-.639,2.40);
    vec2 off=abs(q);
    vec2 uv=vec2(off.x-.839,q.y);
    vec2 pitch=vec2(.1528,.14675);
    vec2 cell=uv/pitch+vec2(.5,0.);
    // Shallow vertical blades. From a raking angle the nearest blade
    // masks part of the adjacent aperture. The distorted copy in the
    // brushed header uses a slightly darker parabolic louvre profile.
    vec2 shear=vec2(sign(q.x),1.)*.0063*ray.xz/max(.081,abs(ray.y))/pitch;
    shear=clamp(shear,vec2(-.44),vec2(.44));
    vec2 line=abs(fract(cell+shear*.5+.5)-.5);
    vec2 aa=min(vec2(.48),.495*fwidth(cell));
    vec2 side=abs(shear)*.5;
    vec2 shade=smoothstep(vec2(.028)-aa+side,vec2(.059+.012*blade)+aa+side,line);
    shade=mix(shade,vec2(.864)-abs(shear),smoothstep(.15,.42,aa));
    float louvre=shade.x*shade.y;
    float bay=abs(fract(uv.y/1.174+.5)-.5)*1.174;
    float tube=cos(uv.x*25.798);
    float core=.556+.318*abs(ray.y)-.134*blade;
    vec3 lit=vec3(.831,.913,.941)*(core+.093*tube+.038*cos(uv.y*5.35));
    float shadow=1.-smoothstep(.022,.151,bay);
    vec3 frame=vec3(.334,.327,.33)+vec3(.162,.19,.221)*smoothstep(.13,.66,abs(ray.y));
    frame*=.86+.096*tube-.227*blade;
    lit=mix(frame,lit*1.353,louvre)*(.997-.189*shadow-.071*off.y);
    lit+=vec3(.016,.022,.032)*sign(q.x);
    float aaY=clamp(fwidth(uv.y),.001,.127);
    float joint=min(.011/aaY,1.-smoothstep(.003,.006+aaY*.81,bay));
    lit*=1.-.47*joint;
    float end=max(abs(uv.x)-.382,off.y-2.35);
    float rise=exp(-max(end,0.)*1.73);
    vec3 soffit = mix(vec3(.078,.076,.087),vec3(.126,.13,.15),smoothstep(.0,.27,off.x));
    soffit*=.546+.642*rise;
    soffit*=1.-.67*sat(1.-abs(end)*53.);
    soffit*=.94+.06*smoothstep(.0,.039,abs(off.x-.191));
    return mix(lit,soffit,smoothstep(-.003,.003,end));
  }
`;

export function glazing(parent, ctx, x, width, transom=false) {
  const material = new T.ShaderMaterial({
    transparent: true, side:T.DoubleSide, depthWrite:false,
    uniforms: surfaceUniforms(ctx.glass),
    vertexShader: worldVertex,
    fragmentShader: `
      ${surfaceShader}
      void main(){
        vec3 V = normalize(cameraPosition-world);
        float f = pow(1.-abs(V.z),4.);
        vec2 p = world.xy;
        vec2 ripple = texture2D(grain,p*.010).rg-.5;
        vec2 drag = texture2D(grain,p*vec2(.064,.006)).rg-.5;
        vec2 warp = ripple*.0046 + .0011*drag;
        float haze = texture2D(grain,p*.026).r;
        float wipe = texture2D(grain,p*vec2(.13,.007)+.0014*ripple).g;
        vec2 delta=p-vec2(.338,1.173);
        float wipeArc=texture2D(grain,vec2(delta.x*.034,length(delta)*.43)).r;
        float smudge = smoothstep(.56,.944,wipe*.47+.687*haze+.091*wipeArc);
        vec3 approx = mix(vec3(.058,.046,.04),vec3(.27,.31,.34),smoothstep(-.33,.45,-V.y));
        float clean=smoothstep(1.67,2.134,p.y);
        vec3 image = reflected(warp,mix(.982+smudge,.441+.437*smudge,clean),approx);
        float lip = min(abs(p.x-(${(x+width*.5).toFixed(4)})),abs(p.x-(${(x-width*.5).toFixed(4)})));
        float edge = 1.-smoothstep(.001,.0065,lip);
        float dirt = smudge*(.5+.5*smoothstep(1.33,2.4,p.y));
        float ghost = exp(-lip*14.)*(.52+.48*wipe);
        float outside=step(${n.glass},cameraPosition.z);
        float dim=1.-outside;
        float right=step(p.x,-.8);
        vec3 tint=.816*image+vec3(.024,.032,.041)*(.47+.69*haze);
        tint+= dirt*.057 + edge*vec3(.063,.106,.089);
        tint+=vec3(.083,.108,.116)*ghost;
        vec3 blue=normalize(cameraPosition-vec3(1.502,3.217,28.45));
        float mist=smoothstep(.989,.99995,dot(blue,V));
        tint+=vec3(.081,.133,.214)*mist*mist;
        float wet = .077 + .145*outside + f*.43 + smudge*.037 + .139*ghost;
        if((1.-right)*dim>.5) {
          // Vertical smear of the fluorescent housings in the glass.
          float lipWidth=.012+.062*max(0.,1.826-p.y);
          float a=abs(p.x-.357+.433*V.x);
          float b=abs(p.x-.875+.263*V.x);
          float streak=exp(-a/lipWidth)+.61*exp(-b/(lipWidth+.019));
          float scatter=exp(-abs(p.y-1.03)*1.614);
          float frost=.24*streak*(.228+.797*scatter)*(.57+.771*wipe);
          float shine=exp(-a*13.)*exp(-abs(p.y-2.391)*87.);
          tint+=vec3(.207,.269,.311)*frost+vec3(.089,.131,.152)*shine;
          wet+=.271*frost+.224*shine;
        }
        if(right*dim>.5) {
          // Warm vertical scratches catch the canopy downlights through
          // the right leaf. A dim duplicate is reflected off the rear skin.
          vec3 amber=normalize(cameraPosition-vec3(-3.25,3.175,8.22));
          vec2 offset=normalize(V.xz)-normalize(amber.xz);
          float track=length(offset)+drag.x*.009;
          float strip=.087*exp(-abs(track-.058)*29.)+.069*exp(-track*46.);
          strip+=.036*exp(-abs(track-.084)*118.);
          float catchlight=.146*exp(-abs(p.y-2.31+drag.y*.014)*18.)*exp(-track*6.);
          float skin=1.-smoothstep(.017,.023,abs(lip-.032));
          strip+=.048*skin*max(0.,-V.y+.4);
          tint+=vec3(1.,.774,.329)*strip*(.679+.831*wipe);
          tint+=vec3(.826,.952,1.28)*catchlight;
          float bevel=1.-smoothstep(.0016,.0041,abs(lip-.025));
          float thread=exp(-abs(lip-.018)*113.);
          float flare=atten((p-vec2(-1.82,2.247))*vec2(9.1,18.8));
          float seal=exp(-abs(lip-.049)*76.)*(.281+.92*drag.y);
          float lamp=exp(-sq((p.y-2.334)*42.))*exp(-lip*6.119);
          vec3 frost=vec3(.091,.129,.097)*(.826+.47*haze);
          float base=1.-smoothstep(.312,.864,p.y);
          float edgeLight=smoothstep(1.429,2.371,p.y);
          tint+=frost*(.216+base*.582);
          tint+=vec3(.11,.14,.14)*thread;
          tint+=vec3(.177,.172,.127)*bevel*(.124+.876*edgeLight);
          tint+=vec3(.144,.137,.087)*seal;
          tint+=vec3(.171,.266,.447)*flare;
          tint+=vec3(.838,.958,1.142)*lamp;
          wet+=.121+.086*base+.031*flare+.119*bevel;
          tint+=vec3(.161,.136,.112)*exp(-abs(track-.18)*17.)*base;
          float amberStrip=exp(-abs(lip-.269+.063*V.y)*11.78)*smoothstep(1.521,2.109,p.y);
          tint+=vec3(.448,.339,.188)*amberStrip*(.911+.369*wipe);
          wet+=.093*clean*smoothstep(.29,.838,image.y);
          // The polished rim of the column makes a second, softer
          // reflection in the sloping strip of the right leaf.
          float angle=normalize(V.xz+vec2(.00001)).x;
          float shear=smoothstep(.466,.585,angle)*(1.-smoothstep(.662,.833,angle));
          float fringe=smoothstep(.031,.234,lip);
          float streak=exp(-abs(angle-.592+.004*drag.g)*11.844);
          float cover=exp(-abs(p.y-.544)*1.774);
          float band=smoothstep(.393,1.036,p.y);
          float tintAngle=shear*(.84+.241*wipe+.114*drag.x);
          tint+=tintAngle*vec3(.176,.126,.061)*(.371+.637*fringe+.383*cover);
          tint+=vec3(.142,.121,.093)*streak*shear*band;
          wet+=.037*tintAngle;

        }
        if(outside>.5) {
          // A second, faint highlight from the opposite glass surface.
          // Use the same view as the first reflection, displaced by
          // refraction through the 10 mm sheet. Edge grime catches light
          // around the weatherstrip and under the metal head.
          vec2 shift=vec2(V.x,-V.y)*.0052;
          vec3 ghostImage=reflected(warp+shift,.784+smudge,approx);
          float nearJamb=exp(-abs(abs(world.x+.8)-2.019)*12.);
          float base=exp(-max(.0,p.y-.105)*6.429);
          float gasket=exp(-abs(p.y-2.438)*24.);
          float border=exp(-lip*39.);
          float outsideFog=pow(1.-abs(V.z),2.);
          float clean=1.-base*.68;
          float track=exp(-abs(p.y-.158+.009*ripple.y+.006*drag.x)*42.);
          float glow=exp(-abs(p.y-1.951+.491*V.y)*12.)*border;
          float ring=exp(-abs(length(delta*vec2(.711,1.13))-.343+.017*ripple.y)*76.);
          float residue=smudge*(.45+.44*ring+.271*wipeArc);
          tint=mix(tint,ghostImage,.137+.061*outsideFog);
          tint*=1.-.37*nearJamb-.27*gasket;
          tint+=vec3(.014,.021,.03)*residue;
          tint+=vec3(.027,.033,.041)*track+vec3(.193,.191,.173)*glow;
          wet+=.031*clean+.043*outsideFog+.071*residue+.051*track;
          wet+=.089*nearJamb+.183*gasket;
        }
        // Three thin adhesive strips. Their upper and lower edges follow
        // slight ripples in the film. At a distance the transparent edges
        // merge and admit some reflected light from the rest of the pane.
        float v=p.y-${n.stripe}+.00031*ripple.r+.00049*drag.g;
        float aa=max(.00038,.531*fwidth(v));
        float film=1.-smoothstep(.042-aa,.042+aa,abs(v));
        float band=texture2D(grain,vec2(p.x*.063,p.y*.97)).b;
        float fleck=texture2D(grain,p*.371).g;
        if(film>.0) {
          float amber=smoothstep(-.011-aa,-.011+aa,v);
          float red=smoothstep(.009-aa,.009+aa,v);
          vec3 pigment=mix(vec3(.008,.149,.11),vec3(.654,.391,.041),amber);
          pigment=mix(pigment,vec3(.399,.041,.029),red);
          float scratch=smoothstep(.692,.868,band+.17*drag.x);
          float lift=exp(-lip*42.)*(.517+.614*band);
          float smear=exp(-abs(v-.039)*391.);
          float spread=(.37+.47*haze+.28*wipe);
          float wear=smoothstep(.738,.924,fleck)*(.21+.54*scratch);
          pigment*=.893+.043*spread+.067*(fleck-.5)-.174*wear;
          pigment+=.026*lift+.047*smear+.035*scratch;
          pigment+=vec3(.027,.021,.018)*exp(-abs(V.x+.231)*9.2);
          pigment+=image*.033;
          tint=mix(tint,pigment,film);
          wet=mix(wet,.941-.083*wear-.041*lift,film);
        }
        if(world.y>2.7) {
          // Dark backed glass over the automatic door. Reflected lamps
          // and branches share the same reflected view as the doors.
          vec2 panel=vec2(mod(p.x+5.4,1.44)-.72,p.y-3.01);
          vec2 gap=vec2(.71,.298)-abs(panel);
          float seal=smoothstep(.0,.087,min(gap.x,gap.y));
          float streak=texture2D(grain,p*vec2(.24,.031)).r;
          tint=.487*image+vec3(.027,.022,.019)*(.631+.39*haze+.241*streak);
          tint*=.513+.487*seal;
          wet=.706+.221*f;
        }
        gl_FragColor=vec4(tint,sat(wet+.27*edge));
        #include <colorspace_fragment>
      }`
  });
  material.forceSinglePass = true;
  const h=transom ? n.arcadeH-n.height : n.doorH;
  const mesh = new T.Mesh(new T.PlaneGeometry(width,h),material);
  mesh.position.set(x,transom ? n.height+h/2 : h/2,n.glass);
  mesh.userData.glass = true;
  mesh.name = '1F / Laminated glass';
  parent.add(mesh);
}

export function ceilings(parent) {
  const lobbyWidth=n.maxX-n.minX, mid=(n.minX+n.maxX)/2;
  const mount = (name,g,x,y,z,body)=>{
    const m = new T.Mesh(g,new T.ShaderMaterial({
      side:T.DoubleSide, uniforms:surfaceUniforms(),
      vertexShader:worldVertex,
      fragmentShader:`
        ${surfaceShader}
        ${louvres}
        void main(){
          vec3 v = normalize(cameraPosition-world);
          vec3 color = vec3(0.);
          ${body}
          gl_FragColor = vec4(color,1.);
          #include <colorspace_fragment>
        }`
    }));
    m.name = '1F / '+name;
    m.position.set(x,y,z);
    // Cover the arcade before its small fittings. A partial tile along
    // the top edge at low resolution otherwise shows unstable downlight
    // occlusion on the single-sample ANGLE path.
    m.renderOrder=-1;
    parent.add(m);
  };
  mount('Louvred fluorescent ceiling',
    new T.PlaneGeometry(lobbyWidth,n.glass).rotateX(Math.PI/2),mid,n.height,n.glass/2,`
      vec2 p=world.xz;
      vec2 cells = p/vec2(.54,1.2);
      vec2 gap = abs(fract(cells)-.5);
      vec2 edgeAA=max(vec2(.001),.5*fwidth(cells));
      vec2 cut=min(.0027/edgeAA,clamp((edgeAA+.0027-gap)/(2.*edgeAA),0.,1.));
      color=diffuser(p,-v,.0);
      vec2 off=abs(p-vec2(-.639,2.4));
      float frame=max(abs(off.x-.839)-.382,off.y-2.35);
      float plaster=smoothstep(.003,.023,frame);
      vec4 cloud=texture2D(grain,p*.021)-.5;
      vec4 flecks=texture2D(grain,p*.559)-.5;
      float stain=smoothstep(.06,.31,cloud.w-.31*cloud.y);
      float d=min(min(p.y,${n.glass}-p.y),min(p.x+${-n.minX},${n.maxX}-p.x));
      float edge=.763+.237*smoothstep(.0,.27,d);
      float pit=smoothstep(.257,.421,flecks.g+.34*flecks.x);
      float gapLine=max(cut.x,cut.y);
      float body=.931+.142*texture2D(grain,floor(cells)*.364).b-.47*gapLine;
      body+=.124*flecks.r+.047*cloud.x-.219*pit;
      vec2 service=abs(p-vec2(-.639,4.328))-vec2(.409,.34);
      float contact=length(max(vec2(0.),service));
      color*=edge*(1.-.364*exp(-contact*27.))*mix(1.,body,plaster);
      color+=vec3(.013,.008,.003)*stain*plaster;
    `);
  mount('Stainless door operator',
    new T.PlaneGeometry(lobbyWidth,n.height-n.doorH),mid,(n.height+n.doorH)/2,n.glass-.113,`
      vec2 p=world.xy;
      vec2 grainUV = p*vec2(.057,1.35);
      // A shallow bow in each bolted length of sheet metal stretches
      // the lines of the lamp into a rippling trapezoid.
      vec2 roll=vec2(sin((p.y-2.5)*25.+p.x*1.9),cos(p.x*3.4+p.y*7.8));
      vec2 ripple=(texture2D(grain,p*.014).rb-.5)*.043+vec2(.016,.009)*roll;
      ripple+=.009*(texture2D(grain,p*.068).rg-.5);
      vec3 r = reflect(-v,normalize(vec3(ripple,1.)));
      vec2 reflectedPoint = world.xz+r.xz*max(.001,${n.height}-world.y)/max(.01,r.y);
      color = diffuser(reflectedPoint,r,1.)*1.079;
      color += vec3(.013,.037,.063)*smoothstep(.38,1.28,abs(p.x+.639));
      vec2 panel=abs(reflectedPoint-vec2(-.639,4.175));
      vec2 duct=abs(reflectedPoint-vec2(-.639,4.544));
      float door=1.-smoothstep(.0,.018,max(panel.x-.392,panel.y-.202));
      float inlet=1.-smoothstep(.0,.018,max(panel.x-.214,panel.y-.152));
      float grill=1.-smoothstep(.0,.027,max(duct.x-.411,duct.y-.185));
      color=mix(color,vec3(.289,.267,.231),door);
      color=mix(color,vec3(.064,.052,.043),inlet);
      color=mix(color,vec3(.017,.021,.029),grill);
      color+=vec3(.011,.016,.024)*grill*texture2D(grain,reflectedPoint*.061).b;
      float tint=texture2D(grain,grainUV).g-.5;
      color = color*vec3(.917,.934,.93)+tint*.029;
      color+=vec3(.007,.014,.021)*(1.-smoothstep(.07,.38,abs(p.x+.639)));
      float shadow = min(p.y-${n.doorH},${n.height}-p.y);
      color *= .58+.42*smoothstep(.0,.038,shadow);
    `);
  mount('Ribbed arcade soffit',
    new T.PlaneGeometry(82,n.canopy-n.glass).rotateX(Math.PI/2),0,n.arcadeH,(n.glass+n.canopy)/2,`
      vec2 p=world.xz;
      float gap=abs(fract((p.x+.01)/.093)-.5);
      float thickness=max(.014,fwidth(p.x)*4.95);
      float rib=1.-min(.061/thickness,sat((thickness+.061-gap)/(2.*thickness)));
      rib=mix(rib,.904,smoothstep(.18,.462,thickness));
      float groove = abs(fract((p.y-6.)/2.)-.5);
      vec2 q=vec2(mod(p.x+8.4,8.64)-4.32,p.y-8.);
      float edge=smoothstep(.0,.42,min(p.y-${n.glass},${n.canopy}-p.y));
      float pool=.65*atten((abs(q)-vec2(.996,.236))*vec2(2.,2.));
      float light = .57+.32*edge+pool;
      color = vec3(.191,.147,.113)*(.093+.907*rib)*light;
      color *= .84+.16*smoothstep(.005,.021,groove);
      color *= 1.-.71*exp(-max(0.,length(q)-.45)*8.);
      color *= 1.-.5*smoothstep(7.,20.,abs(p.x));
      vec4 fleck=texture2D(grain,p*vec2(.246,.023))-.5;
      vec4 broad=texture2D(grain,p*vec2(.014,.006))-.5;
      float bay=texture2D(grain,vec2(floor(p.x/.101)*.128,floor(p.y*.5)*.133)).w;
      float mark=smoothstep(.185,.44,.517*broad.g+.336*fleck.w+.491*fleck.x);
      color*=.903+.157*bay+.091*fleck.y-.376*mark+.147*broad.r;
      color*=.74+.26*smoothstep(.018,.419,min(p.y-4.8,8.73-p.y));
      color+=vec3(.064,.038,.015)*pow(sat(dot(normalize(vec3(-.391,-.267,.753)),v)),9.);
      color+=vec3(texture2D(grain,p*.04).r-.5)*.021;
    `);
}

export function brushed() {
  return new T.ShaderMaterial({
    vertexColors:true, side:T.DoubleSide,
    uniforms:surfaceUniforms(),
    vertexShader:worldVertex,
    fragmentShader: `
      ${surfaceShader}
      varying vec3 layer;
      ${vinyl}
      void main(){
        vec3 n=normalize(norm);
        vec3 v=normalize(cameraPosition-world);
        vec3 r=reflect(-v,n);
        vec2 p=world.xy+vec2(world.z*.31,0.);
        float f=abs(dot(v,n));
        float scratch=texture2D(grain,p*vec2(.047,2.9)).g-.5;
        float clouds=texture2D(grain,p*.021).r-.5;
        float coat=texture2D(grain,p*vec2(.055,.19)).y-.5;
        float horizon=smoothstep(-.17,.48,r.y);
        float glint=smoothstep(.52,.92,r.y);
        vec3 tint=mix(vec3(.47,.45,.445),vec3(.474,.54,.62),horizon);
        tint+=vec3(1.24,1.35,1.48)*glint;
        float col=mod(world.x+8.4,8.64)-4.32;
        float isPost=1.-smoothstep(.45,.66,length(vec2(col,world.z-8.)));
        vec2 h=normalize(r.xz+vec2(.000001));
        float yellow=sat(dot(h,normalize(vec2(-2.,4.))));
        float cool=sat(dot(h,normalize(vec2(4.,6.))));
        vec3 sodium=vec3(.967,.71,.376);
        vec3 mercury=vec3(.23,.36,.49);
        tint+=sodium * (pow(yellow,11.)*.76 + pow(yellow,120.)*.38);
        tint+=mercury * (pow(cool,9.)*.79+pow(cool,110.)*.65);
        float amber=sat(dot(h,normalize(vec2(-.861,-.506))));
        float ice=sat(dot(h,normalize(vec2(.2,-.98))));
        vec3 pool=sodium * (2.432*pow(amber,2.6) + .902*pow(amber,19.));
        pool+=mercury * (.316*pow(ice,4.) + .571*pow(ice,170.));
        float curve=texture2D(grain,vec2(r.x*.017,world.y*.00085)).g;
        tint+=isPost*(pool+vec3(.207,.177,.071));
        tint*=1.-isPost*(.18+.24*(1.-curve));
        float shoe=1.-smoothstep(.108,.112,world.y);
        float smear=texture2D(grain,vec2(world.x*.006+r.x*.009,world.y*.036)).b;
        vec3 brushedLip=vec3(.141,.163,.199)*smear;
        brushedLip+=vec3(.127,.181,.225)*pow(abs(v.y),.38);
        float cut=smoothstep(.14,.49,world.y);
        float ao=.63+.37*cut;
        ao*=.78+.22*smoothstep(.0,.39,${n.arcadeH}-world.y);
        vec3 color = layer*tint*(.84+.22*curve+.084*coat+.15*scratch+.027*clouds)*ao;
        color+=layer*shoe*(brushedLip+vec3(.048,.056,.062)*(1.+2.*scratch));
        color+=layer*vec3(.041,.066,.063)*exp(-abs(world.y-.088)*311.);
        color+=layer*isPost*vec3(.239,.165,.079)*pow(amber,11.);
        if (isPost>.8) {
          // Vertical stretch in the rolled cladding of the column.
          float line=texture2D(grain,vec2(col*.253,world.y*.004)).b;
          float band=pow(sat(dot(h,normalize(vec2(-.934,.357)))),53.);
          float hedge=1.-smoothstep(.019,.374,abs(r.y+.128+.011*coat));
          float skyline=smoothstep(.268,.419,r.y);
          float azimuth=texture2D(grain,vec2(h.x*.149,h.y*.127)).b;
          vec3 spill=mix(vec3(.009,.016,.018),vec3(.081,.068,.046),azimuth);
          color+=spill*(.637*hedge+.393*skyline);
          color*=1.-.131*exp(-abs(world.y-.151+.009*coat)*24.);
          color*=1.-.351*exp(-abs(world.y-.026+.004*coat)*108.);
          color*=1.-.091*exp(-abs(world.y-1.67+.041*coat)*2.13);
          color*=.979+.036*texture2D(grain,vec2(world.x,world.z)*.238).g;
          color*=.924+.153*line;
          color+=vec3(.119,.086,.011)*band*(.626+.822*curve);
          float rim=pow(amber,4.71)*smoothstep(.44,2.273,world.y);
          color+=vec3(.126,.083,.056)*rim*(.767+.387*curve);
          color*=mix(vec3(.776,.777,.639),vec3(1.),smoothstep(.284,2.69,world.y));
          float skirt=1.-smoothstep(.391,.414,world.y);
          float rib=exp(-abs(world.y-.377)*139.);
          float shine=1.-smoothstep(.1,.427,abs(world.y-.274));
          color+=vec3(.092,.079,.064)*rib;
          color+=vec3(.024,.015,.006)*skirt*shine;
          color*=1.-.096*exp(-abs(world.y-.092)*7.1);
          color*=vec3(.991,.961,.892);
          vec2 hit=vec2(col,world.z-8.)+r.xz*(3.18-world.y)/max(.022,r.y);
          vec2 d=abs(hit)-vec2(.42,.938);
          float power=atten(d*vec2(7.8,5.)) * smoothstep(.035,.151,r.y);
          color+=vec3(.714,.626,.421)*power;
          vec2 dome=abs(hit)-vec2(.42,.94);
          float beam=exp(-len2(dome*vec2(20.,8.))) * smoothstep(.048,.195,r.y);
          color+=vec3(.981,.994,.823)*beam;
          // The shaded side of the post faces the trunk opposite the
          // entrance. Cold light reaches only the very top of the skirt.
          float coolSide=smoothstep(.331,.463,col);
          float warmSide=1.-smoothstep(-.34,-.196,col);
          float fromHall=smoothstep(-.32,.14,-v.z);
          float low=1.-smoothstep(.697,1.649,world.y);
          float lightEdge=exp(-abs(col-.429)*31.);
          float sheltered=smoothstep(-4.94,-4.38,world.x)*(1.-smoothstep(-3.489,-3.271,world.x));
          float sideLight=smoothstep(.448,.552,normalize(v.xz+vec2(.0001)).x);
          float section=fromHall*sheltered*(1.-sideLight);
          float patina=section*coolSide*(.307+.224*low+.074*coat);
          color*=1.-vec3(.983,1.031,1.141)*patina;
          color*=1.-vec3(.006,.017,.111)*section*(1.-warmSide)*(.793+.328*low);
          color+=vec3(.009,.013,.014)*lightEdge*(.347+.387*line)*section;
          color+=vec3(.068,.053,.018)*section*warmSide*pow(amber,1.36);
          float lampAxis=exp(-abs(col-.472)*48.39)*exp(-abs(world.y-2.093)*1.12);
          color+=vec3(.141,.086,.017)*lampAxis*sideLight*sheltered*fromHall;

        }
        // On a curled cover the glint shifts sideways across the rolled
        // return. Above the automatic doors it stretches into a thin line.
        if(world.z>4.739&&world.z<4.941&&world.x>-5.491&&world.x<3.329&&world.y>.114) {
          float ext=step(4.8,cameraPosition.z);
          float head=smoothstep(2.387,2.421,world.y);
          float upright=1.-head;
          float end=abs(abs(world.x+.8)-2.02);
          float worn=smoothstep(.173,.416,scratch+.286*coat+.39*clouds);
          float print=atten((world.xy-vec2(-2.804,1.426))*vec2(39.,8.12));
          float skim=pow(sat(dot(r,normalize(vec3(-.191,.143,.779)))),5.);
          float key=pow(sat(dot(r,normalize(vec3(.413,.541,.543)))),9.);
          float lamp=pow(sat(dot(r,normalize(vec3(-.313,.489,.827)))),24.);
          float tower=pow(sat(dot(h,normalize(vec2(.139,.936)))),38.);
          float vertical=exp(-abs(end-.034)*314.);
          float spot=exp(-abs(world.y-2.492)*89.);
          float folded=exp(-abs(world.y-2.681)*144.);
          vec3 pool=vec3(.041,.034,.029)*skim+vec3(.071,.046,.016)*key;
          pool+=vec3(.117,.084,.026)*lamp+vec3(.104,.127,.141)*tower;
          pool*=.271+.729*ext;
          float escutcheon=length((world.xy-vec2(-.8,2.607))*vec2(8.41,23.9));
          float shadow=1.-smoothstep(.493,1.174,escutcheon);
          float hook=exp(-abs(end-.083)*6.59)*exp(-abs(world.y-2.491)*18.);
          color*=.941+.177*smear+.081*coat;
          color*=1.-.163*print*worn-.184*hook;
          color*=1.-ext*.676*shadow;
          color+=pool*(.413+.779*head)*(.89+.421*coat);
          color+=vec3(.21,.183,.116)*folded+vec3(.112,.133,.149)*spot;
          color+=vec3(.109,.108,.107)*vertical*upright;
          color*=1.-.236*exp(-abs(world.y-2.7)*37.);
          color*=1.-.492*exp(-abs(world.y-.107)*10.);
        }
        if(shoe>.5&&abs(world.z-4.8)<.051) {
          float dx=world.x-(-.802)+.14*v.x-.041*smear;
          float a=abs(abs(dx)-1.198);
          float b=abs(abs(dx)-1.461);
          float c=abs(abs(dx)-1.812);
          float profile=exp(-a*35.)+.613*exp(-b*19.)+.349*exp(-c*12.);
          float wet=texture2D(grain,p*vec2(.319,.048)).r;
          color*=.842+.163*wet;
          color+=vec3(.237,.232,.224)*profile*(.543+.61*wet);
          color+=vec3(.084,.103,.117)*exp(-abs(world.y-.096)*154.);
          vec2 tape=vec2(world.x,world.y);
          float scuff=texture2D(grain,tape*vec2(.354,.396)).g;
          float toe=exp(-abs(world.y-.034)*57.);
          float debris=exp(-abs(world.y-.015+.004*clouds)*173.);
          float heel=smoothstep(.578,.862,scuff+.418*clouds);
          color*=1.-.224*toe*heel-.441*debris;
          color+=vec3(.064,.046,.023)*toe*heel;
          color*=1.-.14*exp(-abs(world.y-.099)*347.);
          float catches=exp(-abs(a-.082+.093*v.x)*61.)*exp(-abs(world.y-.104)*461.);
          color+=vec3(.301,.259,.161)*catches;
          float inHall=step(cameraPosition.z,4.8);
          float west=step(world.x,-.8);
          float streak=exp(-abs(dx+1.317)*8.91);
          float side=smoothstep(-.572,-.042,v.z);
          color+=vec3(.116,.114,.097)*inHall*west*(.59+1.47*streak+.217*wet);
          color+=vec3(.056,.061,.082)*inHall*west*smoothstep(.424,.663,v.x);
          color*=1.-.113*side*exp(-abs(world.y-.074)*34.);
        }
        if(world.y<.004&&abs(world.z-4.8)<.011) {
          float lengthwise=texture2D(grain,world.xz*vec2(.067,.271)).r;
          float lit=pow(sat(dot(h,normalize(vec2(-.323,.963)))),23.);
          float flash=pow(sat(dot(h,normalize(vec2(-.479,.941)))),126.);
          color*=.602+.32*lengthwise;
          color+=vec3(.491,.379,.187)*lit+vec3(.723,.576,.382)*flash;
          color+=vec3(.249,.317,.471)*exp(-abs(world.x+1.678+v.x*.631)*5.);
          color*=.38+.62*smoothstep(.0015,.0023,world.y);
        }
        if(world.y<.013&&abs(world.z-${n.padZ})<.059) {
          vec2 plate=world.xz-vec2(${n.padX},${n.padZ});
          vec4 grit=texture2D(grain,plate*vec2(.311,.31))-.5;
          float run=plate.x-.318*plate.y;
          float stains=texture2D(grain,vec2(run*.067,plate.y*.008)).r;
          float stripes=texture2D(grain,vec2(run*.167,plate.y*.003)).g;
          float beam=pow(sat(dot(h,normalize(vec2(.036,.943)))),35.);
          float amber=pow(sat(dot(h,normalize(vec2(-.436,.842)))),47.);
          float stud=smoothstep(.00894,.0101,world.y);
          float bed=1.-smoothstep(${n.padW*.5-.041},${n.padW*.5-.034},abs(plate.x));
          float groove=plate.y/.0053;
          float ridge=cos(groove*6.2831)*(1.-smoothstep(.157,.541,fwidth(groove)));
          float scratches=texture2D(grain,plate*vec2(.245,3.72)).r;
          float wear=.682+.419*stripes+.342*stains+.144*grit.r+.039*grit.g;
          vec3 steel=vec3(.142,.108,.078)*wear*(.899+.134*ridge*bed+.076*scratches);
          steel+=vec3(.031,.046,.063)*beam*beam+vec3(.168,.136,.038)*amber;
          steel*=.371+.629*smoothstep(.0062,.0087,world.y);
          steel*=.81+.19*smoothstep(.76,.98,abs(n.y));
          // A narrow brown strip appears almost black when viewed
          // broadside from the lobby. Its edge catches the pale sill.
          float low=1.-smoothstep(.27,.541,v.y);
          steel*=1.-.42*low*smoothstep(.11,.77,-v.z);
          color=mix(steel,color,stud);
        }
        if(world.y>2.401&&world.y<2.504&&abs(world.z-4.8)<.061) {
          float a=abs(world.x+.8);
          float rim=exp(-abs(a-1.073)*13.)*exp(-abs(world.y-2.441)*74.);
          color+=rim*vec3(.289,.376,.514);
        }
        if(world.x>3.041&&world.x<3.241&&world.z<3.42) {
          vec2 local=mod(world.zy-vec2(1.105,.627),vec2(.402,.218));
          float cell=floor((world.z-1.105)/.402)+floor((world.y-.627)/.218)*5.;
          float variation=texture2D(grain,vec2(cell*.041,.59)).r;
          float catchlight=exp(-abs(local.y-.105+.042*v.z+.018*variation)*52.);
          float shutter=smoothstep(-.8,.56,r.y);
          float line=1.-smoothstep(.004,.009,abs(local.y-.162));
          float scar=texture2D(grain,world.zy*vec2(.174,1.34)).r;
          float stain=atten((local-vec2(.317,.088))*vec2(23.,36.));
          color*=.836+.37*variation+.29*scratch-.167*stain+.121*scar;
          color+=vec3(.087,.073,.048)*catchlight*shutter;
          color+=vec3(.094,.115,.126)*line;
        }
        color += vec3(.101,.116,.127) * sq(1.-f);
        if (layer.x<0.) color=upholstery(world,v,n);
        gl_FragColor = vec4(max(color,vec3(.001)),1.);
        #include <colorspace_fragment>
      }`
  });
}

// A thin protective acrylic plate over the etched directory. It reflects
// the ceiling strip at a sharp angle, with a much broader light spill
// stretching sideways across the cut lettering.
export function cover(parent) {
  const g = new T.PlaneGeometry(1.177,1.299).rotateY(Math.PI/2);
  const m = new T.Mesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:surfaceUniforms(),vertexShader:worldVertex,
    fragmentShader:`
      ${surfaceShader}
      void main(){
        vec2 p=world.zy;
        vec4 ripple=texture2D(grain,p*vec2(.021,.012))-.5;
        vec4 wipes=texture2D(grain,p*vec2(.194,.043))-.5;
        vec4 dust=texture2D(grain,p*vec2(.991,.836))-.5;
        vec3 v=normalize(cameraPosition-world);
        vec2 offset=.007*ripple.wy+.0027*wipes.rb+.001*dust.xy;
        vec3 r=reflect(-v,normalize(vec3(1.,offset)));
        vec2 spot=world.xz+r.xz*(2.694-world.y)/max(.02,r.y);
        float x=abs(abs(spot.x+.639)-.839);
        float strip=(1.-smoothstep(.22,.532,x))*(1.-smoothstep(2.29,2.534,abs(spot.y-2.4)));
        float lamp=strip*smoothstep(.014,.121,r.y);
        float field=pow(sat(dot(normalize(vec3(.981,.102,.516)),r)),12.);
        float glint=pow(sat(dot(normalize(vec3(.19,.086,.96)),r)),23.);
        vec3 tint=vec3(.078,.066,.068)+.074*wipes.g+.061*ripple.r+.027*dust.z;
        tint+=vec3(.169,.132,.071)*field+vec3(.19,.334,.462)*glint;
        tint+=vec3(.44,.461,.487)*lamp;
        gl_FragColor=vec4(tint,.097+.209*sq(1.-v.x));
        #include <colorspace_fragment>
      }`
  }));
  m.position.set(n.minX+.062,1.46,2.42);
  m.name='1F / Directory acrylic';
  parent.add(m);
}

export function wallStone(parent,x) {
  const g = new T.PlaneGeometry(n.glass,n.height).rotateY(Math.PI/2);
  const m = new T.Mesh(g,new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:surfaceUniforms(),vertexShader:worldVertex,
    fragmentShader:`
      ${surfaceShader}
      void main(){
        vec2 p=world.zy;
        vec2 panel=p/vec2(1.20,.90);
        vec2 seam=abs(fract(panel+.5)-.5);
        vec2 aa=max(vec2(.0003),fwidth(panel)*.47);
        vec2 gap=min(.00104/aa,clamp((aa+.00104-seam)/(2.*aa),0.,1.));
        float grout=max(gap.x,gap.y);
        float postal=step(0.,world.x);
        vec2 slab=floor(panel);
        vec2 uv=p+vec2(.194,1.531)*postal+slab*vec2(3.15,2.42);
        vec4 cloud=texture2D(grain,uv*.0053)-.5;
        vec4 curl=texture2D(grain,uv*.021)-.5;
        vec4 g=texture2D(grain,uv*.099)-.5;
        vec4 fine=texture2D(grain,p*.742)-.5;
        float veinAngle=.57+texture2D(grain,.051*slab).g;
        vec2 strata=mat2(.75,veinAngle,-veinAngle,.75)*uv;
        strata+=.174*cloud.xy+.041*curl.xw+.009*g.rg+.0018*fine.yw;
        vec4 bands=texture2D(grain,strata*vec2(.012,.0039))-.5;
        vec4 crystal=texture2D(grain,strata*vec2(.074,.017))-.5;
        float density=.723*bands.r+.287*cloud.z+.132*curl.y+.084*crystal.g;
        float width=max(.009,.59*fwidth(density));
        float lip=smoothstep(.16,.429,density);
        float line=(1.-smoothstep(.003,.019+width,abs(density-.212)))*.009/width;
        float veins=.108*lip+.112*line+.166*density+.087*bands.b;
        float drip=texture2D(grain,p*vec2(.182,.026)+.0026*g.xy).g;
        float chalk=smoothstep(.28,.41,.68*g.x+.36*fine.y+.32*curl.r);
        float pore=smoothstep(.362,.491,.74*fine.x+.39*g.z);
        vec2 edge=min(p,vec2(4.8,2.7)-p);
        float wall=min(edge.x,edge.y);
        float light=.52+.48*smoothstep(.0,.394,wall);
        light*=.531+.36*atten((p-vec2(1.68,1.84))*vec2(.64,1.02));
        light+=.188*atten((p-vec2(3.54,1.21))*vec2(1.09,.893));
        light*=.894+.187*postal;
        vec3 stone=vec3(.279,.249,.236)*light;
        stone*=1.+veins+.117*crystal.x+.124*cloud.y+.093*g.r+.093*fine.z+.106*chalk-.243*pore;
        stone*=1.-.43*grout;
        stone*=1.-.157*exp(-wall*34.);
        stone+=vec3(.058,.043,.019)*atten((p-vec2(4.03,1.06))*vec2(1.63,1.067));
        stone+=vec3(.019,.021,.027)*atten((p-vec2(2.7,2.568))*vec2(.532,3.12));
        // Shallow raking highlights pick up the fluorescent strips,
        // and far oblique rays glance off the warmer lights outdoors.
        vec3 v=normalize(cameraPosition-world);
        vec3 r=reflect(-v,normalize(vec3(1.,.038*curl.rg+.013*cloud.xy+.018*fine.zw)));
        float overhead=max(.011,r.y);
        vec2 spot=world.xz+r.xz*(2.69-p.y)/overhead;
        float lampX=abs(abs(spot.x+.639)-.839)-.36;
        float broad=max(.05,.186*length(spot-world.xz));
        float strip=(1.-smoothstep(-.22,broad,lampX))*(1.-smoothstep(2.2,2.91,abs(spot.y-2.4)));
        float tip=smoothstep(.4,.986,r.z);
        vec3 exterior=mix(vec3(.045,.081,.129),vec3(.146,.095,.038),postal);
        stone+=vec3(.136,.154,.182)*strip*smoothstep(.093,.278,r.y);
        stone+=exterior*tip*(.412+.338*curl.x+.191*cloud.y);
        stone+=vec3(.036,.044,.051)*sq(1.-abs(v.x));
        vec2 centre=mix(vec2(2.42,1.46),vec2(2.11,1.283),postal);
        vec2 border=mix(vec2(.615,.675),vec2(1.03,.67),postal);
        vec2 contact=abs(p-centre+vec2(.004,.027))-border;
        float d=length(max(vec2(0.),contact));
        stone*=1.-.51*exp(-d*32.)-.22*exp(-d*5.);
        vec2 plaque=abs(p-vec2(2.11,2.049))-vec2(.31,.064);
        stone*=1.-.491*postal*exp(-length(max(vec2(0.),plaque))*45.);
        float stain=smoothstep(.694,.867,drip+.173*g.y)*exp(-p.y*6.);
        stone*=1.-(.275+.131*drip)*exp(-p.y*4.41)-.237*stain;
        stone*=1.-.243*exp(-abs(p.y-.081)*46.);
        gl_FragColor=vec4(stone,1.);
        #include <colorspace_fragment>
      }`
  }));
  m.position.set(x,n.height/2,n.glass/2);
  m.name='1F / Veined stone wall';
  parent.add(m);
}