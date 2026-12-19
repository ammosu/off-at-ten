import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { D,doorX } from './dimensions.js';
import { builder,group,print } from './parts.js';
import { finish, random } from './finish.js';
import { roomLight } from './upstairs-light.js';
import { returnLighting } from './hall-finish.js';
import { createLED } from './car/led.js';

const {callX:X,callY:Y,callW:W,callH:H,displayX:A,displayY:B,displayW:C,displayH:E}=D;

function bolt(p,metal,x,y,z,angle,r=.005) {
  p.rod(0x302b27,r*1.164,.00075,x,y,z,Math.PI/2);
  p.rod(metal,r,.00099,x,y,z+.00053,Math.PI/2);
  p.add(new THREE.TorusGeometry(r*.909,r*.056,6,24),metal,x,y,z+.00102);
  for(let i=0;i<2;i++){
    p.box(0x1f1719,r*.25,1.214*r,.00021,x,y,z+.0011,0,0,angle+i*Math.PI/2);
  }
}

function collar(lobby) {
  // Height-dependent, broad reflections broken up by straight brushing and
  // old polishing compound, concentrated in the two splayed edge returns.
  return finish('Pressed stainless · call station',`
    uniform vec3 finger, joint;
    uniform float night;
    // Broad first-order reflection. At each end of the visible phalanx,
    // measure the miss of the reflected eye ray in the tangent plane.
    // The vertical grind gives a much longer streak across the grain.
    vec3 skin(vec3 eye,float scour) {
      if (finger.z<=0.) return vec3(0.);
      vec2 advance=eye.xy/max(.04,eye.z);
      vec3 l=finger-world, r=joint-world;
      vec2 a=l.xy+advance*l.z, b=r.xy+advance*r.z;
      vec2 dir=b-a;
      float t=clamp(-dot(a,dir)/max(.0000001,dot(dir,dir)),0.,1.);
      vec2 span=vec2(.0087)+mix(l.z,r.z,t)*vec2(.39,.11);
      vec2 d=mix(a,b,t)/span;
      float glint=bell(.97*length(d));
      float value=(.53+.47*scour)*glint*(1.-smoothstep(.031,.134,l.z));
      return vec3(.144,.065,.035)*value;
    }
    vec3 finishSurface(vec3 eye) {
      vec2 p=at.xy-vec2(${X.toFixed(2)},${Y});
      float x=abs(p.x),y=p.y;
      float side=smoothstep(.04,.04095,x);
      float beam=noiseAt(p*vec2(6180.,12.));
      float flake=noiseAt(p*vec2(203.,327.));
      float coarse=noiseAt(p*vec2(142.,15.));
      float streaks=noiseAt(p*vec2(765.,8.3));
      float grain=noiseAt(p*946.);
      float weather=softNoise(p*110.)*.33+.27*noiseAt(p*319.)+.40*noiseAt(p*714.);
      float dirt=smoothstep(.45,.79,weather);
      vec3 color=vec3(.145,.148,.157);
      color+=.06*smoothstep(.016,.081,-y)+.085*bell((y-.103)*35.)+.022;
      color-=.061*bell((y-.051)*29.)+.057*bell((y+.046)*36.);
      color+=.026*(beam-.5)+.012*(grain-.5)+.018*(streaks-.5);
      float shine=bell((eye.y-.01)*6.)+bell((eye.y-.48)*11.);
      color+=shine*vec3(.036,.028,.022);
      color+=.069*bell((eye.y-.65)*18.);
      color+=.047*bell((p.x-.016)*45.)*bell((p.y-.065)*30.)*smoothstep(-.06,.225,eye.y);
      color+=vec3(.034,.033,.029)*smoothstep(.232,.43,eye.y);
      float flatLight=1.-smoothstep(.23,.44,eye.y);
      color+=vec3(.049,.052,.073)*flatLight;
      float fromRight=smoothstep(-.12,.166,eye.x);
      float turn=step(0.,p.x);
      color+=vec3(.031,.022,.01)*bell((y-.017)*76.)*fromRight;
      vec3 bevel=vec3(.256,.252,.249)+.088*beam+.055*streaks;
      bevel+=.245*smoothstep(-.066,.148,eye.y-.25);
      bevel-=.134*exp(-abs(y-.073)*15.)*(1.-turn)*fromRight;
      bevel+=vec3(.047,.038,.006)*smoothstep(.1,.42,eye.y);
      bevel+=vec3(.023,.033,.024)*bell((eye.y-.38)*12.);
      float edgeDirt=noiseAt(p*vec2(1203.,81.))*.43+noiseAt(p*vec2(238.,294.))*.57;
      bevel-=.184*smoothstep(.51,.77,edgeDirt)*smoothstep(.025,.094,-y);
      bevel+=.07*bell((p.x-.05)*1410.)+.092*bell((p.x+.042)*1161.);
      bevel-=dirt*vec3(.21,.244,.256)*(.213+.91*smoothstep(.015,.077,-y));
      bevel+=.113*bell((p.x+.0485)*482.)*(.5+streaks);
      bevel-=.142*bell((p.x+.045+grain*.0006)*1331.)*bell((y+.021)*53.);
      bevel+=vec3(.022,.014,.006)+.074*(.6-grain);
      color+=.024*(coarse-.49)+vec3(.072,.056,.041)*bell((p.x+.033)*39.)*smoothstep(-.055,.059,-y);
      color+=.066*bell((x-.0398+grain*.0005)*1930.);
      color+=.054*bell((p.x-.0334)*98.)*bell((y-.017)*30.);
      color+=.02*(grain-.49);
      color+=.083*bell(length(p-vec2(-.0286,.108))*578.);
      color+=.27*bell(length(p-vec2(.0261,.0268))*1982.);
      color+=.31*bell(length(p-vec2(.0357,-.109))*2105.);
      color+=vec3(.08,.044,.04)*bell((eye.y-.134)*9.)*bell((p.x-.027)*32.);
      // The phone occludes the upper return at a few tens of
      // centimetres. The reveal still sees the pale floor below.
      float range=length(cameraPosition-world);
      float phone=(1.-smoothstep(.496,.791,range))*smoothstep(.144,.242,range);
      float occlusion=phone*smoothstep(-.015,.071,y);
      float copperShadow=bell((eye.y-.217)*9.7);
      color-=vec3(.12,.104,.111)*occlusion*(.353+.666*copperShadow);
      color+=vec3(.001,.019,.027)*phone;
      float mid=bell((range-.218)*16.5);
      float dim=bell((range-.43)*12.4);
      // Narrow vertical reflection of the dark handset, between the
      // return from the ceiling at the screw and the visitor's sleeve.
      float handset=phone*bell((range-.279)*9.)*bell((y-.067)*27.);
      color-=vec3(.062,.051,.055)*handset;
      color+=vec3(.094,.091,.084)*mid*bell((y-.072)*30.);
      color+=vec3(.115,.026,.015)*mid*bell((y-.069)*28.)*bell((p.x-.019)*31.);
      color+=vec3(.059,.021,.002)*phone*bell((y+.028)*15.);
      color-=vec3(.032,.024,.019)*dim*bell((y+.029)*26.);
      bevel+=.126*handset*bell((p.x-.045)*93.);
      bevel+=vec3(.118,.174,.199)*mid*bell((y-.011)*18.);
      bevel-=.111*dim*(1.-smoothstep(-.018,.042,-y));
      color+=vec3(.011,.034,.045)*dim*bell((y+.029)*32.);
      color+=vec3(.028,.009,.001)*bell((eye.y-.095)*8.)*phone;
      bevel-=.073*occlusion;
      color=mix(color,bevel,side);
      color+=.126*bell((x-.041)*2641.);
      color-=.053*bell((abs(p.y)-.118)*676.);
      color+=.047*bell((x-.0409)*713.)*smoothstep(.076,.116,y);
      float holes=length(vec2(p.x,abs(y)-.098));
      color+=vec3(.118,.105,.080)*bell(holes*107.)*step(0.,y);
      color*=1.-.287*bell(holes*154.)*step(y,0.);
      color+=vec3(.026,.031,.043)*dim*bell((x-.0412)*224.);
      color-=.046*smoothstep(.09,.23,range)*bell(holes*147.);
      float burr=bell((holes-.0053)*1279.);
      color+=burr*vec3(.071,.024,.006)*(1.-2.61*flake);
      color+=bell((holes-.008)*373.)*(weather-.49)*.25;
      if(holes<.0051) {
        color+=vec3(.035,.014,.019)*step(y,.0);
        float sector=atan(y-.098*sign(y),p.x);
        color*=.72+.52*dirt;
        color+=.121*(flake-.49);
        color-=.071*smoothstep(.00322,.005,holes);
        color+=vec3(.017,-.009,-.012)*smoothstep(.17,.73,dirt);
        color+=vec3(.154,.127,.054)*bell(cos(sector+.817)*2.4);
        color+=.591*bell(length(vec2(p.x-.003,abs(y)-.099))*838.);
      }
      float occ=rect(vec2(p.x,abs(y)-.03),vec2(.0208,.01772));
      color*=1.-.219*bell(max(0.,occ)*421.);
      color+=vec3(.047,.045,.041)*bell((occ-.0004)*1721.);
      color+=.063*bell((p.y-.011+coarse*.0011)*1380.)*bell((x-.016)*115.);
      color+=.251*bell((p.y-.1138)*1832.);
      float nearEye=1.-smoothstep(.086,.232,length(cameraPosition-world));
      // Broad, warm return from the hand approaching the lower cap.
      // Normalised to avoid any dependence on a reflection pass's size.
      float close=1.-smoothstep(.055,.081,length(cameraPosition-world));
      float copper=bell((y+.0088)*146.)+.091*bell(y*62.);
      vec3 room=vec3(-.008,-.008,-.003);
      room+=vec3(.10,.071,.033)*copper;
      room-=vec3(.046,.022,.013)*close*bell(y*152.);
      room+=vec3(.059,.045,.039)*bell((p.x-.019)*138.)*bell((p.y+.0106)*102.);
      room+=vec3(.026,.016,.014)*bell((p.y-.00092)*2174.)*bell((p.x-.001)*426.);
      room+=vec3(.026,.043,.032)*(streaks-.5)+.033*(flake-.49);
      color+=skin(eye,streaks)*(1.-side)*.83;
      color+=.067*nearEye*bell((p.y+.01166+.14*p.x)*3241.)*bell((p.x+.012)*214.);
      room+=vec3(.006,.017,.022)*close;
      room+=vec3(.021,.012,.026)*bell((p.x-.015)*147.);
      color+=vec3(.482,.471,.445)*nearEye*bell((p.y-.055+streaks*.0019)*95.)*(.71+.195*smoothstep(-.017,.02,p.x));
      room+=.035*bell((eye.y+.22)*4.);
      room+=vec3(.088,.091,.104)*bell((p.x+.0181)*119.);
      room+=vec3(.028,.022,.012)*bell((p.x+.0193)*109.)*bell((y+.0073)*218.);
      room-=vec3(.068,.067,.067)*bell((p.x+.0032)*98.)*bell((y+.0088)*169.);
      room+=vec3(.064,.053,.032)*bell((p.x-.0144)*134.)*bell((y+.0104)*202.);
      room+=.073*bell((p.y-.0109)*1307.);
      room-=.043*bell((p.y-.0059+.076*p.x)*139.)*smoothstep(.069,.09,length(cameraPosition-world));
      room+=.049*bell((p.y-.00909+.09*p.x)*1636.)*bell((p.x-.011)*176.);
      room-=.054*bell((p.y-.00709)*1503.)*bell((p.x+.008)*188.);
      room+=.034*(noiseAt(63.+p*283.)-.41);
      room+=vec3(.014,.009,.004)*bell((p.y-.00134)*262.);
      color+=nearEye*room*(1.-smoothstep(.017,.059,abs(y)));
      float scratch=bell((p.x+.001)*310.)*bell((p.y-.072+.31*p.x)*5581.);
      vec3 silver=linearize(color+scratch*.314);
      if(night>.5) {
        float street=bell((eye.y+.128)*32.)*bell((eye.x+.194)*6.);
        silver*=vec3(.677,.684,.79);
        silver+=vec3(.075,.056,.046)*street;
      }
      return silver;
    }
  `,{night:lobby.night,finger:{value:new THREE.Vector3()},joint:{value:new THREE.Vector3()}});
}

// Cross section of a formed cap. The radius in plan is much larger
// than the small roll between the cylindrical skirt and the fascia.
function keyShell(width,height,depth,radius,bead) {
  const vertices=[], normals=[], tex=[], faces=[];
  const a=width/2, b=height/2, h=depth/2;
  const arc=8, ring=4*(arc+1);
  const profile=[[-h,0,0],[h-bead,0,0]];
  for (let i=1;i<=5;i++) {
    const angle=i*Math.PI/10;
    profile.push([h-bead*(1-Math.sin(angle)),bead*(1-Math.cos(angle)),angle]);
  }
  for(let section=0;section<profile.length;section++) {
    const [z,inset,angle]=profile[section];
    for(let corner=0;corner<4;corner++) {
      const cx=(corner===0||corner===3?1:-1)*(a-radius);
      const cy=(corner<2?1:-1)*(b-radius);
      for(let j=0;j<=arc;j++) {
        const t=(corner+j/arc)*Math.PI/2, u=Math.cos(t), v=Math.sin(t);
        const x=cx+(radius-inset)*u, y=cy+(radius-inset)*v;
        const l=corner*(arc+1)+j, i=section*ring+l, next=section*ring+(l+1)%ring;
        vertices.push(x,y,z);
        normals.push(u*Math.cos(angle),v*Math.cos(angle),Math.sin(angle));
        tex.push(x/width+.5,y/height+.5);
        if(section)faces.push(i-ring,next-ring,i,i,next-ring,next);
        if(section===profile.length-1)faces.push(i,next,ring*profile.length);
      }
    }
  }
  vertices.push(0,0,h); normals.push(0,0,1); tex.push(.5,.5);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  g.setIndex(faces);
  return g;
}

function button(dir) {
  const mat=finish('Tactile switch',`
    uniform float lit;
    uniform float dir;
    float frame(vec2 p,vec2 size,float radius) {
      return rect(p,size-radius)-radius;
    }
    vec3 finishSurface(vec3 eye) {
      vec2 p=at.xy;
      float shell=frame(p,vec2(.0215,.019),.00431);
      float inner=frame(p,vec2(.01616,.01418),.00201);
      float wear=noiseAt(p*786.)*.54+noiseAt(p*345.)*.46;
      float grime=.51*noiseAt(p*vec2(1800.,860.))+.49*noiseAt(21.3+p*148.);
      float nearEye=1.-smoothstep(.051,.099,length(cameraPosition-world));
      float side=1.-smoothstep(.85,.995,norm.z);
      float middle=bell((length(cameraPosition-world)-.228)*13.12);
      float spot=bell(length(p-vec2(.01821,.01731))*1050.);
      float cap=bell((p.y-.01812)*2451.);
      float nick=bell(length(p-vec2(.0066,-.0158))*1432.);
      float shoulder=smoothstep(.005,.021,p.x);
      vec3 rim=vec3(.073,.062,.069)+.033*(wear-.28);
      rim+=vec3(.057,.07,.097)*nearEye*(.52+.56*shoulder);
      rim+=vec3(.42,.445,.549)*(.53+.67*grime)*cap*shoulder;
      rim+=.068*bell((shell+.00194)*1262.)*smoothstep(.013,.018,p.y);
      rim+=vec3(.017,.019,.024)*(1.-smoothstep(.047,.29,length(cameraPosition-world)));
      rim+=.474*spot+.052*nick+.173*bell(length(p-vec2(-.0189,.0169))*1488.);
      rim+=.067*bell((shell+.0012)*4632.);
      rim*=1.-.46*smoothstep(.35,.71,grime)*(1.-edgeAA(shell+.00108));
      vec3 dark=vec3(.028,.018,.011)+.028*(wear-.48);
      dark+=vec3(.021,.016,.012)*bell((eye.y+.36)*4.);
      dark+=vec3(.018,.016,.013)*smoothstep(.57,.78,grime);
      dark=mix(dark,rim*.83,max(side,smoothstep(.0004,.00121,inner)));
      dark*=1.-.56*bell((inner-.001)*2518.);
      dark+=.039*bell((shell+.00131)*7436.);
      dark+=.044*bell((p.y-.0156)*3104.);

      // A translucent insert polished almost smooth. Ageing is strongest
      // through the base of the down arrow where the paint split.
      vec2 a=vec2(abs(p.x),p.y*dir);
      float shaft=rect(a-vec2(0.,-.00148),vec2(.001508,.00711));
      if(dir>0.)shaft+=.000283*(wear-.37);
      float head=sqrt(a.x*a.x+.0000029);
      float arm=max(abs(a.y+.879*head-.00819)-.001604,a.x-.00837);
      float split=0.;
      if(dir<0.) {
        // The lower insert has worn into a spoon shape. A fracture
        // separates the stem from the reflex around the curved tip.
        vec2 v=vec2(.00685,-.0066);
        vec2 delta=a-vec2(0.,.0061);
        float along=clamp(dot(delta,v)/dot(v,v),0.,1.);
        float tip=length(delta-along*v);
        arm=tip-.00228-.00048*bell(along*3.);
        arm+=.00148*(noiseAt(p*412.)-.457)+.00063*(wear-.46);
        arm+=.00029*bell((p.x+.0051)*418.);
        shaft=length(vec2(p.x+.00057,p.y-clamp(p.y,-.004,.0067)))-.00186;
        shaft+=.00372*(wear-.48);
        shaft+=.00086*smoothstep(.0027,.009,p.y);
        shaft-=.00071*bell((p.y-.00162)*742.);
        split=bell((p.x-.817*p.y+.00057)*1296.)*bell((p.y-.001)*381.);
        shaft+=split*.00136;
      }
      float arrow=min(arm,shaft);
      float pixel=clamp(fwidth(arrow),.000061,.00073);
      float symbol=1.-smoothstep(-pixel,pixel,arrow);
      float lineAA=clamp(fwidth(inner)*.53,.000045,.0016);
      float line=abs(inner+.00012*(wear-.5));
      float bezel=1.-smoothstep(.000648-lineAA,.000692+lineAA,line);
      float erosion=dir>0.?0.13*smoothstep(.4,.78,wear):smoothstep(.45,.82,wear)*.69;
      vec3 worn=dir>0.?vec3(.386,.298,.085):vec3(.128,.098,.073);
      worn+=vec3(.044,.047,.008)*bell((p.y+.006)*277.);
      worn+=.066*(wear-.51)+.037*(noiseAt(117.+p*184.)-.37);
      rim+=middle*vec3(.076,.073,.092)*bell((p.y-.011)*80.);
      dark+=middle*vec3(.049,.031,.014)*step(0.,dir);
      dark+=middle*vec3(.062,.067,.093)*step(0.,dir)*smoothstep(.0013,.004,inner);
      worn+=step(0.,dir)*(vec3(.068,.019,.002)*middle+vec3(.021,.012,.0)*nearEye);
      vec3 body=mix(dark,worn*(1.-erosion),symbol);
      body=mix(body,vec3(.223,.211,.193)*(.78+.27*grime),bezel);
      float face=smoothstep(.00206,.002245,at.z);
      float halos=.092*bell(max(0.,arrow)*681.)+.012*bell(line*890.);
      float diode=.81+.548*bell((p.x+.001)*151.)-.41*smoothstep(.007,.014,-p.y)+.149*smoothstep(.005,.014,p.y);
      diode*=1.-.29*bell(length(p-vec2(.012,-.011))*132.);
      float far=smoothstep(.269,.588,length(cameraPosition-world));
      float radius=mix(.001455,.00083,smoothstep(.252,.469,length(cameraPosition-world)));
      float spread=1.-smoothstep(radius-lineAA,radius+lineAA,line);
      spread*=min(1.,radius/max(.00001,lineAA));
      float die=bell((p.y-.0142)*3292.)*bell((p.x-.00123)*135.);
      diode+=.317*die;
      diode-=.313*bell((p.y+.0142)*937.)*bell((p.x+.0041)*151.);
      diode+=.116*bell((p.x-.011)*144.)*bell((p.y+.0113)*113.);
      vec3 light=(.89+.33*wear)*vec3(1.29,.488,.0016)*diode*(.897*spread+1.21*symbol)
                 +vec3(1.,.276,.003)*halos;
      light*=1.-.49*smoothstep(.45,.79,grime)*bell(length(p)*119.);
      light+=vec3(.77,.29,0.)*bell(length(p*vec2(.7,.67))*445.);
      light*=1.-.813*split;
      light*=1.-.719*bell(length(p-vec2(.0019,-.0004))*462.);
      light*=1.-.451*bell(length(p-vec2(-.0033,.0014))*464.);
      light+=vec3(.42,.19,.001)*symbol*bell(length(p-vec2(-.0007,.0015))*808.);
      light+=vec3(.664,.347,.003)*die*spread;
      light-=.076*light*far*symbol;
      light*=mix(vec3(1.),vec3(.985,1.071,13.5),far);
      light+=vec3(.291,.461,.002)*die*spread;
      light*=vec3(1.06,.947,.973);
      light+=vec3(.135,.037,.001)*bell((p.x-.0004)*169.)*bell((p.y-.0015)*197.);
      vec3 haze=vec3(.062,.059,.035)+.073*bell((eye.y+.42)*3.9);
      haze+=vec3(.035,.041,.051)*smoothstep(-.012,.021,p.x)*bell((eye.y+.339)*5.);
      haze+=vec3(.057,.051,.033)*bezel;
      body+=haze*nearEye*(1.-symbol);
      body+=vec3(.024,.019,.013)*lit*bell((p.y-.003)*108.)*(1.-symbol);
      body+=vec3(.028,.035,.042)*nearEye*smoothstep(.006,.017,p.y)*(1.-symbol);
      body+=nearEye*nick*.081;
      body-=.081*nearEye*bell((inner-.00097)*1858.);
      body+=nearEye*vec3(.043,.036,.042)*bell((inner-.00282)*1345.)*smoothstep(-.011,.016,p.x);
      body+=nearEye*vec3(.049,.057,.048)*bezel*(.29+.71*bell((p.x+.013)*112.));
      return linearize(mix(rim,body,face))+lit*light*face;
    }
  `,{lit:{value:0},dir:{value:dir}});
  const mesh=new THREE.Mesh(keyShell(.043,.038,.0045,.00431,.00153),mat);
  return {mesh,action:dir>0?'up':'down',dir};
}

export function station(parent,lobby) {
  const p=builder(parent);
  const finishMetal=collar(lobby);
  p.add(new RoundedBoxGeometry(W,H,.012,2,.002),0x252224,X,Y,.006);
  p.box(finishMetal,.082,H-.006,.008,X,Y,.014);
  for(const end of [-1,1])p.box(0x302e32,.0818,.0047,.0072,X,Y+end*(H-.0046)*.5,.01489);
  for(const dir of [-1,1]) {
    p.box(finishMetal,.01231,H-.006,.0026,X+dir*.04533,Y,.01369,0,dir*.581);
    for(const end of [-1,1])p.box(0x312d30,.01231,.0047,.003,X+dir*.04533,Y+end*(H-.0046)*.5,.01387,0,dir*.581);
    bolt(p,finishMetal,X,Y+dir*.098,.0181,dir*.35);
  }
  p.flush();
  const buttons=[1,-1].map(dir=>{
    const data=button(dir);
    const {mesh}=data;
    const y=Y+dir*D.callStep*.5;
    mesh.position.set(X,y,.02375);
    const base=group(parent);
    const b=builder(base);
    b.add(keyShell(.0389,.0341,.0055,.00364,.0009),0x2f2b2b,X,y,.02025);
    b.flush();
    parent.add(mesh);
    return {...data,base};
  });
  return {buttons,track(visitor) {
    finishMetal.uniforms.finger.value=visitor.fingertip;
    finishMetal.uniforms.joint.value=visitor.knuckle;
  },update(f,lift) {
    for(const {mesh,dir,base} of buttons) {
      base.visible=mesh.visible=f!==(dir>0?12:-2);
      const on=lift.calls.some(v=>v.floor===f && v.dir===dir);
      mesh.material.uniforms.lit.value=on?1:0;
      mesh.position.z=on&&lift.pressed===(dir>0?'up':'down')?.02244:.02375;
    }
  }};
}

export function indicators(parent,lobby) {
  const p=builder(parent);
  const metal=finish('Stainless indicator plates',roomLight+returnLighting+`
    uniform float night;
    vec3 finishSurface(vec3 eye) {
      float y=at.y-${B};
      float grain=noiseAt(at.xy*vec2(180.,4601.));
      float brush=noiseAt(at.xy*vec2(76.,1793.))*.46+grain*.54;
      float right=smoothstep(-1.44,-.81,at.x);
      vec2 delta=reflectedGrille(at,eye);
      float specular=boxlight(delta-vec2(.0,.238),vec2(.267,.226),vec2(.154,.091));
      float flare=grilleLight(delta,.065)*.038;
      float facing=smoothstep(.03,.16,-eye.y)*smoothstep(.48,.78,norm.z);
      float room=bell((eye.y+.161)*5.);
      vec3 plate=vec3(.216,.202,.193)+vec3(.155,.153,.169)*room+brush*.064;
      plate-=.093*smoothstep(.015,.17,y);
      vec2 mounting=vec2(at.x+mix(1.39,.61,right),abs(y)-.11);
      float screw=length(mounting);
      float shadow=1.-.986*bell(screw*145.);
      float grainAngle=atan(mounting.y,mounting.x);
      float radial=bell((screw-.0032)*652.);
      float groove=.84+.19*grain;
      float blue=bell((delta.y-.072)*3.05)*right;
      plate+=vec3(.385,.432,.525)*blue*groove;
      plate+=.128*bell((eye.y+.181)*68.)*(1.-right);
      plate+=.053*bell((eye.y+.051)*51.);
      plate-=.044*bell((at.x+.691)*86.);
      plate+=.143*radial*bell(sin(grainAngle)*3.2);
      float soft=boxlight(delta,vec2(.205,.093),vec2(.37,.243));
      float lamp=(1.04*specular+flare+.15*soft)*(.86+.28*brush);
      float leftReturn=(.343*bell((eye.y+.186)*44.)+.311*bell((eye.y+.213)*44.))*(1.-right)*bell((y+.124)*38.);
      leftReturn+=.028*bell((eye.y+.308)*16.)*(1.-right);
      vec3 color=linearize(plate)*(.5+.5*abs(norm.z));
      if(night>.5) {
        color=linearize(plate*.641)+vec3(.38,.401,.427)*returnLights(at,eye,.126);
      } else {
        color+=vec3(1.,.982,.951)*facing*(lamp+leftReturn)*shadow;
      }
      color*=1.-.43*bell(screw*288.);
      color+=.064*radial*bell(cos(grainAngle+.25)*2.4);
      return color;
    }
  `,{night:lobby.night});
  const displays=doorX.map(x=>{
    const pos=x===0?A:x-A;
    p.add(new RoundedBoxGeometry(C,E,.016,3,.0022),metal,pos,B,.008);
    p.add(new RoundedBoxGeometry(.093,.162,.006,3,.0027),0x151419,pos,B-.004,.016);
    for(const sign of [-1,1])bolt(p,metal,pos,B+sign*.110,.016,.418+sign,.00466);
    const led=createLED(.091,.160);
    led.mesh.position.set(pos,B-.004,.0192);
    parent.add(led.mesh);
    return led;
  });
  const tag=print(768,422,(c,w,h)=>{
    const mat=c.createLinearGradient(11,0,w,h);
    mat.addColorStop(0,'#e4d8ce');mat.addColorStop(.46,'#fff7f5');mat.addColorStop(1,'#ebe6df');
    c.fillStyle=mat;c.fillRect(0,0,w,h);
    c.lineWidth=7;c.strokeStyle='#a69e93'; c.strokeRect(3,3,w-6,h-6);
    // Slight abrasion of the satin printing, mostly along the edges.
    const rng=random(429);
    for(let i=0;i<3500;i++){
      c.fillStyle=rng()<.13?'#96605124':'#665b5020';
      const x=w*rng(), y=h*rng();
      c.fillRect(x,y,1+2*rng(),rng()*3+1);
      if(x<35 || x>w-29 || y<27)c.fillRect(x-11,y-3,7+rng()*13,1+rng()*2);
    }
    c.textAlign='center';c.fillStyle='#935952';c.font='81px MingLiU,serif';c.fillText('乘 客 專 用 梯',380,119);
    c.fillStyle='#423932';c.font='bold 57px MingLiU,serif';
    c.fillText('核定人數',198,251);c.fillText('額定載重',198,350);
    c.font='bold 61px Arial';c.fillText('12',498,251);c.fillText('800',491,350);
    c.font='54px Microsoft JhengHei';c.fillText('人',652,251);c.fillText('kg',652,350);
  });
  p.add(new RoundedBoxGeometry(D.plaqueW+.003,D.plaqueH+.003,.008,2,.003),0x8a827c,A,D.plaqueY,.004);
  p.plane(tag,D.plaqueW,D.plaqueH,A,D.plaqueY,.0083);
  p.flush();
  return (lift,t)=>{
    tag.color.setScalar(lobby.night.value?.59:1);
    displays[0].update(lift.display,lift.dir,t);
    displays[1].update(10,0,t+.147);
  };
}
