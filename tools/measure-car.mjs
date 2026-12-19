// Recover the bottom edge of the silver from five views of the control
// panel and its reflected image, and relate the handrail to it on entry.
// All observations in half-size (360 by 640) image coordinates.
import { D, COP } from '../src/dimensions.js';
import { keys, fieldAt } from '../src/path.js';
import { fit, losses } from './survey.mjs';

const observations={
  48:{outer:[42,0,66,636],outerFoot:[76,610],trim:[202,188],rug:[197,355],rail:[195,210],right:[226,496],foot:[278,509]},
  49:{trim:[201,175],rail:[192,202],rug:[190,362],top:[46,201,179,201],rear:[55,379,189,362],lintel:[42,0,55,640],reveal:[337,0,276,556],right:[255,540],floor:[57,582,249,531],fleck:[89,460]},
  50:{trim:[225,182],rail:[212,215],rug:[206,397],top:[0,210,205,215],rear:[0,413,205,396],reveal:[360,82,285,634],fleck:[69,530]},
  51:{trim:[304,191],rail:[291,232],rug:[270,447],top:[0,218,289,232],rear:[0,453,242,449],side:[340,0,269,443],fleck:[83,635]},
  52:{railL:[6,284],top:[12,284,350,313],back:[0,231,356,259],rear:[0,559,359,595],mirrorK:[128,179],mirrorK2:[76,178]},
  53:{trimL:[196,295],corner:[214,0,191,336],railL:[205,367],back:[192,294,359,330],top:[210,368,359,411],trimSide:[1,354,191,296]},
  54:{trimSide:[0,566,357,545],far:[216,249,354,252],farther:[207,211,350,214],lens:[88,144]},
  55:{post:[93,0,83,445],footM:[82,459],trimSide:[86,459,360,626],rclose:[180,35],ropen:[220,51],rk12:[181,120],rk1:[207,366],rb2:[197,421]},
  56:{k11:[158,47],k10:[156,148],k9:[154,250],k8:[154,343],k7:[154,428],k6:[153,505],k4:[37,145],k3:[37,255],k2:[36,357],k1:[37,454],b1:[37,546],post:[336,0,288,512],footM:[288,515],trimSide:[288,515,357,564]},
  69:{jamb:[191,0,186,640],post:[354,0,333,470],service:[281,36],speaker:[279,161],open:[261,288],close:[289,288],k5:[260,347],k1:[258,434],b2:[257,478],footM:[333,471],trimSide:[331,470,359,498]},
  70:{jamb:[127,0,135,640],post:[286,0,277,487],service:[216,72],speaker:[219,191],open:[205,313],close:[233,313],k12:[233,350],k1:[206,460],b2:[206,503],footM:[277,494],trimSide:[285,503,359,577],rk1:[353,450]},
  71:{jamb:[102,0,119,640],post:[258,0,263,509],service:[191,88],speaker:[196,205],open:[185,327],close:[214,326],k12:[214,362],k5:[187,385],k1:[188,474],b2:[189,518],ropen:[313,323],rk1:[338,459],footM:[263,510],trimSide:[269,515,359,605]},
  72:{jamb:[97,0,116,640],post:[250,0,258,502],service:[186,102],speaker:[189,219],open:[181,340],close:[209,338],k12:[210,374],k1:[185,487],b2:[186,533],ropen:[307,334],rk1:[335,470],footM:[258,521],trimSide:[258,521,359,617]},
  73:{jamb:[137,0,162,640],head:[0,48,137,55],post:[288,0,302,550],service:[226,135],speaker:[232,247],open:[223,368],close:[252,366],k12:[252,403],k1:[230,519],b2:[232,565],ropen:[353,362],footM:[302,555],trimSide:[307,560,359,607]},
  // Four corners of the tinted window. A chip at the polished closing
  // edge stays trackable well after the display has left the picture.
  74:{tr:[160,24],br:[161,68],jamb:[287,81,318,639],chip:[82,301],seam:[75,106,93,640],head:[0,92,287,81]},
  75:{tl:[146,69],tr:[337,35],bl:[149,111],br:[338,81],other:[37,49,42,636],chip:[254,323],seam:[247,128,270,640],head:[41,144,359,96]},
  76:{tl:[229,66],bl:[231,108],other:[121,27,122,628],chip:[340,325],seam:[334,113,355,640],head:[125,146,358,101],permit:[55,211],paper:[57,336]},
  77:{tl:[239,59],bl:[241,102],other:[131,70,127,627],chip:[350,321],seam:[344,112,358,595],head:[136,140,359,97],permit:[64,207],paper:[65,330]},
  78:{tl:[153,53],tr:[348,23],bl:[155,95],br:[348,70],other:[44,32,30,639],chip:[254,314],seam:[253,110,258,640],head:[49,126,359,86]},
  79:{tl:[84,62],tr:[271,49],bl:[85,104],br:[271,93],chip:[179,322],seam:[182,123,176,640],head:[0,125,359,105]},
  80:{bl:[47,31],br:[242,22],chip:[147,265],seam:[149,65,142,640],head:[0,54,359,40]},
  81:{chip:[64,139],seam:[62,0,71,640],jamb:[305,0,283,639],k1:[369,428]},
  82:{chip:[17,85],seam:[13,1,38,640],jamb:[264,0,240,640],open:[336,215],k5:[332,283],k1:[325,380],b2:[322,427]},
  83:{chip:[25,58],seam:[22,0,53,640],jamb:[275,0,249,640],open:[350,190],k5:[345,259],k1:[338,357],b2:[335,403]},
  84:{chip:[81,4],seam:[81,0,107,640],jamb:[338,0,296,639]}
};

function shape(f,pose,v) {
  const {carW,doorW,front,rear}=D, w=carW*.5;
  const {mirror,rail}=v;
  const opening=f===48?.255:f===49?.385:.438;
  const vert=(x,z)=>[x,0,z,x,2,z];
  const cross=(y,z)=>[-.5,y,z,.5,y,z];
  const strip=x=>[x,mirror,front,x,mirror,rear];
  const railAt=(sign)=>[sign*(w-.061),rail,rear+.068];
  const overhead=2*rear-D.copZ;
  const led=(i,j)=>[i*v.width/2,v.centre+j*v.height/2,front-.002];
  const g={
    tl:led(1,1),tr:led(-1,1),bl:led(1,-1),br:led(-1,-1),
    chip:[0,v.chip,D.carDoorZ-.016],seam:vert(0,D.carDoorZ-.016),other:vert(doorW*.5,front),
    permit:[D.badgeX+.005,1.955,front-.0078], paper:[D.badgeX-.008,1.674,front-.008],
    outer:vert(-doorW*.5-D.jamb,0),outerFoot:[-.463,0,0],trim:[w,mirror,rear],trimL:[-w,mirror,rear],
    rail:railAt(1),railL:railAt(-1),top:cross(rail,rear+.068),
    side:vert(w,rear),corner:vert(-w,rear),rug:[w,.031,rear],
    back:cross(mirror,rear),rear:cross(.033,rear),
    lintel:vert(-opening,-.284),reveal:vert(opening,-.425),right:[opening,0,-.432],
    foot:[doorW/2,0,-.266],floor:cross(.0,-.474),fleck:[v.fx,0,v.fz],
    mirrorK:[D.copX,1.28,overhead],mirrorK2:[-carW-D.copX,1.28,overhead],
    trimSide:strip(-w+.006),far:strip(-3*w),farther:strip(-5*w),
    lens:[-carW-pose[0],pose[1],pose[2]],footM:[-w+.004,mirror,front-.004],
    post:vert(-w+.004,front-.004),jamb:vert(-doorW*.5,front),head:cross(D.doorH,front),
    service:[COP.x,1.918,front-.0022],speaker:[COP.x,1.677,front-.017],
    open:[COP.x+COP.dx,D.controlY,D.copZ], close:[COP.x-COP.dx,D.controlY,D.copZ]
  };
  for(let j=-2;j<=12;j++)if(j!==0)g[(j>0?'k':'b')+Math.abs(j)]=[
    COP.x+(j>5?-COP.dx:COP.dx), D.oneY+D.copStep*(j<0?j:j>5?j-7:j-1), D.copZ
  ];
  for(const key of ['open','close','k1','k12','b2']){
    const [x,y,z]=g[key];
    g['r'+key]=[-carW-x,y,z];
  }
  return g;
}
const prior={mirror:[1.05,.085],rail:[.91,.079],fx:[-.064,.028],fz:[-1.005,.051]};
Object.assign(prior,{centre:[D.ledY,.008],width:[D.ledW,.011],height:[D.ledH,.012],chip:[D.scoreY,.014]});
const frames=Object.keys(observations).map(Number);
for(const f of frames) {
  const dev=f>=74?[.039,.032,.047,2.2,2.4,.84]:f===48?[.025,.029,.039,2,1.5,2]:[.083,.094,.145,6,5,2.6];
  keys[f-1].forEach((a,j)=>prior[f+'-'+j]=[a,dev[j]]);
}
function residual(v,report=false){
  const err=[];
  for(const f of frames) {
    const pose=keys[f-1].map((a,j)=>v[f+'-'+j]);
    const shapeAt=shape(f,pose,v), signs=observations[f];
    const outliers=[];
    for(const [key,xy] of Object.entries(signs)){
      const delta=losses({[key]:xy},shapeAt,pose,fieldAt((f-1)*.5),1);
      if(delta.some(d=>Math.abs(d)>7))outliers.push(key+' '+delta.map(Math.round));
      const dev=key==='chip'?1.85:key==='lens'?16:f===55?8:f===56?6:key==='foot'?1.8:f<=54?3.5:3.1;
      err.push(...delta.map(d=>d/dev));
    }
    if(report)console.log(f,JSON.stringify(pose.map(k=>+k.toFixed(4))),outliers.join('  '));
  }
  return err;
}
if(process.argv.includes('--fixed')){
  for(const k of ['centre','width','height','chip'])prior[k][1]=0;
  prior.mirror=[D.mirror,0]; prior.rail=[D.rail,0];
}
const {values:v,score}=fit(residual,prior,32);
console.log('mirror',v.mirror,'rail',v.rail,'fleck',v.fx,v.fz,'score',score);
console.log('window',v.centre,v.width,v.height,'chip',v.chip);
residual(v,true);
