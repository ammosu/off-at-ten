// Cross-check the first turn against shared wall, marble and door landmarks.
// All observations here are manual pixel measurements on the supplied
// 720 x 1280 stills. No reference imagery is loaded or needed at runtime.
import { fit, losses } from './survey.mjs';
import { keys } from '../src/path.js';
import { D } from '../src/dimensions.js';

const priors={
  wall:[-4.25,.06], back:[2.75,.06], stile:[1.56,.05], centralW:[.22,.018],
  railTop:[1.837,.009], railBottom:[.098,.013],
  leftGap:[.245,.025],rightGap:[1.119,.044],
  noticeZ:[2.065,.05], noticeY:[1.263,.05], paperW:[.363,.018], paperH:[.708,.035],
  exitZ:[.348,.033], reader:[.808,.041], leverY:[1.01,.023],
  handleX:[-2.22,.13], handleY:[.91,.05], handleW:[.10,.015], handleH:[.36,.04],
  width:[1,.044], small:[.193,.024], centre:[.377,.036],
  x:[-2.48,.057], z:[.505,.034], step:[.655,.064],
  trim:[.073,.012], margin:[.185,.031]
};
const points=[
  {
    mainLeft:[398,130,399,683],mainRight:[661,128,626,684],
    top:[398,130,661,128], bottom:[398,683,626,684],
    topLeft:[464,216], bottomRight:[574,455], lever:[656,421],
    bar:[162,595,176,731], bar2:[29,607,49,740],
    barTop:[139,555], barBottom:[148,783], pull:[98,469],
    sideTrim:[370,752,316,1103,278,1279],
    joint1:[368,900,720,904], joint2:[317,1107,720,1115],
    jointZ:[518,752,537,902,589,1278]
  },
  {
    mainRight:[215,117,243,691],outerStile:[298,121,316,687],
    top:[1,111,382,122], bottom:[0,699,388,672],
    topLeft:[13,205],bottomRight:[163,457],lever:[246,418],
    side:[451,67,432,701],reader:[502,256], exit:[667,72], corner:[690,696],
    joint1:[0,953,422,883,720,845],joint2:[0,1197,442,1095,720,1044],
    upperLeft:[441,1095], upperInner:[531,1079], upperLow:[580,1169],
    largeLeft:[667,1206]
  },
  {
    exit:[29,69],corner:[151,705],passage:[352,817],topJoint:[349,289],lowJoint:[351,578],
    reveal:[547,907],rim:[350,836,548,920,720,1030],
    frontLeft:[350,989], frontInner:[422,1038],frontLow:[362,1076],frontSide:[282,1026],
    largeLeft:[176,1256], largeFront:[354,1144], largeRight:[524,1278],
    upperInner:[27,1175],upperLow:[85,1247], farEdge:[702,1277]
  },
  {
    seam:[344,23,348,955],lock:[305,24],leftJamb:[58,0,126,956],
    rightJamb:[548,0,499,1074],foot:[350,967], course:[529,734,717,773],
    upperCourse:[538,325,720,332],farLeft:[347,1244],farCorner:[452,1279],
    kerf:[546,1103,451,1277]
  }
];

const seed=keys.slice(0,points.length);
const camera=(v,i)=>seed[i].map((_,j)=>v[i+'-'+j]);
for(let i=0;i<points.length;i++) {
  const sigma=i===3?[.025,.023,.021,.56,.56,.54]:[.113,.057,.12,2.4,1.9,1.2];
  for(let j=0;j<6;j++)priors[i+'-'+j]=[seed[i][j],sigma[j]];
}

function landmarks(v) {
  const {wall:l,back:b,stile,centralW,railTop,railBottom,leftGap,rightGap,noticeZ,noticeY,paperW,paperH,
    exitZ,reader,leverY,handleX,handleY,handleW,handleH,x,z,width:w,small:s,centre,step,trim,margin}=v;
  const vert=(x,z)=>[x,.1,z,x,1.9,z];
  const len=(x)=>[x,0,2.52,x,0,.5];
  const depth=z=>[-4,0,z,-1.5,0,z];
  const edge=h=>[l+.04,h,stile,l+.04,h,b-.15];
  const p=D.stairX, j=.5*D.doorW+D.jamb, d=D.spacing;
  const q=(w-centre)/2;
  return {
    mainLeft:vert(l+.04,b-leftGap),mainRight:vert(l+.04,stile+.5*centralW),
    outerStile:vert(l+.04,stile-.5*centralW),side:vert(l+.04,b-leftGap-rightGap-.35),
    top:edge(railTop),bottom:edge(railBottom),
    topLeft:[l,noticeY+paperH/2,noticeZ+paperW/2],
    bottomRight:[l,noticeY-paperH/2,noticeZ-paperW/2],
    lever:[l+.109,leverY,stile+.047],
    bar:vert(handleX,b-handleW),bar2:vert(handleX,b+handleW),
    barTop:[handleX,handleY+handleH/2,b-handleW+.035],
    barBottom:[handleX,handleY-handleH/2,b-handleW+.035],
    pull:[handleX,handleY+.312,b-.007],
    sideTrim:depth(b-margin),joint1:len(x-step),joint2:len(x),jointZ:depth(z+1.5*w),
    reader:[l+.019,1.47,reader],exit:[l+.114,1.978,exitZ],corner:[l,0,0],
    passage:[p,0,.013],topJoint:[p,1.44,0],lowJoint:[p,.72,0],reveal:[-d-j,0,0],
    rim:depth(trim),kerf:len(x+w),
    frontLeft:[x,0,z],frontInner:[x+s,0,z],frontSide:[x,0,z+s],frontLow:[x+s,0,z+s],
    upperLeft:[x,0,z+w],upperInner:[x,0,z+w-s],upperLow:[x+s,0,z+w-s],
    largeLeft:[x+q,0,z+w-q],largeFront:[x+q,0,z+q],largeRight:[x+w-q,0,z+q],
    farLeft:[x+w-s,0,z],farCorner:[x+w,0,z],farEdge:len(x+w-s),
    leftJamb:vert(-d-j,0),rightJamb:vert(-d+j,0),foot:[-d,0,-.269],seam:vert(-d,-.269),
    lock:[-d-.076,2.01,-.269],course:[-1.55,.72,0,-.5,.72,0],upperCourse:[-1.55,1.44,0,-.5,1.44,0]
  };
}

function residual(v, show=false) {
  const shape=landmarks(v),err=[];
  for(let i=0;i<points.length;i++){
    const cam=camera(v,i),stats={};
    for(const [name,xy] of Object.entries(points[i])) {
      const deviation=losses({[name]:xy.map(e=>e*.5)},shape,cam,64,.5);
      const accuracy=name==='foot'||name==='farCorner'?14:name.startsWith('bar')?10:6.5;
      err.push(...deviation.map(d=>d/accuracy));
      if(deviation.some(d=>Math.abs(d)>8))stats[name]=deviation.map(d=>Math.round(d));
    }
    if(show) console.log(i*.5,cam.map(n=>+n.toFixed(4)),stats);
    if(i===0||i===points.length-1)continue;
    const before=camera(v,i-1),after=camera(v,i+1);
    for(let j=0;j<6;j++)err.push((before[j]+after[j]-2*cam[j])/[.12,.06,.15,12,4,2.8][j]);
  }
  return err;
}

const {values,score}=fit(residual,priors,40);
const result=Object.fromEntries(Object.keys(values).filter(k=>!k.includes('-')).map(k=>[k,+values[k].toFixed(4)]));
console.log('Estimated placement (metres)',result);
console.log('Shared fit',score.toFixed(2),'| seconds, pose and residuals over 8 pixels');
residual(values,true);
