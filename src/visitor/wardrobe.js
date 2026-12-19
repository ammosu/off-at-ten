import { PI, V, fade, profile, rounded } from './shape.js';
import { J, paint, ridge, cloth, skin, flesh, metal } from './pattern.js';

const shell = 0x274258;
const thread = 0x516778;
const edge = 0x141d29;
const trouser = 0x645e55;
const welt = 0x262524;
const knit = -1;
const tab = -2;
const zipper = -3;

// Height, half circumference on X/Z and the centre of each section. The
// shell sits clear of the waist, gathers at the hem and drops over each arm.
const body = [
  [.756,.188,.155,-.01], [.772,.187,.151,-.009], [.801,.186,.145,-.005],
  [.823,.189,.139,.000], [.845,.182,.134,.002], [.868,.184,.130,.003],
  [.912,.177,.117,.000], [.992,.171,.112,.000], [1.045,.168,.111,.000],
  [1.116,.172,.114,-.004], [1.187,.183,.121,-.006], [1.241,.192,.116,-.004],
  [1.282,.194,.108,.000], [1.307,.184,.102,.001], [1.328,.164,.092,.003],
  [1.348,.104,.081,.005], [1.354,.089,.068,.004], [1.359,.063,.057,.001]
];
function shellPoint(s, a) {
  const [y,rx,rz,center] = profile(body,s);
  const x = rounded(Math.cos(a),.91), z = rounded(Math.sin(a),.89);
  const b = Math.abs(x), front = Math.max(0,-z);
  const waist = ridge((y-.898)*11);
  const belowZip = fade(1.34,1.19,y);
  const radial = .0027*Math.sin(18*a + 5*y) + .0025*Math.sin(9*a - 7*y);
  const fold = .009*ridge((y-.94+.061*x-.052*x*x)*44)
    - .008*ridge((y-.979+.058*x-.062*x*x)*48)
    + .009*ridge((y-1.131-.117*b-.047*x)*48)
    - .008*ridge((y-1.162-.118*b-.045*x)*74)
    + .006*ridge((y-1.07+.069*x-.078*x*x)*49)
    - .004*ridge((y-1.087+.079*x-.084*x*x)*66)
    + .008*ridge((y-.866-.03*x+.061*x*x)*67)
    - .006*ridge((y-.890-.03*x+.055*x*x)*78);
  const gather = (.009*Math.sin(12.7*a+.44*Math.sin(y*47)) + .005*Math.sin(20*a+19*y))*waist;
  const pulled=ridge((y-1.123)*7)*ridge((b-.74)*3.6)*
    (.0063*Math.sin(122*y+8*x-17*x*x)+.0034*Math.cos(57*y+11*x));
  const pinch = ridge((y-1.165)*10)*ridge((b-.56)*3)*front*
    (.007*ridge((y-1.139-.136*b+.034*x)*79)-.004*ridge((y-1.124-.139*b+.038*x)*88)
     -.0068*ridge((y-1.096-.097*b+.041*x)*63));
  // Two short pleats run out from the armhole on the loose side.
  // Under the strap they are pulled flatter and point along the tape.
  const pull=y-1.115+.126*x-.028*x*x;
  const pressure=y-1.079-.067*x-.054*x*x;
  const seam=y-1.028+.136*x+.028*x*x;
  const dart=front*(
    (.0064*ridge(pull*72)-.0041*ridge((pull-.016)*91))*ridge((x+.639)*3.31)
    +(.0041*ridge(pressure*52)-.0047*ridge((pressure+.019)*73))*ridge((x-.527)*4.27)
    +(.0053*ridge(seam*61)-.0048*ridge((seam+.012)*67))*ridge((x+.614)*3.17));
  const hem=fade(.824,.759,y);
  const edging=.0039*ridge((y-.771)*91)-.0029*ridge((y-.781)*143);
  const crimp=(.0038*Math.sin(13*a+17*y)+.0027*Math.sin(23*a-38*y))*hem;
  const drape = (fold + gather + radial + pulled + pinch + dart + edging + crimp)
    * (.55 + .45 * fade(.013,.09,b)) * belowZip;
  const drop = .014*waist* Math.sin(5*a + y*3) + .007*Math.cos(a*3)*belowZip
    + .011*fade(.83,.76,y)*Math.sin(5*a+.23);
  const pos = V(x*(rx + drape), y + drop, center + z*(rz + drape));
  const tape=x*.18+.123-(y-.957)*.751;
  const sling = (ridge(tape*18)+.82*ridge((tape-.007)*38))*fade(.88,1.,y)*fade(1.34,1.23,y);
  const pouch=fade(.038,-.032,pos.x)*fade(.752,.839,y)*fade(.965,.906,y);
  const yoke = .15*fade(1.30,1.316,y+.08*b)*front+.084*fade(1.21,1.23,y)*Math.max(0,z);
  const light = 1 + drape*15 + 15*dart + 19*edging - .114*hem
    - .32*ridge((y-1.18)*9)*b*b - yoke
    - .31*front*ridge((y-1.328)*25) - .19*ridge((y-.851)*90)
    - (.211*sling+.337*pouch)*front;
  return { pos, light };
}

function raincoat(m) {
  const rows=m.fine?91:29;
  m.grid(rows,m.fine?48:16,(s,t)=>{
    const { pos, light } = shellPoint(s,2*PI*t);
    // The lining folds inwards under the knit yoke. Keep the outer
    // layer inside the standing collar even on the coarse mesh.
    const tuck=fade(1.275,1.31,pos.y)*fade(.094,.044,Math.abs(pos.x))*fade(-.007,-.05,pos.z);
    pos.z+=.032*tuck;
    return paint(pos,shell,light);
  });
  // Front placket. Every stitch follows the same displaced surface as the
  // shell, so folds travel uninterrupted across the centre of the chest.
  function front(s, offset = 0, raised = 0) {
    const {pos} = shellPoint(s,PI*1.5 + offset/.18);
    pos.z -= raised;
    return pos;
  }
  const hem=Math.ceil(.019*rows);
  const peak=Math.ceil(.69*rows);
  const closure=peak/rows;
  // The binding and metal teeth share a strip. Otherwise the separate
  // strips cross at a tight fold, interrupting the line of the zip.
  m.grid(peak-hem,m.fine?6:2,(v,u)=>{
    const offset=.013*(u*2-1);
    const raised=.0046+.0035*ridge(offset*342)-.0012*Math.abs(u-.5);
    const p=front((hem+(peak-hem)*v)/rows,offset,raised);
    return paint(p,edge,.92+.16*ridge(offset*119),zipper);
  },false);
  if (m.fine) {
    for(const side of [-1,1]) {
      // Diagonal hand pockets, a contrasting taped seam at each shoulder.
      const pocket = [];
      for(let j=0;j<=16;j++) {
        const u = j/16;
        const {pos} = shellPoint(.25+.232*u,PI*1.5 + side*(1.08-.49*u));
        pocket.push([pos.x+side*.004,pos.y,pos.z-.003]);
      }
      m.cord(pocket,.0058,edge,cloth,V(0,0,1));
      m.cord(pocket.map(([x,y,z])=>[x,y,z-.0052]),.0014,thread);
      const shoulder = [];
      for(let j=0;j<=14;j++) {
        const {pos} = shellPoint(.644+.157*j/14,PI*1.5 + side*(.873-.613*j/14));
        shoulder.push([pos.x,pos.y,pos.z-.003+.005*fade(3,0,j)]);
      }
      m.cord(shoulder,.0022,thread);
    }
    const p=front(closure-.012,0,.015);
    m.slab([p.x,p.y,p.z-.004],.012,.023,.005,.003,0xb5aa8e,metal);
    m.slab([p.x,p.y-.003,p.z-.007],.006,.011,.001,.001,0x384047);
    m.cord([[p.x,p.y-.008,p.z-.008],[p.x-.002,p.y-.021,p.z-.012],
      [p.x-.003,p.y-.05,p.z-.013],[p.x+.002,p.y-.052,p.z-.013],
      [p.x+.003,p.y-.019,p.z-.011],[p.x+.002,p.y-.008,p.z-.008]],
      .00151,0x847560,cloth,V(0,0,1),6,2);
  }
  // The two halves of the open zip join a curved standing collar.
  const collar = (v,u) => {
    const a = PI*(.238+1.524*u);
    return V(Math.sin(a)*(.091+.016*v),1.301+.084*v, -(.088+.006*v)*Math.cos(a)+.006);
  };
  const flap = (side,v,u) => {
    const p=front(closure+.277*v,side*(.002+.065*v+.018*u),.014-.014*u);
    p.y-=.017*u*fade(.17,0,v);
    p.z+=.004*u*fade(.23,0,v);
    const height=Math.max(0,1-(1-v)*(1.54+1.9*u));
    const end=collar(height,(1-side)*.5+side*.041*u);
    return p.lerp(end,fade(.44+.157*u,.98-.16*u,v));
  };
  for (const side of [-1,1]) {
    const n=m.fine?14:10;
    m.grid(n,m.fine?5:3,(v,u) => paint(flap(side,v,u),0x243443,.83+.19*u),false,side<0);
    m.cord(Array.from({length:n+1},(_,i)=>flap(side,i/n,0).toArray()),.0021,0x63717b,metal);
  }
  m.grid(m.fine?5:3,m.fine?24:16,(v,u)=>paint(collar(v,u),shell,.64+.36*v),false);
  if(m.fine)m.cord(Array.from({length:25},(_,i)=>collar(1,i/24).toArray()),.00127,thread);
  // A knit roll-neck under the jacket. Curve the yoke down at the front
  // and tuck it inside the tape at each edge of the opening.
  function jersey(v,u) {
    const p=flap(-1,v,0).lerp(flap(1,v,0),u);
    const width=1-(2*u-1)**2;
    const ribs=fade(.5,.593,v);
    const fold=.0024*Math.sin(v*21+u*3)*(1-ribs)+.0025*Math.cos(38*v-3*u)*ribs;
    p.y-=.012*width*ridge((v-.64)*3.8);
    p.z+=.0016-width*(.006+.005*v+fold+.0032*ridge((v-.59)*31));
    const shade=.97+23*fold-.34*Math.abs(u-.5)-.21*ridge((v-.56)*28)-.24*ribs;
    return paint(p,v<.574?0xa7a796:0x7a8380,shade,knit);
  }
  m.grid(m.fine?29:12,m.fine?12:8,jersey,false);
  if(m.fine)m.cord(Array.from({length:17},(_,i)=>
    jersey(.58,i/16)[0].add(V(0,0,-.0015)).toArray()),.0016,0x494e50,cloth,V(0,1,0));
  m.grid(m.fine?7:5,m.fine?24:12,(s,t)=>{
    const a=t*PI*2;
    const rim=.002*Math.sin(s*13)+.0018*ridge((s-.87)*17);
    const p=V(Math.cos(a)*(.079+rim),1.341+.0438*s,.006+Math.sin(a)*(.076+rim));
    return paint(p,0x686f6b,.66+.14*Math.sin(s*12.5)-.17*ridge((s-.96)*18),knit);
  });
  // Folded back of the hood, tucked under the standing collar.
  m.grid(m.fine?14:6,m.fine?26:12,(s,t)=>{
    const u=t*2-1;
    const tip=1-u*u;
    const pleat=s+.076*u+.052*Math.cos(4*u);
    const gather=.014*Math.cos(pleat*17)+.007*Math.cos(pleat*29);
    const p=V(u*(.151-.038*s),1.325-.16*tip*(1-s)+.016*s,
      .022+tip*(.078+(.056+gather)*Math.sin(PI*(.023+.957*s))));
    return paint(p,shell,.85+gather*7-.16*ridge((s-.14)*14));
  },false,true);
}

// Narrow cross-body strap and compact olive sling slung at the left hip.
function sling(m) {
  const strap = [
    [-.132,.885,-.107],[-.111,.970,-.121],[-.064,1.049,-.128],
    [.011,1.135,-.14],[.077,1.231,-.127],[.123,1.295,-.099],
    [.133,1.331,-.062],[.139,1.346,-.013],[.135,1.332,.055],
    [.114,1.285,.093],[.042,1.17,.126],[-.03,1.053,.12],
    [-.146,.928,.093],[-.188,.894,.026],[-.194,.887,-.056],[-.172,.892,-.105]
  ];
  const clasp=.229;
  const path = (s,u) => {
    const [x,y,z] = profile(strap,s);
    const hip=fade(.706,.845,s);
    const shoulder=ridge((s-.468)*19);
    const twist=.0021*(1-u*u)*Math.tanh(41*z)+.0019*shoulder*u;
    const turn=.0066*ridge((s-clasp)*222)+.0022*ridge((s-clasp+.013)*104);
    return V(x+.015*u*(1-hip), y-.009*u*(1+hip-.68*shoulder), z+twist-turn);
  };
  // Densely sample where the webbing turns over the centre bar. Running
  // both bindings and the tape along this same curve avoids floating trim.
  const knots=Array.from({length:m.fine?43:20},(_,i)=>i/(m.fine?42:19));
  if(m.fine)for(let i=-4;i<=4;i++)knots.push(clasp+.00264*i);
  else knots.push(clasp-.007,clasp,clasp+.007);
  knots.sort((a,b)=>a-b);
  m.grid(knots.length-1,4,(t,v)=>{
    const s=knots[Math.round(t*(knots.length-1))],u=v*2-1;
    const buckle=ridge((Math.abs(s-clasp)-.0066)*442);
    const tone=.91+.14*Math.cos(s*13)-.42*buckle+.28*ridge((s-clasp)*251);
    return paint(path(s,u),Math.abs(u)>.95?0x0e171b:0x393f3e,tone);
  },false);
  {
    if(m.fine)for(const side of [-1,1]) {
      m.cord(knots.map(s=>path(s,side).toArray()),.00125,0x535952,cloth,V(1),5);
    }
    const p=path(clasp,0);
    const brass=(x,y,z=0)=>[p.x+.81*x+.58*y,p.y-.58*x+.81*y,p.z+.0028+z];
    const frame=[];
    const corners=m.fine?[[-.018,-.012],[.018,-.012],[.021,-.011],
      [.022,-.008],[.022,.008],[.021,.011]]:[[-.022,-.012],[.022,-.012]];
    for(const side of [-1,1])for(const [x,y] of corners){
      frame.push(brass(side*x,side*y));
    }
    frame.push(frame[0]);
    m.cord(frame,.00234,0x897e68,metal,V(0,0,1));
    if(m.fine)m.cord([brass(-.022,0),brass(0,0,.0041),brass(.022,0)],
      .0024,0x655f53,metal,V(0,0,1));
  }
  // Soft-sided pouch with a top zip following the curve of the gusset.
  const sections = [
    [.823,.000,.000],[.825,.071,.027],[.831,.091,.037],[.846,.105,.039],
    [.872,.105,.041],[.905,.103,.040],[.937,.100,.037],[.951,.098,.032],
    [.962,.086,.025],[.965,.069,.017],[.966,0,0]
  ];
  function padded(s,a){
    const [y,rx,rz]=profile(sections,s);
    const u=rounded(Math.cos(a),.54),v=rounded(Math.sin(a),.48);
    const puff=(.0027*ridge((s-.369+.097*u)*22)-.0031*ridge((s-.421+.083*u)*23)
      + .0017*Math.sin(8*a+6*s)+.002*ridge((s-.61+.047*u)*24))*fade(0,.011,rz);
    const bulge=u*rx;
    return V(-.096+bulge, y+.04*bulge, -.136-.22*bulge+1.123*bulge*bulge+(rz+puff)*v);
  }
  m.grid(m.fine?20:10,m.fine?24:12,(s,t)=>{
    const p=padded(s,t*PI*2);
    const strap=ridge((p.x+.102)*33)*fade(.918,.969,p.y);
    const light=.87+.116*s-.194*ridge((s-.743)*28)+.078*Math.sin(s*17+t*11)-.41*strap;
    return paint(p,0x454b47,light);
  });
  const edgePoint=(s,u)=>padded(s,1.5*PI+.956*u);
  const pinch=(s,u)=>{
    const a=s-.228-.113*u+.145*u*u;
    const b=s-.573+.143*u+.167*u*u;
    const c=s-.77+.063*u-.11*u*u;
    return (.0027*ridge(a*13)-.0019*ridge((a-.096)*14))*Math.max(0,u)
      -(.0032*ridge(b*12)-.0021*ridge((b-.091)*13))*Math.max(0,-u)
      +.0017*ridge(c*11)-.0021*ridge((c-.061)*12);
  };
  const front=(s,u)=>{
    const p=edgePoint(.23+.413*s,u);
    p.z-=.009*(1-.32*u*u)*(.8+.2*Math.cos(s*PI*5+.66*u))+pinch(s,u);
    return p;
  };
  m.grid(m.fine?18:4,m.fine?18:5,(s,t)=>{
    const u=t*2-1,p=front(s,u);
    const pull=.24*ridge((u-.517)*13)*ridge((s-.826)*7)+.19*ridge((u+.641)*14)*ridge((s-.877)*6);
    const light=.896+.12*s+58*pinch(s,u)-.31*ridge((s-.907)*19)-.19*u**4-pull;
    return paint(p,0x535953,light);
  },false);
  const seam=(s,f=front)=>Array.from({length:13},(_,i)=>f(s,i/6-1).toArray());
  m.cord(seam(.956),.0034,0x151815,cloth,V(0,1,0),5);
  if (m.fine) {
    for(const sign of [-1,1])m.cord(Array.from({length:9},(_,i)=>front(i/8,sign).toArray()),
      .0016,0x303735,cloth,V(1));
    m.cord(seam(.11),.0016,0x282e2a,cloth,V(0,1,0),5);
    m.cord(seam(.758,edgePoint),.0027,0x1a201d,cloth,V(0,1,0),5);
    const top=edgePoint(.758,-.55);
    m.slab([top.x,top.y+.001,top.z-.002],.014,.006,.006,.002,0x7d7b73,metal);
    m.cord([[top.x,top.y,top.z-.004],[top.x-.004,top.y-.006,top.z-.015],
      [top.x-.011,top.y-.024,top.z-.024]],.0027,0x212720,cloth,V(1),5,2);
    const p=front(.956,.46);
    m.slab([p.x,p.y,p.z-.003],.011,.006,.004,.002,0x92988e,metal);
    m.cord([[p.x,p.y,p.z-.004],[p.x+.003,p.y-.018,p.z-.007],
      [p.x+.008,p.y-.019,p.z-.007],[p.x+.006,p.y,p.z-.004]],
      .0015,0x91968a,metal,V(0,0,1));
  }
}

function sleeve(m,side) {
  // The upper segment is .287 m. The lower one ends at .534 m.
  const sections = [
    [-.051,.007],[-.044,.035],[-.033,.054],[-.010,.067],[.032,.074],
    [.079,.068],[.139,.064],[.182,.060],[.208,.062],[.23,.058],
    [.252,.056],[.271,.058],[.287,.060],[.301,.059],[.322,.057],[.346,.059],
    [.371,.056],[.395,.054],[.419,.054],[.438,.053],[.454,.055],
    [.463,.053],[.470,.046],[.487,.043],[.497,.043],[.501,.037],[.5,.026]
  ];
  function shellAt(s,t){
    const [distance,radius] = profile(sections,s);
    const a=2*PI*t, x=Math.cos(a), z=Math.sin(a);
    const elbow = ridge((distance-.265)*13);
    const wrist = ridge((distance-.469)*23);
    // A bent forearm pulls the outside of the sleeve taut. Two bias
    // folds run in from the sides and stack against the cinch.
    const u=x*side;
    const fold=distance-.414+.042*u-.016*z+.013*z*u;
    const pinch=distance-.387-.038*u+.023*z+.011*u*u;
    const cross=(.0061*ridge(fold*67)-.0043*ridge((fold-.014)*105))*(.66+.34*z)
      +(.0058*ridge(pinch*68)-.004*ridge((pinch+.014)*95))*(.63-.34*u);
    const pleat=(.0037*Math.sin(a*8+distance*53)+.0016*Math.cos(a*11-distance*43))
      *ridge((distance-.448)*31);
    const shoulder=.0032*ridge((distance-.086+.031*u)*15)*Math.sin(6*a-22*distance)
      -.0035*ridge((distance-.055+.027*u-.019*z)*104);
    const creases = Math.sin(138*distance+3*u+1.6*z) * (.0048*elbow-.004*wrist) +
      .0023*Math.sin(a*6+8*distance) + .0029*Math.sin(78*distance+4.7*x) +
      .004*ridge((distance-.154-.046*x-.028*z)*65)-.003*ridge((distance-.170-.05*x-.025*z)*75) +
      .0044*Math.sin(127*distance+1.2*x+1.6*z)*ridge((distance-.345)*18)+
      .0049*ridge((distance-.446+.014*z-.016*u)*68)-
      .0044*ridge((distance-.462+.016*z-.017*u)*81)+cross+pleat+shoulder;
    const strap=fade(.456,.475,distance);
    let r = radius+creases*(1-.94*strap);
    // Bound the gathered fabric where the raised sleeve sweeps past
    // the mirror during a reach.
    if(r>.0485)r+=fade(.386,.441,distance)*(.0485+.006*Math.tanh((r-.0485)/.006)-r);
    const p = V(x*r,-distance, z*r*1.08);
    const underarm = ridge((distance-.079)*8.5) * Math.max(0,-side*x);
    const shade=.99+creases*23+cross*13+pleat*16+shoulder*24-.51*underarm
      -.21*elbow*Math.max(0,-z)-.43*strap;
    return paint(p,shell,shade);
  }
  m.grid(m.fine?68:28,m.fine?26:11,shellAt,true,true);
  // Knit emerges from underneath the shell, curls around the rim and
  // disappears into the wrist. Shade its lining to avoid a flat end cap.
  const cuff=[
    [.493,.033,.37],[.502,.037,.52],[.511,.036,.76],[.518,.035,.79],
    [.526,.034,.88],[.531,.0345,1.03],[.534,.033,.98],[.535,.030,.71],
    [.534,.027,.39],[.527,.023,.21],[.521,.016,.18]
  ];
  m.grid(m.fine?14:7,m.fine?32:12,(s,t)=>{
    const [d,width,shade]=profile(cuff,s);
    const a=t*2*PI, x=Math.cos(a), z=Math.sin(a);
    const wave=.0011*Math.sin(3*a+1.73*side)+.00063*Math.sin(6*a-2.5*s);
    const pucker=.00078*Math.cos(5*a+1.3*s)+.00041*Math.sin(9*a+3*s);
    const r=width+pucker;
    const p=V(x*r,-d+wave*.84,z*r*1.066);
    return paint(p,0x334357,shade+41*pucker,knit);
  },true,true);
  // End of the tab laps back over the band. Store distances from the
  // two stitched edges in mm so the thread can fade at shallow angles.
  m.grid(m.fine?9:4,m.fine?36:14,(s,t)=>{
    const around=(1-t)*(2*PI+.601);
    const a=.75-around+(side>0?0:PI),x=Math.cos(a),z=Math.sin(a);
    const flap=fade(1.2,.55,around), edge=fade(.14,0,around);
    const lip=ridge(s*13)+ridge((1-s)*13);
    const seam=.00104*Math.cos(a*4+.9*s)+.00059*Math.sin(3*a-1.3*s);
    const r=.0485+.0027*flap-.00154*lip+.00092*edge+seam-.0026*s**4;
    const d=.472+.027*s+edge*.0032*(1-2*s)+.002*x+.0014*z;
    const tone=.78+.184*flap-.16*lip+.132*edge+47*seam;
    return [V(x*r,-d,z*r*1.076),around*48.5,s*27,tone,tab];
  },false,true);
}

function trousers(m,side) {
  const sections = [
    [-.051,.039],[-.024,.071],[0,.075],[.084,.086],[.156,.085],[.216,.083],
    [.326,.079],[.386,.071],[.419,.069],[.474,.077],[.526,.073],
    [.592,.069],[.659,.065],[.696,.065],[.738,.071],[.75,.064],[.766,.065],[.768,.023]
  ];
  m.grid(m.fine?36:17,m.fine?18:9,(s,t)=>{
    const [distance,radius] = profile(sections,s);
    const a=2*PI*t, x=Math.cos(a), z=Math.sin(a);
    const ankle = ridge((distance-.71)*15), knee = ridge((distance-.41)*15);
    const outer=x*side;
    const rise=distance-.149+.037*outer-.024*z;
    const thigh=distance-.228-.049*outer+.016*z;
    const lap=Math.max(0,-z)*(.0041*ridge(rise*67)-.0036*ridge((rise-.013)*75)
      +.005*ridge(thigh*54)-.0045*ridge((thigh+.021)*61));
    const fold = .005*Math.sin(a*3 + distance*4)+lap
      + (.007*knee + .01*ankle)*Math.sin(116*distance + 2*x + 1.3*z);
    const r=radius+fold;
    const p = V(r*x,-distance,r*1.19*z);
    const inner = Math.max(0,-x*side)*(1-fade(.17,.53,distance));
    const tucked=fade(.21,.079,distance);
    return paint(p,trouser,.874+14*fold+19*lap-.36*inner-.34*tucked);
  },true,true);
}

// A loose gusset below the coat hem closes the space between the two
// thighs. The darker cloth underneath remains attached to the pelvis.
function rise(m) {
  const shape=[[.682,0,0],[.689,.035,.047],[.697,.071,.068],
    [.719,.116,.082],[.748,.137,.094],[.789,.151,.106],
    [.832,.157,.114],[.88,.143,.098],[.916,.04,.043]];
  m.grid(9,m.fine?18:10,(s,t)=>{
    const [y,rx,rz]=profile(shape,s),a=2*PI*t;
    const x=rx*Math.cos(a),z=rz*Math.sin(a);
    const seam=ridge(x*136)*Math.max(0,-Math.sin(a));
    const point=V(x,y+.002*seam,z+.0016*seam);
    const light=.51+.11*s-.14*seam-.17*fade(.034,.097,Math.abs(x));
    return paint(point,trouser,light);
  });
}

function shoe(m) {
  const profileRows = [
    [-.082,.042,.102,-.050],[-.079,.055,.125,-.052],[-.071,.057,.133,-.056],
    [-.052,.057,.135,-.061],[-.049,.055,.133,-.06],[-.024,.054,.122,-.053],
    [-.01,.051,.096,-.037],[.008,.048,.078,-.018],[.029,.046,.059,-.003],
    [.052,.044,.056,0],[.060,.036,.041,0]
  ];
  m.grid(m.fine?16:10,m.fine?16:9,(s,t)=>{
    const [y,rx,rz,z0] = profile(profileRows,s);
    const a=2*PI*t;
    const toe = Math.max(0,-Math.sin(a));
    const p = V(rx*rounded(Math.cos(a),.76),y+.013*toe**5,z0+rz*rounded(Math.sin(a),.78));
    return paint(p,y<-.071?welt:y<-.049?0x9d9689:0x2b2a26,.72+.26*toe);
  });
  if (m.fine) for(let i=0;i<4;i++) {
    const y = .023-.009*i, z=-.072-.015*i;
    m.cord([[-.032,y-.008,z],[0,y,z-.007],[.032,y-.008,z]],.0023,0x635d55,cloth,V(0,1,0));
  }
}

export function wardrobe(m) {
  m.bind(J.coat,()=>{
    raincoat(m);
    m.oval([0,1.375,.001],[.058,.084,.054],flesh,skin,7,14,.45);
  });
  m.bind(J.sling,()=>sling(m));
  m.bind(J.hips,()=>rise(m));
  for(const side of [-1,1]) {
    const arm = side>0 ? J.rightArm : J.leftArm;
    const leg = side>0 ? J.rightLeg : J.leftLeg;
    m.bind(arm,()=>sleeve(m,side),.287,.092,side>0 ? J.rightElbow : J.leftElbow);
    m.bind(leg,()=>trousers(m,side),.386,.069);
    m.bind(leg+2,()=>shoe(m));
  }
}
