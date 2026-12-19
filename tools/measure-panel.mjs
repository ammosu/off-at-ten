// Control edges seen at oblique angles. Measurements are made at 360×640.
// Use the same key pitch for the real and virtual images in the side glass.
import { D, COP, floors } from '../src/dimensions.js';
import { keys, fieldAt } from '../src/path.js';
import { lockY, buttonTravel } from '../src/car/layout.js';
import { replayLift } from '../src/lift.js';
import { fit, losses } from './survey.mjs';

const shots={
  55:{post:[88,0,84,450],trim:[85,460,356,615],back:[83,459],rClose:[182,40],rOpen:[222,52],r12:[184,127],r11:[179,176],r10:[178,223],r9:[176,265],r8:[174,312],r6:[170,387],r2:[207,342],r1:[205,369],rb2:[207,417],rJamb:[307,0,255,565]},
  56:{post:[335,0,288,512],trim:[288,515,357,564],back:[288,515],bevel:[264,0,236,496],
    11:[158,41],10:[156,147],9:[154,250],8:[154,343],7:[154,428],6:[153,505],
    4:[37,145],3:[37,255],2:[36,357],1:[37,454],b1:[37,546],
    '10t':[127,102,186,109],'10b':[127,182,187,184],'8t':[127,311,180,304],
    '7b':[127,461,177,449],'7r':[183,402,180,442],'4b':[3,180,71,183],'2t':[3,326,69,317]},
  57:{9:[296,49],8:[287,276],7:[284,457],6:[281,617],2:[23,297],1:[39,507],
    '9b':[242,139,358,142],'8t':[232,205,343,199],'8b':[235,354,338,335],'8l':[224,230,224,331],
    '7t':[237,418,331,395],'7b':[238,532,333,501],'6t':[238,583,321,550],
    '3b':[0,137,97,135],'3r':[109,0,112,110],'2r':[122,234,127,355],'2t':[0,221,101,212],
    '2b':[0,396,97,375],'1t':[0,458,108,433],'1r':[128,450,133,541],'1b':[49,588,112,569]},
  58:{2:[107,248],1:[107,510],
    '3b':[5,39,208,61],'3r':[234,0,231,51],'2t':[0,128,204,144],'2r':[227,167,220,312],
    '2b':[0,353,201,340],'1t':[14,442,192,416],'1r':[212,442,202,553],
    '1b':[116,586,191,567],'8l':[343,180,327,312],'7l':[307,426,292,527]},
  59:{12:[74,215],11:[81,378],10:[92,539],bevel:[276,0,254,640],
    '12t':[6,153,140,151],'12b':[0,287,132,267],'12r':[146,164,147,256],
    '11t':[13,343,128,323],'11b':[18,452,135,430],'10t':[33,496,132,475],'10r':[148,484,146,554]},
  60:{lock:[4,16,196,191],Close:[27,547],tape:[8,395,167,385,291,384],fold:[326,372],
    bevel:[294,0,291,286],Closet:[3,473,95,459],Closer:[115,481,123,603],Closeb:[37,634,112,618]},
  61:{tape:[1,286,110,289,284,303],fold:[317,299],Close:[-14,469],
    bevel:[285,0,269,264],Closet:[4,369,59,371],Closer:[74,389,82,536],Closeb:[18,560,69,549]},
  62:{tape:[0,105,141,116,270,147],bevel:[344,30,292,640],Close:[175,223],Open:[0,218],12:[166,436],11:[157,551],5:[6,566],
    Closet:[126,167,220,175],Closeb:[125,275,216,278],
    '12t':[122,401,208,394],'12b':[122,485,202,477],'11t':[121,524,195,515],'11b':[120,601,195,588]},
  63:{jamb:[38,0,48,640],plate:[147,0,133,640],tape:[147,139,351,154],
    lockA:[278,39,50,63],Open:[271,204],Close:[358,206],12:[344,321],5:[258,388],11:[333,384],
    3:[248,514],9:[324,504],1:[242,620],7:[312,617],Opent:[245,176,292,178],'1t':[222,607,258,601]},
  64:{jamb:[294,0,252,640],plate:[360,0,311,640],tapeL:[349,137],toe:[312,549],leaf:[-8,531,-1,639]},
};

const {front,mirror,carW}=D;
const {x,dx,capZ:z,dy,firstY,openY}=COP;
const vertical=(a,b)=>[a,.6,b,a,1.8,b];
const horizontal=(a,b)=>[x-.1,a,b,x+.1,a,b];
function panel(frame) {
  const sx=-carW*.5+.004, mounting=front-.013;
  const lift=replayLift((frame-1)*.5);
  const surfaces={
    leaf:vertical(-D.travel*lift.door-lift.edge,D.carDoorZ-.016),
    jamb:vertical(-D.doorW/2,front), post:vertical(sx,front-.004),rJamb:vertical(-carW+D.doorW/2,front),
    back:[sx,mirror,front-.004],trim:[sx,mirror,front,sx,mirror,D.rear],
    plate:vertical(x+.11,front),bevel:vertical(x-.087,mounting),
    tape:horizontal(openY+.035,mounting),fold:[x-.1085,openY+.035,front-.002],
    tapeL:[x+.1085,openY+.035,front-.002],toe:[x+.1085,firstY-.145,front-.002],
    lock:[x-.031,lockY,front-.0165,.0352,.0352],lockA:[x+.031,lockY,front-.0165,.0352,.0352]
  };
  function key(label,h,y) {
    const u=x+h*dx;
    const pressed=(frame===58&&label===1)||(frame===61&&label==='Close');
    const w=z+(pressed?buttonTravel:0);
    const rx=.405*COP.keyW,ry=.405*COP.keyH;
    surfaces[label]=[u,y,w];
    surfaces['r'+label]=[-carW-u,y,w];
    surfaces[label+'t']=horizontal(y+ry,w);
    surfaces[label+'b']=horizontal(y-ry,w);
    surfaces[label+'l']=vertical(u+rx,w);
    surfaces[label+'r']=vertical(u-rx,w);
  }
  for(const f of floors)key(f>0?f:'b'+(-f),f>5?-1:1,firstY+dy*(f<0?f:f>5?f-7:f-1));
  key('Close',-1,openY); key('Open',1,openY);
  return surfaces;
}

for(const [number,survey] of Object.entries(shots)){
  const n=Number(number);
  const a=keys[n-1];
  const deviation=n===55||n>62?[.076,.046,.057,9,7,3]:[.033,.029,.018,12,9,4];
  const prior=Object.fromEntries(a.map((t,i)=>['p'+i,[t,deviation[i]]]));
  const fixed=process.argv.includes('--fixed');
  prior.fov=[fieldAt((n-1)/2),fixed?0:2.52];
  const geom=panel(n);
  function residual(v,report=false) {
    const values=Object.values(v);
    let err=[],bad=[];
    for(const [id,data] of Object.entries(survey)){
      const pixels=losses({[id]:data},geom,values,v.fov,1);
      if(report && pixels.some(k=>Math.abs(k)>8))bad.push(id+' '+pixels.map(Math.round));
      const sigma=id==='leaf'?1.7:id.startsWith('tape')||id==='fold'||id==='toe'?10:id==='lock'?12:n===55||n===58?6:4;
      err.push(...pixels.map(k=>k/sigma));
      // Include the convergence at the bottom of the frame, independent
      // of where along the edge the line is placed by a particular bevel.
      if(geom[id].length===6 && pixels.length===2 && /^[0-9]|^(Close|Open)/.test(id)){
        const len=Math.hypot(data[2]-data[0],data[3]-data[1]);
        err.push((pixels[1]-pixels[0])/len/.022);
      }
    }
    if(report)console.log(n,JSON.stringify(values.map(v=>+v.toFixed(5))),bad.join(' '));
    return err;
  }
  const {values}=fit(residual,prior,42);
  residual(values,true);
}
