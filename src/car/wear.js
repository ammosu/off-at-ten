import * as THREE from 'three';
import { paint } from './assembly.js';
import { randomStream } from './finishes.js';

// Scars on the flexible sheet sit just above the legends. The red channel
// stores the cloudy, stretched plastic around a dent, green the broken arcs
// left by fingernails and blue the individual chips that glitter at a glancing
// angle. Four rows of keys share one mipmapped sheet.
let atlas;
export function pressureMarks() {
  if(atlas)return atlas;
  const centres=[
    [-11,18,33,.23],[6,9,39,.31], // basements
    [-3,11,47,.58],[21,-54,34,.34],[5,0,42,.58],[2,13,53,.89],
    [13,-17,41,.55],[2,3,49,.28],[-8,-18,53,.39],[-6,-6,39,.36],
    [-2,3,44,.92],[12,14,53,1.08],[18,18,61,1.17],[-7,-3,48,.53],
    [12,12,52,.78],[1,13,60,1.18] // door controls
  ];
  atlas=paint(1024,1024,(c,w,h)=>{
    c.fillStyle='#000'; c.fillRect(0,0,w,h);
    c.globalCompositeOperation='lighter'; c.lineCap='round';
    centres.forEach(([cx,cy,r,weight],index)=>{
      c.save();
      c.translate((index%4+.5)*256,(Math.floor(index/4)+.5)*256);
      c.beginPath(); c.rect(-126,-126,252,252); c.clip();
      const pick=randomStream(0x42ab3451^(index*4587));
      const circle=Math.PI*2;
      const spread=()=>pick()+pick()-1;
      function spot(x,y,w,h,a,pressure) {
        c.save(); c.translate(x,y); c.rotate(a); c.scale(w,h);
        const g=c.createRadialGradient(0,0,0,0,0,1);
        g.addColorStop(0,'rgba(255,0,0,'+pressure+')');
        g.addColorStop(1,'rgba(255,0,0,0)');
        c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
      }
      function chip(x,y,w,a,strength) {
        c.beginPath(); c.ellipse(x,y,w,.19*w+.53,a,0,circle);
        c.fillStyle='rgba(0,0,255,'+strength+')'; c.fill();
      }
      function cut(x,y,w,h,bow,width,strength) {
        c.strokeStyle='rgba(0,255,0,'+strength+')';
        c.lineWidth=width;
        c.beginPath(); c.moveTo(x,y);
        c.quadraticCurveTo(x+.5*w-h*bow,y+.5*h+w*bow,x+w,y+h); c.stroke();
      }
      // Broken crescents. Sections sharing a centre are rubbed into a
      // broad cloudy patch, then broken into finer and finer curled ends.
      for(let j=0;j<10*weight;j++) {
        const a=pick()*circle, X=Math.cos(a),Y=Math.sin(a);
        const reach=r*(.25+.96*pick());
        const x=cx+X*reach+18*spread(),y=cy+Y*reach+17*spread();
        spot(x,y,18+13*pick(),7+12*pick(),a+1.57,.055+.107*pick());
        for(let n=0;n<8;n++) {
          const u=x+18*spread(),v=y+16*spread(), length=3+24*pick()**2;
          const dir=a+1.57+.84*spread();
          const dx=length*Math.cos(dir),dy=length*Math.sin(dir);
          cut(u,v,dx,dy,.39*spread(),.66+1.59*pick(),.18+.56*pick());
          if(pick()<.28)chip(u+dx,v+dy,.63+2.31*pick(),dir,.17+.6*pick());
        }
      }
      // Drag across the key, sometimes jumping across the polished rim.
      for(let n=0;n<56*weight;n++) {
        const u=cx+92*spread(),v=cy+87*spread();
        const a=pick()*circle,len=8+45*pick()**2;
        cut(u,v,len*Math.cos(a),len*Math.sin(a),.34*spread(),.29+1.01*pick(),.14+.57*pick());
      }
      for(let j=0;j<23*weight;j++) {
        const a=pick()*circle,x=Math.cos(a),y=Math.sin(a);
        const d=(107+9*spread())/Math.max(Math.abs(x),Math.abs(y));
        const u=x*d,v=y*d;
        spot(u,v,5,4,a,.51); chip(u,v,.43+1.46*pick(),a,.37+.5*pick());
      }
      if(index===2) {
        cut(4,42,52,-32,.23,.81,.97); cut(14,39,32,-8,.17,1.97,.94);
        cut(12,-21,29,-36,-.08,1.48,.96); cut(22,-16,31,8,-.16,1.42,.74);
        cut(-47,-7,25,-29,-.3,1.31,.93); chip(9,78,4.1,-.3,.73);
        chip(-32,-71,1.49,.2,.71); chip(-31,-68,1.31,.8,.59);
        cut(26,33,9,-27,-.28,1.21,.85); cut(-53,24,68,-59,-.34,1.36,.74);
        spot(25,29,22,9,-.7,.48); spot(14,-14,16,19,.4,.38);
      } else if(index===3) {
        for(const x of [55,74]) {
          const y=28-x;
          spot(x,y,6,8,.55,.69); chip(x,y,3.6,.91,.92);
        }
        chip(18,-111,3.5,1.4,.91); spot(18,-111,5,6,1.41,.96);
      } else if(index===8) {
        cut(-73,-38,54,-39,-.041,2.29,.98);
        cut(-49,-29,21,24,.37,1.28,.84); chip(-37,-13,2.1,-1.2,.96);
      } else if(index===9) {
        cut(-44,-33,56,-36,.06,2.02,.82);
        chip(-88,89,1.47,1.1,.67); chip(48,-114,2.11,1,.92);
      } else if(index===11||index===12) {
        for(let j=0;j<(index===11?5:13);j++) {
          cut(19+36*spread(),72+18*spread(),34+24*spread(),-71+34*spread(),
            .11*spread(),.66+1.28*pick(),.35+.62*pick());
        }
      } else if(index===14) {
        // Repeated pressure on the lower half of the open switch has
        // whitened the cover in a crescent just inside the clear rim.
        spot(0,82,61,24,.17,.94); spot(21,83,21,14,.15,.93);
        spot(-41,54,34,17,.69,.78); spot(-44,47,21,9,.69,.64);
        for(let j=0;j<9;j++)cut(-33+31*spread(),49+33*spread(),49+28*pick(),
          23+22*spread(),.24+.34*spread(),.91+3.4*pick(),.52);
      } else if(index===15) {
        spot(-8,-35,28,12,-.43,.83); spot(-6,-38,21,10,-.43,.77);
        spot(13,83,57,26,.22,.92); spot(19,93,32,17,.12,.98);
        spot(48,44,12,41,.54,.84); spot(94,-7,16,21,.48,.58);
        for(let j=0;j<8;j++)cut(-35+39*spread(),43+36*spread(),74,27,.25+.43*spread(),.88+2.6*pick(),.47);
      }
      c.restore();
    });
  });
  atlas.colorSpace=THREE.NoColorSpace;
  return atlas;
}
