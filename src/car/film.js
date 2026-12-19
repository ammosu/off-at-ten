import * as THREE from 'three';
import { COP, floors } from '../dimensions.js';
import { buttonTravel } from './layout.js';
import { pressureMarks } from './wear.js';
import { finishCommon, microstructure, surfaceVertex } from './finishes.js';

const bottomY = COP.firstY - 2 * COP.dy - .038;
const height = COP.openY + .035 - bottomY;
const centerY = bottomY + height * .5;
const width = .217;
const keyX=COP.keyW/2, keyY=COP.keyH/2;
// The left edge as seen by a passenger is taped to the flat riser,
// about 14 mm beyond the folded corner of the console.
const lap=.014;

// The sheet is stretched around raised keys. Return both the displacement
// from the nearest key and the signed distance from its rounded bezel.
const field = finishCommon+`
float tapeEdge(vec2 xy,float side) {
  float knot=.00041*sin(148.*xy.y+1.371*sin(34.*xy.y))
    +.00023*sin(311.*xy.y+.74*cos(221.*xy.y));
  knot+=.00165*noiseAt(vec2(2.15,xy.y*.136));
  return side-.019+knot*(.44+.64*smoothstep(1.287,1.428,xy.y));
}
vec3 nearestKey(vec2 xy) {
  float right = 1.-step(0.,xy.x);
  float row = clamp(floor((xy.y-${COP.firstY})/${COP.dy}+.5),-2.+right,4.+right);
  float y = ${COP.firstY}+row*${COP.dy};
  if(abs(xy.y-${COP.openY})<abs(xy.y-y)) y=${COP.openY};
  vec2 offset=vec2(xy.x-(1.-2.*right)*${COP.dx},xy.y-y);
  vec2 d=abs(offset)-(vec2(${keyX},${keyY})-.0043);
  return vec3(offset,length(max(d,0.))+min(0.,max(d.x,d.y))-.0043);
}`;

const backing = field+`
void main(){
  vec2 xy=vec2(p.x-(${COP.x}),p.y);
  vec3 cell=nearestKey(xy+vec2(.0003,.002));
  vec2 edge=(.5-abs(st-.5))*vec2(${width},${height});
  float nearView=1.-smoothstep(.16,.88,length(eye));
  vec3 color=mix(vec3(.301,.292,.312),vec3(.428,.443,.474),smoothstep(.925,1.47,p.y));
  float warmth = smoothstep(-.22,.3,eye.x);
  color+=nearView*mix(vec3(.044,.049,.053),vec3(.074,.067,.06),warmth);
  color+=vec3(.138,.146,.145)*band((p.y-1.472)/.05);
  color+=vec3(.038,.026,.019)*nearView*band((xy.y-1.32)/.057);
  color+=.036*noiseAt(xy*vec2(.071,.022)) + .024*noiseAt(xy*3.);
  color+=.027*band((xy.y-1.346)/.018)*band((xy.x-.031)/.037);
  color*=1.-(.239-.114*smoothstep(.011,.024,cell.y))*exp(-max(cell.z,0.)/.0026);
  color*=1.-.223*band((edge.x-.012)/.011);
  float tear=tapeEdge(xy,edge.x);
  color+=.064*band(tear/.0018)-.097*band((tear+.0028)/.0024);
  color+=.027*band((xy.x+.074-.22*(xy.y-1.351))/.013);
  color+=.034*band((xy.x-.029)/.034)*smoothstep(1.,1.46,xy.y);
  // The rounded top of the acrylic sheet turns away from the lamp.
  // Seen at arm's length, its frost picks up the pale wall opposite.
  float shield=smoothstep(1.321,1.396,p.y)*(1.-smoothstep(.086,.242,-eye.z));
  color-=vec3(.056,.083,.103)*shield;
  color-=vec3(.029,.038,.042)*vignette(xy-vec2(-.061,1.373),vec2(.053,.036))*nearView;
  color+=vec3(.094,.085,.062)*band((p.y-.988)/.075)*nearView*(1.-.55*band(xy.x/.023));
  color+=vec3(.078,.082,.088)*band((p.y-.978)/.093)*(1.-nearView);
  float oblique=smoothstep(.39,.716,-normalize(eye).x);
  color-=vec3(.116,.116,.098)*oblique*(1.-smoothstep(.97,1.068,p.y));
  float skew=1.-smoothstep(.19,.316,-eye.z);
  color-=vec3(.104,.073,.039)*vignette(xy-vec2(-.072,1.263),vec2(.038,.097))*skew;
  color-=vec3(.051,.039,.035)*vignette(xy-vec2(.002,1.112),vec2(.032,.071))*nearView;
  float far=smoothstep(.531,.869,-eye.z);
  color-=vec3(.043,.037,.029)*far*(1.-smoothstep(.082,.094,abs(xy.x)));
  color-=.012*far*band((xy.x-.071)/.019)*band((p.y-1.014)/.138);
  color+=far*.011*band((p.y-1.192)/.068);
  color+=far*.035*band((p.y-.992)/.086)*band((xy.x+.032)/.043);
  color+=far*.021*band((p.y-1.398)/.037)*band((abs(xy.x)-.068)/.028);
  if(xy.x>.093) {
    // This doubled edge reads more blue than the layer over each button.
    vec3 v=normalize(eye);
    vec2 fine=field(xy*.98);
    vec2 mottled=field(xy*.173+fine*.0018);
    float broadside=1.-smoothstep(.075,.333,v.x);
    float near=1.-smoothstep(.35,.82,-eye.z);
    vec3 tab=vec3(.225,.218,.242)+.016*broadside;
    tab+=vec3(.108,.139,.146)*smoothstep(1.033,1.443,xy.y);
    tab+=.012*mottled.x+.033*fine.x+.015*band((xy.x-.101)/.004);
    tab-=.016*band((xy.x-.111)/.003);
    tab+=.012*band((xy.x-.119)/.0016);
    float rough=xy.x-.122+.00065*mottled.x;
    tab+=.075*band(rough/.00092)*(.819+1.8*fine.y);
    tab-=.014*band((xy.y-.989)/.069);
    // Light from the ceiling, with the warmer hand beneath it,
    // travels through the worn edge of the overlapping sheets.
    tab+=near*vec3(.103,.082,.053)*band((v.y-.28)/.198);
    tab+=near*vec3(.054,.039,.021)*band((v.y-.084)/.041);
    tab+=near*vec3(.061,.057,.053)*band((v.y-.174)/.027);
    tab+=near*vec3(.173,.188,.171)*band((v.y+.174)/.158);
    float fleck=vignette(xy-vec2(.117,.982),vec2(.002,.0047));
    fleck+=.47*vignette(xy-vec2(.116,.974),vec2(.0019,.0013));
    tab+=.327*fleck*(.72+1.06*fine.y);
    tab+=far*.044*band((p.y-1.436)/.081);
    tab+=far*.035*band((xy.y-1.186)/.006)*band((xy.x-.109)/.011);
    color=mix(color,tab,smoothstep(.093,.099,xy.x));
  }
  // The opposite edge of the clear cover reaches beyond the backing.
  float end=.0189-.01*smoothstep(1.23,1.437,p.y);
  if (xy.x<0. && edge.x<end+.00132*sin(59.*xy.y+.8)+.00061*sin(121.*xy.y)) discard;
  outputSRGB(color);
}`;

// The film slides in with the pressed key, taut at the rim. Use the same
// analytic surface for the vertex displacement and the optical normal.
const pressureField = `
uniform vec3 press;
float dimple(vec2 xy) {
  float d=length((xy-press.xy)*vec2(1.,1.16));
  return ${buttonTravel}*press.z*(1.-smoothstep(.011,.025,d));
}
`;
const coverVertex=pressureField+`
varying vec3 p, eye, N;
varying vec2 st;
void main() {
  p=position;
  p.z+=dimple(position.xy);
  st=uv;
  N=normal;
  vec4 world=modelMatrix*vec4(p,1.);
  eye=cameraPosition-world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;

const gloss = field+pressureField+`
uniform float lamps[${floors.length}];
uniform sampler2D stress;
// Sparse crescent-shaped scuffs in the film itself. Each has its own
// direction, so a grazing source lights only a few at a time. The width
// includes the footprint of a pixel to keep their brightness stable.
float score(vec2 uv,vec3 view,float radius) {
  vec2 coords=uv*131.;
  vec4 data=textureLod(grain,(floor(coords)+.5)/512.,0.);
  if(data.x<.692)return 0.;
  vec2 q=fract(coords)-.5;
  vec2 axis=normalize(data.yz-vec2(.489,.477));
  q=mat2(axis.x,-axis.y,axis.y,axis.x)*q;
  float dy=q.y+q.x*q.x*(data.z-.5)*1.24+.327*(data.w-.5);
  float size=.007+.016*data.w;
  float reach=.151+.234*data.w*data.w;
  float cover=smoothstep(.692,.918,data.x)*(1.-smoothstep(.41*reach,reach,abs(q.x)));
  float wide=sqrt(size*size+radius*radius);
  float cut=band(dy/wide)*size/wide;
  float facing=dot(view.xy,axis)+q.x*(data.y-.5);
  float glint=band((facing-.092+(.5-data.z)*.58)/.121);
  return cut*cover*(.098+.336*glint);
}
void main(){
  vec2 xy=vec2(p.x-(${COP.x}),p.y);
  vec3 cell=nearestKey(xy);
  vec2 edge=(.5-abs(st-.5))*vec2(${width},${height});
  mat2 turn=mat2(.864,.504,-.504,.864);
  vec2 broad=field(turn*xy*.044);
  vec2 fine=field(turn*xy*.67+.001*broad);
  vec2 ripple=field(turn*xy*.239+.00079*broad);
  vec2 vxy=vec2(abs(xy.x)-${COP.dx},xy.y-${COP.openY});
  // Soft tents over each key, tighter pleats pulled up to the top tape.
  float right=smoothstep(-.014,.014,-xy.x);
  float minY=${COP.firstY}+${COP.dy}*(-2.+right)-${keyY-.002};
  float maxY=${COP.firstY}+${COP.dy}*(4.+right)+${keyY-.002};
  float low=max(minY-p.y,0.);
  float high=max(p.y-maxY,0.);
  float span=band((low+high)/.031);
  float upper=band(max(0.,abs(p.y-${COP.openY})-${keyY-.001})/.019);
  // A smooth envelope over the rows rather than abrupt changes in slope
  // at the seam midway between keys.
  float tent=band(max(0.,abs(xy.x)-.051)/.027)*(span+upper-span*upper);
  float drape=1.-smoothstep(${keyY-.001},${COP.dy/2},abs(cell.y));
  float crease=(1.-smoothstep(.014,.024,abs(cell.x)))*drape;
  float sag=sin((p.y-${COP.firstY})*3.14159/${COP.dy});
  float height=tent*(.0041-.00064*band(xy.x/.011)-.00042*sag*sag*span);
  float top=exp(-max(0.,1.-st.y)*25.);
  float side=exp(-abs(edge.x)/.019)*(1.-.847*smoothstep(.088,.107,xy.x));
  float angles=abs(vxy.x+.0012*sin(xy.y*155.+xy.x*76.))-.0087-(vxy.y-.019)*1.117;
  angles+=.0013*sin(379.*vxy.y+.11*sin(621.*vxy.x));
  height+=top*(.00102*band(angles/.005) + .00028*band((angles+.01)/.005));
  float diagonal=xy.x+.065+(xy.y-1.409)*.62+.0012*broad.x;
  float curl=band((xy.y-1.412)/.051);
  // A fold travels down and out from the lower corner of 7 to the
  // rolled edge. Its position is measured on the unrolled sheet.
  float t=xy.x+.054;
  float pleat=xy.y-(1.058+t*(1.125+5.6*t))+.00059*broad.y;
  float lower=smoothstep(.052,.067,-xy.x)*(1.-smoothstep(.097,.107,-xy.x));
  height+=.00057*band(pleat/.0036)*lower;
  height+=.00049*band(diagonal/.0064)*curl;
  height+=.00024*band((diagonal+.012)/.004)*curl;
  vec2 tuck=xy-vec2(-.0887,1.4368);
  float pulled=tuck.x-.0011*cos(624.*tuck.y+.21);
  height+=.00062*band(pulled/.00148)*band(tuck.y/.0061);
  height+=side*.00056*sin(405.*xy.x+1.8*sin(52.*xy.y)+.6*broad.y);
  height+=(.00022*top+.000131*side)*sin(356.*xy.x+232.*xy.y+broad.x);
  height+=.00021*sin(dot(xy,vec2(96.,72.))+.42*sin(111.*xy.x));
  float pressure=vignette(cell.xy,vec2(.014,.013))*crease;
  height-=.00095*pressure;
  height-=dimple(p.xy);
  // The thumb pulls the film into two short radial folds on the
  // unsupported side of the dimple. Release tension follows cap travel.
  vec2 pinch=p.xy-press.xy;
  float wave=band((length(pinch)-.0171)/.0057)*press.z;
  float shortFold=pinch.x+.424*pinch.y+.00034*ripple.x;
  float sideFold=pinch.y-.283*pinch.x+.00038*ripple.y;
  height+=wave*(.000391*band(shortFold/.00151)+.000218*band(sideFold/.0013));
  height+=.00034*band((cell.z+.0011)/.00155)*top*drape;
  height+=.00021*top*pressure*sin(cell.x*731.+cell.y*631.);
  // The cover sticks to the rim and lifts away over each recess. The
  // shoulders are only tenths of a millimetre high but move the reflection
  // of a ceiling tube several centimetres across a key.
  float zone=1.-smoothstep(.298,.747,-eye.z);
  float edgeLift=cell.z+.00051*broad.y+.00027*ripple.x;
  float corner=smoothstep(.012,.019,abs(cell.x))*smoothstep(.011,.018,abs(cell.y));
  float pucker=.481+.123*corner+.55*ripple.y;
  height+=.000132*pucker*band((edgeLift+.00164)/.00197);
  height-=.000041*pucker*band((edgeLift-.00165)/.00126);
  // Short diagonal folds radiate from the square corners. They end
  // before the other key so the nearest-key lookup stays continuous.
  float flap=abs(cell.y)-.78*abs(cell.x)-.0018+.00038*broad.x;
  float reach=corner*band((cell.z+.0014)/.0034);
  height+=.000071*reach*band(flap/.00182);
  float waver=xy.x+.0028*sin(82.*xy.y+.79*broad.y)+.0031*sin(43.*xy.y);
  height+=.00014*band(waver/.0056)*span;
  float fold=.55*clamp(abs(xy.x)-.087,0.,.023);
  vec3 surf=vec3(p.xy,fold-height);
  vec3 n=normalize(cross(dFdx(surf),dFdy(surf)));
  if(n.z>0.) n=-n;
  // Apply the fine crinkles as a normal field. Differentiating the
  // bilinear noise would create visible steps in extreme close-ups.
  n.xy+=.079*broad+(.014+.193*pressure+.119*top+.031*side)*fine;
  n=normalize(n);
  vec3 v=normalize(eye), r=reflect(-v,n);
  float nearby=1.-smoothstep(.15,.44,length(eye));
  float glare=band((r.y-.313+.036*r.x)/.153)*band((r.x+.183)/.635);
  float oblique=band((r.x+.577)/.161)*band((r.y+.134)/.49);
  float streak=band((r.y-.194+.031*r.x)/.028)*band((r.x+.217)/.471);
  float echo=band((r.y-.428-.059*r.x)/.033)*band((r.x-.087)/.326);
  float silhouette=band((r.y-.011)/.092)*band((r.x+.025)/.196);
  float body=band((r.y-.35)/.314)*(.82+.19*band((r.x+.072)/.184));
  float large=band((r.y-.6)/.135)*(.58+.42*band(r.x/.43));
  float small=band((r.y-.48)/.071)*band((abs(r.x)-.41)/.129);
  float rim=band((edge.x-.005+.00068*broad.x)/.0038);
  float ragged=tapeEdge(xy,edge.x)+.00038*broad.x;
  float peel=band(ragged/.00083);
  float chip=smoothstep(.27,.42,noiseAt(xy*2.87)+.28*fine.y);
  float dust=(.111+.37*chip)*rim+.11*peel+.173*band(edge.y/.00087);
  float folds=.106+.418*top+.317*side+.681*pressure;
  float wedge=band(angles/.0021)*top;
  // Narrow crinkles at the exposed tape edge catch the warm end lamps.
  float glint=band((r.y-.477)/.046)*band((vxy.x+.009)/.018);
  float grit=smoothstep(.417,.61,noiseAt(xy*.732)+.28*fine.y);
  dust+=.27*grit*band(cell.z/.005);
  dust+=.521*(.12+grit)*vignette(xy-vec2(-.008,1.375),vec2(.0037,.0056));
  vec2 nick=xy-vec2(-.0011,1.1056);
  nick.x+=.267*nick.y;
  dust+=.226*vignette(nick,vec2(.00024,.0023));
  float radius=length(fwidth(xy))*62.;
  dust+=zone*(score(turn*xy,v,radius)+.786*score(mat2(.41,-.916,.916,.41)*xy,v,radius));
  dust+=.523*vignette(xy-vec2(-.0261,1.0568),vec2(.00046,.00059));
  dust+=.396*vignette(xy-vec2(.0257,1.1522),vec2(.00027,.00097));
  dust+=.411*vignette(xy-vec2(-.0363,1.1533),vec2(.00031,.00041));
  dust+=.268*(.5+fine.x)*peel;
  dust+=.147*vignette(xy-vec2(-.079,1.437),vec2(.001,.004));
  dust+=.35*band((pulled+.00067)/.00059)*band(tuck.y/.0044);
  dust+=.176*band(tuck.x/.0031)*band((tuck.y-.0038)/.0019)*(.69+fine.x);
  dust+=.29*lower*band(pleat/.00078)*(.7+.3*broad.x);
  dust+=.118*lower*band((pleat-.0018)/.0049);
  float white=band((angles-.0042)/.0015)+.557*band((angles+.0052)/.0013);
  float reflection=band((r.y-.143)/.172)+.45*band((r.y+.06)/.097);
  float edgeGlow=band((cell.z+.0016)/.0017)*(.46+.48*fine.x);
  float haze=band((r.y+.029)/.157)*band(r.x/.53);
  float wall=band((eye.z+.432)/.171)*band((v.x-.113)/.451);
  wall*=smoothstep(.216,.389,-eye.z)*(1.-smoothstep(.633,.894,-eye.z));
  float shoulder=band((v.y-.421)/.234)*smoothstep(1.315,1.386,p.y);
  shoulder*=1.-smoothstep(.126,.241,-eye.z);
  float cover=.032+.071*nearby+body*(.097+.133*nearby)
             + folds*(.526*large+.34*small) + dust;
  cover+=wall*(.17+.285*smoothstep(.283,.694,v.y))*(.37+.63*smoothstep(-.001,.005,cell.z));
  cover*=1.-.165*shoulder;
  cover+=.108*glint*top+.27*wedge*band((r.y-.34)/.313);
  cover+=.283*white*top*(.39+.61*reflection)*smoothstep(.016,.022,vxy.y);
  cover+=.128*edgeGlow*reflection;
  cover+=.067*haze*nearby;
  cover+=.103*band((diagonal+.01)/.0021)*curl*nearby;
  vec3 light=mix(vec3(.663,.645,.634),vec3(.797,.858,.897),smoothstep(-.25,.21,r.y));
  light=mix(light,vec3(.964,1.,1.),large);
  light=mix(light,vec3(1.,.837,.561),max(small*.62,glint*top));
  light=mix(light,vec3(.799,.887,.956),haze*.568);
  light=mix(light,vec3(.928,.987,.992),min(1.,white*top));
  light=mix(light,vec3(.73,.591,.529),shoulder*.292);
  // Each calling lamp also lights the folded pressure sheet. Its narrow
  // bright border scatters into the plastic just beyond the keycap.
  float row=(xy.y-cell.y-${COP.firstY})/${COP.dy};
  int index=int(clamp(floor(row+.5)+mix(2.,8.,step(xy.x,0.)),0.,13.));
  float lit=lamps[index]*(1.-step(5.5,row));
  float spread=lit*band((cell.z+.0042)/.00189);
  light=mix(light,vec3(1.22,.597,.018),.764*spread);
  cover*=1.-.61*lit*(1.-smoothstep(-.009,-.002,cell.z));
  cover+=.089*spread;
  cover*=1.-.393*(1.-smoothstep(-.01,.001,cell.z))*nearby;
  // Looking up the cover, the frost between the switches scatters the
  // broad light of the opal panel. Its reflection leaves the cap itself
  // clear enough for the number to show through.
  float frost=smoothstep(-.0007,.0036,cell.z);
  float scatter=smoothstep(.016,.389,-v.y)*frost;
  scatter*=1.-smoothstep(.21,.43,-eye.z);
  scatter*=1.-.881*smoothstep(1.383,1.441,p.y);
  light=mix(light,vec3(.947,.979,.962),.664*scatter);
  cover+=.341*scatter;
  // The black bezel is visible around the window through the cover.
  // A cooler streak from the opposite wall travels across the lower
  // row as the viewing angle steepens.
  float window=1.-smoothstep(-.009,-.003,cell.z);
  float obliqueLamp=band((v.y+.122)/.158)*band((v.x-.231)/.328);
  float fromFloor=band((v.y-.356)/.272)*smoothstep(.21,.481,v.x);
  cover*=1.-window*(.245*obliqueLamp+.262*fromFloor);
  light*=1.-vec3(.005,.041,.072)*obliqueLamp;
  float edgeShade=band((cell.z+.0014)/.0023);
  float close=1.-smoothstep(.13,.392,-eye.z);
  float across=smoothstep(.462,.863,-eye.z);
  float grazing=smoothstep(.178,.391,v.y)*window*(1.-across);
  float tint=band((xy.y-1.286)/.084);
  cover*=1.-.352*edgeShade;
  cover*=1.-.218*band((v.y-.074)/.16)*window*close;
  light=mix(light,vec3(.697,.713,.738),grazing*.672);
  cover+=(.086+.044*tint-.043*close)*grazing;
  cover+=across*.069*band((p.y-1.423)/.126)*window;
  // Cooler bands from the opposite wall travel over the dark cap. The
  // rim and small puckers split the lamp and catch the warmer outer spots.
  float weak=zone*(1.-.803*lit);
  float moving=band((edgeLift+.0011)/.0038)*(.68+.322*ripple.x);
  float sweep=glare*.092+oblique*.066+.099*streak+.123*echo;
  float glimmer=moving*(streak+.58*echo+.33*glare);
  float cloud=band((r.y+.246)/.163)*band((r.x+.144)/.73);
  cover+=weak*(sweep*(1.1*window+.194)*.718+.018*cloud*window);
  cover+=weak*glimmer*.142;
  // Above each row the softer horizontal span catches a second image
  // of the light. Its reflection sweeps across the gap before the one
  // on the cap. A thin broken line briefly tracks the lower chrome lip.
  float slant=r.x+.19+.483*r.y+.037*ripple.x;
  float corridor=smoothstep(-.002,.004,cell.z)*zone;
  float acrossLight=.132*band(slant/.092)+.077*band((slant-.669)/.131);
  float shade=.383*band((slant-.27)/.133);
  float faceOn=band((v.y+.009)/.387);
  cover+=corridor*acrossLight*faceOn;
  cover*=1.-corridor*shade*faceOn;
  float steelLine=vignette(vec2(r.x+.057,r.y-.323+.121*r.x),vec2(.141,.038));
  float under=band((cell.y+${keyY-.002})/.0043);
  float glintLine=steelLine*under*zone;
  cover+=.603*glintLine+.077*wave*band(shortFold/.00071);
  light=mix(light,vec3(.913,1.034,1.045),min(1.,.87*glintLine));
  cover+=zone*.031*band((r.y+.38)/.132)*moving*(.7+.41*ripple.x);
  cover*=1.-.241*weak*silhouette*(.521+.479*window);
  cover*=1.-.174*weak*band((r.y+.427)/.417)*edgeShade;
  cover*=1.-.277*weak*band((r.y-.161)/.118)*edgeShade;
  float bandLeft=band((v.x-.494)/.118)*band((v.y-.122)/.428);
  cover+=weak*.066*bandLeft*(.21+.79*window);
  float dark=band((p.y-1.129)/.031)*smoothstep(.012,.03,xy.x);
  dark*=window*nearby*band(v.x/.15);
  cover*=1.-.494*dark*band((r.y+.127)/.151);
  float over=window*nearby*band((p.y-1.33)/.07)*band((v.y+.019)/.191);
  cover+=.088*over;
  light=mix(light,vec3(.778,.881,.997),weak*(.38*glare+.27*streak+.29*over));
  light=mix(light,vec3(1.063,1.048,.989),min(1.,weak*(glimmer+.44*echo)));
  // Tiny stress-whitened lobes where the cover repeatedly stretches
  // above switch two. The exposed crest catches a cool highlight, with
  // a shaded skirt immediately below it as the view moves past centre.
  vec2 pit=xy-vec2(.029,1.1428);
  float gouge=vignette(pit+.00068*fine,vec2(.0027,.0028));
  float core=vignette(pit+vec2(.0007,.00094),vec2(.00072,.00182));
  float glint2=band((v.y-.013)/.086)*(.54+.44*ripple.y);
  cover+=.37*gouge*glint2+.271*core;
  cover*=1.-.41*band((pit.y+.0031)/.00108)*band(pit.x/.0021);
  light=mix(light,vec3(.929,1.,1.014),gouge*.763);
  cover+=.118*vignette(pit-vec2(.0028,-.0028),vec2(.0008,.00079));
  // Twin pleats converge just above the two door switches. Streaks of
  // the diffuser travel across them as the phone approaches the tape.
  if (vxy.y>.013) {
    vec2 u=vxy+.00029*fine+.00061*broad;
    float high=band((u.y-.029)/.009);
    float shift=.013*v.y+.007*v.x;
    float ridge=u.x-.0056-.82*(u.y-.02)+shift*.54;
    float valley=u.x-.0091+1.046*(u.y-.02)+shift*.23;
    float crests=.63*band(ridge/.00184)+.39*band((ridge-.0072)/.00123);
    crests+=.75*band(valley/.0028);
    crests*=high*(.61+.39*band((v.y-.308)/.14));
    float spot=band((u.x-.0124+.029*(v.x-.169))/.00341);
    spot+=.7*band((u.x+.005-.013*(v.x-.129))/.0042);
    spot*=band((u.y-.032-.005*(v.y+.196))/.00182)*band((v.y+.204)/.147);
    light=mix(light,vec3(.912,.984,.991),crests);
    light=mix(light,vec3(1.119,.927,.632),min(1.,spot*1.35));
    cover+=.472*crests+.617*spot;
    float line=band((ridge-.00059)/.00074);
    line+=.56*band((ridge-.00557)/.00063);
    line+=.83*band((u.x-.0017+.664*(u.y-.019)-shift*.57)/.00164);
    line*=band((v.y-.398)/.196)*(.54+.46*high)*smoothstep(.017,.027,u.y);
    light=mix(light,vec3(1.044,1.119,1.12),min(1.,line));
    cover+=.402*line;
    // A second pair of folds converges on the upper lip. A cool lamp
    // travels along both sides of the V while the warm spot slides
    // over its centre. At eye level only the diffuse ridge remains.
    float dy=vxy.y-.027;
    float shiftX=.018*(v.x-.263)+.011*(v.y+.119);
    float edgeA=xy.x+.034-1.39*dy-86.*dy*dy+shiftX-.00132*ripple.x;
    float edgeB=xy.x+.057+1.49*dy-71.*dy*dy+shiftX*.53+.00119*ripple.y;
    float outer=xy.x-.013+2.13*dy+99.*dy*dy+shiftX*.72-.00121*ripple.y;
    float vein=band(edgeA/.0033)+.44*band((edgeA+.0051)/.00146);
    vein*=smoothstep(.021,.028,vxy.y);
    vein+=.91*band(edgeB/.00237)+.82*band(outer/.0025);
    vein+=.274*band((edgeB+.0039)/.0011)+.28*band((outer+.0081)/.0012);
    vein*=band((dy-.0012)/.0063)*band((v.y+.12)/.084);
    vein*=smoothstep(.097,.156,-eye.z)*(1.-smoothstep(.247,.423,-eye.z));
    vein*=.819+.41*fine.y;
    light=mix(light,vec3(1.154,1.214,1.234),min(1.,vein));
    cover+=.633*vein;
  }
  // Rolled facets across the upper edge of each of the destination
  // keys. They clip briefly towards white in the closest view.
  float folded=cell.y-${keyY-.0007}-.121*cell.x+.00033*broad.x;
  float hot=vignette(vec2(cell.x+.0053,folded),vec2(.0028,.00131));
  hot*=band((v.y+.164)/.078)*band((v.x-.047)/.127)*nearby;
  hot+=.846*vignette(vec2(cell.x-.0083,cell.y+${keyY-.0023}+.018*cell.x),vec2(.0034,.00063))
       *band((v.x-.163)/.13)*band((v.y+.29)/.124)*nearby;
  light=mix(light,vec3(1.027,1.,.943),hot);
  cover+=.63*hot;
  // The leading lip on the lower row carries a brighter hairline where
  // the film lifts off the steel. It breaks up near each pressed corner.
  float facet=cell.y+${keyY-.0031}+.076*cell.x-.00054*broad.x;
  float backlit=band((v.y+.289)/.102)*band((v.x-.283)/.182);
  float filament=band((facet+.00042)/.00049)*band((cell.x+.0091)/.0094);
  float kink=vignette(vec2(cell.x+.008,facet-.00087),vec2(.0023,.00194));
  float fringe=backlit*zone*(filament+.74*kink)*(.775+.48*fine.y);
  cover+=.375*fringe;
  light=mix(light,vec3(1.22,1.278,1.185),min(1.,1.23*fringe));
  vec2 cutTip=pit+vec2(.0111,.0051)+.00036*fine;
  float burr=vignette(vec2(cutTip.x-.37*cutTip.y,cutTip.y),vec2(.00044,.00128));
  burr+=.8*vignette(cutTip+vec2(-.00154,.00189),vec2(.00066,.00092));
  cover+=.412*burr*(.53+.47*band(v.y/.13));
  light=mix(light,vec3(1.091,1.068,1.023),burr);
  cover*=1.-.29*lit*window;
  cover*=1.-.63*smoothstep(.091,.102,xy.x);
  // The finest cracks are on the cover, not inside the cap. They remain
  // visible over the lit numeral and move with the pressed clear skin.
  vec2 uv=vec2(-cell.x/${COP.keyW},cell.y/${COP.keyH});
  float id=row<5.5?float(index):14.+step(xy.x,0.);
  vec2 tile=vec2(mod(id,4.),3.-floor(.25*id));
  vec3 scar=texture2D(stress,(tile+.5+clamp(uv,vec2(-.493),vec2(.493)))*.25).rgb;
  scar*=1.-smoothstep(.466,.503,max(abs(uv.x),abs(uv.y)));
  float deep=band((r.y-.121+.281*r.x)/.264);
  float hotSide=band((v.y-.319)/.203)*band((v.x-.237)/.317);
  float sky=band((v.y+.131)/.237)*band((v.x-.31)/.313);
  float polish=clamp(.317+.399*deep+.263*hotSide+.225*sky+.412*fine.y,.151,1.);
  float door=step(13.5,id);
  float obliqueDoor=door*smoothstep(.13,.328,v.y);
  cover*=1.-.31*obliqueDoor*window;
  cover+=.182*obliqueDoor*band((cell.y-.0198)/.0021);
  float craze=scar.r*.115+scar.g*.433+scar.b*.823;
  float glitter=craze*polish*(.381+.619*zone);
  glitter+=.105*scar.r*nearby;
  // Edges chipped through both coatings go white at the steep angle
  // of approach to the lower keys. Dust between the cracks stays dim.
  float lifted=zone*(1.-door)*(.36+.64*band((v.y-.275)/.516));
  glitter+=lifted*(.15*scar.g+.411*scar.b)*(.928+.401*ripple.y);
  glitter+=.246*scar.b*band((v.x-.28)/.226)*zone*door;
  glitter*=1.-.224*lit;
  glitter+=.48*lit*scar.b+.111*lit*scar.g;
  glitter*=1.-.71*band((v.y-.403)/.223)*band((v.x+.061)/.172)*door;
  glitter+=door*band((v.y-.047)/.221)*(.274*scar.r+.156*scar.g);
  light=mix(light,vec3(1.,.849,.694),door*window*.239);
  cover+=door*window*.051*band((v.y-.052)/.169);
  glitter*=1.-.441*band((p.y-1.141)/.012)*smoothstep(.0,.011,xy.x);
  glitter*=1.-.701*band((v.y-.398)/.131)*band((p.y-1.282)/.044);
  float hazeUp=band((v.y-.113)/.138)*band((v.x-.167)/.146);
  cover+=hazeUp*window*band((p.y-1.326)/.035)*.166;
  float wash=band((v.y+.197)/.235)*band((v.x-.129)/.304)*nearby;
  wash*=band((p.y-1.36)/.071);
  light=mix(light,vec3(.787,.92,.991),wash*.43);
  cover+=.158*wash;
  // The turned side catches the warmer, oblique part of the diffuser.
  // Its reflection is broad enough to veil the keys below it.
  float edgeView=smoothstep(.326,.628,-v.x)*(1.-smoothstep(.388,.727,-eye.z));
  float acrossView=smoothstep(.391,.598,v.x)*band((eye.z+.389)/.078);
  float highEdge=smoothstep(1.19,1.419,p.y);
  float warmth=edgeView+.873*acrossView;
  vec3 lampEdge=mix(vec3(.777,.751,.738),vec3(.966,.907,.804),highEdge);
  light=mix(light,lampEdge,.767*warmth);
  cover+=edgeView*.142*window*smoothstep(.994,1.11,p.y)*(1.-.531*highEdge);
  cover+=warmth*(.064+.171*highEdge)*smoothstep(1.121,1.281,p.y);
  cover*=1.-.178*edgeView*window*highEdge;
  cover*=1.-.55*edgeView*(1.-smoothstep(.964,1.063,p.y));
  cover*=1.-.24*smoothstep(.091,.101,-xy.x);
  // At the back wall the viewer sees a dark part of the mirror in
  // the clear sheet. The cloudy bottom of each heavily pressed door
  // key stays bright, along with the broken crests above the latch.
  float reduced=(.171+.241*smoothstep(.989,1.167,p.y))*window;
  reduced+=.166*band((p.y-1.329)/.026)*window;
  reduced+=door*window*(.169+.229*step(0.,xy.x));
  cover*=1.-across*reduced;
  cover*=1.-across*.537*door*(1.-smoothstep(-.004,.001,cell.z));
  glitter*=1.-across*.544*door;
  float crescent=door*band((cell.y+.013)/.0061);
  glitter+=across*crescent*(.237*scar.r+.319*scar.g+.064*grit)*(.961-.602*step(0.,xy.x));
  glitter*=1.-.256*step(0.,xy.x)*crescent*(1.-across);
  // The narrow top fold flashes where the ridges turn toward the lamps.
  float ridge=vxy.y-.029+.0013*ripple.x+.113*vxy.x;
  float split=vxy.x+.009+.841*(vxy.y-.027)+.0015*broad.y+.00059*fine.x;
  float strip=band(ridge/.00107)*band((vxy.x-.011)/.008);
  strip+=.67*band((ridge-.0017)/.00079)*band((vxy.x-.003)/.008);
  strip+=.84*band(split/.0016)*band((vxy.y-.03)/.005);
  strip+=.82*band((split+.009)/.0012)*band((vxy.y-.029)/.004);
  strip+=.62*band((ridge+.0035+.074*vxy.x)/.0011)*band((vxy.x-.008)/.014);
  strip+=.57*band((ridge+.0072-.438*vxy.x)/.00088)*band((vxy.x-.004)/.012);
  strip*=across*(.51+.52*band((v.y-.048)/.09))*(.66+.79*fine.x);
  cover+=.68*strip;
  light=mix(light,vec3(1.046,1.096,1.109),min(strip,1.));
  light=mix(light,vec3(.73,.782,.829),.173*window*across);
  vec3 frostLight=mix(vec3(.896,.902,.885),vec3(1.18,1.146,1.072),polish);
  light=mix(light,frostLight,min(1.,glitter/(.0003+cover+glitter)));
  cover+=glitter;
  outputSRGB(light);
  gl_FragColor.a=min(.91,cover);
}`;

function sheet(y, z, raised=false) {
  const columns=raised?30:20;
  const plane = new THREE.PlaneGeometry(width,height,columns+3,raised?68:16);
  const pos = plane.attributes.position;
  for (let i=0;i<pos.count;i++) {
    const column=i%(columns+4)-3;
    const extra=column<0 ? [lap,.006,.0015][column+3] : 0;
    const u=Math.max(0,column)/columns-extra/width;
    plane.attributes.uv.setX(i,u);
    let x=width*(u-.5), h=pos.getY(i);
    const border=Math.abs(h)>height*.5-.001;
    // End the top fold before it reaches the raised button faces.
    if(!border) {
      if(raised) h*=(height*.5-.010)/(height*.5-height/68);
      else if(Math.abs(h)>height*.5-.044)h=Math.sign(h)*(height*.5-.010);
    }
    plane.attributes.uv.setY(i,h/height+.5);
    const top=Math.max(h*2/height,0)**3, bottom=Math.max(-h*2/height,0)**4;
    h+=top*(.0026*Math.sin(53*x)+.0012*Math.sin(80*x+.87)+.00038*Math.cos(241*x));
    h+=bottom*(.0038*Math.sin(37*x+1)+.0013*Math.sin(84*x));
    // Keep one column exactly on the break in the console's bevel.
    if (Math.abs(Math.abs(x)-.087)<.001) x=Math.sign(x)*.087;
    else x+=.001*Math.sin(30*h)+.00065*Math.sin(64*h+x*21);
    // The sides are pressed onto the console. Along the top, the film
    // rises a few millimetres over the two door controls.
    const edge=border ? 1 : THREE.MathUtils.smoothstep(Math.abs(x),.053,.086);
    const seal=raised ? .0047*edge : 0;
    const fold=Math.min(.023,Math.max(0,Math.abs(x)-.087));
    // Press the loose end into the stainless return. The two surfaces
    // meet to within a tenth of a millimetre at the cut edge.
    const end=THREE.MathUtils.smoothstep(-x,.110,.121)*(raised?.00195:.00115);
    pos.setXYZ(i,x,h,-fold*.55-seal-end);
  }
  plane.rotateY(Math.PI).translate(COP.x,y,z);
  return plane;
}

export function film(A) {
  const lamps = new Float32Array(floors.length);
  const uniforms = {
    grain:{value:microstructure()},stress:{value:pressureMarks()},
    press:{value:new THREE.Vector3()},lamps:{value:lamps}
  };
  const matte = A.part(sheet(centerY,COP.capZ+.005), new THREE.ShaderMaterial({
    uniforms,vertexShader:surfaceVertex,fragmentShader:backing
  }),0,0,0);
  A.detail(matte, new THREE.PlaneGeometry(width,height).rotateY(Math.PI)
    .translate(COP.x,centerY,COP.capZ+.005));
  const cover = A.part(sheet(centerY,COP.capZ-.0006,true), new THREE.ShaderMaterial({
    uniforms,vertexShader:coverVertex,fragmentShader:gloss,
    transparent:true,depthWrite:false
  }),0,0,0);
  A.detail(cover);
  return (button,buttons)=>{
    for (let i=0;i<lamps.length;i++) lamps[i]=Number(buttons[i].lit);
    const press=uniforms.press;
    if(button && button.mesh.position.x<0 && button.action!=='phone') {
      const {x,y}=button.mesh.position;
      press.value.set(x,y,button.pressure);
    } else press.value.set(0,0,0);
  };
}
