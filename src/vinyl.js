import * as THREE from 'three';
import { D } from './dimensions.js';
import { random } from './finish.js';
import { canvasMap,group } from './parts.js';
import { tenant } from './tenants.js';

const {hallBack:b,officeH:h,hallRight:r,glassSeam:seam}=D;
const xmin=seam-.771;
const ink='#282729', pale='#d5d4cc';

function paper(c,W,H,f) {
  const style=tenant(f);
  const rng=random(7614+f);
  const tone=c.createLinearGradient(0,0,W,H);
  tone.addColorStop(0,'#d2c7ae');
  tone.addColorStop(.423,'#ece7d4');
  tone.addColorStop(1,'#b2b0a6');
  c.fillStyle=tone;c.fillRect(0,0,W,H);
  c.fillStyle=style.accent;c.fillRect(0,0,W,85);
  c.fillStyle='#eae8d9';c.textAlign='left';
  c.font='bold 49px Arial';c.fillText(f+'F',28,59);
  c.font='bold 34px Microsoft JhengHei';c.fillText(style.name,134,54);
  c.textAlign='center';c.fillStyle=ink;
  c.font='bold 46px Microsoft JhengHei';c.fillText(style.title,W/2,185);
  c.fillRect(53,227,W-106,2);
  c.font='36px Microsoft JhengHei';c.fillText(style.detail,W/2,316);
  c.font='22px Arial';c.fillText(style.en,W/2,395);
  c.lineWidth=2;c.strokeStyle=style.accent;c.strokeRect(13,98,W-26,H-112);
  for(let j=0;j<5800;j++) {
    c.fillStyle=rng()>.5?'#7c714e28':'#dfdacc2c';
    c.fillRect(rng()*W,rng()*H,1.45,1.17);
  }
  c.fillStyle='#dbd5b396';c.fillRect(41,0,95,22);c.fillRect(W-173,0,105,21);
  c.fillStyle='#ffffea77';c.fillRect(41,19,95,3);c.fillRect(W-173,17,105,3);
}

// Coordinates here are centimetres measured from the top right of the
// fixed glazing. The film sits on the inside face, behind the reflection.
function cutVinyl(c,width,height,f) {
  const w=(r-xmin)*100;
  const {name,en,finish,accent,paper}=tenant(f);
  const rng=random(713+f*127);
  c.scale(width/w,height/200);
  const bar=(colour,y,d,alpha=1)=>{
    c.globalAlpha=alpha;c.fillStyle=colour;c.fillRect(0,y,w,d);c.globalAlpha=1;
  };
  function text(value,x,y,font,colour,alignment='center') {
    c.fillStyle=colour;c.textAlign=alignment;
    c.font=font;c.fillText(value,x,y);
  }
  function line(x,y,u,v,weight,col) {
    c.beginPath();c.strokeStyle=col;c.lineWidth=weight;
    c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  function circle(x,y,rad,colour) {
    c.beginPath();c.arc(x,y,rad,0,Math.PI*2);c.fillStyle=colour;c.fill();
  }
  const mark=(x,y,colour,secondary)=>{
    text(f+'F',x-38,y+7,'bold 23px Arial',colour);
    line(x-14,y-12,x-14,y+10,.48,colour);
    text(name,x-5,y+.45,'bold 14.5px Microsoft JhengHei',colour,'left');
    text(en,x-4,y+8.25,'5.55px Arial',secondary,'left');
  };
  switch(finish){
    case 'stripe':
      bar(paper,60,140,.8);bar(accent,58,2.8);bar(ink,94.4,.9);
      bar(accent,44,4.4);bar(accent,50,.6);
      for(let i=0;i<7;i++){
        const x=53+i*10;
        line(x,69,x+8,76.5,2.2,ink);line(x+8,76.5,x,84,2.2,ink);
      }
      mark(325,78,ink,ink);
      text('取 件',180,81,'bold 14px Microsoft JhengHei',ink);
      text('PICK UP',180,88,'4.8px Arial',ink);
      break;
    case 'arc': {
      for(const [x,col,y] of [[10,paper,157],[66,accent,121],[127,'#aa6b4d',164],[176,paper,127],[211,accent,136]]) {
        c.globalAlpha=.87;
        c.fillStyle=col;
        c.beginPath();c.arc(x,y,31,Math.PI,2*Math.PI);c.lineTo(x+31,200);c.lineTo(x-31,200);c.fill();
      }
      c.globalAlpha=1;
      for(let x=246;x<w;x+=11)circle(x,104,1.26,paper);
      mark(320,76,pale,paper);
      break;
    }
    case 'dot':
      for(let x=0;x<w;x+=3.24)for(let y=25;y<=200;y+=3.24) {
        const t=.81+.71*Math.cos(x*.046+y*.061)*Math.sin(.054*x-y*.059);
        circle(x,y,Math.min(1.58,t*Math.min(1,(y-22)/22)),paper+'9c');
      }
      bar(accent,53,39,.92);bar(pale,96,1.4);
      mark(323,74,pale,pale);
      text('門 禁 管 制',63,76,'bold 9.6px Microsoft JhengHei',pale);
      break;
    case 'blind':
      for(let i=0;i<32;i++)bar(i%3===0?paper:'#b4b3aa',27+i*4.8,3.3,.71);
      bar(accent,57,34,.96);
      mark(324,75,pale,pale);
      for(let j=0;j<w;j+=36) {
        if(j>240&&j<417)continue;
        c.strokeStyle='#cdaf79';c.lineWidth=.84;c.strokeRect(j-4,70,8,8);c.strokeRect(j-2,72,4,4);
      }
      break;
    case 'plan':
      bar(accent,43,145,.73);
      for(let x=0;x<w;x+=6)line(x,43,x,188,.112,'#adc0cd8d');
      for(let y=43;y<189;y+=6)line(0,y,w,y,.112,'#adc0cd8d');
      for(let i=0;i<26;i++){
        const x=Math.floor(rng()*42+1)*6,y=Math.floor(rng()*15+9)*6;
        const W=(2+Math.floor(rng()*6))*6,H=(2+Math.floor(rng()*6))*6;
        c.lineWidth=.57;c.strokeStyle='#c0d2d38e';c.strokeRect(x,y,W,H);
        c.beginPath();c.arc(x,y,6,0,Math.PI/2);c.stroke();
        line(x,y-2,x+W,y-2,.22,pale);
      }
      bar(pale,38,.7);bar(pale,190,.7);mark(325,78,pale,pale);
      break;
    case 'frost':
      bar(paper,48,123,.81);bar(paper,43.75,2,.8);bar(paper,174,2,.8);
      for(let x=8;x<230;x+=10){
        const m=rng()*54+28;
        c.strokeStyle=accent+'ac';c.lineWidth=.8;c.strokeRect(x,170-m,10,m);
        for(let y=165;y>173-m;y-=4.5)line(x+1,y,x+8,y,.5,accent);
      }
      mark(322,82,ink,accent);break;
    case 'grid':
      for(let i=0;i<34;i++)for(let j=0;j<9;j++){
        c.fillStyle=(rng()<.11?accent+'7f':paper+'bd');
        c.fillRect(17*i,38+17*j,16,16);
      }
      c.fillStyle=accent;c.fillRect(255,55,136,50);
      mark(325,82,pale,pale);break;
    case 'ribbon':
      for(let i=0;i<52;i++) {
        const a=(i-3)*12;
        line(a,120-i*.6,a+87,20-i*.6,i%8===0?1.4:.36,i%8===0?accent:paper+'b6');
      }
      bar(accent,97,6.8);bar(paper,106,1.3);
      c.fillStyle='#322923f2';c.fillRect(258,48,135,45);
      mark(326,72,pale,paper);break;
    case 'fluted':
      for(let x=0;x<w;x+=2.4){
        c.fillStyle=(x%12<3?paper+'66':'#c2c7bf99');
        c.fillRect(x,12,1.88,188);
      }
      bar('#4a4945',55,40,.966);bar('#bdb597',95,1.18);
      mark(324,76,'#dfd3b9','#c6ae7e');break;
    case 'bronze':
      bar('#302b26',0,200,.38);bar(paper,40,96,.88);
      bar(accent,40,.6);bar(accent,133,1.3);
      for(let x=14;x<228;x+=6){
        const H=24+71*sqSin(x*.032);
        line(x,133,x,Math.max(41,148-H),1.16,accent);
      }
      text('12',182,105,'69px Georgia,serif','#f0dabc');
      text(name,327,82,'23px MingLiU,serif','#edddc6');
      text('C O N F E R E N C E',327,99,'6.85px Georgia,serif','#bd9c65');
      text('A',456,88,'27px Georgia,serif','#d4ba8c');
  }
  // A few millimetres of adhesive loss beside the trims, with the
  // shadows of the steel on the inside face of the film.
  c.globalCompositeOperation='source-atop';
  const g=c.createLinearGradient(0,0,0,200);
  g.addColorStop(0,'#100f156f');g.addColorStop(.27,'#17151c15');
  g.addColorStop(.44,'#2a232311');g.addColorStop(.82,'#201d2738');
  g.addColorStop(1,'#1210167a');
  c.fillStyle=g;c.fillRect(0,0,w,200);
  for(const x of [0,123,240,412.5,554,w]){
    const shadow=c.createLinearGradient(x-11,0,x+11,0);
    shadow.addColorStop(0,'#14141700');shadow.addColorStop(.5,'#0c0b0da8');
    shadow.addColorStop(1,'#19151a00');c.fillStyle=shadow;c.fillRect(x-11,0,22,200);
  }
}

const sqSin=x=>Math.sin(x)**2;

// One pair of reusable canvases, repainted on a floor change. This keeps
// video RAM independent of how many of the office floors you visit.
export function vinyl(parent) {
  const node=group(parent);
  function mount(w,h,x,y,z,yaw,nx,ny,transparent,layer) {
    const tex=canvasMap(nx,ny,()=>{});
    const m=new THREE.MeshBasicMaterial({map:tex,transparent,depthWrite:!transparent});
    const card=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m);
    card.position.set(x,y,z);
    card.rotation.y=yaw;
    card.renderOrder=transparent?-4:0;
    node.add(card);
    const ctx=tex.image.getContext('2d');
    return f=>{
      ctx.save();
      ctx.clearRect(0,0,nx,ny);
      layer(ctx,nx,ny,f);
      ctx.restore();
      tex.needsUpdate=true;
    };
  }
  const line=mount(r-xmin,h,(r+xmin)/2,h/2,b+.006,Math.PI,1536,536,true,cutVinyl);
  const wall=mount(.381,.342,D.officeX-.008,1.391,D.officeDoorZ+.511,Math.PI/2,512,460,false,paper);
  let active;
  return f=>{
    node.visible=f>=2&&f!==10;
    if(!node.visible||active===f)return;
    active=f;
    line(f);
    wall(f);
  };
}
